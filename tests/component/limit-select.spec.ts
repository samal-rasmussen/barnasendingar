import { expect, type Page } from '@playwright/test';
import { loadComponents, sharedPage } from './mount.ts';

const test = sharedPage({ load: (page) => loadComponents(page, ['limit-select']) });

const mount = (page: Page, unit: LimitChoice['unit'], amount: number) =>
	page.evaluate(
		([unit, amount]) => {
			window.testChanges = [];
			window.testSelected = window.BS.state({ unit, amount });
			window.testSelect = window.BS.components.limitSelect({
				selected: window.testSelected,
				choices: {
					initial: { unit, amount },
					episodes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
					minutes: [15, 30, 45, 60, 90, 120, 150]
				},
				onChange: (limit: object) => window.testChanges.push(limit)
			});
			document.getElementById('root')!.appendChild(window.testSelect.element);
		},
		[unit, amount] as const
	);

const row = (page: Page, name: string) => page.getByRole('group', { name });
const lit = (page: Page) => page.locator('.button-lit');
const option = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('has a button for every limit, with the current one lit', async ({ page }) => {
	await mount(page, 'minutes', 45);
	await expect(row(page, 'Partar').getByRole('button')).toHaveText(
		Array.from({ length: 12 }, (_, i) => String(i + 1))
	);
	await expect(row(page, 'Minuttir').getByRole('button')).toHaveText([
		'15',
		'30',
		'45',
		'60',
		'90',
		'120',
		'150'
	]);
	await expect(lit(page)).toHaveText(['45']);
	await expect(option(page, '45')).toHaveAttribute('aria-pressed', 'true');

	await page.evaluate(() => (window.testSelected.val = { unit: 'episodes', amount: 3 }));
	await expect(lit(page)).toHaveText(['3']);
	await page.evaluate(() => (window.testSelected.val = { unit: 'none', amount: 0 }));
	await expect(lit(page)).toHaveText(['Einki mark']);
});

test('a press reports the limit and leaves it to the page to light it', async ({ page }) => {
	await mount(page, 'none', 0);
	await option(page, '12').click();
	await expect(lit(page)).toHaveText(['Einki mark']);
	await option(page, '150').focus();
	await page.keyboard.press('Enter');
	await expect(lit(page)).toHaveText(['Einki mark']);
	await option(page, 'Einki mark').click();
	expect(await page.evaluate(() => window.testChanges)).toEqual([
		{ unit: 'episodes', amount: 12 },
		{ unit: 'minutes', amount: 150 },
		{ unit: 'none', amount: 0 }
	]);
	await expect(lit(page)).toHaveText(['Einki mark']);
});

test('focus() focuses the lit button, or the first when none is lit', async ({ page }) => {
	await mount(page, 'episodes', 5);
	await page.evaluate(() => window.testSelect.focus());
	await expect(option(page, '5')).toBeFocused();

	// Not one of the choices.
	await page.evaluate(() => (window.testSelected.val = { unit: 'minutes', amount: 7 }));
	await expect(lit(page)).toHaveCount(0);
	await page.evaluate(() => window.testSelect.focus());
	await expect(option(page, '1')).toBeFocused();
});
