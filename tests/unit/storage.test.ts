import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain } from './runtime.ts';

const denied = () => {
	throw new Error('denied');
};

const demoDefaults = {
	speed: '1',
	animal: '1',
	landscape: '1',
	guides: false,
	sound: false,
	cues: false,
	muted: false
};
const limitDefaults = { unit: 'none', amount: 0, askAtStart: false };

/** Loads BS.storage over a fake localStorage holding the given strings. */
function setup(initial: Record<string, string> = {}, broken: object = {}) {
	const items = new Map(Object.entries(initial));
	const errors: string[] = [];
	const { storage }: Pick<Window['BS'], 'storage'> = loadRuntime(
		['core/schema.js', 'core/storage.js'],
		{
			localStorage: {
				getItem: (key: string) => items.get(key) ?? null,
				setItem: (key: string, value: string) => void items.set(key, String(value)),
				...broken
			},
			BS: { errors: { report: (message: string) => void errors.push(message) } }
		}
	).BS;
	return { storage, items, errors };
}

test('reads and writes only within the app namespace', () => {
	const { storage, items, errors } = setup({
		'viewing:watched': '{"old":["one"]}',
		'bs:viewing:limit': '{"unit":"episodes","amount":2}'
	});

	assert.deepEqual(plain(storage.read('viewing:watched')), {});
	assert.equal(storage.write('viewing:watched', { alfa: ['one'] }), true);
	assert.deepEqual(plain(storage.read('viewing:watched')), { alfa: ['one'] });
	assert.equal(items.get('viewing:watched'), '{"old":["one"]}');
	assert.equal(items.get('bs:viewing:watched'), '{"alfa":["one"]}');
	assert.deepEqual(plain(storage.read('viewing:limit')), {
		unit: 'episodes',
		amount: 2,
		askAtStart: false
	});
	assert.deepEqual(errors, []);
});

test('missing and non-record values read as defaults', () => {
	const { storage, items, errors } = setup();
	assert.deepEqual(plain(storage.read('scenes:demo')), demoDefaults);
	assert.deepEqual(errors, []);
	for (const value of ['null', '3', '"ja"', '[["one"]]']) {
		items.set('bs:scenes:demo', value);
		items.set('bs:viewing:watched', value);
		assert.deepEqual(plain(storage.read('viewing:watched')), {});
		assert.deepEqual(plain(storage.read('scenes:demo')), demoDefaults, value);
	}
	assert.deepEqual(errors, [
		'Invalid data in bs:viewing:watched.',
		'Invalid data in bs:scenes:demo.'
	]);
});

test('unreadable storage returns defaults and is reported once per key', () => {
	const corrupt = setup({ 'bs:scenes:demo': '{not json', 'bs:viewing:limit': '' });
	for (let i = 0; i < 3; i += 1) {
		assert.deepEqual(plain(corrupt.storage.read('scenes:demo')), demoDefaults);
		assert.deepEqual(plain(corrupt.storage.read('viewing:limit')), limitDefaults);
	}
	assert.deepEqual(corrupt.errors, [
		'Invalid JSON in bs:scenes:demo.',
		'Invalid JSON in bs:viewing:limit.'
	]);

	const closed = setup({}, { getItem: denied });
	assert.deepEqual(plain(closed.storage.read('scenes:demo')), demoDefaults);
	assert.deepEqual(closed.errors, ['Could not read scenes:demo from storage.']);
});

test('read keeps valid fields and repairs each damaged field before returning', () => {
	const { storage } = setup({
		'bs:viewing:watched': '{"alfa":["one",123],"beta":true}',
		'bs:viewing:limit': '{"unit":"minutes","amount":30,"code":"123","trip":{"lastPlayedAt":"bad"}}',
		'bs:scenes:demo': '{"speed":"9","animal":"0.25","landscape":1,"sound":true,"guides":1}',
		'bs:scenes:quality': '{"height":540,"version":2,"failed720":1,"failed1080":15,"smooth":10}'
	});
	assert.deepEqual(plain(storage.read('viewing:watched')), { alfa: ['one'] });
	assert.deepEqual(plain(storage.read('viewing:limit')), {
		unit: 'minutes',
		amount: 30,
		askAtStart: false
	});
	assert.deepEqual(plain(storage.read('scenes:demo')), {
		...demoDefaults,
		animal: '0.25',
		sound: true
	});
	assert.deepEqual(plain(storage.read('scenes:quality')), {
		height: 540,
		version: 2,
		failed720: 1,
		failed1080: 0,
		smooth: 0
	});
});

test('a failed write says so and is reported once per key', () => {
	const { storage, items, errors } = setup({}, { setItem: denied });
	assert.equal(storage.write('viewing:watched', { alfa: ['one'] }), false);
	assert.equal(storage.write('viewing:watched', {}), false);
	assert.equal(items.has('bs:viewing:watched'), false);
	assert.deepEqual(errors, ['Could not save viewing:watched to storage.']);
});

test('a damaged queue cannot shorten a trip and valid sleep data survives recovery', () => {
	const { storage, items } = setup();
	for (const queue of [['one', '', 'three'], ['one', 2], 'bad', [], ['one', 'two']]) {
		items.set(
			'bs:viewing:limit',
			JSON.stringify({
				unit: 'episodes',
				amount: 3,
				code: '0123',
				trip: {
					lastPlayedAt: 120,
					asleep: true,
					scene: 'lamb',
					scenery: { background: 4, flowers: 6 },
					queue
				}
			})
		);
		const saved = storage.read('viewing:limit');
		assert.equal(saved.code, '0123');
		assert.equal(saved.trip?.asleepAt, 120);
		assert.deepEqual(plain(saved.trip?.scenery), { background: 4, flowers: 1 });
		if (Array.isArray(queue) && (queue.length === 0 || queue[1] === 'two')) {
			assert.deepEqual(plain(saved.trip?.queue), queue);
		} else assert.equal(saved.trip?.queue, undefined);
	}
});
