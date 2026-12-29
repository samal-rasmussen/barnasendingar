import { test, expect, type Page } from '@playwright/test';
import { loadComponents } from './mount.ts';
import { fulfillMasterPlaylist } from '../fixtures/hls.ts';

let playlistRequests: string[];

test.beforeEach(async ({ page }) => {
	playlistRequests = [];
	// Only master playlists are served, so the level playlists they point to fail.
	await page.route('https://video.test/**', (route) => {
		const url = route.request().url();
		if (!url.endsWith('/master.m3u8')) {
			return route.abort();
		}
		playlistRequests.push(url);
		return fulfillMasterPlaylist(route);
	});
	await page.addInitScript(() => {
		Element.prototype.requestFullscreen = () => Promise.resolve();
	});
	await page.clock.install();
	await loadComponents(page, ['player']);
	await page.evaluate(() => {
		window.testLevels = [];
		window.testEnded = 0;
		window.testTimes = [];
		window.testFullscreenChanges = [];
		window.testLogged = [];
		window.BS.logError = (message: string, details: unknown) =>
			window.testLogged.push(`${message} ${details}`);
		window.testRecoveries = 0;
		const recoverMediaError = window.Hls.prototype.recoverMediaError;
		window.Hls.prototype.recoverMediaError = function () {
			window.testRecoveries += 1;
			return recoverMediaError.call(this);
		};
		window.testPlayer = window.BS.components.player({
			onLevels: (levels: Array<{ height?: number }>) =>
				window.testLevels.push(levels.map((level) => level.height)),
			onEnded: () => (window.testEnded += 1),
			onTime: (position: number, duration: number) => window.testTimes.push([position, duration]),
			onFullscreenChange: (fullscreen: boolean) => window.testFullscreenChanges.push(fullscreen)
		});
		document.getElementById('root')!.appendChild(window.testPlayer.element);
	});
});

const load = (page: Page, src: string) =>
	page.evaluate((src) => window.testPlayer.load({ src, poster: '/favicon.png' }), src);
const levels = (page: Page) => page.evaluate(() => window.testLevels);
const endVideo = (page: Page) =>
	page.locator('video').evaluate((video) => video.dispatchEvent(new Event('ended')));
const logged = (page: Page) => page.evaluate(() => window.testLogged);
/** Makes the video report the given properties, such as `error` or `duration`. */
const fakeVideo = (page: Page, properties: Record<string, unknown>) =>
	page.locator('video').evaluate((video, properties) => {
		for (const [name, value] of Object.entries(properties)) {
			Object.defineProperty(video, name, { value, configurable: true });
		}
	}, properties);

test('keeps the buffer small enough for Samsung TVs', async ({ page }) => {
	await page.evaluate(() => {
		const loadSource = window.Hls.prototype.loadSource;
		window.Hls.prototype.loadSource = function (src: string) {
			window.testHlsConfig = this.config;
			return loadSource.call(this, src);
		};
	});
	await load(page, 'https://video.test/a/master.m3u8');

	const config = await page.evaluate(() => window.testHlsConfig);
	expect(config.maxMaxBufferLength).toBeLessThanOrEqual(30);
	expect(config.maxBufferSize).toBeLessThanOrEqual(20 * 1000 * 1000);
});

test('clears and reports levels for each source in the same video element', async ({ page }) => {
	await load(page, 'https://video.test/a/master.m3u8');
	await expect.poll(() => levels(page)).toEqual([[], [360, 720]]);
	expect(playlistRequests).toEqual(['https://video.test/a/master.m3u8']);
	await page.evaluate(() => {
		window.testFirstVideo = document.querySelector('video');
	});

	await load(page, 'https://video.test/b/master.m3u8');

	await expect.poll(() => levels(page)).toEqual([[], [360, 720], [], [360, 720]]);
	expect(playlistRequests).toEqual([
		'https://video.test/a/master.m3u8',
		'https://video.test/b/master.m3u8'
	]);
	expect(await page.evaluate(() => document.querySelector('video') === window.testFirstVideo)).toBe(
		true
	);
});

