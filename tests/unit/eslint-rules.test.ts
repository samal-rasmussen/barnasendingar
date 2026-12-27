import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';

// Use the project's config so these also check which files the rules cover.
const eslint = new ESLint();
async function lint(extension: 'js' | 'html', code: string) {
	const [result] = await eslint.lintText(code, { filePath: `public/pages/demo/demo.${extension}` });
	return result.messages;
}

test('an inline any cast needs a nearby explanation', async () => {
	const cast = 'var BS = /** @type {any} */ (window).BS;\nBS.start();';
	const errors = await lint('js', '// @ts-check\n' + cast);
	assert.deepEqual(
		errors.map((error) => error.ruleId),
		['project/explain-any']
	);
	assert.equal(errors[0].line, 2);
	assert.deepEqual(await lint('js', '// The namespace has no shared type.\n' + cast), []);
	assert.equal((await lint('js', '// An unrelated comment.\n\n' + cast)).length, 1);
});

test('only any in a JSDoc type needs an explanation', async () => {
	const fn = 'function read(input) { return input; }\nread(null);';
	for (const tag of ['@param {any} input', '@returns {any}', '@param {Array<any>} input']) {
		const errors = await lint('js', `/** ${tag} */\n${fn}`);
		assert.deepEqual(
			errors.map((error) => error.ruleId),
			['project/explain-any']
		);
		assert.deepEqual(await lint('js', `/** ${tag} untyped third-party data */\n${fn}`), []);
	}
	assert.deepEqual(await lint('js', `/** @param {'any' | 'all'} input */\n${fn}`), []);
	assert.deepEqual(await lint('js', `/** @param {string} input any text */\n${fn}`), []);
	assert.deepEqual(await lint('js', 'document.body.textContent = "/** @type {any} */";'), []);
});

test('a reason for one parameter does not excuse another undocumented any', async () => {
	const errors = await lint(
		'js',
		`/**
	 * @param {any} source untyped vendor object
	 * @param {any} options
	 */
	function read(source, options) { return source(options); }
	read(null, null);`
	);
	assert.deepEqual(
		errors.map((error) => error.line),
		[3]
	);
});

test('icon-only buttons in templates need both non-empty labels', async () => {
	const button = (attributes: string) => `<template id="demo-example">
		<button class="button button-icon"
			${attributes}><svg class="icon"><use xlink:href="#icon-back"></use></svg></button>
	</template>`;
	for (const missing of ['aria-label', 'title']) {
		const other = missing === 'title' ? 'aria-label' : 'title';
		for (const value of ['', `${missing}="  "`]) {
			const errors = await lint('html', button(`${other}="Forsíða" ${value}`));
			assert.deepEqual(
				errors.map((error) => error.ruleId),
				['project/icon-button-labels']
			);
			assert.ok(errors[0].message.includes(missing));
			assert.equal(errors[0].line, 2);
		}
	}
	assert.deepEqual(await lint('html', button('title="Forsíða" aria-label="Forsíða"')), []);
});

test('visible text distinguishes a labelled button from a lone SVG', async () => {
	const icon = '<span><svg><title>Back</title><use xlink:href="#icon-back"></use></svg></span>';
	const errors = await lint('html', `<button><!-- back --> ${icon}</button>`);
	assert.deepEqual(
		errors.map((error) => error.ruleId),
		['project/icon-button-labels', 'project/icon-button-labels']
	);
	assert.deepEqual(await lint('html', `<button>${icon}<span>Aftur</span></button>`), []);
	assert.deepEqual(await lint('html', '<button data-ref="title"></button>'), []);
});

async function rules(file: string, code: string) {
	const [result] = await eslint.lintText(code, { filePath: 'public/' + file });
	return result.messages.map((message) => message.ruleId);
}

const component = 'components/tile/tile.js';
const page = 'pages/demo/demo.js';

test('components get state and navigation from pages', async () => {
	for (const key of ['router', 'pages', 'watched', 'data', 'limit']) {
		const code = `var BS = window.BS; BS.${key}.run();`;
		assert.deepEqual(await rules(component, code), ['project/no-component-state-access']);
		assert.deepEqual(await rules(page, code), []);
	}
	assert.deepEqual(await rules(component, 'window.BS["data"].getShows();'), [
		'project/no-component-state-access'
	]);
	assert.deepEqual(await rules(component, 'window.BS.templates.clone("tile");'), []);
});

