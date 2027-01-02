import type { Page } from '@playwright/test';
import { pauseClock } from '../fixtures/clock.ts';
import {
	test,
	expect,
	episodeHash,
	showHash,
	tileTitles,
	qualityOptions,
	endVideo,
	withoutFullscreen,
	restMs,
	sleepText,
	sleepTexts,
	scene,
	setScene,
	setSceneSpeed,
	episodeTitle as heading,
	storedLimit,
	setLimit,
	sleepingTrip
} from './app.ts';

const show = 'alfa';

const storedTrip = async (page: Page) => (await storedLimit(page)).trip;

/** Reports every second from one position to another, as if that part played. */
const playPart = async (page: Page, from: number, to: number) => {
	// The video element survives interludes without an attached stream.
	await expect(page.locator('video')).toHaveCount(1);
	await expect(scene(page)).toHaveCount(0);
	await page.locator('video').evaluate(
		(video, [from, to]) => {
			for (let position = from; position <= to; position += 1) {
				Object.defineProperty(video, 'currentTime', {
					value: position,
					configurable: true,
					writable: true
				});
				video.dispatchEvent(new Event('timeupdate'));
			}
		},
		[from, to]
	);
};

const isFullscreen = (page: Page) => page.evaluate(() => !!document.fullscreenElement);
const lock = (page: Page) => page.getByRole('button', { name: 'Foreldur' });
const lastPart = (page: Page) => scene(page).getByRole('img', { name: 'Seinasti parturin' });

/**
 * Notes for every call to the video's play() whether a scene showed then.
 * Call before page.goto().
 */
const notePlays = (page: Page) =>
	page.addInitScript(() => {
		window.testPlays = [];
		HTMLMediaElement.prototype.play = () => {
			window.testPlays.push(!!document.querySelector('.scene'));
			return Promise.resolve();
		};
	});
const plays = (page: Page) => page.evaluate(() => window.testPlays);

test('a trip of two episodes plays two and ends asleep in fullscreen, then on the sleep page', async ({
	page,
	playlistRequests
}) => {
	await setLimit(page, { unit: 'episodes', amount: 2 });
	await page.goto('/' + showHash(show));
	await page.getByRole('button', { name: 'Partur 1' }).click();
	await expect(qualityOptions(page)).toHaveCount(3);

	await endVideo(page);
	await expect(heading(page)).toHaveText('Partur 2');
	await expect(sleepText(page)).toHaveCount(0);
	await expect(qualityOptions(page)).toHaveCount(3);
	await expect.poll(() => isFullscreen(page)).toBe(true);

	await endVideo(page);
	await expect(sleepText(page)).toBeVisible();
	expect(await isFullscreen(page)).toBe(true);
	await expect(page.locator('.player .scene')).toHaveCount(1);
	// Slow enough to see the eye open.
	await page.evaluate(() => (window.BS.components.scene.speed = 1));
	await page.keyboard.press('Enter');
	// The large eye opens on the parent's cream cheek.
	await expect
		.poll(() =>
			page.locator('.scene canvas').evaluate((canvas: HTMLCanvasElement) => {
				const scale = canvas.height / 540;
				const pixels = canvas
					.getContext('2d')!
					.getImageData(620 * scale, 175 * scale, 80 * scale, 90 * scale).data;
				let highlights = 0;
				for (let i = 0; i < pixels.length; i += 4) {
					if (pixels[i] === 255 && pixels[i + 1] === 255 && pixels[i + 2] === 255) highlights++;
				}
				return highlights;
			})
		)
		.toBeGreaterThan(10);
	await expect(sleepText(page)).toBeVisible();

	// As the remote's back key does.
	await page.evaluate(() => document.exitFullscreen());
	await expect(lock(page)).toBeFocused();
	await expect(sleepText(page)).toBeVisible();
	await expect(page.locator('video')).toHaveCount(0);
	await expect(page).toHaveTitle('Barnasendingar');
	expect(playlistRequests).toHaveLength(2);
	expect(await storedTrip(page)).toMatchObject({ episodes: 2, asleep: true });
});

