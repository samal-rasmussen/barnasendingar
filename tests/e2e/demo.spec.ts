import { test, expect, scene, sleepText, storedWatched } from './app.ts';
import { pauseClock } from '../fixtures/clock.ts';

test('the demo plays each trip to bedtime without using episodes or changing the limit', async ({
	page,
	playlistRequests
}) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	await expect(page.getByRole('button', { name: 'Lundin' })).toBeFocused();
	for (const [name, caption] of [
		['Lundin', 'Lundin svevur. Sov væl!'],
		['Lambið', 'Lambið er komið heim og svevur.'],
		['Fiskarnir', 'Lundin er mettur og svevur.']
	] as const) {
		await page.getByRole('button', { name }).press('Enter');
		// Arrival, three steps and bedtime at the fixture's 100× speed.
		await page.clock.runFor(500);
		await expect(scene(page).locator('.scene-caption')).toHaveText(caption);
	}
	expect(playlistRequests).toEqual([]);
	expect(await storedWatched(page)).toEqual({});
	expect(await page.evaluate(() => localStorage.getItem('limit'))).toBeNull();
});

test('the demo can skip to the last step, replay and leave mid-trip', async ({ page }) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	await page.getByLabel('Partar').selectOption({ label: '12' });
	await page.getByLabel('Byrja').selectOption('last');
	await expect(page.locator('.scene-arc-done')).toHaveCount(11);
	await page.clock.runFor(200);
	await expect(sleepText(page)).toBeVisible();
	await expect(page.locator('.scene-arc-done')).toHaveCount(12);

	await page.getByRole('button', { name: 'Vís aftur' }).press('Enter');
	await expect(scene(page)).toHaveCount(1);
	await expect(sleepText(page)).toBeHidden();
	await expect(page.locator('.scene-arc-done')).toHaveCount(11);
	await page.getByRole('button', { name: 'Forsíða' }).press('Enter');
	await expect(page).toHaveURL(/#\/$/);
	await expect(scene(page)).toHaveCount(0);
});
