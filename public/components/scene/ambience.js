// @ts-check
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	/**
	 * A soft first gust even before any recordings have arrived.
	 * @param {AudioContext} context @param {AudioNode} output @param {AudioBuffer} noise
	 * @param {number} level
	 */
	function breeze(context, output, noise, level) {
		BS.audio.noise(context, output, noise, {
			at: context.currentTime,
			seconds: 6.9,
			rise: BS.audio.between(1.3, 3.4),
			filter: 'bandpass',
			from: BS.audio.between(305, 440),
			to: 247,
			q: 1.9,
			peak: 0.019 * level
		});
	}

	/**
	 * Give each layer its own clock. The recordings fade at both ends.
	 * Overlap them by about a second at their actual playback rate.
	 * A late or missing clip should leave all the other layers running.
	 * @param {string} file @param {number} seconds @param {number} gain
	 */
	function layer(file, seconds, gain) {
		var next = 0;
		/** @param {AudioContext} context @param {AudioNode} output @param {number} level */
		return function (context, output, level) {
			var now = context.currentTime;
			if (now < next) return;
			var rate = BS.audio.between(0.87, 1.06);
			var volume = gain * level * BS.audio.between(0.9, 1.06);
			var played = BS.audio.sample(context, output, file, now, volume, rate);
			next = now + (played ? (seconds - 1.45) / rate : 0.2);
		};
	}

	/**
	 * Close water at the seal's rock, distant breakers below the cliffs,
	 * or grass sweeping across the hillside above a stream. The same mix
	 * continues through the final landing and recedes into the first breath.
	 * @param {SceneAudio} audio @param {string} night @param {number} duration
	 */
	BS.scene.ambience = function (audio, night, duration) {
		var field = night === 'wind';
		var cliff = night === 'waves';
		var distance = field ? 'pasture.mp3' : cliff ? 'swells.mp3' : 'inlet.mp3';
		var water = field ? 'stream.mp3' : 'sea.mp3';
		var call = field ? 'birds.wav' : 'gulls.wav';
		var background = layer(distance, cliff || field ? 11.87 : 10.88, cliff ? 0.021 : 0.018);
		var shore = layer(water, 7.25, field ? 0.006 : cliff ? 0.014 : 0.012);
		var grass = layer('breeze.mp3', 7.25, field ? 0.011 : 0.006);
		var ready = false;
		var nextWind = 0;
		var nextCall = 0;
		/** @param {number} time */
		return function (time) {
			audio.run(function (context, animal, landscape, noise) {
				var now = context.currentTime;
				var day = 1 - BS.scene.motion.ease(BS.scene.motion.between(time / duration, 0.38, 1));
				var level = 0.31 + 0.69 * day;
				if (!ready) {
					ready = true;
					var files = [distance, water, 'breeze.mp3'];
					if (day > 0.8) files.push(call);
					BS.audio.load(context, files);
					// An episode opens a new session at each step. Vary when
					// the next bird passes instead of announcing every step.
					nextCall = now + (time < 1500 ? BS.audio.between(1.5, 2.1) : BS.audio.between(5, 17));
				}
				if (now >= nextWind) {
					breeze(context, landscape, noise, level);
					nextWind = now + 5.4;
				}
				background(context, landscape, level);
				shore(context, landscape, level);
				grass(context, landscape, level);
				// A bird far away in daylight. Leave the last approach to the cast.
				if (day > 0.8 && now >= nextCall) {
					BS.audio.sample(
						context,
						landscape,
						call,
						now,
						field ? 0.011 : 0.006,
						BS.audio.between(0.81, 0.98)
					);
					nextCall = now + BS.audio.between(15, 23);
				}
			});
		};
	};
})(window);
