import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime } from './runtime.ts';

/** A stand-in for the browser's AudioContext, with a clock the test sets. */
class FakeAudioContext {
	static made: FakeAudioContext[] = [];
	state: string | undefined = 'running';
	currentTime = 0;
	sampleRate = 100;
	destination = {};
	/** Start times of everything played. */
	starts: number[] = [];
	/** What is connected to the speakers. */
	audible = new Set<object>();
	resumed = 0;
	close?: () => Promise<void> = () => Promise.reject(new Error('refused'));

	constructor() {
		FakeAudioContext.made.push(this);
	}

	resume() {
		this.resumed += 1;
		return Promise.reject(new Error('refused'));
	}

	#node() {
		const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} });
		const node = {
			gain: param(),
			frequency: param(),
			Q: param(),
			connect: (to: object) => void (to === this.destination && this.audible.add(node)),
			disconnect: () => void this.audible.delete(node),
			start: (at: number) => void this.starts.push(at),
			stop() {}
		};
		return node;
	}

	createGain = () => this.#node();
	createOscillator = () => this.#node();
	createBiquadFilter = () => this.#node();
	createBufferSource = () => this.#node();
	createBuffer = (_channels: number, length: number) => ({
		getChannelData: () => new Float32Array(length)
	});
}

/** Loads BS.sleepSound with the given AudioContext, and collects what it logs. */
function setup(AudioContext: unknown = FakeAudioContext) {
	FakeAudioContext.made = [];
	const errors: string[] = [];
	const timers: (() => void)[] = [];
	const { sleepSound } = loadRuntime(['core/audio.js', 'core/sleep-sound.js'], {
		AudioContext,
		setTimeout: (callback: () => void) => timers.push(callback),
		clearTimeout: (id?: number) => void (id && (timers[id - 1] = () => {})),
		BS: { errors: { report: (message: string) => void errors.push(message), note() {} } }
	}).BS;
	return { sleepSound, errors, timers };
}

test('stop() cuts everything off at once and closes the context', () => {
	const { sleepSound } = setup();
	assert.equal(FakeAudioContext.made.length, 0, 'nothing before start()');
	const sound = sleepSound.start('waves');
	const [context] = FakeAudioContext.made;
	let closed = 0;
	context.close = () => {
		closed += 1;
		return Promise.resolve();
	};
	sound.breathe();
	assert.ok(context.starts.length > 0);
	assert.equal(context.audible.size, 1);

	sound.fadeOut(20);
	assert.equal(context.audible.size, 1);
	sound.stop();
	sound.stop();
	assert.equal(context.audible.size, 0);
	assert.equal(closed, 1);
	const played = context.starts.length;
	sound.breathe();
	assert.equal(context.starts.length, played);
});

test('after the fade it is closed, and nothing starts it again', () => {
	const { sleepSound, timers } = setup();
	const sound = sleepSound.start('wind');
	const [context] = FakeAudioContext.made;
	sound.fadeOut(20);
	timers.forEach((run) => run());
	assert.equal(context.audible.size, 0);
	sound.unlock();
	sound.breathe();
	assert.equal(context.resumed, 0);
	assert.equal(context.starts.length, 0);
	assert.equal(FakeAudioContext.made.length, 1);
});

test('a context that waits for a key press stays silent until one, and only before the fade', () => {
	const { sleepSound, errors } = setup();
	const sound = sleepSound.start('ripples');
	const [context] = FakeAudioContext.made;
	context.state = 'suspended';
	sound.breathe();
	sound.breathe();
	assert.equal(context.starts.length, 0, 'nothing piles up');
	sound.unlock();
	assert.equal(context.resumed, 1);
	context.state = 'running';
	sound.breathe();
	assert.ok(context.starts.length > 0);

	const refused = sleepSound.start('ripples');
	FakeAudioContext.made[1].state = 'suspended';
	refused.fadeOut(20);
	refused.unlock();
	assert.equal(FakeAudioContext.made[1].resumed, 0);
	assert.deepEqual(errors, []);
});

test('where a context cannot be closed, the next sleep uses the same one', () => {
	const { sleepSound } = setup(
		class extends FakeAudioContext {
			state = undefined;
			close = undefined;
		}
	);
	for (let i = 0; i < 8; i += 1) {
		const sound = sleepSound.start('waves');
		sound.breathe();
		sound.stop();
	}
	assert.equal(FakeAudioContext.made.length, 1);
	assert.equal(FakeAudioContext.made[0].audible.size, 0);
});

test('without Web Audio, or when it throws, it is silent and logs no error', () => {
	const refuse = () => {
		throw new Error('refused');
	};
	const broken = [
		null,
		refuse,
		class extends FakeAudioContext {
			createGain = refuse;
		},
		class extends FakeAudioContext {
			createOscillator = refuse;
		}
	];
	for (const AudioContext of broken) {
		const { sleepSound, errors } = setup(AudioContext);
		const sound = sleepSound.start('waves');
		sound.breathe();
		sound.unlock();
		sound.fadeOut(1);
		sound.stop();
		assert.deepEqual(errors, []);
	}
});
