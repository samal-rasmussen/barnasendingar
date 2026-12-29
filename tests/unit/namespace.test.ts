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
			tile.focus();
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
			var show = window.BS.data.getShows()[0];
			var episode = show.episodes[0];
			window.BS.router.go('episode', {show:show.id,id:episode.id});
			window.BS.router.href('demo', {scene:'fish', total:'2'});
			window.BS.router.go('demo');
			var v = window.BS.schema;
			var parse = v.object({ mode: v.picklist(['slow','fast']), count: v.fallback(v.number(), 0) });
			var parsed = parse({});
			if (parsed) parsed.count.toFixed();
			var store = window.BS.storage;
			store.write('viewing:watched', {alfa: ['one']});
			store.onChange('viewing:limit', function () {});
			var demo = store.read('scenes:demo');
			demo.speed.toUpperCase();
			store.write('scenes:demo',demo);
			store.read('viewing:limit').amount.toFixed();
			store.read('viewing:watched').alfa[0].toUpperCase();
			store.read('scenes:quality').height.toFixed();
			var address = window.BS.router.current();
			if (address && address.name==='episode') window.BS.data.getEpisode(show,address.params.id);
			window.BS.data.getShow(show.id);
			component.components.tile({title:'A', image:'a.png', watched: component.state('yes'), onActivate:function(){}});
			component.components.tile({title:'A', image:'a.png'});
			window.BS.data.getShow(show.id).episodes;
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
			window.BS.router.go('episod');
			window.BS.router.go('episode',{show:show.id});
			window.BS.router.href('show',{show:show.title});
			window.BS.router.back('show',{show:episode.id});
			window.BS.router.go('demo',{speed:'2'});
			window.BS.data.playlistUrl(episode.id);
			if (address && address.name==='show') window.BS.data.getEpisode(show,address.params.id);
			window.BS.router.href('home',{show:show.id});
			store.read('viewing:watced');
			store.onChange('bs:viewing:limit', function () {});
			store.write('scenes:typo', {alfa: ['one']});
			store.write('viewing:limit', {alfa: ['one']});
			store.write('viewing:watched', {alfa: [42]});
			store.write(Math.random() ? 'viewing:watched' : 'viewing:limit', {alfa: ['one']});
			demo.speed.toFixed();
			demo.speed = '1.25';
			demo.animal = '9';
			if (parsed) parsed.mode = 'other';
			v.fallback(v.picklist(['yes','no']), 'maybe');
			v.transform(v.number(), function (value) { return value.toUpperCase(); });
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
		assert.equal(diagnostics.length, 36, result.stdout + result.stderr);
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
		assert.match(diagnostics[16], /episod/);
		assert.match(diagnostics[17], /episode/);
		assert.match(diagnostics[18], /string/);
		assert.match(diagnostics[19], /EpisodeId/);
		assert.match(diagnostics[20], /speed/);
		assert.match(diagnostics[21], /MediaId/);
		assert.match(diagnostics[22], /'id'/);
		assert.match(diagnostics[23], /home/);
		assert.match(diagnostics[24], /watced/);
		assert.match(diagnostics[25], /bs:viewing:limit/);
		assert.match(diagnostics[26], /scenes:typo/);
		assert.match(diagnostics[27], /viewing:limit/);
		assert.match(diagnostics[28], /number/);
		assert.match(diagnostics[29], /viewing:watched/);
		assert.match(diagnostics[30], /toFixed/);
		assert.match(diagnostics[31], /1\.25/);
		assert.match(diagnostics[32], /"9"/);
		assert.match(diagnostics[33], /other/);
		assert.match(diagnostics[34], /maybe/);
		assert.match(diagnostics[35], /toUpperCase/);
	});
}
