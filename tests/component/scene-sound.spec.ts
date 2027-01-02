import { test, expect } from '@playwright/test';
import { pauseClock } from '../fixtures/clock.ts';
import { loadComponents } from './mount.ts';

test('each animal sounds on its cue without recordings and cancels the cue on seek', async ({
	page
}) => {
	await pauseClock(page);
	await page.route('**/assets/sounds/**', (route) => route.abort());
	await loadComponents(page, ['scene']);
	for (const [name, beat] of [
		['lamb', 'Lendir'],
		['hare', 'Fræini flúgva'],
		['seal', 'Bløðran brestur'],
		['fulmar', 'Yvir alduni'],
		['collie', 'Setur labban niður']
	]) {
		const result = await page.evaluate(
			async ({ name, beat }) => {
				const scene = window.BS.components.scene({ scene: name, done: 0, total: 3 });
				document.getElementById('root')!.appendChild(scene.element);
				const moment = scene.beats.find((entry) => entry.label === beat);
				if (!moment) throw new Error('Missing beat ' + beat);
				const contact = scene.timeline.start(1) + moment.time;
				async function render(animal: number, outside: number, cancel = false) {
					const context = new OfflineAudioContext(1, 24000, 48000);
					Object.defineProperty(context, 'state', { value: 'running' });
					// Each offline context can render only once, so opt out of LG reuse.
					Object.defineProperty(context, 'close', { value: () => Promise.resolve() });
					// Offline contexts have a different constructor from live audio.
					(window as any).AudioContext = function () {
						return context;
					};
					scene.mix(animal, outside);
					// A cue 25 ms away at quarter speed should play 100 ms from now.
					scene.playFrom(contact - 25, 0.25, () => {});
					if (cancel) scene.seek(contact);
					const data = (await context.startRendering()).getChannelData(0);
					const peak = (start: number, end: number) =>
						data.slice(start * 48, end * 48).reduce((max, v) => Math.max(max, Math.abs(v)), 0);
					scene.seek(contact);
					return { before: peak(0, 95), hit: peak(100, 210), whole: peak(0, 500) };
				}
				const levels = {
					animal: await render(1, 0),
					outside: await render(0, 1),
					muted: await render(0, 0),
					cancelled: await render(1, 1, true)
				};
				scene.destroy();
				return levels;
			},
			{ name, beat }
		);
		expect(result.animal.before, name).toBe(0);
		expect(result.animal.hit, name).toBeGreaterThan(0.02);
		expect(result.animal.whole, name).toBeLessThan(0.22);
		expect(result.outside.whole, name).toBeGreaterThan(0);
		expect(result.muted.whole, name).toBe(0);
		expect(result.cancelled.whole, name).toBe(0);
	}
});

test('each trip loads playable recordings and reuses them on replay', async ({ page }) => {
	await pauseClock(page);
	await loadComponents(page, ['scene']);
	const recordings: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/assets/sounds/')) recordings.push(request.url().split('/').pop()!);
	});
	await page.evaluate(() => {
		window.AudioContext = class extends AudioContext {
			constructor() {
				super();
				window.testContext = this;
			}
		};
		window.testDecoded = [];
		const decode = AudioContext.prototype.decodeAudioData;
		AudioContext.prototype.decodeAudioData = function (bytes, success, failed) {
			return decode.call(
				this,
				bytes,
				(buffer) => {
					window.testDecoded.push(buffer.getChannelData(0).some((value) => Math.abs(value) > 0.05));
					if (success) success(buffer);
				},
				failed
			);
		};
	});
	// Only the clips new to this stretch should be fetched. In particular the
	// first arrival needs neither the chick's call nor the bedtime rustle.
	const expected: string[] = [];
	for (const [name, stretch, ...newFiles] of [
		[
			'puffin',
			'arrive',
			'wing.wav',
			'paw.wav',
			'grass.wav',
			'flutter.wav',
			'swells.mp3',
			'sea.mp3',
			'breeze.mp3',
			'gulls.wav'
		],
		['puffin', 'trip', 'wool.wav', 'peep.wav'],
		['puffin', 'bed', 'nest.wav'],
		['fulmar', 'trip', 'breaker.wav'],
		['hare', 'trip', 'birds.wav', 'pasture.mp3', 'stream.mp3', 'rustle.wav', 'sniff.wav'],
		['collie', 'arrive', 'woof.wav', 'pant.wav'],
		['collie', 'trip', 'ewe.wav'],
		['lamb', 'trip', 'lamb.wav', 'chime.wav'],
		['fish', 'trip', 'pop.wav', 'gulp.wav', 'purr.wav', 'inlet.mp3'],
		['seal', 'trip', 'splash.wav', 'coo.wav', 'bubbles.wav', 'huff.wav'],
		['lamb', 'trip']
	]) {
		await page.evaluate(
			({ scene, stretch }) => {
				const trip = (window.testScene = window.BS.components.scene({ scene, done: 0, total: 3 }));
				if (stretch === 'arrive') trip.arrive();
				else trip.playFrom(stretch === 'bed' ? trip.timeline.bedtime : 0, 1, () => {});
			},
			{ scene: name, stretch }
		);
		// A trip asks for its recordings on the first frame after its output starts.
		await expect.poll(() => page.evaluate(() => window.testContext.state)).toBe('running');
		expected.push(...newFiles);
		// Pixi's loader sends for each and passes it on from timers, so keep the clock going.
		await expect
			.poll(
				async () => {
					await page.clock.runFor(50);
					return page.evaluate(() => window.testDecoded);
				},
				{ intervals: [20] }
			)
			.toEqual(Array(expected.length).fill(true));
		expect(recordings.toSorted()).toEqual(expected.toSorted());
		await page.evaluate(() => window.testScene.destroy());
	}
});

test('a slow recording leaves the others usable and only a failed clip needs a retry', async ({
	page
}) => {
	await loadComponents(page, ['scene']);
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/assets/sounds/')) requests.push(request.url().split('/').pop()!);
	});
	let release!: () => void;
	const slow = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route('**/assets/sounds/lamb.wav', async (route) => {
		await slow;
		await route.continue();
	});
	await page.route('**/assets/sounds/wool.wav', (route) => route.abort(), { times: 1 });
	const recordings = await page.evaluateHandle(() => {
		const context = new AudioContext();
		const audio = window.BS.audio;
		return {
			load: () => audio.load(context, ['lamb.wav', 'grass.wav', 'wool.wav']),
			ready: (file: string) =>
				audio.sample(context, context.destination, file, context.currentTime, 0, 1),
			close: () => context.close()
		};
	});
	try {
		await recordings.evaluate((clips) => clips.load());
		await expect.poll(() => recordings.evaluate((clips) => clips.ready('grass.wav'))).toBe(true);
		expect(await recordings.evaluate((clips) => clips.ready('lamb.wav'))).toBe(false);
		await expect
			.poll(() =>
				recordings.evaluate((clips) => {
					clips.load();
					return clips.ready('wool.wav');
				})
			)
			.toBe(true);
		release();
		await expect.poll(() => recordings.evaluate((clips) => clips.ready('lamb.wav'))).toBe(true);
		expect(requests.toSorted()).toEqual(['grass.wav', 'lamb.wav', 'wool.wav', 'wool.wav']);
	} finally {
		release();
		await recordings.evaluate((clips) => clips.close());
	}
});