test('hides the controls and pointer in fullscreen when idle, also for the next source', async ({
	page
}) => {
	const video = page.locator('video');
	const send = (type: string, screenX = 0) =>
		video.evaluate(
			(video, [type, screenX]) =>
				video.dispatchEvent(new MouseEvent(type as string, { screenX: screenX as number })),
			[type, screenX]
		);
	const expectHidden = async (hidden: boolean) => {
		await expect(video).toHaveJSProperty('controls', !hidden);
		await expect(video).toHaveCSS('cursor', hidden ? 'none' : 'auto');
	};
	await fakeVideo(page, { paused: false });
	await page.evaluate(() => window.testPlayer.focus());

	await load(page, 'https://video.test/a/master.m3u8');
	await send('playing');
	await page.clock.runFor(5000);
	await expectHidden(false);

	await page.evaluate(() =>
		Object.defineProperty(document, 'fullscreenElement', {
			value: document.querySelector('.player')
		})
	);
	for (const name of ['a', 'b']) {
		await load(page, `https://video.test/${name}/master.m3u8`);
		await send('playing');
		await page.clock.runFor(5000);
		await expectHidden(true);
	}
	await expect(video).toBeFocused();

	await send('mousemove', 10);
	await send('mousemove', 10);
	await expectHidden(true);
	await send('mousemove', 20);
	await expectHidden(false);
	await page.clock.runFor(5000);
	await expectHidden(true);
	await page.keyboard.press('ArrowUp');
	await expectHidden(false);

	await fakeVideo(page, { paused: true });
	await send('pause');
	await page.clock.runFor(5000);
	await expectHidden(false);
});

test('puts its container in fullscreen, not the video, and takes it out again', async ({
	page
}) => {
	await page.evaluate(() => {
		window.testFullscreen = [];
		Element.prototype.requestFullscreen = function () {
			window.testFullscreen.push(this === window.testPlayer.element);
			Object.defineProperty(document, 'fullscreenElement', { value: this, configurable: true });
			return Promise.resolve();
		};
		document.exitFullscreen = () => {
			window.testFullscreen.push('exit');
			Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true });
			return Promise.resolve();
		};
		window.testPlayer.exitFullscreen();
		window.testPlayer.requestFullscreen();
	});

	await load(page, 'https://video.test/a/master.m3u8');
	await expect.poll(() => levels(page)).toHaveLength(2);
	await page.evaluate(() => window.testPlayer.exitFullscreen());

	expect(await page.evaluate(() => window.testFullscreen)).toEqual([true, 'exit']);
});

for (const { browser, refuse } of [
	{
		// Such as Samsung's: the promise is rejected, and the event fires too.
		browser: 'a new browser',
		refuse: () => {
			Element.prototype.requestFullscreen = function () {
				setTimeout(() => this.dispatchEvent(new Event('fullscreenerror', { bubbles: true })));
				return Promise.reject(new TypeError('refused'));
			};
		}
	},
	{
		// Such as the LG's: a prefixed method that returns nothing, and an event.
		browser: 'an old browser',
		refuse: () => {
			const legacy: {
				requestFullscreen?: () => Promise<void>;
				webkitRequestFullscreen?: (this: Element) => void;
			} = Element.prototype;
			legacy.requestFullscreen = undefined;
			legacy.webkitRequestFullscreen = function () {
				setTimeout(() => this.dispatchEvent(new Event('webkitfullscreenerror', { bubbles: true })));
			};
		}
	}
]) {
	test(`reports refused fullscreen in ${browser}, but only notes an expected refusal`, async ({
		page
	}) => {
		await page.evaluate(refuse);
		await page.evaluate(() => {
			window.testNoted = [];
			window.BS.logEvent = (text: string) => window.testNoted.push(text);
		});
		const refusals = async () => {
			await page.clock.runFor(100);
			return page.evaluate(() => ({
				reported: window.testLogged.filter((line: string) => /fullscreen/i.test(line)).length,
				noted: window.testNoted.filter((line: string) => /fullscreen/i.test(line)).length
			}));
		};

		await page.evaluate(() => window.testPlayer.requestFullscreen({ refusalExpected: true }));
		expect(await refusals()).toEqual({ reported: 0, noted: 1 });
		await page.evaluate(() => window.testPlayer.requestFullscreen());
		expect(await refusals()).toEqual({ reported: 1, noted: 1 });

		// The player's own request, when the stream is ready.
		await load(page, 'https://video.test/a/master.m3u8');
		await expect.poll(() => levels(page)).toHaveLength(2);
		expect(await refusals()).toEqual({ reported: 2, noted: 1 });
	});
}

test('shows an overlay over the whole player, with the controls off', async ({ page }) => {
	const video = page.locator('video');
	await load(page, 'https://video.test/a/master.m3u8');
	await page.evaluate(() => {
		window.testPlayer.element.style.height = '300px';
		for (const text of ['Fyrra', 'Seinna']) {
			const content = document.createElement('div');
			content.textContent = text;
			window.testPlayer.showOverlay(content);
		}
	});

	await expect(page.getByText('Fyrra')).toHaveCount(0);
	await expect(page.getByText('Seinna')).toBeVisible();
	const [overlayBox, playerBox] = await Promise.all([
		page.locator('.player-overlay').boundingBox(),
		page.locator('.player').boundingBox()
	]);
	expect(overlayBox).toEqual(playerBox);
	await page.keyboard.press('ArrowUp');
	await video.evaluate((video) => video.dispatchEvent(new Event('pause')));
	await expect(video).toHaveJSProperty('controls', false);

	await page.evaluate(() => window.testPlayer.hideOverlay());
	await expect(page.getByText('Seinna')).toHaveCount(0);
	await expect(video).toHaveJSProperty('controls', true);
});

