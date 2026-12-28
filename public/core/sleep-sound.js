// @ts-check
/**
 * @typedef {{
 *   breathe: () => void,
 *   unlock: () => void,
 *   fadeOut: (seconds: number) => void,
 *   stop: () => void
 * }} SleepSound
 *   breathe() plays one breath and a bit of the night, and is called at the
 *   start of each breath that shows. unlock() is called on a key press, in
 *   case the browser waits for one before it plays sound. After fadeOut()
 *   and stop() it stays silent.
 *
 * @typedef {(context: AudioContext, output: AudioNode, noise: AudioBuffer, at: number) => void} Night
 *   Plays the night during one breath, from the given time.
 */
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.sleepSound = {};

	/** @type {Object<string, Night>} */
	var nights = { waves: playWaves, ripples: playRipples, wind: playWind };

	/**
	 * The last interlude keeps its audio output through the bedtime zoom.
	 * Opening directly on the sleep page needs only the breathing and night.
	 * @param {string} night
	 * @param {SceneAudio=} session
	 * @returns {SleepSound}
	 */
	BS.sleepSound.start = function (night, session) {
		/** @type {SceneAudio} */
		var audio = session || BS.audio.open();
		return {
			breathe: function () {
				audio.run(function (context, animal, landscape, noise) {
					playBreath(context, animal, noise, context.currentTime + 0.05, night);
					nights[night](context, landscape, noise, context.currentTime + 0.05);
				});
			},
			unlock: audio.unlock,
			fadeOut: audio.fadeOut,
			stop: audio.stop
		};
	};

	var between = BS.audio.between;
	var createSwell = BS.audio.swell;
	var playNoise = BS.audio.noise;

	/**
	 * One slow breath, in through the nose and out with a small whistle. It
	 * follows the scene-breathe animation in scene.html: 4.6 seconds, with the
	 * chest at its highest after 40 percent.
	 *
	 * @param {AudioContext} context
	 * @param {AudioNode} output
	 * @param {AudioBuffer} noise
	 * @param {number} at @param {string} night
	 */
	function playBreath(context, output, noise, at, night) {
		// The full puffin exhales lower and longer than the little lamb.
		// Vary the air inside each breath without moving the chest's peak.
		var pitch = (night === 'wind' ? 1.1 : night === 'ripples' ? 0.88 : 1) * between(0.95, 1.05);
		var strength = between(0.8, 1);
		var whistle = context.createOscillator();
		playNoise(context, output, noise, {
			at: at,
			rise: between(0.83, 1.12),
			seconds: 1.75,
			peak: 0.034 * strength,
			filter: 'bandpass',
			from: 530 * pitch,
			to: 850 * pitch,
			q: 1
		});
		playNoise(context, output, noise, {
			at: at + 1.85,
			rise: between(0.46, 0.64),
			seconds: night === 'ripples' ? 2.54 : 2.21,
			peak: 0.057 * strength,
			filter: 'bandpass',
			from: 530 * pitch,
			to: 274 * pitch,
			q: 0.9
		});
		whistle.frequency.setValueAtTime(846 * pitch, at + 2.1);
		whistle.frequency.linearRampToValueAtTime(908 * pitch, at + 2.32);
		whistle.frequency.linearRampToValueAtTime(724 * pitch, at + 3.6);
		whistle.connect(
			createSwell(context, output, {
				at: at + 2.1,
				rise: 0.5,
				seconds: 1.5,
				peak: 0.004 * strength
			})
		);
		whistle.start(at + 2.1);
		whistle.stop(at + 3.6);
	}

	/**
	 * Slow swells of the sea, each running into the next.
	 *
	 * @type {Night}
	 */
	function playWaves(context, output, noise, at) {
		playNoise(context, output, noise, {
			at: at + between(0, 1.2),
			rise: 3.2,
			seconds: 8,
			peak: between(0.017, 0.033),
			filter: 'lowpass',
			from: 380,
			to: 620,
			q: 0.5
		});
	}

	/**
	 * Small ripples against the shore, never evenly spaced.
	 *
	 * @type {Night}
	 */
	function playRipples(context, output, noise, at) {
		var i;
		for (i = 0; i < 3; i += 1) {
			playNoise(context, output, noise, {
				at: at + 1.5 * i + between(0, 1.2),
				rise: 0.25,
				seconds: between(0.8, 1.4),
				peak: between(0.021, 0.042),
				filter: 'bandpass',
				from: between(600, 800),
				to: 380,
				q: 2
			});
		}
	}

	/**
	 * A light wind over the hills.
	 *
	 * @type {Night}
	 */
	function playWind(context, output, noise, at) {
		playNoise(context, output, noise, {
			at: at + between(0, 1),
			rise: 4,
			seconds: 9,
			peak: between(0.031, 0.057),
			filter: 'bandpass',
			from: between(260, 340),
			to: between(320, 480),
			q: 4
		});
	}
})(window);
