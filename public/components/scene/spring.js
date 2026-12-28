// @ts-check
/** @typedef {{shadow:Piece, coat:Piece, tail:Piece, head:Piece, eye:Piece, pupil:Piece, happy:Piece, mouth:Piece, ear:Piece, knot:Piece, scarf:Piece, bell:Piece, legs:Piece[], hoof:Piece}} LambPieces */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;
	var pulse = m.pulse;
	var pi = Math.PI;
	var ink = '#582f39';
	var cocoa = '#824139';

	/** @param {Paint} paint */
	BS.scene.lambPieces = function (paint) {
		var shadow = paint(168, 24, 84, 12, function (b) {
			b.dot(0, 0, 82, 11, '#30592c');
		});
		var coat = paint(152, 127, 78, 63, function (b) {
			var p = b.path;
			p(
				'M-65-10Q-72-30-54-35Q-52-51-32-49Q-20-62-5-52Q14-62 29-48Q50-50 52-32Q72-26 64-5Q76 12 59 24Q60 44 38 43Q25 60 7 50Q-7 62-25 50Q-43 57-50 40Q-69 40-66 22Q-82 6-65-10Z',
				b.wash(-50, 55, ['#fffbea', '#fff7de', '#ffe5bc', '#efb57e']),
				cocoa,
				3.7
			);
			p(
				'M-62-12Q-67-30-50-33Q-47-49-30-44Q-19-58-5-48Q15-58 26-42Q50-44 48-24Q68-17 58 0Q60 21 40 16Q40 32 20 31Q10 48-10 35Q-27 46-33 29Q-52 34-51 17Q-70 12-62-12',
				'#fff9e3'
			);
			p(
				'M-48-12Q-54-24-40-26M-21-35Q-14-43-4-36M-41 7Q-40 22-28 16Q-23 12-28 8M-16 0Q-17-13-4-8M-14 25Q-5 33 1 23M20 37Q31 38 31 29M-49 30Q-57 31-57 23',
				null,
				'#ebc395',
				3.2
			);
			p(
				'M-57-21Q-54-31-47-30M-30-36Q-18-51-10-43M-52 7Q-51 0-43 0M-10-19Q-7-29 4-25',
				null,
				'#fff',
				4.4
			);
			b.dot(-30, -13, 1.7, 2, '#eed3ad');
			b.dot(-24, -15, 1.3, 1.2, '#eed3ad');
		});
		var tail = paint(42, 44, 37, 29, function (b) {
			b.path(
				'M0-11Q-12-29-28-25Q-41-21-29-9Q-36 3-20 1Q-14 13-2 7',
				b.wash(-20, 7, ['#fffdeb', '#ffdfac']),
				cocoa,
				3.2
			);
		});
		var head = paint(123, 118, 57, 70, function (b) {
			var p = b.path;
			p('M3-33Q28-61 52-51Q59-35 27-21Z', '#974839', ink, 3);
			p(
				'M-35-13C-40-54 28-62 38-20Q40-12 52-6Q67 5 55 23Q45 42 15 38Q-26 38-35-13Z',
				b.wash(-42, 36, ['#763737', '#a85539', '#ce7946']),
				ink,
				3.8
			);
			p(
				'M18-33Q25-32 30-25Q27-11 39-6C60-5 62 16 47 27C31 40 7 33 4 19Q0 9 11 3Q23-4 18-33Z',
				'#ffdfae'
			);
			p('M23-11Q30-4 38-4Q55-4 55 11Q53 27 31 29Q11 30 7 18Q6 10 14 4Z', '#fff1ce');
			b.dot(-8, 10, 11, 6.5, '#f68979');
			p('M-15 11l2-4m4 5l2-4m4 4l2-3', null, '#ffd39b', 1.8);
			p('M41 2Q45-3 54 0Q60 6 50 11Q42 11 41 2Z', ink);
			b.dot(46, 2.8, 2.6, 1.5, '#bb7771');
			p('M49 10Q41 24 30 15', null, ink, 3.3);
			p('M-10-23Q-4-30 5-27', null, '#562d33', 3);
			p(
				'M-36-20Q-52-35-33-43Q-27-60-9-55Q0-71 18-57Q38-61 40-46Q50-28 28-26Q16-15 6-25Q-3-15-16-24Q-28-13-36-20Z',
				b.wash(-56, -16, ['#fffdeb', '#fff1cf', '#f5c78d']),
				cocoa,
				3.4
			);
			p('M-32-37Q-29-46-21-42M-9-43Q-9-52 1-50Q10-46 4-40M21-31Q31-30 30-38', null, '#e6b48a', 2.7);
		});
		var eye = paint(31, 34, 15, 17, function (b) {
			b.dot(0, 0, 13.8, 15, ink);
			b.dot(0, 0.5, 12.1, 12.9, '#fffdeb');
		});
		var pupil = paint(24, 28, 12, 14, function (b) {
			b.dot(0, 0, 10, 12, '#2b2435');
			b.dot(1, 6, 6, 4, '#7d4a3d');
			b.dot(3, -5, 4.5, 4.5, 'white');
			b.dot(-4, 3, 1.9, 1.9, '#fff8ce');
		});
		var happy = paint(32, 19, 16, 10, function (b) {
			b.path('M-11 4Q0-12 11 4', null, ink, 5);
		});
		var mouth = paint(28, 22, 14, 6, function (b) {
			b.path('M-11-3Q-2 3 10-3Q6 15-5 11Q-10 9-11-3Z', ink);
			b.path('M-7 7Q-4 3 3 7Q-1 13-7 7', '#ff8378');
		});
		var ear = paint(57, 42, 49, 19, function (b) {
			b.path('M4-6Q-21-26-46-5Q-40 11-20 15Q-10 16 3 5', cocoa, ink, 3.4);
			b.path('M-7-1Q-24-14-39-4Q-28 13-12 9Z', '#f78c73');
			b.path('M-8-9Q-23-17-33-10', null, '#e88354', 2.5);
		});
		var knot = paint(70, 41, 36, 20, function (b) {
			b.path('M-33-6Q-7 6 29-13Q37-6 31 6Q-2 27-33 9Z', '#df363a', '#862e37', 3.5);
			b.path('M-31-2Q-6 9 30-9', null, '#ff7451', 4);
			b.path('M-24 6l6-2 5 5 5-5 6 4 5-6 6 3 4-7 6 2 3-6', null, '#fff2ac', 2.6);
		});
		var scarf = paint(76, 42, 71, 24, function (b) {
			b.path('M2-7C-18-22-34 1-66-14L-56-1L-68 8C-42 23-19-3 2 10Z', '#ee4643', '#96313a', 3.2);
			b.path('M-46-6l-3 16M-39-6l-3 15', null, '#ffebaf', 3.5);
			b.path('M-35-5Q-16-12-9-7', null, '#ff8552', 3);
		});
		var bell = paint(29, 30, 14, 3, function (b) {
			b.dot(0, 21, 4, 4, ink);
			b.path(
				'M-11 18Q-7 15-8 9Q-8 1 0 1Q8 1 8 10Q8 16 11 18L11 21H-11Z',
				'#ffb42c',
				'#77372d',
				2.6
			);
			b.path('M-5 11Q-5 5 0 5M-7 17H3', null, '#fff2a5', 2.8);
		});
		/** @param {boolean} near */
		function limb(near) {
			return paint(24, 39, 12, 11, function (b) {
				b.path(
					'M-9 0Q-9-10 0-9Q9-10 9 0L7 19Q7 25 0 25Q-8 25-8 19Z',
					near ? '#b5623e' : '#784039',
					ink,
					2.8
				);
				if (near) b.path('M4-2V10', null, '#dd8956', 2);
			});
		}
		var legs = [limb(false), limb(true)];
		var hoof = paint(26, 14, 10, 4, function (b) {
			b.path('M-8 0L7-1Q15 2 13 8H-8Z', '#3e2b38', ink, 2.3);
		});

		return {
			shadow: shadow,
			coat: coat,
			tail: tail,
			head: head,
			eye: eye,
			pupil: pupil,
			happy: happy,
			mouth: mouth,
			ear: ear,
			knot: knot,
			scarf: scarf,
			bell: bell,
			legs: legs,
			hoof: hoof
		};
	};

	/** @param {Paint} paint */
	BS.scene.springLamb = function (paint) {
		var art = BS.scene.lambPieces(paint);
		// Each bound travels only while airborne. The last, longer jump has its own
		// anticipation and landing. The torso and each hoof share this one clock.
		/** @param {Stamp} put @param {number} time @param {number} pan @param {number} zoom */
		function draw(put, time, pan, zoom) {
			var t = time / 1000;
			var x = 180;
			var flight = m.between(time, 4350, 6050);
			var run = 0;
			if (time < 3400) {
				run = 2 * m.between(time, 1700, 3300);
				x += 127.5 * (Math.floor(run) + m.part(run % 1, 0.14, 0.72));
			} else if (time < 6600) x = 435 + 410 * flight;
			else {
				run = m.between(time, 6600, 7550);
				x = 845 + 78 * m.part(run, 0.14, 0.72);
			}
			var cycle = run % 1;
			var bound = m.part(cycle, 0.14, 0.72);
			var hop = 4 * bound * (1 - bound);
			var jump = 4 * flight * (1 - flight);
			var push = pulse(time, 3820, 4200, 4430);
			var land = pulse(time, 6050, 6230, 6600);
			var kneel = push + land + 0.41 * (pulse(cycle, 0, 0.095, 0.18) + pulse(cycle, 0.86, 0.91, 1));
			var lift = jump * 173 + hop * 48;
			var rise = pulse(time, 4170, 4590, 5230);
			var dive = pulse(time, 5230, 5730, 6260);
			var gather = pulse(time, 4180, 4490, 4880) + 0.56 * pulse(cycle, 0.06, 0.27, 0.52);
			var reach = pulse(time, 4500, 5250, 6040) + 0.6 * hop;
			var kick = pulse(time, 4440, 5140, 5900) + 0.58 * hop;
			var trail = pulse(time, 5300, 5870, 6160) + 0.43 * pulse(cycle, 0.54, 0.8, 0.98);
			var look = pulse(time, 340, 1220, 1850) + pulse(time, 3210, 3720, 4080);
			var call = pulse(time, 8090, 8370, 8950);
			var nod =
				-7 * look +
				14 * push -
				16 * rise +
				17 * land -
				16 * call +
				8 * pulse(time, 9020, 9290, 9670);
			var pitch = -22 * rise + 17 * dive + 5 * kneel - 8 * hop * Math.cos(pi * bound);
			var ground = 310 + 128 * zoom;
			var ox = 480 + (x - pan - 480) * zoom;
			var oy = ground - lift * zoom;
			var size = 1.24 * zoom;
			var breathe = Math.sin(3.6 * t);
			var hip = -46 + 16 * kneel;
			var chest = -78 + 17 * kneel + 1.8 * breathe;
			var squash = 1 - 0.14 * kneel + 0.035 * jump - 0.018 * breathe;
			put(
				art.shadow,
				ox,
				ground + 1,
				size * (1 - 0.45 * jump),
				0,
				0.41 - 0.29 * jump - 0.095 * hop
			);
			/** @param {Piece} art @param {number} dx @param {number} dy @param {number} degrees @param {number=} sx @param {number=} sy */
			function part(art, dx, dy, degrees, sx, sy) {
				put(
					art,
					ox + dx * size,
					oy + dy * size,
					size * (sx === undefined ? 1 : sx),
					degrees,
					1,
					size * (sy === undefined ? 1 : sy)
				);
			}
			// Two 19-unit links and an 8-unit hoof, with a shortening stride as the knees bend.
			// Opposing turns at the hip and knee keep planted feet on the turf.
			/** @param {number} side @param {boolean} front */
			function leg(side, front) {
				var root = front ? (side ? 31 : 12) : side ? -38 : -16;
				var angle = front
					? 18 * gather - (side ? 63 : 40) * reach
					: (side ? 69 : 46) * kick - 10 * trail;
				var fold = front ? 0.54 * gather : 0.5 * trail;
				var bend = ((Math.acos(((-hip - 8) / 38) * (1 - fold)) * 180) / pi) * (front ? -1 : 1);
				var knee = m.pointAt(root, hip, angle + bend, 0, 19);
				var ankle = m.pointAt(knee.x, knee.y, angle - bend, 0, 19);
				part(art.legs[side], root, hip, angle + bend);
				part(art.legs[side], knee.x, knee.y, angle - bend);
				part(art.hoof, ankle.x, ankle.y, angle);
			}
			leg(0, false);
			leg(0, true);
			leg(1, false);
			leg(1, true);
			var wag = 12 * Math.sin(12 * t) + 20 * Math.sin(23 * t) * call;
			var tailAt = m.pointAt(0, chest, pitch, -58, -9);
			part(art.tail, tailAt.x, tailAt.y, 18 + pitch + wag + 14 * jump);
			part(art.coat, 0, chest, pitch, 1 + 0.09 * kneel + 0.055 * jump, squash);
			var neck = m.pointAt(0, chest, pitch, 37, -28 + 4 * kneel);
			var wave = 7 * Math.sin(t * 5) + 14 * Math.sin(2 * pi * cycle) + 31 * jump + 18 * land;
			part(art.scarf, neck.x - 21, neck.y + 4, -25 + wave);
			part(art.knot, neck.x, neck.y + 21, 6 + pitch * 0.5);
			part(
				art.bell,
				neck.x + 16,
				neck.y + 30,
				14 * Math.sin(5 * t) + 29 * rise - 34 * dive + 28 * land
			);
			var turn = pitch * 0.4 + nod + 2 * Math.sin(t * 3);
			var hx = neck.x + 11 + 4 * look,
				hy = neck.y - 14 + 5 * look;
			part(art.head, hx, hy, turn);
			var earAt = m.pointAt(hx, hy, turn, -25, -15);
			var twitch =
				22 * (pulse(time, 990, 1130, 1240) - pulse(time, 1140, 1250, 1420)) +
				24 * pulse(time, 7950, 8080, 8240);
			part(
				art.ear,
				earAt.x,
				earAt.y,
				turn + 4 * breathe + 14 * hop + 32 * dive - 20 * rise - 25 * land + twitch
			);
			var eyeAt = m.pointAt(hx, hy, turn, 2, -8);
			if ((time > 4620 && time < 5490) || call > 0.25 || land > 0.66)
				part(art.happy, eyeAt.x, eyeAt.y, turn);
			else {
				var blink =
					1 -
					0.95 *
						(pulse(time, 850, 925, 1010) +
							pulse(time, 3860, 3920, 4000) +
							pulse(time, 9520, 9590, 9670));
				part(art.eye, eyeAt.x, eyeAt.y, turn, 1, blink);
				part(
					art.pupil,
					eyeAt.x + 2.4 - 5 * pulse(time, 7610, 7900, 8180),
					eyeAt.y + (-2 * look - 3 * rise) * blink,
					turn,
					1,
					blink
				);
			}
			if (call > 0) {
				var mouthAt = m.pointAt(hx, hy, turn, 39, 18);
				part(art.mouth, mouthAt.x, mouthAt.y, turn, 1, call);
			}
			// Return the point where the butterfly can perch, even during the nod.
			var nose = m.pointAt(hx, hy, turn, 48, -2);
			return { x: ox + nose.x * size, y: oy + nose.y * size };
		}
		return draw;
	};
})(window);
