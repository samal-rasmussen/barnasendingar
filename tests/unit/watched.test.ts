import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime } from './runtime.ts';

function fakeStorage(initial: Record<string, string> = {}) {
	const items = new Map(Object.entries(initial));
	return {
		items,
		getItem: (key: string) => (items.has(key) ? items.get(key)! : null),
		setItem: (key: string, value: string) => void items.set(key, String(value))
	};
}

function setup(storage: object) {
	return loadRuntime(['core/state.js', 'core/schema.js', 'core/storage.js', 'core/watched.js'], {
		localStorage: storage
	}).BS.watched;
}

const alfa = { id: 'a', title: 'Same' };
const beta = { id: 'b', title: 'Same' };
const ep = (number: string) => ({ id: 'ep-' + number, title: 'Same' });

test('tracks watched episodes by ID even when their titles change', () => {
	const storage = fakeStorage();
	const watched = setup(storage);

	watched.setWatched(alfa, ep('1'));
	watched.setWatched(alfa, ep('2'));
	watched.setWatched(beta, ep('1'));

	assert.deepEqual(JSON.parse(storage.items.get('bs:viewing:watched')!), {
		a: ['ep-1', 'ep-2'],
		b: ['ep-1']
	});
	assert.equal(watched.isWatched(alfa, { ...ep('2'), title: 'changed' }), true);
	assert.equal(watched.isWatched(alfa, ep('3')), false);
});

test('clearing a show leaves other shows alone', () => {
	const storage = fakeStorage({ 'bs:viewing:watched': '{"a":["ep-1"],"b":["ep-1"]}' });
	const watched = setup(storage);

	watched.clearWatched(alfa);

	assert.equal(watched.isWatched(alfa, ep('1')), false);
	assert.equal(watched.isWatched(beta, ep('1')), true);
});

test('survives broken or unavailable storage', () => {
	const corrupt = setup(fakeStorage({ 'bs:viewing:watched': '{not json' }));
	assert.equal(corrupt.isWatched(alfa, ep('1')), false);

	const failing = setup({
		getItem() {
			throw new Error('denied');
		},
		setItem() {
			throw new Error('denied');
		}
	});
	assert.doesNotThrow(() => failing.setWatched(alfa, ep('1')));
	assert.equal(failing.isWatched(alfa, ep('1')), false);
});

test('a grid reads once, ignores failed changes and follows other tabs', () => {
	const storage = fakeStorage({ 'bs:viewing:watched': '{"a":["ep-1"],"b":3}' });
	let reads = 0;
	let refresh = (_event: { key: string | null }) => {};
	const { BS } = loadRuntime(
		['core/state.js', 'core/schema.js', 'core/storage.js', 'core/watched.js'],
		{
			localStorage: {
				...storage,
				getItem(key: string) {
					reads++;
					return storage.getItem(key);
				}
			},
			addEventListener(name: string, listener: typeof refresh) {
				if (name === 'storage') refresh = listener;
			}
		}
	);
	const changes: boolean[] = [];
	BS.derive(() => BS.watched.isWatched(alfa, ep('1'))).subscribe((value: boolean) =>
		changes.push(value)
	);
	for (let i = 0; i < 52; i++) BS.watched.isWatched(alfa, ep(String(i)));
	assert.equal(reads, 1);
	BS.storage.write = () => false;
	BS.watched.clearWatched(alfa);
	BS.watched.setWatched(alfa, ep('2'));
	assert.equal(BS.watched.isWatched(alfa, ep('2')), false);
	assert.deepEqual(changes, [true]);
	storage.items.set('bs:viewing:watched', '{"a":["ep-2"]}');
	refresh({ key: 'watched' });
	assert.equal(reads, 1);
	refresh({ key: 'bs:viewing:watched' });
	assert.equal(BS.watched.isWatched(alfa, ep('2')), true);
	storage.items.clear();
	refresh({ key: null });
	assert.equal(BS.watched.isWatched(alfa, ep('2')), false);
	assert.deepEqual(changes, [true, false]);
});