test('a missing PixiJS script leaves both episodes playable and the limit in force', async ({
	page,
	playlistRequests
}) => {
	await page.route('**/vendor/pixi/pixi.min.js', (route) => route.abort());
	await setLimit(page, { unit: 'episodes', amount: 2 });
	await withoutFullscreen(page);
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
	await expect(qualityOptions(page)).toHaveCount(3);
	await endVideo(page);
	await expect(heading(page)).toHaveText('Partur 2');
	await expect(qualityOptions(page)).toHaveCount(3);
	await endVideo(page);
	await expect(scene(page).getByRole('status')).toHaveText('Kundi ikki vísa myndina.');
	await expect(page.locator('video')).toHaveCount(0);
	expect(playlistRequests).toHaveLength(2);
	expect(await storedTrip(page)).toMatchObject({ episodes: 2, asleep: true });
});

for (const [id, title] of [
	['lamb', 'Lambið'],
	['seal', 'Kópurin'],
	['fulmar', 'Havhesturin'],
	['hare', 'Haran'],
	['collie', 'Seyðahundurin']
] as const) {
	test(
		'ending a trip on the last episode keeps the ' + id + ' scene through reload',
		async ({ page }) => {
			const label = title + ' · 1 av 1 · ' + sleepTexts[id];
			const asleep = sleepText(page, id);
			await setScene(page, id);
			await setLimit(page, { unit: 'episodes', amount: 1 });
			await page.goto('/' + showHash(show));
			await page.getByRole('button', { name: 'Partur 3' }).click();
			await expect(qualityOptions(page)).toHaveCount(3);
			await endVideo(page);
			await expect(asleep).toBeVisible();
			await expect(page.locator('.player .scene canvas')).toHaveAccessibleName(label);

			await page.evaluate(() => document.exitFullscreen());
			await expect(lock(page)).toBeFocused();
			await page.reload();
			await expect(lock(page)).toBeFocused();
			await expect(asleep).toBeVisible();
			await expect(page.locator('.scene canvas')).toHaveAccessibleName(label);
		}
	);
}

test('the scene shows before the first episode and between two, which then play by themselves', async ({
	page,
	playlistRequests
}) => {
	await notePlays(page);
	await withoutFullscreen(page);
	await pauseClock(page);
	await setLimit(page, { unit: 'episodes', amount: 2 });
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));

	// The arrival has sound, so the first stream must wait.
	await expect(scene(page)).toBeVisible();
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lundin · 0 av 2');
	expect(playlistRequests).toEqual([]);
	await expect(qualityOptions(page)).toHaveCount(1);
	expect(await plays(page)).toEqual([]);
	// No key skips it.
	for (const key of ['Enter', 'Space', 'ArrowRight']) {
		await page.keyboard.press(key);
	}
	await expect(scene(page)).toBeVisible();
	expect(await plays(page)).toEqual([]);
	// The quiet rest gives the stream a head start while the scene is still visible.
	const opening = 1500 / 100; // The fixture plays scenes at 100 times normal speed.
	await page.clock.runFor(opening + 57);
	await expect(qualityOptions(page)).toHaveCount(3);
	await expect(scene(page)).toBeVisible();
	expect(playlistRequests).toHaveLength(1);
	await page.clock.runFor(55);
	await expect(scene(page)).toHaveCount(0);
	expect(await plays(page)).toEqual([false]);

	await endVideo(page);
	await expect(scene(page)).toBeVisible();
	await expect(heading(page)).toHaveText('Partur 2');
	await expect(qualityOptions(page)).toHaveCount(1);
	expect(playlistRequests).toHaveLength(1);
	await page.keyboard.press('Enter');
	// The caption shows during the rest after landing.
	await page.clock.runFor(opening + 80);
	await expect(lastPart(page)).toBeVisible();
	// Keep the landscape audible into the settled pose before loading the next stream.
	expect(playlistRequests).toHaveLength(1);
	await page.clock.runFor(16);
	await expect(qualityOptions(page)).toHaveCount(3);
	await expect(lastPart(page)).toBeVisible();
	expect(await plays(page)).toEqual([false]);
	await page.clock.runFor(40);
	await expect(scene(page)).toHaveCount(0);
	expect(await plays(page)).toEqual([false, false]);
	expect(playlistRequests).toHaveLength(2);
	await expect(page.locator('video')).toHaveJSProperty('controls', true);
});

