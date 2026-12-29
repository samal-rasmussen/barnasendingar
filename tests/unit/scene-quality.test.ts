import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime } from './runtime.ts';

function device(initial: object = {}) {
	let data = JSON.stringify(initial);
	const { BS, document } = loadRuntime(
		['core/schema.js', 'core/storage.js', 'core/scene-quality.js'],
		{
			localStorage: {
				getItem: () => data,
				setItem: (name: string, value: string) => {
					assert.equal(name, 'bs:scenes:quality');
					data = value;
				}
			}
		}
	);
	const reports: SceneQualityReport[] = [];
	BS.reportSceneQuality = (report: SceneQualityReport) => reports.push(report);
	return {
		storage: BS.storage,
		reports,
		document,
		run(remember = true) {
			const quality: SceneQuality = BS.sceneQuality(remember);
			quality.begin();
			let h = quality.height;
			return {
				height: quality.height,
				frames(n: number, ms: number, skipEvery = 0) {
					for (let i = 1; i <= n; i++) {
						h = quality.sample(ms * (skipEvery && i % skipEvery === 0 ? 2 : 1));
					}
					return h;
				},
				finish: () =>
					quality.finish({
						scene: 'lamb',
						step: 1,
						total: 3,
						start_height: quality.height,
						end_height: h
					})
			};
		}
	};
}
test('ignores a bad start, a single stall and hidden-tab gaps', () => {
	for (const period of [1000 / 120, 1000 / 60, 20]) {
		const screen = device({ height: 1080 });
		const run = screen.run();
		run.frames(6, 87);
		assert.equal(run.frames(240, period), 1080);
		run.frames(1, 161);
		screen.document.hidden = true;
		run.frames(12, 80);
		screen.document.hidden = false;
		run.frames(1, 3600);
		assert.equal(run.frames(260, period), 1080);
		run.finish();
		assert.equal(screen.run().height, 1080);
	}
});

test('occasional missed refreshes at 44 fps still earn a higher resolution', () => {
	const screen = device({ version: 1, height: 540, failed720: 1, smooth: 6 });
	for (let i = 0; i < 2; i++) {
		const run = screen.run();
		assert.equal(run.height, 540);
		run.frames(73, 20);
		// A 50 Hz display with every eighth interval lasting two refreshes.
		assert.equal(run.frames(240, 20, 8), 540);
		run.finish();
	}
	const report = screen.reports[1];
	assert.equal(report.motion_fps, 44);
	assert.equal(report.p95_ms, 40);
	assert.equal(report.p99_ms, 40);
	assert.equal(report.rating, 'smooth');
	assert.equal(screen.run().height, 720);
});

test('a fast opening does not penalise steady 30 fps motion', () => {
	const screen = device({ height: 1080 });
	const run = screen.run();
	run.frames(180, 1000 / 120);
	assert.equal(run.frames(180, 1000 / 30), 1080);
	run.finish();
	assert.equal(screen.reports[0].rating, 'steady');
});

test('two slow windows drop a level even without outliers', () => {
	const screen = device({ height: 1080 });
	const run = screen.run();
	run.frames(73, 20);
	assert.equal(run.frames(19, 40), 1080);
	assert.equal(run.frames(19, 40), 720);
	run.frames(300, 20);
	run.finish();
	smooth(screen, 720, 3);
});

test('repeated long frames drop a level despite a high average', () => {
	const screen = device({ height: 1080 });
	const run = screen.run();
	run.frames(73, 20);
	for (let i = 0; i < 10; i++) {
		run.frames(7, 16);
		run.frames(1, 60);
	}
	run.finish();
	const report = screen.reports[0];
	assert.ok(report.motion_fps! > 40);
	assert.equal(report.p95_ms, 60);
	assert.equal(report.end_height, 720);
});

test('either a slow 95th or a slow 99th percentile can hold back an upgrade', () => {
	for (const [every, delay, p95, p99] of [
		[15, 48, 48, 48],
		[50, 100, 20, 100]
	]) {
		const screen = device();
		smooth(screen, 720, 1);
		const run = screen.run();
		run.frames(73, 20);
		for (let i = 1; i <= 300; i++) run.frames(1, i % every === 0 ? delay : 20);
		run.finish();
		const report = screen.reports[1];
		assert.ok(report.motion_fps! > 40);
		assert.equal(report.p95_ms, p95);
		assert.equal(report.p99_ms, p99);
		assert.equal(report.rating, 'uneven');
		assert.equal(report.next_height, 720);
	}
});

