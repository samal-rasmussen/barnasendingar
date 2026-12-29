// @ts-check

/**
 * @typedef {{x: number, y: number, flight?: number, wing?: number, nod?: number, swing?: number,
 *   stepsLeft?: number, squash?: number, full?: number, gape?: number, tuck?: number,
 *   spread?: number, wrist?: number, reach?: number, gaze?: number, lean?: number, gulp?: number,
 *   catchLeft?: number, expression?: 'happy' | 'open'}} PuffinPose
 * @typedef {{stride:number, pose:(pose:PuffinPose)=>void,
 *   bill:(inset?:number)=>PIXI.Point, anchors:()=>SceneAnchors}} Puffin
 */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var motion = BS.scene.motion;
	var moveTo = motion.moveTo;
	var ink = '#202039';
	var navy = '#303451';
	var orange = '#943635';

	// The same skeleton carries the fish home and eats supper. All pieces are
	// painted at close-up size once. Only their joints change during a frame.
	BS.scene.puffin = function (stage, scale, catchFish) {
		var group = stage.group,
			sprite = stage.sprite;
		var paint = stage.detail;
		var root = group(stage.front, 0, 0, 'puffin');
		var breath = group(root);
		var farWing = group(breath);
		sprite(
			farWing,
			paint(78, 75, 56, 15, function (b) {
				b.path('M13 5Q10 35-25 49Q-46 59-40 43Q-54 49-50 32Q-31-11-7-10Q10-11 13 5Z', navy, ink, 3);
				b.path('M-39 39Q-25 35-16 21', null, ink, 3);
			})
		);
		/** @param {boolean} near */
		function foot(near) {
			var node = group(breath, 0, 0, near ? 'foot' : 'farFoot');
			sprite(
				node,
				paint(45, 30, 15, 10, function (b) {
					b.path(
						'M-11 10L-7-7H4L9 3Q16 0 18 5Q25 4 26 11Q27 15 16 15H-7Q-12 15-11 10Z',
						near ? b.wash(-3, 14, ['#ff6828', '#ffac3d']) : '#df5c34',
						orange,
						2.9
					);
					b.path('M11 10Q13 6 17 5M-8 13H21', null, '#d85b29', 2.1);
					b.path('M-5 4L-4-1', null, '#ffbd5a', 2.4);
				})
			);
			return node;
		}
		var farFoot = foot(false),
			nearFoot = foot(true);
		var body = group(breath, 0, 0, 'body');
		sprite(
			body,
			paint(121, 116, 68, 59, function (b) {
				b.path('M-42 15L-62 24Q-64 30-52 33Q-58 42-36 41L-21 35Z', navy, ink, 3);
				b.path(
					'M-46 3C-44-27-26-56 5-55C36-54 50-18 48 8Q46 49 8 51Q-45 53-46 3Z',
					b.wash(-39, 43, ['#424a70', '#21253e']),
					ink,
					3.8
				);
				b.path(
					'M-22 26C-23 5-6-14 5-27Q37-33 45-3C53 40 19 55-8 44Q-20 39-22 26Z',
					b.wash(-26, 46, ['#ffe0b9', '#fffae5', '#fff8df', '#edbea3'])
				);
				b.path('M-6 32Q-1 36 3 33M22 35Q26 36 29 32', null, '#f1d3b4', 2);
			})
		);
		var wing = group(breath, 0, 0, 'wing');
		var primaries = group(wing);
		sprite(
			primaries,
			paint(98, 77, 78, 15, function (b) {
				b.path(
					'M8-10C-23-9-40 18-69 23C-76 24-71 35-51 36C-64 46-47 52-30 46C-39 61-9 57 9 31Q25 3 8-10Z',
					b.wash(0, 52, ['#474e75', '#303650']),
					ink,
					3.5
				);
				b.path('M5-5Q-9 15-37 25Q-49 29-63 27Q-41 24-26 9Q-10-5 5-5Z', '#68759a');
				b.path('M-52 36Q-33 33-21 23M-31 46Q-18 40-11 32', null, ink, 3);
			})
		);
		sprite(
			wing,
			paint(81, 84, 60, 22, function (b) {
				b.path(
					'M10-9Q22 15-1 39Q-14 52-25 54Q-32 55-29 47C-39 54-51 55-46 42Q-60 45-52 30Q-42 5-19-10Q1-23 10-9Z',
					b.wash(-12, 52, ['#5a6489', '#394364', '#2a2b4a']),
					ink,
					3.6
				);
				b.path('M-45 41Q-32 36-22 25M-28 46Q-19 42-11 33', null, ink, 2.9);
				b.path('M-33 9Q-14-14-3-9M-19 9Q-11-1-6 1', null, '#7785a5', 3.6);
				b.path('M-32 18Q-28 20-25 17M-14 14Q-10 16-8 12', null, '#515e83', 2.7);
			})
		);
		var neck = group(breath);
		var head = group(neck, 0, 0, 'head');
		sprite(
			head,
			paint(108, 108, 52, 77, function (b) {
				b.path(
					'M-45-15Q-45-48-17-59Q-29-70-12-66L-4-63Q-12-76 0-71Q7-69 12-62C38-58 51-38 48-12Q44 24 5 26C-21 27-43 13-45-15Z',
					b.wash(-63, 12, ['#464e71', '#262940', '#222239']),
					ink,
					3.9
				);
				b.path('M-35-35Q-29-49-14-53M-8-54L-5-54', null, '#707b9c', 4);
				b.path(
					'M-33-10C-35-31-16-47 3-40C21-54 43-40 46-20Q52 14 16 20Q-19 24-33-10Z',
					b.wash(-39, 20, ['#fffcf1', '#fffae6', '#f5d4b7'])
				);
				b.path('M-30-15Q-5-12 2-17Q-9-9-30-15', '#d9bfaf');
				b.dot(-7, 1, 11.5, 6.8, '#ff9f89', 0.13);
				b.path('M-13 1l2-3m3 5l2-4m3 5l2-4', null, '#ffe3bd', 1.65);
				b.path('M4-34Q11-40 19-37', null, ink, 3.1);
			})
		);
		var eye = group(head, 15, -18, 'eye');
		var lids = stage.frames(eye, [
			paint(37, 35, 20, 18, function (b) {
				b.path('M-15 9Q-4 3-3-14L2-15Q5-10 8 7L-1 14Z', '#5c5e76');
				b.dot(0, 0, 12.5, 13.4, '#ce5634');
				b.dot(0, 0, 10.8, 11.8, '#fff8e1');
			}),
			paint(31, 18, 15, 9, function (b) {
				b.path('M-10-3Q-1 8 10-4', null, ink, 4.3);
			}),
			paint(31, 18, 15, 9, function (b) {
				b.path('M-10 4Q0-10 10 4', null, ink, 4.3);
			})
		]);
		lids.name = 'eyelids';
		var gaze = group(eye, 0, 0, 'pupil');
		sprite(
			gaze,
			paint(22, 24, 11, 12, function (b) {
				b.dot(0, 0, 9.35, 10.6, ink);
				b.dot(0.2, 5, 6, 3.8, '#56537c');
				b.dot(2.8, -4, 3.95, 3.95, 'white');
				b.dot(-3.6, 2.9, 1.73, 1.73, '#fffbd7');
			})
		);
		// The rim lies over the pupil, so that a glance never breaks the ring.
		var rim = sprite(
			eye,
			paint(28, 30, 14, 15, function (b) {
				b.path(
					'M-11.65 0A11.65 12.6 0 1 0 11.65 0A11.65 12.6 0 1 0-11.65 0Z',
					null,
					'#ce5634',
					1.7
				);
			})
		);
		rim.name = 'eye-rim';
		var grip = group(head, 60, -3);
		var fish = group(grip, 0, 0, 'catch');
		if (catchFish) {
			var sandEel = paint(24, 55, 12, 7, function (b) {
				b.path(
					'M-5-3Q-11 11-3 30L-8 42L0 38L9 42L2 30Q10 6 4-3Z',
					b.wash(0, 38, ['#4e94be', '#bce7e4', '#71bbc4']),
					'#314c75',
					2.5
				);
				b.path('M-3 3Q-5 14-1 23', null, '#ebfff2', 2.3);
			});
			sprite(fish, sandEel, -8, 0).rotation = 0.14;
			sprite(fish, sandEel, 5, 0, 0.89).rotation = -0.21;
		} else fish.visible = false;
		var jaw = group(head, 0, 0, 'jaw');
		sprite(
			jaw,
			paint(55, 28, 5, 7, function (b) {
				b.path('M0-2L46 0Q40 12 15 14Q0 15 0-2Z', '#e65534', orange, 2.7);
				b.path('M12 0H21L20 12L13 13Z', '#ffb73a');
			})
		);
		// The crease runs from the open eye's ring to the rosette. On a shut
		// eye it would hang from the cheek.
		var crease = sprite(
			head,
			paint(24, 17, -22, 14, function (b) {
				b.path('M25-11Q29 0 42-5', null, '#81323b', 3.3);
			})
		);
		crease.name = 'crease';
		sprite(
			head,
			paint(69, 53, -20, 39, function (b) {
				b.path(
					'M36-32Q72-33 82-7Q68-12 38-5Z',
					b.wash(-30, -7, ['#ff9f38', '#ff7132', '#f14a2b']),
					orange,
					3.1
				);
				b.path('M37-32L54-31Q58-21 55-8L36-3Q43-20 37-32Z', '#535979', '#343650', 2.6);
				b.path('M48-31L56-30Q62-22 60-9L52-8Q55-22 48-31Z', '#ffd75b');
				b.path('M62-24Q68-22 72-17', null, '#ffd36e', 3.2);
				b.path('M64-20Q66-16 66-11', null, '#db532b', 1.65);
				b.dot(36, -3, 5.3, 5.3, '#ffae27');
				b.dot(35, -5, 2.3, 1.8, '#ffe979');
			})
		);
		var happy = false;
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			// The supper story holds its breath until bedtime, then eases in.
			var inhale = catchFish
				? a.breath
				: a.frame.action === 'settle'
					? a.breath * Math.min(1, 10 * a.settled)
					: 0;
			breath.scale.set(1 + 0.016 * inhale, 1 + 0.046 * inhale);
			head.y = -6 * a.peek;
			head.rotation = -0.17 * a.peek;
			var shut = (a.shut || (!happy && a.blink > 0.69)) && a.peek < 0.18;
			lids.gotoAndStop(shut ? 1 : happy ? 2 : 0);
			gaze.visible = rim.visible = crease.visible = lids.currentFrame === 0;
			eye.scale.y = !gaze.visible ? 1 : a.peek > 0 ? 0.55 + 0.4 * a.peek : 1 - 0.94 * a.blink;
		});
		var stride = 32;
		var centre = new window.PIXI.Point();
		var mouth = new window.PIXI.Point();
		var tip = new window.PIXI.Point();
		// Work in the same space as the fish. Parent rotations, scale and the
		// camera all cancel through Pixi's chain of transforms.
		/** @param {number=} inset */
		function bill(inset) {
			mouth.set(68 - (inset || 0), 0);
			return stage.front.toLocal(mouth, head, tip);
		}

		/**
		 * The bird pivots about the chest. Its head and feet travel in opposite
		 * directions as it levels out. The bill hinges just below the cheek.
		 * @param {PuffinPose} pose
		 */
		function poseBird(pose) {
			root.position.set(pose.x, pose.y);
			root.scale.set(scale);
			happy = pose.expression === 'happy';
			// A seek out of sleep may need the bill before the next idle pass.
			breath.scale.set(1);
			head.y = head.rotation = 0;
			var flight = pose.flight || 0;
			var spread = pose.spread || 0;
			var reach = pose.reach || 0;
			var lean = pose.lean || 0;
			var gulp = pose.gulp || 0;
			var squash = pose.squash || 0;
			var full = pose.full || 0;
			var nod = pose.nod || 0;
			var look = pose.gaze || 0;
			var tuck = pose.tuck || 0;
			var chestY = -54 + 30 * squash - 5 * full + 9 * tuck;
			var neckX = 6 + 48 * flight + 10 * full - 8 * tuck + 15 * lean;
			var neckY = -96 + 34 * flight + 78 * squash - 10 * full + 14 * tuck - 6 * lean;
			var flap = pose.wing || 0;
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
					farFoot,
					15 + (far ? swingFoot : planted - stride),
					-13 - (far ? 12 * lift : 0),
					0.94,
					far ? -19 * lift : 0
				);
				moveTo(
					nearFoot,
					-18 + (far ? planted : stride + swingFoot),
					-13 - (far ? 0 : 12 * lift),
					1,
					far ? 0 : -19 * lift
				);
			} else {
				moveTo(
					farFoot,
					15 - 71 * flight + 19 * reach,
					-13 - 9 * tuck - 18 * flight + 7 * reach,
					0.94,
					155 * flight - 18 * reach
				);
				moveTo(
					nearFoot,
					-18 - 32 * flight + 24 * reach,
					-13 - 9 * tuck - 10 * flight + 3 * reach,
					1,
					139 * flight - 24 * reach
				);
			}
			moveTo(
				body,
				5 * full + 6 * lean + 3 * gulp,
				chestY - 2 * flight,
				1 + 0.46 * full + 0.34 * squash + 0.1 * gulp - 0.16 * flight,
				78 * flight + 8 * lean,
				1 - squash + 0.09 * full + 0.12 * flight
			);
			moveTo(farWing, 18, chestY - 16, 1.42 * spread, flap + 22);
			moveTo(
				wing,
				-14 - 10 * full + 12 * flight,
				chestY - 15 + 8 * squash,
				0.87 + 0.22 * spread + 0.08 * full,
				flap - 6 + 7 * tuck
			);
			moveTo(primaries, -27, 25, spread * (0.76 + 0.24 * flight), pose.wrist || 0);
			moveTo(neck, neckX, neckY, 1, nod);
			var glance = Math.max(-0.8, Math.min(0.8, look));
			moveTo(gaze, 1.6 * Math.abs(glance), 3 * glance);
			moveTo(jaw, 36, -7, 1, 32 * (pose.gape || 0));
			if (catchFish) {
				var left = pose.catchLeft === undefined ? 1 : pose.catchLeft;
				grip.rotation = (pose.swing || 0) * window.PIXI.DEG_TO_RAD;
				fish.y = 35 * (1 - left);
				fish.scale.set(left);
				fish.alpha = Math.min(1, 4 * left);
			}
		}
		return {
			stride: stride * scale,
			pose: poseBird,
			bill: bill,
			anchors: function () {
				return {
					origin: stage.front.toLocal(centre, root),
					joint: stage.front.toLocal(centre, head),
					eye: stage.front.toLocal(centre, gaze),
					contact: bill()
				};
			}
		};
	};
})(window);
