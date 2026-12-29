// @ts-check
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion,
		ease = m.ease,
		between = m.between,
		pulse = m.pulse;
	var ink = '#251f34',
		cream = '#fff2d6';
	var pawDown = 620,
		through = 3060,
		finish = 4000,
		ground = 460;
	var greeting = 525,
		pantAt = 460,
		reply = 635;

	/** @param {PixiStage} stage @param {PIXI.Container} parent */
	function collieHead(stage, parent) {
		var g = stage.group,
			s = stage.sprite,
			paint = stage.detail;
		var head = g(parent, 0, 0, 'head');
		var earPiece = paint(53, 61, 31, 51, function (b) {
			b.path(
				'M-17 0Q-27-21-16-47Q-4-51 16-17L14 4Z',
				b.wash(-45, 6, ['#48455b', '#302b40', '#252035']),
				ink,
				3
			);
			b.path('M-13-36Q-18-26-12-8L7-12Z', '#a8615f');
			b.path('M-20-34L-17-48Q2-53 13-21L-7-32L-15-24Z', '#535269', ink, 2.1);
			b.path('M-11-44Q-2-45 5-34', null, '#827984', 2.3);
		});
		var left = g(head, -28, -24),
			right = g(head, 25, -21);
		s(left, earPiece);
		s(right, earPiece).scale.x *= -1;
		s(
			head,
			paint(119, 106, 61, 56, function (b) {
				b.path(
					'M-45-20Q-38-46-13-46L-20-51Q-7-51 2-46L12-50L9-45Q41-44 45-5L51 10L46 9Q52 18 55 18L44 21Q38 38 11 41Q-21 44-42 29L-55 25L-47 21L-57 14L-49 13Q-55-1-45-20Z',
					b.wash(-47, 40, ['#49465c', '#312f46', '#2a2437']),
					ink,
					3
				);
				b.path('M-45-10Q-39-34-17-39L-24-31L-17-33L-28-25L-24-25Z', '#636074');
			})
		);
		var blaze = g(head);
		s(
			blaze,
			paint(44, 81, 21, 52, function (b) {
				b.path(
					'M-7-44L-9-48L-3-46L1-49L4-45L9-43Q6-29 9-15L7-18L22 18L0 26L-19 14Q-5-6-7-21L-4-19Q-3-37-7-44Z',
					b.wash(-42, 10, ['#f9e0bc', '#fff8e3', cream])
				);
			})
		);
		var near = BS.scene.drawEye(stage, head, -18, -4, 0.91, '#bd8662');
		var far = BS.scene.drawEye(stage, head, 18, -4, 0.91, '#bd8662');
		var brow = paint(23, 11, 12, 6, function (b) {
			b.path('M-10 1Q-3-7 8-3L10 0Q2-1-6 4Z', '#c99163');
		});
		var brows = [s(head, brow), s(head, brow)];
		var freckles = paint(22, 10, 11, 5, function (b) {
			b.dot(0, 0, 10, 4.5, '#b96b6f');
		});
		var cheeks = [s(head, freckles), s(head, freckles)];
		// Each side of the white blaze runs down into the jaw. At a turn
		// the far cheek recedes behind the nose while the near one lengthens.
		var bridge = g(head);
		var cheekArt = paint(50, 56, 46, 13, function (b) {
			b.path(
				'M-41 14L-33 18L-36 12Q-19 20-14 9Q-9 7-6-5L1-4V36Q-23 41-35 24L-31 25Z',
				b.wash(9, 39, ['#fff7de', cream, '#e0c3ab'])
			);
			b.path('M-37 21Q-25 37-7 37L1 37', null, ink, 2.55);
		});
		var nearCheek = g(bridge),
			farCheek = g(bridge);
		s(nearCheek, cheekArt);
		s(farCheek, cheekArt).scale.x *= -1;
		var muzzle = g(head, 0, 0, 'muzzle');
		var jaw = g(muzzle, 0, 16, 'jaw');
		s(
			jaw,
			paint(54, 30, 27, 5, function (b) {
				b.path('M-23-2Q-11 24 10 16Q19 13 22-2Z', '#522c3d', ink, 2.5);
				b.path('M-14 12Q-2 23 12 12Q4 26-14 12', cream, ink, 2.2);
			})
		);
		var tongue = g(jaw, 1, 7);
		s(
			tongue,
			paint(27, 26, 13, 5, function (b) {
				b.path('M-10-1Q-2-6 10-2Q13 16 2 17Q-9 18-10-1Z', '#f38480', ink, 2);
				b.path('M0-2L0 6', null, '#bb4b59', 1.6);
				b.path('M4 12Q8 10 7 6', null, '#ffbe9f', 1.8);
			})
		);
		var half = paint(43, 45, 40, 15, function (b) {
			b.path(
				'M-33 14Q-20 15-18-4Q-8 0 1-4L1 14Q-9 25-25 17L-31 19Z',
				b.wash(-7, 24, ['#fff6dd', '#fff9e6', '#ffe6c6'])
			);
			b.path('M-27 13Q-13 26 0 14L0 8', null, ink, 2.5);
			b.path('M-29 15Q-28 12-25 12', null, ink, 2);
			b.dot(-13, 6, 1.3, 1.3, '#a16a55');
			b.dot(-18, 9, 1.05, 1.05, '#a16a55');
		});
		var lip = g(muzzle),
			farLip = g(muzzle);
		s(lip, half);
		s(farLip, half).scale.x *= -1;
		var ridge = g(muzzle);
		s(
			ridge,
			paint(34, 27, 30, 20, function (b) {
				b.path('M-27-13Q-19-5-1-3L-2 5L-26 1Z', cream);
				b.path('M-24-12Q-18-5-4-5', null, ink, 2.4);
			})
		);
		var nose = g(muzzle, 0, 2, 'nose');
		s(
			nose,
			paint(32, 24, 16, 12, function (b) {
				b.path(
					'M-13-3Q-14-9-3-9Q12-10 13-4Q13 4 4 8Q-1 12-8 6Q-12 3-13-3Z',
					b.wash(-10, 8, ['#534f60', '#292435', '#161526']),
					ink,
					1.8
				);
				b.dot(-3, -5, 5.5, 1.8, '#aaa1ad', -0.19);
				b.dot(8, 0, 2.5, 1.9, '#100e1c', -0.32);
			})
		);
		var tilt = 0;
		var breathing = 0;
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			// One little greeting on arrival. Draw the tongue in first,
			// lift the muzzle and open the jaw on the short voiced puff.
			var f = a.frame;
			var t = f.action === 'rest' && f.done === 0 ? f.time - greeting : -1000;
			var pant = t - pantAt;
			var puff =
				pulse(pant, 0, 115, 290) + pulse(pant, 295, 452, 595) + pulse(pant, 605, 809, 1040);
			var ready = pulse(t, -230, -35, 65);
			var woof = pulse(t, -35, 92, 295);
			head.rotation = tilt - 0.13 * a.peek + 0.08 * ready - 0.23 * woof + 0.037 * puff;
			jaw.scale.y = breathing * (1 - 0.78 * ready + 0.48 * woof + 0.18 * puff);
			tongue.scale.y =
				(1 + breathing * 0.18 * Math.sin(10 * a.seconds)) * (1 - 0.85 * pulse(t, -202, 28, 375));
			tongue.rotation = 0.18 * breathing * Math.sin(a.seconds * 5);
		});
		return {
			head: head,
			nose: nose,
			eye: near.eye,
			/** @param {number} turn @param {number} angle @param {number} listen @param {number} tuck */
			expression: function (turn, angle, listen, tuck) {
				tilt = angle;
				left.rotation = -0.31 + 0.16 * turn - 0.79 * tuck + 0.25 * listen;
				right.rotation = 0.17 + 0.8 * tuck - 0.34 * listen;
				var side = Math.abs(turn);
				blaze.x = turn * 20;
				blaze.rotation = -0.34 * turn;
				blaze.scale.x = 1 - 0.21 * side;
				bridge.x = turn * 29;
				nearCheek.scale.x = 1 + 0.42 * turn;
				farCheek.scale.x = 1 - 0.42 * turn;
				muzzle.position.set(49 * turn, 9 - 5 * side);
				ridge.scale.x = turn;
				ridge.alpha = ease(between(side, 0.6, 0.97));
				nose.scale.set(1 - 0.16 * side, 1 - 0.03 * side);
				nose.rotation = -0.12 * turn;
				lip.scale.x = 0.8 + 0.52 * Math.max(0, turn) - 0.8 * Math.max(0, -turn);
				farLip.scale.x = 0.8 + 0.52 * Math.max(0, -turn) - 0.8 * Math.max(0, turn);
				var pant = (1 - ease(between(tuck, 0, 0.44))) * (0.68 + 0.23 * listen);
				jaw.position.set(-16 * turn, 15);
				jaw.scale.x = 0.91 - 0.2 * side;
				breathing = pant;
				near.look(turn, 0.49);
				far.look(turn, 0.49);
				near.eye.x = -20 + 24 * turn;
				far.eye.x = 20 + 24 * turn;
				near.eye.y = far.eye.y = -5 - 2 * side;
				var depth = 1 - ease(between(side, 0.39, 0.71));
				var a = turn < 0 ? depth : 1,
					b = turn > 0 ? depth : 1;
				near.eye.scale.x = 0.54 + 0.37 * a;
				far.eye.scale.x = 0.54 + 0.37 * b;
				near.eye.alpha = brows[0].alpha = a;
				cheeks[0].alpha = a * a;
				far.eye.alpha = brows[1].alpha = b;
				cheeks[1].alpha = b * b;
				brows[0].position.set(near.eye.x - 2, -22 - 3 * listen);
				brows[1].position.set(far.eye.x + 1, -22 - 3 * listen);
				cheeks[0].position.set(near.eye.x - 10 * a, 10);
				cheeks[1].position.set(far.eye.x + 10 * b, 10);
			}
		};
	}

	/** @param {PixiStage} stage @param {number} size */
	function dog(stage, size) {
		var g = stage.group,
			s = stage.sprite,
			paint = stage.detail;
		var shadow = s(
			stage.front,
			stage.paint(294, 38, 147, 19, function (b) {
				b.dot(0, 0, 145, 16, 'rgba(28,40,45,.25)');
				b.dot(0, 0, 105, 10, 'rgba(28,40,45,.28)');
			})
		);
		var root = g(stage.front, 0, 0, 'collie');
		root.scale.set(size);
		shadow.width = 294 * size;
		shadow.height = 38 * size;

		var leg = paint(38, 66, 20, 14, function (b) {
			b.path(
				'M-13-8Q0-14 12-8L12 13Q7 24 12 47L-6 47L-9 18L-14 22L-12 16',
				b.wash(-8, 42, ['#423c51', '#272437', '#393343']),
				ink,
				2.6
			);
			b.path('M-8 24L-3 27L0 20L4 26L9 19L12 44L-7 44Z', cream, ink, 2);
		});
		var paw = paint(45, 25, 14, 18, function (b) {
			b.path(
				'M-11-4L-7-14Q0-19 12-12Q24-14 27-4Q31 4 15 4L-4 4Q-12 4-11-4Z',
				b.wash(-15, 6, ['#fff7d9', cream, '#dcb795']),
				ink,
				2.5
			);
			b.path('M10 2Q8-3 13-5M19 2Q19-4 21-4', null, '#915d58', 1.7);
		});
		/** @param {number} x @param {boolean} fore @param {boolean} near */
		function limb(x, fore, near) {
			var knee = g(root, x, -48);
			s(knee, leg);
			var foot = g(root, x, -5, fore && near ? 'raised-paw' : 'paw');
			s(foot, paw);
			/** @param {number} walk @param {number} strength @param {number} lift @param {number} tuck */
			function place(walk, strength, lift, tuck) {
				var step = walk + (fore === near ? 0 : Math.PI);
				var rise = near && fore ? lift : 0;
				var dx = -19 * Math.cos(step) * strength + 22 * rise + (fore ? 32 : 10) * tuck;
				var dy = 14 * Math.max(0, Math.sin(step)) * strength + 18 * rise;
				foot.position.set(x + dx, -5 - dy);
				foot.rotation = 0.36 * rise - 0.18 * strength * Math.sin(step);
				knee.position.set(x + 3 * rise + (fore ? 4 : 0) * tuck, -49 + 22 * tuck);
				var vx = foot.x - knee.x,
					vy = foot.y - knee.y;
				knee.rotation = -Math.atan2(vx, vy);
				// A folded foreleg is shorter, so its corner stays inside the paw.
				knee.scale.y = (Math.sqrt(vx * vx + vy * vy) / 45) * (fore ? 1 - 0.2 * tuck : 1);
			}
			return { place: place, foot: foot };
		}
		var backFar = limb(-42, false, false),
			frontFar = limb(56, true, false);
		var chest = g(root);
		s(
			chest,
			paint(186, 113, 97, 63, function (b) {
				b.path(
					'M-84 2Q-87-39-55-49Q-30-59-8-44Q23-32 50-43Q80-35 80 3Q86 31 61 41Q30 45-2 21Q-38 43-72 29Z',
					b.wash(-50, 38, ['#534d61', '#323047', '#211e31']),
					ink,
					3
				);
				b.path('M-75-18Q-57-56-17-42L-27-38Q-51-39-75-18', '#646078');
				b.path(
					'M25-36L19-46Q41-39 48-56L75-37L78 4L84 30L71 26L70 44L56 34L51 42Q19 29 22 16L13 18L19 9Q11-1 10-16L17-9L13-26L26-21Z',
					b.wash(-44, 34, ['#fff7dc', '#f6e5ce', '#dec1b1']),
					ink,
					2
				);
				b.path('M30-22L44-33L51 2L64 12L52 11L55 26L32 7L39 6Z', '#fff8e1');
			})
		);
		var backNear = limb(-59, false, true),
			frontNear = limb(33, true, true);
		var hip = g(root, -57, -57);
		s(
			hip,
			paint(78, 88, 38, 48, function (b) {
				b.path(
					'M-33-7Q-26-47 8-38Q37-30 33-2Q33 25 3 31L-9 29L-18 34L-20 24L-30 27L-29 14Q-38 2-33-7',
					b.wash(-40, 35, ['#453f55', '#302b40', '#292538'])
				);
				b.path('M4-27Q42-11 21 14L23 8Q16 22 2 24', null, ink, 2.4);
				b.path('M-24-16Q-25-26-6-32L-12-23L-4-27L-12-15Z', '#5c5569');
			})
		);
		var tail = g(root, -69, -78, 'tail');
		s(
			tail,
			paint(112, 80, 102, 17, function (b) {
				b.path(
					'M4-5Q-6-17-27-2Q-56 25-93 20L-84 28L-99 32Q-93 43-78 44L-86 48Q-62 66-37 50L-41 55Q-20 56-10 32L-8 38Q8 22 4-5Z',
					b.wash(-9, 53, ['#555067', '#302b40', '#242033']),
					ink,
					3
				);
				b.path(
					'M-46 16L-54 27L-45 26L-57 39L-49 39Q-51 48-62 54Q-75 54-82 48L-73 44Q-88 41-96 33L-80 28L-89 22Q-68 25-46 16Z',
					b.wash(19, 57, ['#fff9da', '#ffefd2', '#dfc09e'])
				);
			})
		);
		var back = g(root);
		var face = collieHead(stage, back);
		var sleep = 0;
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			chest.scale.y = 1 - 0.15 * sleep + 0.065 * a.breath;
			back.y = -2 * a.breath;
		});

		return {
			root: root,
			anchors: BS.scene.locateCast(stage, root, face.head, face.eye, frontNear.foot, face.nose),
			/** @param {number} x @param {number} phase @param {number} strength @param {number} pawUp @param {number} turn @param {number} nod @param {number} listen @param {number} tuck */
			pose: function (x, phase, strength, pawUp, turn, nod, listen, tuck) {
				sleep = tuck;
				shadow.position.set(x, ground);
				root.position.set(x, ground);
				var bob = strength * Math.sin(phase * 2) * 3;
				chest.position.set(0, -65 + bob + 20 * tuck);
				chest.rotation = 0.14 * (1 - tuck) + 0.04 * nod;
				hip.y = -66 + 21 * tuck;
				hip.rotation = 0.12 * strength * Math.sin(phase);
				backNear.place(phase, strength, pawUp, tuck);
				backFar.place(phase, strength, pawUp, tuck);
				frontFar.place(phase, strength, pawUp, tuck);
				frontNear.place(phase, strength, pawUp, tuck);
				face.head.position.set(
					75 + 11 * turn - 20 * tuck,
					-81 + 33 * tuck + 9 * nod + bob - 5 * listen
				);
				face.expression(turn, 0.09 + 0.19 * nod - 0.18 * listen + 0.01 * tuck, listen, tuck);
				tail.position.set(
					-65 - 8 * tuck,
					-82 + 31 * tuck + 13 * tuck * tuck - 16 * pulse(tuck, 0.48, 0.84, 1.18)
				);
				// Swing the white tip past the hind paws, then curl it under the muzzle.
				var round = Math.sin(Math.PI * tuck);
				tail.rotation =
					-0.28 - 2.36 * tuck + 0.17 * strength * Math.sin(phase - 0.4) + 0.27 * listen;
				tail.scale.set(0.86 + 0.41 * tuck - 0.49 * round, 1 - 0.15 * tuck - 0.45 * round);
			}
		};
	}

	/** @param {number} total @param {PixiStage} stage @param {Scenery} scenery @returns {SceneStory} */
	function build(total, stage, scenery) {
		// The boat sails clear of the crest of the far slope.
		BS.scene.coast(stage, scenery, {
			water: false,
			cliffX: -40,
			moonX: 328,
			bankScale: 0.58,
			boatY: 293
		});
		var flock = BS.scene.flock(stage, total);
		var collie = dog(stage, flock.scale);
		var zoom = 2.48 / flock.scale;
		/** @param {number} done */
		function place(done) {
			var left = total - done;
			flock.move(left, 0, 0, 0, 0);
			collie.pose(flock.position(left), 0, 0, left ? 1 : 0, 1, 0, 0, 0);
		}
		return {
			bed: {
				anchorX: flock.position(0) + 160 / (zoom - 1),
				ground: ground,
				screenY: 427,
				scale: zoom,
				letters: { x: 707, y: 228 }
			},
			place: place,
			anchors: collie.anchors,
			ground: function () {
				return ground;
			},
			cues: {
				arrive: function (add, duration) {
					add(1150, 'paw', 0.79);
					add(1510, 'paw', 0.68);
					add(1840, 'paw', 0.75);
					add(duration + greeting, 'woof');
					add(duration + greeting + pantAt, 'pant', 0.8);
				},
				step: function (add, done) {
					var left = total - done;
					add(pawDown, 'paw', 0.89);
					if (left === 2) add(910, 'nibble', 0.8);
					if (left === 1) add(reply, 'ewe');
					add(left === 2 ? 1990 : left === 1 ? 1710 : 1510, 'hoof', 0.67);
					add(2520, 'hoof', 0.8, 1.13);
					add(through, 'wool', 0.56);
					if (left > 1) {
						add(through + 180, 'rustle', 0.55, 0.91);
						add(through + 342, 'hoof', 0.49, 1.19);
						if (left <= 6) add(3590, 'paw', 0.65);
						add(through + 616, 'hoof', 0.38, 0.95);
					} else {
						add(3230, 'paw', 0.63);
						add(3650, 'paw', 0.53, 1.09);
					}
				},
				settle: function (add) {
					add(560, 'sigh', 0.64, 0.77);
					add(1870, 'tuck', 0.81);
					add(2950, 'sigh', 0.55);
				}
			},
			arrive: function (done, p) {
				var walk = ease(between(p, 0.02, 0.83));
				collie.pose(
					-174 + (flock.position(total) + 174) * walk,
					walk * Math.PI * 7,
					Math.sin(walk * Math.PI),
					ease(between(p, 0.74, 1)),
					1,
					pulse(p, 0.69, 0.81, 1),
					pulse(p, 0.59, 0.72, 1),
					0
				);
			},
			step: function (done, t) {
				var left = total - done,
					last = left === 1;
				var nibble = left === 2 ? pulse(t, 70, 922, 1720) : 0;
				var look = last ? pulse(t, 80, 720, 1520) : 0;
				var walking = between(t, last ? 1430 : left === 2 ? 1680 : 830, through);
				var cross = walking * 0.65 + ease(walking) * 0.35;
				var closing = between(t, last ? 2370 : through, finish);
				var follow = closing * 0.55 + ease(closing) * 0.45;
				var placePaw = 1 - ease(between(t, 0, pawDown));
				var lift = last ? 0 : ease(between(t, 3710, finish));
				var advance = flock.position(left - 1) - flock.position(left);
				var x = flock.position(left) + advance * follow;
				var stride = Math.sin(follow * Math.PI);
				var arc = left === 2 ? 0 : pulse(t, pawDown, 1260, through);
				// The ewe starts with a closed-mouth murmur before the vowel.
				var answer = last ? BS.scene.bleat(t - reply - 100, 0.91) : 0;
				flock.move(left, cross, follow, nibble, look, answer);
				collie.pose(
					x + 9 * flock.scale * arc,
					follow * (last ? 4 : 2) * Math.PI,
					Math.min(1, advance / 55) * stride,
					placePaw + lift,
					1,
					0.57 * pulse(t, 0, pawDown, 1090) - 0.44 * nibble + 0.36 * arc,
					look,
					0
				);
				var wide = flock.position(left) < 240;
				stage.focus(wide ? 268 : 412, 374, 1 + (wide ? 0.06 : 0.14) * pulse(t, 0, 2100, finish));
			},
			rest: function (done, p) {
				var left = total - done;
				var check = left ? 0 : pulse(p, 0, 0.45, 1);
				var perk = left ? pulse(p, 0.05, 0.47, 0.85) : 0;
				collie.pose(
					flock.position(left),
					0,
					0,
					left ? 1 : 0,
					1 - 2 * check,
					0.25 * perk - 0.6 * check,
					perk,
					0
				);
			},
			settle: function (p) {
				var down = ease(between(p, 0.2, 0.79));
				collie.pose(
					flock.position(0),
					0,
					0,
					0,
					1 - 0.93 * ease(between(p, 0.13, 0.65)),
					0.5 * pulse(p, 0.03, 0.28, 0.47),
					0.4 * pulse(p, 0.25, 0.42, 0.6),
					down
				);
			}
		};
	}
	BS.scene.register('collie', {
		title: 'Seyðahundurin',
		asleepText: 'Seyðahundurin svevur. Sov væl!',
		night: 'wind',
		timing: { hold: 800, step: finish, rest: 3000, home: 2050 },
		beats: [
			{ label: 'Setur labban niður', time: pawDown },
			{ label: 'Á veg inn', time: 2260 },
			{ label: 'Í rættini', time: through }
		],
		build: build
	});
})(window);
