// @ts-check

/** @typedef {{hold: number, step: number, rest: number, home: number}} SceneTiming */
/** @typedef {{done: number, action: 'arrive' | 'hold' | 'step' | 'rest' | 'settle', time: number}} SceneFrame */
/**
 * @typedef {{opening: number, hold: number, arrive: number, settle: number, start: (done: number) => number, bedtime: number, duration: number,
 *   at: (time: number) => SceneFrame}} SceneTimeline
 */
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	/**
	 * The episode page plays one stretch. The demo can visit the same
	 * stretches in any order. Times are unscaled milliseconds throughout.
	 * @param {number} total @param {SceneTiming} timing @returns {SceneTimeline}
	 */
	BS.scene.timeline = function (total, timing) {
		// Let the child take in the landscape while the TV draws its first
		// frames. Keep each story's own pause and movement speed after that.
		var opening = 1500;
		var hold = opening + timing.hold;
		var arrive = opening + 3200;
		var settle = 4000;
		var first = arrive + timing.rest;
		// After the reaction, hold the new count long enough to read it across the room.
		var countMs = 2500;
		var stride = hold + timing.step + timing.rest + countMs;
		/** @param {number} done */
		function start(done) {
			return first + done * stride;
		}
		var bedtime = start(total - 1) + hold + timing.step + timing.home;

		/** @param {number} time @returns {SceneFrame} */
		function at(time) {
			if (time < arrive) return { action: 'arrive', done: 0, time: time };
			if (time < first) return { action: 'rest', done: 0, time: time - arrive };
			if (time >= bedtime) return { action: 'settle', done: total, time: time - bedtime };
			var done = Math.floor((time - first) / stride);
			var elapsed = time - start(done);
			if (elapsed < hold) return { action: 'hold', done: done, time: elapsed };
			elapsed -= hold;
			if (elapsed < timing.step) return { action: 'step', done: done, time: elapsed };
			return { action: 'rest', done: done + 1, time: Math.min(elapsed - timing.step, timing.rest) };
		}
		return {
			opening: opening,
			hold: hold,
			arrive: arrive,
			settle: settle,
			start: start,
			bedtime: bedtime,
			duration: bedtime + settle,
			at: at
		};
	};
})(window);
