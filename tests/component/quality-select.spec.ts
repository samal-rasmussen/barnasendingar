import { expect, type Page } from '@playwright/test';
import { loadComponents, sharedPage } from './mount.ts';

const test = sharedPage({ load: (page) => loadComponents(page, ['quality-select']) });

test.beforeEach(async ({ page }) => {
	await page.evaluate(() => {
		window.testChanges = [];
		window.testQuality = window.BS.components.qualitySelect({
			id: 'quality-test',
			onChange: (level: number) => window.testChanges.push(level)
		});
		document.getElementById('root')!.appendChild(window.testQuality.element);
	});
});

const select = (page: Page) => page.getByLabel('Góðska');
const changes = (page: Page) => page.evaluate(() => window.testChanges);
const setLevels = (page: Page, levels: object[]) =>
	page.evaluate((levels) => window.testQuality.setLevels(levels), levels);

test('labels available levels and returns to disabled Auto when cleared', async ({ page }) => {
	await expect(select(page)).toBeDisabled();
	await expect(select(page).locator('option')).toHaveText(['Auto']);

	await setLevels(page, [{ height: 720, bitrate: 2000000 }, { bitrate: 800000 }, {}]);

	await expect(select(page)).toBeEnabled();
	await expect(select(page).locator('option')).toHaveText(['Auto', '720p', '800 kbps', 'Góðska 3']);
	await expect(select(page)).toHaveValue('-1');

	await select(page).selectOption({ label: '720p' });
	await setLevels(page, [{ height: 360 }, { height: 360 }]);
	await expect(select(page).locator('option')).toHaveText(['Auto', '360p', '360p']);
	await expect(select(page)).toHaveValue('-1');
	await select(page).selectOption('1');
	await setLevels(page, []);
	await expect(select(page)).toBeDisabled();
	await expect(select(page)).toHaveValue('-1');
	await expect(select(page).locator('option')).toHaveText(['Auto']);
});

test('reports the chosen level and Auto until destroyed', async ({ page }) => {
	await setLevels(page, [{ height: 360 }, { height: 720 }]);

	await select(page).selectOption({ label: '720p' });
	await select(page).selectOption({ label: 'Auto' });
	expect(await changes(page)).toEqual([1, -1]);

	await page.evaluate(() => window.testQuality.destroy());
	await select(page).selectOption({ label: '360p' });
	expect(await changes(page)).toEqual([1, -1]);
});
