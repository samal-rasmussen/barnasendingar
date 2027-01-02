import { expect, type Page } from '@playwright/test';
import { pauseClock } from '../fixtures/clock.ts';
import { loadComponents, sharedPage } from './mount.ts';

declare global {
	interface Window {
		testScene: ScenePlayer;
		testStage: PixiStage;
		testStory: SceneStory;
		testParts: (name: string) => PIXI.Container[];
	}
}

// PixiJS and the stories load once for the file. Observe real Pixi joints,
// without exposing scene internals on the player.
const test = sharedPage({
	async load(page) {
		await pauseClock(page);
		await loadComponents(page, ['scene']);
		await page.evaluate(() => {
			const scene = window.BS.scene;
			const direct = scene.direct;
			scene.direct = (stage, definition, story, timeline, total) => {
				window.testStage = stage;
				window.testStory = story;
				return direct(stage, definition, story, timeline, total);
			};
			window.testParts = (name) => {
				const parts: PIXI.Container[] = [];
				function visit(node: PIXI.Container) {
					if (node.name === name) parts.push(node);
					for (const child of node.children) if (child instanceof PIXI.Container) visit(child);
				}
				visit(window.testStage.root);
				return parts;
			};
			document.getElementById('root')!.setAttribute('style', 'position:fixed;height:100%');
		});
	},
	async reset(page) {
		await page.setViewportSize({ width: 960, height: 540 });
		await page.evaluate(() => window.testScene?.destroy());
	}
});

// One canvas pixel per stage unit. The player's own 720p paints nearly twice
// as many, and the joints these tests measure are the same at any size.
const mount = (
	page: Page,
	scene: string,
	total: number,
	done = 0,
	asleepMs = 0,
	scenery?: Scenery,
	height = 540
) =>
	page.evaluate(
		({ height, ...options }) => {
			window.testScene?.destroy();
			const trip = (window.testScene = window.BS.components.scene({
				...options,
				quality: { height, begin() {}, sample: () => height, finish() {} }
			}));
			document.getElementById('root')!.replaceChildren(trip.element);
		},
		{ scene, total, done, asleepMs, scenery, height }
	);

const seek = (page: Page, time: number) => page.evaluate((t) => window.testScene.seek(t), time);
const step = (page: Page, done: number, offset = 0) =>
	page.evaluate(
		([done, offset]) => {
			const trip = window.testScene;
			trip.seek(trip.timeline.start(done) + offset);
		},
		[done, offset]
	);
const canvas = (page: Page) => page.locator('.scene canvas');
const picture = (page: Page) => page.evaluate(() => document.querySelector('canvas')!.toDataURL());
const eyeClosed = (page: Page) =>
	page.evaluate(() => {
		const lids = window.testParts('eyelids')[0];
		return lids instanceof PIXI.extras.AnimatedSprite && lids.currentFrame === 1;
	});
const caption = (page: Page) =>
	page.evaluate(() => {
		const label = window.testParts('caption')[0];
		return label.visible ? (label.children[1] as PIXI.Text).text : '';
	});

test('starting a step keeps the opening picture until the first tick', async ({ page }) => {
	await mount(page, 'collie', 3, 1);
	const draws = await page.evaluateHandle(() => {
		const app = window.testStage.app;
		const render = app.render.bind(app);
		const counter = { count: 0 };
		app.render = () => {
			counter.count++;
			render();
		};
		window.testScene.step();
		return counter;
	});
	expect((await draws.jsonValue()).count).toBe(0);
	await page.clock.runFor(64);
	expect((await draws.jsonValue()).count).toBeGreaterThan(0);
});

test('the arrival opens on the empty landscape and only paints it once', async ({ page }) => {
	const frames = await page.evaluate(() => {
		const scene = window.BS.scene;
		const direct = scene.direct;
		const seen: string[] = [];
		scene.direct = (...args) => {
			const draw = direct(...args);
			return (...pose) => {
				seen.push(pose[0].action);
				return draw(...pose);
			};
		};
		const player = window.BS.components.scene({
			scene: 'collie',
			total: 3,
			done: 0,
			arriving: true
		});
		player.arrive();
		player.destroy();
		return seen;
	});
	expect(frames).toEqual(['arrive']);
});

test('fixed paintings survive stage disposal and refresh when the trip changes size', async ({
	page
}) => {
	const result = await page.evaluate(() => {
		const art: TripArt = {};
		function frame(height: number, shared: TripArt) {
			const player = window.BS.components.scene({
				scene: 'collie',
				total: 3,
				done: 1,
				art: shared,
				quality: {
					height,
					begin() {},
					sample() {
						return height;
					},
					finish() {}
				}
			});
			const picture = player.element.querySelector('canvas')!.toDataURL();
			player.destroy();
			return picture;
		}
		const first = frame(720, art);
		const field = art.sources!.field;
		const second = frame(720, art);
		const reused = !!field && art.sources!.field === field;
		const smaller = frame(540, art);
		return {
			reused,
			identical: first === second,
			fresh: art.sources!.field !== field,
			correct: smaller === frame(540, {})
		};
	});
	expect(result).toEqual({ reused: true, identical: true, fresh: true, correct: true });
});

test('standing rows match the live flock after scrolling, zooming and resizing', async ({
	page
}) => {
	await page.evaluate(() => {
		window.testScene = window.BS.components.scene({
			scene: 'collie',
			total: 13,
			done: 0,
			quality: {
				height: 720,
				begin() {},
				sample() {
					return 540;
				},
				finish() {}
			}
		});
	});
	const compare = (done: number) =>
		page.evaluate((done) => {
			const trip = window.testScene;
			const stage = window.testStage;
			const canvas = stage.app.view;
			const read = () =>
				canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
			trip.seek(trip.timeline.start(done));
			const original = read();
			const layers = stage.front.children;
			const snapshots = layers.filter(
				(node) =>
					node instanceof PIXI.Sprite && node.texture instanceof PIXI.RenderTexture && node.visible
			);
			// Draw the same frame with every joint live.
			for (const image of snapshots) {
				image.visible = false;
				layers[layers.indexOf(image) - 1].renderable = true;
			}
			stage.app.render();
			const live = read();
			let maxDelta = 0;
			for (let i = 0; i < original.length; i++)
				maxDelta = Math.max(maxDelta, Math.abs(original[i] - live[i]));
			return { rows: snapshots.length, height: canvas.height, maxDelta };
		}, done);
	const first = await compare(0);
	await step(page, 0, 4400);
	expect(
		await page.evaluate(() =>
			window.testStage.front.children.some(
				(node) =>
					node instanceof PIXI.Sprite && node.texture instanceof PIXI.RenderTexture && node.visible
			)
		)
	).toBe(false);
	const after = await compare(1);
	expect(await compare(9)).toEqual({ rows: 0, height: 720, maxDelta: 0 });
	await page.evaluate(() => window.testScene.step());
	await page.clock.runFor(64);
	const resized = await compare(0);
	expect(first.height).toBe(720);
	expect(resized.height).toBe(540);
	for (const frame of [first, after, resized]) {
		expect(frame.rows).toBe(2);
		// Compositing on transparency first can round antialiased edges differently.
		expect(frame.maxDelta).toBeLessThanOrEqual(10);
	}
});

