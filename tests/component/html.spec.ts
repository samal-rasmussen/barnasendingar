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

test('bindings update text, properties and ARIA in place and stop when cleared', async ({
	page
}) => {
	await loadComponents(page, []);
	const result = await page.evaluate(() => {
		const { state, html: h, dom } = window.BS;
		const label = state<string | null>(null);
		const pressed = state(false);
		const button = h.button(
			{
				'aria-pressed': pressed,
				title: () => label.val || 'Empty',
				onclick: () => {
					pressed.val = true;
					label.val = '<em>Title</em>';
				}
			},
			label,
			h.span({ hidden: () => !pressed.val }, () => (pressed.val ? 1 : 0))
		);
		const root = document.getElementById('root')!;
		root.appendChild(button);
		const text = button.firstChild;
		const read = () => [
			button.title,
			button.textContent,
			button.getAttribute('aria-pressed'),
			button.lastElementChild?.hasAttribute('hidden')
		];
		const initial = read();
		button.click();
		const updated = read();
		dom.clear(root);
		label.val = 'Gone';
		pressed.val = false;
		return {
			initial,
			updated,
			cleared: read(),
			sameText: text === button.firstChild,
			count: button.children.length
		};
	});
	expect(result.initial).toEqual(['Empty', '0', 'false', true]);
	expect(result.updated).toEqual(['<em>Title</em>', '<em>Title</em>1', 'true', false]);
	expect(result.cleared).toEqual(result.updated);
	expect(result.sameText).toBe(true);
	expect(result.count).toBe(1);
});
