import { test, expect } from '@playwright/test';
import { loadComponents } from './mount.ts';

const icons: Record<IconName, string> = {
	back: 'Aftur',
	episodes: 'Partar',
	frame: 'Ein mynd fram',
	fullscreen: 'Fullur skíggi',
	guides: 'Hjálparlinjur',
	more: 'Meira',
	muted: 'Einki ljóð',
	scenery: 'Lendi',
	sound: 'Ljóð',
	lock: 'Foreldur',
	palette: 'Vel snið',
	pause: 'Steðga',
	play: 'Spæl',
	replay: 'Vís stigið aftur',
	'sleeping-lamb': 'So sovnar dýrið'
};

test('every typed icon resolves to a drawing with a labelled button', async ({ page }) => {
	await loadComponents(page, []);
	const symbols = await page.evaluate((icons) => {
		const root = document.getElementById('root')!;
		for (const name of Object.keys(icons) as IconName[]) {
			root.appendChild(window.BS.html.iconButton(name, icons[name]));
		}
		return Array.from(document.querySelectorAll('.icon-sprite symbol'), (symbol) => symbol.id);
	}, icons);
	expect(symbols.toSorted()).toEqual(
		Object.keys(icons)
			.map((name) => 'icon-' + name)
			.sort()
	);
	for (const label of Object.values(icons)) {
		const button = page.getByRole('button', { name: label, exact: true });
		await expect(button).toHaveAttribute('title', label);
		// A <use> has a size only if it found its symbol and drew it.
		const box = await button.locator('use').evaluate((use) => use.getBoundingClientRect());
		expect(box.width, label).toBeGreaterThan(0);
		expect(box.height, label).toBeGreaterThan(0);
	}
});
