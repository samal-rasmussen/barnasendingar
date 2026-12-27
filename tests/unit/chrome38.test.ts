// Runs the Chrome 38 scan (chrome38-scan.ts) over the runtime code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isScanned, scan } from './chrome38-scan.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const runtimeDirs = [
	'public/boot',
	'public/errors',
	'public/core',
	'public/components',
	'public/pages'
];

function filesIn(dir: string): string[] {
	return readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => relative(root, join(entry.parentPath, entry.name)));
}

const results = [...runtimeDirs.flatMap(filesIn), 'public/index.html'].flatMap((file) => {
	const extension = extname(file);
	if (!isScanned(extension)) return [];
	const source = readFileSync(join(root, file), 'utf8');
	return [{ file, problems: scan(source, extension) }];
});

test('runtime code only uses features the TV supports', () => {
	const problems = results.flatMap(({ file, problems }) =>
		problems.map((problem) => `${file}:${problem}`)
	);
	assert.deepEqual(problems, [], 'See docs/chrome38-features.md');
});

test('the scan covers every runtime script, stylesheet and HTML file', () => {
	// Discover expected files independently of the scan's folders and extension filter.
	const expected = globSync('public/**/*.{js,css,html}', {
		cwd: root,
		exclude: ['public/vendor/**']
	});
	assert.ok(expected.includes(join('public', 'core', 'app.js')));
	assert.deepEqual(results.map(({ file }) => file).sort(), expected.sort());
});
