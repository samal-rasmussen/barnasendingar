// @ts-check
/**
 * Cues use milliseconds from the movement, independent of any hold before
 * it. The reaction belongs to the same step. Arrival and bedtime each have
 * their own local clock.
 * @typedef {'bell'|'ewe'|'paw'|'pant'|'woof'|'purr'|'huff'|'coo'|'rustle'|'flutter'|'breaker'|'sniff'|'nibble'|'seeds'|'splash'|'dive'|'burst'|'surf'|'glide'|'hoof'|'wool'|'spring'|'land'|'baa'|'flap'|'skid'|'foot'|'peep'|'drop'|'toss'|'catch'|'gulp'|'pat'|'sigh'|'yawn'|'tuck'|'heart'} SceneEffect
 * @typedef {{time:number, name:SceneEffect, volume:number, pitch:number}} SceneCue
 * @typedef {(ms:number, name:SceneEffect, volume?:number, pitch?:number)=>void} SceneAddCue
 * @typedef {{arrive:(add:SceneAddCue, duration:number)=>void,step:(add:SceneAddCue,done:number)=>void,settle:(add:SceneAddCue, duration:number)=>void}} SceneCues
 */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	/**
	 * Only build the requested stretch. An interlude on the TV needs one
	 * step, however long the trip. The demo also uses this for its markers.
	 * @param {SceneStory} story @param {SceneTimeline} timeline @param {number} total
	 * @param {number} from @param {number} to
	 */
	function score(story, timeline, total, from, to) {
		/** @type {SceneCue[]} */
		var cues = [];
		var origin = timeline.opening;
		/** @type {SceneAddCue} */
		function add(ms, name, volume, pitch) {
			var time = origin + ms;
			if (time >= from && time < to)
				cues.push({
					time: time,
					name: name,
					volume: volume === undefined ? 1 : volume,
					pitch: pitch || 1
				});
		}
		if (from < timeline.start(0)) story.cues.arrive(add, timeline.arrive - timeline.opening);
		for (
			var i = Math.max(0, timeline.at(from).done - 1);
			i < total && timeline.start(i) < to;
			i += 1
		) {
			origin = timeline.start(i) + timeline.hold;
			story.cues.step(add, i);
		}
		if (to > timeline.bedtime) {
			origin = timeline.bedtime;
			story.cues.settle(add, timeline.settle);
		}
		return cues.sort(function (a, b) {
			return a.time - b.time;
		});
	}

	// Keep the recording, its level, playback rate and optional delay together.
	// The same list tells the loader what this stretch of the story needs.
	/** @type {Partial<Record<SceneEffect, [string, number, number, number?][]>>} */
	var layers = {
		hoof: [['grass', 0.058, 1.03]],
		wool: [['wool', 0.037, 1]],
		rustle: [['rustle', 0.068, 1]],
		nibble: [
			['rustle', 0.06, 1.33],
			['grass', 0.054, 1.55],
			['grass', 0.038, 1.22, 0.14]
		],
		sniff: [
			['sniff', 0.069, 0.94],
			['sniff', 0.052, 1.04, 0.21]
		],
		seeds: [
			['rustle', 0.06, 1.13],
			['wool', 0.021, 1.52]
		],
		spring: [
			['grass', 0.057, 0.94],
			['rustle', 0.032, 1.18]
		],
		land: [
			['grass', 0.07, 0.87],
			['wool', 0.023, 0.85, 0.05]
		],
		bell: [['chime', 0.033, 0.78]],
		baa: [['lamb', 0.069, 0.94]],
		woof: [['woof', 0.063, 0.93]],
		paw: [['paw', 0.075, 1.03]],
		pant: [['pant', 0.042, 1]],
		ewe: [['ewe', 0.05, 1.21]],
		purr: [['purr', 0.057, 1.2]],
		huff: [['huff', 0.078, 0.88]],
		coo: [['coo', 0.052, 1.04]],
		flap: [['wing', 0.068, 1.24]],
		flutter: [['flutter', 0.073, 0.92]],
		breaker: [['breaker', 0.064, 1]],
		skid: [['grass', 0.048, 1.01]],
		foot: [['paw', 0.059, 1.45]],
		peep: [['peep', 0.044, 0.85]],
		splash: [['splash', 0.106, 1]],
		dive: [
			['splash', 0.106, 0.79],
			['bubbles', 0.046, 0.85, 0.22]
		],
		burst: [
			['pop', 0.064, 1.13],
			['splash', 0.079, 1.13, 0.09]
		],
		drop: [['pop', 0.071, 0.83]],
		toss: [
			['pop', 0.064, 1.32],
			['wing', 0.032, 1.42]
		],
		catch: [['pop', 0.089, 1.03]],
		gulp: [['gulp', 0.075, 0.81]],
		pat: [['paw', 0.045, 1.24]],
		tuck: [['nest', 0.056, 0.95]]
	};

	/** @param {SceneCue[]} cues */
	function recordings(cues) {
		/** @type {string[]} */
		var files = [];
		cues.forEach(function (cue) {
			var parts = layers[cue.name];
			if (!parts) return;
			parts.forEach(function (part) {
				var file = part[0] + '.wav';
				if (files.indexOf(file) === -1) files.push(file);
			});
		});
		return files;
	}

	/**
	 * Each gesture has a soft body and a little texture. The recorded layers
	 * are optional. The envelopes below are in seconds of real time, so even
	 * at quarter speed a footfall still sounds like a footfall.
	 * @param {AudioContext} context @param {AudioNode} output @param {AudioBuffer} noise
	 * @param {SceneCue} cue @param {number} at
	 */
	function sound(context, output, noise, cue, at) {
		var volume = cue.volume;
		var pitch = cue.pitch;
		var parts = layers[cue.name];
		var recorded = false;
		if (parts) {
			parts.forEach(function (part) {
				if (
					BS.audio.sample(
						context,
						output,
						part[0] + '.wav',
						at + (part[3] || 0),
						part[1] * volume,
						part[2] * pitch
					)
				)
					recorded = true;
			});
		}
		/**
		 * @param {number} offset @param {number} seconds @param {number} peak
		 * @param {number} start @param {number} end @param {number} rise
		 */
		function air(offset, seconds, peak, start, end, rise) {
			BS.audio.noise(context, output, noise, {
				at: at + offset,
				seconds: seconds,
				rise: rise,
				peak: peak * volume,
				filter: 'bandpass',
				from: start * pitch,
				to: end * pitch,
				q: 0.85
			});
		}
		/**
		 * A curved pitch gesture, with the inflection at the loudest point.
		 * @param {number} offset @param {number} seconds @param {number} peak
		 * @param {number} start @param {number} middle @param {number} end
		 * @param {number} rise
		 */
		function curve(offset, seconds, peak, start, middle, end, rise) {
			var t = at + offset;
			var tone = context.createOscillator();
			tone.frequency.setValueAtTime(start * pitch, t);
			tone.frequency.linearRampToValueAtTime(middle * pitch, t + rise);
			tone.frequency.linearRampToValueAtTime(end * pitch, t + seconds);
			tone.connect(
				BS.audio.swell(context, output, {
					at: t,
					seconds: seconds,
					rise: rise,
					peak: peak * volume
				})
			);
			tone.start(t);
			tone.stop(t + seconds);
		}

		switch (cue.name) {
			case 'hoof':
				curve(0, 0.098, 0.054, 284, 205, 126, 0.008);
				curve(0.005, 0.068, 0.018, 468, 367, 293, 0.006);
				break;
			case 'wool':
				air(0, 0.19, 0.033, 1430, 510, 0.056);
				break;
			case 'rustle':
				air(0, 0.34, 0.04, 1400, 2900, 0.072);
				break;
			case 'nibble':
				air(0, 0.12, 0.038, 1650, 970, 0.012);
				break;
			case 'sniff':
				air(0, 0.129, recorded ? 0.032 : 0.088, 740, 2060, 0.082);
				air(0.21, 0.16, recorded ? 0.021 : 0.063, 690, 1720, 0.09);
				break;
			case 'seeds':
				air(0, 0.25, recorded ? 0.038 : 0.079, 2150, 860, 0.03);
				air(0.04, 0.86, 0.033, 760, 2450, 0.19);
				break;
			case 'spring':
				curve(0, 0.23, 0.016, 183, 304, 566, 0.09);
				air(0, 0.49, 0.066, 350, 1530, 0.108);
				break;
			case 'land':
				curve(0, 0.145, 0.066, 280, 186, 104, 0.013);
				air(0, 0.186, 0.112, 830, 240, 0.013);
				break;
			case 'bell':
				if (!recorded) curve(0, 0.245, 0.01, 1640, 1642, 1640, 0.008);
				break;
			case 'woof':
				air(0, 0.22, 0.052, 520, 305, 0.044);
				break;
			case 'coo':
				air(0.02, 0.39, 0.039, 1220, 530, 0.068);
				if (!recorded) curve(0, 0.61, 0.011, 201, 297, 235, 0.278);
				break;
			case 'huff':
				air(0, 0.34, 0.065, 1450, 460, 0.075);
				break;
			case 'flutter':
				air(0, 0.54, 0.05, 1240, 360, 0.086);
				break;
			case 'flap':
				air(0, 0.27, 0.069, 1100, 340, 0.067);
				break;
			case 'surf':
				// A soft rush of water recedes as the crest slips behind.
				air(0, 0.92, 0.108, 1850, 410, 0.095);
				air(0.035, 0.61, 0.061, 3420, 970, 0.16);
				break;
			case 'glide':
				air(0, 1.04, 0.082, 1250, 425, 0.18);
				break;
			case 'skid':
				air(0, 0.225, 0.058, 1470, 420, 0.032);
				break;
			case 'paw':
			case 'foot':
				curve(0, 0.114, recorded ? 0.023 : 0.047, 320, 241, 146, 0.015);
				air(0, 0.11, 0.048, 940, 490, 0.012);
				break;
			case 'peep':
				if (recorded) break;
				curve(0, 0.158, 0.016, 1180, 1680, 1280, 0.071);
				curve(0.009, 0.122, 0.0027, 2420, 3360, 2610, 0.062);
				air(0, 0.137, 0.022, 2380, 1790, 0.046);
				break;
			case 'dive':
				air(0, 0.64, recorded ? 0.087 : 0.14, 1290, 210, 0.065);
				curve(0.18, 0.138, 0.031, 260, 396, 473, 0.027);
				curve(0.36, 0.18, 0.026, 162, 239, 340, 0.029);
				break;
			case 'burst':
				curve(0, 0.134, 0.044, 326, 615, 824, 0.024);
				air(0, 0.35, 0.084, 2470, 860, 0.032);
				// Two smaller droplets settle after the splash.
				curve(0.41, 0.1, 0.016, 472, 681, 851, 0.015);
				curve(0.57, 0.091, 0.011, 521, 763, 930, 0.014);
				break;
			case 'drop':
				curve(0.014, 0.106, 0.027, 360, 230, 177, 0.013);
				break;
			case 'toss':
				air(0, 0.33, 0.071, 580, 1800, 0.044);
				curve(0.026, 0.51, 0.009, 380, 906, 701, 0.308);
				break;
			case 'catch':
				air(0, 0.094, 0.048, 1540, 510, 0.011);
				break;
			case 'gulp':
				curve(0, 0.147, recorded ? 0.02 : 0.047, 245, 481, 329, 0.052);
				curve(0.095, 0.235, recorded ? 0.025 : 0.046, 280, 175, 129, 0.046);
				air(0.063, 0.196, 0.07, 610, 272, 0.068);
				break;
			case 'pat':
				curve(0, 0.142, 0.042, 242, 188, 138, 0.016);
				break;
			case 'sigh':
				air(0, 0.716, 0.046, 1060, 380, 0.152);
				curve(0.038, 0.5, 0.009, 356, 331, 248, 0.139);
				break;
			case 'purr':
				if (recorded) break;
				air(0, 0.55, 0.026, 840, 530, 0.16);
				curve(0.02, 0.52, 0.017, 310, 373, 293, 0.183);
				curve(0.02, 0.52, 0.006, 620, 746, 586, 0.183);
				break;
			case 'yawn':
				// An intake of air, a short voiced stretch, then an airy release.
				air(0, 0.87, 0.042, 530, 1150, 0.49);
				curve(0.33, 0.86, 0.012, 302, 361, 263, 0.32);
				curve(0.33, 0.86, 0.008, 604, 722, 526, 0.32);
				curve(0.33, 0.86, 0.003, 906, 1083, 789, 0.32);
				air(0.695, 0.76, 0.052, 1380, 420, 0.19);
				break;
			case 'tuck':
				air(0.024, 0.61, 0.041, 1490, 370, 0.165);
				curve(0.21, 0.242, 0.021, 184, 146, 113, 0.035);
				break;
			case 'heart':
				curve(0, 0.54, 0.008, 1188, 1220, 1220, 0.036);
				curve(0, 0.216, 0.002, 2980, 3020, 3020, 0.023);
				break;
		}
	}

	/**
	 * Look ahead a little on the audio clock. A slow frame can cross a cue,
	 * but a long stall or a blocked context must never replay a whole flight.
	 * @param {SceneAudio} audio @param {SceneCue[]} cues
	 * @param {number} speed
	 * @returns {(time:number)=>void}
	 */
	function track(audio, cues, speed) {
		var index = 0;
		var ready = false;

		/** @param {number} time */
		return function (time) {
			audio.run(function (context, animal, landscape, noise) {
				var now = context.currentTime;
				if (!ready) {
					ready = true;
					BS.audio.load(context, recordings(cues));
				}
				while (index < cues.length && cues[index].time <= time + speed * 130) {
					var cue = cues[index++];
					var delay = (cue.time - time) / speed;
					if (delay >= -75) sound(context, animal, noise, cue, now + Math.max(0, delay) / 1000);
				}
			});
		};
	}

	BS.scene.score = score;
	BS.scene.track = track;
})(window);
