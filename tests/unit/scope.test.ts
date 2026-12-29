import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime } from './runtime.ts';

test('a scope releases resources once in reverse order even if a cleanup fails', () => {
	const { BS } = loadRuntime(['core/scope.js']);
	const scope = BS.createScope();
	const calls: string[] = [];
	BS.logError = (_message: string, error: Error) => calls.push(error.message);
	scope.cleanup(() => calls.push('player'));
	scope.cleanup(() => {
		throw new Error('failed');
	});
	scope.cleanup(() => calls.push('scene'));
	scope.destroy();
	scope.destroy();
	assert.deepEqual(calls, ['scene', 'failed', 'player']);
});

test('a destroyed scope detaches capture and bubble listeners', () => {
	const { BS } = loadRuntime(['core/scope.js']);
	const target = new EventTarget();
	const scope = BS.createScope();
	let count = 0;
	scope.listen(target, 'keydown', () => count++, true);
	scope.listen(target, 'keydown', () => count++);
	target.dispatchEvent(new Event('keydown'));
	assert.equal(count, 2);
	scope.destroy();
	target.dispatchEvent(new Event('keydown'));
	assert.equal(count, 2);
});

test('a timeout can be rescheduled and disposal cancels it and the interval', () => {
	let id = 0;
	const active = new Map<number, number>();
	const schedule = (_fn: () => void, ms: number) => {
		active.set(++id, ms);
		return id;
	};
	const clear = (id: number) => active.delete(id);
	const { BS } = loadRuntime(['core/scope.js', 'core/dom.js'], {
		setTimeout: schedule,
		clearTimeout: clear,
		setInterval: schedule,
		clearInterval: clear
	});
	const node = {};
	const scope = BS.dom.scope(node);
	const later = scope.timer(() => {});
	later(10);
	later(20);
	BS.dom.scope(node).interval(() => {}, 30);
	assert.deepEqual([...active.values()], [20, 30]);
	BS.dom.dispose(node);
	assert.equal(active.size, 0);
});

test('queued callbacks and late scheduling cannot revive a destroyed scope', () => {
	const queued: Array<() => void> = [];
	const { BS } = loadRuntime(['core/scope.js'], {
		setTimeout: (fn: () => void) => queued.push(fn),
		clearTimeout() {},
		setInterval: (fn: () => void) => queued.push(fn),
		clearInterval() {}
	});
	const scope = BS.createScope();
	const calls: string[] = [];
	const later = scope.timer(() => calls.push('timer'));
	later(1);
	scope.interval(() => calls.push('interval'), 10);
	scope.destroy();
	scope.cleanup(() => calls.push('late cleanup'));
	later(2);
	scope.interval(() => calls.push('late interval'), 10);
	assert.equal(queued.length, 2);
	queued.forEach((f) => f());
	assert.deepEqual(calls, ['late cleanup']);
});
