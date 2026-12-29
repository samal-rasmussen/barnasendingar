import {
	test,
	expect,
	episodeHash,
	qualityOptions,
	storedWatched,
	endVideo,
	withoutFullscreen
} from './app.ts';

const show = 'alfa';

test('loads the playlist by mediaId and advances in the same player', async ({
	page,
	playlistRequests
}) => {
	await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
	await expect(qualityOptions(page)).toHaveText(['Auto', '360p', '720p']);
	expect(playlistRequests).toEqual([
		'https://vod.kringvarp.fo/redirect/video/_definst_/smil:smil/video/alfa-1.smil?type=m3u8'
	]);
	await page.evaluate(() => {
		window.testFirstVideo = document.querySelector('video');
	});

	await endVideo(page);

	await expect(page).toHaveTitle('Partur 2 - Alfa og Beta - Barnasendingar');
	expect(await page.evaluate(() => location.hash)).toBe(episodeHash(show, 'episode-alfa-2'));
	expect(await storedWatched(page)).toEqual({ [show]: ['episode-alfa-1'] });
	await expect.poll(() => playlistRequests.at(-1)).toContain('/alfa-2.smil');
	await expect(qualityOptions(page)).toHaveCount(3);
	// The player's container keeps fullscreen, so it must stay in the page, and
	// it plays the next episode in the same <video>.
	expect(await page.evaluate(() => document.querySelector('video') === window.testFirstVideo)).toBe(
		true
	);
});

test('stays on the last episode when it ends', async ({ page }) => {
	await page.goto('/' + episodeHash(show, 'episode-alfa-3'));
	await expect(qualityOptions(page)).toHaveCount(3);

	await endVideo(page);

	expect(await storedWatched(page)).toEqual({ [show]: ['episode-alfa-3'] });
	expect(await page.evaluate(() => location.hash)).toBe(episodeHash(show, 'episode-alfa-3'));
	await expect(page).toHaveTitle('Partur 3 - Alfa og Beta - Barnasendingar');
});

test('explains when an episode has no video', async ({ page }) => {
	await page.goto('/' + episodeHash('einki', 'einki-1'));

	await expect(page.locator('.player-message')).toHaveText('Hesin parturin hevur einki video.');
	await expect(page.locator('video')).toHaveCount(0);
	await expect(page.locator('#quality-selector')).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Aftur' })).toBeFocused();
});

test('only the fullscreen request at render may be refused without a report', async ({ page }) => {
	await page.addInitScript(() => {
		Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('noktað'));
	});
	await page.goto('/?debug' + episodeHash(show, 'episode-alfa-1'));
	const refusals = page.locator('#errors-list li', { hasText: 'Could not request fullscreen.' });
	await expect(qualityOptions(page)).toHaveCount(3);
	// The player's own, once the stream is ready.
	await expect(refusals).toHaveCount(1);

	await page.getByRole('button', { name: 'Fullur skíggi' }).click();
	await expect(refusals).toHaveCount(2);
});

test('the header and the video fill the screen without scrolling', async ({ page }) => {
	await withoutFullscreen(page);
	for (const size of [
		{ width: 1920, height: 1080 },
		{ width: 400, height: 700 }
	]) {
		await page.setViewportSize(size);
		await page.goto('/' + episodeHash(show, 'episode-alfa-1'));
		await expect(page.locator('video')).toBeVisible();

		const layout = await page.evaluate(() => ({
			header: document.querySelector('.episode-header')!.getBoundingClientRect().bottom,
			video: document.querySelector('video')!.getBoundingClientRect(),
			scrollHeight: document.documentElement.scrollHeight
		}));
		expect(layout.video.top).toBe(layout.header);
		expect(layout.video.bottom).toBe(size.height);
		expect(layout.scrollHeight).toBe(size.height);
	}
});

test('a failed stream offers retry in place and a way back with the remote', async ({
	page,
	playlistRequests
}) => {
	await withoutFullscreen(page);
	await page.goto('/' + episodeHash(show, 'episode-alfa-2'));
	const retry = page.getByRole('button', { name: 'Royn aftur' });
	async function fail() {
		await expect(qualityOptions(page)).toHaveCount(3);
		await page.locator('video').evaluate((video) => {
			for (let i = 0; i < 4; i++) video.dispatchEvent(new Event('error'));
			video.dispatchEvent(new Event('ended'));
		});
		await expect(retry).toBeFocused();
		expect(await storedWatched(page)).toEqual({});
	}
	await fail();
	await page.keyboard.press('Enter');
	await expect(page.locator('video')).toBeFocused();
	await fail();
	expect(playlistRequests).toHaveLength(2);
	expect(playlistRequests[1]).toBe(playlistRequests[0]);
	await page.keyboard.press('ArrowRight');
	await expect(
		page.locator('.player-actions').getByRole('button', { name: 'Aftur', exact: true })
	).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Partur 2' })).toBeFocused();
});
