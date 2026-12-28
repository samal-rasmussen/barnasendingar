import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain } from './runtime.ts';

const denied = () => {
	throw new Error('denied');
};

/** Loads BS.storage over a fake localStorage holding the given strings. */
function setup(initial: Record<string, string> = {}, broken: object = {}) {
	const items = new Map(Object.entries(initial));
	const errors: string[] = [];
	const { storage } = loadRuntime(['core/storage.js'], {
		localStorage: {
			getItem: (key: string) => items.get(key) ?? null,
			setItem: (key: string, value: string) => void items.set(key, String(value)),
			...broken
		},
		BS: { errors: { report: (message: string) => void errors.push(message) } }
	}).BS;
	return { storage, items, errors };
}

test('reads back the object a key was given, and leaves other keys alone', () => {
	const { storage, items, errors } = setup({ other: '{"kept":true}' });

	assert.equal(storage.write('demo', { speed: '0.5', guides: true }), true);

	assert.deepEqual(plain(storage.read('demo')), { speed: '0.5', guides: true });
	assert.equal(items.get('demo'), '{"speed":"0.5","guides":true}');
	assert.deepEqual(plain(storage.read('other')), { kept: true });
	assert.deepEqual(errors, []);
});

test('a key that holds nothing, or no object, reads as an empty object', () => {
	const { storage, errors } = setup({ nothing: 'null', number: '3', text: '"ja"' });
	for (const key of ['missing', 'nothing', 'number', 'text']) {
		assert.deepEqual(plain(storage.read(key)), {}, key);
	}
	assert.deepEqual(errors, []);
});

test('unreadable storage reads as empty and is reported once per key', () => {
	const corrupt = setup({ demo: '{not json', limit: '' });
	for (let i = 0; i < 3; i += 1) {
		assert.deepEqual(plain(corrupt.storage.read('demo')), {});
		assert.deepEqual(plain(corrupt.storage.read('limit')), {});
	}
	assert.deepEqual(corrupt.errors, [
		'Could not read demo from storage.',
		'Could not read limit from storage.'
	]);

	const closed = setup({}, { getItem: denied });
	assert.deepEqual(plain(closed.storage.read('demo')), {});
	assert.deepEqual(closed.errors, ['Could not read demo from storage.']);
});

test('a failed write says so and is reported once per key', () => {
	const { storage, items, errors } = setup({}, { setItem: denied });
	assert.equal(storage.write('demo', { guides: true }), false);
	assert.equal(storage.write('demo', { guides: false }), false);
	assert.equal(items.has('demo'), false);
	assert.deepEqual(errors, ['Could not save demo to storage.']);
});
