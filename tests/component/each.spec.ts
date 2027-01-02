import { expect } from '@playwright/test';
import { loadComponents, sharedPage } from './mount.ts';

const test = sharedPage({ load: (page) => loadComponents(page, []) });

test('reordering updates existing buttons and their actions without blurring the focused one', async ({
	page
}) => {
	const result = await page.evaluate(() => {
		const { state, each, html: h } = window.BS;
		const rows = state([
			{ id: 'a', title: 'A' },
			{ id: 'b', title: 'B' },
			{ id: 'c', title: 'C' }
		]);
		const made: string[] = [];
		const clicked: string[] = [];
		const list = h.div(
			each(
				rows,
				(item) => item.id,
				(item) => {
					made.push(item.val.id);
					return h.button({ onclick: () => clicked.push(item.val.title) }, () => item.val.title);
				}
			)
		);
		document.getElementById('root')!.appendChild(list);
		const [a, , c] = list.querySelectorAll('button');
		let blurred = false;
		a.onblur = () => {
			blurred = true;
		};
		a.focus();
		rows.val = [
			{ id: 'c', title: 'C' },
			{ id: 'a', title: 'Updated' },
			{ id: 'd', title: 'D' }
		];
		a.click();
		return {
			made,
			clicked,
			blurred,
			keptFocus: document.activeElement === a,
			reused: list.children[0] === c && list.children[1] === a,
			titles: Array.from(list.children, (el) => el.textContent)
		};
	});
	expect(result).toEqual({
		made: ['a', 'b', 'c', 'd'],
		clicked: ['Updated'],
		blurred: false,
		keptFocus: true,
		reused: true,
		titles: ['C', 'Updated', 'D']
	});
});

test('removed rows release their bindings and resources once, including on page cleanup', async ({
	page
}) => {
	const result = await page.evaluate(() => {
		const { state, each, html: h, dom } = window.BS;
		const items = state(['a', 'b', 'c']);
		const marker = state('1');
		const destroyed: string[] = [];
		const list = h.div(
			each(
				items,
				(value) => value,
				(value) => ({
					element: h.div(h.button(value, marker)),
					destroy: () => destroyed.push(value.val)
				})
			)
		);
		const root = document.getElementById('root')!;
		root.appendChild(list);
		const [, b, c] = list.querySelectorAll('button');
		b.focus();
		items.val = ['c', 'b'];
		const moved = document.activeElement === b;
		items.val = ['c'];
		const fallback = document.activeElement === c;
		marker.val = '2';
		dom.clear(root);
		dom.dispose(list);
		marker.val = '3';
		items.val = ['d'];
		return { moved, fallback, destroyed, removed: b.textContent, left: list.textContent };
	});
	expect(result).toEqual({
		moved: true,
		fallback: true,
		destroyed: ['a', 'b', 'c'],
		removed: 'b1',
		left: 'c2'
	});
});

test('an empty list can grow between siblings and rejects duplicate keys before changing rows', async ({
	page
}) => {
	const result = await page.evaluate(() => {
		const { state, each, html: h } = window.BS;
		const values = state<(number | string)[]>([]);
		const list = h.div(
			'(',
			each(
				values,
				(value) => value,
				(value) => h.span(value)
			),
			')'
		);
		values.val = [1, '1', '__proto__'];
		let error = '';
		try {
			values.val = ['x', 'x'];
		} catch (e) {
			error = String(e);
		}
		const retained = list.textContent;
		values.val = [];
		const emptied = list.textContent;
		values.val = ['a', 'b'];
		return { retained, error, emptied, repopulated: list.textContent };
	});
	expect(result).toEqual({
		retained: '(11__proto__)',
		error: 'Error: Duplicate list key: x',
		emptied: '()',
		repopulated: '(ab)'
	});
});

test('a failed row factory releases new rows and leaves the mounted list usable', async ({
	page
}) => {
	const result = await page.evaluate(() => {
		const { state, each, html: h } = window.BS;
		const items = state(['a']);
		const destroyed: string[] = [];
		const list = h.div(
			each(
				items,
				(value) => value.charAt(0),
				(item) => {
					if (item.val === 'bad') throw new Error('bad row');
					return { element: h.span(item), destroy: () => destroyed.push(item.val) };
				}
			)
		);
		let error = '';
		try {
			items.val = ['altered', 'c', 'bad'];
		} catch (e) {
			error = String(e);
		}
		const retained = list.textContent;
		items.val = ['d'];
		return { error, retained, destroyed, recovered: list.textContent };
	});
	expect(result).toEqual({
		error: 'Error: bad row',
		retained: 'a',
		destroyed: ['c', 'a'],
		recovered: 'd'
	});
});
