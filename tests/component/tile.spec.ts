import { expect, type Page } from '@playwright/test';
import { loadComponents, sharedPage } from './mount.ts';

const test = sharedPage({ load: (page) => loadComponents(page, ['tile']) });

async function mountTile(page: Page, watched: boolean, durationSec?: number) {
	await page.evaluate(
		({ watched, durationSec }) => {
			window.testActivations = 0;
			window.testWatched = window.BS.state(watched);
			window.testTile = window.BS.components.tile({
				title: 'Alfa og Beta',
				image: '/favicon.png',
				durationSec,
				watched: window.testWatched,
				onActivate: () => {
					window.testActivations += 1;
				}
			});
			document.getElementById('root')!.appendChild(window.testTile.element);
		},
		{ watched, durationSec }
	);
}

const activations = (page: Page) => page.evaluate(() => window.testActivations);
const marker = (page: Page) => page.locator('.tile-watched');

test('is a button named by its title, with a decorative image', async ({ page }) => {
	await mountTile(page, false);

	await expect(page.getByRole('button', { name: 'Alfa og Beta' })).toBeVisible();
	await expect(page.locator('img')).toHaveAttribute('src', '/favicon.png');
	await expect(page.locator('img')).toHaveAttribute('alt', '');
	await expect(marker(page)).toBeHidden();
	await expect(page.locator('.tile-length')).toBeHidden();
});

test('shows the "Sæð" marker when watched, and follows changes to the watch state', async ({
	page
}) => {
	await mountTile(page, true);
	await expect(marker(page)).toBeVisible();
	await expect(marker(page)).toHaveAccessibleName('Sæð');
	await expect(marker(page)).toBeEmpty();

	await page.evaluate(() => (window.testWatched.val = false));
	await expect(marker(page)).toBeHidden();

	await page.evaluate(() => (window.testWatched.val = true));
	await expect(marker(page)).toBeVisible();
});

test('running times include seconds and add hours for films', async ({ page }) => {
	await mountTile(page, false, 9);
	await mountTile(page, false, 421);
	await mountTile(page, true, 3600);
	await mountTile(page, true, 4512);
	await expect(page.locator('.tile-length')).toHaveText(['0:09', '7:01', '1:00:00', '1:15:12']);
	await expect(page.getByRole('button').nth(1)).toHaveAccessibleName(
		'Alfa og Beta 7 minuttir 1 sekund'
	);
	await expect(page.getByRole('button').last()).toHaveAccessibleName(
		'Alfa og Beta 1 tími 15 minuttir 12 sekund Sæð'
	);
});

test('can be focused and opened with Enter, Space or a click', async ({ page }) => {
	await mountTile(page, false);
	const tile = page.getByRole('button');

	await page.evaluate(() => window.testTile.focus());
	await expect(tile).toBeFocused();

	await page.keyboard.press('Enter');
	await page.keyboard.press('Space');
	await tile.click();
	expect(await activations(page)).toBe(3);
});
