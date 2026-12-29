// @ts-check
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion,
		ease = m.ease,
		between = m.between,
		pulse = m.pulse;
	var ground = 452,
		launch = 372,
		land = 1230,
		sniffAt = 1540,
		brush = 2050,
		finish = 3600;
	var outline = '#403747';

	/** @param {PixiStage} stage */
	function hare(stage) {
		var g = stage.group,
			s = stage.sprite,
			paint = stage.detail;
		var shadow = s(
			stage.front,
			stage.paint(183, 34, 96, 17, function (b) {
				b.dot(-6, 0, 88, 14, '#24403e');
				b.dot(5, -1, 65, 9, '#253243');
			})
		);
		var root = g(stage.front, 0, 0, 'hare');
		var body = g(root);
		// A long, folded lower leg runs from the knee back to the
		// hock. It straightens behind the body on the push off.
		var shinArt = paint(34, 59, 17, 8, function (b) {
			b.path(
				'M-13-2Q-15 21-9 44L9 44Q12 21 13 0',
				b.wash(0, 42, ['#958991', '#c5bfc0', '#f1efee']),
				outline,
				2.5
			);
		});
		function hindLeg() {
			var thigh = g(body, 0, 0, 'thigh');
			var shin = g(thigh, 4, 1);
			s(shin, shinArt);
			var ankle = g(thigh, -14, 25, 'hock');
			s(ankle, hindPaw);
			s(thigh, haunch);
			return { thigh: thigh, shin: shin, ankle: ankle };
		}
		var haunch = paint(70, 76, 35, 39, function (b) {
			b.path(
				'M-24 25C-34 10-34-16-15-29C5-42 28-24 29-4Q30 9 20 21Q11 30-6 32L-10 28L-14 32Z',
				b.wash(-33, 30, ['#7c7378', '#a19899', '#c5c1bf', '#f6f3ee'])
			);
			b.path(
				'M-24 25C-34 10-34-16-15-29C5-42 28-24 29-4Q30 9 20 21Q11 30-6 32L-10 28L-14 32L-24 25',
				null,
				outline,
				2.7
			);
			b.path('M-23-10Q-14-30 4-26', null, '#e1d9ce', 3);
			b.path('M15-13l4 6m-10-1l4 5', null, '#716875', 1.9);
		});
		var hindPaw = paint(69, 34, 16, 22, function (b) {
			b.path(
				'M-10-10Q-10-16-2-16Q9-16 15-11L33-8C50-5 53 8 38 8H0Q-14 8-10-10Z',
				b.wash(-15, 8, ['#b5b2b9', '#ece9e8', '#fffdf4']),
				outline,
				2.6
			);
			b.path('M33 6Q36 1 32-3M40 6Q42 2 39-1', null, '#8b7781', 1.7);
		});
		var arm = paint(35, 76, 17, 23, function (b) {
			b.path(
				'M-11-10Q-14 18-9 41Q-1 50 8 42Q9 16 14-6Q3-16-11-10',
				// The open shoulder fades into the pale chest behind it.
				b.wash(-12, 45, ['#fffdf4', '#aaa3a9', '#e5e3e2', '#fffcf5'])
			);
			b.path('M-11-1Q-14 18-9 41Q-1 50 8 42Q9 16 13 0', null, outline, 2.7);
		});
		var toes = paint(43, 27, 14, 16, function (b) {
			b.path(
				'M-10-8Q-7-14 5-10Q26-10 25 2Q23 7 12 7H-1Q-12 7-10-8Z',
				b.wash(-11, 7, ['#e3e0df', '#fffef6']),
				outline,
				2.5
			);
			b.path('M-8-10L6-11L6-5H-8Z', '#f0eeeb');
			b.path('M12 5Q15 1 12-2M19 5Q21 2 18-1', null, '#817481', 1.5);
		});
		function foreleg() {
			var limb = g(body, 0, 0, 'foreleg');
			s(limb, arm);
			var foot = g(body, 0, 0, 'forepaw');
			s(foot, toes);
			return { limb: limb, foot: foot };
		}
		var farHind = hindLeg();
		var farFore = foreleg();
		var tail = g(body, -69, -5);
		s(
			tail,
			paint(46, 42, 35, 25, function (b) {
				b.path(
					'M5 11Q-18 18-28 5L-22 5Q-38-4-30-18L-25-13Q-19-31 1-16Q12-8 5 11Z',
					b.wash(-21, 12, ['#fffefa', '#fdfcf8', '#bbb9c6']),
					outline,
					2.6
				);
			})
		);
		var ribs = g(body);
		s(
			ribs,
			paint(154, 112, 84, 61, function (b) {
				b.path(
					'M-73 10Q-82-26-55-45Q-32-63 5-40L38-44Q70-23 58 11Q49 50-14 42Q-70 45-73 10Z',
					b.wash(-55, 42, ['#675e68', '#908589', '#b4b0b2', '#e4e1e1']),
					outline,
					3
				);
				b.path('M-54 25Q-3 34 20-18L46-30L59-9L49 19Q21 51-38 38Z', '#fffdf4');
				b.path('M-64-33Q-38-60-2-40L-17-40L-4-30Q-34-44-64-33', '#c3bbb4');
				b.path(
					'M-59-22l8-6-1 5 13-8-2 6 9-4m13 2 9 5-1-4 10 6m-5 14 9 5-2-5 7 3',
					null,
					'#e6ded5',
					2.6
				);
				b.path('M-19-24l8 5m1-11l8 4m-5 12l9 3m-24 1l7 4', null, '#6b6269', 2.3);
			})
		);
		var nearHind = hindLeg();
		var nearFore = foreleg();
		var head = g(body, 0, 0, 'head');
		var earArt = paint(46, 111, 21, 105, function (b) {
			b.path(
				'M-9 1C-14-32-31-81 1-101Q30-79 14-24Q5 13-9 1Z',
				b.wash(-94, 3, ['#645966', '#938888', '#d7ccbc']),
				outline,
				2.7
			);
			b.path(
				'M-5-12C-9-48-15-67 0-87Q18-69 5-22Z',
				b.wash(-85, -17, ['#863e48', '#e58975', '#ffd1a2'])
			);
			b.path('M-14-77Q-11-93 1-100Q17-86 17-68L9-78L10-69L1-82L-6-69L-6-78Z', '#33293a');
			b.path('M-11-66Q-13-50-5-27', null, '#f7e9d7', 2.1);
		});
		var farEar = g(head, -5, -28, 'far-ear');
		s(farEar, earArt, 0, 0, 0.94);
		s(
			head,
			paint(103, 99, 50, 49, function (b) {
				b.path(
					'M-39-17C-28-53 7-51 26-27Q33-17 41-10C61 3 42 29 11 33Q-17 44-40 23L-35 21L-46 13L-40 12Q-46 0-39-17Z',
					b.wash(-44, 39, ['#c5c0ba', '#95878c', '#c5c1bf', '#f4f1eb']),
					outline,
					2.8
				);
				b.path('M-36 21Q-6 21 15 2Q23-8 42-7Q58 3 37 21Q14 36-7 34Q-20 33-36 21', '#fffbf1');
				b.path('M-21-18Q0-38 19-25L27-14Q4-21-21-10Z', '#faf3e5');
				b.path('M-11-10Q8-36 24-15L20-9Q9-21-11-10', '#faf7ed');
				b.dot(-11, 9, 10.5, 5.5, '#ef8f79', -0.1);
				b.path('M19 11Q29 21 40 4L42-3', null, outline, 2.3);
				b.path('M10 14Q-7 11-24 15M12 18Q-4 19-17 25M13 22L-2 30', null, '#695a68', 1.4);
				b.dot(19, 6, 1.2, 1.1, '#a56454');
				b.dot(24, 3, 1.2, 1.2, '#a56454');
				b.path('M-8-27Q-2-33 5-30', null, outline, 2.2);
			})
		);
		var eye = BS.scene.drawEye(stage, head, 7, -10, 0.95);
		var nose = g(head, 44, -6, 'nose');
		s(
			nose,
			paint(20, 15, 10, 8, function (b) {
				b.path('M-7-4Q2-9 8-3Q9 1 0 6Q-11 0-7-4', '#683442', outline, 2);
				b.dot(0, -3, 4, 1.7, '#ffb49f');
			})
		);
		var ear = g(head, -22, -25, 'near-ear');
		s(ear, earArt);
		var tip = g(ear, 1, -100);
		var nod = 0,
			wiggle = 0;
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			ribs.scale.y = 1 + 0.05 * a.breath;
			head.rotation = nod - 0.13 * a.peek;
			nose.y = -6 - 1.6 * wiggle - 0.85 * Math.sin(7 * a.seconds) * (1 - a.settled);
		});
		return {
			root: root,
			tip: tip,
			anchors: BS.scene.locateCast(stage, root, head, eye.eye, nose, nearHind.ankle),
			/** @param {number} x @param {number} scale @param {number} jump @param {number} squash @param {number} sniff @param {number} flick @param {number} tuck @param {number} sleep @param {number} [lift] */
			pose: function (x, scale, jump, squash, sniff, flick, tuck, sleep, lift) {
				var air = 4 * jump * (1 - jump);
				var stretch = pulse(jump, 0, 0.36, 0.89);
				var reach = pulse(jump, 0.08, 0.59, 1);
				var height = air * (60 + 30 * scale) * (lift || 1);
				root.position.set(x, ground - height);
				root.scale.set(scale);
				shadow.position.set(x, ground + 1);
				shadow.alpha = 0.32 - 0.21 * air;
				shadow.width = 171 * scale * (1 - 0.22 * air);
				var down = 22 * squash + 32 * tuck + 13 * sniff;
				body.y = -76 + down;
				body.rotation = -0.25 * air * Math.cos(Math.PI * jump);
				ribs.scale.x = 1.13 + 0.23 * air - 0.13 * tuck;
				tail.rotation = 0.75 * air - 0.37 * squash;
				tail.position.set(-75 - 14 * air + 9 * tuck, -3 - 11 * reach + 11 * tuck);
				// Bend to reach a planted paw, then reach forward in the air.
				// Keep ankle height independent of the belly through the crouch.
				for (var i = 0; i < 2; i++) {
					var near = i === 0;
					var rear = near ? nearHind : farHind;
					var leg = near ? nearFore : farFore;
					var trail = pulse(jump, 0, near ? 0.37 : 0.32, near ? 0.91 : 0.84);
					rear.thigh.position.set(
						(near ? -46 : -29) - 14 * stretch + 7 * reach + 6 * tuck,
						16 - 0.28 * down + 3 * air
					);
					rear.thigh.rotation = 0.36 * stretch - 0.14 * reach;
					var hock = rear.ankle;
					hock.position.set(
						-13 - 42 * trail + 5 * tuck,
						(near ? 51 : 47) - 0.72 * down - 27 * trail - 6 * air
					);
					var back = hock.x - rear.shin.x,
						lower = hock.y - rear.shin.y;
					rear.shin.rotation = -Math.atan2(back, lower);
					rear.shin.scale.y = Math.sqrt(back * back + lower * lower) / 43;
					hock.rotation = (near ? 2.92 : 3.03) * trail - rear.thigh.rotation;
					hock.scale.x = 1.03 + 0.18 * air - 0.28 * Math.sin(trail * Math.PI);
					var wristX = (near ? 34 : 51) + (near ? 64 : 72) * reach - 13 * stretch + 5 * tuck;
					var wristY = (near ? 68 : 64) - down - (near ? 39 : 46) * reach - 21 * stretch;
					leg.foot.position.set(wristX, wristY);
					leg.foot.rotation = 0.35 * air - 0.56 * reach;
					leg.limb.position.set((near ? 31 : 43) + 11 * air, 10 - down * 0.4);
					leg.limb.scale.x = 0.86;
					var dx = wristX - leg.limb.x,
						dy = wristY - leg.limb.y;
					leg.limb.rotation = -Math.atan2(dx, dy);
					leg.limb.scale.y = Math.sqrt(dx * dx + dy * dy) / 42;
				}
				head.position.set(
					56 + 20 * air + 15 * sniff - 13 * tuck,
					-36 + 23 * sniff + 37 * tuck + 6 * reach
				);
				nod = 0.06 + 0.28 * sniff + 0.34 * tuck + 0.23 * squash;
				wiggle = sniff;
				var fold = ease(between(sleep, 0.16, 0.58)),
					last = ease(between(sleep, 0.56, 0.91));
				ear.rotation =
					-0.52 -
					0.67 * air -
					0.27 * squash -
					0.27 * sniff +
					0.38 * flick -
					1.54 * fold +
					0.2 * pulse(jump, 0.68, 0.88, 1);
				farEar.rotation =
					-0.09 -
					0.87 * air -
					0.12 * squash +
					0.23 * flick -
					0.21 * sniff -
					1.83 * last -
					0.14 * pulse(sleep, 0.37, 0.51, 0.61);
				eye.look(1, 0.3 + 0.63 * sniff - 0.93 * flick);
			}
		};
	}

	/** @param {PixiStage} stage @param {PIXI.Container} home */
	function hollow(stage, home) {
		var stone = stage.paint(150, 106, 70, 92, function (b) {
			b.path(
				'M-68 0L-61-43Q-41-85-9-89L44-75L69-39L78-1Q18 7-68 0Z',
				b.wash(-90, 0, ['#aca298', '#70758b', '#424761']),
				'#525064',
				2.5
			);
			b.path('M-60-40L-34-76L-6-88L40-74L-10-73L-28-50Z', '#d4bfa3');
			b.path('M11-3L26-50L39-64L62-32L62-5Z', '#5c6075');
			for (var i = 0; i < 24; i++)
				b.dot(-32 + ((i * 43) % 79), -37 + 27 * Math.sin(i * 5), 1 + (i % 4), 2, '#a0a28a');
		});
		stage.sprite(home, stone, 846, 437, 1.35);
		stage.sprite(home, stone, 753, 435, 0.65);
		stage.sprite(
			home,
			stage.paint(270, 62, 11, 44, function (b) {
				for (var i = 0; i < 34; i++) {
					var x = i * 7,
						y = 10 * Math.sin(i * 3.5);
					b.path(
						'M' + x + ' ' + y + 'q-3-17-9-25q9 6 11 15l6-22 2 18 13-9-9 26Z',
						i % 2 ? '#68983b' : '#a9c34e'
					);
				}
			}),
			703,
			442
		);
	}

	/** @param {number} total @param {PixiStage} stage @param {Scenery} scenery @returns {SceneStory} */
	function build(total, stage, scenery) {
		BS.scene.coast(stage, scenery, { water: false, moonX: 379, cliffX: -37, bankScale: 0.56 });
		var size = BS.scene.sizeFor(Math.min(BS.scene.maxSteps, total)),
			scale = 0.65 + 0.4 * size;
		var radius = 21 + 15 * size;
		var stem = stage.detail(70, 104, 33, 99, function (b) {
			b.path('M-2 0Q5-46 0-91', null, '#355943', 6);
			b.path('M-2 0Q5-46 0-91', null, '#cde455', 2.4);
			b.path(
				'M-3-2l-24-7 6-1-6-9 12 6 1-4 11 10 17-19 1 6 17-4-11 10 4 2-22 10Z',
				'#4f8e44',
				'#477542',
				1.6
			);
		});
		var globe = stage.detail(90, 90, 45, 45, function (b) {
			b.dot(0, 0, 41, 41, '#718073');
			b.dot(0, 0, 39, 39, b.wash(-38, 36, ['#fffbe3', '#fffffa', '#e7f2e8', '#c5ded1']));
			b.dot(0, 0, 30, 30, '#dbdcc0');
			b.dot(0, 0, 17, 17, '#c4a675');
			for (var i = 0; i < 45; i++) {
				var a = i * 2.4,
					d = 23 + 15 * Math.abs(Math.sin(i * 9));
				var x = d * Math.sin(a),
					y = d * Math.cos(a);
				b.path('M0 0L' + x + ' ' + y, null, '#fffcf0', 1.55);
				b.dot(x, y, 4.4, 4.4, '#fffff6');
			}
			b.dot(0, 0, 5, 5, '#aa8454');
		});
		var flowerScale = (scale * 65) / 91;
		var trail = BS.scene.markerTrail(
			stage,
			total,
			total === 1 ? 307 : 286 * scale + 28 * (1 - size),
			729,
			function (node) {
				node.y = ground;
				stage.sprite(node, stem, 0, 0, flowerScale);
				stage.sprite(node, globe, 0, -65 * scale, radius / 41).name = 'dandelion';
			}
		);
		hollow(stage, trail.home);
		var runner = hare(stage);
		var seed = stage.detail(34, 43, 17, 12, function (b) {
			b.path('M0 0L0 21', null, '#7e6246', 2);
			b.path('M0 0L0 19', null, '#fff5ce', 1);
			b.dot(0, 22, 2.5, 5, '#93694a');
			for (var i = -3; i <= 3; i++)
				b.path('M0 0L' + i * 4.5 + ' ' + (-10 + i * i * 0.8), null, '#ffffee', 2.5);
		});
		/** @type {PIXI.Container[]} */
		var seeds = [];
		for (var i = 0; i < 10; i++) {
			var parachute = stage.group(stage.front, 0, 0, 'seed');
			stage.sprite(parachute, seed);
			seeds.push(parachute);
		}
		var flight = 0,
			catchSeed = false;
		var point = new window.PIXI.Point();
		var tip = new window.PIXI.Point();
		stage.root.on('pose', function () {
			if (flight <= 0 || flight >= 1) {
				for (var i = 0; i < seeds.length; i++) seeds[i].visible = false;
				return;
			}
			stage.front.toLocal(point, runner.tip, tip);
			for (var j = 0; j < seeds.length; j++) {
				var node = seeds[j],
					p = between(flight, j * 0.013, 0.87 + j * 0.013);
				var onEar = catchSeed && j === 0;
				var hold = onEar ? ease(between(p, 0.21, 0.46)) - ease(between(p, 0.68, 0.96)) : 0;
				// Start inside the bent flower head. The gust spreads the
				// seeds only after they lift, then carries them past the ears.
				var spread = 14 + (11 + 14 * j) * between(p, 0, 0.38);
				var dx = spread * Math.sin(3 * p + j * 0.62) - 242 * p;
				var dy = -p * (130 + ((j * 51) % 120)) - 73 * Math.sin(p * Math.PI);
				node.visible = p > 0 && p < 1;
				node.alpha = 1 - ease(between(p, 0.76, 1));
				m.moveTo(
					node,
					runner.root.x + scale * (140 + dx) * (1 - hold) + (tip.x - runner.root.x) * hold,
					(ground + scale * (-65 + dy)) * (1 - hold) + (tip.y - 6) * hold,
					(0.43 + 0.14 * (j % 3)) * scale,
					38 * Math.sin(6 * p + j * 1.9)
				);
			}
		});
		/** @param {number} done */
		function position(done) {
			return trail.x(done) - 132 * scale;
		}
		/** @param {number} done */
		function place(done) {
			var slot = trail.place(done, 0);
			slot.children[1].visible = true;
			slot.rotation = 0;
			slot.scale.set(1);
			flight = 0;

			runner.pose(position(done), scale, 0, 0, 0, 0, 0, 0);
		}
		return {
			bed: {
				anchorX: 728 + 40 * size,
				ground: ground,
				screenY: 426,
				scale: 2.24 / scale,
				// On a short trip the hare is larger and its forehead lies further left.
				letters: { x: 590 - 47 * size, y: 290 }
			},
			ground: function () {
				return ground;
			},
			anchors: runner.anchors,
			place: place,
			cues: {
				arrive: function (add) {
					add(1000, 'land', 0.48, 1.24);
					add(1300, 'spring', 0.44, 1.32);
					add(2020, 'land', 0.56, 1.18);
					add(2400, 'sniff', 0.63, 1.1);
					add(2670, 'wool', 0.36, 1.36);
				},
				step: function (add, done) {
					add(launch, 'spring', 0.65, 1.12);
					add(land, 'land', 0.61, 1.26);
					add(sniffAt, 'sniff', 0.87, 1.1 + 0.06 * (done % 3));
					add(brush, 'seeds', 0.91, 1 + 0.07 * (done % 3));
					if (done % 2 === 1 && done + 1 < total) add(2950, 'wool', 0.41, 1.42);
				},
				settle: function (add) {
					add(930, 'tuck', 0.65);
					add(2520, 'sigh', 0.61);
					add(3240, 'wool', 0.42);
				}
			},
			arrive: function (done, p) {
				// Bound in from beyond the grass on the left. The little
				// second hop has its own push, landing and ear rebound.
				var t = p * 3200;
				var first = between(t, 170, 1000),
					second = between(t, 1300, 2020);
				var x = -155 * scale + (position(0) + 155 * scale) * (0.64 * first + 0.36 * second);
				var bounce = pulse(t, 1000, 1110, 1300) + 0.68 * pulse(t, 2020, 2130, 2390);
				var leap = t < 1300 ? first : second;
				runner.pose(
					x,
					scale,
					leap,
					bounce,
					0.28 * pulse(t, 2280, 2550, 2860),
					0.57 * pulse(t, 2190, 2680, 3200),
					0,
					0,
					t < 1300 ? 0.9 : 0.64
				);
			},
			step: function (done, t) {
				var jump = between(t, launch, land);
				var across = jump * 0.84 + ease(jump) * 0.16;
				var slot = trail.place(done, across);
				var x = position(done) + (position(done + 1) - position(done)) * across;
				var twitch = t - sniffAt;
				var sniff =
					pulse(t, 1350, brush, 2520) +
					0.14 * pulse(twitch, -50, 90, 190) +
					0.1 * pulse(twitch, 178, 285, 415);
				var squash = pulse(t, 0, 290, launch) + pulse(t, land - 40, land + 100, 1510);
				flight = between(t, brush, finish);
				catchSeed = done % 2 === 1 && done + 1 < total;
				var flick =
					pulse(t, 2320, 2820, finish) - (catchSeed ? 1.34 * pulse(t, 2870, 3050, 3310) : 0);
				runner.pose(x, scale, jump, squash, sniff, flick, 0, 0, 0.76 + 0.24 * size);
				slot.rotation = 0.13 * pulse(t, 1780, brush, 2280) - 0.11 * pulse(t, 2280, 2390, 2600);
				slot.children[1].visible = t < brush;
				slot.scale.y = 1 - ease(between(t, 2380, 2870));
				slot.visible = t < 2870;
				stage.focus(
					Math.max(0, Math.min(960, 2 * x - 480)),
					349,
					1 + (0.27 + 0.42 * (1 - size)) * pulse(t, 0, brush, finish)
				);
			},
			rest: function (done, p) {
				runner.pose(
					position(done),
					scale,
					0,
					0,
					0.16 * pulse(p, 0, 0.32, 0.58),
					0.61 * pulse(p, 0.19, 0.47, 0.8),
					0,
					0
				);
			},
			settle: function (p) {
				runner.pose(
					position(total),
					scale,
					0,
					0,
					0.18 * pulse(p, 0, 0.29, 0.47),
					0,
					ease(between(p, 0.04, 0.55)),
					p
				);
			}
		};
	}
	BS.scene.register('hare', {
		title: 'Haran',
		asleepText: 'Haran svevur. Sov væl!',
		night: 'wind',
		timing: { hold: 800, step: finish, rest: 3000, home: 1350 },
		beats: [
			{ label: 'Setur av', time: launch },
			{ label: 'Lendir', time: land },
			{ label: 'Fræini flúgva', time: brush }
		],
		build: build
	});
})(window);
