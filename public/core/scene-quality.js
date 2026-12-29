// @ts-check
/**
 * @typedef {{scene:string, step:number, total:number, start_height:number, end_height:number}} ScenePlayback
 * @typedef {ScenePlayback & {next_height:number, drop_to_720_ms:number|null, drop_to_540_ms:number|null,
 *   measured_fps:number|null, motion_fps:number|null, p95_ms:number|null, p99_ms:number|null,
 *   rating:string, smooth:number, failed720:number, failed1080:number,
 *   renderer_version:number}} SceneQualityReport
 * @typedef {{ height:number, begin:()=>void, sample:(elapsedMS:number)=>number, finish:(playback:ScenePlayback)=>void }} SceneQuality
 */
(function (window) {
	'use strict';

	var BS = window.BS;
	var key = 'sceneQuality';
	// Keep a working resolution for this tab even if the TV cannot save it.
	/** @type {Record<string,unknown> | undefined} */
	var unsaved;
	BS.storage.onChange(key, function () {
		unsaved = undefined;
	});
	var heights = [540, 720, 1080];
	// Bump only after a rendering improvement worth trying on older TVs.
	var rendererVersion = 2;
	// Indexed by previous drops from the target height. Four ends retries.
	var waits = [2, 10, 30, 100];

	/** @param {unknown} value @param {number} max */
	function counter(value, max) {
		return typeof value === 'number' && value % 1 === 0 && value >= 0 && value <= max ? value : 0;
	}

	/**
	 * Aim for a steady 30 fps regardless of the display refresh rate.
	 * A missed refresh on a fast screen can still be a perfectly good frame.
	 * Only promote between interludes, so a probe never spoils a landing.
	 * @param {boolean} remember only real trips teach the device
	 * @returns {SceneQuality}
	 */
	BS.sceneQuality = function (remember) {
		var saved = unsaved || BS.storage.read(key);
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
		// even when an interruption restarts the measurement windows.
		var elapsedMs = 0;
		var measuredMs = 0;
		var frames = 0;
		/** @type {(number|null)[]} */
		var drops = [null, null];
		var motionMs = 0;
		var motionFrames = 0;
		// Millisecond buckets bound the work even for a very long demo.
		/** @type {number[]} */
		var intervals = [];
		var windowMs = 0;
		var longest = 0;
		var seen = 0;
		var late = 0;
		var slow = 0;
		var windows = 0;
		var settleMs = 0;
		var dropped = false;

		function save() {
			if (!remember) return;
			var settings = {
				version: rendererVersion,
				height: heights[level],
				failed720: failures[0],
				failed1080: failures[1],
				smooth: smooth
			};
			unsaved = BS.storage.write(key, settings) ? undefined : settings;
		}

		function clearWindow() {
			windowMs = longest = seen = late = 0;
		}

		function restart() {
			clearWindow();
			slow = windows = 0;
			settleMs = 1450;
		}

		/** @param {number} fraction */
		function percentile(fraction) {
			var rank = Math.ceil(motionFrames * fraction);
			for (var i = 0; i < intervals.length; i++) {
				rank -= intervals[i] || 0;
				if (rank <= 0) return i;
			}
			return null;
		}

		/** @param {number} elapsed the uncapped interval from the Pixi ticker */
		function sample(elapsed) {
			elapsedMs += elapsed;
			if (elapsed > 500 || document.hidden) {
				restart();
				return heights[level];
			}
			frames++;
			measuredMs += elapsed;
			if (settleMs > 0) {
				settleMs -= elapsed;
				return heights[level];
			}

			motionFrames++;
			motionMs += elapsed;
			var ms = Math.round(elapsed);
			intervals[ms] = (intervals[ms] || 0) + 1;
			windowMs += elapsed;
			longest = Math.max(longest, elapsed);
			seen++;
			if (ms > 50) late++;
			if (windowMs >= 750) {
				// Ignore the worst interval for the short-window average. A lone
				// stall must not shrink the canvas. Count every frame in the tail.
				var fps = (1000 * (seen - 1)) / (windowMs - longest);
				var uneven = late >= 2 && late / seen > 0.1;
				var severe = fps < 23 || (late >= 3 && late / seen >= 0.25);
				slow = fps < 27 || uneven ? slow + 1 : 0;
				windows++;
				if (level && (slow >= 2 || severe)) {
					level--;
					dropped = true;
					drops[level] = Math.round(elapsedMs);
					failures[level] = Math.min(failures[level] + 1, waits.length);
					smooth = 0;
					save();
					slow = 0;
					settleMs = 750;
				}
				clearWindow();
			}
			return heights[level];
		}

		/** @param {boolean} clean */
		function considerUpgrade(clean) {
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
				restart();
				elapsedMs = measuredMs = frames = 0;
				motionMs = motionFrames = 0;
				intervals = [];
				dropped = false;
				drops = [null, null];
			},
			sample: sample,
			finish: function (playback) {
				// Require headroom across the whole moving picture, including
				// the partial last window. A steady 30 fps can stay at this size.
				var fps = motionMs ? (1000 * motionFrames) / motionMs : 0;
				var p95 = percentile(0.95);
				var p99 = percentile(0.99);
				var steady = !dropped && p95 !== null && p95 <= 42 && p99 !== null && p99 <= 67;
				var clean = steady && fps >= 36;
				considerUpgrade(clean);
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
					motion_fps: motionMs ? Math.round(fps) : null,
					p95_ms: p95,
					p99_ms: p99,
					rating:
						windows < 4
							? 'insufficient'
							: clean
								? 'smooth'
								: steady && fps >= 27
									? 'steady'
									: 'uneven',
					smooth: smooth,
					failed720: failures[0],
					failed1080: failures[1],
					renderer_version: rendererVersion
				});
			}
		};
	};
})(window);
