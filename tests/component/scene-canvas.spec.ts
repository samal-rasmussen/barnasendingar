import { test, expect } from '@playwright/test';
import { pauseClock } from '../fixtures/clock.ts';
import { loadComponents } from './mount.ts';

test.beforeEach(async ({ page }) => {
	await pauseClock(page);
	await loadComponents(page, ['scene']);
	await page.addScriptTag({ url: '/vendor/pixi/pixi.min.js' });
});

test('the fitted stage drops resolution in place and hands off the episode once', async ({
	page
}) => {
	await page.addScriptTag({ url: '/core/storage.js' });
	await page.addScriptTag({ url: '/core/scene-quality.js' });
	await page.evaluate(() => {
		const BS = window.BS;
		const trip = (window.testScene = BS.components.scene({
			scene: 'lamb',
			done: 0,
			total: 3,
			quality: BS.sceneQuality(true)
		}));
		window.testCalls = [];
		document.getElementById('root')!.appendChild(trip.element);
		trip.step(
			() => window.testCalls.push('next'),
			() => window.testCalls.push('quiet')
		);
	});
	const canvas = page.locator('.scene canvas');
	const first = await canvas.elementHandle();
	await expect(canvas).toHaveAttribute('height', '720');
	await page.clock.runFor(1650);
	// Simulate missed frames during the run-up without slowing the whole browser down.
	for (let i = 0; i < 16; i++) await page.clock.fastForward(55);
	await expect(canvas).toHaveAttribute('height', '540');
	await expect(canvas).toHaveAttribute('width', '960');
	expect(await canvas.evaluate((c, old) => c === old, first)).toBe(true);
	expect(await page.evaluate(() => window.BS.sceneQuality(true).height)).toBe(540);
	await page.clock.fastForward(8350);
	expect(await page.evaluate(() => window.testCalls)).toEqual(['quiet']);
	await page.clock.fastForward(1000);
	await expect(canvas).toHaveAccessibleName('Lambið · 1 av 3');
	expect(await page.evaluate(() => window.testCalls)).toEqual(['quiet', 'next']);
	await page.evaluate(() => window.testScene.destroy());
	await expect(canvas).toHaveAttribute('width', '0');
});

test('all three stories can seek back through bedtime to the same moving picture', async ({
	page
}) => {
	for (const scene of ['puffin', 'fish', 'lamb']) {
		const same = await page.evaluate((scene) => {
			const trip = window.BS.components.scene({ scene, total: 14, done: 0 });
			const canvas = trip.element.querySelector('canvas')!;
			const t = trip.timeline;
			function picture(time: number) {
				trip.seek(time);
				return canvas.toDataURL();
			}
			const a = t.start(1) + trip.beats[1].time;
			const b = t.start(13) + trip.beats[1].time;
			const early = picture(a);
			const late = picture(b);
			const night = picture(t.duration);
			const matched =
				early !== late &&
				night !== late &&
				picture(b) === late &&
				picture(a) === early &&
				picture(t.duration) === night;
			trip.destroy();
			return matched;
		}, scene);
		expect(same, scene).toBe(true);
	}
});

test('a rendering error keeps the count, timing and final callback on SVG', async ({ page }) => {
	await page.evaluate(() => {
		const BS = window.BS;
		const create = BS.scene.coast;

		BS.scene.coast = (...args) => {
			const picture = create(...args);
			const draw = picture.show;
			picture.show = (moment, day) => {
				if (moment.frame.action === 'step') throw new Error('lost surface');
				draw(moment, day);
			};
			return picture;
		};
		window.testCalls = [];
		BS.logError = (_message, error) => {
			if (error instanceof Error) window.testCalls.push(error.message);
		};
		const trip = (window.testScene = BS.components.scene({ scene: 'puffin', done: 1, total: 3 }));
		document.getElementById('root')!.appendChild(trip.element);
		trip.step(() => window.testCalls.push('done'));
	});
	await expect(page.locator('.scene canvas')).toHaveCount(1);
	await page.clock.fastForward(3200);
	await expect(page.locator('.scene canvas')).toHaveCount(0);
	await expect(page.locator('.scene-arc-done')).toHaveCount(1);
	await page.clock.fastForward(10000);
	await expect(page.locator('.scene-arc-done')).toHaveCount(2);
	expect(await page.evaluate(() => window.testCalls)).toEqual(['lost surface', 'done']);
});

