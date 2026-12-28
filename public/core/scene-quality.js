// @ts-check
/**
 * @typedef {{scene:string, step:number, total:number, start_height:number, end_height:number}} ScenePlayback
 * @typedef {ScenePlayback & {next_height:number, drop_to_720_ms:number|null, drop_to_540_ms:number|null,
 *   measured_fps:number|null, rating:string, smooth:number, failed720:number, failed1080:number,
 *   renderer_version:number}} SceneQualityReport
 * @typedef {{ height:number, begin:()=>void, sample:(elapsedMS:number)=>number, finish:(playback:ScenePlayback)=>void }} SceneQuality
 */
(function (window) {
	'use strict';

	var BS = window.BS;
	var key = 'sceneQuality';
	var heights = [540, 720, 1080];
	// Bump only after a rendering improvement worth trying on older TVs.
	var rendererVersion = 1;
	// Indexed by previous drops from the target height. Four ends retries.
	var waits = [2, 10, 30, 100];

	/** @param {unknown} value @param {number} max */
	function counter(value, max) {
		return typeof value === 'number' && value % 1 === 0 && value >= 0 && value <= max ? value : 0;
	}

	/**
	 * Each real interlude gets a fresh measurement. Estimate the browser’s
	 * cadence from its quicker frames, even on a high-refresh display.
	 * Only promote between interludes, so a probe never spoils a landing.
	 * @param {boolean} remember only real trips teach the device
	 * @returns {SceneQuality}
	 */
	BS.sceneQuality = function (remember) {
		var saved = BS.storage.read(key);
		var level = saved.height === 540 ? 0 : saved.height === 1080 ? 2 : 1;
		// Each lower level remembers failures of the next size up. Keep the
		// working height across renderer revisions, but let it earn a new try.
		var failures = [0, 0];
		var smooth = 0;
		if (saved.version === rendererVersion) {
			failures[0] = counter(saved.failed720, waits.length);
			failures[1] = counter(saved.failed1080, waits.length);
			if (level < 2 && failures[level] < waits.length)
				smooth = counter(saved.smooth, waits[failures[level]] - 1);
		} else if (saved.version === undefined && level < 2) {
			// Earlier versions counted from -8 to 2 after a drop.
			var streak = saved.streak;
			if (typeof streak === 'number' && streak % 1 === 0 && streak >= -8 && streak < 0) {
				failures[level] = 1;
				smooth = streak + 8;
			} else smooth = counter(streak, 1);
		}
		// Keep the resolution history across a hidden tab or long stall,
		// even when the controller has to learn the frame cadence again.
		var elapsedMs = 0;
		var measuredMs = 0;
		var frames = 0;
		/** @type {(number|null)[]} */
		var drops = [null, null];
		var windowMs = 0;
		var budget = 0;
		var slow = 0;
		var seen = 0;
		var misses = 0;
		var clean = true;
		var windows = 0;
		var settleMs = 0;
		/** @type {number[]} */
		var warmup = [];

		function save() {
			if (remember)
				BS.storage.write(key, {
					version: rendererVersion,
					height: heights[level],
					failed720: failures[0],
					failed1080: failures[1],
					smooth: smooth
				});
		}

		function reset() {
			windowMs = 0;
			warmup = [];
			slow = seen = misses = windows = 0;
			budget = 0;
			settleMs = 0;
			clean = true;
		}

		/** @param {number} elapsed the uncapped interval from the Pixi ticker */
		function sample(elapsed) {
			elapsedMs += elapsed;
			if (elapsed > 500 || document.hidden) {
				// A tab switch and an interrupted clock tell us nothing about drawing.
				reset();
				return heights[level];
			}
			frames++;
			measuredMs += elapsed;
			if (settleMs > 0) {
				settleMs -= elapsed;
				if (settleMs > 0) return heights[level];
			}
			windowMs += elapsed;
			if (!budget) {
				if (elapsed > 4 && elapsed < 80) warmup.push(elapsed);
				if (windowMs < 1450) return heights[level];
				warmup.sort(function (a, b) {
					return a - b;
				});
				// Cap at 24 ms so a consistently overloaded stage can't declare 20 fps smooth.
				budget = Math.min(24, warmup[Math.floor(warmup.length / 5)] || 20);
				// A steady but already slow opening leaves no headroom to try more pixels.
				if (budget === 24) clean = false;
				windowMs = 0;
				return heights[level];
			}
			seen++;
			if (elapsed > 1.5 * budget) misses++;
			if (windowMs >= 750) {
				var late = misses / seen;
				windows++;
				if (misses >= 2 && late > 0.045) clean = false;
				slow = misses >= 3 && late >= 0.09 ? slow + 1 : 0;
				if (level && (slow >= 2 || (misses >= 5 && late >= 0.28))) {
					level--;
					drops[level] = Math.round(elapsedMs);
					failures[level] = Math.min(failures[level] + 1, waits.length);
					smooth = 0;
					save();
					// Give the new canvas a window to settle before deciding again.
					slow = 0;
					settleMs = 750;
				}
				windowMs = 0;
				seen = misses = 0;
			}
			return heights[level];
		}

		function considerUpgrade() {
			if (windows < 4 || level === 2 || failures[level] === waits.length) return;
			var required = waits[failures[level]];
			// Keep the cooldown earned so far, but require two smooth
			// interludes in a row immediately before an upgrade.
			if (clean) smooth++;
			else smooth = Math.min(smooth, required - 2);
			if (smooth >= required) {
				level++;
				smooth = 0;
			}
			save();
		}

		return {
			height: heights[level],
			begin: function () {
				reset();
				elapsedMs = measuredMs = frames = 0;
				drops = [null, null];
			},
			sample: sample,
			finish: function (playback) {
				considerUpgrade();
				if (!remember || !BS.reportSceneQuality) return;
				BS.reportSceneQuality({
					scene: playback.scene,
					step: playback.step,
					total: playback.total,
					start_height: playback.start_height,
					end_height: playback.end_height,
					next_height: heights[level],
					drop_to_720_ms: drops[1],
					drop_to_540_ms: drops[0],
					measured_fps: measuredMs ? Math.round((1000 * frames) / measuredMs) : null,
					rating: windows < 4 ? 'insufficient' : clean ? 'smooth' : 'uneven',
					smooth: smooth,
					failed720: failures[0],
					failed1080: failures[1],
					renderer_version: rendererVersion
				});
			}
		};
	};
})(window);