test('the collie can bring the whole flock back on a backwards seek', async ({ page }) => {
	await mount(page, 'collie', 12, 10);
	const count = () => page.evaluate(() => window.testParts('ewe').length);
	expect(await count()).toBe(2);
	const before = await picture(page);
	await step(page, 0);
	expect(await count()).toBe(12);
	await step(page, 10);
	expect((await picture(page)) === before).toBe(true);
});

test('the fulmar builds the landing ledge once, on the last flight', async ({ page }) => {
	await mount(page, 'fulmar', 3, 1);
	const pieces = () => page.evaluate(() => window.testParts('home')[0].children.length);
	await step(page, 2, -1000);
	expect(await pieces()).toBe(0);
	await step(page, 1);
	expect(await pieces()).toBe(0);
	const before = await picture(page);
	await step(page, 2, 4600);
	const landing = await pieces();
	expect(landing).toBeGreaterThan(0);
	await step(page, 1);
	expect((await picture(page)) === before).toBe(true);
	await step(page, 2, 4600);
	expect(await pieces()).toBe(landing);
});

test('fits its container when that changes size', async ({ page }) => {
	await mount(page, 'puffin', 3);
	for (const [width, height, expected] of [
		[1920, 1080, { x: 0, y: 0, width: 1920, height: 1080 }],
		[1200, 540, { x: 120, y: 0, width: 960, height: 540 }],
		[480, 540, { x: 0, y: 135, width: 480, height: 270 }]
	] as const) {
		await page.setViewportSize({ width, height });
		await page.evaluate(() => window.dispatchEvent(new Event('resize')));
		expect(await canvas(page).boundingBox()).toEqual(expected);
	}
});

test('unknown names start the puffin story', async ({ page }) => {
	for (const name of ['unknown', 'constructor', '__proto__']) {
		await mount(page, name, 3, 1);
		await expect(canvas(page)).toHaveAccessibleName('Lundin · 1 av 3');
	}
});

test('the landscape has a quiet opening before each entrance and step', async ({ page }) => {
	for (const scene of await page.evaluate(() => window.BS.stories().map((story) => story.id))) {
		await mount(page, scene, 3);
		const starts = await page.evaluate(() => {
			const trip = window.testScene;
			return { first: trip.cueTimes()[0], step: trip.timeline.start(0) };
		});
		expect(starts.first).toBeGreaterThanOrEqual(1500);
		for (const start of [0, starts.step]) {
			const at = async (time: number) => {
				await seek(page, start + time);
				return page.evaluate(() => {
					const { origin } = window.testStory.anchors();
					const water = window.testStage.background;
					return {
						x: origin.x,
						y: origin.y,
						width: window.testStage.camera.scale.x,
						landscape: water.visible
					};
				});
			};
			const opening = await at(0);
			expect(opening.landscape).toBe(true);
			expect(await at(1499)).toEqual(opening);
			expect(await at(3200)).not.toEqual(opening);
		}
	}
});

test('sky gradients use smoothing only when their rows need rescaling', async ({ page }) => {
	// As when a slow device drops from the player's 720p.
	await mount(page, 'puffin', 3, 0, 0, undefined, 720);
	const modes = await page.evaluate(() => {
		const stage = window.testStage;
		const sky = window.testParts('sky')[0].children[0];
		if (!(sky instanceof PIXI.Sprite)) throw new Error('Missing sky');
		return [720, 540, 720].map((height) => {
			stage.resize(height);
			return sky.texture.baseTexture.scaleMode === PIXI.SCALE_MODES.LINEAR;
		});
	});
	expect(modes).toEqual([false, true, false]);
});

test('the sun travels down and right before disappearing behind the hills', async ({ page }) => {
	await mount(page, 'lamb', 4);
	const at = async (done: number) => {
		await step(page, done);
		return page.evaluate(() => {
			const sun = window.testParts('sun')[0];
			const { x, y } = sun;
			const image = document.querySelector('canvas')!;
			const scale = image.height / 540;
			const pixel = () =>
				String(image.getContext('2d')!.getImageData(x * scale, y * scale, 1, 1).data);
			const before = pixel();
			sun.visible = false;
			window.testStage.app.render();
			const behind = pixel();
			sun.visible = true;
			return { x, y, lit: before !== behind };
		});
	};
	const start = await at(0),
		later = await at(1);
	expect(start.lit).toBe(true);
	expect(later.lit).toBe(true);
	expect(later.x).toBeGreaterThan(start.x);
	expect(later.y).toBeGreaterThan(start.y);
	expect((await at(2)).lit).toBe(false);
});

test('the fjord village makes way for the cottage in the lamb story', async ({ page }) => {
	// Its roofs and spire would poke out around the cottage in front.
	const villageLamps = async (scene: string) => {
		await mount(page, scene, 3, 3, 0, { background: 1, flowers: 1 });
		return page.evaluate(() => window.testParts('lamps')[0].children.length);
	};
	expect(await villageLamps('collie')).toBeGreaterThan(0);
	expect(await villageLamps('lamb')).toBe(0);
});

test('the moon rises in open sky beside the headland', async ({ page }) => {
	// The collie asks for a moon further left than the fjord's headland allows.
	const moonX = async (background: number) => {
		await mount(page, 'collie', 3, 3, 0, { background, flowers: 1 });
		return page.evaluate(() => window.testParts('moon')[0].x);
	};
	expect(await moonX(1)).toBeGreaterThan(400);
	expect(await moonX(3)).toBeLessThan(340);
});

test('the finished step matches reopening the next interlude, including a pan', async ({
	page
}) => {
	for (const scene of await page.evaluate(() => window.BS.stories().map((story) => story.id))) {
		await mount(page, scene, 13);
		await page.evaluate(() => window.testScene.step());
		await page.clock.fastForward(12000);
		await page.evaluate(() => (window.testLanding = document.querySelector('canvas')!.toDataURL()));
		await mount(page, scene, 13, 1);
		expect(
			await page.evaluate(
				() => window.testLanding === document.querySelector('canvas')!.toDataURL()
			),
			scene
		).toBe(true);
	}
});

test('seeking into a moving step from bedtime matches the playing frame', async ({ page }) => {
	for (const scene of await page.evaluate(() => window.BS.stories().map((story) => story.id))) {
		await mount(page, scene, 14, 1);
		await page.evaluate(() => {
			const trip = window.testScene;
			trip.playFrom(trip.timeline.start(1), 1, (ms) => (window.testPosition = ms));
		});
		await page.clock.fastForward(4064);
		const same = await page.evaluate(() => {
			const trip = window.testScene,
				image = document.querySelector('canvas')!;
			const moving = image.toDataURL();
			trip.seek(trip.timeline.duration);
			const sleep = image.toDataURL();
			const frame = trip.timeline.at(window.testPosition);
			if (frame.action !== 'step' || frame.done !== 1)
				throw new Error('Expected the second action');
			trip.draw(frame);
			return sleep !== moving && image.toDataURL() === moving;
		});
		expect(same, scene).toBe(true);
	}
});

