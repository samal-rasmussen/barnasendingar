// @ts-check
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion,
		ease = m.ease,
		between = m.between,
		pulse = m.pulse;
	var skim = 1900,
		clear = 2850,
		finish = 4000;
	var drift = 397;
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
		return stage.sprite(
			home,
			stage.paint(210, 36, 105, 18, function (b) {
				b.dot(6, 0, 93, 13, 'rgba(34,34,57,.54)');
			}),
			784,
			366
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
			underside.alpha = 0.96 * pulse(a.frame.time, 160, skim, 3400);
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
		// Bring the breast in front of the bill only as the bird settles.
		// Give it the belly's exact outer curve so the head can tuck
		// behind it without a second outline appearing during the turn.
		var breast = s(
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
			breast: breast,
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

	// The camera travels with the bird. Keep the horizon level and run the
	// water past at different speeds, including during the count and hold.
	/** @param {PixiStage} stage @param {PIXI.Container} parent @param {number} y @param {number} speed @param {Piece} piece @param {Piece} [dusk] */
	function current(stage, parent, y, speed, piece, dusk) {
		var pair = stage.group(parent, 0, y);
		stage.sprite(pair, piece);
		stage.sprite(pair, piece, 960);
		var shade = stage.group(pair);
		if (dusk) {
			stage.sprite(shade, dusk);
			stage.sprite(shade, dusk, 960);
		}
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			pair.x = -Math.floor((a.seconds * speed) % 960);
			shade.alpha = a.night;
			shade.visible = !!dusk && a.night > 0;
		});
	}

	// The night wash over the foreground is thin this far up the screen,
	// while the sea behind turns navy. A second coat inside the same
	// outline lets the upper swells darken with it.
	/** @param {PixiStage} stage @param {number} h @param {number} y @param {string} outline @param {number} strength */
	function dusk(stage, h, y, outline, strength) {
		return stage.paint(960, h, 0, y, function (b) {
			b.path(outline, b.wash(20, h - y, ['rgba(26,31,84,' + strength + ')', 'rgba(26,31,84,0)']));
		});
	}

	/** @param {PixiStage} stage */
	function sea(stage) {
		var water = stage.group(stage.world);
		var far = 'M0 0C59 0 99-23 175-15S299 21 395 5S513-13 609-4S712 8 771-2S880 0 960 0V100H0Z',
			near = 'M0 0C85 0 129 17 218 1S360-12 479 2S614 9 740-6S866 0 960 0V131H0Z';
		current(
			stage,
			water,
			357,
			104,
			// The next swell always covers the sea below y = 427.
			stage.paint(960, 102, 0, 32, function (b) {
				b.path(far, b.wash(-16, 78, ['#5cbfc3', '#268ca4', '#17678e']));
				b.path(
					'M37 2Q143-26 226-3Q159-12 98 1ZM350 13Q426-7 529-5Q439-1 407 9ZM692 10L822-2Q773 11 692 10Z',
					'#7cd2cf'
				);
				b.path('M78 10L157 6M164 5L183 6M496 2L569 6M760 3L803 0', null, '#a4e2d9', 2);
			}),
			dusk(stage, 102, 32, far, 0.46)
		);
		current(
			stage,
			water,
			399,
			243,
			stage.paint(960, 151, 0, 20, function (b) {
				b.path(near, b.wash(-10, 119, ['#53c2c6', '#148bad', '#174c7b']));
				b.path(
					'M0 7C115 7 123 23 233 5S362 0 475 8S615 17 736 0S862 7 960 7V50H0Z',
					b.wash(0, 50, ['#2285a2', 'rgba(28,131,157,0)'])
				);
				for (var i = 0; i < 23; i++)
					b.dot(
						51 + ((i * 137) % 855),
						8 + ((i * 39) % 56),
						9 + ((i * 13) % 34),
						1 + (i % 2) * 0.55,
						i % 3 ? '#4aafbf' : '#91d7d6',
						0.05 * Math.cos(i * 3)
					);
			}),
			dusk(stage, 100, 20, near, 0.26)
		);
		return water;
	}

	/** @param {PixiStage} stage @param {PIXI.Container} layer */
	function rollers(stage, layer) {
		current(
			stage,
			layer,
			446,
			drift,
			stage.paint(960, 134, 0, 27, function (b) {
				b.path(
					'M0 0C94 0 126-35 239-13S390 18 512 0S640-26 754-6S901 0 960 0V107H0Z',
					b.wash(-20, 90, ['#5bcdd1', '#218eac', '#17688e', '#193f6a'])
				);
				b.path(
					'M0 6C90 6 160-25 243-6S392 28 540 3S706-8 795 8Q885 15 960 6V103H0Z',
					b.wash(-15, 76, ['#167ea0', '#19658e', '#184d77'])
				);
				b.path(
					'M77 0Q162-25 243-7L220-8Q265-1 314 13Q231-1 196 0Q167-8 77 0ZM454 17Q583-10 671-9Q599-3 533 15L541 10Z',
					'#68c7cb'
				);
				b.path(
					'M129-7L189-13M208-10L231-8M282 9L310 15M523 6L574-2M694-6L744 1M796 12L887 15',
					null,
					'#ade4db',
					2.4
				);
				b.path(
					'M28 39L85 36L198 39L103 40ZM265 69L410 65L350 70ZM504 35L718 25L662 31ZM774 48L840 48L927 44L857 50Z',
					'#409bb2'
				);
				for (var i = 0; i < 18; i++)
					b.dot(
						65 + ((i * 179) % 818),
						24 + ((i * 31) % 57),
						13 + ((i * 19) % 52),
						1.5 + (i % 2),
						i % 3 ? '#237ea1' : '#419bb4',
						0.09 * Math.sin(i)
					);
			})
		);
	}

	// A steep windward face and a long back. Only the breaking lips are
	// white, so the unbroken swells above and below never count as episodes.
	/** @param {PixiStage} stage */
	function breaker(stage) {
		return stage.detail(352, 120, 176, 101, function (b) {
			b.path(
				'M-175 1C-109-8-80-24-55-54Q-37-84-4-85C43-89 80-10 175 1Q138 22-104 11Z',
				b.wash(-87, 16, ['#99f0dc', '#34c9c0', '#1089a9', '#12668f', '#258bac'])
			);
			b.path(
				'M-157 2C-95-6-64-37-53-59Q-29-75-9-68Q-24-35-71-22Q-26-28 1-58Q-8-25-76-10Z',
				'#14648d'
			);
			b.path(
				'M-96-13Q-46-25-33-60M-75-8Q-11-25 1-61M-25-9Q1-17 17-44M27-37Q40-20 69-13M71-22Q94-10 129-4',
				null,
				'#64dcd3',
				3.2
			);
			b.path(
				'M-75-41Q-56-55-51-69Q-49-80-34-80Q-20-95-5-88Q8-94 21-81Q35-82 39-69Q53-69 55-53C70-49 69-29 106-20Q66-22 48-41Q36-39 31-54Q16-49 10-64Q0-58-9-67Q-25-61-33-68Q-38-54-51-55Q-57-43-75-41Z',
				b.wash(-92, -25, ['#ffffeb', '#e4ffff', '#8cdfe9'])
			);
			b.path(
				'M-65-57Q-43-88-19-81Q0-100 20-77Q1-85-14-74Q-35-80-65-57M19-74Q54-73 62-42L39-63Z',
				'#fffdeb'
			);
			b.path(
				'M-153 4Q-115 1-77-9L-86-3L-37-10Q-62 3-115 5ZM-38 4L46-2L28 4L106 4Q55 11-38 4Z',
				'#78d2d4'
			);
			b.dot(-49, -87, 5, 3, '#fffdee', -0.25);
			b.dot(-64, -79, 3.5, 3, '#fffdee');
			b.dot(29, -42, 3, 4, '#bafff5');
		});
	}

	/** @param {number} total @param {PixiStage} stage @param {Scenery} scenery @returns {SceneStory} */
	function build(total, stage, scenery) {
		var shore = stage.group(stage.foreground);
		BS.scene.coast(stage, scenery, { water: true, cliffX: -25, moonX: 373, flowerLayer: shore });
		var size = BS.scene.sizeFor(Math.min(BS.scene.maxSteps, total));
		var scale = 0.76 + 0.3 * size;
		var water = sea(stage);
		var level = 422;
		var cruiseX = 144 + 67 * size;
		var crossing = cruiseX + 71 * scale;
		var low = level - 46 * scale;
		var reflection = stage.sprite(
			water,
			stage.detail(244, 37, 122, 17, function (b) {
				b.dot(0, 0, 113, 11, 'rgba(14,47,85,.5)');
				b.path(
					'M-118-4L-36-9L-67-5L62-10L45-6L116-5L76 0L89 4L-18 3L-52 1L-29-2Z',
					'rgba(178,227,227,.71)'
				);
				b.path('M-82 7L-39 9M-21 12L22 9M36 7L64 7', null, '#c0f8fa', 2);
			}),
			0,
			level,
			scale
		);
		var wave = breaker(stage);
		/** @type {PIXI.Sprite[]} */
		var waves = [];
		for (var i = 0; i < Math.min(total, BS.scene.maxSteps + 1); i++) {
			var ridge = stage.sprite(water, wave);
			ridge.name = 'wave';
			waves.push(ridge);
		}
		// Draw the nearest breaker in front of those further out.
		water.addChild(waves[0]);
		rollers(stage, water);
		var home = stage.group(stage.front, 0, 0, 'home');
		/** @type {PIXI.Sprite | undefined} */
		var shadow;
		var bird = fulmar(stage);
		// Carry the body and its reflection over the smaller rolling swells
		// between breakers. Ease out the bob for the precisely timed pass.
		var riding = 0;
		var flightY = low;
		var flightPitch = 0;
		var nearWater = 0;
		var nod = 0,
			resting = 0;
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			if (water.visible) {
				var phase = ((a.seconds * drift + bird.bird.x - 182) * Math.PI) / 240;
				var rise = (1 + Math.cos(phase)) * riding;
				bird.bird.y = flightY - 10 * rise;
				bird.bird.rotation = flightPitch + 0.083 * Math.sin(phase) * riding;
				reflection.y = level - 8 * rise;
				reflection.alpha = nearWater * (0.86 + 0.14 * Math.sin(a.seconds * 12));
				for (var j = 0; j < waves.length; j++) {
					var ridge = waves[j];
					if (ridge.visible) {
						var distance = between(ridge.x, crossing + 90, crossing + 212);
						ridge.y = level + 5 * distance * Math.sin(a.seconds * 3.6 + ridge.x * 0.038);
					}
				}
			}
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
			bird.bird.rotation = 0;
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
			bird.breast.alpha = closed;
			// Draw the bill back over the breast before lowering it.
			bird.head.x = 49 - 41 * ease(between(tuck, 0, 0.8));

			bird.gaze.look(1, bankAngle + 0.2);
			bird.feet.scale.y = land * (1 - tuck);
			if (shadow) shadow.alpha = land;
			shore.y = 112 * (1 - land);
			water.y = 213 * land;
			water.visible = land < 1;
			nod = 0.02 + bankAngle * 0.24 + 0.49 * tuck;
		}
		// A shallow bank shows the length of the wing. Hold it out flat
		// through the turn so the bird can cross the top without paddling.
		/** @param {number} x @param {number} y @param {number} pitch @param {number} roll @param {number} landing */
		function fly(x, y, pitch, roll, landing) {
			pose(x, y, -0.62 * landing, landing, 0);
			flightY = y;
			flightPitch = pitch;
			var open = 1 - landing;
			riding = 0;
			bird.near.rotation += (0.3 + 0.42 * roll - pitch) * open;
			bird.near.scale.x += 0.32 * open;
			bird.near.scale.y += (0.045 - 0.04 * roll) * open;
			bird.far.rotation -= (0.11 + 0.12 * roll) * open;
			bird.far.scale.y -= (0.04 - 0.08 * roll) * open;
			bird.tail.rotation -= pitch * 0.44;
			nod -= pitch * 0.55;
			// Arrive at the standing gaze instead of snapping to it on touchdown.
			bird.gaze.look(1, (0.14 - 0.45 * pitch) * open - 0.42 * landing);
			reflection.x = x;
			nearWater = (1 - between(low - y, 0, 63)) * open;
		}

		// In the wide view each crest has its own gap. As one runs under
		// the bird, close up the remaining row without reordering it.
		/** @param {number} count */
		function spacing(count) {
			return count < 2 ? 265 : Math.min(227, (938 - first(count)) / (count - 0.5));
		}
		/** @param {number} count */
		function first(count) {
			return count <= 1 ? 641 : count === 2 ? 575 : 368 + 140 * BS.scene.sizeFor(count);
		}
		/** @param {number} done @param {number} t */
		function surf(done, t) {
			var left = total - done;
			if (!left) {
				for (var i = 0; i < waves.length; i++) waves[i].visible = false;
				return;
			}
			var count = Math.min(left, BS.scene.maxSteps);
			var next = Math.min(left - 1, BS.scene.maxSteps);
			var pan = ease(between(t, 1380, finish));
			var gap = spacing(count);
			var stride = gap + (spacing(next) - gap) * pan;
			var ahead = first(count);
			var following = ahead + gap + (first(next) - ahead - gap) * pan;
			for (var j = 1; j < waves.length; j++) {
				var ridge = waves[j];
				ridge.visible = j < left && (j < count || pan > 0);
				ridge.alpha = j === count ? pan : 1;
				ridge.position.set(following + (j - 1) * stride, level);
				ridge.width = 0.97 * stride;
				ridge.height = 27 + 0.28 * stride;
			}
			var crest = waves[0];
			crest.visible = t < clear;
			if (!crest.visible) return;
			var swell = ease(between(t, 750, skim));
			var fall = ease(between(t, skim + 120, clear));
			var distance = ahead - crossing;
			// Accelerate into the pass, then let the wave race astern.
			var speed = 0.51;
			var dx =
				t < skim
					? distance * (1 - Math.pow(t / skim, (speed * skim) / distance))
					: (skim - t) * speed;
			crest.position.set(crossing + dx, level);
			var breadth = 0.97 * gap * (1 - swell) + 405 * scale * swell;
			crest.width = left > 1 ? Math.min(breadth, 1.96 * (following - crest.x)) : breadth;
			crest.height = (27 + 0.28 * gap) * (1 - swell) + 120 * scale * swell * (1 - 0.72 * fall);
			crest.alpha = 1 - ease(between(t, clear - 290, clear));
		}

		/** @param {number} p */
		function land(p) {
			var fold = ease(between(p, 0.08, 0.8));
			var squash = pulse(p, 0, 0.13, 0.39);
			pose(785, 317 + 5 * squash, -0.62 * (1 - fold), 1, 0, fold);
			bird.feet.scale.y = 1 - 0.22 * squash;
			nod += 0.2 * squash + 0.16 * pulse(p, 0.25, 0.5, 0.88);
		}
		/** @param {number} done @param {SceneFrame['action']} action */
		function place(done, action) {
			// The previous flight's rest already has the same count as the
			// last flight. Wait for the new opening before painting the ledge.
			home.visible =
				done === total || (done === total - 1 && (action === 'hold' || action === 'step'));
			if (home.visible && !shadow) shadow = ledge(stage, home);
			home.x = done === total ? 0 : 330;
			surf(done, 0);
			reflection.alpha = 0;
			if (done === total) land(1);
			else fly(cruiseX, low, 0, 0, 0);
		}
		return {
			bed: { anchorX: 992, ground: 367, screenY: 404, scale: 2.42, letters: { x: 709, y: 249 } },
			ground: function (done) {
				return done === total ? 367 : level;
			},
			anchors: bird.anchors,
			place: place,
			cues: {
				arrive: function (add) {
					add(890, 'glide', 0.72, 0.82);
				},
				step: function (add, done) {
					// The swell builds for 800 ms before its loudest wash.
					// Keep that peak under the wing even when the pitch changes.
					var rate = 1 + 0.064 * ((done % 3) - 1);
					add(skim - 800 / rate, 'breaker', 0.88, rate);
					add(1190, 'glide', 0.54, 0.94);
					add(skim, 'surf', 0.68, 0.94);
					if (done + 1 === total) {
						add(2920, 'glide', 0.69, 1.1);
						add(finish, 'foot', 0.65);
						add(finish + 430, 'flutter', 0.56, 0.72);
					}
				},
				settle: function (add) {
					add(1120, 'wool', 0.7);
					add(2330, 'sigh', 0.55);
				}
			},
			arrive: function (done, p) {
				var enter = ease(between(p, 0.07, 0.96));
				fly(
					-162 + (cruiseX + 162) * enter,
					low - 74 * (1 - enter) - 16 * pulse(p, 0.45, 0.69, 1),
					0.15 * pulse(p, 0, 0.25, 0.55),
					0.57 * Math.sin(2 * Math.PI * p),
					0
				);
				// Leave the flower bank as the camera catches up to the bird.
				shore.y = 112 * ease(between(p, 0.12, 0.63));
				riding = enter;
			},
			step: function (done, t) {
				var last = done + 1 === total;
				var lift = pulse(t, skim - 740, skim - 30, skim + 740);
				var approach = pulse(t, 0, 640, 1270);
				var run = pulse(t, 350, skim, finish);
				var turn = last ? ease(between(t, 2410, finish)) : 0;
				var landing = last ? ease(between(t, 3430, finish)) : 0;
				home.x = 330 * (1 - (last ? ease(between(t, 2240, finish)) : 0));
				var x = cruiseX + (crossing - cruiseX) * run + (785 - cruiseX) * turn;
				var y = low - scale * 90 * lift;
				var pitch = -0.285 * pulse(t, 1100, 1510, skim) + 0.26 * pulse(t, skim, 2260, 2650);
				if (last) {
					y += (317 - low) * turn - 129 * pulse(t, 2500, 3310, finish);
					pitch += -0.48 * pulse(t, 2420, 2920, 3360) + 0.21 * pulse(t, 3350, 3650, finish);
				}
				var roll = 0.73 * approach + 0.93 * pulse(t, 1240, 1870, 2790);
				surf(done, t);
				fly(x, y, pitch, roll, landing);
				riding = ease(between(t, 0, 400)) - ease(between(t, 850, 1480));
				if (!last) riding += ease(between(t, 2330, 2900));
			},
			rest: function (done, p) {
				if (done === total) {
					land(p);
					return;
				}
				fly(cruiseX, low, 0, 0.57 * pulse(p, 0, 0.43, 1), 0);
				riding = 1 - ease(between(p, 0.76, 1));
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
			{ label: 'Yvir alduni', time: skim },
			{ label: 'Niður aftur', time: clear }
		],
		build: build
	});
})(window);