test('only the storage owners can use localStorage', async () => {
	const code = '(function (window) { window.localStorage.clear(); })(window);';
	for (const file of ['core/limit.js', 'core/watched.js', 'errors/errors.js']) {
		assert.deepEqual(await rules(file, code), []);
	}
	for (const file of [component, page, 'core/app.js']) {
		assert.deepEqual(await rules(file, code), ['no-restricted-properties']);
		assert.deepEqual(await rules(file, 'localStorage.clear();'), ['no-restricted-globals']);
	}
});

test('runtime code uses the logging API', async () => {
	const report = 'window.BS.errors.report("error");';
	for (const file of [page, 'core/limit.js', 'errors/errors.js']) {
		assert.deepEqual(await rules(file, 'console.log(1); window.console.error(2);'), [
			'no-restricted-globals',
			'no-restricted-properties'
		]);
	}
	assert.deepEqual(await rules(page, report), ['project/no-direct-report']);
	assert.deepEqual(await rules(page, 'window.BS.logError("error");'), []);
	assert.deepEqual(await rules('core/app.js', 'window.console.error(1);' + report), []);
	assert.deepEqual(await rules('errors/errors.js', report), []);
});

test('templates own markup and BS.dom owns title changes', async () => {
	for (const file of [page, component]) {
		for (const code of [
			'document.body.innerHTML += "x";',
			'document.body.outerHTML = "x";',
			'document.body.insertAdjacentHTML("afterbegin","x");'
		]) {
			assert.deepEqual(await rules(file, code), ['project/no-html-in-js']);
		}
		assert.deepEqual(await rules(file, 'document.title = "x";'), ['project/no-direct-title']);
		assert.deepEqual(
			await rules(file, 'window.BS.dom.setTitle(document.title); document.body.textContent = "x";'),
			[]
		);
	}
	assert.deepEqual(await rules('core/templates.js', 'document.body.innerHTML = "x";'), []);
});

test('runtime scripts cannot suppress type errors or patch prototypes', async () => {
	for (const directive of ['// @ts-ignore', '/* @ts-expect-error */', '// @ts-nocheck']) {
		assert.deepEqual(await rules(page, directive + '\nwindow.bad();'), ['no-warning-comments']);
	}
	assert.deepEqual(await rules(page, 'Array.prototype.extra = function () {};'), [
		'no-extend-native'
	]);
});

const template = 'components/tile/tile.html';
test('template IDs belong to their folder, refs to one template', async () => {
	for (const id of ['', ' id="tiles"', ' id="tile-"']) {
		assert.deepEqual(await rules(template, `<template${id}></template>`), [
			'project/template-id-prefix'
		]);
	}
	const ref = '<div data-ref="a"></div>';
	const first = `<template id="tile">${ref}</template>`;
	assert.deepEqual(await rules(template, first + `<template id="tile-item">${ref}</template>`), []);
	for (const attr of ['data-ref="a"', 'data-ref', 'data-ref=" "']) {
		assert.deepEqual(
			await rules(template, `<template id="tile">${ref}<span><b ${attr}></b></span></template>`),
			['project/unique-template-refs']
		);
	}
});

test('controls are native and handlers live in JS', async () => {
	for (const role of ['button', 'listbox', 'combobox']) {
		assert.deepEqual(await rules(template, `<div role="${role}"></div>`), [
			'project/native-controls'
		]);
	}
	assert.deepEqual(await rules(template, '<button ONCLICK="go()">OK</button>'), [
		'project/no-inline-handlers'
	]);
	assert.deepEqual(await rules(template, '<select></select><button>OK</button>'), []);
	for (const script of ['<script>go()</script>', '<script src="/a.js"></script>']) {
		assert.deepEqual(await rules(template, script), ['project/no-inline-scripts']);
		assert.deepEqual(await rules('index.html', script), []);
	}
});

test('only the icon sprite and the scene contain drawings', async () => {
	const drawing = '<svg><path d="M1 2"/></svg>';
	for (const file of ['components/scene/scene.html', 'components/icon/icon.html']) {
		assert.deepEqual(await rules(file, drawing), []);
	}
	for (const code of [
		drawing,
		'<svg><use href="#icon-back"/></svg>',
		'<svg><use xlink:href="#foo"/></svg>'
	]) {
		assert.deepEqual(await rules(template, code), ['project/sprite-icons']);
	}
	assert.deepEqual(await rules(template, '<svg><use xlink:href="#icon-back"/></svg>'), []);
});