test('a slow frame advances once at the chosen speed and a paused trip stops rendering', async ({
	page
}) => {
	await mount(page, 'lamb', 3);
	await page.evaluate(() => {
		window.testCalls = [];
		window.testStage.app.renderer.on('postrender', () => window.testCalls.push('paint'));
		window.testScene.playFrom(1000, 0.5, (ms) => window.testCalls.push(String(ms)));
	});
	// One long gap, well beyond the default 100 ms cap on Pixi's deltaTime.
	await page.clock.fastForward(640);
	expect(await page.evaluate(() => window.testCalls)).toEqual(['paint', '1000', 'paint', '1320']);
	await seek(page, 1500);
	await page.clock.runFor(96);
	expect(await page.evaluate(() => window.testCalls.slice(4))).toEqual(['paint']);
	await page.evaluate(() => {
		window.testScene.playFrom(1500, 1, (ms) => window.testCalls.push(String(ms)));
		window.testScene.destroy();
	});
	await page.clock.runFor(96);
	expect(await page.evaluate(() => window.testCalls.slice(5))).toEqual(['paint', '1500']);
});

test('long journeys recycle props and bring home into view with twelve steps left', async ({
	page
}) => {
	for (const scene of ['lamb', 'puffin']) {
		await mount(page, scene, 68);
		const result = await page.evaluate(() => {
			const stage = window.testStage;
			const pool = stage.world.children[0] as PIXI.Container;
			const markers = pool.children.slice();
			function at(done: number) {
				window.testScene.seek(window.testScene.timeline.start(done));
				const home = window.testParts('home')[0].getBounds();
				return { x: window.testStory.anchors().origin.x, left: home.left, right: home.right };
			}
			const shots = [0, 1, 55, 56, 57, 66, 0].map(at);
			return {
				shots,
				size: markers.length,
				same: markers.every((node, i) => node === pool.children[i])
			};
		});
		const [start, pan, before, arrived, later, , again] = result.shots;
		expect(result.size).toBeLessThan(24);
		expect(result.same).toBe(true);
		expect(start.left).toBeGreaterThanOrEqual(960);
		expect(pan.x).toBeCloseTo(start.x);
		expect(before.left).toBeGreaterThanOrEqual(960);
		expect(arrived.x).toBeCloseTo(start.x);
		expect(arrived.right).toBeLessThanOrEqual(960);
		expect(later.left).toBeCloseTo(arrived.left);
		expect(later.x).toBeGreaterThan(start.x + 30);
		expect(again).toEqual(start);
	}
});

test('the walls or islets fit on the way home at every spacing', async ({ page }) => {
	for (const name of ['lamb', 'puffin'])
		for (const total of [1, 2, 3, 6, 9, 12]) {
			await mount(page, name, total);
			const boxes = await page.evaluate((name) => {
				const walls = name === 'lamb';
				const shapes = window.testParts(walls ? 'stones' : 'islet');
				// Measure the stones themselves, excluding the transparent texture
				// margins, shadows, grass and foam surrounding their bases.
				return [...shapes, ...window.testParts('home')].map((node, i) => {
					const half = i === shapes.length ? 120 : walls ? 52 : 68;
					const a = node.toGlobal(new PIXI.Point(-half, 0));
					const b = node.toGlobal(new PIXI.Point(half, 0));
					return { left: a.x, right: b.x, y: b.y };
				});
			}, name);
			expect(boxes).toHaveLength(total + 1);
			let edge = 0;
			for (const box of boxes) {
				expect(box.left, name + ' ' + total).toBeGreaterThanOrEqual(edge);
				expect(box.y).toBeLessThan(540);
				edge = box.right;
			}
			expect(edge).toBeLessThanOrEqual(960);
		}
});

test('one step fades one crossing and brings the animal past it', async ({ page }) => {
	for (const scene of ['lamb', 'puffin']) {
		await mount(page, scene, 3);
		let previous = 0;
		for (const done of [0, 1, 2, 3]) {
			if (done) {
				await page.evaluate(() => window.testScene.step());
				await page.clock.fastForward(12000);
			}
			const { x, faded, home, feet } = await page.evaluate((scene) => {
				const a = window.testStory.anchors();
				const marks = window.testParts(scene === 'lamb' ? 'stones' : 'arc');
				const home = window.testParts('home')[0].getBounds();
				return {
					x: a.origin.x,
					feet: a.hind ? [a.hind.x, a.contact.x, a.contact.y] : null,
					home: { left: home.left, bottom: home.bottom },
					faded: marks.map((node) => node.worldAlpha < 0.5)
				};
			}, scene);
			expect(faded).toEqual([0, 1, 2].map((i) => i < done));
			expect(x).toBeGreaterThan(previous);
			previous = x;
			if (done === 3 && feet) {
				expect(feet[0]).toBeLessThan(home.left);
				expect(feet[1]).toBeGreaterThan(home.left);
				expect(feet[2]).toBeGreaterThan(home.bottom);
			}
			expect(await caption(page)).toBe(done === 2 ? 'Seinasti parturin' : '');
		}
	}
});

test('the puffin enters from offstage and lands on the first islet', async ({ page }) => {
	await mount(page, 'puffin', 3);
	await seek(page, 0);
	expect(await page.evaluate(() => window.testParts('head')[0].getBounds().right)).toBeLessThan(0);
	await step(page, 0);
	const { foot, ground } = await page.evaluate(() => ({
		foot: window.testParts('foot')[0].toGlobal(new PIXI.Point(0, 15)).y,
		ground: window.testParts('islet')[0].toGlobal(new PIXI.Point(0, -60)).y
	}));
	expect(Math.abs(foot - ground)).toBeLessThan(5);
});

test('outstretched primary feathers stay in frame in high flight and during a pan', async ({
	page
}) => {
	for (const total of [1, 14]) {
		await mount(page, 'puffin', total);
		const margin = await page.evaluate(() => {
			const trip = window.testScene;
			window.testStage.app.render = () => {};
			const feathers = window.testParts('wing')[0].children[0];
			let clearance = Infinity;
			for (let t = 0; t < trip.beats[2].time; t += 40) {
				trip.seek(trip.timeline.start(0) + t);
				for (const [x, y] of [
					[-69, 23],
					[-51, 36],
					[-30, 46],
					[9, 31]
				]) {
					const tip = feathers.toGlobal(new PIXI.Point(x, y));
					clearance = Math.min(clearance, tip.x, tip.y);
				}
			}
			return clearance;
		});
		expect(margin).toBeGreaterThan(0);
	}
});

