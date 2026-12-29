import { test, expect } from '@playwright/test';
import { loadComponents } from './mount.ts';

test('DOM construction preserves child nodes and treats catalogue text literally', async ({
	page
}) => {
	await loadComponents(page, []);
	const result = await page.evaluate(() => {
		const h = window.BS.html;
		const label = h.span('<img src="not-markup">');
		const button = h.button(label, [null, ' ', [0, ' & end']]);
		return {
			first: button.firstChild === label,
			text: button.textContent,
			type: button.type,
			images: button.querySelectorAll('img').length
		};
	});
	expect(result).toEqual({
		first: true,
		text: '<img src="not-markup"> 0 & end',
		type: 'button',
		images: 0
	});
});

test('native controls receive properties, ARIA attributes and a working event handler', async ({
	page
}) => {
	await loadComponents(page, []);
	await page.evaluate(() => {
		const h = window.BS.html;
		const button = h.button(
			{
				className: 'button',
				'aria-pressed': false,
				onclick: function () {
					button.disabled = true;
				}
			},
			'Royn'
		);
		document.getElementById('root')!.appendChild(button);
		button.focus();
	});
	const button = page.getByRole('button', { name: 'Royn', pressed: false });
	await expect(button).toHaveClass('button');
	await page.keyboard.press('Enter');
	await expect(button).toBeDisabled();
});
