// @ts-check

/** @typedef {{x: number, y: number}} ScenePoint */
/**
 * @typedef {{
 *   pulse: (t: number, start: number, peak: number, end: number) => number,
 *   part: (t: number, start: number, length: number) => number,
 *   between: (t: number, start: number, end: number) => number,
 *   ease: (t: number) => number,
 *   curvePoint: (from: ScenePoint, control: ScenePoint, to: ScenePoint, t: number) => ScenePoint,
 *   moveTo: (node: PIXI.DisplayObject, x:number, y:number, scale?: number, degrees?:number, scaleY?:number) => void
 * }} SceneMotion
 */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	/**
	 * Ease out to a key pose and back. Times outside the beat give zero.
	 * @param {number} time
	 * @param {number} start
	 * @param {number} peak
	 * @param {number} end
	 */
	function pulse(time, start, peak, end) {
		return time < peak
			? ease(part(time, start, peak - start))
			: 1 - ease(part(time, peak, end - peak));
	}

	/**
	 * The progress of one part of a movement.
	 *
	 * @param {number} progress of the whole movement
	 * @param {number} start when the part starts
	 * @param {number} length how much of the whole it takes
	 * @returns {number} 0 before the part, 1 after it
	 */
	function part(progress, start, length) {
		return Math.min(Math.max((progress - start) / length, 0), 1);
	}

	/**
	 * Slow at both ends.
	 *
	 * @param {number} progress
	 * @returns {number}
	 */
	function ease(progress) {
		return (1 - Math.cos(Math.PI * progress)) / 2;
	}

	/**
	 * A point on a quadratic curve.
	 *
	 * @param {ScenePoint} from
	 * @param {ScenePoint} control
	 * @param {ScenePoint} to
	 * @param {number} progress
	 * @returns {ScenePoint}
	 */
	function curvePoint(from, control, to, progress) {
		var rest = 1 - progress;
		return {
			x: rest * rest * from.x + 2 * rest * progress * control.x + progress * progress * to.x,
			y: rest * rest * from.y + 2 * rest * progress * control.y + progress * progress * to.y
		};
	}

	// Pose a joint in its parent's coordinates. A scale of zero folds a
	// limb away. Pixi 4's setTransform would replace that zero with one.
	/** @type {SceneMotion['moveTo']} */
	function moveTo(node, x, y, scale, degrees, scaleY) {
		node.position.set(x, y);
		node.rotation = (degrees || 0) * window.PIXI.DEG_TO_RAD;
		node.scale.set(scale === undefined ? 1 : scale, scaleY);
	}

	/** @param {number} time @param {number} start @param {number} end */
	function between(time, start, end) {
		return part(time, start, end - start);
	}

	/** @type {SceneMotion} */
	var motion = {
		pulse: pulse,
		part: part,
		ease: ease,
		between: between,
		curvePoint: curvePoint,
		moveTo: moveTo
	};
	// Private to the scripts in this folder. Pages use BS.components.scene.
	// The other scene scripts add the drawings and playback helpers.
	BS.scene = /** @type {SceneBS['scene']} */ ({
		motion: motion,
		stories: Object.create(null),
		register: function (id, definition) {
			if (!id || BS.scene.stories[id]) throw new Error('Invalid or duplicate story ID: ' + id);
			BS.scene.stories[id] = definition;
		},
		width: 960,
		height: 540,
		margin: 24,
		breathMs: 4600,
		maxSteps: 12
	});

	// Story scripts register in script order. The limit and demo only need
	// the public IDs and labels, without access to any drawing functions.
	BS.stories = function () {
		return Object.keys(BS.scene.stories).map(function (id) {
			return { id: id, title: BS.scene.stories[id].title };
		});
	};
})(window);