test('the sleeping animal breathes in time, rests after the fade and stirs without restarting the sound', async ({
	page
}) => {
	await page.evaluate(() => {
		const BS = window.BS;
		window.testCalls = [];
		BS.components.scene.dimAfterMs = 5000;
		BS.sleepSound.start = (_night, session) => ({
			breathe: () => window.testCalls.push('breath'),
			fadeOut: () => window.testCalls.push('fade'),
			unlock: () => {},
			stop: () => session?.stop()
		});
		const trip = (window.testScene = BS.components.scene({ scene: 'fish', done: 3, total: 3 }));
		document.getElementById('root')!.appendChild(trip.element);
	});
	const picture = () =>
		page.evaluate(() => document.querySelector('canvas')!.toDataURL('image/jpeg'));
	const first = await picture();
	await page.clock.fastForward(1800);
	expect((await picture()) !== first).toBe(true);
	await page.clock.fastForward(2900);
	expect(await page.evaluate(() => window.testCalls)).toEqual(['breath', 'breath']);
	await page.clock.fastForward(400);
	await page.clock.fastForward(21000);
	const dim = await picture();
	await page.clock.fastForward(3000);
	expect((await picture()) === dim).toBe(true);
	await page.evaluate(() => window.testScene.stir());
	await page.clock.fastForward(450);
	expect((await picture()) !== dim).toBe(true);
	await page.clock.fastForward(2500);
	await expect(page.locator('.scene')).not.toHaveClass(/scene-stirring/);
	expect(await page.evaluate(() => window.testCalls)).toEqual(['breath', 'breath', 'fade']);
	await page.evaluate(() => window.testScene.destroy());
});

test('the chick stays in view and answers before the parent lands', async ({ page }) => {
	const results = await page.evaluate(() => {
		const BS = window.BS;
		const build = BS.scene.roost;
		let roost: Roost;
		let stage: PixiStage;
		BS.scene.roost = (picture, touchdown) => {
			stage = picture.stage;
			// Only the geometry matters for this sweep. Skip the final bitmap submission.
			stage.finish = () => {};
			return (roost = build(picture, touchdown));
		};
		return [1, 3, 12, 14].map((total) => {
			const trip = BS.components.scene({ scene: 'puffin', total, done: total - 1 });
			let highest = 0,
				right = 0,
				answered = false;
			const start = trip.timeline.start(total - 1);
			for (let ms = 0; ms < trip.beats[2].time; ms += 40) {
				trip.seek(start + ms);
				const edge = stage.root.toLocal({ x: 30, y: -34 }, roost.chick);
				right = Math.max(right, edge.x);
				highest = Math.min(highest, roost.chick.y + 104);
				if (roost.peep.scale.x > 0.7) answered = true;
			}
			trip.destroy();
			return { highest, right, answered };
		});
	});
	for (const result of results) {
		expect(result.answered).toBe(true);
		expect(result.highest).toBeLessThan(-15);
		expect(result.right).toBeLessThan(960);
	}
});

test('the fish goes nose first into the moving bill from either row', async ({ page }) => {
	const distances = await page.evaluate(() => {
		const api = window.BS.scene;
		const make = api.supper;
		let fish: PixiNode;
		api.supper = (picture) => {
			const food = make(picture);
			const draw = food.fish;
			food.fish = (layer) => {
				const node = draw(layer);
				if (layer === food.next) fish = node;
				return node;
			};
			return food;
		};
		const picture = api.coast(document.createElement('canvas'), 'fish', 540);
		const story = api.eating(14, picture);
		const result = [0, 7, 8, 13].map((done) => {
			story.place(done);
			return [0, 130].map((after) => {
				story.step(done, story.beats[1].time + after);
				const mouth = story.anchors().contact;
				const nose = picture.front.toLocal({ x: -45, y: -21 }, fish);
				return Math.hypot(mouth.x - nose.x, mouth.y - nose.y);
			});
		});
		picture.stage.destroy();
		return result.flat();
	});
	for (const distance of distances) expect(distance).toBeLessThan(1);
});

