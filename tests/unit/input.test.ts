import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRuntime } from './runtime.ts';

function setup(points?: number, coarse?: boolean) {
	const handlers: Record<string, (event: object) => void> = {};
	const clock = { now: 1000 };
	const { BS } = loadRuntime(['core/input.js'], {
		document: {
			addEventListener(name: string, handler: (event: object) => void) {
				handlers[name] = handler;
			}
		},
		navigator: { maxTouchPoints: points },
		matchMedia:
			coarse === undefined
				? undefined
				: (query: string) => ({
						matches: coarse && query === '(pointer: coarse)'
					}),
		Date: { now: () => clock.now }
	});
	const input: Window['BS']['input'] = BS.input;
	function send(type: string, fields: object = {}) {
		handlers[type]({ type, ...fields });
	}
	return { input, send, clock };
}

test('a coarse TV pointer alone does not enable touch, and a touchscreen laptop can start with a mouse', () => {
	assert.equal(setup().input.current(), 'mouse');
	assert.equal(setup(0, true).input.current(), 'mouse');
	const laptop = setup(5, false).input;
	assert.equal(laptop.hasTouch(), true);
	assert.equal(laptop.current(), 'mouse');
	assert.equal(setup(5, true).input.current(), 'touch');
});

test('only changes notify subscribers, including when a listener stops during a notification', () => {
	const { input, send } = setup();
	const changes: InputMethod[] = [];
	const stop = input.onChange(() => stop());
	const stopRecording = input.onChange((method) => changes.push(method));
	send('keydown');
	send('keydown');
	send('click', { detail: 0 });
	send('touchstart');
	assert.equal(input.hasTouch(), true);
	send('mousedown', { screenX: 90, screenY: 50 });
	send('keydown');
	// DOM updates can send mousemove without the user moving anything.
	send('mousemove', { screenX: 90, screenY: 50 });
	assert.equal(input.current(), 'keyboard');
	send('mousemove', { screenX: 91, screenY: 50 });
	assert.deepEqual(changes, ['keyboard', 'touch', 'mouse', 'keyboard', 'mouse']);
	stopRecording();
	send('keydown');
	send('click', { detail: 1 });
	assert.equal(input.current(), 'mouse');
	assert.equal(changes.length, 5);
});

test('legacy mouse events following a tap are ignored only near that tap and for a short time', () => {
	const { input, send, clock } = setup();
	const point = { clientX: 45, clientY: 70 };
	function tap() {
		send('touchstart');
		send('touchend', { changedTouches: [point] });
	}
	tap();
	clock.now += 300;
	for (const type of ['mousemove', 'mousedown', 'click']) {
		send(type, { clientX: 46, clientY: 69, detail: 1 });
	}
	assert.equal(input.current(), 'touch');
	send('mousedown', { clientX: 160, clientY: 70 });
	assert.equal(input.current(), 'mouse');
	tap();
	clock.now += 1000;
	send('mousedown', point);
	assert.equal(input.current(), 'mouse');
});

test('a browser that identifies touch-generated mouse events permits an immediate mouse switch', () => {
	const { input, send } = setup();
	const point = { clientX: 45, clientY: 70 };
	send('touchstart');
	send('touchend', { changedTouches: [point] });
	send('mousedown', { clientX: 300, clientY: 400, sourceCapabilities: { firesTouchEvents: true } });
	assert.equal(input.current(), 'touch');
	send('mousedown', { ...point, sourceCapabilities: { firesTouchEvents: false } });
	assert.equal(input.current(), 'mouse');
});
