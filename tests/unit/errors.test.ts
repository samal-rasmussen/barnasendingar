import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime } from './runtime.ts';

// The fields the tests inspect in the captured JSON.
type ReportBody = {
	token: string;
	uuid?: string;
	event: string;
	properties: {
		distinct_id: string;
		$process_person_profile: boolean;
		results?: BenchmarkResult[];
		deployment?: string;
		end_height?: number;
		next_height?: number;
		$raw_user_agent: string;
		$exception_list: { value: string; mechanism: { handled: boolean } }[];
		breadcrumbs: string[];
		player?: string;
		suppressed_before?: number;
	};
};

/**
 * Loads core/app.js and errors.js on the given host, with a fake
 * XMLHttpRequest that records what would be sent to PostHog.
 */
function setup(hostname: string, status = 200) {
	const clock = { now: 1_000_000 };
	const sent: { url: string; body: ReportBody }[] = [];
	const storage = new Map<string, string>();
	class FakeXhr {
		status = status;
		onloadend?: () => void;
		url = '';
		open(_method: string, url: string) {
			this.url = url;
		}
		setRequestHeader() {}
		send(body: string) {
			sent.push({ url: this.url, body: JSON.parse(body) });
			this.onloadend?.();
		}
	}
	const window = loadRuntime(['errors/errors.js', 'core/schema.js', 'core/storage.js'], {
		location: { hostname, search: '', href: `https://${hostname}/#/` },
		navigator: { userAgent: 'TestTV/1.0' },
		screen: { width: 1920, height: 1080 },
		localStorage: {
			getItem: (key: string) => storage.get(key) ?? null,
			setItem: (key: string, value: string) => void storage.set(key, value)
		},
		XMLHttpRequest: FakeXhr,
		Date: class extends Date {
			static now() {
				return clock.now;
			}
		}
	});
	return { window, BS: window.BS, sent, clock, storage };
}

test('sends errors to PostHog on the Vercel deployments', () => {
	const { BS, sent, storage } = setup('barnasendingar.vercel.app');
	const error = new Error('nope');
	error.stack =
		'Error: nope\n    at load (https://x/core/http.js:10:5)\n    at https://x/core/app.js:3:1';

	BS.logError('Could not load.', error);

	assert.equal(sent.length, 1);
	assert.equal(sent[0].url, 'https://eu.i.posthog.com/i/v0/e/');
	const { token, event, properties } = sent[0].body;
	assert.match(token, /^phc_/);
	assert.equal(event, '$exception');
	assert.match(properties.distinct_id, /^tv-/);
	assert.equal(storage.get('bs:errors:reporterId'), properties.distinct_id);
	assert.equal(properties.$raw_user_agent, 'TestTV/1.0');
	assert.deepEqual(properties.$exception_list, [
		{
			type: 'Error',
			value: 'Could not load. Error: nope',
			mechanism: { handled: true, synthetic: false },
			stacktrace: {
				type: 'raw',
				frames: [
					{
						platform: 'custom',
						lang: 'javascript',
						function: '?',
						filename: 'https://x/core/app.js',
						lineno: 3,
						colno: 1,
						in_app: true
					},
					{
						platform: 'custom',
						lang: 'javascript',
						function: 'load',
						filename: 'https://x/core/http.js',
						lineno: 10,
						colno: 5,
						in_app: true
					}
				]
			}
		}
	]);
});

test('only Vercel sends scene quality and leaves out viewing history and error context', () => {
	for (const hostname of ['localhost', 'barnasendingar.vercel.app']) {
		const { BS, sent } = setup(hostname);
		BS.setErrorContext('player', 'native HLS');
		BS.logEvent('Opened an episode');
		BS.reportSceneQuality({
			scene: 'lamb',
			step: 0,
			total: 3,
			start_height: 720,
			end_height: 720,
			next_height: 1080,
			drop_to_720_ms: null,
			drop_to_540_ms: null,
			measured_fps: 60,
			motion_fps: 60,
			p95_ms: 17,
			p99_ms: 18,
			rating: 'smooth',
			smooth: 0,
			failed720: 0,
			failed1080: 0,
			renderer_version: 1
		});
		if (hostname === 'localhost') {
			assert.equal(sent.length, 0);
			continue;
		}
		assert.equal(sent.length, 1);
		const { event, properties } = sent[0].body;
		assert.equal(event, 'scene_quality');
		assert.equal(properties.$raw_user_agent, 'TestTV/1.0');
		assert.match(properties.distinct_id, /^tv-/);
		assert.equal(properties.$process_person_profile, false);
		assert.equal(properties.end_height, 720);
		assert.equal(properties.next_height, 1080);
		for (const key of ['player', 'breadcrumbs', '$exception_list', '$current_url']) {
			assert.equal(key in properties, false);
		}
	}
});

