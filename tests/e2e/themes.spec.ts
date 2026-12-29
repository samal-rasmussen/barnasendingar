import { test, expect, storedLimit, storedWatched, setLimit, withoutFullscreen } from './app.ts';

test('a remote chooses a theme and returns to the same show in the new grid', async ({ page }) => {
	await page.goto('/');
	const cards = page.locator('.tile');
	await expect(cards.first()).toBeFocused();
	await expect(cards.first()).toHaveAccessibleDescription('3 partar');
	await page.keyboard.press('ArrowRight');
	await expect(cards.nth(1)).toBeFocused();
	await page.keyboard.press('ArrowUp');
	await expect(page.getByRole('button', { name: 'Vel snið' })).toBeFocused();
	await page.keyboard.press('Enter');
	const first = page.getByRole('button', { name: 'Í haganum' });
	await expect(first).toBeFocused();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('button', { name: 'Stjørnunátt' })).toBeFocused();
	await expect(first).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('body')).toHaveAttribute('data-theme', 'hagi');
	await page.keyboard.press('Enter');
	await expect(cards.nth(1)).toBeFocused();
	await expect(cards.first()).toHaveAccessibleDescription('3 partar');
	await expect(page.locator('body')).toHaveAttribute('data-theme', 'natt');
	await page.reload();
	await expect(page.locator('body')).toHaveAttribute('data-theme', 'natt');
	await page.getByRole('button', { name: 'Vel snið' }).click();
	await expect(page.getByRole('button', { name: 'Stjørnunátt' })).toBeFocused();
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Escape');
	await expect(cards.first()).toBeFocused();
	await expect(page.locator('body')).toHaveAttribute('data-theme', 'natt');
});

test('theme changes leave the trip and watched flags alone', async ({ page }) => {
	await setLimit(page, {
		unit: 'episodes',
		amount: 3,
		askAtStart: true,
		trip: {
			scene: 'lamb',
			lastPlayedAt: Date.now(),
			episodes: 1,
			playedSeconds: 420,
			queue: ['episode-alfa-2', 'episode-alfa-3']
		}
	});
	await page.addInitScript(() =>
		localStorage.setItem('bs:viewing:watched', JSON.stringify({ alfa: ['episode-alfa-1'] }))
	);
	await page.goto('/#/sending/alfa');
	const cards = page.locator('.tile');
	await expect(cards.nth(1)).toBeFocused();
	const limit = await storedLimit(page);
	await page.keyboard.press('ArrowRight');
	await page.getByRole('button', { name: 'Vel snið' }).click();
	await page.getByRole('button', { name: 'Sólskin' }).click();
	await expect(cards.nth(2)).toBeFocused();
	await expect(page.locator('body')).toHaveAttribute('data-theme', 'sol');
	await expect(cards.first().getByRole('img', { name: 'Sæð' })).toBeVisible();
	expect(await storedWatched(page)).toEqual({ alfa: ['episode-alfa-1'] });
	expect(await storedLimit(page)).toEqual(limit);
	await page.getByRole('button', { name: 'Aftur' }).click();
	await expect(page.getByRole('heading', { name: 'Barnasendingar' })).toBeVisible();
});

test('invalid themes recover, failed saves keep focus and Back still works', async ({ page }) => {
	await page.addInitScript(() => {
		localStorage.setItem('bs:display:theme', '{"id":"other"}');
		const setItem = Storage.prototype.setItem;
		Storage.prototype.setItem = function (key, value) {
			if (key === 'bs:display:theme') throw new Error('full');
			setItem.call(this, key, value);
		};
	});
	await page.goto('/#/snid');
	const active = page.getByRole('button', { name: 'Í haganum' });
	await expect(active).toBeFocused();
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('alert')).toBeVisible();
	await expect(active).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('button', { name: 'Stjørnunátt' })).toBeFocused();
	await page.getByRole('button', { name: 'Aftur' }).click();
	await expect(page.locator('.tile').first()).toBeFocused();
});

