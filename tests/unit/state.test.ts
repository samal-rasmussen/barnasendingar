import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRuntime } from './runtime.ts';

function signals(): Window['BS'] {
	return loadRuntime(['core/state.js']).BS;
}

test('nested calculations share one result per change and always see consistent inputs', () => {
	const BS = signals();
	const count = BS.state(2);
	let calls = 0;
	const double = BS.derive(() => {
		calls++;
		return count.val * 2;
	});
	const total = BS.derive(() => count.val + double.val);
	const seen: number[] = [];
	assert.equal(calls, 0);
	total.subscribe((value) => seen.push(value));
	double.subscribe((value) => seen.push(value));
	count.val = 2;
	count.val = 3;
	assert.deepEqual(seen, [6, 4, 9, 6]);
	assert.equal(total.val, 9);
	assert.equal(calls, 2);
});

test('a conditional calculation switches inputs even when the result stays the same', () => {
	const BS = signals();
	const useLeft = BS.state(true);
	const left = BS.state(1);
	const right = BS.state(1);
	let calls = 0;
	const choice = BS.derive(() => {
		calls++;
		return useLeft.val ? left.val : right.val;
	});
	const seen: number[] = [];
	const stop = choice.subscribe((value) => seen.push(value));
	useLeft.val = false;
	left.val = 2;
	right.val = 3;
	stop();
	stop();
	right.val = 4;
	assert.deepEqual(seen, [1, 3]);
	assert.equal(calls, 3);
	assert.equal(choice.val, 4);
});

test('stopping a binding during delivery prevents it from running later in the same update', () => {
	const BS = signals();
	const count = BS.state(0);
	const seen: number[] = [];
	let stop: () => void;
	count.subscribe((n) => {
		if (n) stop();
	});
	stop = count.subscribe((n) => seen.push(n));
	count.val = 1;
	count.val = 2;
	assert.deepEqual(seen, [0]);
});

test('a failed calculation leaves other bindings working and can recover on the next write', () => {
	const BS = signals();
	const count = BS.state(0);
	const seen: number[] = [];
	const other: number[] = [];
	BS.derive(() => {
		if (count.val < 0) throw new Error('negative');
		return count.val;
	}).subscribe((n) => seen.push(n));
	count.subscribe((n) => other.push(n));
	assert.throws(() => {
		count.val = -1;
	}, /negative/);
	count.val = 1;
	assert.deepEqual(other, [0, -1, 1]);
	assert.deepEqual(seen, [0, 1]);
});

test('nested batches expose fresh reads and notify each live subscriber once', () => {
	const BS = signals();
	const a = BS.state(1);
	const b = BS.state(2);
	const sum = BS.derive(() => a.val + b.val);
	const seen: number[] = [];
	sum.subscribe((n) => seen.push(n));
	const stop = a.subscribe((n) => seen.push(n));
	BS.batch(() => {
		a.val = 4;
		stop();
		assert.equal(sum.val, 6);
		BS.batch(() => {
			b.val = 5;
		});
		assert.deepEqual(seen, [3, 1]);
	});
	assert.deepEqual(seen, [3, 1, 9]);
	assert.throws(
		() =>
			BS.batch(() => {
				a.val = 6;
				throw new Error('failed update');
			}),
		/failed update/
	);
	b.val = 1;
	assert.deepEqual(seen, [3, 1, 9, 11, 7]);
});

test('a derived cycle fails clearly and can switch back to an acyclic branch', () => {
	const BS = signals();
	const loop = BS.state(true);
	const first: Readable<number> = BS.derive(() => (loop.val ? second.val : 1));
	const second: Readable<number> = BS.derive(() => first.val + 1);
	assert.throws(() => second.val, /Circular derived/);
	loop.val = false;
	assert.equal(second.val, 2);
});
