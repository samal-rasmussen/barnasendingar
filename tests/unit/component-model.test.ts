// Cross-file rules from docs/component-model.md. ESLint checks individual files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const root = new URL('../../public/', import.meta.url);
const index = new JSDOM(readFileSync(new URL('index.html', root), 'utf8')).window.document;
const files = readdirSync(root, { recursive: true, encoding: 'utf8' });

test('index loads every script once, in layer order, before startup', () => {
	const scripts = Array.from(index.scripts);
	const startup = scripts.pop();
	assert.ok(
		startup && !startup.src && /window\.BS\.start\(\)/.test(startup.textContent),
		'Start the app after loading all scripts'
	);
	const layers = ['errors', 'boot', 'vendor', 'core', 'components', 'pages'];
	const expected = files.filter((file) => file.endsWith('.js')).map((file) => '/' + file);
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

test('index links every stylesheet once with base styles first', () => {
	const styles = Array.from(index.querySelectorAll('link[rel=stylesheet]'), (node) =>
		node.getAttribute('href')
	);
	assert.equal(styles[0], '/core/base.css');
	assert.deepEqual(
		styles.toSorted(),
		files
			.filter((file) => file.endsWith('.css'))
			.map((file) => '/' + file)
			.toSorted()
	);
});
