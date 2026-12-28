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

test('pause on a jump, move by a frame and resume in slow motion', async ({ page }) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	await page.evaluate(() => (window.BS.components.scene.speed = 1));
	await page.getByRole('button', { name: 'Lambið' }).press('Enter');
	await page.getByLabel('Vel løtu').selectOption({ label: '2 · Yvir garðinum' });
	const clock = page.locator('.demo-time-current');
	const read = async () => {
		const [minutes, seconds, ms] = (await clock.innerText()).split(/[:,]/).map(Number);
		return minutes * 60000 + seconds * 1000 + ms;
	};
	const hoof = page.locator('.scene-lamb [data-ref="fore"] svg');
	const wall = page.locator('.scene-wall').nth(1);
	const placed = await hoof.boundingBox();
	expect(placed!.y + placed!.height).toBeLessThan((await wall.locator('svg').boundingBox())!.y);
	const jump = await read();
	await page.clock.runFor(500);
	expect(await read()).toBe(jump);
	await page.getByRole('button', { name: 'Hjálparlinjur' }).press('Enter');
	await expect(page.locator('.scene-ground')).toBeVisible();
	await page.getByRole('button', { name: 'Ein mynd fram' }).press('Enter');
	expect((await read()) - jump).toBe(17);
	expect(await hoof.boundingBox()).not.toEqual(placed);
	await page.getByRole('button', { name: 'Ein mynd aftur' }).press('Enter');
	expect(await read()).toBe(jump);
	await page.getByLabel('Ferð', { exact: true }).selectOption('0.25');
	const play = page.getByRole('button', { name: 'Spæl', exact: true });
	await play.press('Enter');
	await page.clock.runFor(160);
	await expect(play).toHaveCount(0);
	await page.getByRole('button', { name: 'Steðga' }).press('Enter');
	const paused = await read();
	expect(paused - jump).toBeGreaterThanOrEqual(36);
	expect(paused - jump).toBeLessThanOrEqual(40);
	await page.clock.runFor(500);
	expect(await read()).toBe(paused);
});

test('the timeline can seek back from sleep by remote and drag to the end', async ({ page }) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	await expect(page.getByRole('button', { name: 'Lundin' })).toBeFocused();
	await page.clock.runFor(500);
	await expect(sleepText(page)).toBeVisible();
	const track = page.getByRole('button', { name: 'Tíðarlinja' });
	await track.press('Enter');
	await page.keyboard.press('ArrowLeft');
	await expect(sleepText(page)).toBeHidden();
	await page.keyboard.press('Enter');
	await expect(track).toHaveAttribute('aria-pressed', 'false');
	const box = (await track.boundingBox())!;
	const y = box.y + box.height / 2;
	await page.mouse.move(box.x + 1, y);
	await page.mouse.down();
	await expect(page.locator('.scene-arc-done')).toHaveCount(0);
	await page.mouse.move(box.x + box.width + 2, y);
	await page.mouse.up();
	await expect(sleepText(page)).toBeVisible();
});

test('the sound panel replays just the selected step and keeps its mix across scenes', async ({
	page
}) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	const button = (name: string) => page.getByRole('button', { name, exact: true });
	await button('Lambið').press('Enter');
	await page.getByLabel('Vel løtu').selectOption({ label: '2 · Yvir garðinum' });
	await button('Ljóð').press('Enter');
	await expect(page.locator('.demo-cue').first()).toBeVisible();
	await button('Ljóðmerki').press('Enter');
	await expect(page.locator('.demo-cue').first()).toBeHidden();
	await page.getByLabel('Umhvørvi').selectOption('0');
	await button('Sløkk ljóðið').press('Enter');
	await button('Vís stigið aftur').press('Enter');
	// One jump, ending with the third wall still ahead.
	await expect(page.locator('.scene-wall-done')).toHaveCount(1);
	await page.clock.runFor(150);
	await expect(button('Spæl')).toBeVisible();
	await expect(page.locator('.scene-wall-done')).toHaveCount(2);
	await button('Vís stigið aftur').press('Enter');
	await expect(page.locator('.scene-wall-done')).toHaveCount(1);
	await button('Fiskarnir').press('Enter');
	await expect(page.getByLabel('Umhvørvi')).toHaveValue('0');
	await button('Tendra ljóðið').press('Enter');
	await button('Ljóð').press('Enter');
	await expect(page.getByLabel('Dýr')).toBeHidden();
});
