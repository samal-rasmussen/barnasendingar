// @ts-check
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion,
		ease = m.ease,
		between = m.between,
		pulse = m.pulse;
	var pop = 2480,
		dive = 730,
		rise = 2070,
		finish = 3800;
	var water = 412;
	var greeting = 0.646;
	var surfaceBreath = pop + 580;

	/** @param {PixiStage} stage @param {PIXI.Container} layer */
	function skerry(stage, layer) {
		var rock = stage.sprite(
			layer,
			stage.detail(328, 160, 0, 53, function (b) {
				b.dot(169, 6, 157, 16, '#78cdca');
				b.dot(167, 5, 150, 10, '#ecffdf');
				b.path(
					'M23 2L42-24L105-35L195-43L274-39L311-16L316 1Q196 18 23 2Z',
					b.wash(-40, 11, ['#908598', '#4f526e', '#323951']),
					'#353750',
					2
				);
				b.path(
					'M24 2L50-25L91-31L69-10L64 6ZM108 8L141-26L166-25L156-5L151 10ZM223 10L238-26L284-23L270 6Z',
					'#303954'
				);
				b.path(
					'M31-10L49-29Q131-46 245-43L278-38L300-23L218-19L156-23L98-20Z',
					b.wash(-45, -12, ['#c2a999', '#898297', '#65637b'])
				);
				b.path(
					'M47-26Q164-50 272-37L224-35L164-36L83-24ZM76-14L106-20L150-22L108-17ZM180-23L263-30L228-23Z',
					'#d5beb0'
				);
				b.path('M26 5l48 2m9 3l105 3m43-3l58-1', null, '#faffd4', 2.5);
				for (var i = 0; i < 28; i++)
					b.dot(
						53 + ((i * 53) % 231),
						-24 - 6 * Math.cos(i * 7),
						2 + (i % 4),
						1,
						'rgba(68,56,78,.36)'
					);
			}),
			572,
			water
		);
		rock.width = 391;
	}

	/** @param {PixiStage} stage @param {PIXI.Container} parent */
	function seal(stage, parent) {
		var s = stage.sprite,
			g = stage.group,
			paint = stage.detail;
		var outline = '#41374e',
			ink = '#372a40';
		var body = g(parent, 0, 0, 'seal');
		var chest = g(body);
		var flippers = g(chest, -116, -19);
		var fin = paint(73, 31, 68, 17, function (b) {
			b.path(
				'M1-8Q-15-9-34-13Q-54-17-64-5Q-67 2-58 3Q-56 9-48 8Q-43 14-34 10L0 5Z',
				b.wash(-15, 13, ['#9b95ac', '#77768b', '#56536d']),
				outline,
				2.5
			);
			b.path('M-58 2Q-37-3-21-2M-48 8L-25 2', null, outline, 1.8);
		});
		s(flippers, fin).rotation = 0.24;
		s(flippers, fin).rotation = -0.13;
		s(
			chest,
			paint(196, 99, 141, 88, function (b) {
				b.path(
					'M-135-26C-93-26-100-57-56-70Q-14-84 18-78Q49-76 49-39Q50-3 14-1Q-47 2-85-8L-135-13Q-139-19-135-26Z',
					b.wash(-78, -3, ['#e0d5d2', '#a89eaa', '#8b8599', '#d7cacf']),
					outline,
					3
				);
				b.path('M-121-24C-59-10-25-25 2-51L35-54L30-11Q8 7-78-9Z', '#e0d5ce');
				b.path('M-108-29Q-79-73-15-74Q-73-65-84-46Z', '#eee1d9');
				[
					[-111, -22, 4],
					[-84, -38, 6],
					[-75, -26, 3],
					[-60, -54, 7],
					[-52, -36, 4],
					[-34, -66, 5],
					[-29, -51, 9],
					[-15, -60, 3],
					[-4, -68, 6],
					[3, -49, 4],
					[-94, -27, 3]
				].forEach(function (p) {
					b.dot(p[0], p[1], p[2], p[2] * 0.69, '#716b82', -0.37);
				});
			})
		);
		var arm = g(chest, -9, -36);
		s(
			arm,
			paint(78, 54, 70, 8, function (b) {
				b.path(
					'M-2-4Q-32-2-62 28Q-73 42-55 38Q-50 44-40 39Q-35 43-24 37Q2 26 4 10',
					b.wash(-5, 40, ['#b4acb7', '#857f96', '#66637b']),
					outline,
					2.5
				);
				b.path('M-55 38l21-16M-40 38l15-14', null, outline, 1.8);
				b.path('M-48 19Q-24 2-10 2', null, '#d7ced0', 2.4);
			})
		);
		var head = g(body, 0, 0, 'head');
		s(
			head,
			paint(114, 99, 52, 53, function (b) {
				b.path(
					'M-40 16C-58-35-20-57 11-44C30-36 30-19 47-14C65-7 54 22 29 32Q-5 48-31 30',
					b.wash(-48, 38, ['#eee0d8', '#b1aabb', '#978fa5', '#d3c4c9']),
					outline,
					2.9
				);
				b.path('M-38-20Q-18-54 12-39Q-18-46-38-20', '#ffeedb');
				b.dot(-27, -22, 6, 4, '#797489', -0.55);
				b.dot(-34, -9, 3.4, 3.5, '#82798a');
				b.dot(-14, -33, 4, 2.8, '#777085');
				b.path('M-30 25Q-6 27 8 6Q20-10 46-9Q61-5 48 16Q25 44-10 36Z', '#ffe7cf');
				b.dot(-10, 10, 10, 5, '#e69992', 0.15);
				b.path('M15 14Q26 25 43 9L45 1', null, ink, 2.5);
				b.path('M36-10Q41-16 54-12Q62-9 49 1Q45 4 41 0Z', ink, ink, 2);
				b.dot(44, -10, 4, 1.7, '#b1a2ab');
				b.path('M-4-25Q4-31 12-27', null, '#5c4a5d', 2.5);
				for (var j = 0; j < 6; j++)
					b.dot(15 + (j % 3) * 7, 3 + 6 * Math.floor(j / 3) - (j % 3), 1.45, 1.25, '#8a5e60');
			})
		);
		var eye = BS.scene.drawEye(stage, head, 9, -10, 0.89);
		var nose = g(head, 56, -9, 'nose');
		var whiskers = g(head, 20, 7, 'whiskers');
		s(
			whiskers,
			paint(81, 44, 58, 9, function (b) {
				for (var i = 0; i < 4; i++) {
					var path =
						'M' +
						(9 - i * 4) +
						' ' +
						(i - 4) +
						'Q-25 ' +
						(i * 3 - 7) +
						' ' +
						(-54 + i * 7) +
						' ' +
						(6 + i * 8);
					b.path(path, null, 'rgba(73,50,66,.57)', 2.7);
					b.path(path, null, '#fff6d9', 1.65);
				}
			})
		);
		return {
			body: body,
			chest: chest,
			head: head,
			arm: arm,
			whiskers: whiskers,
			tail: flippers,
			eye: eye,
			anchors: BS.scene.locateCast(stage, body, head, eye.eye, nose, flippers)
		};
	}

	/** @param {number} total @param {PixiStage} stage @param {Scenery} scenery @returns {SceneStory} */
	function build(total, stage, scenery) {
		BS.scene.coast(stage, scenery, { water: true, cliffX: -33, moonX: 372 });
		var size = BS.scene.sizeFor(Math.min(BS.scene.maxSteps, total)),
			scale = 0.74 + 0.6 * size;
		var radius = 24 + 16 * size;
		var bubble = stage.detail(100, 103, 50, 99, function (b) {
			var grad = b.ctx.createRadialGradient(-14, -22, 4, 0, -48, 48);
			grad.addColorStop(0, 'rgba(158,232,255,.42)');
			grad.addColorStop(0.69, 'rgba(143,185,243,.61)');
			grad.addColorStop(0.9, '#ffd0c2');
			grad.addColorStop(1, '#ffefa0');
			b.dot(0, -48, 47, 47, grad);
			b.path('M-46-47A46 46 0 0 1 45-58', null, '#fffde8', 4);
			b.path('M-39-29Q-17 9 26-14', null, '#aafffd', 4);
			b.dot(-19, -76, 13, 6, '#ffffff', -0.55);
			b.dot(-33, -62, 3.6, 3.6, '#ffffff');
			b.dot(29, -25, 9, 4, '#fff9c8', -0.72);
		});
		var ring = stage.paint(112, 19, 56, 9, function (b) {
			b.dot(0, 0, 55, 7, 'rgba(28,81,126,.36)');
			b.dot(0, 0, 45, 3, '#99e7e8');
			b.dot(-5, 4, 22, 1.6, '#fff6bf');
		});
		// Only the bubble lifts and stretches before it bursts. Its ring
		// stays flat on the water.
		/** @param {PIXI.Container} slot @param {number} amount */
		function swell(slot, amount) {
			var orb = /** @type {PIXI.Sprite} */ (slot.getChildByName('bubble'));
			orb.y = -12 * amount;
			orb.width = (bubble.w * radius * (1 - 0.1 * amount)) / 48;
			orb.height = (bubble.h * radius * (1 + 0.09 * amount)) / 48;
		}
		var trail = BS.scene.markerTrail(
			stage,
			total,
			total === 1 ? 236 : 84 + 87 * scale,
			558,
			function (node) {
				node.y = water;
				stage.sprite(node, ring, 0, 0, radius / 48);
				stage.sprite(node, bubble).name = 'bubble';
				swell(node, 0);
			}
		);
		skerry(stage, trail.home);
		// The shadow and the swimmer lie on the water, under the flowers
		// in the corners and the night wash.
		var shadow = stage.sprite(
			stage.world,
			stage.paint(260, 60, 130, 30, function (b) {
				b.dot(0, 0, 121, 24, 'rgba(26,66,103,.27)');
				b.dot(8, 0, 91, 16, 'rgba(28,63,106,.43)');
			}),
			0,
			water + 17
		);
		// Looking down through the water, follow the back and trailing flippers
		// between the last ripple of the dive and the nose breaking the surface.
		var swimmer = stage.group(stage.world, 0, 0, 'swimmer');
		var fins = stage.group(swimmer, -83, 1);
		var blade = stage.paint(60, 20, 54, 10, function (b) {
			b.path('M4-5Q-16-2-37-8Q-52-10-52-3Q-48 7-31 7L5 4Z', '#225576');
		});
		stage.sprite(fins, blade).rotation = 0.15;
		stage.sprite(fins, blade).rotation = -0.18;
		stage.sprite(
			swimmer,
			stage.paint(157, 56, 101, 24, function (b) {
				b.path(
					'M-99-3Q-70-4-52-13Q-24-25 4-17Q24-21 36-12L50-7Q55-2 45 3Q32 9 9 9Q-11 17-36 13L-98 5Z',
					'#225576'
				);
				b.path('M4 3Q-10 28-40 27Q-48 23-21 7Z', '#225576');
				b.path('M-63-6Q-30-25 3-13Q-36-13-63-6Z', '#3c86a0');
			})
		);
		var splash = stage.group(stage.front);
		var surface = stage.group(stage.front, 0, 0, 'seal');
		// Let the real silhouette break the surface as the seal rises.
		var mask = stage.front.addChild(new window.PIXI.Graphics());
		mask
			.beginFill(0xffffff)
			.drawRect(-300, -240, 1600, water + 240)
			.endFill();
		surface.mask = mask;
		var cast = seal(stage, surface);
		var wake = stage.sprite(stage.front, ring);
		var drop = stage.detail(16, 21, 8, 11, function (b) {
			b.path('M0-9Q12 3 3 7Q-8 10-6 1Z', '#9aebff', '#476d91', 1.4);
			b.dot(-2, 1, 1.7, 2.4, 'white');
		});
		var drip = stage.sprite(cast.whiskers, drop, -40, 21, 0.74);
		/** @type {PIXI.Sprite[]} */
		var spray = [];
		for (var i = 0; i < 7; i++) {
			var bead = stage.sprite(splash, drop, 0, 0, 0.62 * scale);
			bead.rotation = ((i - 3) * Math.PI) / 10;
			spray.push(bead);
		}
		var sleeping = 0,
			tilt = 0;
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			var f = a.frame;
			var puff = f.action === 'step' ? pulse(f.time - surfaceBreath, -70, 135, 480) : 0;
			cast.chest.scale.y = 1 + 0.052 * a.breath - 0.044 * puff;
			cast.head.rotation = tilt - 0.11 * a.peek + 0.108 * puff;
			cast.whiskers.rotation =
				0.04 * Math.sin(a.seconds * 4) * (1 - sleeping) + 0.32 * sleeping - 0.24 * puff;
			// Under the night wash the dark water hides more of the swimmer.
			swimmer.alpha *= 1 + 0.6 * a.night;
		});
		/** @param {number} x @param {number} depth @param {number} pitch @param {number} ashore @param {number} tuck */
		function pose(x, depth, pitch, ashore, tuck) {
			var landScale = scale + (1.02 - scale) * ashore;
			sleeping = tuck;
			cast.body.position.set(x, water + depth - 33 * ashore);
			cast.body.scale.set(landScale);
			cast.chest.rotation = -1.24 * (1 - ashore);
			cast.chest.position.set(24 * (1 - ashore), -4 * (1 - ashore));
			cast.head.position.set(11 + 32 * ashore, -56 + 14 * tuck);
			tilt = pitch + 0.29 * tuck;
			cast.arm.rotation = -0.33 * (1 - ashore) + 0.08 * tuck;
			cast.tail.rotation = -0.37 * ashore - 0.035 * tuck;
			shadow.position.set(x - 9 - 23 * ashore, water + 13 - 43 * ashore);
			var deep = ease(between(depth / landScale, 83, 132));
			shadow.width = 260 * (0.55 + 0.12 * deep) * landScale;
			shadow.height = 60 * (0.59 + 0.36 * deep) * landScale * (1 - 0.73 * ashore);
			shadow.alpha = 1 - 0.86 * deep;
			swimmer.visible = deep > 0;
			swimmer.alpha = 0.59 * deep;
			swimmer.position.set(x, water + (17 + 18 * deep) * landScale);
			swimmer.scale.set(landScale, landScale * (0.6 + 0.4 * deep));
			swimmer.rotation = 0.15 * pitch;
			fins.rotation = 0;
			// The ripple marks where the body meets the water. On the way
			// ashore that point slides back along the belly to the hind
			// flippers, then the ripple fades as they come out.
			var lean = 1.24 * (1 - ashore);
			var belly = 40 - 30 * Math.min(1, 2 * ashore);
			var along =
				ashore === 0
					? 18
					: lean < 0.1
						? 200
						: Math.min(
								200,
								((33 * ashore - depth) / landScale + 4 * (1 - ashore) + belly * Math.cos(lean)) /
									Math.sin(lean)
							);
			wake.position.set(
				x +
					2 * scale +
					landScale * (24 * (1 - ashore) - along * Math.cos(lean) - belly * Math.sin(lean)),
				water
			);
			wake.width = 174 * scale * (1 - 0.35 * between(along, 90, 150));
			wake.height = 17 * scale;
			wake.alpha = (1 - ease(between(along, 150, 200))) * (1 - 0.94 * deep);
		}
		/** @param {number} done */
		function place(done) {
			swell(trail.place(done, 0), 0);
			drip.visible = false;
			for (var j = 0; j < spray.length; j++) spray[j].visible = false;
			cast.eye.look(1, 0.6);
			pose(trail.x(done) - 50 * scale, 0, -0.08, 0, 0);
		}
		return {
			bed: {
				anchorX: 977,
				ground: water - 33,
				screenY: 415,
				scale: 2.35,
				letters: { x: 702, y: 241 }
			},
			ground: function () {
				return water;
			},
			anchors: cast.anchors,
			place: place,
			cues: {
				arrive: function (add, duration) {
					add(1300, 'splash', 0.78, 0.86);
					add(duration * greeting, 'coo');
				},
				step: function (add, done) {
					add(dive, 'dive', 0.85, 1 + 0.04 * (done % 3));
					add(pop, 'burst', 0.95, 1 + 0.09 * (done % 3));
					add(surfaceBreath, 'huff', 0.89, 1 - 0.046 * (done % 3));
					if (done + 1 === total) {
						add(finish + 520, 'splash', 0.43, 0.71);
						add(finish + 980, 'pat', 0.66);
					} else if (done % 2 === 0) add(finish + 1790, 'drop', 0.33, 1.54);
				},
				settle: function (add) {
					add(830, 'sigh', 0.64);
					add(2350, 'tuck', 0.54);
				}
			},
			arrive: function (done, p) {
				pose(
					trail.x(0) - 50 * scale - 108 * (1 - ease(between(p, 0, 0.64))),
					scale * (132 * (1 - ease(between(p, 0.06, 0.78))) - 17 * pulse(p, 0.51, 0.73, 1)),
					-0.08 -
						0.91 * (1 - ease(between(p, 0.44, 0.88))) -
						0.23 * pulse(p, greeting - 0.02, greeting + 0.13, greeting + 0.33),
					0,
					0
				);
			},
			step: function (done, t) {
				var swim = ease(between(t, 810, 2240)),
					slot = trail.place(done, swim);
				var x = trail.x(done) - 50 * scale + swim * (trail.x(done + 1) - trail.x(done));
				var dip = ease(between(t, 390, 1000)) - ease(between(t, rise, 2910));
				var pitch =
					-0.08 -
					0.37 * pulse(t, 0, 332, 634) +
					0.67 * pulse(t, 359, 711, 1100) -
					1.03 * pulse(t, 1550, 2280, 3110);
				var lift = pulse(t, 2600, 2980, 3740);
				var arc = pulse(t, 820, 1830, 3200);
				pose(
					x + 15 * scale * arc,
					scale * (153 * dip - 18 * lift - 12 * pulse(t, 0, 350, 554)),
					pitch,
					0,
					0
				);
				fins.rotation = 0.18 * Math.sin((t - dive) * 0.013);
				slot.visible = t < pop;
				swell(slot, pulse(t, 2330, pop, 2500));
				var f = between(t, pop, pop + 655);
				for (var j = 0; j < spray.length; j++) {
					var bead = spray[j];
					bead.visible = f > 0 && f < 1;
					bead.alpha = 1 - f * f;
					bead.position.set(
						slot.x + (j - 3) * (8 + 20 * f) * scale,
						water - radius - 4 * f * (1 - f) * (52 + 26 * Math.sin(j * 4)) * scale + radius * f
					);
				}
				stage.focus(x, 356, 1 + (0.2 + 0.31 * (1 - size)) * pulse(t, 0, 2310, finish));
			},
			rest: function (done, p) {
				var last = done === total;
				var look = done > 0 && !last ? pulse(p, 0.04, 0.38, 0.86) : 0;
				var up = last ? ease(p) : 0;
				var pull = last ? pulse(p, 0.26, 0.56, 0.86) : 0;
				var wet = done % 2 === 1 && !last;
				drip.visible = wet && p > 0.07 && p < 0.61;
				drip.y = 26 + 32 * ease(between(p, 0.41, 0.61));
				drip.alpha = pulse(p, 0.07, 0.39, 0.61);
				cast.eye.look(wet ? 1 - 2 * look : 1, 0.6 + 0.4 * look);
				pose(
					trail.x(done) - 50 * scale + (222 + 50 * scale) * up,
					-10 * pull,
					-0.08 + 0.27 * look - 0.27 * pulse(p, 0, 0.36, 1) * up,
					up,
					0
				);
				cast.arm.rotation -= 0.55 * pull;
				if (last) cast.tail.rotation += 0.17 * pulse(p, 0.59, 0.78, 1);
			},
			settle: function (p) {
				var down = ease(between(p, 0.32, 0.78));
				pose(780, 0, -0.08 + 0.11 * down + 0.14 * pulse(p, 0.04, 0.27, 0.48), 1, down);
			}
		};
	}
	BS.scene.register('seal', {
		title: 'Kópurin',
		asleepText: 'Kópurin svevur. Sov væl!',
		night: 'ripples',
		timing: { hold: 800, step: finish, rest: 3000, home: 1750 },
		beats: [
			{ label: 'Kavar', time: dive },
			{ label: 'Kemur upp', time: rise },
			{ label: 'Bløðran brestur', time: pop }
		],
		build: build
	});
})(window);
