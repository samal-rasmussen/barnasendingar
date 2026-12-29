import {
	test,
	expect,
	showHash,
	episodeHash,
	tileTitles,
	withoutFullscreen,
	endVideo,
	qualityOptions
} from './app.ts';

const show = 'Søgur / Ævintýr á Øy';

test('deep links open shows and episodes with special characters in their titles', async ({
	page
}) => {
	await page.goto('/' + showHash(show));
	await expect(page.locator('h1')).toHaveText(show);
	await expect(tileTitles(page)).toHaveText(['Hvat er #1?', 'Partur & meira']);

	await page.getByRole('button', { name: 'Hvat er #1?' }).click();
	await expect(page).toHaveTitle(`Hvat er #1? - ${show} - Barnasendingar`);
	expect(await page.evaluate(() => location.hash)).toBe(episodeHash(show, 'episode-sogur-1'));

	await page.reload();
	await expect(page).toHaveTitle(`Hvat er #1? - ${show} - Barnasendingar`);
});

test('unknown addresses show the not-found page, which leads home', async ({ page }) => {
	for (const hash of [
		'#/onki-her',
		showHash('Finst ikki'),
		episodeHash(show, 'Finst ikki'),
		episodeHash(show, 'Hvat er #1?')
	]) {
		await page.goto('/' + hash);
		await expect(page.locator('h1')).toHaveText('Ikki funnið');
		await expect(page.getByRole('button', { name: 'Aftur til forsíðuna' })).toBeFocused();
	}

	await page.getByRole('button', { name: 'Aftur til forsíðuna' }).click();
	await expect(tileTitles(page)).toHaveCount(3);
});

test('episodes sharing a title keep their own links, playback, watched marker and focus', async ({
	page,
	playlistRequests
}) => {
	await withoutFullscreen(page);
	const ids = ['one', 'sakin?sid=2', 'sakin?sid=3'];
	const episodes = ids.map((id, i) => ({
		id,
		title: 'Sakin',
		showTitle: 'Sakin',
		mediaId: 'film-' + i,
		sortKey: String(i),
		img: '/favicon.png',
		url: '/episode/' + i,
		date: '2024-01-01',
		durationSec: 60
	}));
	await page.route('**/assets/shows.json', (route) =>
		route.fulfill({
			json: [{ title: 'Sakin', episodes, img: '/favicon.png', url: '/sakin' }]
		})
	);
	await page.goto('/' + showHash('Sakin'));
	const tiles = page.locator('.tile');
	await tiles.nth(1).click();
	await expect(qualityOptions(page)).toHaveCount(3);
	expect(playlistRequests.at(-1)).toContain('/film-1.smil');
	expect(await page.evaluate(() => location.hash)).toBe(episodeHash('Sakin', ids[1]));

	await endVideo(page);
	await expect.poll(() => playlistRequests.at(-1)).toContain('/film-2.smil');
	expect(await page.evaluate(() => location.hash)).toBe(episodeHash('Sakin', ids[2]));
	await page.reload();
	await expect(qualityOptions(page)).toHaveCount(3);
	expect(playlistRequests.at(-1)).toContain('/film-2.smil');
	await page.getByRole('button', { name: 'Aftur' }).click();
	await expect(tiles.nth(2)).toBeFocused();
	await expect(tiles.nth(1).locator('.tile-watched')).toBeVisible();
	await expect(page.locator('.tile-watched:visible')).toHaveCount(1);
});
