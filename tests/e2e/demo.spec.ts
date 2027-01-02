import { test, expect, scene, storedWatched } from './app.ts';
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