test('one benchmark event carries the suite and confirms delivery only on Vercel', () => {
	const report: SceneBenchmarkReport = {
		suite_id: 'e0af4826-c1ce-425e-9bdc-f0af9f51afd4',
		renderer_version: 2,
		animal_volume: 0.5,
		landscape_volume: 1,
		results: [540, 720, 1080].map((height) => ({
			scene: 'hare',
			part: 'step2',
			total: 3,
			actions: [],
			height,
			measured_fps: 48,
			motion_fps: 50,
			p95_ms: 30,
			p99_ms: 40,
			setup_ms: 110,
			first_frame_ms: 72,
			longest_ms: 72,
			longest_at_ms: 0,
			motion_longest_ms: 55,
			motion_longest_at_ms: 3067
		}))
	};
	for (const [host, code, expected] of [
		['localhost', 200, 'local'],
		['preview.vercel.app', 200, 'sent'],
		['barnasendingar.vercel.app', 0, 'failed'],
		['barnasendingar.vercel.app', 503, 'failed']
	] as const) {
		const { BS, sent } = setup(host, code);
		BS.setErrorContext('player', 'private');
		const statuses: BenchmarkStatus[] = [];
		BS.reportSceneBenchmark(report, (status: BenchmarkStatus) => statuses.push(status));
		assert.deepEqual(statuses, [expected]);
		if (expected === 'local') {
			assert.equal(sent.length, 0);
			continue;
		}
		assert.equal(sent.length, 1);
		const { event, uuid, properties } = sent[0].body;
		assert.equal(event, 'scene_benchmark_suite');
		assert.equal(uuid, report.suite_id);
		assert.equal(properties.deployment, host);
		assert.deepEqual(properties.results, report.results);
		assert.equal(properties.$raw_user_agent, 'TestTV/1.0');
		assert.equal(properties.$process_person_profile, false);
		for (const key of ['player', 'breadcrumbs', '$current_url'])
			assert.equal(key in properties, false);
	}
});

test('reports uncaught errors as unhandled, with the same id', () => {
	const { window, BS, sent } = setup('barnasendingar-git-x.vercel.app');

	BS.logError('First.', null);
	window.onerror('Uncaught TypeError: x is undefined', 'https://x/a.js', 4, 2, undefined);

	assert.equal(sent.length, 2);
	assert.equal(
		sent[1].body.properties.$exception_list[0].value,
		'Uncaught at https://x/a.js:4:2: Uncaught TypeError: x is undefined'
	);
	assert.equal(sent[1].body.properties.$exception_list[0].mechanism.handled, false);
	assert.equal(sent[1].body.properties.distinct_id, sent[0].body.properties.distinct_id);

	window.onunhandledrejection({ reason: new Error('nope') });
	assert.equal(
		sent[2].body.properties.$exception_list[0].value,
		'Unhandled promise rejection: Error: nope'
	);
	assert.equal(sent[2].body.properties.$exception_list[0].mechanism.handled, false);
});

test('keeps uncaught errors without details as breadcrumbs only', () => {
	const { window, BS, sent } = setup('barnasendingar.vercel.app');

	window.onerror('Script error.', '', 0, 0, undefined);
	window.onerror('ResizeObserver loop limit exceeded', 'https://x/', 0, 0, undefined);
	BS.logError('Real.', null);

	assert.equal(sent.length, 1);
	assert.deepEqual(
		sent[0].body.properties.breadcrumbs.map((crumb) => crumb.slice(9)),
		['Ignored: Script error.', 'Ignored: ResizeObserver loop limit exceeded']
	);
});

