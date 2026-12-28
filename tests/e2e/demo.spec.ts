import { test, expect, scene, sleepText, storedWatched } from './app.ts';
import { pauseClock } from '../fixtures/clock.ts';

test('the demo plays each trip to bedtime without using episodes or changing the limit', async ({
	page,
	playlistRequests
}) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	await expect(page.getByRole('button', { name: 'Steðga' })).toBeFocused();
	for (const [name, caption] of [
		['Lundin', 'Lundin svevur. Sov væl!'],
		['Lambið', 'Lambið er komið heim og svevur.'],
		['Fiskarnir', 'Lundin er mettur og svevur.']
	] as const) {
		await page.getByLabel('Søga').selectOption({ label: name });
		// Arrival, three steps and bedtime at the fixture's 100× speed.
		await page.clock.runFor(500);
		await expect(scene(page).locator('.scene-caption')).toHaveText(caption);
	}
	expect(playlistRequests).toEqual([]);
	expect(await storedWatched(page)).toEqual({});
	expect(await page.evaluate(() => localStorage.getItem('limit'))).toBeNull();
});

test('the demo can start at the last step, go back to it from sleep and leave mid-trip', async ({
	page
}) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	await page.getByLabel('Partar').selectOption({ label: '12 partar' });
	// The timeline numbers every step, and leaves arrival and bedtime bare.
	await expect(page.locator('.demo-step')).toHaveCount(14);
	await expect(page.locator('.demo-step-number:not(:empty)')).toHaveText(
		Array.from({ length: 12 }, (_, index) => String(index + 1))
	);
	const moment = page.getByLabel('Vel løtu');
	await moment.selectOption({ label: '12 · Á flog' });
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lundin · 11 av 12');
	await page.getByRole('button', { name: 'Spæl', exact: true }).press('Enter');
	await page.clock.runFor(200);
	await expect(sleepText(page)).toBeVisible();
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lundin · 12 av 12');

	await moment.selectOption({ label: '12 · Á flog' });
	await expect(scene(page)).toHaveCount(1);
	await expect(sleepText(page)).toBeHidden();
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lundin · 11 av 12');
	await page.getByRole('button', { name: 'Forsíða' }).press('Enter');
	await expect(page).toHaveURL(/#\/$/);
	await expect(scene(page)).toHaveCount(0);
	// Nothing the demo left behind brings its address back.
	await page.clock.runFor(1000);
	await expect(page).toHaveURL(/#\/$/);
});

test('the address keeps the frame, so a reload returns to it', async ({ page }) => {
	await page.goto('/#/demo');
	await page.getByLabel('Søga').selectOption({ label: 'Lambið' });
	await page.getByLabel('Partar').selectOption({ label: '12 partar' });
	const moment = page.getByLabel('Vel løtu').locator('option:checked');
	await page.getByLabel('Vel løtu').selectOption({ label: '2 · Yvir garðinum' });
	const clock = page.locator('.demo-time-current');
	const time = await clock.innerText();
	await expect(page).toHaveURL(/#\/demo\?scene=lamb&total=12&time=\d+$/);

	await page.reload();
	await expect(page.getByRole('button', { name: 'Spæl', exact: true })).toBeFocused();
	await expect(page.getByLabel('Søga')).toHaveValue('lamb');
	await expect(page.getByLabel('Partar')).toHaveValue('12');
	await expect(moment).toHaveText('2 · Yvir garðinum');
	await expect(clock).toHaveText(time);
	// Mid-air over the second wall, with the first behind it.
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lambið · 1 av 12');

	// An address naming what doesn't exist opens the nearest thing that does.
	await page.goto('/#/demo?scene=ugla&total=99&time=seinni');
	await expect(page.getByLabel('Søga')).toHaveValue('puffin');
	await expect(page.getByLabel('Partar')).toHaveValue('3');
	await expect(clock).toHaveText('0:00,000');
});

test('the dock stays as it was set up, whatever frame is opened next', async ({ page }) => {
	await page.goto('/#/demo');
	const button = (name: string) => page.getByRole('button', { name, exact: true });
	const speed = page.getByLabel('Ferð', { exact: true });
	await expect(page.locator('.scene-ground')).toBeHidden();
	await speed.selectOption('0.25');
	await button('Hjálparlinjur').press('Enter');
	await button('Ljóð').press('Enter');
	await page.getByLabel('Umhvørvi').selectOption('0.75');
	await button('Ljóðmerki').press('Enter');
	await button('Sløkk ljóðið').press('Enter');

	await page.goto('/#/demo?scene=lamb&total=3&time=0');
	await page.reload();
	await expect(page.getByLabel('Søga')).toHaveValue('lamb');
	await expect(speed).toHaveValue('0.25');
	await expect(button('Hjálparlinjur')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.scene-ground')).toBeVisible();
	await expect(button('Einki ljóð')).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByLabel('Dýr')).toHaveValue('1');
	await expect(page.getByLabel('Umhvørvi')).toHaveValue('0.75');
	await expect(page.locator('.demo-cue').first()).toBeVisible();
	await expect(button('Tendra ljóðið')).toBeVisible();
	// None of it is in the address, which names the frame alone.
	await button('Tendra ljóðið').press('Enter');
	await expect(page).toHaveURL(/#\/demo\?scene=lamb&total=3&time=0$/);

	// Stored settings the dock doesn't have are passed over.
	await page.evaluate(() =>
		localStorage.setItem('demo', '{"speed":"9","animal":0,"guides":"ja","sound":1}')
	);
	await page.reload();
	await expect(speed).toHaveValue('1');
	await expect(button('Hjálparlinjur')).toHaveAttribute('aria-pressed', 'false');
	await expect(button('Ljóð')).toHaveAttribute('aria-expanded', 'false');
	await button('Ljóð').press('Enter');
	await expect(page.getByLabel('Dýr')).toHaveValue('1');
});

test('pause on a jump, move by a frame and resume in slow motion', async ({ page }) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	await page.evaluate(() => (window.BS.components.scene.speed = 1));
	await page.getByLabel('Søga').selectOption({ label: 'Lambið' });
	await page.getByLabel('Vel løtu').selectOption({ label: '2 · Yvir garðinum' });
	const clock = page.locator('.demo-time-current');
	const read = async () => {
		const [minutes, seconds, ms] = (await clock.innerText()).split(/[:,]/).map(Number);
		return minutes * 60000 + seconds * 1000 + ms;
	};
	const jump = await read();
	await page.clock.runFor(500);
	expect(await read()).toBe(jump);
	await page.getByRole('button', { name: 'Hjálparlinjur' }).press('Enter');
	const ground = page.locator('.scene-ground');
	await expect(ground).toBeVisible();
	const hoof = page.locator('.scene-contact').first();
	const placed = await hoof.boundingBox();
	expect(placed!.y).toBeLessThan((await ground.boundingBox())!.y - 80);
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
	await expect(page.getByRole('button', { name: 'Steðga' })).toBeFocused();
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
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lundin · 0 av 3');
	await page.mouse.move(box.x + box.width + 2, y);
	await page.mouse.up();
	await expect(sleepText(page)).toBeVisible();
});

test('the sound panel opens over the picture and keeps its mix across scenes', async ({ page }) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	const button = (name: string) => page.getByRole('button', { name, exact: true });
	await page.getByLabel('Søga').selectOption({ label: 'Lambið' });
	const picture = await scene(page).boundingBox();
	await button('Ljóð').press('Enter');
	await expect(page.getByLabel('Dýr')).toBeVisible();
	expect(await scene(page).boundingBox()).toEqual(picture);
	await expect(page.locator('.demo-cue')).toHaveCount(0);
	await button('Ljóðmerki').press('Enter');
	await expect(page.locator('.demo-cue').first()).toBeVisible();
	await button('Ljóðmerki').press('Enter');
	await expect(page.locator('.demo-cue').first()).toBeHidden();
	await page.getByLabel('Umhvørvi').selectOption('0');
	await button('Sløkk ljóðið').press('Enter');
	expect(await scene(page).boundingBox()).toEqual(picture);
	await page.getByLabel('Søga').selectOption({ label: 'Fiskarnir' });
	await expect(page.getByLabel('Umhvørvi')).toHaveValue('0');
	await button('Tendra ljóðið').press('Enter');
	await button('Ljóð').press('Enter');
	await expect(page.getByLabel('Dýr')).toBeHidden();

	await button('Ljóð').press('Enter');
	await page.getByLabel('Dýr').press('Escape');
	await expect(page.getByLabel('Dýr')).toBeHidden();
	await expect(button('Ljóð')).toBeFocused();
});

test('replaying a step plays just that step, and again from its start', async ({ page }) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	const button = (name: string) => page.getByRole('button', { name, exact: true });
	await page.getByLabel('Søga').selectOption({ label: 'Lambið' });
	await page.getByLabel('Vel løtu').selectOption({ label: '2 · Yvir garðinum' });
	await button('Vís stigið aftur').press('Enter');
	// One jump, ending with the third wall still ahead.
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lambið · 1 av 3');
	await page.clock.runFor(150);
	await expect(button('Spæl')).toBeVisible();
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lambið · 2 av 3');
	await button('Vís stigið aftur').press('Enter');
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lambið · 1 av 3');
});
