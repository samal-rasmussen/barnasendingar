// @ts-check

/**
 * @typedef {{x: number, height?: number, pitch?: number, reach?: number, kick?: number,
 *   gather?: number, trail?: number, crouch?: number, ears?: number, nod?: number, tuck?: number,
 *   wag?: number, scarf?: number, call?: number, expression?: 'happy' | 'open'}} LambPose
 * @typedef {{element: HTMLElement, pose: (pose: LambPose) => void, anchors: () => SceneAnchors}} Lamb
 */
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('lamb.html');

	/** @type {SceneMotion} */
	var motion = BS.scene.motion;
	var moveTo = motion.moveTo;
	var pointAt = motion.pointAt;
	var setOpacity = motion.setOpacity;

	/** @param {number} lambScale @param {number} baseY @param {number} stance @returns {Lamb} */
	BS.scene.lamb = function (lambScale, baseY, stance) {
		var lamb = BS.templates.clone('scene-lamb');
		var refs = lamb.refs;

		/**
		 * Two equal links turn through opposite angles. Bending the knee
		 * shortens the leg without sliding the hoof along the ground.
		 * @param {HTMLElement} hip @param {number} at
		 */
		function leg(hip, at) {
			var drawing = BS.templates.clone('scene-leg');
			hip.appendChild(drawing.element);
			/** @param {number} y @param {number} angle @param {number} fold */
			return function (y, angle, fold) {
				var length = (-y - 10) * (1 - fold);
				var bend = Math.acos(length / 34) * (180 / Math.PI) * (at < 0 ? 1 : -1);
				var root = at - 0.14 * angle;
				moveTo(hip, root, y, 1, angle + bend);
				moveTo(drawing.refs.knee, 0, 0, 1, -2 * bend);
				moveTo(drawing.refs.ankle, 0, 0, 1, bend);
				return pointAt(root, y, angle, 0, length + 10);
			};
		}
		var hind = leg(refs.hind, -stance);
		var fore = leg(refs.fore, stance - 4);
		var farHind = leg(refs.farHind, -0.39 * stance);
		var farFore = leg(refs.farFore, 0.3 * stance);
		var x = 0,
			height = 0,
			headAngle = 0;
		var head = { x: 0, y: 0 };
		var front = head,
			back = head;

		/** @param {LambPose} pose */
		function bound(pose) {
			x = pose.x;
			height = pose.height || 0;
			var pitch = pose.pitch || 0;
			var reach = pose.reach || 0;
			var kick = pose.kick || 0;
			var crouch = pose.crouch || 0;
			var tuck = pose.tuck || 0;
			var ears = pose.ears || 0;
			var gather = pose.gather || 0;
			var trail = pose.trail || 0;
			var call = pose.call || 0;
			var fold = motion.ease(motion.part(tuck, 0.55, 0.45));
			var hip = -44 + 16 * crouch + 23 * tuck - 8 * fold;

			refs.lamb.classList.toggle('scene-happy', pose.expression === 'happy');
			moveTo(refs.shadow, x, baseY + 2, lambScale * (1 - 0.003 * height + 0.1 * crouch));
			setOpacity(refs.shadow, 1 - 0.005 * height);
			moveTo(refs.lamb, x, baseY - height, lambScale);
			// The front knees come up before take-off. The hocks fold on the
			// way down and only straighten after the forefeet touch.
			farHind(hip, 44 * kick - 13 * trail - 40 * fold, 0.36 * trail + 0.08 * kick);
			farFore(hip, -37 * reach + 12 * gather + 37 * fold, 0.43 * gather + 0.1 * reach);
			back = hind(hip, 68 * kick - 16 * trail - 51 * fold, 0.52 * trail);
			front = fore(hip, -63 * reach + 17 * gather + 46 * fold, 0.62 * gather);

			// Pitch about the fleece, not the ground between the hooves.
			var chest = -70 + 15 * crouch + 34 * tuck;
			moveTo(
				refs.coat,
				0,
				chest,
				1 + 0.09 * crouch + 0.05 * reach,
				pitch,
				1 - 0.13 * crouch - 0.08 * tuck
			);
			head = pointAt(
				0,
				chest,
				pitch,
				32 + 9 * reach + 7 * tuck,
				-37 + 5 * crouch + 21 * tuck - 4 * call
			);
			headAngle = (pose.nod || 0) + 0.45 * pitch + 23 * tuck;
			moveTo(refs.head, head.x, head.y, 1, headAngle);
			moveTo(refs.mouth, 35, 19, call);
			moveTo(refs.ear, -16, -15, 1, ears - 28 * tuck);
			moveTo(refs.scarf, 14, -32, 1 + 0.26 * reach, (pose.scarf || 0) + 0.22 * ears - 13 * tuck);
			moveTo(refs.tail, -53, -15, 1, 0.48 * ears - 18 * kick - 38 * tuck + (pose.wag || 0));
		}

		/** @param {ScenePoint} local */
		function onBody(local) {
			return { x: x + local.x * lambScale, y: baseY - height + local.y * lambScale };
		}
		return {
			element: lamb.element,
			pose: bound,
			anchors: function () {
				return {
					origin: { x: x, y: baseY - height },
					joint: onBody(head),
					eye: onBody(pointAt(head.x, head.y, headAngle, 8, -7)),
					contact: onBody(front),
					hind: onBody(back)
				};
			}
		};
	};
})(window);