test('the scene shows before the first episode only, also after leaving the arrival', async ({
	page
}) => {
	await withoutFullscreen(page);
	await pauseClock(page);
	await setLimit(page, { unit: 'episodes', amount: 3 });
	const back = page.getByRole('button', { name: 'Aftur' });
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
	await expect(scene(page)).toBeVisible();
	await back.click();
	// Nothing has played, so the animal still has to arrive.
	await page.getByRole('button', { name: 'Partur 2' }).click();
	await expect(scene(page)).toBeVisible();
	await page.clock.runFor(500);
	await playPart(page, 0, 5);
	await back.click();
	await page.getByRole('button', { name: 'Partur 3' }).click();
	await expect(heading(page)).toHaveText('Partur 3');
	await expect(scene(page)).toHaveCount(0);
	expect(await storedTrip(page)).toMatchObject({ episodes: 0, asleep: false });
});

test('leaving fullscreen while the animal flies home shows the sleep page', async ({ page }) => {
	await setSceneSpeed(page, 1);
	await setLimit(page, {
		unit: 'episodes',
		amount: 2,
		trip: { scene: 'puffin', episodes: 1, lastPlayedAt: Date.now() }
	});
	await page.goto('/' + showHash(show));
	await page.getByRole('button', { name: 'Partur 1' }).click();
	await expect.poll(() => isFullscreen(page)).toBe(true);
	await endVideo(page);
	await expect(scene(page)).toBeVisible();
	await page.evaluate(() => document.exitFullscreen());
	await expect(lock(page)).toBeFocused();
	await expect(sleepText(page)).toBeVisible();
});

test('when the rest is over in fullscreen, the show is back and nothing plays', async ({
	page,
	playlistRequests
}) => {
	await page.clock.install();
	await setLimit(page, { unit: 'episodes', amount: 1 });
	await page.goto('/' + showHash(show));
	await page.getByRole('button', { name: 'Partur 1' }).click();
	await endVideo(page);
	await expect(sleepText(page)).toBeVisible();
	expect(await isFullscreen(page)).toBe(true);

	await page.clock.fastForward(restMs + 60_000);
	await expect(tileTitles(page)).toHaveText(['Partur 1', 'Partur 2', 'Partur 3']);
	await expect.poll(() => isFullscreen(page)).toBe(false);
	expect(playlistRequests).toHaveLength(1);
});

test('a six-episode limit with only two left shows two steps and sleeps after the second', async ({
	page,
	playlistRequests
}) => {
	await pauseClock(page);
	await setLimit(page, { unit: 'episodes', amount: 6, askAtStart: true });
	await page.goto('/' + episodeHash(show, 'episode-alfa-2'));
	await expect(page.locator('.start-runtime')).toHaveText('2 partar · 15 min 55 sek');
	await expect(page.getByRole('group', { name: 'Partar' }).getByRole('button')).toHaveText([
		'1',
		'2'
	]);
	await expect(page.getByRole('button', { name: '2', exact: true })).toBeFocused();
	await expect(page.getByRole('group', { name: 'Minuttir' }).getByRole('button')).toHaveText([
		'15'
	]);
	await expect(page.locator('.start-name')).toHaveText(['Partur 2', 'Partur 3']);
	await page.keyboard.press('Enter');
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lundin · 0 av 2');
	// Each stretch is over well within these times at the fixture's 100× speed.
	await page.clock.runFor(200);
	await endVideo(page);
	// The caption shows during the rest after landing.
	await page.clock.runFor(95);
	await expect(lastPart(page)).toBeVisible();
	await page.clock.runFor(100);
	await endVideo(page);
	await page.clock.runFor(500);
	await expect(sleepText(page)).toBeVisible();
	expect(playlistRequests).toHaveLength(2);
	expect((await storedLimit(page)).amount).toBe(6);
	expect(await storedTrip(page)).toMatchObject({ episodes: 2, asleep: true });
});

