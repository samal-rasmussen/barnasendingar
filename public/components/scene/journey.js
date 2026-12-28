// @ts-check

/**
 * @typedef {{
 *   steps: HTMLElement,
 *   home: HTMLElement,
 *   firstX: number,
 *   landing: number,
 *   stepWidth: number,
 *   stepOffset: number,
 *   baseY: number,
 *   pastOpacity: number,
 *   drawStep: (index: number, done: number) => HTMLElement
 * }} JourneyOptions
 * @typedef {(total: number, options: JourneyOptions) => {
 *   gap: number, homeWidth: number, scroll: (steps: number, fade: number) => void, homeShows: (done: number) => boolean,
 *   spotX: (done: number) => number, toStage: (x: number, steps: number) => number, place: (done: number) => void
 * }} LayOutWay
 */
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	/** @type {SceneMotion} */
	var motion = BS.scene.motion;
	var moveTo = motion.moveTo;

	var stageWidth = BS.scene.width;
	var margin = BS.scene.margin;
	var maxSteps = BS.scene.maxSteps;
	/**
	 * How big to draw things, by how many steps show.
	 *
	 * @param {number} shown
	 * @returns {number} from 1 for a few steps to 0 for twelve
	 */
	function sizeFor(shown) {
		return Math.max(0, (Math.min(150, 560 / shown) - 47) / 103);
	}

	/**
	 * The way home, for the scenes where the animal travels: the steps from
	 * left to right with home at the end. With more steps than fit, they
	 * scroll, and home comes in when the last ones do.
	 *
	 * @param {number} total
	 * @param {JourneyOptions} options
	 *   steps and home are layers. firstX is where the animal starts, landing
	 *   how far into home it ends, as a part of home's width. drawStep() adds
	 *   the drawing of a step to the steps layer. Its middle is stepOffset
	 *   gaps after the spot that the step starts from.
	 */
	function layOutWay(total, options) {
		var placed = -1;
		/** @type {HTMLElement | undefined} */
		var current;
		var shown = Math.min(total, maxSteps);
		var homeWidth = 135 + 105 * sizeFor(shown);
		var homeLeft = stageWidth - margin - homeWidth;
		var landingX = homeLeft + homeWidth * options.landing;
		// Even steps, unless the last one would touch home.
		var gap = Math.min(
			(landingX - options.firstX) / shown,
			(homeLeft - 14 - options.stepWidth / 2 - options.firstX) / (shown - 1 + options.stepOffset)
		);

		/**
		 * How many steps the picture has scrolled after the given number: none
		 * until home shows, one for each step before that.
		 *
		 * @param {number} done
		 * @returns {number}
		 */
		function scrolled(done) {
			return Math.min(done, total - shown);
		}

		/**
		 * @param {number} done with part of a step while moving
		 * @param {number} fade how far the current wall or arc has faded after landing
		 */
		function scroll(done, fade) {
			if (current) motion.setOpacity(current, 1 - fade * (1 - options.pastOpacity));
			var offset = scrolled(done);
			// Home is beyond the edge until every step left shows, and then
			// comes in within one step.
			var hidden = Math.min(total - shown - offset, 1);
			moveTo(options.steps, -offset * gap, 0);
			moveTo(
				options.home,
				homeLeft + homeWidth / 2 + hidden * (homeWidth + 2 * margin),
				options.baseY,
				homeWidth / 240
			);
		}

		return {
			gap: gap,
			homeWidth: homeWidth,
			scroll: scroll,

			/**
			 * @param {number} done
			 * @returns {boolean} whether home is in the picture
			 */
			homeShows: function (done) {
				return total - scrolled(done) <= shown;
			},

			/**
			 * Where the animal stands after the given number of steps, in the
			 * steps layer.
			 *
			 * @param {number} done
			 * @returns {number}
			 */
			spotX: function (done) {
				return done < total ? options.firstX + done * gap : landingX + scrolled(total) * gap;
			},

			/**
			 * From the steps layer to the picture.
			 *
			 * @param {number} x
			 * @param {number} done with part of a step while moving
			 * @returns {number}
			 */
			toStage: function (x, done) {
				return x - scrolled(done) * gap;
			},

			/**
			 * Draws the steps that show after the given number.
			 *
			 * @param {number} done
			 */
			place: function (done) {
				var start = scrolled(done);
				// One behind, and enough ahead for the next scroll.
				var last = Math.min(start + Math.ceil(stageWidth / gap) + 1, total);
				var i;
				if (placed === done) {
					scroll(done, 0);
					return;
				}
				placed = done;
				current = undefined;
				BS.dom.clear(options.steps);
				for (i = Math.max(start - 1, 0); i < last; i += 1) {
					var marker = options.drawStep(i, done);
					if (i === done) current = marker;
					if (i < done) motion.setOpacity(marker, options.pastOpacity);
				}
				scroll(done, 0);
			}
		};
	}

	BS.scene.journey = layOutWay;
	BS.scene.sizeFor = sizeFor;
})(window);
