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
			var view = component.templates.clone('tile');
			view.element.disabled = true;
			view.refs.image.src = 'a.png';
			window.BS.data.getShow('A');
			tile.setWatched('yes');
			component.components.tile({title:'A', image:'a.png'});
			window.BS.data.getShow('A').episodes;
			component.data.getShows();
			component.components.tile = function () { return { element: document.createElement('button') }; };
			component.templates.clone('unknown-template');
			view.refs.imgae;
			view.refs.title.src = 'a.png';
			window.BS.templates.clone('grid-item').refs.items;
			window.BS.templates.clone('home-page').element.disabled = true;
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
		assert.equal(diagnostics.length, 10, result.stdout + result.stderr);
		assert.match(diagnostics[0], /boolean/);
		assert.match(diagnostics[1], /onActivate/);
		assert.match(diagnostics[2], /possibly 'undefined'/);
		assert.match(diagnostics[3], /'data'.*ComponentBS/);
		assert.match(diagnostics[4], /TileFactory/);
		assert.match(diagnostics[5], /unknown-template/);
		assert.match(diagnostics[6], /imgae/);
		assert.match(diagnostics[7], /'src'.*HTMLSpanElement/);
		assert.match(diagnostics[8], /'items'/);
		assert.match(diagnostics[9], /'disabled'.*HTMLHeadingElement/);
	});
}