test('previewing minutes or no limit with the remote starts nothing until OK', async ({
	page,
	playlistRequests
}) => {
	await setLimit(page, { unit: 'episodes', amount: 1, askAtStart: true });
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
	await expect(page.getByRole('button', { name: '1', exact: true })).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(page.getByRole('button', { name: '15', exact: true })).toBeFocused();
	await expect(page.locator('.start-name')).toHaveText(['Partur 1', 'Partur 2']);
	await expect(page.locator('.start-preview').getByRole('heading')).toHaveText(
		'2 partar · 17 min 15 sek'
	);
	await expect(page.locator('.start-preview')).not.toContainText('verður vístur liðugur');
	await expect(page.getByRole('img', { name: 'So sovnar dýrið' })).toBeVisible();
	await page.keyboard.press('ArrowDown');
	await expect(page.getByRole('button', { name: 'Einki mark', pressed: true })).toBeFocused();
	await expect(page.locator('.start-preview')).not.toContainText('Einki mark');
	await expect(page.locator('.start-bedtime')).toBeHidden();
	await expect(page.locator('.start-name')).toHaveCount(3);
	expect((await storedLimit(page)).trip).toBeUndefined();
	expect(playlistRequests).toHaveLength(0);
	await page.keyboard.press('Enter');
	await expect(qualityOptions(page)).toHaveCount(3);
	await expect(scene(page)).toHaveCount(0);
});

test('the animal asleep on the start screen is the one that walks through the trip', async ({
	page
}) => {
	await withoutFullscreen(page);
	await setScene(page, 'seal');
	await setLimit(page, { unit: 'episodes', amount: 1, askAtStart: true });
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
	const sleeper = page.getByRole('img', { name: 'So sovnar dýrið' }).locator('img');
	await expect(sleeper).toHaveAttribute('src', '/assets/sleepers/seal.png');
	await expect(sleeper).toHaveJSProperty('complete', true);
	expect(await sleeper.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBeGreaterThan(
		0
	);

	// Another draw would give another animal. Back and a reload keep this one.
	await setScene(page, 'lamb');
	await page.reload();
	await expect(sleeper).toHaveAttribute('src', '/assets/sleepers/seal.png');
	await page.keyboard.press('Enter');
	await expect(heading(page)).toHaveText('Partur 1');
	await endVideo(page);
	await expect(sleepText(page, 'seal')).toBeVisible();
});

test('the start preview keeps shared episodes while the middle of a long list changes', async ({
	page
}) => {
	const episodes = Array.from({ length: 8 }, (_, i) => ({
		id: String(i),
		title: 'Sangur',
		mediaId: 'song-' + i,
		durationSec: 60,
		img: '/favicon.png'
	}));
	await page.route('**/assets/shows.json', (route) =>
		route.fulfill({ json: [{ id: show, title: 'Alfa og Beta', img: '/favicon.png', episodes }] })
	);
	await setLimit(page, { unit: 'episodes', amount: 7, askAtStart: true });
	await page.goto('/' + episodeHash(show, '0'));
	await expect(page.getByRole('button', { name: '7', exact: true })).toBeFocused();
	const numbers = page.locator('.start-number');
	const gap = page.locator('.start-more');
	await expect(numbers).toHaveText(['1', '2', '3', '4', '7']);
	await expect(gap).toHaveText('+2');
	const first = await page
		.locator('.start-picture img')
		.first()
		.evaluateHandle((image) => image);
	await page.keyboard.press('ArrowRight');
	await expect(numbers).toHaveText(['1', '2', '3', '4', '8']);
	await expect(gap).toHaveText('+3');
	await expect(gap.getByRole('img')).toHaveAccessibleName('3 partar afturat');
	await page.keyboard.press('ArrowUp');
	await expect(numbers).toHaveText(['1', '2']);
	await expect(gap).toHaveCount(0);
	expect(await first.evaluate((image) => image.isConnected)).toBe(true);
});

test.describe('touch preview', () => {
	test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } });

	test('taps preview even the selected limit and only Spæl starts the chosen list', async ({
		page,
		playlistRequests
	}) => {
		await setLimit(page, { unit: 'episodes', amount: 1, askAtStart: true });
		await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
		const button = (name: string) => page.getByRole('button', { name, exact: true });
		const play = button('Spæl');
		await expect(play).toBeInViewport();
		await button('1').tap();
		await button('Einki mark').tap();
		await expect(button('Einki mark')).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('.start-bedtime')).toBeHidden();
		await button('15').tap();
		await expect(button('15')).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('.start-name')).toHaveText(['Partur 1', 'Partur 2']);
		await expect(page.locator('.start-duration')).toHaveText('17 min 15 sek');
		expect(await storedLimit(page)).toMatchObject({ unit: 'episodes', amount: 1 });
		expect((await storedLimit(page)).trip).toBeUndefined();
		expect(playlistRequests).toHaveLength(0);
		await play.tap();
		await expect(qualityOptions(page)).toHaveCount(3);
		expect(await storedLimit(page)).toMatchObject({
			unit: 'minutes',
			amount: 15,
			trip: { queue: ['episode-alfa-1', 'episode-alfa-2'] }
		});
		expect(playlistRequests).toHaveLength(1);
	});

	test('a tap opening the start screen on a hybrid device carries over, then a mouse can play directly', async ({
		page
	}) => {
		await page.addInitScript(() =>
			Object.defineProperty(navigator, 'maxTouchPoints', { value: 0 })
		);
		await setLimit(page, { unit: 'episodes', amount: 1, askAtStart: true });
		await page.goto('/' + showHash(show));
		await page.getByRole('button', { name: 'Partur 1' }).tap();
		await expect(page.getByRole('button', { name: 'Spæl' })).toBeVisible();
		const two = page.getByRole('button', { name: '2', exact: true });
		await two.tap();
		await expect(page.locator('.start-name')).toHaveCount(2);
		await two.click();
		await expect(qualityOptions(page)).toHaveCount(3);
		expect((await storedLimit(page)).amount).toBe(2);
	});

	test('a tablet can preview and go back without saving', async ({ page }) => {
		await page.setViewportSize({ width: 1024, height: 768 });
		await setLimit(page, { unit: 'episodes', amount: 2, askAtStart: true });
		await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
		await page.getByRole('button', { name: '1', exact: true }).tap();
		await expect(page.locator('.start-name')).toHaveCount(1);
		await page.getByRole('button', { name: 'Aftur' }).tap();
		await expect(tileTitles(page)).toHaveCount(3);
		expect((await storedLimit(page)).amount).toBe(2);
		expect((await storedLimit(page)).trip).toBeUndefined();
	});
});

