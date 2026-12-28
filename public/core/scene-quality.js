// @ts-check
/**
 * @typedef {{ height:number, begin:()=>void, sample:(now:number)=>number, finish:()=>void }} SceneQuality
 */
(function (window) {
	'use strict';

	var BS = window.BS;
	var key = 'sceneQuality';
	var heights = [540, 720, 1080];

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
		var streak =
			typeof saved.streak === 'number' &&
			saved.streak % 1 === 0 &&
			saved.streak >= -8 &&
			saved.streak <= 1
				? saved.streak
				: 0;
		var previous = -1;
		var start = -1;
		var last = -1;
		var budget = 0;
		var slow = 0;
		var seen = 0;
		var misses = 0;
		var clean = true;
		var windows = 0;
		var settleUntil = 0;
		/** @type {number[]} */
		var warmup = [];

		function save() {
			if (remember) BS.storage.write(key, { height: heights[level], streak: streak });
		}

		function reset() {
			previous = start = last = -1;
			warmup = [];
			slow = seen = misses = windows = 0;
			budget = 0;
			settleUntil = 0;
			clean = true;
		}

		/** @param {number} now */
		function sample(now) {
			var elapsed = now - previous;
			previous = now;
			if (start < 0 || elapsed > 500 || document.hidden) {
				// A tab switch and an interrupted clock tell us nothing about drawing.
				reset();
				previous = start = last = now;
				return heights[level];
			}
			if (!budget) {
				if (elapsed > 4 && elapsed < 80) warmup.push(elapsed);
				if (now - start < 1450) return heights[level];
				warmup.sort(function (a, b) {
					return a - b;
				});
				// Cap at 24 ms so a consistently overloaded stage can't declare 20 fps smooth.
				budget = Math.min(24, warmup[Math.floor(warmup.length / 5)] || 20);
				// A steady but already slow opening leaves no headroom to try more pixels.
				if (budget === 24) clean = false;
				last = now;
				return heights[level];
			}
			if (now < settleUntil) {
				last = now;
				return heights[level];
			}
			seen++;
			if (elapsed > 1.5 * budget) misses++;
			if (now - last >= 750) {
				var late = misses / seen;
				windows++;
				if (misses >= 2 && late > 0.045) clean = false;
				slow = misses >= 3 && late >= 0.09 ? slow + 1 : 0;
				if (level && (slow >= 2 || (misses >= 5 && late >= 0.28))) {
					level--;
					streak = -8;
					save();
					// Give the new canvas a window to settle before deciding again.
					slow = 0;
					settleUntil = now + 750;
				}
				last = now;
				seen = misses = 0;
			}
			return heights[level];
		}

		return {
			height: heights[level],
			begin: reset,
			sample: sample,
			finish: function () {
				if (windows < 4 || level === 2) return;
				if (clean) streak++;
				else streak = Math.min(streak, 0);
				if (streak >= 2) {
					level++;
					streak = 0;
				}
				save();
			}
		};
	};
})(window);