test('plays nothing behind an overlay, whatever starts it', async ({ page }) => {
	const video = page.locator('video');
	const pauses = () => page.evaluate(() => window.testPauses);
	await page.evaluate(() => {
		// Only the simulated remote should fire play, even if the playlist is ready.
		window.testPlayer.load({ src: 'https://video.test/a/master.m3u8', autoplay: false });
		window.testPauses = 0;
		HTMLMediaElement.prototype.pause = () => {
			window.testPauses += 1;
		};
		window.testPlayer.showOverlay(document.createElement('div'));
	});

	// As when the remote's play key reaches the video.
	await video.evaluate((video) => video.dispatchEvent(new Event('play')));
	expect(await pauses()).toBe(1);
	await page.evaluate(() => window.testPlayer.hideOverlay());
	await video.evaluate((video) => video.dispatchEvent(new Event('play')));
	expect(await pauses()).toBe(1);
});

test('says when it enters and leaves fullscreen, until destroyed', async ({ page }) => {
	const change = (fullscreen: boolean) =>
		page.evaluate((fullscreen) => {
			Object.defineProperty(document, 'fullscreenElement', {
				value: fullscreen ? window.testPlayer.element : null,
				configurable: true
			});
			document.dispatchEvent(new Event('fullscreenchange'));
		}, fullscreen);
	await change(true);
	await change(false);
	await page.evaluate(() => window.testPlayer.destroy());
	await change(true);
	expect(await page.evaluate(() => window.testFullscreenChanges)).toEqual([true, false]);
});

test('waits for play() when loaded with autoplay: false', async ({ page }) => {
	await page.evaluate(() => {
		window.testPlays = 0;
		HTMLMediaElement.prototype.play = () => {
			window.testPlays += 1;
			return Promise.resolve();
		};
	});
	const plays = () => page.evaluate(() => window.testPlays);

	// play() after the stream is ready.
	await page.evaluate(() =>
		window.testPlayer.load({ src: 'https://video.test/a/master.m3u8', autoplay: false })
	);
	await expect.poll(() => levels(page)).toHaveLength(2);
	expect(await plays()).toBe(0);
	await expect(page.locator('video')).toHaveJSProperty('autoplay', false);
	await page.evaluate(() => window.testPlayer.play());
	expect(await plays()).toBe(1);

	// play() before it is ready.
	const playsWhileLoading = await page.evaluate(() => {
		window.testPlayer.load({ src: 'https://video.test/b/master.m3u8', autoplay: false });
		window.testPlayer.play();
		return window.testPlays;
	});
	expect(playsWhileLoading).toBe(1);
	await expect.poll(plays).toBe(2);

	// Plays by itself again without the option.
	await load(page, 'https://video.test/c/master.m3u8');
	await expect.poll(plays).toBe(3);
});

test('reports the position and duration as the video plays, until destroyed', async ({ page }) => {
	const video = page.locator('video');
	const timeUpdate = () => video.evaluate((video) => video.dispatchEvent(new Event('timeupdate')));
	await load(page, 'https://video.test/a/master.m3u8');
	await fakeVideo(page, { currentTime: 12.5, duration: 600 });
	await timeUpdate();
	await fakeVideo(page, { currentTime: 12.75 });
	await timeUpdate();
	await page.evaluate(() => window.testPlayer.destroy());
	await timeUpdate();

	expect(await page.evaluate(() => window.testTimes)).toEqual([
		[12.5, 600],
		[12.75, 600]
	]);
});

test('recovers from a video error, reports it and does not move on', async ({ page }) => {
	await load(page, 'https://video.test/a/master.m3u8');
	await expect.poll(() => levels(page)).toHaveLength(2);

	await fakeVideo(page, { error: { code: 3, message: 'DECODE' } });
	await page.locator('video').evaluate((video) => video.dispatchEvent(new Event('error')));
	await endVideo(page);

	expect(await page.evaluate(() => window.testRecoveries)).toBe(1);
	expect(await page.evaluate(() => window.testEnded)).toBe(0);
	await page.locator('video').evaluate((video) => video.dispatchEvent(new Event('playing')));
	const [error, ended, recovered] = await logged(page);
	expect(error).toMatch(/^Video error, recovering \(attempt 1\)\. at .*MediaError code 3 DECODE$/);
	expect(ended).toMatch(/^Video stopped before the end, not moving on\./);
	expect(recovered).toMatch(/^Recovered from video error\. after [\d.]+s and 1 attempts, /);
});