test('every address shows the sleep page while asleep, except the parents page', async ({
	page
}) => {
	await setLimit(page, sleepingTrip());
	for (const hash of [
		'#/',
		showHash(show),
		episodeHash(show, 'episode-alfa-1'),
		'#/snid',
		'#/demo',
		'#/demo?scene=lamb&total=3&time=0',
		'#/einki/her'
	]) {
		await page.goto('/' + hash);
		await page.reload();
		await expect(sleepText(page)).toBeVisible();
		// The only way on is the parents' lock.
		await expect(page.locator('#app button')).toHaveCount(1);
		await expect(page.getByRole('button', { name: 'Foreldur' })).toBeFocused();
	}
	await page.goto('/#/foreldur');
	await expect(page.locator('h1')).toHaveText('Foreldur');
});

test('the page is back after the rest', async ({ page }) => {
	await page.clock.install();
	await setLimit(page, sleepingTrip());
	await page.goto('/' + showHash(show));
	await expect(sleepText(page)).toBeVisible();

	await page.clock.fastForward(restMs - 60_000);
	await expect(sleepText(page)).toBeVisible();
	await page.clock.fastForward(120_000);
	await expect(tileTitles(page)).toHaveText(['Partur 1', 'Partur 2', 'Partur 3']);
	await expect(page.getByRole('button', { name: 'Partur 1' })).toBeFocused();
});

test('after the rest, an episode address gives way to its show without playing', async ({
	page,
	playlistRequests
}) => {
	await page.clock.install();
	await setLimit(page, sleepingTrip());
	await page.goto('/' + episodeHash(show, 'episode-alfa-2'));
	await expect(sleepText(page)).toBeVisible();

	await page.clock.fastForward(restMs + 60_000);
	await expect(tileTitles(page)).toHaveText(['Partur 1', 'Partur 2', 'Partur 3']);
	expect(await page.evaluate(() => location.hash)).toBe(showHash(show));
	expect(playlistRequests).toHaveLength(0);
});

test('the page is back at once when the tab is shown after the rest', async ({ page }) => {
	await page.clock.install();
	await setLimit(page, sleepingTrip());
	await page.goto('/');
	await expect(sleepText(page)).toBeVisible();

	// Moves the time without running any timers.
	await page.clock.setSystemTime(Date.now() + restMs + 60_000);
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	await expect(tileTitles(page)).toHaveCount(3);
});

