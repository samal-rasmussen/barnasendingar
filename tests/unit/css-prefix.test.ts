// Checks that every selector in a component's or page's stylesheet starts from
// one of its owner's classes: a class prefixed with the folder's name
// (`.tile`, `.tile-title`). That keeps each folder's styles inside its own
// elements. After that first part, a selector may name other components'
// classes to style them in that place (`.show-toolbar .tile-title`). See
// "Styles" in docs/component-model.md. core/ holds the global styles and is
// not checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = fileURLToPath(new URL('../../public/', import.meta.url));

function selectors(source: string): string[] {
	const result: string[] = [];
	const css = source
		.replace(/\/\*[\s\S]*?\*\//g, '')
		// Keyframe steps such as 50% are not selectors.
		.replace(/@(-webkit-)?keyframes[^{]*\{([^{}]*\{[^{}]*\})*\s*\}/g, '');
	for (const prelude of css.matchAll(/([^{}]+)\{/g)) {
		if (!prelude[1].trim().startsWith('@')) {
			result.push(...prelude[1].split(',').map((selector) => selector.trim()));
		}
	}
	return result;
}

/** The selector up to its first combinator, for example `.a:focus` in `.a:focus > b`. */
function firstPart(selector: string): string {
	return selector.split(/\s*[\s>+~]\s*/)[0];
}

function isOwnClass(part: string, name: string): boolean {
	return [...part.matchAll(/\.([a-zA-Z_][\w-]*)/g)].some(
		(match) => match[1] === name || match[1].startsWith(`${name}-`)
	);
}

const folders = ['components', 'pages'].flatMap((kind) =>
	readdirSync(join(publicDir, kind)).map((name) => ({ folder: `${kind}/${name}`, name }))
);

test('component and page selectors start from one of their own classes', () => {
	const problems: string[] = [];

	for (const { folder, name } of folders) {
		const files = readdirSync(join(publicDir, folder)).filter((file) => file.endsWith('.css'));
		const outside = new Set(
			files
				.flatMap((file) => selectors(readFileSync(join(publicDir, folder, file), 'utf8')))
				.map(firstPart)
				.filter((part) => !isOwnClass(part, name))
		);
		for (const part of outside) {
			problems.push(`${folder}: "${part}" does not start from a ".${name}-" class`);
		}
	}

	assert.deepEqual(problems, []);
});

test('the check reads each selector and its first part', () => {
	const found = selectors(`
	/* .comment {} */
	.a .b-c, .d:focus > span { margin: 0.5rem; background: url(e.png); }
	@-webkit-keyframes j { from { opacity: 0; } 50% { opacity: 1; } }
	@media screen and (max-width: 785px) { .f+.g { width: 50%; } }
`);

	assert.deepEqual(found, ['.a .b-c', '.d:focus > span', '.f+.g']);
	assert.deepEqual(found.map(firstPart), ['.a', '.d:focus', '.f']);
	assert.ok(isOwnClass('.show-toolbar', 'show'));
	assert.ok(isOwnClass('.show', 'show'));
	assert.ok(!isOwnClass('.shows', 'show'));
	assert.ok(!isOwnClass('button', 'show'));
});
