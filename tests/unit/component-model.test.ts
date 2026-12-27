// Cross-file rules from docs/component-model.md. ESLint checks individual files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { loadRuntime } from './runtime.ts';

const root = new URL('../../public/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const folders = ['components', 'pages'].flatMap((layer) =>
	readdirSync(new URL(layer + '/', root), { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map(({ name }) => ({ name, path: `${layer}/${name}/${name}` }))
);

test('index loads every script once, in layer order, before startup', () => {
	const index = new JSDOM(read('index.html')).window.document;
	const scripts = Array.from(index.scripts);
	const startup = scripts.pop();
	assert.ok(
		startup && !startup.src && /window\.BS\.start\(\)/.test(startup.textContent),
		'Start the app after loading all scripts'
	);
	const layers = ['errors', 'boot', 'vendor', 'core', 'components', 'pages'];
	const expected = [
		...layers.slice(0, 4).flatMap((layer) =>
			readdirSync(new URL(layer + '/', root))
				.filter((file) => file.endsWith('.js'))
				.map((file) => '/' + layer + '/' + file)
		),
		...folders.map(({ path }) => '/' + path + '.js')
	];
	const actual = scripts.map((script) => {
		assert.ok(
			!script.hasAttribute('async') && !script.defer && !script.type,
			'Expected a plain script: ' + script.src
		);
		return script.src;
	});
	assert.deepEqual(actual.toSorted(), expected.toSorted());
	const order = actual.map((path) => layers.indexOf(path.split('/')[1]));
	assert.deepEqual(
		order,
		order.toSorted((a, b) => a - b),
		'Expected ' + layers.join(' → ')
	);
	assert.equal(
		actual.find((path) => path.startsWith('/core/')),
		'/core/app.js'
	);
});

test('each component and page registers its own HTML when the script runs', () => {
	for (const { path, name } of folders) {
		const loads: string[] = [];
		loadRuntime([path + '.js'], { BS: { load: (file: string) => loads.push(file) } });
		assert.deepEqual(loads, [name + '.html'], path + '.js');
	}
});

const files = folders.map(({ path }) => ({ path, html: JSDOM.fragment(read(path + '.html')) }));
test('template IDs are globally unique', () => {
	const owners = new Map<string, string>();
	for (const { path, html } of files) {
		for (const { id } of html.querySelectorAll('template')) {
			assert.ok(!owners.has(id), `Template "${id}" is in both ${owners.get(id)} and ${path}`);
			owners.set(id, path);
		}
	}
});

test('icon references resolve to symbols in the sprite', () => {
	const sprite = files.find((file) => file.path === 'components/icon/icon');
	assert.ok(sprite);
	const icons = new Set(
		Array.from(sprite.html.querySelectorAll('symbol'), (symbol) => '#' + symbol.id)
	);
	for (const { path, html } of files) {
		for (const template of html.querySelectorAll('template')) {
			for (const use of template.content.querySelectorAll('use')) {
				const href = use.getAttribute('xlink:href');
				// The scene also reuses its own drawings.
				if (href?.startsWith('#icon-')) assert.ok(icons.has(href), `${path}: unknown icon ${href}`);
			}
		}
	}
});
