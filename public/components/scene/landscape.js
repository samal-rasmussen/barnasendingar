// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('landscape.html');

	/** @type {SceneMotion} */
	var motion = BS.scene.motion;
	var ease = motion.ease;
	var part = motion.part;
	var setOpacity = motion.setOpacity;
	var moveTo = motion.moveTo;
	/**
	 * @param {string} template
	 * @returns {Element} a stretch of coast with grass in front
	 */
	function meadow(template) {
		var field = BS.templates.clone(template);
		BS.dom.replace(field.refs.meadow, BS.templates.clone('scene-meadow').element);
		return field.element;
	}

	BS.scene.meadow = meadow;
	/** @param {Element} slot @param {HTMLElement} shade @param {number} total */
	BS.scene.landscape = function (slot, shade, total) {
		var view = BS.templates.clone('scene-landscape');
		slot.appendChild(view.fragment);
		/**
		 * Moves the day on: the sun sets while dusk and then night fade in.
		 *
		 * @param {number} steps how many are done, with part of one while moving
		 */
		function setSky(steps) {
			var day = steps / total;
			var night = ease(part(day, 0.58, 0.42));
			setOpacity(view.refs.dusk, ease(part(day, 0, 0.68)));
			setOpacity(view.refs.night, night);
			setOpacity(shade, night);
			setOpacity(view.refs.stars, ease(part(day, 0.72, 0.26)));
			// Facing south, the sun moves right as it sets between the headlands.
			moveTo(view.refs.sun, 292 + 188 * day, 85 + 250 * ease(part(day, 0, 0.84)));
		}

		return setSky;
	};
})(window);