test('an open demo follows the picker in another tab without losing the frame or the mix', async ({
	page,
	context
}) => {
	await page.goto('/#/demo?scene=lamb&time=6000');
	const sound = page.getByRole('button', { name: 'Ljóð', exact: true });
	await sound.click();
	const panel = page.locator('#demo-mix');
	const animal = panel.getByRole('combobox', { name: 'Dýr', exact: true });
	await animal.selectOption('0.5');
	const frame = await page.locator('.scene canvas').elementHandle();
	const stage = await page.locator('.demo-stage').boundingBox();
	const picker = await context.newPage();
	await picker.route('**/assets/shows.json', (route) =>
		route.fulfill({ path: 'tests/fixtures/shows.json' })
	);
	await picker.route('https://**/*', (route) => route.abort());
	await picker.goto('/#/snid');
	await picker.getByRole('button', { name: 'Stjørnunátt' }).click();
	await expect(page.locator('body')).toHaveAttribute('data-theme', 'natt');
	await expect(panel).toBeVisible();
	await expect(animal).toHaveValue('0.5');
	expect(await frame.evaluate((node) => node === document.querySelector('.scene canvas'))).toBe(
		true
	);
	expect(await page.locator('.demo-stage').boundingBox()).toEqual(stage);
	await picker.close();
	await page.bringToFront();
	const background = await animal.evaluate((el) => getComputedStyle(el).backgroundColor);
	await animal.hover();
	await expect(animal).not.toHaveCSS('background-color', background);
	await page.keyboard.press('Escape');
	await expect(sound).toBeFocused();
	await expect(panel).toBeHidden();
});

