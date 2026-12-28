// @ts-check
(function (window) {
	'use strict';
	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	/**
	 * A soft first gust even before any recordings have arrived. The meadow
	 * hears more wind than the shore. Leave room for the breathing at dusk.
	 * @param {AudioContext} context @param {AudioNode} output @param {AudioBuffer} noise
	 * @param {string} night @param {number} progress
	 */
	function breeze(context, output, noise, night, progress) {
		BS.audio.noise(context, output, noise, {
			at: context.currentTime,
			seconds: 6.9,
			rise: BS.audio.between(1.3, 3.4),
			filter: 'bandpass',
			from: BS.audio.between(305, 440),
			to: 247,
			q: 1.9,
			peak: (night === 'wind' ? 0.031 : 0.022) * (1 - 0.55 * progress)
		});
	}

	/**
	 * Overlap softly feathered field recordings at slightly different speeds
	 * so the same wave won't break at every landing.
	 * @param {AudioContext} context @param {AudioNode} output
	 * @param {string} night @param {number} progress
	 */
	function water(context, output, night, progress) {
		var meadow = night === 'wind';
		var level = (1 - 0.65 * progress) * BS.audio.between(0.88, 1.1);
		var swell = meadow ? 0.006 : night === 'waves' ? 0.017 : 0.011;
		var played = BS.audio.sample(
			context,
			output,
			meadow ? 'stream.mp3' : 'sea.mp3',
			context.currentTime,
			swell * level,
			BS.audio.between(0.84, 1.06)
		);
		if (played) {
			BS.audio.sample(
				context,
				output,
				'breeze.mp3',
				context.currentTime,
				(meadow ? 0.014 : 0.007) * level,
				BS.audio.between(0.9, 1.1)
			);
		}
		return played;
	}

	/**
	 * Keep the ambience continuous across the last landing and bedtime zoom.
	 * @param {SceneAudio} audio @param {string} night @param {number} duration
	 */
	BS.scene.ambience = function (audio, night, duration) {
		var nextWind = 0;
		var nextWater = 0;
		var birds = false;
		/** @param {number} time */
		return function (time) {
			audio.run(function (context, animal, landscape, noise) {
				var now = context.currentTime;
				var progress = time / duration;
				if (now >= nextWind) {
					breeze(context, landscape, noise, night, progress);
					nextWind = now + 5.4;
				}
				if (now >= nextWater) {
					nextWater = now + (water(context, landscape, night, progress) ? 5.8 : 0.2);
				}
				// A distant bird in daylight. Leave room for the chick at dusk.
				if (!birds && time > 1400 && progress < 0.38) {
					birds = BS.audio.sample(context, landscape, 'birds.wav', now, 0.016, 0.95);
				}
			});
		};
	};
})(window);
