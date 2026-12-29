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