test('the red admiral visits the lamb in daylight and stays away after sunset', async ({
	page
}) => {
	const visits = await page.evaluate(() => {
		const api = window.BS.scene;
		const make = api.butterfly;
		let insect: PixiNode;
		api.butterfly = (...args) => {
			const butterfly = make(...args);
			insect = butterfly.node;
			return butterfly;
		};
		const trip = window.BS.components.scene({ scene: 'lamb', total: 5, done: 0 });
		// Both landings would normally be followed by a visit. Seek back into daylight too.
		const result = [1, 4, 1].map((done) => {
			trip.draw({ action: 'rest', done, time: 1400 });
			return insect.visible && insect.alpha > 0;
		});
		trip.destroy();
		return result;
	});
	expect(visits).toEqual([true, false, true]);
});

test('the bell swings from the same loop on the scarf through the jump and bedtime', async ({
	page
}) => {
	const poses = await page.evaluate(() => {
		const api = window.BS.scene;
		const make = api.riggedLamb;
		let scarf: PixiNode, bell: PixiNode;
		let band: Piece;
		api.riggedLamb = (stage, parent, art, stance) => {
			band = art.scarf;
			const sprite = stage.sprite;
			stage.sprite = (layer, piece, ...args) => {
				const node = sprite(layer, piece, ...args);
				if (piece === band) scarf = node;
				if (piece === art.bell) bell = node;
				return node;
			};
			const rig = make(stage, parent, art, stance);
			stage.sprite = sprite;
			return rig;
		};
		const trip = window.BS.components.scene({ scene: 'lamb', total: 3, done: 0 });
		const t = trip.timeline;
		const times = trip.beats.map((beat) => t.start(0) + beat.time);
		const result = [t.start(0), ...times, t.bedtime, t.duration].map((time) => {
			trip.seek(time);
			const loop = scarf.toLocal({ x: 0, y: 0 }, bell);
			// Pixi returns sprite-local texture pixels. Compare with the painted loop in stage units.
			return {
				x: (loop.x * band.w) / band.image.width,
				y: (loop.y * band.h) / band.image.height,
				angle: bell.rotation
			};
		});
		trip.destroy();
		return result;
	});
	for (const pose of poses) {
		expect(pose.x).toBeCloseTo(17);
		expect(pose.y).toBeCloseTo(14);
	}
	expect(poses.some((pose) => Math.abs(pose.angle - poses[0].angle) > 0.1)).toBe(true);
});

test('all four hooves clear the stones on a long jump, a short jump and a scrolling trip', async ({
	page
}) => {
	const runs = await page.evaluate(() => {
		const api = window.BS.scene;
		const draw = api.lambPieces;
		return [1, 3, 5, 12, 14].map((total) => {
			const picture = api.coast(document.createElement('canvas'), 'lamb', 540);
			let wool: LambPieces;
			api.lambPieces = (paint) => (wool = draw(paint));
			// Work in meadow coordinates. Check the edges of the hoof against the top
			// of this wall and the next, even while the camera zooms or the path scrolls.
			const feet: PixiNode[] = [],
				walls: PixiNode[] = [];
			const sprite = picture.stage.sprite;
			picture.stage.sprite = (parent, piece, ...args) => {
				if (piece === wool?.hoof) feet.push(parent);
				if (piece === picture.wall) walls.push(parent);
				return sprite(parent, piece, ...args);
			};
			const story = api.jumping(total, picture);
			story.place(0);
			let closest = Infinity;
			for (let t = 0; t <= story.timing.step; t += 10) {
				story.step(0, t);
				for (const wall of walls.slice(0, 2)) {
					const left = picture.world.toLocal({ x: -52, y: -105 }, wall);
					const right = picture.world.toLocal({ x: 52, y: 0 }, wall);
					for (const foot of feet) {
						const corners = [
							[-8, 0],
							[-8, 8],
							[13, 8],
							[10, 0]
						].map(([x, y]) => picture.front.toLocal({ x, y }, foot));
						const gap = Math.max(
							left.x - Math.max(...corners.map((p) => p.x)),
							Math.min(...corners.map((p) => p.x)) - right.x,
							left.y - Math.max(...corners.map((p) => p.y))
						);
						closest = Math.min(closest, gap);
					}
				}
			}
			picture.stage.destroy();
			return { total, feet: feet.length, closest };
		});
	});
	for (const run of runs) {
		expect(run.feet).toBe(4);
		expect(Number.isFinite(run.closest)).toBe(true);
		expect(run.closest, run.total + ' steps').toBeGreaterThan(0);
	}
});
