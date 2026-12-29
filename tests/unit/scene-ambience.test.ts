import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime } from './runtime.ts';

test('a late stream joins the meadow without delaying or restarting the grass and breeze', () => {
	const { BS } = loadRuntime(['components/scene/motion.js', 'components/scene/ambience.js']);
	const clock = { currentTime: 0 };
	const played: string[] = [];
	BS.audio = {
		load() {},
		noise() {},
		between: (low: number, high: number) => (low + high) / 2,
		sample(_context: unknown, _output: unknown, file: string) {
			if (file === 'stream.mp3' && clock.currentTime < 1) return false;
			played.push(file);
			return true;
		}
	};
	const session = { run: (draw: (context: typeof clock) => void) => draw(clock) };
	const ambient = BS.scene.ambience(session, 'wind', 30000);
	ambient(0);
	assert.deepEqual(played.toSorted(), ['breeze.mp3', 'pasture.mp3']);
	clock.currentTime = 1;
	ambient(1000);
	assert.deepEqual(played.toSorted(), ['breeze.mp3', 'pasture.mp3', 'stream.mp3']);
});
