// @ts-check

/** @typedef {HTMLElement|PixiNode} SceneLayer */
/** @typedef {{x: number, y: number}} ScenePoint */
/**
 * @typedef {{
 *   pulse: (t: number, start: number, peak: number, end: number) => number,
 *   part: (t: number, start: number, length: number) => number,
 *   between: (t: number, start: number, end: number) => number,
 *   ease: (t: number) => number,
 *   curvePoint: (from: ScenePoint, control: ScenePoint, to: ScenePoint, t: number) => ScenePoint,
 *   standAt: (layer: SceneLayer, x: number, y: number, scale: number) => void,
 *   moveTo: (layer: SceneLayer, x: number, y: number, scale?: number, degrees?: number, scaleY?: number) => void,
 *   setOpacity: (layer: SceneLayer, opacity: number) => void,
 *   pointAt: (x: number, y: number, degrees: number, dx: number, dy: number, scale?: number) => ScenePoint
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

	/**
	 * Places a drawing that stands still inside its layer. moveTo() would make
	 * it a layer of its own.
	 *
	 * @param {SceneLayer} drawing
	 * @param {number} x
	 * @param {number} y
	 * @param {number} scale
	 */
	function standAt(drawing, x, y, scale) {
		if (!('style' in drawing)) {
			drawing.position.set(x, y);
			drawing.scale.set(scale);
			drawing.rotation = 0;
			return;
		}
		drawing.style.transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + scale + ')';
	}

	/**
	 * @param {SceneLayer} layer
	 * @param {number} opacity
	 */
	function setOpacity(layer, opacity) {
		if (!('style' in layer)) {
			layer.alpha = opacity;
			return;
		}
		layer.style.opacity = opacity.toFixed(3);
	}

	/**
	 * @param {SceneLayer} layer
	 * @param {number} x
	 * @param {number} y
	 * @param {number=} scale
	 * @param {number=} degrees
	 * @param {number=} scaleY
	 */
	function moveTo(layer, x, y, scale, degrees, scaleY) {
		if (!('style' in layer)) {
			layer.position.set(x, y);
			layer.rotation = ((degrees || 0) * Math.PI) / 180;
			layer.scale.set(scale === undefined ? 1 : scale, scaleY);
			return;
		}
		layer.style.transform =
			'translate3d(' +
			x.toFixed(1) +
			'px, ' +
			y.toFixed(1) +
			'px, 0) rotate(' +
			(degrees || 0).toFixed(1) +
			'deg) scale(' +
			(scale === undefined ? 1 : scale).toFixed(3) +
			(scaleY === undefined ? '' : ', ' + scaleY.toFixed(3)) +
			')';
	}

	/** Map a point on a moving joint into its parent's coordinates.
	 * @param {number} x @param {number} y @param {number} degrees
	 * @param {number} dx @param {number} dy @param {number} [scale]
	 */
	function pointAt(x, y, degrees, dx, dy, scale) {
		var angle = (degrees * Math.PI) / 180;
		var cos = Math.cos(angle) * (scale === undefined ? 1 : scale);
		var sin = Math.sin(angle) * (scale === undefined ? 1 : scale);
		return { x: x + (dx * cos - dy * sin), y: y + (dx * sin + dy * cos) };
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
		standAt: standAt,
		moveTo: moveTo,
		setOpacity: setOpacity,
		pointAt: pointAt
	};
	// Private to the scripts in this folder. Pages use BS.components.scene.
	// The other scene scripts add the drawings and playback helpers.
	BS.scene = /** @type {SceneBS['scene']} */ ({
		motion: motion,
		width: 960,
		height: 540,
		margin: 24,
		maxSteps: 12
	});
})(window);
