import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain, storyScripts } from './runtime.ts';

const twoEpisodes = { unit: 'episodes', amount: 2, askAtStart: false };

function setup(settings = twoEpisodes, length: { durationSec?: number } = { durationSec: 10 }) {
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
		...length
	}));
	const show = { id: 'sakin', title: 'Sakin', episodes };
	BS.limit.setSettings(settings);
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

test('without a limit the show plays to its end, with no animal and no trip', () => {
	const { BS, show, episodes, session } = setup({ unit: 'none', amount: 0, askAtStart: false });
	assert.equal(session.arrival, false);
	assert.deepEqual(plain(session.ended()), {
		action: 'advance',
		episode: episodes[1],
		step: false
	});
	assert.deepEqual(plain(session.ended()), {
		action: 'advance',
		episode: episodes[2],
		step: false
	});
	assert.deepEqual(plain(session.ended()), { action: 'stay' });
	assert.equal(BS.limit.status(), 'off');
	assert.equal(BS.limit.getTrip(), null);
	assert.equal(BS.watched.isWatched(show, episodes[2]), true);
});

test("a parent's extra episode ends in bedtime without a second arrival", () => {
	const { BS, show, episodes, session } = setup({ unit: 'episodes', amount: 1, askAtStart: false });
	assert.deepEqual(plain(session.ended()), { action: 'bedtime', step: true });
	BS.limit.oneMore();
	const extra = BS.createViewingSession(show, episodes[1]);
	assert.equal(extra.arrival, false);
	assert.deepEqual(plain(extra.ended()), { action: 'bedtime', step: true });
	assert.equal(BS.limit.getTrip().episodes, 2);
});

test('an episode without a catalogue length is measured against the video itself', () => {
	const { BS, session } = setup(twoEpisodes, {});
	for (let second = 1; second <= 6; second++) session.progress(second, 10);
	session.leave();
	assert.equal(BS.limit.getTrip().episodes, 1);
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
