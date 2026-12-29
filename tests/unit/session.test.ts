import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain, storyScripts } from './runtime.ts';

function setup() {
	const data = new Map<string, string>();
	const localStorage = {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => data.set(key, value)
	};
	const { BS } = loadRuntime(
		[
			'core/state.js',
			'core/schema.js',
			'core/storage.js',
			'core/data.js',
			'core/trip-rules.js',
			'core/limit.js',
			...storyScripts,
			'core/watched.js',
			'core/session.js'
		],
		{ localStorage }
	);
	const episodes = ['one', 'two', 'three'].map((id) => ({
		id,
		title: 'Sakin',
		mediaId: id,
		durationSec: 10
	}));
	const show = { id: 'sakin', title: 'Sakin', episodes };
	BS.limit.setSettings({ unit: 'episodes', amount: 2, askAtStart: false });
	const session = BS.createViewingSession(show, episodes[0]);
	return { BS, show, session, episodes };
}

test('a viewing session follows the planned IDs until bedtime', () => {
	const { BS, show, episodes, session } = setup();
	assert.equal(session.arrival, true);
	assert.deepEqual(plain(session.ended()), { action: 'advance', episode: episodes[1], step: true });
	assert.equal(BS.watched.isWatched(show, episodes[0]), true);
	assert.equal(BS.watched.isWatched(show, episodes[1]), false);
	assert.deepEqual(plain(session.ended()), { action: 'bedtime', step: true });
	session.leave();
	assert.equal(BS.limit.status(), 'asleep');
	assert.equal(BS.limit.getTrip().episodes, 2);
	assert.equal(BS.watched.isWatched(show, episodes[1]), true);
	assert.equal(BS.watched.isWatched(show, episodes[2]), false);
});

test('a seek and the previous episode contribute nothing to the next episode on leaving', () => {
	const { BS, session } = setup();
	for (let second = 1; second <= 8; second++) session.progress(second, 10);
	session.ended();
	session.progress(8, 10);
	session.progress(9, 10);
	session.leave();
	assert.equal(BS.limit.getTrip().episodes, 1);
});

test('a failed bedtime save continues the show without an interlude', () => {
	const { BS, session, episodes } = setup();
	session.ended();
	const write = BS.storage.write;
	BS.storage.write = (key: string, value: { trip?: { asleep: boolean } }) =>
		value.trip?.asleep ? false : write(key, value);
	assert.deepEqual(plain(session.ended()), {
		action: 'advance',
		episode: episodes[2],
		step: false
	});
	assert.deepEqual(plain(session.ended()), { action: 'stay' });
});

test('only progress after a two-hour break counts towards leaving halfway', () => {
	const { BS, session } = setup();
	for (let second = 1; second <= 6; second++) session.progress(second, 10);
	const later = BS.limit.now() + BS.limit.restMs + 1;
	BS.limit.now = () => later;
	session.progress(7, 10);
	session.leave();
	assert.equal(BS.limit.getTrip().episodes, 0);
});

test('a failed end save cannot replay the current queue entry', () => {
	const { BS, session, episodes } = setup();
	BS.storage.write = () => false;
	assert.deepEqual(plain(session.ended()), {
		action: 'advance',
		episode: episodes[1],
		step: false
	});
});