test('the chick answers before touchdown and the parent offers the catch before sleep', async ({
	page
}) => {
	for (const total of [1, 3, 12, 14]) {
		await mount(page, 'puffin', total, total - 1);
		const result = await page.evaluate((total) => {
			const trip = window.testScene,
				chick = window.testParts('chick')[0],
				fish = window.testParts('catch')[0];
			window.testStage.app.render = () => {};
			const waiting = chick.y;
			let right = 0,
				hop = 0,
				peep = 0;
			for (let ms = 0; ms < trip.beats[2].time; ms += 40) {
				trip.seek(trip.timeline.start(total - 1) + ms);
				right = Math.max(right, chick.toGlobal(new PIXI.Point(30, -34)).x);
				hop = Math.max(hop, waiting - chick.y);
				peep = Math.max(peep, window.testParts('peep')[0].scale.x);
			}
			trip.seek(trip.timeline.bedtime);
			const carried = fish.alpha;
			trip.seek(trip.timeline.duration);
			return { right, hop, peep, carried, eaten: fish.alpha };
		}, total);
		expect(result.right).toBeLessThan(960);
		expect(result.hop).toBeGreaterThan(15);
		expect(result.peep).toBeGreaterThan(0.7);
		expect(result.carried).toBe(1);
		expect(result.eaten).toBe(0);
	}
});

test('the puffin walks past each planted foot on the way to the fish', async ({ page }) => {
	await mount(page, 'fish', 3);
	const planted = await page.evaluate(() => {
		const feet = ['foot', 'farFoot'].map((name) => window.testParts(name)[0]);
		const bird = window.testParts('puffin')[0];
		const movingPast = [false, false];
		window.testStage.app.render = () => {};
		const sole = new PIXI.Point(0, 14);
		for (let t = 2300; t < 3000; t += 50) {
			window.testScene.seek(t);
			const start = bird.x;
			const before = feet.map((foot) => foot.toGlobal(sole));
			window.testScene.seek(t + 80);
			if (bird.x < start + 5) continue;
			feet.forEach((foot, i) => {
				const after = foot.toGlobal(sole);
				if (Math.hypot(before[i].x - after.x, before[i].y - after.y) < 0.5) movingPast[i] = true;
			});
		}
		return movingPast;
	});
	expect(planted).toEqual([true, true]);
});

test('the fish land one at a time on arrival', async ({ page }) => {
	await mount(page, 'fish', 3);
	const drops = await page.evaluate(() => {
		const fish = window.testParts('fish').sort((a, b) => a.x - b.x);
		return [0, 3200, 4700].map((ms) => {
			window.testScene.seek(ms);
			return fish.map((node) => node.getBounds().bottom);
		});
	});
	const [start, middle, end] = drops;
	expect(Math.max(...start)).toBeLessThanOrEqual(0);
	expect(middle[0]).toBeCloseTo(end[0]);
	expect(middle[1]).toBeGreaterThan(0);
	expect(middle[1]).toBeLessThan(end[1]);
	expect(middle[2]).toBeLessThanOrEqual(0);
	expect(Math.min(...end)).toBeGreaterThan(450);
});

test('the two rows of fish fit beyond the bill and above the grass', async ({ page }) => {
	for (const [total, flowers] of [
		[1, 1],
		[2, 1],
		[6, 1],
		[7, 1],
		[12, 1],
		[7, 2],
		[7, 3],
		[7, 4]
	]) {
		await mount(page, 'fish', total, 0, 0, { background: 1, flowers });
		const result = await page.evaluate(() => {
			const head = window.testParts('head')[0].getBounds();
			const tufts = window
				.testParts('meadow')[0]
				.children.filter((child) => child.x > 280 && child.y > 500);
			const grass = Math.min(...tufts.map((node) => node.getBounds().top));
			const fish = window.testParts('fish').map((node) => {
				const nose = node.toGlobal(new PIXI.Point(-46, -21));
				const tail = node.toGlobal(new PIXI.Point(45, -21));
				return { left: nose.x, right: tail.x, y: nose.y, height: 42 * node.scale.y };
			});
			return { fish, grass, bill: head.right };
		});
		expect(result.fish).toHaveLength(total);
		const rows = new Map<number, typeof result.fish>();
		for (const fish of result.fish) rows.set(fish.y, [...(rows.get(fish.y) ?? []), fish]);
		expect([...rows.values()].map((row) => row.length).sort()).toEqual(
			total <= 6 ? [total] : [total - 6, 6]
		);
		let bottom = 0;
		for (const [y, row] of [...rows.entries()].sort(([a], [b]) => a - b)) {
			expect(y - row[0].height / 2).toBeGreaterThan(bottom);
			bottom = y + row[0].height / 2;
			let edge = result.bill;
			for (const fish of row.sort((a, b) => a.left - b.left)) {
				expect(fish.left).toBeGreaterThan(edge);
				edge = fish.right;
			}
			expect(edge).toBeLessThanOrEqual(960);
		}
		expect(Number.isFinite(result.grass)).toBe(true);
		expect(bottom).toBeLessThan(result.grass);
	}
});

test('the belly grows by one fish each step and waiting fish slide in', async ({ page }) => {
	await mount(page, 'fish', 14);
	const counts = await page.evaluate(() => {
		const body = window.testParts('body')[0];
		return [0, 1, 2, 3, 8, 13, 14, 0].map((done) => {
			window.testScene.draw({ action: 'hold', done, time: 0 });
			const count = window.testParts('fish').filter((node) => node.visible && node.x < 960).length;
			return { count, width: body.width };
		});
	});
	expect(counts.map((a) => a.count)).toEqual([12, 12, 12, 11, 6, 1, 0, 12]);
	for (let i = 1; i < counts.length - 1; i++)
		expect(counts[i].width).toBeGreaterThan(counts[i - 1].width);
	expect(counts.at(-1)).toEqual(counts[0]);
});

test('the supper shadow has widened with the belly by the end of the step', async ({ page }) => {
	await mount(page, 'fish', 3);
	const widths = await page.evaluate(() => {
		const trip = window.testScene;
		const shadow = window.testParts('shadow')[0];
		const last = window.BS.scene.stories.fish.timing.step - 1;
		const at = (action: 'hold' | 'step' | 'rest', done: number, time: number) => {
			trip.draw({ action, done, time });
			return shadow.scale.x;
		};
		return [at('hold', 0, 0), at('step', 0, last), at('rest', 1, 0)];
	});
	expect(widths[1]).toBeGreaterThan(widths[0]);
	expect(widths[1]).toBeCloseTo(widths[2], 3);
});

