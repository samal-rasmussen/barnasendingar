import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRuntime, plain } from './runtime.ts';

const v: Window['BS']['schema'] = loadRuntime(['core/schema.js']).BS.schema;

test('primitives and picklists do not coerce their inputs', () => {
	assert.equal(v.boolean()(false), false);
	assert.equal(v.boolean()(1), null);
	assert.equal(v.string()(''), '');
	assert.equal(v.string()(42), null);
	assert.equal(v.number()(0), 0);
	for (const value of [null, '3', NaN, Infinity, -Infinity]) assert.equal(v.number()(value), null);
	assert.equal(v.picklist([1, 2])('1'), null);
	assert.equal(v.picklist([1, 2])(1), 1);
});

test('objects read only declared own fields and transform only successful parses', () => {
	const parse = v.object({
		mode: v.picklist(['slow', 'fast']),
		level: v.fallback(v.number(), 1),
		label: v.optional(v.transform(v.string(), (s) => s.trim()))
	});
	const issues: string[] = [];
	assert.equal(parse(Object.create({ mode: 'fast' })), null);
	assert.deepEqual(plain(parse({ mode: 'slow', label: ' A ', extra: true }, issues)), {
		mode: 'slow',
		level: 1,
		label: 'A'
	});
	assert.deepEqual(issues, []);
	assert.deepEqual(plain(parse({ mode: 'slow', level: false, label: 42 }, issues)), {
		mode: 'slow',
		level: 1
	});
	assert.deepEqual(issues, [
		'$.level expected finite number, got boolean',
		'$.label expected string, got number'
	]);
});

test('collections reject bad entries unless asked to skip them and bound their diagnostics', () => {
	const items = [true, ...Array(12).fill('bad'), false];
	const issues: string[] = [];
	assert.equal(v.array(v.boolean())(items), null);
	assert.equal(v.record(v.boolean())({ first: true, second: 'bad' }), null);
	const parse = v.record(v.array(v.boolean(), 'skipInvalid'), 'skipInvalid');
	const result = parse({ ['__proto__']: items, other: false }, issues);
	assert.ok(result);
	assert.equal(Object.getPrototypeOf(result), null);
	assert.deepEqual(plain(result), { ['__proto__']: [true, false] });
	assert.equal(issues.length, 5);
	assert.equal(issues[0], '$[*][1] expected boolean, got string');
});
