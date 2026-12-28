// @ts-check
/**
 * @typedef {{x:number, phase?:number, strength?:number, height?:number, pitch?:number, reach?:number,
 *   crouch?:number, ears?:number, nod?:number, tuck?:number, wag?:number, scarf?:number,
 *   call?:number, expression?:'happy'|'open'}} LambPose
 * @typedef {{root:PIXI.Container, pose:(pose:LambPose)=>void, idle:(moment:SceneMoment,tickle:number)=>void,
 *   nose:()=>PIXI.Point, watch:(target:PIXI.PointLike)=>void, anchors:()=>SceneAnchors}} Lamb
 */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;
	var pulse = m.pulse;

	BS.scene.lamb = function (stage, scale, baseY, stance) {
		var rad = window.PIXI.DEG_TO_RAD;
		var parent = stage.front;
		var art = BS.scene.lambPieces(stage.detail);
		var group = stage.group;
		var sprite = stage.sprite;
		var shadow = group(parent);
		sprite(shadow, art.shadow);
		var lamb = group(parent, 0, 0, 'lamb');
		lamb.scale.set(scale);
		var breath = group(lamb);
		var body = group(breath);
		/** @type {PIXI.Container[]} */
		var feet = [];
		var tail = sprite(body, art.tail, -57, -8);
		var legs = group(body);
		// Rotate at the hip, knee and ankle. Solve for a fixed point on the
		// ground while the chest moves back and down, then fold in free flight.
		/** @param {boolean} front @param {boolean} near */
		function leg(front, near) {
			// Keep each far leg just inside its partner, even on short strides.
			var x = (front ? 1 : -1) * stance * (near ? 1 : 0.76);
			var joint = new window.PIXI.Point(x, 32);
			var hip = group(legs, joint.x, joint.y);
			var hipPosition = new window.PIXI.Point();
			var bone = art.legs[near ? 1 : 0];
			sprite(hip, bone, 0, 0, 1.12).scale.x *= 0.8;
			var knee = group(hip, 0, 23);
			sprite(knee, bone, 0, 0, 1.12).scale.x *= 0.8;
			var ankle = group(knee, 0, 23, 'ankle');
			sprite(ankle, art.hoof).scale.x *= 0.86;
			feet.push(ankle);
			/** @param {number} phase @param {number} strength */
			return function (phase, strength) {
				var offset = near ? 0 : 0.045;
				var lift = front ? -0.1 + offset : -offset;
				var touch = front ? 1 + offset : 1.065 - offset;
				var air =
					m.ease(m.between(phase, lift, lift + 0.23)) *
					(1 - m.ease(m.between(phase, touch - 0.23, touch)));
				body.localTransform.apply(joint, hipPosition);
				var dx = x - hipPosition.x;
				var dy = -8 - hipPosition.y;
				var onGround = Math.atan2(-dx, dy);
				var bend = Math.acos(Math.min(1, Math.sqrt(dx * dx + dy * dy) / 46));
				var reach = front ? (near ? -65 : -36) : near ? 38 : 72;
				var tuck = front ? pulse(phase, -0.09, 0.12, 0.46) : pulse(phase, 0.59, 0.84, 1.04);
				// Fold the feet under the body while they pass the nearest stones.
				strength *= 0.37 + 0.63 * pulse(phase, 0.04, 0.48, 0.96);
				var swing = (reach * strength * (1 - tuck) + (front ? 24 : -17) * tuck) * rad;
				var angle = onGround * (1 - air) + swing * air;
				// The last pair is still tucked above the grass at first contact.
				var liftFoot = front
					? pulse(phase, lift, 0, 0.16)
					: pulse(phase, 0.86, 0.98, touch) + offset * 8 * pulse(phase, lift, 0.03, 0.19);
				bend = (front ? 1 : -1) * (bend * (1 - air) + (0.14 + 0.92 * tuck) * air + 0.56 * liftFoot);
				hip.rotation = angle + bend - body.rotation;
				knee.rotation = -2 * bend;
				ankle.rotation = bend - onGround * (1 - air) + air * (front ? 0.6 : 0.22);
			};
		}
		var farHind = leg(false, false),
			farFront = leg(true, false);
		var hind = leg(false, true),
			front = leg(true, true);
		var fleece = group(body);
		sprite(fleece, art.coat);
		var neck = group(body, 37, -27);
		var scarf = group(neck, -3, 25);
		sprite(scarf, art.scarf).name = 'scarf';
		var bell = sprite(scarf, art.bell, 17, 14);
		bell.name = 'bell';
		var tilt = group(neck);
		var head = group(tilt, 12, -16, 'head');
		sprite(head, art.head);
		var ear = sprite(head, art.ear, -25, -15);
		var eye = group(head, 2, -8);
		var expression = group(eye);
		// Turn the same dark stroke upside down for the sleeping lid.
		var lids = stage.frames(expression, [art.eye, art.happy, art.happy]);
		lids.name = 'eyelids';
		var pupil = sprite(expression, art.pupil, 0, 0, 0.88);
		var smiling = false;
		var resting = 0;
		var glance = 0;
		var tailAngle = 0,
			earAngle = 0,
			bellAngle = 0;
		var jaw = group(head, 39, 18);
		sprite(jaw, art.mouth);
		var nose = new window.PIXI.Point(51, -1);
		var perch = new window.PIXI.Point(),
			gaze = new window.PIXI.Point();
		var centre = new window.PIXI.Point(),
			sole = new window.PIXI.Point(0, 8);

		return {
			root: lamb,
			anchors: function () {
				return {
					origin: parent.toLocal(centre, lamb),
					joint: parent.toLocal(centre, head),
					eye: parent.toLocal(centre, eye),
					contact: parent.toLocal(sole, feet[3]),
					hind: parent.toLocal(sole, feet[2])
				};
			},
			pose: function (p) {
				var height = p.height || 0;
				var lift = height / (153 * scale);
				var compress = p.crouch || 0;
				var pitch = p.pitch || 0;
				var call = p.call || 0;
				var tuck = p.tuck || 0;
				var phase = p.phase === undefined ? -1 : p.phase;
				var strength = p.strength === undefined ? 1 : p.strength;
				var fold = m.ease(m.part(tuck, 0.2, 0.8));
				lamb.position.set(p.x, baseY - height);
				lamb.scale.set(scale);
				shadow.position.set(p.x, baseY + 2);
				shadow.scale.set(scale * (1 - 0.38 * lift), scale * (1 - 0.29 * lift));
				shadow.alpha = 0.39 - 0.29 * lift;
				body.position.set(-6 * compress, -85 + 14 * compress + 34 * tuck);
				body.rotation = pitch * rad;
				// The four legs need this pose before Pixi renders the tree.
				body.transform.updateLocalTransform();
				fleece.scale.set(
					1 + 0.087 * compress + 0.04 * lift + 0.055 * tuck,
					1 - 0.14 * compress - 0.085 * tuck
				);
				// Draw the last curl of each folded knee up under the fleece at bedtime.
				legs.y = -8 * m.ease(m.part(tuck, 0.77, 0.23));
				farHind(phase, strength);
				farFront(phase, strength);
				hind(phase, strength);
				front(phase, strength);
				neck.position.set(37 - 4 * fold, -27 + 5 * compress + 15 * tuck);
				head.position.set(12 + 5 * (p.reach || 0), -16 - 4 * call + 4 * compress + 13 * tuck);
				head.rotation = rad * ((p.nod || 0) - 0.4 * pitch + 26 * tuck);
				tailAngle = rad * (14 + (p.wag || 0) - 32 * tuck + 9 * lift);
				scarf.rotation = rad * (0.1 * (p.scarf || 0) + 9 * tuck);
				bellAngle = rad * (-pitch * 1.12 + 13 * compress + 12 * fold);
				earAngle = rad * ((p.ears || 0) - 28 * tuck + 8 * call);
				resting = tuck;
				// Look down to judge the wall, then toward the landing as the body tips.
				glance = 1.9 * Math.sin(rad * ((p.nod || 0) * 3 + pitch * 2));
				smiling = p.expression === 'happy' || call > 0.3 || compress > 0.74;
				jaw.visible = call > 0;
				jaw.scale.set(1, call);
			},
			idle: function (a, tickle) {
				var t = a.seconds;
				var awake = 1 - resting;
				var air = awake * Math.sin(t * 4.3);
				breath.scale.set(1 + 0.018 * a.breath, 1 + 0.046 * a.breath);
				tilt.rotation = rad * (5 * tickle - 9 * a.peek + 1.1 * air);
				tilt.position.set(3 * tickle, 2 * tickle - 5 * a.peek);
				tail.rotation = tailAngle + rad * (9 * awake * Math.sin(t * 8) + 4 * tickle);
				bell.rotation = bellAngle + rad * (6 * air - 5 * tickle);
				ear.rotation = earAngle + rad * (3 * air + 13 * tickle);
				var shut = (a.shut && a.peek < 0.15) || (!smiling && a.blink > 0.72 && a.peek === 0);
				lids.gotoAndStop(shut ? 1 : smiling || tickle > 0.67 ? 2 : 0);
				lids.rotation = shut ? Math.PI : 0;
				pupil.visible = lids.currentFrame === 0;
				expression.scale.y = !pupil.visible
					? 1
					: a.peek > 0
						? 0.58 + 0.42 * a.peek
						: 1 - 0.8 * a.blink;
				pupil.position.set(2, glance - 0.3);
			},
			nose: function () {
				return parent.toLocal(nose, head, perch);
			},
			watch: function (target) {
				// Look in the butterfly's direction in the tilted head's coordinates.
				eye.toLocal(target, parent, gaze);
				var distance = Math.max(1, Math.sqrt(gaze.x * gaze.x + gaze.y * gaze.y));
				pupil.position.set((3.2 * gaze.x) / distance, (2.4 * gaze.y) / distance);
			}
		};
	};
})(window);
