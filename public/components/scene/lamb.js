// @ts-check

/**
 * @typedef {{x: number, height?: number, pitch?: number, reach?: number, kick?: number,
 *   crouch?: number, ears?: number, nod?: number, tuck?: number, wag?: number, expression?: 'happy' | 'open'}} LambPose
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
		[refs.farHind, refs.farFore, refs.hind, refs.fore].forEach(function (leg) {
			leg.appendChild(BS.templates.clone('scene-leg').element);
		});

		var x = 0,
			height = 0,
			pitch = 0,
			tuck = 0,
			hip = 0,
			fold = 0,
			kick = 0,
			reach = 0;
		var headX = 0,
			headY = 0,
			headAngle = 0;
		/**
		 * The feet stay on the turf through the crouch. In the air the
		 * forelegs reach first, then the hind legs kick out behind.
		 *
		 * @param {LambPose} pose
		 */
		function bound(pose) {
			x = pose.x;
			refs.lamb.classList.toggle('scene-happy', pose.expression === 'happy');
			height = pose.height || 0;
			pitch = pose.pitch || 0;
			reach = pose.reach || 0;
			kick = pose.kick || 0;
			var crouch = pose.crouch || 0;
			tuck = pose.tuck || 0;
			var ears = pose.ears || 0;
			hip = -43 + 17 * crouch + 43 * tuck;
			fold = Math.max(0, -hip / 43);
			moveTo(refs.shadow, x, baseY + 2, lambScale * (1 - 0.003 * height));
			setOpacity(refs.shadow, 1 - 0.005 * height);
			moveTo(refs.lamb, x, baseY - height, lambScale, pitch);
			moveTo(refs.farHind, -0.49 * stance, hip, 0.9, 46 * kick + 56 * tuck, fold);
			moveTo(refs.hind, -stance - 7 * kick, hip, 1, 72 * kick + 64 * tuck, fold);
			moveTo(refs.farFore, 0.34 * stance, hip, 0.9, -44 * reach - 56 * tuck, fold);
			moveTo(refs.fore, stance - 4, hip, 1, -69 * reach - 64 * tuck, fold);
			moveTo(
				refs.coat,
				0,
				-70 + 14 * crouch + 34 * tuck,
				1 + 0.08 * crouch,
				0,
				1 - 0.09 * crouch - 0.08 * tuck
			);

			headX = 32 + 6 * reach + 7 * tuck;
			headY = -107 + 19 * crouch + 53 * tuck;
			headAngle = (pose.nod || 0) - 0.5 * pitch + 18 * tuck;
			moveTo(refs.head, headX, headY, 1, headAngle);
			moveTo(refs.ear, -16, -15, 1, ears - 25 * tuck);
			moveTo(refs.scarf, 14, -32, 1, 19 * reach + ears * 0.45);
			moveTo(refs.tail, -53, -15, 1, 0.7 * ears - 18 * kick - 38 * tuck + (pose.wag || 0));
		}

		/** @param {ScenePoint} local */
		function onBody(local) {
			return pointAt(x, baseY - height, pitch, local.x, local.y, lambScale);
		}
		return {
			element: lamb.element,
			pose: bound,
			anchors: function () {
				// The hoof is 43 units below its hip with the leg fully extended.
				return {
					origin: { x: x, y: baseY - height },
					joint: onBody({ x: headX, y: headY }),
					eye: onBody(pointAt(headX, headY, headAngle, 8, -7)),
					contact: onBody(pointAt(stance - 4, hip, -69 * reach - 64 * tuck, 0, 43 * fold)),
					hind: onBody(pointAt(-stance - 7 * kick, hip, 72 * kick + 64 * tuck, 0, 43 * fold))
				};
			}
		};
	};
})(window);
