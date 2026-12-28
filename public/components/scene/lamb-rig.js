// @ts-check
/**
 * @typedef {{root:PixiNode, pose:(time:number)=>ScenePoint, watch:(target:ScenePoint)=>void,
 * bound:(pose:LambPose,scale:number,baseY:number)=>void,
 * idle:(moment:SceneMoment, tickle:number)=>void, nose:()=>ScenePoint, anchors:()=>SceneAnchors}} LambRig
 */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;
	var pulse = m.pulse;
	var rad = Math.PI / 180;

	// The smaller bounds and the big leap share the same push, flight
	// and landing. The front hooves leave first and the back pair land last.
	var bounds = [
		{ from: 180, to: 307.5, start: 1812, end: 2388, height: 40 },
		{ from: 307.5, to: 435, start: 2612, end: 3188, height: 57 },
		{ from: 435, to: 845, start: 4350, end: 6050, height: 175 },
		{ from: 845, to: 923, start: 6840, end: 7417, height: 35 }
	];

	BS.scene.riggedLamb = function (stage, parent, art, stance) {
		var group = stage.group;
		var sprite = stage.sprite;
		var shadow = group(parent, 0, 439);
		sprite(shadow, art.shadow);
		var lamb = group(parent);
		lamb.scale.set(1.24);
		var breath = group(lamb);
		var body = group(breath);
		/** @type {PixiNode[]} */
		var feet = [];
		var tail = sprite(body, art.tail, -57, -8);
		var legs = group(body);
		// Rotate at the hip, knee and ankle. Solve for a fixed point on the
		// ground while the chest moves back and down, then fold in free flight.
		/** @param {boolean} front @param {boolean} near */
		function leg(front, near) {
			var x = (front ? 27 : -31) + (near ? 12 : -12);
			if (stance !== undefined) x = (front ? 1 : -1) * (stance - 4) * (near ? 1 : 0.36);
			var hip = group(legs, x, 34);
			var bone = art.legs[near ? 1 : 0];
			sprite(hip, bone, 0, 0, 1.12);
			var knee = group(hip, 0, 23);
			sprite(knee, bone, 0, 0, 1.12);
			var ankle = group(knee, 0, 23);
			sprite(ankle, art.hoof);
			feet.push(ankle);
			/** @param {number} phase @param {number} strength */
			return function (phase, strength) {
				var offset = near ? 0 : 0.045;
				var lift = front ? -0.1 + offset : -offset;
				var touch = front ? 1 + offset : 1.065 - offset;
				var air =
					m.ease(m.between(phase, lift, lift + 0.23)) *
					(1 - m.ease(m.between(phase, touch - 0.23, touch)));
				var dx = x - body.x - x * Math.cos(body.rotation) + 34 * Math.sin(body.rotation);
				var dy = -8 - body.y - x * Math.sin(body.rotation) - 34 * Math.cos(body.rotation);
				var onGround = Math.atan2(-dx, dy);
				var bend = Math.acos(Math.min(1, Math.sqrt(dx * dx + dy * dy) / 46));
				var reach = front ? (near ? -65 : -36) : near ? 38 : 72;
				var tuck = front ? pulse(phase, -0.09, 0.12, 0.46) : pulse(phase, 0.59, 0.84, 1.04);
				// Fold the feet under the body while they pass the nearest stones.
				if (stance !== undefined) strength *= 0.37 + 0.63 * pulse(phase, 0.04, 0.48, 0.96);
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
		sprite(scarf, art.scarf);
		var bell = sprite(scarf, art.bell, 17, 14);
		var tilt = group(neck);
		var head = group(tilt, 12, -16);
		sprite(head, art.head);
		var ear = sprite(head, art.ear, -25, -15);
		var eye = group(head, 2, -8);
		var open = group(eye);
		sprite(open, art.eye);
		var pupil = sprite(open, art.pupil, 0, 0, 0.88);
		var happy = sprite(eye, art.happy);
		var shut = sprite(eye, art.happy);
		shut.rotation = Math.PI;
		shut.visible = false;
		var smiling = false;
		var resting = 0;
		var glance = 0;
		var tailAngle = 0,
			earAngle = 0,
			bellAngle = 0;
		var jaw = group(head, 39, 18);
		sprite(jaw, art.mouth);
		var nose = { x: 51, y: -1 };
		var perch = { x: 0, y: 0 },
			gaze = { x: 0, y: 0 };

		return {
			root: lamb,
			anchors: function () {
				return {
					origin: parent.toLocal({ x: 0, y: 0 }, lamb),
					joint: parent.toLocal({ x: 0, y: 0 }, head),
					eye: parent.toLocal({ x: 0, y: 0 }, eye),
					contact: parent.toLocal({ x: 0, y: 8 }, feet[3]),
					hind: parent.toLocal({ x: 0, y: 8 }, feet[2])
				};
			},
			bound: function (p, scale, baseY) {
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
				shut.visible = (a.shut && a.peek < 0.15) || (!smiling && a.blink > 0.72 && a.peek === 0);
				happy.visible = !shut.visible && (smiling || tickle > 0.67);
				open.visible = !shut.visible && !happy.visible;
				open.scale.set(1, a.peek > 0 ? 0.58 + 0.42 * a.peek : 1 - 0.8 * a.blink);
				pupil.position.set(2, glance - 0.3);
			},
			nose: function () {
				return parent.toLocal(nose, head, perch);
			},
			pose: function (time) {
				var t = time / 1000;
				var big = time >= 3500 && time < 6600;
				var b = bounds[time < 2500 ? 0 : time < 3500 ? 1 : big ? 2 : 3];
				var phase = (time - b.start) / (b.end - b.start);
				var flight = m.part(phase, 0, 1);
				var arc = 4 * flight * (1 - flight);
				var push = big
					? pulse(time, 3760, 4180, 4350)
					: 0.43 * pulse(time, b.start - 112, b.start - 60, b.start);
				var land = big
					? pulse(time, 6050, 6220, 6550)
					: 0.38 * pulse(time, b.end, b.end + 52, b.end + 112);
				var recoil = pulse(time, 6180, 6340, 6540);
				var compress = push + land - 0.16 * recoil;
				var rise = pulse(phase, -0.075, 0.11, 0.48);
				var dive = pulse(phase, 0.51, 0.86, 1.04);
				var look = pulse(time, 550, 1380, 1810) + pulse(time, 3210, 3660, 4080);
				var call = pulse(time, 8090, 8370, 8930);
				var tickle = pulse(time, 9200, 9490, 9950);
				var breath = Math.sin(t * 3.6);
				var tiptoe = pulse(time, 7800, 8420, 8890);
				var nuzzle = pulse(time, 8810, 9230, 9590) - 0.45 * pulse(time, 9350, 9620, 10040);
				var pitch = (big ? 1 : 0.53) * (-23 * rise + 17 * dive) + 6 * push + 5 * land;
				var x = b.from + (b.to - b.from) * flight;
				lamb.position.set(x, 438 - b.height * arc);
				shadow.x = x;
				shadow.scale.set(1.16 - 0.36 * arc, 1 - 0.34 * arc);
				shadow.alpha = 0.37 - 0.24 * arc;
				body.position.set(
					-9 * push + 4 * land + 4 * nuzzle + 3 * look,
					-85 + 15 * compress + breath - 2 * tiptoe + 2 * tickle
				);
				body.rotation = pitch * rad;
				fleece.scale.set(1 + 0.09 * compress + 0.04 * arc, 1 - 0.14 * compress + 0.018 * breath);
				legs.y = 0;
				var stride = big ? 1 : 0.6;
				farHind(phase, stride);
				farFront(phase, stride);
				hind(phase, stride);
				front(phase, stride);
				tail.rotation =
					rad * (15 + 11 * Math.sin(t * 10) + 21 * Math.sin(t * 22) * call + 12 * rise);

				// The head leads the push. The ear and hanging bell catch up
				// at different times and swing past neutral on impact.
				neck.y = -27 + 5 * compress;
				scarf.rotation = rad * (3 * rise - 2 * dive + 4 * land);
				bell.rotation =
					rad *
					(9 * Math.sin(5 * t) +
						27 * rise -
						30 * dive +
						36 * land -
						19 * pulse(time, 6230, 6410, 6720));
				head.position.set(12 + 5 * look + 3 * tickle, -16 - 4 * call + 4 * compress);
				var nod =
					2 * Math.sin(3 * t) -
					10 * look +
					11 * push +
					10 * land -
					15 * call +
					7 * tickle -
					5 * nuzzle;
				nod += 4 * pulse(time, 8410, 8520, 8660) - 4 * pulse(time, 8520, 8660, 8830);
				head.rotation = rad * (nod - 0.4 * pitch);
				var flick =
					pulse(time, 940, 1100, 1240) -
					0.7 * pulse(time, 1100, 1240, 1470) +
					pulse(time, 9040, 9280, 9580) -
					0.5 * pulse(time, 9280, 9580, 9910);
				ear.rotation =
					rad * (3 * breath + 27 * flick - 20 * rise + 34 * dive - 23 * land + 12 * call);
				var blink =
					pulse(time, 810, 892, 1010) +
					pulse(time, 3820, 3900, 4020) +
					pulse(time, 7230, 7315, 7440) +
					pulse(time, 10000, 10110, 10300);
				open.visible = !(
					blink > 0.72 ||
					(big && phase > 0.14 && phase < 0.67) ||
					call > 0.25 ||
					land > 0.65 ||
					tickle > 0.6
				);
				happy.visible = !open.visible;
				open.scale.set(1, 1 - 0.96 * blink);
				eye.scale.set(1 + 0.08 * nuzzle);
				jaw.visible = call > 0;
				jaw.scale.set(1, call);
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