test('the puffin keeps its pupil inside the eye ring and its cheek crease on an open eye', async ({
	page
}) => {
	await mount(page, 'fish', 3);
	const eye = () =>
		page.evaluate(() => {
			const pupil = window.testParts('pupil')[0];
			const disc = pupil.children[0] as PIXI.Sprite;
			const rim = window.testParts('eye-rim')[0];
			return {
				glance: Math.abs(pupil.y),
				// Room left between the pupil's painted box and the rim's.
				room: Math.min(
					(rim.width - disc.width) / 2 - Math.abs(pupil.x),
					(rim.height - disc.height) / 2 - Math.abs(pupil.y)
				),
				rim: rim.visible,
				crease: window.testParts('crease')[0].visible
			};
		});
	// The widest glances follow the fish on the grass and then the toss.
	for (const time of [500, 1290]) {
		await page.evaluate((time) => {
			const trip = window.testScene;
			trip.seek(trip.timeline.start(0) + trip.timeline.hold + time);
		}, time);
		const open = await eye();
		expect(open.glance).toBeGreaterThan(2);
		expect(open.room).toBeGreaterThanOrEqual(0);
		expect(open).toMatchObject({ rim: true, crease: true });
	}
	// From the eye's ring to the bill. On a sleeping face it would hang from the cheek.
	await mount(page, 'fish', 3, 3);
	expect(await eye()).toMatchObject({ rim: false, crease: false });
});

test('a fish turns nose down and follows the moving bill from either row', async ({ page }) => {
	await mount(page, 'fish', 14);
	const flights = await page.evaluate(() => {
		const trip = window.testScene;
		const [launch, contact] = trip.beats;
		return [0, 7, 8, 13].map((done) => {
			const start = trip.timeline.start(done);
			const at = (time: number) => {
				trip.seek(start + time);
				const fish = window.testParts('toss')[0].children[0];
				const nose = fish.toGlobal(new PIXI.Point(-45, -21));
				const tail = fish.toGlobal(new PIXI.Point(14, -21));
				const head = window.testParts('head')[0];
				const mouth = head.toGlobal(new PIXI.Point(68, 0));
				return {
					nose: nose.y,
					tail: tail.y,
					bill: mouth.y,
					distance: Math.hypot(nose.x - mouth.x, nose.y - mouth.y)
				};
			};
			const duration = contact.time - launch.time;
			return [
				at(launch.time + 0.3 * duration),
				at(launch.time + 0.7 * duration),
				at(contact.time),
				at(contact.time + 130)
			];
		});
	});
	for (const [rise, fall, catchFish, swallow] of flights) {
		expect(rise.nose).toBeLessThan(rise.tail);
		expect(fall.nose).toBeGreaterThan(fall.tail);
		expect(fall.nose).toBeLessThan(fall.bill);
		expect(catchFish.distance).toBeLessThan(1);
		expect(swallow.distance).toBeLessThan(1);
		expect(Math.abs(swallow.nose - catchFish.nose)).toBeGreaterThan(1);
	}
});

test('the red admiral perches on the moving nose in daylight only', async ({ page }) => {
	await mount(page, 'lamb', 5);
	const visits = await page.evaluate(() => {
		const insect = window.testParts('admiral')[0];
		const head = window.testParts('head')[0];
		return [1, 4, 1].map((done) =>
			[1200, 1400, 1620].map((time) => {
				window.testScene.draw({ action: 'rest', done, time });
				if (!insect.visible || !insect.alpha) return false;
				const nose = insect.toLocal(new PIXI.Point(51, -1), head);
				return Math.hypot(nose.x, nose.y) < 0.5;
			})
		);
	});
	expect(visits).toEqual([
		[true, true, true],
		[false, false, false],
		[true, true, true]
	]);
});

test('the lamb and the last ewe open one anchored smile on each bleat, including on replay', async ({
	page
}) => {
	for (const [name, voice, count] of [
		['lamb', 'baa', 2],
		['collie', 'ewe', 1]
	] as const) {
		await mount(page, name, 3);
		const calls = await page.evaluate((voice) => {
			const trip = window.testScene;
			const cues = window.BS.scene.score(
				window.testStory,
				trip.timeline,
				3,
				0,
				trip.timeline.duration
			);
			return cues
				.filter((cue) => cue.name === voice)
				.map((cue) => {
					return [-140, 240, 490, 1000, 240].map((offset) => {
						trip.seek(cue.time + offset);
						const mouths = window.testParts('mouth').filter((part) => part.worldVisible);
						const jaw = mouths[0];
						if (!(jaw instanceof PIXI.extras.AnimatedSprite)) throw new Error('Missing mouth');
						return {
							count: mouths.length,
							opening: jaw.currentFrame,
							x: jaw.x,
							y: jaw.y,
							height: jaw.height
						};
					});
				});
		}, voice);
		expect(calls).toHaveLength(count);
		for (const [before, open, held, after, replay] of calls) {
			expect(before.opening).toBe(0);
			expect(open.opening).toBeGreaterThan(0);
			expect(held.opening).toBeGreaterThan(0);
			expect(after.opening).toBe(0);
			expect(replay).toEqual(open);
			for (const pose of [before, open, held, after]) {
				expect(pose.count).toBe(1);
				expect([pose.x, pose.y, pose.height]).toEqual([before.x, before.y, before.height]);
			}
		}
	}
});

test('the bell swings about the loop through the jump and bedtime', async ({ page }) => {
	await mount(page, 'lamb', 3);
	const poses = await page.evaluate(() => {
		const trip = window.testScene;
		const scarf = window.testParts('scarf')[0];
		const bell = window.testParts('bell')[0];
		const t = trip.timeline;
		return [
			t.start(0),
			...trip.beats.map((beat) => t.start(0) + beat.time),
			t.bedtime,
			t.duration
		].map((time) => {
			trip.seek(time);
			const loop = scarf.toLocal(new PIXI.Point(), bell);
			return { x: loop.x * scarf.scale.x, y: loop.y * scarf.scale.y, angle: bell.rotation };
		});
	});
	for (const p of poses) {
		expect(p.x).toBeCloseTo(17);
		expect(p.y).toBeCloseTo(14);
	}
	expect(poses.some((p) => Math.abs(p.angle - poses[0].angle) > 0.1)).toBe(true);
});

test('the standing lamb leaves a visible gap between the front and hind legs', async ({ page }) => {
	for (const total of [3, 6, 12]) {
		await mount(page, 'lamb', total);
		const clear = await page.evaluate(() => {
			window.testScene.draw({ action: 'hold', done: 1, time: 0 });
			const lamb = window.testParts('lamb')[0];
			const canvas = document.querySelector('canvas')!;
			const ctx = canvas.getContext('2d')!;
			// A small patch of meadow below the fleece should stay visible.
			const scale = canvas.height / window.BS.scene.height;
			const corner = lamb.toGlobal(new PIXI.Point(-5, -19));
			const side = Math.round(10 * lamb.scale.x * scale);
			const patch = () =>
				String(ctx.getImageData(corner.x * scale, corner.y * scale, side, side).data);
			const standing = patch();
			lamb.visible = false;
			window.testStage.app.render();
			return standing === patch();
		});
		expect(clear, total + ' steps').toBe(true);
	}
});