test('repeated severe stalls can reach 540p, including when the opening is already slow', () => {
	const screen = device({ height: 1080 });
	const run = screen.run();
	assert.equal(run.frames(60, 45), 720);
	assert.equal(run.frames(100, 45), 540);
	run.finish();
	const [report] = screen.reports;
	assert.equal(report.start_height, 1080);
	assert.equal(report.end_height, 540);
	assert.equal(report.next_height, 540);
	assert.equal(report.failed1080, 1);
	assert.equal(report.failed720, 1);
	assert.equal(report.measured_fps, 22);
	assert.ok(
		report.drop_to_720_ms && report.drop_to_540_ms && report.drop_to_720_ms < report.drop_to_540_ms
	);
	assert.equal(screen.run().height, 540);
});
test('a steady 30 fps from the outset holds the current size', () => {
	const screen = device();
	for (let i = 0; i < 3; i++) {
		const run = screen.run();
		assert.equal(run.frames(240, 1000 / 30), 720);
		run.finish();
	}
	assert.equal(screen.run().height, 720);
});

test('only completed smooth interludes earn a higher resolution, starting on the next play', () => {
	const screen = device({ height: '1080', streak: 32 });
	const interrupted = screen.run();
	interrupted.frames(400, 20);
	const first = screen.run();
	assert.equal(first.height, 720);
	first.frames(400, 20);
	first.finish();
	const demo = screen.run(false);
	demo.frames(400, 20);
	demo.finish();
	assert.equal(screen.run().height, 720);
	const second = screen.run();
	assert.equal(second.frames(460, 20), 720);
	second.finish();
	// Neither the interrupted run nor the demo contributes a report.
	assert.deepEqual(
		screen.reports.map((r) => [r.start_height, r.end_height, r.next_height, r.rating]),
		[
			[720, 720, 720, 'smooth'],
			[720, 720, 1080, 'smooth']
		]
	);
	assert.equal(screen.run().height, 1080);
});

function smooth(screen: ReturnType<typeof device>, height: number, count: number) {
	for (let i = 0; i < count; i++) {
		const run = screen.run();
		assert.equal(run.height, height, 'interlude ' + (i + 1));
		run.frames(300, 20);
		run.finish();
	}
}

function drop(screen: ReturnType<typeof device>, from: number, to: number) {
	const run = screen.run();
	assert.equal(run.height, from);
	assert.equal(run.frames(60, 45), to);
	run.finish();
}

test('retries after 10, 30 and 100 smooth interludes and stops after the fourth drop', () => {
	const screen = device();
	smooth(screen, 720, 2);
	for (const wait of [10, 30, 100]) {
		drop(screen, 1080, 720);
		smooth(screen, 720, wait);
	}
	drop(screen, 1080, 720);
	smooth(screen, 720, 250);
});

test('a blocked 1080p upgrade still lets the TV recover from 540p to 720p', () => {
	const screen = device({ height: 1080 });
	for (const wait of [10, 30, 100]) {
		drop(screen, 1080, 720);
		smooth(screen, 720, wait);
	}
	const run = screen.run();
	assert.equal(run.height, 1080);
	assert.equal(run.frames(100, 45), 540);
	run.finish();
	smooth(screen, 540, 10);
	smooth(screen, 720, 110);
	drop(screen, 720, 540);
	smooth(screen, 540, 30);
	assert.equal(screen.run().height, 720);
});

test('a demo drop does not lengthen a real retry wait', () => {
	const screen = device();
	const demo = screen.run(false);
	assert.equal(demo.frames(60, 45), 540);
	demo.finish();
	drop(screen, 720, 540);
	smooth(screen, 540, 10);
	assert.equal(screen.run().height, 720);
});

test('a renderer revision gives a blocked height a fresh try from the working size', () => {
	const screen = device({ version: 0, height: 540, failed720: 4, failed1080: 4, smooth: 1 });
	smooth(screen, 540, 2);
	smooth(screen, 720, 2);
	assert.equal(screen.run().height, 1080);
});

test('an existing cooldown carries over as the first drop and keeps its progress', () => {
	const screen = device({ height: 720, streak: -3 });
	smooth(screen, 720, 5);
	drop(screen, 1080, 720);
	smooth(screen, 720, 30);
	assert.equal(screen.run().height, 1080);
});

test('an uneven interlude keeps earned cooldown but breaks the final smooth pair', () => {
	const screen = device();
	drop(screen, 720, 540);
	smooth(screen, 540, 9);
	const uneven = screen.run();
	uneven.frames(180, 1000 / 30);
	uneven.finish();
	smooth(screen, 540, 2);
	assert.equal(screen.run().height, 720);
});

test('a resolution drop survives a failed write for the next scene in this tab', () => {
	const screen = device({ height: 1080 });
	screen.storage.write = () => false;
	const run = screen.run();
	assert.equal(run.frames(300, 80), 540);
	assert.equal(screen.run().height, 540);
});
