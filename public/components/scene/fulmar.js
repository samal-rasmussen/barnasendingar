// @ts-check
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion,
		ease = m.ease,
		between = m.between,
		pulse = m.pulse;
	var plunge = 1840,
		flat = 3090,
		finish = 4000;
	var ink = '#414357';

	/** @param {PixiStage} stage @param {PIXI.Container} home */
	function ledge(stage, home) {
		stage.sprite(
			home,
			stage.detail(354, 325, 0, 75, function (b) {
				b.path(
					'M5 0L29-17L154-23L191-38L206-63L344-73V246H87L80 160L60 121L51 68L18 48Z',
					b.wash(-25, 217, ['#76768a', '#494d66', '#262e48']),
					ink,
					3
				);
				b.path(
					'M26 43L23 12L92 5L66 34L81 106L67 93L55 62ZM99 21L186-14L162 32L150 150L174 224L119 208L108 134L126 70ZM219-1L287-34L246 108L279 216L210 227L203 137Z',
					'#303553'
				);
				b.path('M70 39L95 26L87 84L93 101ZM166 81L205 17L177 121L192 169Z', '#818096');
				b.path(
					'M4 0L26-23L155-26L185-47L197-63L346-69V4L221-5L157 15L81 9L57 19L11 16Z',
					b.wash(-52, 23, ['#aba791', '#958996', '#625d7c'])
				);
				b.path(
					'M12-7Q33-37 144-29L184-46Q196-77 272-69L342-75V-30Q285-26 253-13Q231-21 201-14L146-10L71-16Z',
					b.wash(-60, 0, ['#a3bd56', '#658149', '#526247'])
				);
				b.path('M14-8Q38-35 140-26Q55-27 14-8M9 0L67-7L163-3L119 3L62-1Z', '#d8d08e');
				for (var i = 0; i < 35; i++)
					b.dot(
						24 + ((i * 47) % 248),
						-8 + Math.sin(i * 3.7) * 7,
						1 + (i % 4),
						1.4,
						i % 2 ? '#c0ac94' : '#726579'
					);
			}),
			684,
			367
		);
	}

	/** @param {PixiStage} stage */
	function fulmar(stage) {
		var s = stage.sprite,
			g = stage.group,
			paint = stage.detail;
		var bird = g(stage.front, 0, 0, 'fulmar');
		var body = g(bird);
		var tail = g(body, -54, 4);
		s(
			tail,
			paint(66, 38, 62, 22, function (b) {
				b.path(
					'M0-13L-51-17Q-61-16-55-11Q-65-7-53-3Q-60 2-49 3Q-50 7-39 7L0 10Z',
					'#cad0df',
					ink,
					2.3
				);
				b.path('M-55-11L-13-6M-53-3L-12-1M-49 3L-16 4', null, '#9094af', 1.8);
			})
		);
		var feet = g(body, 2, 23, 'feet');
		var foot = paint(39, 29, 16, 3, function (b) {
			b.path('M-2 0L-9 17L-14 20L17 21L12 16L-3 13L4 0', '#abb6c6', ink, 2.3);
			b.path('M2 16L7 20M8 16L14 20', null, '#696279', 1.5);
		});
		s(feet, foot, 7, -3);
		s(feet, foot, -9, 0);

		// The long outer primaries sweep back as the bird comes in to land.
		var wing = paint(150, 168, 110, 156, function (b) {
			b.path(
				'M29-2Q26-54-11-97Q-51-130-100-149Q-111-150-96-135L-83-121Q-102-131-89-115L-70-99Q-91-107-77-91L-60-76Q-73-77-67-66L-54-51Q-60-43-50-37Q-54-28-42-20Q-46-10-29-5L-17 3Q-3 14 29-2Z',
				b.wash(-144, 5, ['#525975', '#828da8', '#b7c4d3', '#dce1e8']),
				ink,
				2.4
			);
			b.path(
				'M-94-143Q-41-113-19-77L-64-107L-34-81L-68-96L-29-65L-56-73Q-19-33 16-27L3-55L-11-91Z',
				'#9ca9c2'
			);
			b.path(
				'M-100-146Q-34-120-7-88Q20-57 27-11Q14-33 5-34Q-4-49-15-50Q-14-63-28-65Q-31-77-42-76Q-55-99-100-146Z',
				'#cdd8e4'
			);
			b.path(
				'M-81-120L-46-95M-71-99L-43-82M-62-77L-30-57M-55-52L-23-36M-50-37L-22-24M-40-20L-17-14',
				null,
				'#707a92',
				1.8
			);
		});
		var far = g(body, 1, -9);
		s(far, wing);
		s(
			body,
			paint(172, 90, 95, 50, function (b) {
				b.path(
					'M-91 2Q-69-5-49-20Q4-50 42-32Q61-23 66 5Q52 48-14 30Q-53 17-91 9Z',
					b.wash(-22, 36, ['#ccd2de', '#fffef1', '#fffae6', '#cdc8ce']),
					ink,
					2.6
				);
				b.path('M-79 2Q-43-29 10-32L-17-16L-54 0Z', '#959fb7');
			})
		);
		var folded = g(body, 6, -14);
		s(
			folded,
			paint(134, 61, 110, 29, function (b) {
				b.path(
					'M14-11Q-7-37-53-17L-104 8Q-106 14-91 14Q-97 20-81 19Q-39 31-3 22Q25 11 14-11Z',
					b.wash(-24, 26, ['#c2cadb', '#949fb9', '#6a718c']),
					ink,
					2.5
				);
				b.path('M-101 9L-50-5Q-48 2-34-1Q-35 8-22 5Q-27 12-39 13L-85 15Z', '#525870');
				b.path(
					'M-81 9L-48 4M-69 13L-42 9M-64-3Q-57 1-46-6Q-43 1-33-5Q-29 2-19-3Q-16 6-6 1',
					null,
					'#e2e4ea',
					2
				);
			})
		);
		var near = g(body, 1, 0, 'wing');
		s(near, wing);
		var underside = s(
			near,
			paint(150, 168, 110, 156, function (b) {
				b.path(
					'M25-3Q17-79-59-119L-33-83L-50-89L-23-60L-43-63Q-35-38-14-29L-28-27Q-18-4 25-3Z',
					b.wash(-90, 0, ['#bbbfd4', '#f5f2ed', '#fffeef'])
				);
				b.path('M-25-64L-5-39M-31-48L-8-29M-20-31L-5-20', null, '#ced0dc', 2.4);
			})
		);
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			underside.visible = a.frame.done % 2 === 1;
			underside.alpha = 0.96 * pulse(a.frame.time, 160, plunge, 3400);
			if (a.frame.action !== 'step') underside.visible = false;
		});
		var point = g(near, -101, -148, 'wingtip');
		var head = g(body, 49, -22, 'head');
		s(
			head,
			paint(106, 86, 49, 48, function (b) {
				b.path(
					'M-43 1C-40-45-1-54 24-36Q38-26 38-4Q43 20 18 29Q-1 38-38 16',
					b.wash(-44, 29, ['#fffdf2', '#fffef6', '#f9eee0', '#dad5d6']),
					ink,
					2.5
				);
				b.path('M-38-8Q-32-30-7-34', null, '#fff', 4);
				b.path('M-19-9Q-4-25 15-18L28-7L15 2Q-3 4-19-9', '#9c9aaa');
				b.dot(3, 11, 10, 4.6, '#efaf97', -0.1);
				b.path('M21-8Q41-11 51-3Q57 4 49 12Q47 4 39 7Q31 11 23 6Z', '#eeb34b', '#59404a', 2.2);
				b.path('M22 0Q43 2 47-1Q50-1 51 6', null, '#a96238', 1.9);
				b.path('M19-7Q22-15 35-14L39-8Q36-5 19-7Z', '#efcc81', '#635361', 1.9);
				b.dot(34, -10, 3, 1.8, '#61444a');
				b.path('M23-13L31-14', null, '#fff1bb', 1.4);
			})
		);
		// This is the front of the breast, always in front of the bill.
		// Give it the belly's exact outer curve so the head can tuck
		// behind it without a second outline appearing during the turn.
		s(
			body,
			paint(95, 46, 19, 3, function (b) {
				b.path(
					'M-14 30Q8 30 26 22Q39 18 46 10L45 14Q59 6 66 5Q52 48-14 30',
					b.wash(4, 36, ['#fffef1', '#fffae6', '#cdc8ce'])
				);
				b.path('M27 22Q39 18 46 10L45 14Q59 6 66 5', null, '#756477', 2.1);
				b.path('M66 5Q52 48-14 30', null, ink, 2.6);
			})
		);
		var gaze = BS.scene.drawEye(stage, head, 6, -8, 0.82);
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			body.scale.y = 1 + 0.045 * a.breath;
			feet.y = 44 / body.scale.y - 21;
		});
		return {
			bird: bird,

			head: head,
			near: near,
			far: far,
			tail: tail,
			folded: folded,
			feet: feet,
			gaze: gaze,
			anchors: BS.scene.locateCast(stage, bird, head, gaze.eye, point, feet)
		};
	}

	/** @param {number} total @param {PixiStage} stage @param {Scenery} scenery @returns {SceneStory} */
	function build(total, stage, scenery) {
		BS.scene.coast(stage, scenery, { water: true, cliffX: -25, moonX: 373 });
		var size = BS.scene.sizeFor(Math.min(BS.scene.maxSteps, total)),
			scale = 0.67 + 0.39 * size;
		var puff = stage.detail(133, 76, 66, 46, function (b) {
			b.path(
				'M-56 13Q-71-11-40-14Q-29-52 4-36Q22-45 32-21Q59-20 58-3Q73 20 42 21Q13 31-9 23Q-40 29-56 13Z',
				b.wash(-40, 26, ['#fffff3', '#fff3dd', '#e9e3ef', '#bfbadd']),
				'#817caa',
				2.5
			);
			b.path('M-47-8Q-29-12-24 0Q-17-32 9-30Q-22-47-36-10Z', '#fff');
			b.path('M-48 7Q-36 24-20 14Q-8 24 9 17Q22 25 38 13Q46 16 56 9', null, '#f7eff7', 4);
		});
		var bank = stage.sprite(
			stage.world,
			stage.paint(1070, 104, 0, 46, function (b) {
				for (var i = 0; i < 21; i++)
					b.dot(
						i * 53 - 27,
						6 * Math.sin(i * 18),
						100,
						14 + (i % 5) * 5,
						b.wash(-25, 35, [
							'rgba(244,244,255,.25)',
							'rgba(224,239,255,.72)',
							'rgba(183,205,245,.12)'
						])
					);
			}),
			0,
			452
		);
		// Fly behind the cloud's rim. Only the next puff lifts into the
		// flight path, leaving the rest of the count down by the water.
		var wake = stage.group(stage.front);
		var bird = fulmar(stage);
		var cloudScale = 0.39 + 0.47 * size;
		var level = 384;
		var trail = BS.scene.markerTrail(stage, total, 188 * scale, 618, function (node) {
			node.y = level;
			stage.sprite(node, puff, 0, 0, cloudScale).name = 'mist';
		});
		ledge(stage, trail.home);
		var tuft = stage.detail(84, 49, 42, 27, function (b) {
			b.path(
				'M-39 3Q-40-10-28-8Q-18-27-3-17Q11-24 19-12Q40-13 39 4Q32 18 14 12Q-4 21-14 13Q-33 19-39 3Z',
				b.wash(-18, 15, ['#fffef3', '#fffaea', '#d1cce8'])
			);
			b.path('M-32-2Q-23-12-16-9Q-8-20 0-12', null, 'white', 3);
		});
		// Small shreds of the same cloud roll off the wings as the bird clears it.
		/** @type {PIXI.Sprite[]} */
		var spray = [];
		for (var i = 0; i < 7; i++) spray.push(stage.sprite(wake, tuft));
		// A tiny cap of mist clings to the bill until the bird shakes it free.
		var cap = stage.sprite(bird.head, tuft, 44, -12, 0.36);
		var shadow = stage.sprite(
			stage.world,
			stage.paint(210, 36, 105, 18, function (b) {
				b.dot(0, 0, 99, 13, 'rgba(34,34,57,.54)');
			}),
			784,
			366
		);
		var nod = 0,
			resting = 0;
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			bird.head.rotation = nod - a.peek * 0.19;
			bird.head.y = -22 + ease(between(resting, 0.32, 1)) * 10 - 5 * a.peek;
		});
		// Sweep the primaries back along the tail before the folded coverts
		// take over. The feet can reach the ledge with both wings still open.
		/** @param {number} x @param {number} y @param {number} bankAngle @param {number} land @param {number} tuck @param {number} [fold] */
		function pose(x, y, bankAngle, land, tuck, fold) {
			var sweep = fold || 0;
			var closed = ease(between(sweep, 0.81, 1));
			resting = tuck;
			bird.bird.position.set(x, y);
			bird.bird.scale.set(scale + (1.07 - scale) * land);
			bird.bird.rotation = bankAngle * 0.1 * (1 - land);
			bird.far.scale.set(1 - 0.22 * sweep, 0.65 + 0.17 * bankAngle - 0.26 * sweep);
			bird.far.rotation = -0.81 * sweep;
			bird.near.scale.set(
				0.95 - 0.35 * bankAngle - 0.18 * sweep,
				-(0.49 + 0.32 * bankAngle - 0.1 * sweep)
			);
			bird.near.rotation = -bankAngle * 0.29 + 0.58 * sweep;
			bird.tail.rotation = -bankAngle * 0.14;
			bird.near.alpha = 1 - closed;
			bird.far.alpha = 1 - closed;
			bird.folded.alpha = closed;
			// Draw the bill back over the breast before lowering it.
			bird.head.x = 49 - 41 * ease(between(tuck, 0, 0.8));

			bird.gaze.look(1, bankAngle + 0.2);
			bird.feet.scale.y = land * (1 - tuck);
			shadow.alpha = land;
			nod = 0.02 + bankAngle * 0.24 + 0.49 * tuck;
		}
		/** @param {number} done @param {number} amount */
		function blanket(done, amount) {
			bank.alpha = (0.85 * (done + amount)) / total;
			bank.x = -110 * (1 - (done + amount) / total);
		}
		var cruising = 211;
		/** @param {number} p */
		function land(p) {
			var fold = ease(between(p, 0.08, 0.8));
			var squash = pulse(p, 0, 0.13, 0.39);
			pose(785, 317 + 5 * squash, -0.62 * (1 - fold), 1, 0, fold);
			bird.feet.scale.y = 1 - 0.22 * squash;
			nod += 0.2 * squash + 0.16 * pulse(p, 0.25, 0.5, 0.88);
		}
		/** @param {number} done */
		function place(done) {
			var slot = trail.place(done, 0);
			slot.y = level;
			wake.visible = false;
			cap.visible = false;
			bird.gaze.blink(0);
			slot.scale.set(1);
			blanket(done, 0);
			if (done === total) land(1);
			else pose(trail.x(done), cruising, 0, 0, 0);
		}
		return {
			bed: { anchorX: 992, ground: 367, screenY: 404, scale: 2.42, letters: { x: 709, y: 249 } },
			ground: function () {
				return 367;
			},
			anchors: bird.anchors,
			place: place,
			cues: {
				arrive: function (add) {
					add(890, 'flap', 0.63, 0.82);
				},
				step: function (add, done) {
					add(plunge, 'glide', 0.81, 0.92);
					add(2230, 'flap', 0.53, 1.05);
					add(2760, 'wool', 0.36, 1.37);
					if (done + 1 === total) {
						add(3370, 'flap', 0.65, 0.82);
						add(finish, 'foot', 0.65);
						add(finish + 430, 'flap', 0.45, 0.72);
					}
				},
				settle: function (add) {
					add(1120, 'wool', 0.7);
					add(2330, 'sigh', 0.55);
				}
			},
			arrive: function (done, p) {
				var inView = ease(between(p, 0.06, 0.94));
				pose(
					-162 + (trail.x(0) + 162) * inView,
					cruising + 221 * (1 - inView) - 42 * pulse(p, 0.35, 0.67, 1),
					0.75 * Math.sin(p * 2 * Math.PI),
					0,
					0
				);
			},
			step: function (done, t) {
				var last = done + 1 === total;
				// Lean up into the wind, plunge through one puff, then
				// follow a rising arc with the wings stretched out.
				var pan = ease(between(t, 1310, 3080));
				var slot = trail.place(done, pan);
				var start = trail.x(done),
					advance = trail.x(done + 1) - start;
				var dip = pulse(t, 770, 1990, 2900);
				var soar = pulse(t, 2100, 2830, 3930);
				var lean = pulse(t, 0, 615, 1350);
				var landing = last ? ease(between(t, 2960, finish)) : 0;
				var run = ease(between(t, 210, 3150));
				var x =
					start +
					advance * run +
					Math.max(0, 22 * scale - 0.2 * advance) * pulse(t, 1650, 2630, finish);
				if (last) x += 167 * ease(between(t, 2260, finish));
				var y = cruising - 24 * lean + 119 * dip - 42 * soar + (317 - cruising) * landing;
				var roll = 0.72 * lean - 0.66 * dip + 0.91 * soar - 0.62 * landing;
				pose(x, y, roll, landing, 0);
				bird.bird.rotation =
					0.47 * pulse(t, 610, 1500, 2130) -
					0.42 * pulse(t, 2010, 2470, 3070) +
					0.21 * pulse(t, 2920, 3410, finish) * (last ? 1 : 0);
				nod = 0.02 + 0.32 * lean + 0.11 * dip - 0.18 * soar - 0.62 * 0.24 * landing;
				bird.gaze.look(1, 0.2 + 0.75 * lean - 0.65 * soar - 0.62 * landing);
				var swell = pulse(t, 960, plunge, flat);
				var scatter = ease(between(t, 1980, flat));
				var centre = start + 0.59 * advance + 67 * scale;
				slot.x += (centre - slot.x) * swell - 62 * scale * scatter;
				slot.y = level - 67 * swell + 62 * scatter;
				slot.visible = t < flat;
				var grow = 1 + ((1.24 * scale) / cloudScale - 1) * swell;
				slot.scale.set(grow + 1.7 * scatter, grow * (1 - 0.92 * scatter));
				slot.alpha = 1 - ease(between(t, 2100, flat));
				wake.visible = t > plunge && t < flat;
				if (wake.visible) {
					var u = between(t, plunge, flat);
					var spread = 1 - (1 - u) * (1 - u);
					for (var j = 0; j < spray.length; j++) {
						var piece = spray[j];
						var side = j % 2 === 0 ? -1 : 1;

						piece.position.set(
							centre + side * (17 + spread * (62 + 9 * j)) * scale,
							317 +
								(24 * Math.sin(j * 3.5) -
									Math.sin(Math.PI * u) * (30 + 12 * (j % 3)) +
									84 * u * u) *
									scale
						);
						piece.width = (45 + 8 * j) * scale;
						piece.height = piece.width * (0.64 - 0.4 * u);
						piece.rotation = side * (0.49 * u - 0.46);
						piece.alpha = pulse(u, 0, 0.24, 0.93);
					}
				}
				var shake = pulse(t, 2420, 2670, 2900) - pulse(t, 2670, 2860, 3100);
				nod += 0.18 * shake;
				bird.gaze.blink(pulse(t, 1490, 1840, 2320) + pulse(t, 2680, 2830, 2990));
				var loose = between(t, 2760, 3340);
				cap.visible = t >= 1960 && loose < 1;
				cap.position.set(45 - 57 * loose, -12 - 72 * loose);
				cap.rotation = -0.25 + loose;
				cap.alpha = ease(between(t, 1960, 2140)) * (1 - loose);
				blanket(done, scatter);
				stage.focus(
					Math.min(960, Math.max(0, 2 * x - 480)),
					295 - 180 * soar,
					1 + (0.19 + 0.19 * (1 - size)) * pulse(t, 0, 2000, finish)
				);
			},
			rest: function (done, p) {
				if (done === total) {
					land(p);
					return;
				}
				var glide = pulse(p, 0, 0.43, 1);
				pose(trail.x(done), cruising - 18 * glide, -0.39 * glide, 0, 0);
				nod += 0.31 * glide;
			},
			settle: function (p) {
				var tuck = ease(between(p, 0.18, 0.82));
				pose(785, 317 + 15 * tuck, 0, 1, tuck, 1);
				nod += 0.23 * pulse(p, 0.04, 0.29, 0.52);
			}
		};
	}
	BS.scene.register('fulmar', {
		title: 'Havhesturin',
		asleepText: 'Havhesturin svevur. Sov væl!',
		night: 'waves',
		timing: { hold: 800, step: finish, rest: 3000, home: 1500 },
		beats: [
			{ label: 'Sveimar', time: 900 },
			{ label: 'Ígjøgnum mjørkan', time: plunge },
			{ label: 'Mjørkin legst', time: flat }
		],
		build: build
	});
})(window);