test('the lamb plants its feet in the crouch and lands front feet first', async ({ page }) => {
	await mount(page, 'lamb', 3);
	const [start, crouch, up, down, rest] = await page.evaluate(() => {
		const trip = window.testScene;
		const [launch, , landing] = trip.beats;
		return [0, launch.time - 108, launch.time, landing.time, landing.time + 210].map((ms) => {
			trip.seek(trip.timeline.start(0) + ms);
			const a = window.testStory.anchors();
			return { front: a.contact, hind: a.hind! };
		});
	});
	for (const foot of ['front', 'hind'] as const) {
		expect(crouch[foot].x).toBeCloseTo(start[foot].x, 0);
		expect(crouch[foot].y).toBeCloseTo(450, 0);
		expect(rest[foot].y).toBeCloseTo(450, 0);
	}
	expect(up.hind.y).toBeCloseTo(450, 0);
	expect(up.front.y).toBeLessThan(446);
	expect(down.front.y).toBeCloseTo(450, 0);
	expect(down.hind.y).toBeLessThan(446);
});

test('all four hooves clear the stones on a long jump, a short jump and a scrolling trip', async ({
	page
}) => {
	for (const total of [1, 3, 5, 12, 14]) {
		await mount(page, 'lamb', total);
		const result = await page.evaluate(() => {
			const trip = window.testScene;
			const feet = window.testParts('ankle');
			const walls = window.testParts('stones').slice(0, 2);
			// Only the geometry matters during the sweep. Work in world coordinates.
			const stage = window.testStage;
			stage.app.render = () => {};
			const corners = [
				[-8, 0],
				[-8, 8],
				[13, 8],
				[10, 0]
			].map(([x, y]) => new PIXI.Point(x, y));
			let closest = Infinity;
			for (let t = 0; t <= window.BS.scene.stories.lamb.timing.step; t += 10) {
				trip.draw({ action: 'step', done: 0, time: t });
				for (const wall of walls) {
					const left = stage.world.toLocal(new PIXI.Point(-52, -105), wall);
					const right = stage.world.toLocal(new PIXI.Point(52, 0), wall);
					for (const foot of feet) {
						const sole = corners.map((point) => stage.front.toLocal(point, foot));
						const gap = Math.max(
							left.x - Math.max(...sole.map((p) => p.x)),
							Math.min(...sole.map((p) => p.x)) - right.x,
							left.y - Math.max(...sole.map((p) => p.y))
						);
						closest = Math.min(closest, gap);
					}
				}
			}
			const last = window.testStory.anchors();
			return {
				feet: feet.length,
				closest,
				front: last.contact.x,
				hind: last.hind!.x,
				left: stage.world.toLocal(new PIXI.Point(52, 0), walls[0]).x,
				right: walls[1] ? stage.world.toLocal(new PIXI.Point(-52, 0), walls[1]).x : 960
			};
		});
		expect(result.feet).toBe(4);
		expect(Number.isFinite(result.closest)).toBe(true);
		expect(result.closest, total + ' steps').toBeGreaterThan(0);
		expect(result.hind).toBeGreaterThan(result.left);
		expect(result.front).toBeLessThan(result.right);
	}
});

test('destroy cancels the episode handoff, even during the opening pause', async ({ page }) => {
	await mount(page, 'lamb', 2);
	await page.evaluate(() => {
		window.testCalls = [];
		window.testScene.step(
			() => window.testCalls.push('next'),
			() => window.testCalls.push('load')
		);
		window.testScene.destroy();
	});
	await page.clock.fastForward(15000);
	expect(await page.evaluate(() => window.testCalls)).toEqual([]);
});

test.describe('bedtime', () => {
	const calls = (page: Page) => page.evaluate(() => window.testCalls);
	const darkness = (page: Page) => page.evaluate(() => window.testParts('dimmer')[0].alpha);
	const headSize = (page: Page) =>
		page.evaluate(() => {
			const matrix = window.testParts('head')[0].worldTransform;
			return Math.hypot(matrix.a, matrix.b);
		});
	test.beforeEach(async ({ page }) => {
		await page.evaluate(() => {
			window.testCalls = [];
			const note = (event: string) => () => window.testCalls.push(event);
			window.BS.sleepSound.start = (night, session) => {
				window.testCalls.push(night);
				return {
					breathe: note('breath'),
					unlock: note('unlock'),
					fadeOut: note('fade'),
					stop: () => {
						session?.stop();
						window.testCalls.push('stop');
					}
				};
			};
		});
	});

	for (const [scene, night, text] of [
		['puffin', 'waves', 'Lundin svevur. Sov væl!'],
		['fish', 'ripples', 'Lundin er mettur og svevur.'],
		['lamb', 'wind', 'Lambið er komið heim og svevur.'],
		['seal', 'ripples', 'Kópurin svevur. Sov væl!'],
		['fulmar', 'waves', 'Havhesturin svevur. Sov væl!'],
		['hare', 'wind', 'Haran svevur. Sov væl!'],
		['collie', 'wind', 'Seyðahundurin svevur. Sov væl!']
	]) {
		test(
			scene + ' sleeps in close-up, peeks and reopens at the same bedtime pose',
			async ({ page }) => {
				await mount(page, scene, 12, 11);
				await page.evaluate(() => window.testScene.step());
				await page.clock.fastForward(12000);
				const awake = await headSize(page);
				await page.evaluate(() => window.testScene.fallAsleep());
				await page.clock.fastForward(4000);
				expect(await headSize(page)).toBeGreaterThan(awake * 1.4);
				expect(await eyeClosed(page)).toBe(true);
				expect(await caption(page)).toBe(text);
				await expect(canvas(page)).toHaveAccessibleName(new RegExp('12 av 12 · ' + text + '$'));
				expect(await page.evaluate(() => window.testParts('sleep')[0].visible)).toBe(true);
				expect(await calls(page)).toEqual([night, 'breath']);
				const picture = () => page.evaluate(() => document.querySelector('canvas')!.toDataURL());
				const asleep = await picture();
				await page.evaluate(() => window.testScene.element.click());
				await page.clock.fastForward(410);
				expect(await calls(page)).toContain('unlock');
				expect(await eyeClosed(page)).toBe(false);
				await page.clock.fastForward(1650);
				expect(await eyeClosed(page)).toBe(true);
				await mount(page, scene, 12, 12);
				expect((await picture()) === asleep).toBe(true);
			}
		);
	}

	test('counts time already slept and stays dark and silent on a late return', async ({ page }) => {
		await page.evaluate(() => {
			window.BS.components.scene.dimAfterMs = 60000;
		});
		await mount(page, 'puffin', 2, 2, 59500);
		await page.clock.fastForward(499);
		expect(await calls(page)).toEqual(['waves', 'breath']);
		expect(await darkness(page)).toBe(0);
		await page.clock.fastForward(1);
		expect(await calls(page)).toContain('fade');
		await page.clock.fastForward(20000);
		expect(await darkness(page)).toBeGreaterThan(0.7);
		await mount(page, 'puffin', 2, 2, 60000);
		const events = await calls(page);
		expect(events.at(-1)).toBe('stop');
		await page.evaluate(() => window.testScene.stir());
		await page.clock.fastForward(410);
		expect(await eyeClosed(page)).toBe(false);
		expect(await darkness(page)).toBeGreaterThan(0.7);
		expect(await calls(page)).toEqual(events);
	});

	test('destroy stops sound during the close-up and during the fade', async ({ page }) => {
		await mount(page, 'fish', 1);
		await page.evaluate(() => {
			window.testScene.fallAsleep();
			window.testScene.destroy();
		});
		expect(await calls(page)).toEqual(['ripples', 'stop']);
		await page.evaluate(() => {
			window.BS.components.scene.dimAfterMs = 100;
		});
		await mount(page, 'fish', 1, 1);
		await page.clock.fastForward(110);
		expect(await calls(page)).toContain('fade');
		await page.evaluate(() => window.testScene.destroy());
		const stopped = await calls(page);
		expect(stopped.at(-1)).toBe('stop');
		await page.clock.fastForward(25000);
		expect(await calls(page)).toEqual(stopped);
	});
});

