import type { Page } from '@playwright/test';
import { test, expect } from './app.ts';
import { pauseClock } from '../fixtures/clock.ts';

test('the lamb comparison opens from the demo and keeps the pose when changing renderer and size', async ({
	page,
	playlistRequests
}) => {
	await page.goto('/#/demo');
	await expect(page.locator('script[src*="/vendor/pixi/"]')).toHaveCount(0);
	await page.getByLabel('Søga').selectOption('leap');
	await expect(page.getByRole('button', { name: 'Steðga' })).toBeFocused();
	const canvas = page.locator('.leap canvas');
	await expect(canvas).toHaveAttribute('width', '1280');
	await expect(page).toHaveURL(/renderer=rig&height=720$/);
	await page.getByLabel('Vel løtu').selectOption('5200');
	const rigFrame = () => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
	const jump = await rigFrame();
	await page.getByLabel('Vel løtu').selectOption('8370');
	expect((await rigFrame()) === jump).toBe(false);
	await page.getByLabel('Vel løtu').selectOption('5200');
	expect((await rigFrame()) === jump).toBe(true);
	await page.getByLabel('Tekniháttur').selectOption('canvas');
	await expect(page.getByLabel('Vel løtu')).toHaveValue('5200');
	await page.getByLabel('Upploysn').selectOption('540');
	await expect(canvas).toHaveAttribute('width', '960');
	const pixel = () =>
		canvas.evaluate((element: HTMLCanvasElement) =>
			Array.from(element.getContext('2d')!.getImageData(508, 164, 1, 1).data)
		);
	const wool = await pixel();
	expect(wool[3]).toBe(255);
	await page.getByLabel('Tekniháttur').selectOption('pixi');
	await expect(page).toHaveURL(/#\/demo\/lamb\?renderer=pixi&height=540&time=5200$/);
	await expect(page.locator('script[src*="/vendor/pixi/"]')).toHaveCount(1);
	expect(await pixel()).toEqual(wool);
	await page.getByLabel('Upploysn').selectOption('720');
	await expect(canvas).toHaveAttribute('width', '1280');
	await page.reload();
	await expect(page.getByLabel('Vel løtu')).toHaveValue('5200');
	await expect(canvas).toHaveAttribute('height', '720');
	await expect(page.getByLabel('Tekniháttur')).toHaveValue('pixi');

	const track = page.getByLabel('Tíðarlinja');
	await track.press('Enter');
	await track.press('ArrowRight');
	await track.press('Enter');
	await expect(page).toHaveURL(/time=5300$/);
	const expand = page.getByRole('button', { name: 'Vís alla myndina' });
	await expand.press('Enter');
	await expect(page.getByRole('button', { name: 'Vís knøttarnar' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(expand).toBeFocused();
	await page.getByRole('button', { name: 'Aftur', exact: true }).press('Enter');
	await expect(page.getByLabel('Søga')).toBeVisible();
	await expect(canvas).toHaveCount(0);
	expect(playlistRequests).toEqual([]);
});

test('timings distinguish the opening from the leap and reset on replay or interruption', async ({
	page
}) => {
	await pauseClock(page);
	await page.goto('/#/demo/lamb?renderer=canvas');
	await expect(page.locator('script[src*="/vendor/pixi/"]')).toHaveCount(0);
	const stats = page.locator('.leap-stats b');
	await expect(stats.nth(0)).toHaveText(/\d+ ms/);
	await page.clock.runFor(2200);
	await expect(stats.nth(1)).toHaveText('63 fps');
	await expect(stats.nth(2)).toHaveText('–');
	await page.clock.runFor(2300);
	await page.clock.fastForward(400);
	await page.clock.runFor(5700);
	await expect(page).toHaveURL(/time=10500$/);
	await expect(stats.nth(1)).toHaveText('63 fps');
	await expect(stats.nth(2)).toHaveText(/\d+ fps/);
	await expect(stats.nth(2)).not.toHaveText('63 fps');
	await expect(stats.nth(3)).toHaveText(/4\d\d ms/);
	await page.getByLabel('Spæl aftur').press('Enter');
	await expect(stats.nth(3)).toHaveText('–');
	await page.clock.runFor(400);
	await page.getByLabel('Steðga').press('Enter');
	await expect(stats.nth(1)).toHaveText('–');

	// The interrupted run leaves the completed one available for comparison.
	const compare = page.getByRole('button', { name: 'Samanber' });
	await compare.press('Enter');
	const row = page.getByRole('row').filter({ hasText: 'Canvas 2D' });
	await expect(row).toContainText('63 fps');
	await page.getByLabel('Upploysn').selectOption('720');
	await compare.press('Enter');
	await expect(page.getByRole('table')).toHaveAccessibleName(/1280 × 720/);
	await expect(row).not.toContainText('fps');
});

test('HTML/SVG measures the production jump and shares named poses with Canvas', async ({
	page
}) => {
	await pauseClock(page);
	await page.goto('/#/demo/lamb?renderer=svg');
	const scene = page.locator('.leap .scene');
	await expect(scene.locator('.scene-wall-done')).toHaveCount(1);
	await expect(scene).not.toHaveClass(/scene-frozen/);
	await expect(page.getByLabel('Upploysn')).toBeHidden();
	await expect(page.locator('.leap canvas, script[src*="/vendor/pixi/"]')).toHaveCount(0);

	// The real lamb is already airborne before the Canvas takeoff at 4350 ms.
	await page.clock.fastForward(3400);
	await page.clock.runFor(800);
	await expect(page.locator('.leap-stats b').nth(2)).toHaveText('63 fps');
	await page.clock.fastForward(6500);
	await expect(scene.locator('.scene-wall-done')).toHaveCount(2);
	await expect(scene).toHaveClass(/scene-frozen/);
	const beat = page.getByLabel('Vel løtu');
	await beat.selectOption({ label: 'Yvir garðinum' });
	await expect(page).toHaveURL(/renderer=svg&time=4262$/);
	const picture = scene.locator('.scene-stage');
	const height = (await picture.boundingBox())!.height;
	await page.getByLabel('Vís alla myndina').press('Enter');
	expect((await picture.boundingBox())!.height).toBeGreaterThan(height);
	await page.keyboard.press('Enter');
	expect((await picture.boundingBox())!.height).toBeCloseTo(height);

	await page.getByLabel('Tekniháttur').selectOption('canvas');
	await expect(scene).toHaveCount(0);
	await expect(beat).toHaveValue('5200');
	await page.getByLabel('Upploysn').selectOption('720');
	await page.getByRole('button', { name: 'Samanber' }).press('Enter');
	await expect(page.getByRole('row').filter({ hasText: 'HTML/SVG' })).toContainText('fps');
	await page.getByLabel('Tekniháttur').selectOption('svg');
	await expect(beat).toHaveValue('4262');
});

test('the new lamb falls back to the selected pose in native Canvas if Pixi cannot load', async ({
	page
}) => {
	await page.route('**/vendor/pixi/pixi.min.js', (route) => route.abort());
	await page.goto('/#/demo/lamb?time=5200');
	await expect(page.getByRole('status')).toContainText('Kundi ikki lesa PixiJS');
	await expect(page).toHaveURL(/renderer=canvas&height=720&time=5200$/);
	await expect(page.getByLabel('Vel løtu')).toHaveValue('5200');
});

async function withoutWebGL(page: Page) {
	await page.addInitScript(() => {
		const proto = HTMLCanvasElement.prototype;
		proto.getContext = new Proxy(proto.getContext, {
			apply(target, canvas, args) {
				return /webgl/.test(args[0]) ? null : Reflect.apply(target, canvas, args);
			}
		});
	});
}

test('a TV without WebGL falls back visibly to the same frame in Canvas 2D', async ({ page }) => {
	await withoutWebGL(page);
	await page.goto('/#/demo/lamb?renderer=webgl&height=1080&time=6050');
	await expect(page.getByRole('status')).toContainText('WebGL');
	await expect(page.getByLabel('Tekniháttur')).toHaveValue('canvas');
	await expect(page.locator('.leap canvas')).toHaveAttribute('height', '1080');
	await expect(page.getByLabel('Vel løtu')).toHaveValue('6050');
});

test('the WebGL view can lose its context without losing the paused pose', async ({ page }) => {
	await page.goto('/#/demo/lamb?renderer=canvas&time=4200');
	test.skip(
		!(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl'))),
		'No WebGL on this host'
	);
	await page.getByLabel('Tekniháttur').selectOption('webgl');
	await expect(page).toHaveURL(/renderer=webgl&height=540&time=4200$/);
	const canvas = page.locator('.leap canvas');
	expect(await canvas.evaluate((element: HTMLCanvasElement) => !!element.getContext('webgl'))).toBe(
		true
	);
	await canvas.dispatchEvent('webglcontextlost');
	await expect(page.getByRole('status')).toContainText('WebGL steðgaði');
	await expect(page).toHaveURL(/renderer=canvas&height=540&time=4200$/);
	await expect(page.getByLabel('Vel løtu')).toHaveValue('4200');
});

test('one press compares every size, skips unavailable WebGL and returns to the selected frame', async ({
	page,
	baseURL
}) => {
	await withoutWebGL(page);
	await pauseClock(page);
	// Exercise the real deployment check, serving every file from the local
	// test server and capturing the requests before they can leave the test.
	const host = 'https://lamb-test.vercel.app';
	await page.route(host + '/**', async (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === '/assets/shows.json') return route.fallback();
		const response = await route.fetch({ url: new URL(path, baseURL).href });
		await route.fulfill({ response });
	});
	const reports: { uuid: string; properties: LeapReport }[] = [];
	await page.route('https://eu.i.posthog.com/i/v0/e/', async (route) => {
		const body = route.request().postDataJSON();
		expect(body.event).toBe('lamb_benchmark_suite');
		reports.push(body);
		// Make the first upload fail so a retry has to use the saved report.
		await route.fulfill({
			status: reports.length === 1 ? 503 : 200,
			headers: { 'Access-Control-Allow-Origin': host }
		});
	});
	await page.goto(host + '/#/demo/lamb?renderer=canvas&height=720');
	await expect(page.getByLabel('Steðga')).toBeFocused();
	// Ordinary playback, including a completed manual run, sends nothing.
	await page.clock.fastForward(10600);
	await page.getByLabel('Vel løtu').selectOption('5200');
	const start = page.getByRole('button', { name: 'Royn allar' });
	await start.press('Enter');
	await expect(page.getByLabel('Upploysn')).toBeDisabled();
	for (const height of ['540', '720', '1080']) {
		for (const renderer of ['canvas', 'pixi']) {
			await expect(page).toHaveURL(new RegExp('renderer=' + renderer + '&height=' + height + '$'));
			expect(reports).toHaveLength(0);
			await page.clock.fastForward(10600);
		}
	}
	await expect(page).toHaveURL(/renderer=svg$/);
	const stage = (await page.locator('.leap .scene-stage').boundingBox())!;
	expect(reports).toHaveLength(0);
	await page.clock.fastForward(10600);
	for (const height of [540, 720, 1080]) {
		await expect(page).toHaveURL(new RegExp('renderer=rig&height=' + height + '$'));
		await expect(page.locator('.leap canvas')).toHaveAttribute('height', String(height));
		expect(reports).toHaveLength(0);
		await page.clock.fastForward(10600);
	}
	await expect(page.getByRole('button', { name: 'Samanber' })).toBeFocused();
	await expect(page).toHaveURL(/renderer=canvas&height=720&time=5200$/);
	await expect(page.getByLabel('Upploysn')).toBeEnabled();
	const rows = page.locator('.leap-results tbody tr');
	await expect(rows).toHaveCount(13);
	await expect(rows.filter({ hasText: 'fps' })).toHaveCount(10);
	await expect(rows.filter({ hasText: 'WebGL' }).filter({ hasText: 'Ótøkt' })).toHaveCount(3);
	await expect(page.getByText('Kundi ikki senda til PostHog')).toBeVisible();
	expect(reports).toHaveLength(1);
	const { uuid, properties } = reports[0];
	expect(uuid).toEqual(expect.any(String));
	expect(properties).toMatchObject({ suite_id: uuid, complete: true, sound: false });
	const results = properties.results;
	expect(results).toHaveLength(13);
	for (const [i, result] of results.slice(10).entries()) {
		expect(result).toMatchObject({
			case_number: 11 + i,
			renderer: 'rig',
			height: [540, 720, 1080][i],
			size_unit: 'canvas_px',
			status: 'completed',
			jump_fps: expect.any(Number)
		});
	}
	expect(results[9]).toMatchObject({
		case_number: 10,
		renderer: 'svg',
		status: 'completed',
		size_unit: 'css_px',
		width: Math.round(stage.width),
		height: Math.round(stage.height),
		jump_fps: expect.any(Number)
	});
	await expect(rows.nth(9)).toContainText(
		'HTML/SVG · ' + results[9].width + ' × ' + results[9].height
	);
	for (const [i, result] of results.slice(0, 9).entries()) {
		expect(result).toMatchObject({
			case_number: i + 1,
			size_unit: 'canvas_px',
			renderer: ['canvas', 'pixi', 'webgl'][i % 3],
			width: [960, 1280, 1920][Math.floor(i / 3)],
			height: [540, 720, 1080][Math.floor(i / 3)]
		});
		if (i % 3 === 2) {
			expect(result.status).toBe('setup_failed');
			expect(result).not.toHaveProperty('jump_fps');
		} else {
			expect(result).toMatchObject({
				status: 'completed',
				first_frame_ms: expect.any(Number),
				opening_fps: expect.any(Number),
				jump_fps: expect.any(Number),
				longest_frame_ms: 10500,
				over_33_ms_pct: 100
			});
		}
	}

	await page.getByRole('button', { name: 'Send aftur' }).press('Enter');
	await expect(page.getByText('Sent til PostHog')).toBeVisible();
	expect(reports).toHaveLength(2);
	expect(reports[1]).toEqual(reports[0]);
	await expect(page.getByRole('button', { name: 'Samanber' })).toBeFocused();

	// A fresh suite gets its own ID. A failed frame should advance to the
	// next renderer, and stopping during that run must not report it.
	await start.press('Enter');
	await page.locator('.leap canvas').evaluate((canvas: HTMLCanvasElement) => {
		canvas.getContext('2d')!.drawImage = () => {
			throw new Error('Drawing failed');
		};
	});
	await page.clock.runFor(32);
	await expect(page).toHaveURL(/renderer=pixi&height=540$/);
	await page.keyboard.press('Enter');
	await expect(page.getByText('Sent til PostHog')).toBeVisible();
	expect(reports).toHaveLength(3);
	const partial = reports[2].properties;
	expect(partial.complete).toBe(false);
	expect(partial.suite_id).not.toBe(uuid);
	expect(partial.results).toHaveLength(1);
	expect(partial.results[0]).toMatchObject({
		case_number: 1,
		status: 'render_failed',
		renderer: 'canvas'
	});
	expect(partial.results[0]).not.toHaveProperty('opening_fps');
});

test('OK stops the suite and retains only completed measurements', async ({ page }) => {
	await pauseClock(page);
	await page.goto('/#/demo/lamb?renderer=canvas&time=0');
	await page.getByRole('button', { name: 'Royn allar' }).press('Enter');
	await page.clock.fastForward(10600);
	await expect(page).toHaveURL(/renderer=pixi&height=540$/);
	await expect(page.getByRole('button', { name: /Steðga royndini.*2\/13/ })).toBeFocused();
	await page.keyboard.press('Enter');
	await page.clock.fastForward(20000);
	await expect(page).toHaveURL(/renderer=canvas&height=540&time=0$/);
	await expect(page.getByRole('row').filter({ hasText: 'fps' })).toHaveCount(1);
	await expect(page.getByRole('button', { name: 'Royn allar' })).toBeEnabled();
});
