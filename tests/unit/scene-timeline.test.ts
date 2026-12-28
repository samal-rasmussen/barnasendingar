import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain } from './runtime.ts';

test('seeking counts each landing once and shortens the rest at home', () => {
	const { BS } = loadRuntime(['components/scene/motion.js', 'components/scene/timeline.js']);
	const trip = BS.scene.timeline(2, { hold: 100, step: 800, rest: 400, home: 200 });
	const first = trip.arrive + 400;
	assert.equal(trip.start(0), first);
	const movement = first + 1500;
	const second = movement + 1300 + 2500;
	assert.equal(trip.start(1), second);
	const frame = (ms: number) => plain(trip.at(ms));
	assert.deepEqual(frame(first), { action: 'hold', done: 0, time: 0 });
	assert.deepEqual(frame(movement + 99), { action: 'hold', done: 0, time: 1599 });
	assert.deepEqual(frame(movement + 899), { action: 'step', done: 0, time: 799 });
	assert.deepEqual(frame(movement + 900), { action: 'rest', done: 1, time: 0 });
	// Keep the settled pose and the updated count until the next episode.
	assert.deepEqual(frame(movement + 1300), { action: 'rest', done: 1, time: 400 });
	assert.deepEqual(frame(second - 1), frame(movement + 1300));
	assert.deepEqual(frame(second + 1500 + 1099), { action: 'rest', done: 2, time: 199 });
	assert.deepEqual(frame(second + 1500 + 1100), { action: 'settle', done: 2, time: 0 });
	assert.deepEqual(frame(trip.duration), { action: 'settle', done: 2, time: trip.settle });
});