test('the sleep letters keep their place beside the lamb and the hare on long trips', async ({
	page
}) => {
	// Both sleepers change size or place as the trip grows.
	for (const scene of ['lamb', 'hare']) {
		const offsets = [];
		for (const total of [1, 12]) {
			await mount(page, scene, total, total);
			offsets.push(
				await page.evaluate(() => {
					const letters = window.testParts('sleep')[0].getGlobalPosition();
					const head = window.testParts('head')[0].getBounds();
					return {
						x: (letters.x - head.left) / head.width,
						y: (letters.y - head.top) / head.height
					};
				})
			);
		}
		expect(offsets[1].x, scene).toBeCloseTo(offsets[0].x, 1);
		expect(offsets[1].y, scene).toBeCloseTo(offsets[0].y, 1);
	}
});

test('its sounds are real Web Audio, and quiet', async ({ page }) => {
	// Rendered into memory, because a headless browser may have no speakers.
	const levels = await page.evaluate(async () => {
		const levels: number[] = [];
		for (const night of ['waves', 'ripples', 'wind']) {
			const context = new OfflineAudioContext(1, 5 * 48000, 48000);
			Object.defineProperty(context, 'state', { value: 'running' });
			// The offline stand-in lacks the live AudioContext constructor's type.
			(window as any).AudioContext = function () {
				return context;
			};
			window.BS.sleepSound.start(night).breathe();
			const samples = (await context.startRendering()).getChannelData(0);
			levels.push(samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0));
		}
		return levels;
	});
	for (const level of levels) {
		expect(level).toBeGreaterThan(0.01);
		expect(level).toBeLessThan(0.15);
	}
});

for (const [scene, marker] of [
	['seal', 'bubble'],
	['fulmar', 'wave'],
	['hare', 'dandelion'],
	['collie', 'ewe']
]) {
	test(
		scene + ' leaves a countable gap and removes just one ' + marker + ' on its cue',
		async ({ page }) => {
			for (const total of [1, 3, 6, 7, 12, 14]) {
				await mount(page, scene, total);
				const result = await page.evaluate(
					({ total, marker }) => {
						const trip = window.testScene;
						const parts = window.testParts(marker);
						const visible = () => parts.filter((part) => part.worldVisible);
						trip.seek(trip.timeline.arrive);
						const initial = visible().map((part) => part.getBounds());
						const separate = initial.every((a, i) =>
							initial
								.slice(i + 1)
								.every(
									(b) =>
										a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom
								)
						);
						const counts = [];
						for (let done = 0; done < total; done++) {
							const when = trip.timeline.start(done) + trip.beats[2].time;
							trip.seek(when - 1);
							const before = visible().length;
							trip.seek(when);
							const after = visible().length;
							trip.seek(
								done + 1 === total ? trip.timeline.duration : trip.timeline.start(done + 1) - 1
							);
							counts.push({ removed: before - after, remaining: visible().length });
						}
						return { separate, initial: initial.length, counts };
					},
					{ total, marker }
				);
				expect(result.separate, 'total ' + total).toBe(true);
				expect(result.initial).toBe(Math.min(12, total));
				expect(result.counts).toEqual(
					Array.from({ length: total }, (_, i) => ({
						removed: 1,
						remaining: Math.min(12, total - i - 1)
					}))
				);
			}
		}
	);
}

test('the seal and hare touch the next marker with their nose', async ({ page }) => {
	for (const [scene, marker] of [
		['seal', 'bubble'],
		['hare', 'dandelion']
	]) {
		for (const total of [1, 3, 12, 14]) {
			await mount(page, scene, total);
			const touches = await page.evaluate(
				({ marker, total }) => {
					const trip = window.testScene;
					const beat = trip.beats[2].time - 1;
					return [0, total - 1].every((done) => {
						trip.seek(trip.timeline.start(done) + beat);
						const target = window.testParts(marker)[0].getBounds();
						const { x, y } = window.testStory.anchors().contact;
						const tip = window.testStage.front.toGlobal(new PIXI.Point(x, y));
						return target.contains(tip.x, tip.y);
					});
				},
				{ marker, total }
			);
			expect(touches, scene + ' with ' + total).toBe(true);
		}
	}
});

test('the hare bounds in from the left and plants all four feet before it sniffs', async ({
	page
}) => {
	await mount(page, 'hare', 3);
	const result = await page.evaluate(() => {
		const trip = window.testScene;
		const story = window.testStory;
		const stage = window.testStage;
		trip.seek(trip.timeline.opening);
		const entry = window.testParts('hare')[0].getBounds().right;
		trip.seek(trip.timeline.opening + (trip.timeline.arrive - trip.timeline.opening) / 2);
		const clearance = story.ground(0) - story.anchors().origin.y;
		const paws = window.testParts('hock').concat(window.testParts('forepaw'));
		const [launch, landing, sniff] = trip.beats;
		const positions = [
			trip.timeline.hold,
			(trip.timeline.hold + launch.time) / 2,
			landing.time,
			sniff.time
		].map((ms) => {
			trip.seek(trip.timeline.start(0) + ms);
			return paws.map((paw) => stage.front.toLocal(new PIXI.Point(), paw));
		});
		return { entry, clearance, positions };
	});
	expect(result.entry).toBeLessThan(0);
	expect(result.clearance).toBeGreaterThan(15);
	const [ready, crouch, land, sniff] = result.positions;
	expect(ready).toHaveLength(4);
	for (let i = 0; i < ready.length; i++) {
		expect(crouch[i].y).toBeCloseTo(ready[i].y);
		expect(sniff[i].y).toBeCloseTo(land[i].y);
		expect(sniff[i].x).toBeCloseTo(land[i].x);
	}
});

