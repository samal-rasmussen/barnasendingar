import { test, expect } from '@playwright/test';
import { loadComponents } from './mount.ts';

test('lays out tiles in order with the toolbar and last row aligned', async ({ page }) => {
	// Four columns in Í haganum, so the fifth tile starts the second row.
	await page.setViewportSize({ width: 1300, height: 800 });
	await loadComponents(page, ['header', 'tile', 'grid']);
	const titles = ['Eitt', 'Tvey', 'Trý', 'Fýra', 'Fimm'];
	await page.evaluate((titles) => {
		const BS = window.BS;
		const items = titles.map((title) =>
			BS.components.tile({ title, image: '/favicon.png', onActivate: () => {} })
		);
		const grid = BS.components.grid({
			title: 'Partar',
			back: BS.html.iconButton('back', 'Aftur'),
			action: BS.html.button('Amboð'),
			onThemes: () => {},
			items
		});
		document.getElementById('root')!.appendChild(grid);
	}, titles);
	const buttons = page.getByRole('button');
	const names = ['Aftur', 'Vel snið', 'Amboð', ...titles];
	await expect(buttons).toHaveCount(names.length);
	for (const [i, name] of names.entries()) await expect(buttons.nth(i)).toHaveAccessibleName(name);
	const [toolbar, , , first, second, third, fourth, fifth] = await buttons.evaluateAll((buttons) =>
		buttons.map((b) => b.getBoundingClientRect())
	);
	expect(toolbar.x).toBe(first.x);
	expect(second.x).toBeGreaterThan(first.x);
	expect(third.x).toBeGreaterThan(second.x);
	expect(fourth.x).toBeGreaterThan(third.x);
	expect(fifth.x).toBe(first.x);
	expect(fifth.y).toBeGreaterThan(first.y);
});
