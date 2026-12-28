// @ts-check

/**
 * @typedef {{x: number, y: number, pitch?: number, flight?: number, wing?: number, nod?: number, swing?: number,
 *   stride?: number, squash?: number, full?: number, gape?: number, tuck?: number,
 *   catchLeft?: number, expression?: 'happy' | 'open'}} PuffinPose
 * @typedef {{element: HTMLElement, pose: (pose: PuffinPose) => void, bill: () => ScenePoint, anchors: () => SceneAnchors}} Puffin
 */
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('puffin.html');

	/** @type {SceneMotion} */
	var motion = BS.scene.motion;
	var pointAt = motion.pointAt;
	var moveTo = motion.moveTo;
	var setOpacity = motion.setOpacity;

	/** @param {number} scale @returns {Puffin} */
	BS.scene.puffin = function (scale) {
		var bird = BS.templates.clone('scene-puffin');
		var refs = bird.refs;
		var x = 0,
			y = 0,
			pitch = 0,
			neckX = 0,
			neckY = 0,
			nod = 0;
		// Keep the joint coordinates from the pose. The fish and inspection
		// guides can follow the head without reading layout during a frame.
		/** @param {number} dx @param {number} dy */
		function onHead(dx, dy) {
			var local = pointAt(neckX, neckY, nod, dx, dy);
			return pointAt(x, y, pitch, local.x, local.y, scale);
		}

		function bill() {
			return onHead(68, 0);
		}

		/**
		 * The bird pivots about the chest. Its head and feet travel in opposite
		 * directions as it levels out. The bill hinges just below the cheek.
		 * @param {PuffinPose} pose
		 */
		function poseBird(pose) {
			x = pose.x;
			y = pose.y;
			pitch = pose.pitch || 0;
			moveTo(bird.element, x, y, scale, pitch);
			bird.element.classList.toggle('scene-happy', pose.expression === 'happy');
			var flight = pose.flight || 0;
			var squash = pose.squash || 0;
			var full = pose.full || 0;
			var stride = pose.stride || 0;
			nod = pose.nod || 0;
			var tuck = pose.tuck || 0;
			var chestY = -54 + 30 * squash - 5 * full + 9 * tuck;
			neckX = 6 + 40 * flight + 10 * full - 8 * tuck;
			neckY = -96 + 34 * flight + 78 * squash - 10 * full + 14 * tuck;
			var wing = pose.wing || 0;
			moveTo(
				refs.farFoot,
				15 - 56 * flight + 7 * stride,
				-13 - 9 * tuck - 16 * flight - 8 * Math.max(0, stride),
				0.94,
				66 * flight - 20 * stride
			);
			moveTo(
				refs.foot,
				-18 - 35 * flight - 9 * stride,
				-13 - 9 * tuck - 20 * flight + 8 * Math.min(0, stride),
				1,
				58 * flight + 20 * stride
			);
			moveTo(
				refs.body,
				5 * full,
				chestY,
				1 + 0.46 * full + 0.34 * squash,
				53 * flight,
				1 - squash + 0.09 * full - 0.14 * flight
			);
			moveTo(refs.farWing, 14, chestY - 12, 0.9 * flight, wing + 12);
			moveTo(
				refs.wing,
				-14 - 10 * full,
				chestY - 15 + 8 * squash,
				0.87 + 0.33 * flight + 0.08 * full,
				wing - 6 + 7 * tuck
			);
			moveTo(refs.head, neckX, neckY, 1, nod);
			moveTo(refs.jaw, 36, -7, 1, 32 * (pose.gape || 0));
			moveTo(refs.catch, 60, -3, 1, pose.swing || 0);

			setOpacity(refs.catch, pose.catchLeft === undefined ? 1 : pose.catchLeft);
		}
		return {
			element: bird.element,
			pose: poseBird,
			bill: bill,
			anchors: function () {
				return {
					origin: { x: x, y: y },
					joint: onHead(0, 0),
					eye: onHead(15, -18),
					contact: bill()
				};
			}
		};
	};
})(window);