test('sends breadcrumbs, earlier errors and context with each report', () => {
	const { BS, sent } = setup('barnasendingar.vercel.app');

	BS.logEvent('Page: home');
	BS.logError('First.', null);
	BS.setErrorContext('player', 'hls.js 0.14.17');
	BS.logError('Second.', null);

	const [first, second] = sent.map((report) => report.body.properties);
	assert.deepEqual(
		first.breadcrumbs.map((crumb) => crumb.slice(9)),
		['Page: home']
	);
	assert.deepEqual(
		second.breadcrumbs.map((crumb) => crumb.slice(9)),
		['Page: home', 'Error: First.']
	);
	assert.equal(first.player, undefined);
	assert.equal(second.player, 'hls.js 0.14.17');
});

test('sends at most 5 a minute, and counts what it held back', () => {
	const { BS, sent, clock } = setup('barnasendingar.vercel.app');

	for (let i = 0; i < 12; i += 1) {
		BS.logError('Same.', null);
	}
	assert.equal(sent.length, 5);

	clock.now += 60_000;
	BS.logError('Later.', null);
	assert.equal(sent.length, 6);
	assert.equal(sent[5].body.properties.suppressed_before, 7);
});

test('sends at most 40 in 10 minutes, 200 in 4 hours and 400 in 24 hours', () => {
	for (const [minutes, expected] of [
		[10, 40],
		[4 * 60, 200],
		[24 * 60, 400]
	]) {
		const { BS, sent, clock } = setup('barnasendingar.vercel.app');
		for (let minute = 0; minute < minutes; minute += 1) {
			for (let i = 0; i < 12; i += 1) {
				BS.logError(`Error ${i}.`, null);
			}
			clock.now += 60_000;
		}
		assert.equal(sent.length, expected, `${minutes} minutes`);
	}
});

test('sends nothing anywhere else', () => {
	for (const hostname of ['localhost', '192.168.1.20', 'example.com']) {
		const { BS, sent } = setup(hostname);
		BS.logError('Could not load.', new Error('nope'));
		assert.deepEqual(sent, [], hostname);
	}
});

test('storage reports the failing path and rule once without sending saved values or JSON fragments', () => {
	const { BS, storage, sent } = setup('barnasendingar.vercel.app');
	storage.set('bs:errors:reporterId', 'test-tv');
	storage.set(
		'bs:viewing:limit',
		JSON.stringify({
			code: '93742',
			trip: { lastPlayedAt: 123, queue: ['private-id', 77398] }
		})
	);
	for (let i = 0; i < 3; i++) BS.storage.read('viewing:limit');
	storage.set('bs:viewing:watched', '{"private-show":[true]}');
	BS.storage.read('viewing:watched');
	storage.set('bs:viewing:limit', 'invalid "code":"5891"');
	BS.storage.read('viewing:limit');

	const messages = sent.map(({ body }) => body.properties.$exception_list[0].value);
	assert.equal(messages.length, 3);
	assert.match(
		messages[0],
		/bs:viewing:limit.*\$\.code expected four digits.*\$\.trip\.queue\[1\] expected string, got number/
	);
	assert.match(messages[1], /bs:viewing:watched.*\$\[\*\]\[0\] expected string, got boolean/);
	assert.match(messages[2], /Invalid JSON in bs:viewing:limit.*SyntaxError.*Using defaults/);
	assert.doesNotMatch(JSON.stringify(sent), /93742|77398|private-id|private-show|5891/);
});

test('storage explains conflicting fields without discarding unrelated settings', () => {
	const { BS, storage, sent } = setup('barnasendingar.vercel.app');
	storage.set('bs:viewing:limit', '{"unit":"minutes","amount":0,"askAtStart":true}');
	storage.set('bs:scenes:quality', '{"version":2,"height":540,"failed720":1,"smooth":10}');
	const limit = BS.storage.read('viewing:limit');
	assert.equal(limit.unit, 'none');
	assert.equal(limit.askAtStart, true);
	const quality = BS.storage.read('scenes:quality');
	assert.equal(quality.smooth, 0);
	assert.equal(quality.failed720, 1);
	const messages = sent.map(({ body }) => body.properties.$exception_list[0].value);
	assert.match(messages[0], /\$\.amount expected positive amount for a viewing limit/);
	assert.match(messages[1], /\$\.smooth expected counter from 0 to 9 at this quality level/);
});
