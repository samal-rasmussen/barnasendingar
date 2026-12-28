// @ts-check

/**
 * @typedef {{x: number, y: number, flight?: number, wing?: number, nod?: number, swing?: number,
 *   stepsLeft?: number, squash?: number, full?: number, gape?: number, tuck?: number,
 *   spread?: number, wrist?: number, reach?: number, gaze?: number, lean?: number, gulp?: number,
 *   catchLeft?: number, expression?: 'happy' | 'open'}} PuffinPose
 * @typedef {{root:SceneLayer, head:SceneLayer, farFoot:SceneLayer, foot:SceneLayer, wing:SceneLayer, farWing:SceneLayer, primaries:SceneLayer, body:SceneLayer, gaze:SceneLayer, jaw:SceneLayer, catch:SceneLayer}} PuffinParts
 * @typedef {{element?: HTMLElement, stride: number, pose: (pose: PuffinPose) => void, bill: () => ScenePoint, anchors: () => SceneAnchors}} Puffin
 */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	BS.load('puffin.html');

	var motion = BS.scene.motion;
	var pointAt = motion.pointAt;
	var moveTo = motion.moveTo;
	var setOpacity = motion.setOpacity;

	/** @param {number} scale @returns {Puffin} */
	BS.scene.puffin = function (scale) {
		var bird = BS.templates.clone('scene-puffin');
		var r = bird.refs;
		var puffin = BS.scene.posePuffin(
			scale,
			{
				root: bird.element,
				head: r.head,
				farFoot: r.farFoot,
				foot: r.foot,
				wing: r.wing,
				farWing: r.farWing,
				primaries: r.primaries,
				body: r.body,
				gaze: r.gaze,
				jaw: r.jaw,
				catch: r.catch
			},
			function (happy) {
				bird.element.classList.toggle('scene-happy', happy);
			}
		);
		puffin.element = bird.element;
		return puffin;
	};

	BS.scene.posePuffin = function (scale, refs, smile) {
		var stride = 32;
		var x = 0,
			y = 0,
			neckX = 0,
			neckY = 0,
			gaze = 0,
			nod = 0;
		// Keep the joint coordinates from the pose. The fish and inspection
		// guides can follow the head without reading layout during a frame.
		/** @param {number} dx @param {number} dy */
		function onHead(dx, dy) {
			var local = pointAt(neckX, neckY, nod, dx, dy);
			return { x: x + local.x * scale, y: y + local.y * scale };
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
			moveTo(refs.root, x, y, scale);
			smile(pose.expression === 'happy');
			var flight = pose.flight || 0;
			var spread = pose.spread || 0;
			var reach = pose.reach || 0;
			var lean = pose.lean || 0;
			var gulp = pose.gulp || 0;
			var squash = pose.squash || 0;
			var full = pose.full || 0;
			nod = pose.nod || 0;
			gaze = pose.gaze || 0;
			var tuck = pose.tuck || 0;
			var chestY = -54 + 30 * squash - 5 * full + 9 * tuck;
			neckX = 6 + 48 * flight + 10 * full - 8 * tuck + 15 * lean;
			neckY = -96 + 34 * flight + 78 * squash - 10 * full + 14 * tuck - 6 * lean;
			var wing = pose.wing || 0;
			if (pose.stepsLeft) {
				// One foot stays on the grass as the body goes past it.
				// The other travels two strides, passing under the belly.
				var phase = pose.stepsLeft % 2;
				var step = phase % 1;
				var lift = Math.sin(Math.PI * step);
				chestY -= 10 * lift;
				neckY -= 4 * lift;
				var swingFoot = stride * (step - 2 * motion.ease(step));
				var planted = stride * step;
				var far = phase < 1;
				moveTo(
					refs.farFoot,
					15 + (far ? swingFoot : planted - stride),
					-13 - (far ? 12 * lift : 0),
					0.94,
					far ? -19 * lift : 0
				);
				moveTo(
					refs.foot,
					-18 + (far ? planted : stride + swingFoot),
					-13 - (far ? 0 : 12 * lift),
					1,
					far ? 0 : -19 * lift
				);
			} else {
				moveTo(
					refs.farFoot,
					15 - 71 * flight + 19 * reach,
					-13 - 9 * tuck - 18 * flight + 7 * reach,
					0.94,
					155 * flight - 18 * reach
				);
				moveTo(
					refs.foot,
					-18 - 32 * flight + 24 * reach,
					-13 - 9 * tuck - 10 * flight + 3 * reach,
					1,
					139 * flight - 24 * reach
				);
			}
			moveTo(
				refs.body,
				5 * full + 6 * lean + 3 * gulp,
				chestY - 2 * flight,
				1 + 0.46 * full + 0.34 * squash + 0.1 * gulp - 0.16 * flight,
				78 * flight + 8 * lean,
				1 - squash + 0.09 * full + 0.12 * flight
			);
			moveTo(refs.farWing, 18, chestY - 16, 1.42 * spread, wing + 22);
			moveTo(
				refs.wing,
				-14 - 10 * full + 12 * flight,
				chestY - 15 + 8 * squash,
				0.87 + 0.22 * spread + 0.08 * full,
				wing - 6 + 7 * tuck
			);
			moveTo(refs.primaries, -27, 25, spread * (0.76 + 0.24 * flight), pose.wrist || 0);
			moveTo(refs.head, neckX, neckY, 1, nod);
			moveTo(refs.gaze, 1.6 * Math.abs(gaze), 3 * gaze);
			moveTo(refs.jaw, 36, -7, 1, 32 * (pose.gape || 0));
			var left = pose.catchLeft === undefined ? 1 : pose.catchLeft;
			var swing = pose.swing || 0;
			var grip = pointAt(60, -3, swing, 0, 35 * (1 - left));
			moveTo(refs.catch, grip.x, grip.y, left, swing);
			setOpacity(refs.catch, Math.min(1, 4 * left));
		}
		return {
			stride: stride * scale,
			pose: poseBird,
			bill: bill,
			anchors: function () {
				return {
					origin: { x: x, y: y },
					joint: onHead(0, 0),
					eye: onHead(15 + 1.6 * Math.abs(gaze), -18 + 3 * gaze),
					contact: bill()
				};
			}
		};
	};
})(window);
