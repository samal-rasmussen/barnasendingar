// @ts-check
/** @typedef {{shadow:Piece, coat:Piece, tail:Piece, head:Piece, eye:Piece, pupil:Piece, happy:Piece, mouth:Piece, ear:Piece, scarf:Piece, bell:Piece, legs:Piece[], hoof:Piece}} LambPieces */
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
			var fleece =
				'M-65-10Q-72-30-54-35Q-52-51-32-49Q-20-62-5-52Q14-62 29-48Q50-50 52-32Q72-26 64-5Q76 12 59 24Q60 44 38 43Q25 60 7 50Q-7 62-25 50Q-43 57-50 40Q-69 40-66 22Q-82 6-65-10Z';
			p(fleece, b.wash(-50, 55, ['#fffbea', '#fff7de', '#ffe5bc', '#efb57e']));
			p(
				'M-62-12Q-67-30-50-33Q-47-49-30-44Q-19-58-5-48Q15-58 26-42Q50-44 48-24Q68-17 58 0Q60 21 40 16Q40 32 20 31Q10 48-10 35Q-27 46-33 29Q-52 34-51 17Q-70 12-62-12',
				'#fff9e3'
			);
			p(
				'M-39 14Q-38 23-29 20M-12 26Q-3 34 3 24M20 37Q31 38 31 29M-49 30Q-57 31-57 23',
				null,
				'#ebc395',
				3.2
			);
			p('M-34 28Q-31 32-25 29', null, '#fff', 4.4);
			// A piebald saddle. Follow the silhouette of the locks at the back,
			// then break up the edge of the dark fleece as it meets the flank.
			p(
				'M-65-10Q-72-30-54-35Q-52-51-32-49Q-20-62-5-52Q-14-45-9-36Q-4-20-18-17Q-16-3-29-1Q-38 2-38 13Q-44 23-55 19Q-54 30-66 25L-66 22Q-82 6-65-10Z',
				b.wash(-48, 26, ['#866052', '#63454a', '#483945'])
			);
			p(
				'M-63-13Q-67-28-51-32Q-48-49-30-46Q-21-56-10-51Q-20-49-23-40Q-36-44-42-27Q-56-24-63-13',
				'#a77a60'
			);
			p(
				'M-48-14Q-54-23-40-25M-33-33Q-24-38-22-29M-66 7Q-64 1-58 1M-53 4Q-50 12-43 6',
				null,
				'#9a6c59',
				3.2
			);
			p('M-22-3Q-15-8-9-1Q-2 1-6 9Q-10 17-18 13Q-28 15-28 6Q-29 0-22-3Z', '#745052');
			p('M-24 6Q-25 1-20 1', null, '#ac7760', 2.5);
			p(fleece, null, cocoa, 3.7);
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
			p('M4-32Q31-62 52-51Q57-33 25-20Z', '#59404a', ink, 3.2);
			// A dark wool hood around a cream blaze. Keep the far cheek,
			// chin and jaw together as the lamb raises its nose.
			p(
				'M-36-19Q-39-42-12-47Q28-57 38-21Q40-12 52-6Q67 5 55 23Q46 40 19 38Q9 44-1 38Q-14 42-19 31Q-35 32-34 18Q-46 13-38 1Q-45-10-36-19Z',
				b.wash(-29, 38, ['#fffbec', '#fff3d5', '#ebc198']),
				ink,
				3.8
			);
			p(
				'M-34-20L14-35Q8-29 11-23Q-4-26-8-18Q-16-17-14-8Q-9 0-17 5Q-25 11-20 18Q-27 19-27 24Q-34 21-31 16Q-42 12-35 1Q-42-7-34-20Z',
				'#63444a'
			);
			p('M29-28Q35-25 37-15L43-10Q33-9 30-15Q26-23 20-24Z', '#79534e');
			p(
				'M-16 20Q-11 25-7 21Q-2 30 6 27Q10 36 24 36Q10 42 0 35Q-9 38-14 30Q-19 28-16 20Z',
				'#ffe9c5'
			);
			p('M21-11Q30-5 38-5Q55-4 55 11Q53 29 31 31Q14 32 7 22Q4 14 12 7Z', '#fff9e8');
			p('M-1 21Q2 26 8 24M-16 25Q-14 30-8 30M-29 9Q-33 4-27 1', null, '#d3a586', 2.1);
			b.dot(-8, 11, 10.5, 6.1, '#ff9b83');
			p('M-15 12l2-4m4 5l2-4m4 4l2-3', null, '#ffdbb4', 1.8);
			p('M41 2Q45-3 54 0Q60 6 50 11Q42 11 41 2Z', ink);
			b.dot(46, 2.8, 2.6, 1.5, '#bb7771');
			p('M49 10Q41 24 30 15', null, ink, 3.3);
			p('M-9-24Q-4-29 5-27', null, ink, 3);
			var forelock =
				'M-36-20Q-51-32-36-41Q-34-55-17-53Q-7-66 7-58Q24-66 31-54Q47-52 42-37Q48-26 33-26Q25-17 15-25Q4-18-4-25Q-12-16-23-22Q-31-14-36-20Z';
			p(forelock, b.wash(-56, -16, ['#fffdeb', '#fff1cf', '#f5c78d']));
			p('M-36-20Q-51-32-36-41Q-34-55-17-53Q-22-47-20-40Q-12-36-17-29Q-22-22-30-25Z', '#79514b');
			p(forelock, null, cocoa, 3.4);
			p('M-31-39Q-27-47-22-46', null, '#ad7960', 2.8);
			p('M-11-39Q-11-49 0-49Q9-45 4-39M18-31Q27-27 31-37', null, '#e6b48a', 2.7);
			p('M10-52Q16-57 22-53', null, '#ffffff', 3.9);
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
			b.path('M4-6Q-21-26-46-5Q-40 11-20 15Q-10 16 3 5', '#65434a', ink, 3.4);
			b.path('M-7-1Q-24-14-39-4Q-28 13-12 9Z', '#f78c73');
			b.path('M-8-9Q-23-17-33-10', null, '#ae795f', 2.5);
		});
		// The ends are tucked inside the neck warmer. The cream stars
		// are knit in short rows that turn with the curve of the band.
		var scarf = paint(80, 51, 40, 30, function (b) {
			b.path(
				'M-35-6Q-37-21-23-27L28-23Q38-21 36-11L34 3Q33 7 27 10Q1 25-28 10Q-35 7-35-6Z',
				b.wash(-16, 17, ['#a62938', '#d6373a', '#ed5143', '#b02938']),
				'#802c39',
				3.4
			);
			b.path('M-30-16Q-10-4 32-13M-30 4Q-6 18 30 6', null, '#ff8760', 2.2);
			var star = [
				'000010000',
				'011010110',
				'011111110',
				'001101100',
				'111000111',
				'001101100',
				'011111110',
				'011010110',
				'000010000'
			];
			var ctx = b.ctx;
			ctx.fillStyle = '#fff3c8';
			for (var i = -2; i <= 2; i++) {
				var x = i * 12;
				ctx.save();
				ctx.translate(x, 3 - x * x * 0.008);
				ctx.rotate(-0.016 * x);
				if (i % 2) {
					b.path('M0-3L2.6 0L0 3L-2.6 0Z M0-8L2-6L0-4L-2-6Z M0 8L2 6L0 4L-2 6Z', '#fff3c8');
				} else {
					for (var row = 0; row < star.length; row++)
						for (var col = 0; col < star[row].length; col++)
							if (star[row].charAt(col) === '1')
								ctx.fillRect((col - 4.5) * 1.77, (row - 4.5) * 1.54, 1.84, 1.61);
				}
				ctx.restore();
			}
			b.path('M12 10L13 16Q17 19 21 14L20 8Z', '#8d3940', ink, 2);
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
			return paint(30, 42, 15, 13, function (b) {
				b.path(
					'M-10 2Q-12-9-1-10Q10-11 10-1Q15 5 10 9Q12 15 8 17L7 22Q0 27-8 21L-8 18Q-14 16-11 10Q-16 5-10 2Z',
					b.wash(
						-4,
						22,
						near ? ['#f6d8b1', '#fff6dc', '#e9bd93'] : ['#704b49', '#865e53', '#563c45']
					),
					ink,
					2.7
				);
				b.path(
					'M-6 6Q-4 11 1 8Q6 11 8 6M-6 14Q-5 17-2 16',
					null,
					near ? '#e8bf93' : '#ab7b61',
					2.1
				);
				if (near) b.path('M1 3Q5-3 7 3', null, '#fffef3', 2.5);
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
			var wrap = m.pointAt(neck.x, neck.y, pitch, -3, 25);
			var loop = m.pointAt(wrap.x, wrap.y, pitch, 17, 14);
			part(art.scarf, wrap.x, wrap.y, pitch);
			part(art.bell, loop.x, loop.y, 14 * Math.sin(5 * t) + 29 * rise - 34 * dive + 28 * land);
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
