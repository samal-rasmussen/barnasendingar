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
	await page.goto('/' + showHash('sogur'));
	await expect(page.locator('h1')).toHaveText(show);
	await expect(tileTitles(page)).toHaveText(['Hvat er #1?', 'Partur & meira']);

	await page.getByRole('button', { name: 'Hvat er #1?' }).click();
	await expect(page).toHaveTitle(`Hvat er #1? - ${show} - Barnasendingar`);
	expect(await page.evaluate(() => location.hash)).toBe(episodeHash('sogur', 'episode-sogur-1'));

	await page.reload();
	await expect(page).toHaveTitle(`Hvat er #1? - ${show} - Barnasendingar`);
});

test('unknown addresses show the not-found page, which leads home', async ({ page }) => {
	for (const hash of [
		'#/onki-her',
		showHash('Finst ikki'),
		episodeHash('sogur', 'Finst ikki'),
		episodeHash('sogur', 'Hvat er #1?')
	]) {
		await page.goto('/' + hash);
		await expect(page.locator('h1')).toHaveText('Ikki funnið');
		await expect(page.locator('.not-found')).toHaveText('Ikki funnið Forsíða', {
			useInnerText: true
		});
		await expect(page.getByRole('button', { name: 'Forsíða' })).toBeFocused();
	}

	await page.getByRole('button', { name: 'Forsíða' }).click();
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
		mediaId: 'film-' + i,
		img: '/favicon.png',
		url: '/episode/' + i,
		date: '2024-01-01',
		durationSec: 60
	}));
	await page.route('**/assets/shows.json', (route) =>
		route.fulfill({
			json: [{ id: 'sakin', title: 'Sakin', episodes, img: '/favicon.png', url: '/sakin' }]
		})
	);
	await page.goto('/' + showHash('sakin'));
	const tiles = page.locator('.tile');
	await tiles.nth(1).click();
	await expect(qualityOptions(page)).toHaveCount(3);
	expect(playlistRequests.at(-1)).toContain('/film-1.smil');
	expect(await page.evaluate(() => location.hash)).toBe(episodeHash('sakin', ids[1]));

	await endVideo(page);
	await expect.poll(() => playlistRequests.at(-1)).toContain('/film-2.smil');
	expect(await page.evaluate(() => location.hash)).toBe(episodeHash('sakin', ids[2]));
	await page.reload();
	await expect(qualityOptions(page)).toHaveCount(3);
	expect(playlistRequests.at(-1)).toContain('/film-2.smil');
	await page.getByRole('button', { name: 'Aftur' }).click();
	await expect(tiles.nth(2)).toBeFocused();
	await expect(tiles.nth(1).locator('.tile-watched')).toBeVisible();
	await expect(page.locator('.tile-watched:visible')).toHaveCount(1);
});

test('shows with the same title have independent links, lists and return focus', async ({
	page
}) => {
	const shows = ['first', 'second'].map((id) => ({
		id,
		title: 'Same',
		img: '/favicon.png',
		episodes: [{ id: 'episode-' + id, title: id, img: '/favicon.png' }]
	}));
	await page.route('**/assets/shows.json', (route) => route.fulfill({ json: shows }));
	await page.goto('/');
	const tiles = page.locator('.tile');
	await tiles.nth(1).click();
	await expect(tileTitles(page)).toHaveText(['second']);
	expect(await page.evaluate(() => location.hash)).toBe(showHash('second'));
	await page.getByRole('button', { name: 'Aftur' }).click();
	await expect(tiles.nth(1)).toBeFocused();
	await tiles.first().click();
	await expect(tileTitles(page)).toHaveText(['first']);
});
