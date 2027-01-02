import type { Page } from '@playwright/test';
import { test, expect, scene, sleepText, storedWatched, setLimit } from './app.ts';
import { pauseClock } from '../fixtures/clock.ts';

test('the demo plays each trip to bedtime without using episodes or changing the limit', async ({
	page,
	playlistRequests
}) => {
	await pauseClock(page);
	await page.goto('/#/demo');
	await expect(page.getByRole('button', { name: 'Steðga' })).toBeFocused();
	await expect(page.getByLabel('Søga').locator('option')).toHaveText([
		'Lundin',
		'Lambið',
		'Fiskarnir',
		'Kópurin',
		'Havhesturin',
		'Haran',
		'Seyðahundurin'
	]);
	for (const [name, caption] of [
		['Lundin', 'Lundin svevur. Sov væl!'],
		['Lambið', 'Lambið er komið heim og svevur.'],
		['Fiskarnir', 'Lundin er mettur og svevur.'],
		['Kópurin', 'Kópurin svevur. Sov væl!'],
		['Havhesturin', 'Havhesturin svevur. Sov væl!'],
		['Haran', 'Haran svevur. Sov væl!'],
		['Seyðahundurin', 'Seyðahundurin svevur. Sov væl!']
	] as const) {
		await page.getByLabel('Søga').selectOption({ label: name });
		// Arrival, three steps and bedtime at the fixture's 100× speed.
		await page.clock.runFor(500);
		await expect(scene(page).getByRole('img', { name: caption })).toBeVisible();
	}
	expect(playlistRequests).toEqual([]);
	expect(await storedWatched(page)).toEqual({});
	expect(await page.evaluate(() => localStorage.getItem('bs:viewing:limit'))).toBeNull();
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
	await expect(scene(page).getByRole('img')).toHaveAccessibleName(
		'Lundin · 12 av 12 · Lundin svevur. Sov væl!'
	);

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

test('the demo compares scenery at the same frame and keeps both choices in its link', async ({
	page
}) => {
	await page.goto('/#/demo?scene=fish&total=7&time=6000');
	const scenery = page.getByRole('button', { name: 'Lendi' });
	await scenery.click();
	await page.getByLabel('Bakgrund').selectOption({ label: 'Kallurin' });
	await page.getByLabel('Blómur').selectOption({ label: 'Sóljur og summardáar' });
	await expect(page).toHaveURL(/time=6000&background=4&flowers=2$/);
	await page.reload();
	await scenery.click();
	await expect(page.getByLabel('Bakgrund')).toHaveValue('4');
	await expect(page.getByLabel('Blómur')).toHaveValue('2');
	await page.keyboard.press('Escape');
	await expect(scenery).toBeFocused();
	await expect(page.locator('.demo-time-current')).toHaveText('0:06,000');
});

// The red contact dots are drawn inside the actual frame, in front of
// the scene. Read their centres without depending on the canvas resolution.
const contacts = (page: Page) =>
	scene(page)
		.locator('canvas')
		.evaluate((canvas: HTMLCanvasElement) => {
			const { width, height } = canvas;
			const pixels = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
			const points: number[] = [];
			for (let i = 0; i < pixels.length; i += 4) {
				if (pixels[i] === 255 && pixels[i + 1] === 78 && pixels[i + 2] === 54) points.push(i / 4);
			}
			if (!points.length) return null;
			return {
				x: (Math.min(...points.map((p) => p % width)) * 960) / width,
				y: (Math.min(...points.map((p) => Math.floor(p / width))) * 540) / height
			};
		});

test('the dock stays as it was set up, whatever frame is opened next', async ({ page }) => {
	await page.goto('/#/demo');
	const button = (name: string) => page.getByRole('button', { name, exact: true });
	const speed = page.getByLabel('Ferð', { exact: true });
	expect(await contacts(page)).toBeNull();
	await speed.selectOption('0.25');
	await button('Hjálparlinjur').press('Enter');
	await button('Ljóð').press('Enter');
	await page.getByLabel('Umhvørvi').selectOption('0.75');
	await button('Ljóðmerki').press('Enter');
	await button('Sløkk ljóðið').press('Enter');

	await page.goto('/#/demo?scene=lamb&total=3&time=11962');
	await page.reload();
	await expect(page.getByLabel('Søga')).toHaveValue('lamb');
	await expect(speed).toHaveValue('0.25');
	await expect(button('Hjálparlinjur')).toHaveAttribute('aria-pressed', 'true');
	expect(await contacts(page)).not.toBeNull();
	await expect(button('Einki ljóð')).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByLabel('Dýr')).toHaveValue('1');
	await expect(page.getByLabel('Umhvørvi')).toHaveValue('0.75');
	await expect(page.locator('.demo-cue').first()).toBeVisible();
	await expect(button('Tendra ljóðið')).toBeVisible();
	// None of it is in the address, which names the frame alone.
	await button('Tendra ljóðið').press('Enter');
	await expect(page).toHaveURL(/#\/demo\?scene=lamb&total=3&time=11962$/);

	// Stored settings the dock doesn't have are passed over.
	await page.evaluate(() =>
		localStorage.setItem('bs:scenes:demo', '{"speed":"9","animal":0,"guides":"ja","sound":1}')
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
	const placed = await contacts(page);
	expect(placed!.y).toBeLessThan(370);
	await page.getByRole('button', { name: 'Ein mynd fram' }).press('Enter');
	expect((await read()) - jump).toBe(17);
	expect(await contacts(page)).not.toEqual(placed);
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
	await expect(scene(page).getByRole('img')).toHaveAccessibleName(
		'Lambið · 2 av 3 · Seinasti parturin'
	);
	await button('Vís stigið aftur').press('Enter');
	await expect(scene(page).getByRole('img')).toHaveAccessibleName('Lambið · 1 av 3');
});

test('changing story and count retains shared timeline nodes and updates their timing', async ({
	page
}) => {
	await page.goto('/#/demo?scene=puffin&total=3&time=0');
	const step = page.locator('.demo-step').nth(1);
	const moment = page.getByLabel('Vel løtu').locator('option').nth(2);
	const before = await moment.getAttribute('value');
	await step.evaluate((node) => {
		window.testFirstStep = node;
	});
	await moment.evaluate((node) => {
		window.testFirstBeat = node;
	});
	await page.getByLabel('Søga').selectOption('lamb');
	await page.getByLabel('Partar').selectOption('1');
	await expect(page.locator('.demo-step')).toHaveCount(3);
	await expect(moment).toHaveText('1 · Setur av');
	expect(await moment.getAttribute('value')).not.toBe(before);
	expect(await moment.evaluate((node) => node === window.testFirstBeat)).toBe(true);
	expect(await step.evaluate((node) => node === window.testFirstStep)).toBe(true);
});

test('unavailable storage leaves demo switches usable and explains the failed save', async ({
	page
}) => {
	await setLimit(page, {}, { failWrites: true });
	await page.goto('/#/demo?time=0');
	const guides = page.getByRole('button', { name: 'Hjálparlinjur' });
	await guides.press('Enter');
	await expect(guides).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByText('Tað bar ikki til at goyma.')).toBeVisible();
});

test('the longest story and episode choices keep the toolbar on one line', async ({ page }) => {
	await page.goto('/#/demo?scene=collie&total=14&time=6000');
	for (const width of [
		1920, 1280, 1241, 1181, 1051, 1050, 1024, 901, 768, 541, 461, 390, 320, 1366
	]) {
		await page.setViewportSize({ width, height: 720 });
		await expect(page.getByLabel('Partar').locator('option:checked')).toHaveText(
			width <= 460 ? '14' : '14 partar'
		);
		const controls = await page
			.locator('.demo-bar button:visible, .demo-bar select:visible')
			.evaluateAll((elements) =>
				elements.map((element) => {
					const box = element.getBoundingClientRect();
					return { middle: box.top + box.height / 2, left: box.left, right: box.right };
				})
			);
		expect(controls.length).toBeGreaterThanOrEqual(8);
		const back = await page.getByRole('button', { name: 'Forsíða' }).boundingBox();
		expect(back?.x).toBe(controls[0].left);
		expect(controls[0].left).toBeLessThanOrEqual(16);
		let edge = 0;
		for (const control of controls) {
			expect(control.middle, 'centre at ' + width).toBeCloseTo(controls[0].middle, 0);
			expect(control.left).toBeGreaterThanOrEqual(edge);
			edge = control.right;
		}
		expect(edge).toBeLessThanOrEqual(width);
	}
});

test('Meira opens the secondary controls without resizing the scene and returns focus on Escape', async ({
	page
}) => {
	await page.setViewportSize({ width: 800, height: 450 });
	await page.goto('/#/demo?scene=collie&time=6000');
	const more = page.getByRole('button', { name: 'Meira' });
	const picture = await scene(page).boundingBox();
	const moment = page.getByLabel('Vel løtu');
	await expect(moment).toBeHidden();
	await more.press('Enter');
	await page.keyboard.press('Tab');
	await expect(moment).toBeFocused();
	await page.getByLabel('Ferð', { exact: true }).selectOption('0.25');
	await page.getByRole('button', { name: 'Ljóð', exact: true }).press('Enter');
	await expect(page.getByLabel('Umhvørvi')).toBeVisible();
	expect(await scene(page).boundingBox()).toEqual(picture);
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await expect(moment).toBeHidden();
	await expect(more).toBeFocused();
});

test('the benchmark plays each story at fixed sizes and retries one complete report', async ({
	page
}) => {
	await pauseClock(page);
	await page.goto('/#/demo?scene=hare&time=10300');
	const button = (name: string) => page.getByRole('button', { name, exact: true });
	const run = button('Royn allar søgur · FPS');
	await expect(run).toBeHidden();
	const captured = await page.evaluateHandle(() => {
		const BS = window.BS;
		BS.components.scene.speed = 1;
		// Two stories still reach each boundary of a run: its first stage, a
		// change of story and its last. The scene tests play all seven.
		const all = BS.stories();
		BS.stories = () => [all[0], all[all.length - 1]];
		const reports: SceneBenchmarkReport[] = [];
		BS.reportSceneBenchmark = (report, done) => {
			reports.push(report);
			done(reports.length === 1 ? 'failed' : 'sent');
		};
		return reports;
	});
	const stories = await page.evaluate(() =>
		window.BS.stories().map(({ id, title }) => {
			const scene = window.BS.scene;
			const timeline = scene.timeline(3, scene.stories[id].timing);
			const stride = timeline.start(1) - timeline.start(0);
			return {
				id,
				title,
				durations: [
					timeline.start(0),
					stride,
					stride,
					timeline.bedtime - timeline.start(2),
					timeline.settle,
					scene.breathMs + 2000,
					stride
				]
			};
		})
	);
	await page.getByLabel('Ferð', { exact: true }).selectOption('0.25');
	await button('Meira').press('Enter');
	await expect(run).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(button('Steðga royndini')).toBeFocused();
	await expect(page.getByLabel('Søga')).toBeHidden();
	let stage = 0;
	for (const story of stories) {
		for (const height of [540, 720, 1080]) {
			await expect(scene(page).locator('canvas')).toHaveAttribute('height', String(height));
			await expect(page.locator('.demo-meter')).toContainText(story.title);
			for (const [i, duration] of story.durations.entries()) {
				// Keep ticks on both sides of the action boundaries, including the sleepy peek.
				// Each size of each story gets a longest frame of its own, to find in the table.
				const long = duration > 5300;
				const longest = 3000 + stage;
				await page.clock.fastForward(long ? longest : 1600);
				await page.clock.fastForward(long ? 2000 : 80);
				await page.clock.fastForward(80);
				if (i === 0) await expect(page.locator('.demo-fps')).toHaveText(/\d+ fps/);
				await page.clock.fastForward(duration - (long ? longest + 2080 : 1760));
			}
			stage++;
		}
	}
	await expect(page.getByRole('button', { name: 'Send aftur' })).toBeVisible();
	const sent = await captured.jsonValue();
	expect(sent).toHaveLength(1);
	const parts = ['arrive', 'step1', 'step2', 'step3', 'settle', 'sleep', 'scroll'];
	expect(sent[0].results.map((r) => [r.scene, r.height, r.part])).toEqual(
		stories.flatMap((s) =>
			[540, 720, 1080].flatMap((height) => parts.map((part) => [s.id, height, part]))
		)
	);
	const first = sent[0].results[0];
	expect(first.actions.map((a) => a.action)).toEqual(['arrive', 'rest']);
	expect(sent[0].results[1].actions.map((a) => a.action)).toContain('step');
	expect(sent[0].results[4].actions[0].action).toBe('settle');
	expect(sent[0].results[5].actions.map((a) => a.action)).toEqual(['breathe', 'peek']);
	expect(sent[0].results[6].total).toBe(13);
	expect(first.p95_ms).toBeGreaterThan(0);
	expect(first.setup_ms).toBeGreaterThanOrEqual(0);
	expect(first.first_frame_ms).toBe(first.longest_ms);
	expect(first.longest_at_ms).toBe(0);
	expect(first.motion_longest_ms).toBeGreaterThan(0);
	expect(first.motion_longest_ms).toBeLessThan(first.longest_ms);
	expect(first.motion_longest_at_ms).toBeGreaterThanOrEqual(first.first_frame_ms);
	const cell = page.locator('.demo-result').nth(1).locator('span').nth(1);
	await expect(cell).toHaveText(String(first.motion_fps));
	await page.getByLabel('Mátital').selectOption('p95_ms');
	await expect(cell).toHaveText(String(first.p95_ms));
	await page.getByLabel('Løta', { exact: true }).selectOption('sleep');
	await expect(cell).toHaveText(String(sent[0].results[5].p95_ms));
	await page.getByLabel('Mátital').selectOption('longest_ms');
	await expect(page.locator('.demo-result')).toHaveText([
		'Søga540p720p1080p',
		stories[0].title + '300030013002',
		stories[1].title + '300330043005'
	]);
	await button('Send aftur').press('Enter');
	await expect(page.getByText('Sent til PostHog')).toBeVisible();
	expect(await captured.jsonValue()).toEqual([sent[0], sent[0]]);
	await expect(button('Aftur')).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(button('Meira')).toBeFocused();
	await expect(page.getByLabel('Søga')).toHaveValue('hare');
	await expect(page.getByLabel('Ferð', { exact: true })).toHaveValue('0.25');
	await expect(page.locator('.demo-time-current')).toHaveText('0:10,300');
	expect(await page.evaluate(() => localStorage.getItem('bs:scenes:quality'))).toBeNull();
});

test('a cancelled benchmark leaves only the original demo and sends nothing', async ({ page }) => {
	await pauseClock(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/#/demo?scene=lamb&time=6000');
	await page.getByRole('button', { name: 'Meira' }).press('Enter');
	await page.evaluate(() => {
		window.BS.components.scene.speed = 1;
		window.BS.reportSceneBenchmark = () => {
			document.title = 'unexpected report';
		};
	});
	await page.getByRole('button', { name: 'Royn allar søgur · FPS' }).press('Enter');
	await expect(page.getByRole('button', { name: 'Steðga royndini' })).toBeFocused();
	await page.clock.fastForward(2500);
	await page.keyboard.press('Enter');
	await page.clock.fastForward(300000);
	await expect(scene(page)).toHaveCount(1);
	await expect(scene(page).getByRole('img')).toHaveAccessibleName(/Lambið/);
	await expect(page.locator('.demo-time-current')).toHaveText('0:06,000');
	await expect(page.getByRole('button', { name: 'Meira' })).toBeFocused();
	await expect(page).not.toHaveTitle('unexpected report');
});