test('a minute plan allows the grace period but seeking cannot add a third episode', async ({
	page
}) => {
	await setLimit(page, { unit: 'minutes', amount: 15 });
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
	await playPart(page, 0, 420);
	await endVideo(page);
	// 420 played and 615 to come is within the 5 minutes past the limit.
	await expect(heading(page)).toHaveText('Partur 2');
	await playPart(page, 0, 300);
	// Skips ahead, which isn't counted.
	await playPart(page, 500, 615);
	await endVideo(page);

	// The two planned episodes are over even though a seek saved time.
	await expect(sleepText(page)).toBeVisible();
	expect(await storedTrip(page)).toMatchObject({ episodes: 2, playedSeconds: 835 });
});

test('picking an episode that does not fit ends the trip', async ({ page }) => {
	await withoutFullscreen(page);
	await setLimit(page, { unit: 'minutes', amount: 15 });
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
	await playPart(page, 0, 350);
	await playPart(page, 0, 350);

	// 420 more fits, 615 doesn't.
	await page.goto('/' + showHash(show));
	await page.getByRole('button', { name: 'Partur 1' }).click();
	await expect(heading(page)).toHaveText('Partur 1');
	await page.getByRole('button', { name: 'Aftur' }).click();
	await expect(tileTitles(page)).toHaveCount(3);
	expect(await storedTrip(page)).toMatchObject({ episodes: 1, asleep: false });

	await page.getByRole('button', { name: 'Partur 2' }).click();
	await expect(sleepText(page)).toBeVisible();
	expect(await storedTrip(page)).toMatchObject({ episodes: 1, asleep: true });
});

test('replaying the last few seconds of an unlimited show counts its end only once', async ({
	page
}) => {
	await withoutFullscreen(page);
	await setLimit(page, { unit: 'none', amount: 0, askAtStart: true });
	await page.goto('/' + episodeHash(show, 'episode-alfa-3'));
	await expect(page.getByRole('button', { name: 'Einki mark' })).toBeFocused();
	await expect(page.getByRole('group', { name: 'Minuttir' })).toHaveCount(0);
	await page.keyboard.press('Enter');
	await expect(qualityOptions(page)).toHaveCount(3);
	await playPart(page, 0, 340);
	await endVideo(page);
	await playPart(page, 320, 340);
	await endVideo(page);
	await page.getByRole('button', { name: 'Aftur' }).click();
	await expect(tileTitles(page)).toHaveCount(3);
	expect((await storedTrip(page)).episodes).toBe(1);
});

test('leaving after more than half spends one of the planned steps', async ({ page }) => {
	await withoutFullscreen(page);
	await setLimit(page, { unit: 'episodes', amount: 12 });
	await page.goto('/' + episodeHash(show, 'episode-alfa-2'));
	const leave = async () => {
		await page.getByRole('button', { name: 'Aftur' }).click();
		await expect(tileTitles(page)).toHaveCount(3);
	};
	await playPart(page, 0, 300);
	await leave();
	expect((await storedTrip(page)).episodes).toBe(0);
	await page.getByRole('button', { name: 'Partur 2' }).click();
	await playPart(page, 0, 320);
	await leave();
	expect((await storedTrip(page)).episodes).toBe(1);
	await page.getByRole('button', { name: 'Partur 3' }).click();
	await endVideo(page);
	await expect(sleepText(page)).toBeVisible();
	expect((await storedTrip(page)).episodes).toBe(2);
});

test('plays on as without a limit when the end of the trip cannot be saved', async ({ page }) => {
	await setLimit(
		page,
		{
			unit: 'episodes',
			amount: 1,
			trip: { scene: 'puffin', episodes: 1, lastPlayedAt: Date.now() }
		},
		{ failWrites: true }
	);
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
	await expect(heading(page)).toHaveText('Partur 1');
	expect(await page.evaluate(() => window.testFailedLimits)).toContainEqual(
		expect.objectContaining({ trip: expect.objectContaining({ asleep: true }) })
	);
	await endVideo(page);
	await expect(heading(page)).toHaveText('Partur 2');
	await expect(qualityOptions(page)).toHaveCount(3);
	await expect(sleepText(page)).toHaveCount(0);
});

