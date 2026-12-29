// @ts-check
/** @typedef {{water:boolean, moonX:number, cliffX:number, bankScale?:number}} CoastSetting */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;

	// A vertical gradient repeats the same colour across the row. When the
	// rows align with the canvas, skip per-pixel smoothing. Keep it after a
	// resolution drop, when the texture has more rows than the output.
	/** @param {PixiStage} stage @param {PIXI.Container} parent @param {Piece} piece */
	function washStrip(stage, parent, piece) {
		var strip = stage.sprite(parent, piece);
		strip.width = BS.scene.width;
		var base = piece.texture.baseTexture;
		var modes = window.PIXI.SCALE_MODES;
		function filter() {
			base.scaleMode =
				piece.h * stage.app.renderer.resolution === base.height ? modes.NEAREST : modes.LINEAR;
		}
		filter();
		stage.root.on('resolution', filter);
		return strip;
	}

	/** @param {PixiStage} stage @param {Paint} paint @param {CoastPieces} art @param {CoastSetting} setting */
	function inlet(stage, paint, art, setting) {
		var group = stage.group,
			sprite = stage.sprite,
			root = stage.background;
		var water = setting.water;
		// Wide washes need only a strip of colour. The gradients don't change with the output size.
		/** @param {string[]} colours @param {number} stop @param {number} height */
		function wash(colours, stop, height) {
			return washStrip(
				stage,
				root,
				paint(8, height, 0, 0, function (b) {
					b.ctx.fillStyle = b.wash(0, stop, colours);
					b.ctx.fillRect(0, 0, 8, height);
				})
			);
		}
		// Multiples of three keep rows aligned at 720p (4/3 scale) too.
		var daylight = wash(['#62bddd', '#abe4e7', '#fff4c8'], 258, 267);
		var sunset = wash(['#747fc2', '#f59791', '#ffcc8f', '#fff5c1'], 266, 267);
		var night = wash(['#182057', '#374589', '#776798', '#f4a493'], 300, 267);
		/** @param {number} r @param {string} colour */
		function light(r, colour) {
			return paint(r * 2, r * 2, r, r, function (b) {
				var halo = b.ctx.createRadialGradient(0, 0, 0, 0, 0, r);
				halo.addColorStop(0, 'rgba(' + colour + ',0.9)');
				halo.addColorStop(0.38, 'rgba(' + colour + ',0.45)');
				halo.addColorStop(1, 'rgba(' + colour + ',0)');
				b.dot(0, 0, r, r, halo);
			});
		}
		var sun = group(root, 0, 0, 'sun');
		sprite(sun, light(150, '255,222,126'), 0, 0, 1.55);
		sprite(
			sun,
			paint(100, 100, 50, 50, function (b) {
				b.dot(0, 0, 46, 46, b.wash(-40, 46, ['#fffdd2', '#ffed96']));
				b.path('M-32-18Q-22-35 0-36', null, '#fffef1', 5);
			})
		);
		var moon = group(root, setting.moonX, 133);
		sprite(moon, light(132, '255,220,156'), 0, 0, 0.91);
		sprite(
			moon,
			paint(100, 100, 50, 50, function (b) {
				b.path(
					'M7-40C-16-42-42-24-40 2C-37 44 18 57 39 11C4 23-16-14 7-40Z',
					b.wash(-35, 40, ['#fffde1', '#ffe79e'])
				);
				b.path('M-30 10Q-26 24-11 29', null, '#fff9d9', 4.2);
			})
		);
		var stars = group(root);
		var point = paint(20, 20, 10, 10, function (b) {
			b.path('M0-9Q1-1 8 0Q1 1 0 9Q-1 1-8 0Q-1-1 0-9Z', '#fff3bf');
		});
		var starSet = paint(960, 213, 0, 0, function (b) {
			for (var i = 0; i < 91; i++) {
				var r = 0.55 + 0.38 * (i % 4);
				var x = (i * 313 + 19) % 953;
				var y = 9 + ((i * i * 37 + 101 * i + 6) % 196);
				if (y < 184 - Math.abs(x - 478) * 0.32 && Math.abs(x - moon.x) > 44)
					b.dot(x, y, r, r, i % 3 ? '#ffefc2' : '#ecf9ff');
			}
		});
		sprite(stars, starSet);
		/** @type {PIXI.Container[]} */
		var twinkles = [];
		var i;
		for (i = 0; i < 8; i++) {
			var x = 51 + i * 121;
			var nearMoon = Math.abs(x - moon.x) < 52;
			twinkles.push(
				sprite(
					stars,
					point,
					x,
					18 + ((i * 137 + 37) % (i === 0 || i > 5 || nearMoon ? 45 : 108)),
					0.55 + 0.16 * (i % 4)
				)
			);
		}
		var clouds = group(root);
		sprite(clouds, art.cloud, 23, 32, 0.92);
		sprite(clouds, art.cloud, 680, 7, 0.82);
		sprite(clouds, art.cloud, 365, 121, 0.41);
		var coast = group(root);
		sprite(
			coast,
			paint(960, 160, 0, 0, function (b) {
				b.path(
					'M0 146L199 32L258 29Q295 79 347 81L371 95L436 108L455 118Q482 111 513 93L537 91L549 81L564 77L575 64L587 63L602 56L617 59L624 73L639 80L654 94L674 98L701 72L714 53L863 27L960 32V156H0Z',
					'#92aaaf'
				);
				b.path(
					'M494 112Q555 95 573 79L603 77L621 72L627 78L605 85L559 93L538 106ZM568 112L614 93L642 89L658 97L620 99Z',
					'#839fab'
				);
				b.path(
					'M409 154L476 131Q504 123 524 111L561 106L589 92L633 90L656 99L699 83L787 54L960 33V160H0Z',
					'#6c909e'
				);
				b.path(
					'M482 155Q509 147 544 130L569 128Q581 120 594 118L614 115L634 103L662 103L717 85L777 85L960 38V160H0Z',
					'#517d90'
				);
			}),
			0,
			112
		);
		// The fixed meadow covers the shore below y=395. Stop the sea,
		// reflection and shade there, keeping the original gradient stops.
		var sea = group(root, 0, 263);
		sprite(
			sea,
			paint(960, water ? 282 : 132, 0, 0, function (b) {
				b.ctx.fillStyle = b.wash(0, 276, ['#b9e3d3', '#56b5be', '#328da9', '#205e8a']);
				b.ctx.fillRect(0, 0, 960, 282);
				b.path(
					'M0 86Q174 59 372 90T767 86T980 85V126Q733 88 523 118T0 121Z',
					'rgba(28,127,156,.22)'
				);
				b.path('M0 195Q133 177 350 204T798 199T980 205V282H0Z', 'rgba(99,215,206,.13)');
				for (var j = 1; j < 340; j++) {
					var y = 4 + ((j * 157 + 3 * j * j) % 276);
					b.dot(
						(j * j * 47 + 17 * j) % 963,
						y,
						2 + ((j * 41) % 21) * (0.4 + y / 208),
						0.3 + (j % 3) * 0.32 + y / 322,
						j % 4 ? 'rgba(236,255,232,.32)' : 'rgba(14,90,137,.22)'
					);
				}
			})
		);
		var reflected = group(sea);
		sprite(
			reflected,
			paint(228, water ? 258 : 132, 114, 0, function (b) {
				for (var j = 0; j < 82; j++) {
					var y = 2 + ((j * 31) % 254);
					b.dot(
						Math.sin(j * 26) * (24 + y * 0.29),
						y,
						5 + ((j * 91) % 23),
						0.62 + (j % 5) * 0.21,
						'#fff5bd'
					);
				}
			})
		);
		var cliffs = group(root, setting.cliffX, water ? 52 : 47);
		cliffs.scale.set(1, water ? 0.98 : 1);
		sprite(cliffs, art.cliffs);
		// A narrow line below the waterfall and a broken reflection tuck the
		// cliffs into the sea, without moving the basalt itself.
		var washLine = group(root, cliffs.x, cliffs.y);
		washLine.scale.set(1, water ? 0.98 : 1);
		sprite(
			washLine,
			paint(1060, 83, 0, -207, function (b) {
				b.path(
					'M0 281L111 270L199 263L268 251L350 240L494 221L436 231L354 245L276 255L207 267L119 273L0 286Z',
					'rgba(38,91,106,.28)'
				);
				b.path(
					'M125 270L159 267M172 267L213 262M282 254L338 245M368 240L404 235M718 222L771 230M802 234L856 241M875 243L933 251',
					null,
					'rgba(230,255,232,.71)',
					1.45
				);
				b.path('M776 238L839 242L905 254L965 262L952 265L867 249Z', 'rgba(26,102,119,.28)');
			})
		);
		// Broken highlights run down the fall, fading into the little pool.
		var stream = group(washLine, 111, 113);
		var streak = paint(6, 29, 3, 0, function (b) {
			b.path('M0 2Q-1 10 0 25', null, '#ffffff', 2.25);
		});
		var waterA = sprite(stream, streak),
			waterB = sprite(stream, streak);
		var mist = group(washLine, 108, 267);
		sprite(
			mist,
			paint(57, 16, 28, 10, function (b) {
				b.dot(-12, -3, 7, 2, '#dbffe5');
				b.dot(5, -4, 10, 4, '#ecffe8');
				b.dot(0, 0, 26, 1.3, '#f9ffed');
			})
		);
		var boat = group(root);
		sprite(boat, art.boat, 0, 0, 0.58);
		/** @type {PIXI.Container[]} */
		var gulls = [];
		for (i = 0; i < 3; i++) {
			var bird = group(root);
			sprite(bird, art.gull);
			gulls.push(bird);
		}
		/** @type {PIXI.Container[]} */
		var glints = [];
		for (i = 0; i < (water ? 20 : 8); i++) {
			var glint = group(root, (i * 83 + 125) % 960, water ? 335 + i * 9 : 290 + i * 6);
			sprite(glint, art.ripple, 0, 0, 0.7);
			glints.push(glint);
		}
		var shade = wash(
			['rgba(31,39,92,0.27)', 'rgba(31,39,92,0.52)', 'rgba(22,28,83,0.76)', 'rgba(26,31,84,0.63)'],
			465,
			water ? 540 : 396
		);
		var trail = group(root, moon.x, 274);
		var silver = paint(135, 182, 67, 0, function (b) {
			for (var j = 0; j < 43; j++)
				b.dot(
					(14 + j * 0.96) * Math.sin(j * 7),
					j * 4,
					3 + (j % 7) * 1.8,
					0.54 + 0.31 * (j % 3),
					'#ffefc7'
				);
		});
		sprite(trail, silver);
		root.addChild(stars);
		root.addChild(moon);
		// These are the window positions in the distant village, in cliff coordinates.
		var lamps = group(root, cliffs.x, cliffs.y);
		lamps.scale.set(1, water ? 0.98 : 1);
		var lit = light(12, '255,192,89');
		var pane = paint(5, 5, 2.5, 2.5, function (b) {
			b.dot(0, 0, 1.7, 1.9, '#fff1a8');
		});
		var houses = [
			[892, 180],
			[913, 176],
			[854, 194],
			[880, 200],
			[921, 199],
			[790, 219],
			[815, 213],
			[853, 220],
			[867, 222],
			[903, 224],
			[924, 224],
			[939, 219]
		];
		houses.forEach(function (p) {
			sprite(lamps, lit, p[0], p[1], 0.8);
			sprite(lamps, pane, p[0], p[1]);
		});
		stage.root.on('pose', function (/** @type {SceneMoment} */ moment) {
			var day = moment.day;
			var t = moment.seconds;
			var dark = moment.night;
			var low = m.pulse(day, 0.04, 0.51, 0.91);
			// An opaque sky covers the earlier washes. Pixi skips a hidden
			// subtree during transforms too, unlike a zero-alpha container.
			daylight.visible = dark < 1 && low < 1;
			sunset.visible = dark < 1 && low > 0;
			sunset.alpha = low;
			night.alpha = dark;
			stars.alpha = m.ease(m.part(day, 0.67, 0.32));
			trail.alpha = dark * (0.42 + 0.06 * Math.sin(1.3 * t));
			moon.alpha = m.ease(m.part(day, 0.59, 0.36));
			sun.position.set(360 + 251 * day, 78 + 243 * m.ease(m.part(day, 0, 0.79)));
			sun.alpha = 1 - m.ease(m.part(day, 0.48, 0.17));
			clouds.x = 19 * Math.cos(0.09 * t) - 18;
			clouds.alpha = (0.83 - 0.75 * dark) * (1 - 0.23 * low);
			reflected.x = sun.x;
			reflected.alpha = (0.24 + 0.58 * low) * (1 - m.ease(m.part(day, 0.41, 0.18)));
			var fall = (t * 0.91) % 1,
				behind = (fall + 0.5) % 1;
			waterA.position.set(1 - 3 * fall, 124 * fall);
			waterB.position.set(1 - 3 * behind, 124 * behind);
			waterA.alpha = 0.85 * Math.sin(Math.PI * fall);
			waterB.alpha = 0.85 * Math.sin(Math.PI * behind);
			mist.scale.set(1 + 0.12 * Math.sin(t * 3.7), 0.84 + 0.28 * Math.sin(t * 4.6));
			mist.alpha = 0.6 + 0.21 * Math.sin(t * 3.1);
			boat.position.set(555 + 72 * Math.cos(0.08 * t), 300 + 1.5 * Math.sin(2.1 * t));
			boat.rotation = 0.06 * Math.sin(t * 1.84);
			boat.alpha = water ? 0 : 1 - dark;
			shade.alpha = dark + 0.22 * low;
			lamps.alpha = m.ease(m.part(day, 0.52, 0.32));
			lamps.visible = lamps.alpha > 0;
			stars.visible = stars.alpha > 0;
			var j;
			if (stars.visible) {
				for (j = 0; j < twinkles.length; j++)
					twinkles[j].alpha = 0.67 + 0.32 * Math.sin(1.47 * t + j * 7);
			}
			for (j = 0; j < glints.length; j++) {
				var ripple = glints[j];
				ripple.x = ((j * 83 + 125) % 960) + 10 * Math.sin(1.38 * t + j * 7);
				ripple.scale.set(0.8 + 0.4 * Math.sin(t * 1.3 + j * 13), 1);
				ripple.alpha = 0.23 + 0.21 * Math.cos(2 * t + j * 5);
			}
			for (j = 0; j < gulls.length; j++) {
				var gull = gulls[j];
				gull.position.set(
					575 - j * 31 + 122 * Math.cos(0.068 * t),
					89 + j * 14 + 7 * Math.sin(t * 0.67 + j)
				);
				gull.rotation = -0.15;
				gull.scale.set(0.39 - 0.048 * j, 0.34 * Math.sin(3.9 * t + j));
				gull.alpha = 0.84 * (1 - dark);
			}
		});
	}

	/** @param {PixiStage} stage @param {MeadowPieces} art @param {number} bankScale */
	function flowers(stage, art, bankScale) {
		var clump = stage.group(stage.foreground, 0, 0, 'meadow');
		/** @type {PIXI.Container[]} */
		var heads = [];
		var i;
		for (i = 0; i < 2; i++) stage.sprite(clump, art.bank, 547 * i, bankScale < 1 ? 473 : 449);
		// Denser at the sides, low and sparse in front of the stepping stones.
		var tufts = [
			[18, 1, 1.05],
			[53, 0, 1.1],
			[88, 2, 0.97],
			[134, 1, 0.69],
			[213, 2, 0.74],
			[243, 1, 0.64],
			[310, 0, 0.61],
			[429, 1, 0.58],
			[514, 2, 0.76],
			[585, 1, 0.5],
			[675, 2, 0.75],
			[711, 0, 0.95],
			[756, 1, 0.78],
			[876, 2, 0.86],
			[910, 0, 0.75],
			[942, 1, 1.09]
		];
		for (i = 0; i < tufts.length; i++) {
			var tuft = tufts[i];
			var size = tuft[2] * (tuft[0] > 280 ? bankScale : 1);
			heads.push(stage.sprite(clump, art.bunches[tuft[1]], tuft[0], 545, size));
		}
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			var t = a.seconds;
			for (var i = 0; i < heads.length; i++)
				heads[i].rotation =
					0.082 * Math.sin(i * 1.3 + t * 1.65) + 0.04 * Math.sin(t * 2.7 - i * 0.7);
		});
	}

	BS.scene.coast = function (stage, setting) {
		var paint = stage.paint;
		var layers = BS.scene.coastalPieces(paint, !setting.water);
		inlet(stage, paint, layers.shore, setting);
		var meadow = layers.meadow;
		if (meadow) {
			stage.sprite(stage.background, meadow.field, 0, 310);
			flowers(stage, meadow, setting.bankScale || 1);
		}
		var tint = washStrip(
			stage,
			stage.foreground,
			paint(8, 336, 0, -204, function (b) {
				b.ctx.fillStyle = b.wash(205, 540, [
					'rgba(35,34,97,0)',
					'rgba(35,34,97,0.32)',
					'rgba(30,33,83,0.54)',
					'rgba(24,32,85,0.63)'
				]);
				b.ctx.fillRect(0, 204, 8, 336);
			})
		);
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			tint.alpha = a.night;
		});
		return meadow;
	};
})(window);