test('the fulmar lifts out of a trough, clears one crest and drops back to the water', async ({
	page
}) => {
	for (const total of [1, 3, 6, 12, 14]) {
		await mount(page, 'fulmar', total);
		const passes = await page.evaluate((total) => {
			const trip = window.testScene;
			const [approach, over, clear] = trip.beats;
			const waves = window.testParts('wave');
			return [0, total - 1].map((done) => {
				const start = trip.timeline.start(done);
				trip.seek(start + approach.time);
				const lead = waves.filter((w) => w.worldVisible).sort((a, b) => a.x - b.x)[0];
				const surface = lead.y;
				function sample(time: number) {
					trip.seek(start + time);
					const { origin, contact } = window.testStory.anchors();
					return {
						ahead: lead.x - origin.x,
						height: surface - origin.y,
						span: origin.x - contact.x,
						gap: lead.getBounds().top - origin.y
					};
				}
				const before = sample(approach.time);
				const rising = sample(over.time - 250);
				const peak = sample(over.time);
				const falling = sample(over.time + 250);
				const after = sample(over.time + 0.69 * (clear.time - over.time));
				return { before, rising, peak, falling, after };
			});
		}, total);
		for (const { before, rising, peak, falling, after } of passes) {
			// The chest passes over the foam at speed, with the wing swept back.
			expect(before.height).toBeLessThan(76);
			expect(after.height).toBeLessThan(76);
			expect(rising.ahead).toBeGreaterThan(70);
			expect(Math.abs(peak.ahead)).toBeLessThan(12);
			expect(falling.ahead).toBeLessThan(-80);
			expect(peak.span).toBeGreaterThan(85);
			expect(peak.gap).toBeGreaterThan(19);
			expect(peak.gap).toBeLessThan(45);
			expect(peak.height).toBeGreaterThan(Math.max(before.height, after.height) + 40);
		}
	}
});

test('the fulmar follows the smaller swells between passes and on replay', async ({ page }) => {
	await mount(page, 'fulmar', 3);
	const points = await page.evaluate(() => {
		const trip = window.testScene;
		const start = trip.timeline.arrive;
		return [0, 370, 750, 1150, 0].map((ms) => {
			trip.seek(start + ms);
			return window.testStory.anchors().origin.y;
		});
	});
	expect(points[4]).toBeCloseTo(points[0]);
	expect(Math.max(...points) - Math.min(...points)).toBeGreaterThan(10);
	expect(Math.max(...points) - Math.min(...points)).toBeLessThan(23);
});

test('the fulmar touches down with wings open and folds them on the ledge', async ({ page }) => {
	await mount(page, 'fulmar', 1);
	const [touchdown, rest] = await page.evaluate(() => {
		const trip = window.testScene;
		const timing = window.BS.scene.stories.fulmar.timing;
		return [trip.timeline.bedtime - timing.home, trip.timeline.bedtime - 1].map((ms) => {
			trip.seek(ms);
			const wing = window.testParts('wing')[0];
			const { hind, origin, contact } = window.testStory.anchors();
			return { feet: hind!.y, spread: origin.x - contact.x, visible: wing.worldAlpha };
		});
	});
	expect(touchdown.feet).toBeCloseTo(rest.feet, 0);
	expect(touchdown.spread).toBeGreaterThan(85);
	expect(touchdown.visible).toBe(1);
	expect(rest.visible).toBe(0);
});

test('the seal can be followed underwater until its nose breaks the surface', async ({ page }) => {
	await mount(page, 'seal', 3);
	const path = await page.evaluate(() => {
		const trip = window.testScene;
		const [dive, rise, pop] = trip.beats;
		const swimmer = window.testParts('swimmer')[0];
		return [(dive.time + rise.time) / 2, rise.time, pop.time].map((ms) => {
			trip.seek(trip.timeline.start(0) + ms);
			return { x: swimmer.x, visible: swimmer.worldVisible && swimmer.worldAlpha > 0 };
		});
	});
	expect(path.map((p) => p.visible)).toEqual([true, true, false]);
	expect(path[1].x).toBeGreaterThan(path[0].x);
});

test('the first leap and glide leave room for the trailing feet and raised wings', async ({
	page
}) => {
	for (const scene of ['hare', 'fulmar']) {
		for (const total of [3, 14]) {
			await mount(page, scene, total);
			const outside = await page.evaluate((scene) => {
				const stage = window.testStage;
				stage.app.render = () => {};
				const actor = window.testParts(scene)[0];
				const trip = window.testScene;
				for (let time = 0; time < window.BS.scene.stories[scene].timing.step; time += 40) {
					trip.draw({ action: 'step', done: 0, time });
					const box = actor.getBounds();
					if (box.left < 0 || box.top < 0 || box.right > 960 || box.bottom > 540) return time;
				}
				return null;
			}, scene);
			expect(outside, scene + ' at ' + total).toBeNull();
		}
	}
});

test('long trips show twelve complete markers before and after scrolling', async ({ page }) => {
	for (const [name, marker] of [
		['lamb', 'stones'],
		['puffin', 'arc'],
		['fish', 'fish'],
		['collie', 'ewe'],
		['hare', 'dandelion'],
		['fulmar', 'wave'],
		['seal', 'bubble']
	]) {
		await mount(page, name, 68);
		const results = await page.evaluate((marker) => {
			const trip = window.testScene;
			return [0, 1, 42, 55, 56, 57, 0].map((done) => {
				trip.seek(trip.timeline.start(done));
				const boxes = window
					.testParts(marker)
					.filter((node) => node.worldVisible && node.worldAlpha > 0.5)
					.map((node) => node.getBounds());
				return {
					count: boxes.length,
					left: Math.min(...boxes.map((b) => b.left)),
					right: Math.max(...boxes.map((b) => b.right))
				};
			});
		}, marker);
		for (const [index, row] of results.entries()) {
			expect(row.count, name).toBe(index === 5 ? 11 : 12);
			expect(row.left, name).toBeGreaterThan(0);
			expect(row.right, name).toBeLessThan(960);
			expect(row.right, name).toBeGreaterThan(740);
		}
	}
});

test('the collie stays in proportion to the ewes when the queue fills the field', async ({
	page
}) => {
	for (const total of [3, 5, 6, 7, 12]) {
		await mount(page, 'collie', total);
		const heights = await page.evaluate(() => {
			window.testScene.seek(window.testScene.timeline.arrive);
			const dog = window.testParts('collie')[0].getBounds();
			const flock = window.testParts('ewe').map((ewe) => ewe.getBounds());
			return {
				dog: dog.height,
				ewe: Math.max(...flock.map((b) => b.height)),
				gap: Math.min(...flock.map((b) => b.left)) - dog.right
			};
		});
		expect(heights.dog).toBeLessThan(heights.ewe * 1.5);
		expect(heights.gap).toBeGreaterThan(0);
	}
});

test('long trips show the remaining count until every marker fits', async ({ page }) => {
	await mount(page, 'hare', 21);
	await seek(page, 6000);
	expect(await caption(page)).toBe('21 partur eftir');
	await step(page, 8, -500);
	expect(await caption(page)).toBe('13 partar eftir');
	await step(page, 9, -500);
	expect(await caption(page)).toBe('');
});
