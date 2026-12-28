// @ts-check
/**
 * One output per interlude. Disconnecting it silences even effects that
 * have already been scheduled, before the player loads another source.
 * @typedef {{
 *   run: (draw: (context: AudioContext, animal: GainNode, landscape: GainNode, noise: AudioBuffer) => void) => void,
 *   mix: (animal: number, landscape: number) => void,
 *   unlock: () => void,
 *   fadeOut: (seconds: number) => void,
 *   stop: () => void
 * }} SceneAudio
 */
/**
 * @typedef {{at: number, rise: number, seconds: number, peak: number}} Swell
 * @typedef {Swell & {filter: BiquadFilterType, from: number, to: number, q: number}} NoiseShape
 */
(function (window) {
	'use strict';

	var BS = window.BS;

	// Shared level for the gestures, landscape and sleep. Check the peaks
	// together and leave room for several overlapping cues on a landing.
	var loudness = 1.5;

	// Before Chrome 42 a context can't be closed, and a page can only have six.
	// There the one context is kept here for the next interlude or sleep.
	/** @type {?AudioContext} */
	var keptContext = null;

	/**
	 * Gets ready to play. Where the browser can't or won't play sound, the
	 * result does nothing. That is not an error.
	 *
	 * @param {number=} voiceLevel @param {number=} outsideLevel
	 * @returns {SceneAudio}
	 */
	function open(voiceLevel, outsideLevel) {
		/** @type {?AudioContext} */
		var context = null;
		/** @type {GainNode} */
		var output;
		/** @type {GainNode} */
		var animal;
		/** @type {GainNode} */
		var landscape;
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
				BS.logEvent('No scene sound: ' + String(error));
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
				BS.logEvent('Could not close the scene sound: ' + String(error));
			}
		}

		try {
			context = keptContext || new window.AudioContext();
			keptContext = null;
		} catch (error) {
			BS.logEvent('No scene sound: ' + String(error));
		}
		attempt(function (context) {
			output = context.createGain();
			output.gain.setValueAtTime(loudness, context.currentTime);
			output.connect(context.destination);
			animal = context.createGain();
			landscape = context.createGain();
			animal.gain.value = voiceLevel === undefined ? 1 : voiceLevel;
			landscape.gain.value = outsideLevel === undefined ? 1 : outsideLevel;
			animal.connect(output);
			landscape.connect(output);
			noise = createNoise(context);
		});

		return {
			run: function (draw) {
				// Suspended clocks stand still. Never queue a backlog of missed cues.
				attempt(function (context) {
					if (isRunning(context)) draw(context, animal, landscape, noise);
				});
			},
			mix: function (voice, outside) {
				attempt(function (context) {
					animal.gain.setValueAtTime(animal.gain.value, context.currentTime);
					landscape.gain.setValueAtTime(landscape.gain.value, context.currentTime);
					animal.gain.linearRampToValueAtTime(voice, context.currentTime + 0.02);
					landscape.gain.linearRampToValueAtTime(outside, context.currentTime + 0.02);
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
	}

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
	 * @param {Swell} shape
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
	 * @param {NoiseShape} sound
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

	// Recordings outlive a stage. A late download can help the next gesture,
	// but never starts playback. null means the file is loading or decoding.
	/** @type {Object<string, AudioBuffer | null | undefined>} */
	var clips = {};

	/** @param {AudioContext} context @param {string[]} files */
	function load(context, files) {
		var missing = files.filter(function (file) {
			return clips[file] === undefined;
		});
		if (!missing.length) return;
		var Resource = window.PIXI.loaders.Resource;
		var loader = new window.PIXI.loaders.Loader('/assets/sounds/');
		missing.forEach(function (file) {
			// The default audio loader creates a media element. Request bytes
			// so recordings and synthesised cues share one disconnectable output.
			loader.add(file, file, {
				loadType: Resource.LOAD_TYPE.XHR,
				xhrType: Resource.XHR_RESPONSE_TYPE.BUFFER,
				timeout: 8000
			});
			clips[file] = null;
		});
		// Decode each clip as soon as it arrives, even if another is stalled.
		loader.onProgress.add(function (_, resource) {
			var file = resource.name;
			function failed() {
				delete clips[file];
			}
			if (resource.error || !(resource.data instanceof window.ArrayBuffer)) {
				failed();
				return;
			}
			try {
				// Chrome 38 only supports the callback form.
				ignoreRejection(
					context.decodeAudioData(
						resource.data,
						function (buffer) {
							clips[file] = buffer;
						},
						failed
					)
				);
			} catch (_error) {
				failed();
			}
		});
		loader.load(function () {
			loader.destroy();
		});
	}

	/**
	 * @param {AudioContext} context @param {AudioNode} output @param {string} file
	 * @param {number} at @param {number} volume @param {number} pitch
	 */
	function sample(context, output, file, at, volume, pitch) {
		var buffer = clips[file];
		if (!buffer) return false;
		var source = context.createBufferSource();
		source.buffer = buffer;
		source.playbackRate.value = pitch;
		var level = context.createGain();
		level.gain.value = volume;
		source.connect(level);
		level.connect(output);
		source.start(at);
		return true;
	}

	BS.audio = {
		open: open,
		between: between,
		swell: createSwell,
		noise: playNoise,
		load: load,
		sample: sample
	};
})(window);
