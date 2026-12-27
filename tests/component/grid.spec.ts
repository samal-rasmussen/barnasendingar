import { test, expect } from '@playwright/test';
import { loadComponents } from './mount.ts';

test('lays out tiles in order with the toolbar and last row aligned', async ({ page }) => {
	// 1300px fits three columns, so the fourth tile starts the second row.
	await page.setViewportSize({ width: 1300, height: 800 });
	await loadComponents(page, ['button', 'tile', 'grid']);
	const titles = ['Eitt', 'Tvey', 'Trý', 'Fýra'];
	await page.evaluate((titles) => {
		const BS = window.BS;
		const items = titles.map((title) =>
			BS.components.tile({ title, image: '/favicon.png', onActivate: () => {} })
		);
		const toolbar = document.createElement('button');
		toolbar.className = 'button';
		toolbar.textContent = 'Amboð';
		document.getElementById('root')!.appendChild(BS.components.grid({ toolbar, items }).element);
	}, titles);

	const buttons = page.getByRole('button');
	const names = ['Amboð', ...titles];
	await expect(buttons).toHaveCount(names.length);
	for (const [i, name] of names.entries()) {
		await expect(buttons.nth(i)).toHaveAccessibleName(name);
	}

	const [toolbar, first, second, third, fourth] = await buttons.evaluateAll((buttons) =>
		buttons.map((button) => button.getBoundingClientRect())
	);
	expect(toolbar.x).toBe(first.x);
	expect(second.x).toBeGreaterThan(first.x);
	expect(third.x).toBeGreaterThan(second.x);
	expect(fourth.x).toBe(first.x);
	expect(fourth.y).toBeGreaterThan(first.y);
});
