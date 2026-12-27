import { test, expect, type Locator, type Page } from '@playwright/test';
import { loadComponents } from './mount.ts';

const stage = { width: 960, height: 540 };

/** Shows a scene in a container of the stage's own size, in place of the last. */
const mount = (page: Page, total: number, done: number) =>
	page.evaluate(
		([total, done]) => {
			const root = document.getElementById('root')!;
			window.testScene?.destroy();
			root.textContent = '';
			window.testCalls = [];
			window.testScene = window.BS.components.scene({ scene: 'puffin', total, done });
			root.appendChild(window.testScene.element);
		},
		[total, done] as const
	);

/** Runs a movement to its callback. */
const run = (page: Page, movement: 'arrive' | 'step' | 'fallAsleep') =>
	page.evaluate(
		(movement) => new Promise<void>((resolve) => window.testScene[movement](resolve)),
		movement
	);
const setSpeed = (page: Page, speed: number) =>
	page.evaluate((speed) => (window.BS.components.scene.speed = speed), speed);

const box = async (locator: Locator) => (await locator.boundingBox())!;
const left = (page: Page) => page.locator('.scene-arc:not(.scene-arc-done)');
const taken = (page: Page) => page.locator('.scene-arc-done');
const caption = (page: Page) => page.locator('.scene-caption');
const sitting = (page: Page) => page.locator('.scene-sitting svg');
const home = (page: Page) => page.locator('.scene-home svg');
const isAsleep = (page: Page) =>
	page
		.locator('.scene-animal .scene-eye-shut')
		.evaluate((eye) => getComputedStyle(eye).display !== 'none');

test.beforeEach(async ({ page }) => {
	await page.setViewportSize(stage);
	await loadComponents(page, ['scene']);
	await page.evaluate(() =>
		document.getElementById('root')!.setAttribute('style', 'position: fixed; height: 100%')
	);
	await setSpeed(page, 100);
});

test('draws the steps of the trip, and shows one more done after each', async ({ page }) => {
	await mount(page, 4, 1);
	await expect(page.locator('.scene-islet')).toHaveCount(4);
	await expect(taken(page)).toHaveCount(1);
	await expect(left(page)).toHaveCount(3);
	await expect(caption(page)).toBeHidden();
	const before = await box(sitting(page));

	await run(page, 'step');
	await expect(taken(page)).toHaveCount(2);
	await expect(left(page)).toHaveCount(2);
	await expect(caption(page)).toBeHidden();
	expect((await box(sitting(page))).x).toBeGreaterThan(before.x + 100);

	await run(page, 'step');
	await expect(left(page)).toHaveCount(1);
	await expect(caption(page)).toHaveText('Seinasti parturin');
});

test('up to twelve steps all lie inside the picture, without overlapping', async ({ page }) => {
	for (const total of [1, 2, 3, 6, 9, 12]) {
		await mount(page, total, 0);
		await expect(page.locator('.scene-islet')).toHaveCount(total);
		const boxes = [];
		for (const islet of await page.locator('.scene-islet svg').all()) {
			boxes.push(await box(islet));
		}
		boxes.push(await box(home(page)));

		let edge = 0;
		for (const { x, y, width, height } of boxes) {
			expect(x, `${total} steps`).toBeGreaterThanOrEqual(edge);
			expect(y + height).toBeLessThan(stage.height);
			edge = x + width;
		}
		expect(edge).toBeLessThanOrEqual(stage.width);
	}
});

test('with more than twelve steps left, scrolls until home comes into view', async ({ page }) => {
	await mount(page, 14, 0);
	const start = await box(sitting(page));
	expect((await box(home(page))).x).toBeGreaterThanOrEqual(stage.width);

	await run(page, 'step');
	expect((await box(sitting(page))).x).toBeCloseTo(start.x, 0);
	expect((await box(home(page))).x).toBeGreaterThanOrEqual(stage.width);

	await run(page, 'step');
	expect((await box(sitting(page))).x).toBeCloseTo(start.x, 0);
	const arrived = await box(home(page));
	expect(arrived.x + arrived.width).toBeLessThanOrEqual(stage.width);
	await expect(left(page)).toHaveCount(12);

	// From here on the animal moves, not the picture.
	await run(page, 'step');
	expect((await box(sitting(page))).x).toBeGreaterThan(start.x + 30);
	expect(await box(home(page))).toEqual(arrived);
});

test('the animal comes into the picture from outside it', async ({ page }) => {
	await setSpeed(page, 0.01);
	await mount(page, 3, 0);
	await page.evaluate(() => window.testScene.arrive());
	const flying = await box(page.locator('.scene-flight svg').first());
	expect(flying.x + flying.width).toBeLessThanOrEqual(30);

	await setSpeed(page, 100);
	await run(page, 'arrive');
	const landed = await box(sitting(page));
	const islet = await box(page.locator('.scene-islet svg').first());
	expect(landed.x).toBeGreaterThan(0);
	expect(Math.abs(landed.y + landed.height - islet.y)).toBeLessThan(15);
	await expect(taken(page)).toHaveCount(0);
});

test('falls asleep at home, and a key press opens one eye for a moment', async ({ page }) => {
	await mount(page, 2, 1);
	await run(page, 'step');
	expect(await isAsleep(page)).toBe(false);
	await page.evaluate(() => window.testScene.stir());
	await expect(page.locator('.scene-stirring')).toHaveCount(0);

	await run(page, 'fallAsleep');
	expect(await isAsleep(page)).toBe(true);
	await expect(caption(page)).toHaveText('Lundin svevur. Sov væl!');
	await expect(page.locator('.scene-z')).toHaveText(['z', 'z', 'Z']);
	await expect(page.locator('.scene-z').first()).toBeVisible();

	await setSpeed(page, 5);
	await page.evaluate(() => window.testScene.stir());
	expect(await isAsleep(page)).toBe(false);
	await expect.poll(() => isAsleep(page)).toBe(true);
	// OK on a remote with a pointer.
	await page.locator('.scene').click();
	expect(await isAsleep(page)).toBe(false);
});

test('is asleep from the start with every step done', async ({ page }) => {
	await mount(page, 3, 3);
	expect(await isAsleep(page)).toBe(true);
	await expect(caption(page)).toHaveText('Lundin svevur. Sov væl!');
	await expect(taken(page)).toHaveCount(3);
	await expect(left(page)).toHaveCount(0);
});

test('fits its container, also when that changes size', async ({ page }) => {
	const picture = page.locator('.scene-stage');
	await mount(page, 3, 0);
	for (const [width, height, expected] of [
		[1920, 1080, { x: 0, y: 0, width: 1920, height: 1080 }],
		[1200, 540, { x: 120, y: 0, width: 960, height: 540 }],
		[480, 540, { x: 0, y: 135, width: 480, height: 270 }]
	] as const) {
		await page.setViewportSize({ width, height });
		await expect.poll(() => box(picture)).toEqual(expected);
	}
});

test('calls nobody back after destroy', async ({ page }) => {
	await setSpeed(page, 50);
	await mount(page, 3, 0);
	await page.evaluate(() => {
		window.testScene.step(() => window.testCalls.push('step'));
		window.testScene.destroy();
	});
	await page.waitForTimeout(400);
	expect(await page.evaluate(() => window.testCalls)).toEqual([]);
});
