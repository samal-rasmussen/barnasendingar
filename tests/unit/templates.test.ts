import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { checkTemplates } from '../../scripts/check-templates.ts';

function source(markup: string) {
	return { path: 'components/example/example', html: JSDOM.fragment(markup) };
}

test('template checks use the first element and refs across all roots, regardless of ref order', async () => {
	const file = source(`
		<template id="example">
			<!-- heading -->
			<h1 data-ref="title"></h1>
			<svg data-ref="icon"><a data-ref="link"></a></svg>
		</template>
	`);
	const problems = await checkTemplates([file], {
		example: { element: 'h1', refs: { link: 'svg:a', icon: 'svg:svg', title: 'h1' } }
	});
	assert.deepEqual(problems, []);
});

test('template checks suggest only the entries to add, replace or remove', async () => {
	const file = source(`
		<template id="example"><button><img data-ref="image"></button></template>
		<template id="example-new"><span></span></template>
		<template id="example-same"><div></div></template>
	`);
	const problems = await checkTemplates([file], {
		example: { element: 'button', refs: { image: 'span' } },
		'example-old': { element: 'div', refs: {} },
		'example-same': { element: 'div', refs: {} }
	});
	const message = problems.join('\n');
	assert.match(message, /example\.html: Update "example"/);
	assert.match(message, /Remove "example-old"/);
	assert.match(message, /example: \{ element: 'button', refs: \{ image: 'img' \} \},/);
	assert.match(message, /'example-new': \{ element: 'span', refs: \{\} \},/);
	assert.doesNotMatch(message, /example-same/);
});

test('templates must be registered, have a root and have unambiguous IDs and refs', async () => {
	const file = source(`
		<div><template id="nested"><span></span></template></div>
		<template id="empty">text</template>
		<template id="example"><div data-ref="a"><span data-ref="a"></span></div></template>
		<template id="example"><div></div></template>
	`);
	const problems = await checkTemplates([file], {
		example: { element: 'div', refs: { a: 'div' } }
	});
	const message = problems.join('\n');
	assert.match(message, /top-level/);
	assert.match(message, /"empty" needs a first element/);
	assert.match(message, /duplicate data-ref "a"/);
	assert.match(message, /"example" is in both/);
});