test('reports playback stuck at one position, once', async ({ page }) => {
	await load(page, 'https://video.test/a/master.m3u8');
	await fakeVideo(page, { paused: false, currentTime: 42 });

	await page.clock.runFor(25_000);

	// The level playlists never load, so hls.js reports those failures too.
	const stuck = (await logged(page)).filter((line: string) => line.startsWith('Playback stuck'));
	expect(stuck).toEqual([
		expect.stringMatching(/^Playback stuck\. at 42\.0s of NaN, .*not paused/)
	]);
});

test('does not move on when the video ends well before its duration', async ({ page }) => {
	await load(page, 'https://video.test/a/master.m3u8');
	await fakeVideo(page, { currentTime: 5, duration: 600 });

	await endVideo(page);

	expect(await page.evaluate(() => window.testEnded)).toBe(0);
	expect(await logged(page)).toEqual([
		expect.stringMatching(/^Video stopped before the end, not moving on\. at 5\.0s of 600\.0s, /)
	]);
});

test('shows a message in place of the video until the next load', async ({ page }) => {
	await page.evaluate(() => window.testPlayer.showMessage('Einki at vísa'));

	await expect(page.getByText('Einki at vísa')).toBeVisible();
	await expect(page.locator('video')).toHaveCount(0);
	expect(await page.evaluate(() => window.testPlayer.focus())).toBe(false);

	await load(page, 'https://video.test/a/master.m3u8');
	await expect(page.getByText('Einki at vísa')).toBeHidden();
	expect(await page.evaluate(() => window.testPlayer.focus())).toBe(true);
	await expect(page.locator('video')).toBeFocused();
});

test('reports video endings until destroy stops playback and removes the handlers', async ({
	page
}) => {
	await load(page, 'https://video.test/a/master.m3u8');
	await expect.poll(() => levels(page)).toHaveLength(2);

	await endVideo(page);
	expect(await page.evaluate(() => window.testEnded)).toBe(1);
	await page.evaluate(() => window.testPlayer.destroy());
	await endVideo(page);

	expect(await page.evaluate(() => window.testEnded)).toBe(1);
	await expect(page.locator('video')).not.toHaveAttribute('src');
	expect(await page.locator('video').evaluate((video: HTMLVideoElement) => video.paused)).toBe(
		true
	);
});

test('fatal network and media errors share a retry budget and old streams stay silent', async ({
	page
}) => {
	await page.evaluate(() => {
		const loadSource = window.Hls.prototype.loadSource;
		window.Hls.prototype.loadSource = function (src: string) {
			window.testHls = this;
			return loadSource.call(this, src);
		};
	});
	await load(page, 'https://video.test/a/master.m3u8');
	await expect.poll(() => levels(page)).toHaveLength(2);
	await page.evaluate(() => {
		const hls = window.testHls;
		window.testNetwork = 0;
		hls.startLoad = () => window.testNetwork++;
		for (const type of ['networkError', 'mediaError', 'networkError', 'networkError']) {
			hls.trigger(window.Hls.Events.ERROR, { type, fatal: true });
		}
	});
	await expect(page.getByRole('button', { name: 'Royn aftur' })).toBeFocused();
	expect(await page.evaluate(() => [window.testNetwork, window.testRecoveries])).toEqual([2, 1]);
	await page.evaluate(() => {
		window.testOld = window.testHls;
	});
	await load(page, 'https://video.test/b/master.m3u8');
	await expect.poll(() => levels(page)).toHaveLength(5);
	await page.evaluate(() =>
		window.testOld.trigger(window.Hls.Events.ERROR, { fatal: true, type: 'otherError' })
	);
	await expect(page.locator('video')).toBeVisible();
});

test('a recovery that never completes offers a retry', async ({ page }) => {
	await load(page, 'https://video.test/a/master.m3u8');
	await expect.poll(() => levels(page)).toHaveLength(2);
	await page.locator('video').dispatchEvent('error');
	await page.clock.fastForward(21000);
	await expect(page.getByRole('button', { name: 'Royn aftur' })).toBeFocused();
});

test('a native stream failure waits for the interlude before focusing retry', async ({ page }) => {
	await page.evaluate(() => {
		window.Hls = undefined;
		HTMLMediaElement.prototype.canPlayType = () => 'probably';
		const player = window.testPlayer;
		player.showOverlay(document.createElement('div'));
		player.load({ src: 'https://video.test/native/master.m3u8', autoplay: false });
		document.querySelector('video')!.dispatchEvent(new Event('error'));
	});
	const retry = page.getByRole('button', { name: 'Royn aftur' });
	await expect(retry).toBeHidden();
	await page.evaluate(() => window.testPlayer.hideOverlay());
	await expect(retry).toBeFocused();
	expect(await page.evaluate(() => window.testEnded)).toBe(0);
});
