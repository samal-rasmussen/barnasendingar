// @ts-check
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	/** @param {Paint} paint @param {number} kind */
	function buttercups(paint, kind) {
		return paint(86, 105, 43, 89, function (b) {
			var ctx = b.ctx;
			/** @param {number} x @param {number} y @param {number} size @param {number} lean */
			function cup(x, y, size, lean) {
				b.path('M0 0 Q' + (x - 13) + ' -39 ' + x + ' ' + y, null, '#306f41', 1.8);
				ctx.save();
				ctx.translate(x, y);
				ctx.rotate(lean);
				ctx.scale(size, size);
				b.path('M-6 0Q-13-10-4-8Q0-13 5-8Q13-10 7 0Z', '#ffe85d');
				b.path('M-8-3Q-5-4 0 0Q4-4 9-4Q8 4 1 5Q-7 5-8-3Z', '#ffbf1d');
				b.dot(0, -2, 4, 1.8, '#f79622');
				b.path('M-6-2Q-3-3 0 0Q3-3 6-1Q4 5 0 5Q-5 5-6-2Z', '#ffda32');
				b.dot(-4, -6, 1.6, 1, '#fff9af');
				ctx.restore();
			}
			if (kind === 1) {
				for (var i = 0; i < 3; i++) {
					ctx.save();
					ctx.translate(i * 9 - 10, 0);
					ctx.rotate(0.31 - 0.16 * i);
					ctx.scale(1, i === 0 ? 1 : 0.68 + i * 0.05);
					b.path('M0 0Q-8-38 3-69', null, '#76a441', 1.8);
					for (var j = 0; j < 6; j++)
						b.dot(
							3 + Math.floor(j / 2) * 2 + (j % 2 ? -1 : 1),
							-67 - 2.7 * j,
							1.55,
							4.1,
							j % 2 ? '#b8bd53' : '#e0d671',
							j % 2 ? -0.16 : 0.84
						);
					ctx.restore();
				}
			} else if (kind === 0) {
				cup(-15, -37, 0.65, -0.1);
				cup(19, -49, 0.85, 0.48);
				cup(2, -65, 1, 0.27);
			} else {
				cup(10, -45, 0.81, 0.22);
			}
			b.path(
				'M-12 5Q-12-18-30-28Q-10-23-5-6Q-7-27-12-36Q0-29 0-9Q13-30 30-30Q17-22 8 5Z',
				'#377d41'
			);
			b.path('M-9 7Q-10-9-22-15Q-9-13-2-1Q-4-15 9-37Q3-16 4-7Q12-19 26-20Q15-14 9 6Z', '#94bb47');
		});
	}

	// The two low patches from the original meadow. One faces us and one
	// is turned sideways so the yellow bowl reads even at 540p.
	/** @param {Paint} paint */
	function marigolds(paint) {
		return paint(112, 75, 56, 68, function (b) {
			var p = b.path;
			p('M0 2Q-2-26-16-43M-2-7Q5-29 18-34', null, '#337945', 3.5);
			p(
				'M-2 1C-20 2-51-1-47-18C-43-33-19-30-11-12Q-23-17-26-12Q-10-10-2 1ZM-2 1Q5-18 30-16L15-21C44-33 57-5 27-3Z',
				'#317e4b'
			);
			p('M-35-18Q-24-12-13-6Q-30-7-35-18M13-8Q22-16 36-15Q30-8 13-8', '#86bd4d');
			p('M18-31Q8-32 5-44Q12-47 16-41Q19-51 24-42Q29-46 32-43Q30-33 18-31Z', '#ffce27');
			p('M9-40Q19-34 29-40Q18-23 9-40Z', '#ffec57');
			b.ctx.translate(-16, -44);
			b.ctx.rotate(-0.21);
			p(
				'M-6-7C-8-21 9-20 7-7C20-12 21 4 10 5C16 17 3 19 0 10C-7 21-19 10-10 3C-23 1-16-15-6-7Z',
				'#ffca28'
			);
			b.dot(0, 0, 6, 6, '#f59c23');
			p('M-12-3l2-1M-2-11l3-1M-2 0l2-2M3 1v1', null, '#fff48a', 3);
		});
	}

	/** @param {Paint} paint */
	function daisies(paint) {
		return paint(64, 56, 32, 50, function (b) {
			b.path('M-8 0L-14-30M-2 0Q-1-13 10-23', null, '#307941', 2.6);
			b.path('M-5 3Q-26 0-26-13Q-16-15-6-5Q-2-20 3-15L1-6Q16-17 20-10Q18-3-5 3Z', '#438249');
			/** @param {number} x @param {number} y @param {number} size */
			function head(x, y, size) {
				var ctx = b.ctx;
				ctx.save();
				ctx.translate(x, y);
				ctx.scale(size, size * 0.88);
				for (var i = 0; i < 12; i++) {
					ctx.rotate(Math.PI / 6);
					b.dot(0, -7, 2.5, 5.1, i % 3 ? '#fffef1' : '#ffe5da');
				}
				b.dot(0, 0, 5.5, 5.2, '#ee9f28');
				b.dot(-0.6, -1, 4.8, 4.2, '#ffcf38');
				b.dot(-2, -2, 1.7, 1.1, '#fff3a1');
				ctx.restore();
			}
			head(-14, -30, 1);
			head(10, -23, 0.74);
		});
	}

	/** @param {Paint} paint */
	function openCups(paint) {
		return paint(101, 76, 50, 70, function (b) {
			b.path('M-5 0Q-8-25-29-36M-2 1Q-5-31 3-53M4-8Q19-35 33-39', null, '#307941', 3);
			b.path(
				'M-1 1Q-21-2-38-16L-25-14L-32-24L-18-18L-18-25ZM-2 0L23-24L22-16L37-21L30-13L48-15Q34-3-2 0',
				'#368242'
			);
			[
				[-29, -36, -0.3, 0.93],
				[3, -53, 0.2, 1.16],
				[33, -39, 0.52, 0.83]
			].forEach(function (c) {
				b.ctx.save();
				b.ctx.translate(c[0], c[1]);
				b.ctx.rotate(c[2]);
				b.ctx.scale(c[3], c[3]);
				b.path(
					'M-4-4C-6-13 6-13 5-4C13-7 13 4 6 4C10 12 1 13 0 7C-5 14-12 7-6 3C-14 2-11-8-4-4Z',
					'#ffdf38'
				);
				b.dot(0, 0, 3.5, 3.5, '#f8a32f');
				b.path('M-6-2l-1 1M1-7h1', null, '#fff9a7', 2);
				b.ctx.restore();
			});
		});
	}

	// Heath spotted-orchid. The flower spike is narrow at the tip and the
	// bottom lips open into three lobes, with dark loops on the pale petals.
	/** @param {Paint} paint */
	function orchid(paint) {
		return paint(65, 94, 30, 88, function (b) {
			var p = b.path,
				ctx = b.ctx;
			p('M0 4Q-3-38 7-77', null, '#407843', 3.5);
			p('M-3 1Q-20-7-24-31Q-6-23 0-4Q3-25 24-36Q21-9 3 2Z', '#2b734b');
			p('M-1 1Q-15-20-12-44Q0-31 0-9Q7-20 17-21L3 2Z', '#74a844');
			b.dot(-8, -30, 1.9, 2.6, '#466747');
			b.dot(-6, -21, 2, 1.5, '#405f4a');
			b.dot(14, -21, 2, 3, '#405f4a', 0.5);
			p('M1-41L-5-64L3-60L6-82L11-75L10-64L18-69L11-46Z', '#964679');
			for (var i = 0; i < 9; i++) {
				ctx.save();
				ctx.translate(7 - i * 0.6 + (i % 2 ? -4 : 4), -77 + i * 4.2);
				ctx.rotate(i % 2 ? -0.43 : 0.34);
				var size = 0.52 + 0.066 * i;
				ctx.scale(size, size);
				p(
					'M0 1Q-13 1-11-5Q-6-7-3-4Q-4-10 0-10Q4-9 4-4Q11-8 11-4Q11 0 0 1Z',
					i % 2 ? '#c86ba4' : '#df83ba'
				);
				p('M0-4Q7-2 7 5Q5 9 2 6Q0 11-3 6Q-9 9-8 4Q-6-3 0-4Z', i % 2 ? '#f6badd' : '#ffdaeb');
				p('M-5 3L-3 1L0 5L3 1L4 3', null, '#b34b91', 1.4);
				b.dot(0, -2, 2, 1.6, '#fff3df');
				ctx.restore();
			}
		});
	}

	// Hanging tufts of fruit on several short stalks share a single stem.
	/** @param {Paint} paint */
	function cotton(paint) {
		return paint(76, 92, 36, 86, function (b) {
			var p = b.path;
			p('M-6 1Q-7-33 2-68Q-10-64-15-51M2-68Q16-70 20-55M1-64L8-41', null, '#66783f', 2);
			p('M-4 3Q-26-21-28-39Q-17-22-5-14Q-5-38-14-50Q-1-42-2-9Q5-31 23-36Q8-24 3 2Z', '#387349');
			p('M-2 4Q-9-14-21-21L-6-12L-9-27Q0-19 1-5L13-21L5 2Z', '#95b74c');
			[
				[-15, -53, 0.34, 1],
				[20, -57, -0.4, 0.92],
				[8, -44, -0.15, 0.8],
				[3, -70, -0.1, 0.82]
			].forEach(function (tuft) {
				var ctx = b.ctx;
				ctx.save();
				ctx.translate(tuft[0], tuft[1]);
				ctx.rotate(tuft[2]);
				ctx.scale(tuft[3], tuft[3]);
				p('M-5 3L0-7L5 3Z', '#875d47');
				p('M0-4C9-4 12 10 8 16L6 13L4 20L1 18L-3 21L-5 16L-8 18Q-14 0 0-4Z', '#e2dfcb');
				p('M-1-4Q8-2 7 12L4 9L2 16L-1 14L-4 17Q-12 2-1-4Z', '#fffced');
				p('M-2 0Q-6 3-5 10', null, '#ffffff', 2.5);
				ctx.restore();
			});
		});
	}

	BS.scene.flowers = function (stage, variant, setting, meadow) {
		var paint = stage.paint;
		var bankScale = setting.bankScale || 1;
		var clump = stage.group(setting.flowerLayer || stage.foreground, 0, 0, 'meadow');
		/** @type {PIXI.Container[]} */
		var heads = [];
		/** @type {Piece|undefined} */
		var fringe;
		var i;
		if (meadow) {
			for (i = 0; i < 2; i++)
				stage.sprite(
					clump,
					meadow.bank,
					547 * i,
					(bankScale < 1 ? 473 : 449) + (variant === 2 ? 12 : 0)
				);
		} else {
			// Looking out over the puffin's islets from a grassy cliff. Keep
			// open water between the corners, even during the bedtime zoom.
			var lip = paint(222, 46, 0, 0, function (b) {
				b.path('M0 12Q60 4 119 24L161 28Q194 37 221 45H0Z', '#306849');
				b.path('M0 8Q38 0 93 15L120 22L158 24L209 43Q117 22 83 29L0 20Z', '#73a442');
				b.path(
					'M0 19L23 23L16 13L30 20L39 2L42 21L68 18L85 23L94 8L94 21L104 18L101 26L150 37L165 22L163 38L182 33L176 43L0 46Z',
					'#3e8046'
				);
			});
			// The flowers' feet stand above the bottom of the picture here.
			// A few blades in front root them in the grass.
			fringe = paint(168, 46, 0, 0, function (b) {
				b.path(
					'M0 25L4 20L9 27L18 21L21 28L26 24L31 30L41 24L44 31L52 27L57 33L67 27L71 35L79 30L84 36L94 31L98 38L106 33L111 39L122 35L126 41L134 36L139 43L150 39L154 45L162 41L167 46H0Z',
					'#3e8046'
				);
			});
			stage.sprite(clump, lip, 0, 496);
			stage.sprite(clump, lip, 960, 496).scale.x *= -1;
		}
		/** @type {Piece[]} */
		var bunches;
		/** @type {number[][]} */
		var tufts;
		if (variant === 2) {
			bunches = [marigolds(paint), daisies(paint), openCups(paint), buttercups(paint, 2)];
			tufts = [
				[76, 0, 1],
				[148, 1, 0.96],
				[224, 3, 0.65],
				[712, 1, 0.7],
				[739, 3, 0.66],
				[798, 1, 0.87],
				[865, 2, 1.03],
				[932, 3, 0.76]
			];
		} else if (variant === 3) {
			bunches = [orchid(paint), daisies(paint), buttercups(paint, 1)];
			tufts = [
				[14, 2, 0.87],
				[47, 0, 1.02],
				[77, 0, 0.73],
				[115, 1, 1.05],
				[164, 1, 0.72],
				[259, 2, 0.66],
				[362, 1, 0.85],
				[496, 1, 0.62],
				[581, 2, 0.56],
				[674, 1, 0.93],
				[706, 1, 0.74],
				[809, 0, 0.85],
				[852, 1, 1.03],
				[904, 2, 0.76],
				[941, 0, 1]
			];
		} else if (variant === 4) {
			bunches = [cotton(paint), marigolds(paint), buttercups(paint, 1)];
			tufts = [
				[21, 0, 0.77],
				[67, 0, 1.08],
				[106, 1, 0.95],
				[171, 2, 0.67],
				[266, 0, 0.61],
				[417, 2, 0.55],
				[596, 0, 0.67],
				[637, 0, 0.52],
				[742, 2, 0.69],
				[825, 1, 0.97],
				[871, 0, 0.8],
				[914, 0, 1.1],
				[950, 2, 0.78]
			];
		} else {
			bunches = [buttercups(paint, 0), buttercups(paint, 1), buttercups(paint, 2)];
			// Denser at the sides, low and sparse in front of the stepping stones.
			tufts = [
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
		}
		for (i = 0; i < tufts.length; i++) {
			var tuft = tufts[i];
			if (setting.water && tuft[0] > 180 && tuft[0] < 780) continue;
			// Even the double row of fish leaves room for short daisies.
			var scale = tuft[0] > 280 ? bankScale : 1;
			if (bunches[tuft[1]].h <= 56) scale = Math.max(scale, 0.8);
			var size = tuft[2] * scale;
			heads.push(
				stage.sprite(
					clump,
					bunches[tuft[1]],
					tuft[0],
					setting.water ? 520 + Math.min(tuft[0], 960 - tuft[0]) * 0.12 : 545,
					size
				)
			);
		}
		if (fringe) {
			stage.sprite(clump, fringe, 0, 496);
			stage.sprite(clump, fringe, 960, 496).scale.x *= -1;
		}
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			var t = a.seconds;
			for (var i = 0; i < heads.length; i++)
				heads[i].rotation =
					0.082 * Math.sin(i * 1.3 + t * 1.65) + 0.04 * Math.sin(t * 2.7 - i * 0.7);
		});
	};
})(window);
