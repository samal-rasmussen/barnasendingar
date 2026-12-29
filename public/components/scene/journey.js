// @ts-check

/**
 * @typedef {{
 *   steps: PIXI.Container,
 *   home: PIXI.Container,
 *   firstX: number,
 *   landing: number,
 *   stepWidth: number,
 *   stepOffset: number,
 *   baseY: number,
 *   pastOpacity: number,
 *   drawStep: (layer:PIXI.Container, index:number) => PIXI.Container
 * }} JourneyOptions
 * @typedef {(total: number, options: JourneyOptions) => {
 *   gap: number, homeWidth: number, scroll: (steps: number, fade: number) => void, homeShows: (done: number) => boolean,
 *   spotX: (done: number) => number, toStage: (x: number) => number, place: (done: number) => void
 * }} LayOutWay
 */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	var moveTo = BS.scene.motion.moveTo;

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
	 *   how far into home it ends, as a part of home's width. drawStep()
	 *   draws around the local origin and returns the part to fade on landing.
	 */
	function layOutWay(total, options) {
		/** @type {{node:PIXI.Container,marker:PIXI.Container}[]} */
		var slots = [];
		var point = new window.PIXI.Point();
		/** @type {PIXI.Container | undefined} */
		var current;
		/** @type {PIXI.Container | undefined} */
		var incoming;
		var firstShown = 0;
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
			if (current) current.alpha = 1 - fade * (1 - options.pastOpacity);
			var offset = scrolled(done);
			// Don't let a thirteenth wall or a sliver of the next islet
			// count as another step before the picture begins to scroll.
			if (incoming) {
				incoming.visible = offset > firstShown;
				incoming.alpha = offset - firstShown;
			}
			// Home is beyond the edge until every step left shows, and then
			// comes in within one step.
			var hidden = Math.min(total - shown - offset, 1);
			options.steps.x = -offset * gap;
			options.steps.transform.updateLocalTransform();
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
			 * Apply the same pan to a traveller or a landing in the actors layer.
			 * @param {number} x
			 */
			toStage: function (x) {
				point.set(x, 0);
				return options.steps.localTransform.apply(point, point).x;
			},

			// Keep the first and last drawings (they can differ) and enough
			// intervening markers for a pan. Even an hour-long trip only
			// repositions these same containers as they go off screen.
			/** @param {number} done */
			place: function (done) {
				var count = Math.min(total, Math.ceil(stageWidth / gap) + 4);
				var start = Math.min(Math.max(scrolled(done) - 3, 0), total - count);
				current = undefined;
				incoming = undefined;
				firstShown = scrolled(done);
				for (var i = 0; i < count; i++) {
					var index = i === 0 ? 0 : i === count - 1 ? total - 1 : start + i;
					var slot = slots[i];
					if (!slot) {
						var node = options.steps.addChild(new window.PIXI.Container());
						slot = slots[i] = { node: node, marker: options.drawStep(node, index) };
					}
					slot.node.x = options.firstX + (index + options.stepOffset) * gap;
					slot.node.visible = index < firstShown + shown;
					slot.node.alpha = 1;
					if (index === firstShown + shown) incoming = slot.node;
					slot.marker.alpha = index < done ? options.pastOpacity : 1;
					if (index === done) current = slot.marker;
				}
				scroll(done, 0);
			}
		};
	}

	BS.scene.journey = layOutWay;
	BS.scene.sizeFor = sizeFor;
})(window);
