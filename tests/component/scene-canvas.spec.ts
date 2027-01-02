import { test, expect } from '@playwright/test';
import { pauseClock } from '../fixtures/clock.ts';
import { loadComponents } from './mount.ts';

test.beforeEach(async ({ page }) => {
	await pauseClock(page);
	await loadComponents(page, ['scene']);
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
		BS.reportSceneQuality = (report) =>
			window.testCalls.push(
				[
					report.scene,
					report.step,
					report.total,
					report.start_height,
					report.end_height,
					report.next_height
				].join('/')
			);
		document.getElementById('root')!.appendChild(trip.element);
		trip.step(
			() => window.testCalls.push('next'),
			() => window.testCalls.push('quiet')
		);
	});
	const canvas = page.locator('.scene canvas');
	const first = await canvas.elementHandle();
	await expect(canvas).toHaveAttribute('height', '720');
	// The quiet opening is not measured, so a few long frames cross it.
	for (const ms of [450, 450, 450, 300]) await page.clock.fastForward(ms);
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
	expect(await page.evaluate(() => window.testCalls)).toEqual([
		'quiet',
		'lamb/1/3/720/540/540',
		'next'
	]);
	await page.evaluate(() => window.testScene.destroy());
	await expect(canvas).toHaveAttribute('width', '0');
});

test('each story can change the distant shore and near flowers independently', async ({ page }) => {
	for (const scene of await page.evaluate(() => window.BS.stories().map((story) => story.id))) {
		const counts = await page.evaluate((scene) => {
			const shores = new Set<string>();
			const borders = new Set<string>();
			// The layers differ at any size, and the smallest is the quickest to paint.
			const quality = { height: 540, begin() {}, sample: () => 540, finish() {} };
			function picture(background: number, flowers: number) {
				const trip = window.BS.components.scene({
					scene,
					total: 3,
					done: 0,
					scenery: { background, flowers },
					quality
				});
				trip.seek(0);
				const canvas = trip.element.querySelector('canvas')!;
				const strip = document.createElement('canvas');
				strip.width = 480;
				strip.height = 48;
				const context = strip.getContext('2d')!;
				function band(top: number) {
					context.drawImage(
						canvas,
						0,
						(top * canvas.height) / 540,
						canvas.width,
						(96 * canvas.height) / 540,
						0,
						0,
						480,
						48
					);
					return strip.toDataURL();
				}
				const result = { shore: band(158), border: band(444) };
				trip.destroy();
				return result;
			}
			const first = picture(1, 1);
			shores.add(first.shore);
			borders.add(first.border);
			for (let n = 2; n <= 4; n++) {
				const coast = picture(n, 1);
				const meadow = picture(1, n);
				if (coast.border !== first.border || meadow.shore !== first.shore)
					throw new Error('Changing one layer changed the other');
				shores.add(coast.shore);
				borders.add(meadow.border);
			}
			return [shores.size, borders.size];
		}, scene);
		expect(counts, scene).toEqual([4, 4]);
	}
});

test('all stories can seek back through bedtime to the same moving picture', async ({ page }) => {
	for (const scene of await page.evaluate(() => window.BS.stories().map((story) => story.id))) {
		const same = await page.evaluate((scene) => {
			const quality = { height: 540, begin() {}, sample: () => 540, finish() {} };
			const trip = window.BS.components.scene({ scene, total: 14, done: 0, quality });
			const canvas = trip.element.querySelector('canvas')!;
			const t = trip.timeline;
			/** A number that any other picture would change, quicker to make than a PNG. */
			function picture(time: number) {
				trip.seek(time);
				const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
				let sum = 0;
				for (const pixel of new Uint32Array(data.buffer)) sum = (Math.imul(sum, 31) + pixel) | 0;
				return sum;
			}
			const a = t.start(1) + trip.beats[1].time;
			const b = t.start(13) + trip.beats[1].time;
			const early = picture(a);
			const late = picture(b);
			const night = picture(t.duration);
			// Change the wording and width of the caption before returning to bed.
			const last = picture(t.start(13) - 500);
			const matched =
				early !== late &&
				night !== late &&
				picture(b) === late &&
				picture(a) === early &&
				picture(t.duration) === night &&
				picture(t.start(13) - 500) === last;
			trip.destroy();
			return matched;
		}, scene);
		expect(same, scene).toBe(true);
	}
});

test('a rendering failure releases the stage and still hands the episode over once', async ({
	page
}) => {
	await page.evaluate(() => {
		const BS = window.BS;
		const open = BS.audio.open;
		BS.audio.open = (...args) => {
			const session = open(...args);
			const stop = session.stop;
			session.stop = () => {
				window.testCalls.push('silent');
				stop();
			};
			return session;
		};
		const direct = BS.scene.direct;
		BS.scene.direct = (...args) => {
			const draw = direct(...args);
			return (...args) => {
				if (args[0].action === 'step') throw new Error('lost surface');
				return draw(...args);
			};
		};
		window.testCalls = [];
		BS.logError = (_message, error) => {
			if (error instanceof Error) window.testCalls.push(error.message);
		};
		const trip = (window.testScene = BS.components.scene({ scene: 'puffin', done: 1, total: 3 }));
		document.getElementById('root')!.appendChild(trip.element);
		trip.step(
			() => window.testCalls.push('done'),
			() => window.testCalls.push('load')
		);
	});
	const scene = page.locator('.scene');
	await expect(scene.getByRole('img')).toBeVisible();
	await page.clock.fastForward(3200);
	await expect(scene.getByRole('status')).toBeVisible();
	await expect(scene.locator('canvas')).toHaveAttribute('width', '0');
	await expect(scene.locator('svg')).toHaveCount(0);
	expect(await page.evaluate(() => window.testCalls)).toEqual(['lost surface', 'silent']);
	await page.clock.fastForward(10000);
	expect(await page.evaluate(() => window.testCalls)).toEqual([
		'lost surface',
		'silent',
		'load',
		'done'
	]);
});

test('a failure building a story releases its textures and skips the interlude', async ({
	page
}) => {
	const calls = await page.evaluate(() => {
		const events: string[] = [];
		const BS = window.BS;
		BS.logError = () => events.push('error');
		BS.scene.stories.lamb.build = (_total, stage) => {
			const texture = stage.paint(12, 12, 6, 6, () => {}).texture;
			texture.baseTexture.once('dispose', () => events.push('disposed'));
			throw new Error('incomplete story');
		};
		const trip = BS.components.scene({ scene: 'lamb', total: 2, done: 0 });
		trip.arrive(
			() => events.push('next'),
			() => events.push('load')
		);
		trip.destroy();
		return events;
	});
	expect(calls).toEqual(['error', 'disposed', 'load', 'next']);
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
	const still = await picture();
	await page.clock.fastForward(2500);
	expect((await picture()) === still).toBe(true);
	expect(await page.evaluate(() => window.testCalls)).toEqual(['breath', 'breath', 'fade']);
	await page.evaluate(() => window.testScene.destroy());
});
