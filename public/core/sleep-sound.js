// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	/**
	 * The sounds of a sleeping scene, made with Web Audio: slow breathing with
	 * a small whistle, and under it one quiet night sound.
	 *
	 * Sound while a video loads leaves that video stuck at the start on
	 * Samsung's TVs. So nothing here exists until start(), and stop() cuts
	 * everything off at once.
	 */
	BS.sleepSound = {};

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

	/** @type {Object<string, Night>} */
	var nights = { waves: playWaves, ripples: playRipples, wind: playWind };

	// Turns everything up or down. At 1.5, a breath is at its loudest about 13 dB
	// under normal programme sound, and the night about 7 dB under the breath.
	var loudness = 1.5;

	// Before Chrome 42 a context can't be closed, and a page can only have six.
	// There the one context is kept here for the next sleep.
	/** @type {?AudioContext} */
	var keptContext = null;

	/**
	 * Gets ready to play. Where the browser can't or won't play sound, the
	 * result does nothing. That is not an error.
	 *
	 * @param {string} night the night sound: 'waves', 'ripples' or 'wind'
	 * @returns {SleepSound}
	 */
	BS.sleepSound.start = function (night) {
		/** @type {?AudioContext} */
		var context = null;
		/** @type {GainNode} */
		var output;
		/** @type {AudioBuffer} */
		var noise;
		/** @type {number|undefined} */
		var fadeTimer;

		/**
		 * Runs something with the context, unless the sound is over. If it
		 * fails, the sound is over.
		 *
		 * @param {(context: AudioContext) => void} action
		 */
		function attempt(action) {
			if (!context) {
				return;
			}
			try {
				action(context);
			} catch (error) {
				BS.logEvent('No sleep sound: ' + String(error));
				stop();
			}
		}

		function stop() {
			var stopped = context;
			context = null;
			window.clearTimeout(fadeTimer);
			if (!stopped) {
				return;
			}
			try {
				if (output) {
					output.disconnect();
				}
				if (typeof stopped.close === 'function') {
					ignoreRejection(stopped.close());
				} else {
					keptContext = stopped;
				}
			} catch (error) {
				BS.logEvent('Could not close the sleep sound: ' + String(error));
			}
		}

		try {
			context = keptContext || new window.AudioContext();
			keptContext = null;
		} catch (error) {
			BS.logEvent('No sleep sound: ' + String(error));
		}
		attempt(function (context) {
			output = context.createGain();
			output.gain.setValueAtTime(loudness, context.currentTime);
			output.connect(context.destination);
			noise = createNoise(context);
		});

		return {
			breathe: function () {
				attempt(function (context) {
					// The time stands still in a context that doesn't run, so breaths
					// would pile up in it and then all play at once.
					if (isRunning(context)) {
						playBreath(context, output, noise, context.currentTime + 0.05);
						nights[night](context, output, noise, context.currentTime + 0.05);
					}
				});
			},

			unlock: function () {
				attempt(function (context) {
					if (!isRunning(context) && typeof context.resume === 'function') {
						ignoreRejection(context.resume());
					}
				});
			},

			fadeOut: function (seconds) {
				attempt(function (context) {
					if (!isRunning(context)) {
						stop();
						return;
					}
					output.gain.setValueAtTime(loudness, context.currentTime);
					output.gain.linearRampToValueAtTime(0, context.currentTime + seconds);
					fadeTimer = window.setTimeout(stop, seconds * 1000);
				});
			},

			stop: stop
		};
	};

	/**
	 * @param {AudioContext} context
	 * @returns {boolean} true also before Chrome 41, where contexts have no
	 *   state and always run
	 */
	function isRunning(context) {
		return context.state === undefined || context.state === 'running';
	}

	/**
	 * Being refused sound is no error, and must not be reported as one.
	 *
	 * @param {unknown} result a promise, or nothing in some older browsers
	 */
	function ignoreRejection(result) {
		var thenable = /** @type {?{then?: unknown}} */ (result);
		if (thenable && typeof thenable.then === 'function') {
			thenable.then(null, function () {});
		}
	}

	/**
	 * Four seconds of white noise, which the sounds of air and water are
	 * filtered from.
	 *
	 * @param {AudioContext} context
	 * @returns {AudioBuffer}
	 */
	function createNoise(context) {
		var buffer = context.createBuffer(1, 4 * context.sampleRate, context.sampleRate);
		var samples = buffer.getChannelData(0);
		var i;
		for (i = 0; i < samples.length; i += 1) {
			samples[i] = 2 * Math.random() - 1;
		}
		return buffer;
	}

	/**
	 * @param {number} from
	 * @param {number} to
	 * @returns {number}
	 */
	function between(from, to) {
		return from + (to - from) * Math.random();
	}

	/**
	 * Swells from nothing to the peak and back.
	 *
	 * @param {AudioContext} context
	 * @param {AudioNode} output
	 * @param {{ at: number, rise: number, seconds: number, peak: number }} shape
	 *   rise is how long it takes to reach the peak
	 * @returns {GainNode} what the sound goes into
	 */
	function createSwell(context, output, shape) {
		var swell = context.createGain();
		var peakAt = shape.at + shape.rise;
		var fall = shape.seconds - shape.rise;
		swell.gain.setValueAtTime(0, shape.at);
		swell.gain.linearRampToValueAtTime(shape.peak, peakAt);
		// Falls fast at first and then dies away.
		swell.gain.linearRampToValueAtTime(shape.peak * 0.35, peakAt + fall * 0.5);
		swell.gain.linearRampToValueAtTime(0, shape.at + shape.seconds);
		swell.connect(output);
		return swell;
	}

	/**
	 * Plays filtered noise: air or water.
	 *
	 * @param {AudioContext} context
	 * @param {AudioNode} output
	 * @param {AudioBuffer} noise
	 * @param {{
	 *   at: number, rise: number, seconds: number, peak: number,
	 *   filter: BiquadFilterType, from: number, to: number, q: number
	 * }} sound
	 *   from and to are the filter's frequency at the start and the end
	 */
	function playNoise(context, output, noise, sound) {
		var source = context.createBufferSource();
		var filter = context.createBiquadFilter();
		source.buffer = noise;
		source.loop = true;
		filter.type = sound.filter;
		filter.Q.value = sound.q;
		filter.frequency.setValueAtTime(sound.from, sound.at);
		filter.frequency.linearRampToValueAtTime(sound.to, sound.at + sound.seconds);
		source.connect(filter);
		filter.connect(createSwell(context, output, sound));
		// From anywhere in the noise, so that no two sound the same.
		source.start(sound.at, between(0, 3));
		source.stop(sound.at + sound.seconds);
	}

	/**
	 * One slow breath, in through the nose and out with a small whistle. It
	 * follows the scene-breathe animation in scene.html: 4.6 seconds, with the
	 * chest at its highest after 40 percent.
	 *
	 * @param {AudioContext} context
	 * @param {AudioNode} output
	 * @param {AudioBuffer} noise
	 * @param {number} at
	 */
	function playBreath(context, output, noise, at) {
		var whistle = context.createOscillator();
		playNoise(context, output, noise, {
			at: at,
			rise: 1.1,
			seconds: 1.75,
			peak: 0.045,
			filter: 'bandpass',
			from: 650,
			to: 950,
			q: 1
		});
		playNoise(context, output, noise, {
			at: at + 1.85,
			rise: 0.6,
			seconds: 2.5,
			peak: 0.09,
			filter: 'bandpass',
			from: 560,
			to: 300,
			q: 0.9
		});
		whistle.frequency.setValueAtTime(940, at + 2.1);
		whistle.frequency.linearRampToValueAtTime(760, at + 3.6);
		whistle.connect(
			createSwell(context, output, { at: at + 2.1, rise: 0.5, seconds: 1.5, peak: 0.005 })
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
			peak: between(0.025, 0.045),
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
				peak: between(0.035, 0.065),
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
			peak: between(0.045, 0.08),
			filter: 'bandpass',
			from: between(260, 340),
			to: between(320, 480),
			q: 4
		});
	}
})(window);
