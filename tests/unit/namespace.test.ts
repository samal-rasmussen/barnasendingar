import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

// Run real callers through both projects. A missing JSDoc file or an untyped
// Window.BS in just one project can otherwise silently disable these checks.
for (const [project, extension] of [
	['tsconfig.json', 'js'],
	['tests/tsconfig.json', 'ts']
]) {
	test(`${project} checks the shared BS API and component boundaries`, (t) => {
		// Keep the temporary project next to the installed packages so it
		// resolves the same Node declarations as the tests.
		const dir = mkdtempSync(join(root, 'node_modules', 'bs-types-'));
		t.after(() => rmSync(dir, { recursive: true, force: true }));
		const probe = 'caller.' + extension;
		const component =
			extension === 'js'
				? '/** @type {ComponentBS} */\nvar component = window.BS;'
				: 'const component: ComponentBS = window.BS;';
		writeFileSync(
			join(dir, probe),
			`
			${component}
			var tile = component.components.tile({title:'A', image:'a.png', onActivate:function() {}});
			tile.setWatched(true);
			var h = component.html;
			var image = h.img({alt: '', src: 'a.png'});
			image.src = 'b.png';
			h.button({onclick:function(event) { event.preventDefault(); }}, image, [h.span('A'), null]).disabled = true;
			var rows = component.state([{id: 1, title: 'A'}]);
			var count = component.derive(function () { return rows.val.length; });
			h.button({hidden: function () { return !count.val; }}, count);
			h.div(component.each(rows, function (row) { return row.id; }, function (row) {
				return h.button(function () { return row.val.title; });
			}));
			window.BS.data.getShow('A');
			tile.setWatched('yes');
			component.components.tile({title:'A', image:'a.png'});
			window.BS.data.getShow('A').episodes;
			component.data.getShows();
			component.components.tile = function () { return { element: document.createElement('button') }; };
			h.imgae();
			h.span().src = 'a.png';
			h.img({src: 42});
			h.button({innerHTML: 'oops'});
			h.icon('missing-icon');
			count.val = 5;
			rows.val = [{id: 'bad', title: 'A'}];
			h.img({src: count});
			h.button({hidden: function () { return 'yes'; }});
			component.each(rows, function (row) { return row.missing; }, function () { return h.li(); });
			component.each(rows, function (row) { return row.id; }, function (row) { return h.li(row.val.typo); });
		`
		);
		writeFileSync(
			join(dir, 'tsconfig.json'),
			JSON.stringify({ extends: join(root, project), files: [probe] })
		);

		const result = spawnSync(
			process.execPath,
			[
				join(root, 'node_modules/typescript/bin/tsc'),
				'-p',
				dir,
				'--pretty',
				'false',
				'--locale',
				'en'
			],
			{ encoding: 'utf8', cwd: dir }
		);
		assert.ifError(result.error);
		const diagnostics = result.stdout.split('\n').filter((line) => line.includes('error TS'));
		assert.equal(diagnostics.length, 16, result.stdout + result.stderr);
		assert.match(diagnostics[0], /boolean/);
		assert.match(diagnostics[1], /onActivate/);
		assert.match(diagnostics[2], /possibly 'undefined'/);
		assert.match(diagnostics[3], /'data'.*ComponentBS/);
		assert.match(diagnostics[4], /TileFactory/);
		assert.match(diagnostics[5], /imgae/);
		assert.match(diagnostics[6], /'src'.*HTMLSpanElement/);
		assert.match(diagnostics[7], /number/);
		assert.match(diagnostics[8], /innerHTML/);
		assert.match(diagnostics[9], /missing-icon/);
		assert.match(diagnostics[10], /read-only/);
		assert.match(diagnostics[11], /number/);
		assert.match(diagnostics[12], /Readable<number>/);
		assert.match(diagnostics[13], /hidden.*"yes"/);
		assert.match(diagnostics[14], /missing/);
		assert.match(diagnostics[15], /typo/);
	});
}