for (const [id, columns] of [
	['hagi', 4],
	['natt', 5],
	['sol', 3]
] as const) {
	test(id + ' keeps both grids usable as the screen changes', async ({ page }) => {
		await page.addInitScript(
			(id) => localStorage.setItem('bs:display:theme', JSON.stringify({ id })),
			id
		);
		const shows = Array.from({ length: 7 }, (_, index) => ({
			id: String(index),
			title: index ? 'Partur ' + index : 'Klintrimús og hini dýrini í Valbakkaskóginum',
			img: '/favicon.png'
		}));
		await page.route('**/assets/shows.json', (route) =>
			route.fulfill({
				json: shows.map((show) => ({
					...show,
					episodes: shows.map((item) => ({
						...item,
						id: show.id + '-' + item.id,
						durationSec: 420
					}))
				}))
			})
		);
		for (const path of ['/', '/#/sending/0']) {
			await page.setViewportSize({ width: 1920, height: 1080 });
			await page.goto(path);
			const cards = page.locator('.tile');
			await expect(cards.first()).toBeFocused();
			await page.keyboard.press('ArrowDown');
			await expect(cards.nth(columns)).toBeFocused();
			await page.keyboard.press('ArrowUp');
			for (const width of [768, 390, 320]) {
				await page.setViewportSize({ width, height: 760 });
				expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
				expect(
					await cards.evaluateAll((cards) =>
						cards.every(
							(card) =>
								card instanceof HTMLElement &&
								card.scrollWidth <= card.offsetWidth &&
								card.scrollHeight <= card.offsetHeight
						)
					)
				).toBe(true);
			}
			await page.keyboard.press('ArrowDown');
			await expect(cards.nth(id === 'hagi' ? 2 : 1)).toBeFocused();
		}
	});

	test(
		id + ' carries the same controls and focus from the grids into the demo and player',
		async ({ page }) => {
			await page.addInitScript(
				(id) => localStorage.setItem('bs:display:theme', JSON.stringify({ id })),
				id
			);
			await withoutFullscreen(page);
			await page.goto('/');
			const palette = page.getByRole('button', { name: 'Vel snið' });
			await expect(page.locator('.tile').first()).toBeFocused();
			await page.keyboard.press('ArrowUp');
			await expect(palette).toBeFocused();
			const style = (element: Element) => {
				const css = getComputedStyle(element);
				return {
					font: css.fontFamily,
					color: css.color,
					background: css.backgroundColor,
					radius: css.borderRadius,
					ring: css.boxShadow
				};
			};
			const reference = await palette.evaluate(style);
			await page.goto('/#/demo?scene=lamb&time=6000');
			await expect(page.getByRole('button', { name: 'Spæl', exact: true })).toBeFocused();
			await page.keyboard.press('ArrowLeft');
			const previous = page.getByRole('button', { name: 'Ein mynd aftur' });
			await expect(previous).toBeFocused();
			expect(await previous.evaluate(style)).toEqual(reference);
			await page.keyboard.press('ArrowLeft');
			const count = page.getByLabel('Partar');
			await expect(count).toBeFocused();
			expect(await count.evaluate(style)).toEqual(reference);
			// Native menus handle Down differently across platforms. Type-ahead
			// exercises the focused select without needing the system popup.
			await page.keyboard.press('4');
			await expect(count).toHaveValue('4');
			await page.keyboard.press('ArrowLeft');
			await expect(page.getByLabel('Søga')).toBeFocused();
			await page.keyboard.press('ArrowLeft');
			await expect(page.getByRole('button', { name: 'Forsíða' })).toBeFocused();
			await page.keyboard.press('ArrowLeft');
			await expect(page.getByRole('button', { name: 'Tíðarlinja' })).toBeFocused();
			await page.keyboard.press('Enter');
			await page.keyboard.press('ArrowRight');
			await expect(page.getByRole('button', { name: 'Tíðarlinja' })).toBeFocused();

			await page.goto('/#/sending/alfa/partur/episode-alfa-1');
			const quality = page.getByLabel('Góðska');
			await expect(quality).toBeEnabled();
			await expect(page.locator('video')).toBeFocused();
			await page.keyboard.press('Shift+Tab');
			await expect(quality).toBeFocused();
			await page.keyboard.press('ArrowLeft');
			await expect(page.getByRole('button', { name: 'Fullur skíggi' })).toBeFocused();
			await page.keyboard.press('ArrowRight');
			await expect(quality).toBeFocused();
			expect(await quality.evaluate(style)).toEqual(reference);
		}
	);

	test(id + ' distinguishes keyboard focus, pointer hover and saved choices', async ({ page }) => {
		await page.addInitScript(
			(id) => localStorage.setItem('bs:display:theme', JSON.stringify({ id })),
			id
		);
		await setLimit(page, { unit: 'episodes', amount: 3, code: '1234' });
		await page.goto('/#/foreldur');
		await expect(page.getByRole('button', { name: '1', exact: true })).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await expect(page.getByRole('button', { name: '2', exact: true })).toBeFocused();
		await page.keyboard.type('1234');
		const options = page.getByRole('group', { name: 'Partar' }).getByRole('button');
		await expect(options.nth(2)).toBeFocused();
		const hovered = options.first();
		const color = await hovered.evaluate((b) => getComputedStyle(b).backgroundColor);
		await hovered.hover();
		await expect(hovered).not.toHaveCSS('background-color', color);
		await page.keyboard.press('ArrowRight');
		await expect(options.nth(3)).toBeFocused();
		await expect(hovered).toHaveCSS('background-color', color);
		await expect(options.nth(2)).toHaveAttribute('aria-pressed', 'true');
	});
}

test.describe('touch', () => {
	test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
	test('switching from a phone keeps tap-to-preview and leaves no mouse hover', async ({
		page
	}) => {
		await setLimit(page, { unit: 'episodes', amount: 3, askAtStart: true });
		await page.goto('/#/sending/alfa');
		await page.getByRole('button', { name: 'Vel snið' }).tap();
		await page.getByRole('button', { name: 'Sólskin' }).tap();
		await expect(page.locator('body')).toHaveAttribute('data-theme', 'sol');
		await page.locator('.tile').first().tap();
		await page.getByRole('button', { name: '1', exact: true }).tap();
		await expect(page.locator('html')).toHaveAttribute('data-input', 'touch');
		await expect(page.locator('.start-episode')).toHaveCount(1);
		await expect(page.getByRole('button', { name: 'Spæl' })).toBeInViewport();
	});
});