// The cream edge of the caption is dimmed along with the sleeping animal.
const captionLight = (page: Page) =>
	page.locator('.scene canvas').evaluate((canvas: HTMLCanvasElement) => {
		const scale = canvas.height / 540;
		return canvas.getContext('2d')!.getImageData(40 * scale, 49 * scale, 1, 1).data[0];
	});

/**
 * Counts the audio contexts that are open now and all that were made, and
 * notes how many were open whenever the player loads a source. Call before
 * page.goto().
 */
const noteAudio = (page: Page) =>
	page.addInitScript(() => {
		window.testAudio = { made: 0, open: 0, atLoads: [] };
		window.AudioContext = class extends AudioContext {
			constructor() {
				super();
				window.testAudio.made += 1;
				window.testAudio.open += 1;
			}
			close() {
				window.testAudio.open -= 1;
				return super.close();
			}
		};
		document.addEventListener('DOMContentLoaded', () => {
			const { loadSource } = window.Hls.prototype;
			window.Hls.prototype.loadSource = function (src: string) {
				window.testAudio.atLoads.push(window.testAudio.open);
				return loadSource.call(this, src);
			};
		});
	});
const audio = (page: Page) => page.evaluate(() => window.testAudio);

test('the sleep page is dark and silent when the trip ended long ago', async ({ page }) => {
	await noteAudio(page);
	const limit = sleepingTrip();
	await setLimit(page, { ...limit, trip: { ...limit.trip, asleepAt: Date.now() - 10 * 60_000 } });
	await page.goto('/');
	await expect(sleepText(page)).toBeVisible();
	expect(await captionLight(page)).toBeLessThan(70);
	expect((await audio(page)).made).toBe(0);
});

test('no sound exists while an episode loads, before, during and after a trip', async ({
	page
}) => {
	await noteAudio(page);
	await setLimit(page, { unit: 'episodes', amount: 2, code: '4071' });
	await page.goto('/' + showHash(show));
	await page.getByRole('button', { name: 'Partur 1' }).click();
	await endVideo(page);
	await expect(heading(page)).toHaveText('Partur 2');
	await endVideo(page);
	await expect(sleepText(page)).toBeVisible();
	expect(await audio(page)).toEqual({ made: 3, open: 1, atLoads: [0, 0] });
	await page.evaluate(() => document.exitFullscreen());
	await expect(lock(page)).toBeFocused();
	expect(await audio(page)).toMatchObject({ made: 4, open: 1 });
	expect(await captionLight(page)).toBeGreaterThan(245);

	await lock(page).click();
	await expect(page.getByText('Loynital')).toBeVisible();
	expect((await audio(page)).open).toBe(0);
	await page.keyboard.type('4071');
	await page.getByRole('button', { name: 'Ein partur afturat' }).click();
	await page.getByRole('button', { name: 'Aftur' }).click();
	await page.getByRole('button', { name: 'Partur 3' }).click();
	await expect(qualityOptions(page)).toHaveCount(3);
	expect((await audio(page)).atLoads).toEqual([0, 0, 0]);
});

test('a long film shows its full runtime and keeps the saved minute limit', async ({ page }) => {
	await setLimit(page, { unit: 'minutes', amount: 15, askAtStart: true });
	await page.route('**/assets/shows.json', (route) =>
		route.fulfill({
			json: [
				{
					id: show,
					title: 'Filmur',
					img: '/favicon.png',
					episodes: [
						{ id: 'long', title: 'Filmur', img: '/favicon.png', mediaId: 'film', durationSec: 1500 }
					]
				}
			]
		})
	);
	await page.goto('/' + episodeHash(show, 'long'));
	await expect(page.getByRole('button', { name: '1', exact: true })).toBeFocused();
	await expect(page.locator('.start-runtime')).toHaveText('1 partur · 25 min');
	await expect(page.locator('.start-preview')).not.toContainText('verður vístur liðugur');
	await page.keyboard.press('Enter');
	await expect(page.locator('.episode-heading')).toHaveText('Filmur', { useInnerText: true });
	await expect(page.locator('.episode-heading h1')).toBeVisible();
	await expect(page).toHaveTitle('Filmur - Barnasendingar');
	expect(await storedLimit(page)).toMatchObject({
		unit: 'minutes',
		amount: 15,
		trip: { queue: ['long'] }
	});
});
