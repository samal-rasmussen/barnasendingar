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
const mount = (page: Page, scene: string, total: number, done = 0, asleepMs = 0) =>
	page.evaluate(
		(options) => {
			window.testScene?.destroy();
			const trip = (window.testScene = window.BS.components.scene({
				...options,
				quality: { height: 540, begin() {}, sample: () => 540, finish() {} }
			}));
			document.getElementById('root')!.replaceChildren(trip.element);
		},
		{ scene, total, done, asleepMs }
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

test('long trips show the remaining count until every marker fits', async ({ page }) => {
	await mount(page, 'hare', 21);
	await seek(page, 6000);
	expect(await caption(page)).toBe('21 partur eftir');
	await step(page, 8, -500);
	expect(await caption(page)).toBe('13 partar eftir');
	await step(page, 9, -500);
	expect(await caption(page)).toBe('');
});
