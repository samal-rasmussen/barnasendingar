// @ts-check
/**
 * @typedef {{coat:Piece,ruff:Piece,face:Piece,eye:Piece,pupil:Piece,ear:Piece,leg:Piece}} EwePieces
 * @typedef {(stage:PixiStage,total:number)=>{scale:number,position:(left:number)=>number,
 *    move:(left:number,cross:number,follow:number,graze:number,look:number,call?:number)=>void}} DrawFlock
 */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var ink = '#472e3d';

	/** @param {Paint} paint @param {number} colour @returns {EwePieces} */
	function wool(paint, colour) {
		var pie = colour === 0,
			brown = colour === 1;
		var light = pie ? '#fff9d8' : brown ? '#ffc272' : '#fff6e5';
		var warm = pie ? '#f7d99f' : brown ? '#c96b34' : '#cecad1';
		var deep = pie ? '#bd8158' : brown ? '#864030' : '#858499';
		var face = BS.scene.sheepHead(paint, colour);
		var coat = paint(124, 104, 63, 53, function (b) {
			var fleece =
				'M-54-9Q-53-27-41-31Q-37-41-24-40Q-14-47-4-43Q9-48 19-42Q36-45 43-33Q55-31 54-14Q62-3 54 6Q55 23 45 30L43 25Q39 38 23 40L26 34Q14 43 1 39L4 35Q-10 44-25 37L-22 33Q-35 38-46 32L-42 28Q-51 32-58 27Q-52 21-55 11Q-60 1-54-9Z';
			b.path(fleece, b.wash(-43, 42, [light, light, warm, warm, deep]));
			var saddle = pie
				? ['#876153', '#61434a', '#392f3e']
				: brown
					? ['#e88644', '#ad522f', '#81352a']
					: ['#a3a1b0', '#726f86', '#55546c'];
			b.path(
				'M-54-9Q-53-27-41-31Q-37-41-24-40Q-14-47-4-43Q9-48 19-42Q5-31 12-22Q10-12 1-10Q3 4-9 8Q-13 19-27 21L-23 13Q-34 23-47 22Q-42 15-49 8Q-61 8-54-9Z',
				b.wash(-40, 25, saddle)
			);
			b.path(
				'M-47-24Q-20-34-28-9Q-34 9-44 11Q-36 2-42-6Q-48-11-47-24M-28-33Q-11-45-7-33Q-16-32-18-22Q-19-16-24-13Q-19-29-28-33',
				saddle[0]
			);
			b.path(
				'M-38-21q8 5 0 18t3 17M-22-9q2 13-8 18M-13-29q9 9-1 20M-5-3q2 9-7 14',
				null,
				'rgba(255,223,184,.42)',
				2.6
			);
			b.path(
				'M-16 21Q-2 14-3 3Q14-1 10-16Q14-28 22-30Q17-19 24-8Q29 4 16 16Q24 5 17-4Q15 6 6 14Q9 23-3 30L-2 22Q-9 28-16 21',
				warm
			);
			b.path(
				'M-1 14Q9 6 9-6M17 30Q32 16 26 5M36 20Q46 16 43 5M-35 29Q-23 29-19 21M-14 33Q-6 31-5 25M2 35Q11 32 13 23',
				null,
				deep,
				2.2
			);
			b.path(
				'M-42-25Q-39-36-29-35M-23-37Q-15-43-6-38M11-32q6-9 15-5M-4 11Q4 4 4-6M10 25Q18 16 15 10M31 26q7-4 8-11',
				null,
				'rgba(255,245,216,.68)',
				2.6
			);
			b.path(fleece, null, ink, 2.9);
		});
		var leg = paint(26, 54, 13, 9, function (b) {
			b.path('M-5 31L3 30Q10 35 9 41H-5Z', ink, ink, 1.9);
			b.path(
				'M-8-5Q-9 6-6 17L-5 33Q-1 36 5 33L6 15Q8 5 7-5Z',
				b.wash(4, 34, [deep, warm, light]),
				ink,
				2.1
			);
			b.path('M0 36L4 37', null, '#947076', 1.8);
			b.path('M-4 19Q-2 23 3 21', null, deep, 1.9);
		});
		var eye = paint(30, 33, 15, 17, function (b) {
			b.dot(0, 0, 13.2, 14.6, ink);
			b.dot(0, 0, 11.3, 12.5, '#fff9df');
		});
		var pupil = paint(22, 25, 11, 13, function (b) {
			b.dot(0, 0, 9.7, 11.3, '#281e30');
			b.dot(3, -4, 4, 4, '#fff');
			b.dot(-3, 5, 1.7, 1.7, '#ffe1bf');
		});
		var ruff = paint(61, 71, 33, 35, function (b) {
			b.path(
				'M-30-10Q-30-31-6-32Q11-31 21-16Q28 2 20 24L16 17L11 32L6 26Q-1 36-9 32L-3 20L-12 25Q-2 9-13 4L-25-3',
				b.wash(-30, 35, [light, light, warm, deep])
			);
			b.path('M19-14Q28 5 20 24L16 17L11 32L6 26Q2 33-6 34', null, ink, 2.6);
			b.path('M-19-14Q-4-9-11 6M-4 3Q4 9-2 17M9 12Q14 18 9 23', null, deep, 1.9);
		});
		return {
			coat: coat,
			ruff: ruff,
			face: face.head,
			ear: face.ear,
			leg: leg,
			eye: eye,
			pupil: pupil
		};
	}

	/** @param {PixiStage} stage @param {PIXI.Container} row @param {EwePieces} art @param {Piece} shadow @param {SheepMouth} mouths */
	function ewe(stage, row, art, shadow, mouths) {
		var root = stage.group(row, 0, 0, 'ewe');
		stage.sprite(root, shadow);

		/** @type {PIXI.Container[]} */
		var legs = [];
		for (var i = 0; i < 4; i++) {
			var leg = stage.group(root, (i % 2 ? 1 : -1) * (i < 2 ? 21 : 40), -42);
			stage.sprite(leg, art.leg);
			legs.push(leg);
		}
		var body = stage.group(root, 0, -62);
		stage.sprite(body, art.coat);
		var neck = stage.group(body, 37, -20);
		stage.sprite(neck, art.ruff, -7, 10);
		var head = stage.group(neck, 0, 0, 'ewe-head');
		head.scale.set(0.62);
		stage.sprite(head, art.face);
		var mouth = mouths(head);
		var ear = stage.group(head, -25, -15);
		stage.sprite(ear, art.ear);
		var eye = stage.group(head, 2, -8);
		stage.sprite(eye, art.eye);
		var pupil = stage.sprite(eye, art.pupil);
		var standing = false;
		/** @param {number} x @param {number} y @param {number} scale @param {number} walk @param {number} distance @param {number} graze @param {number} glance @param {number} call */
		return function (x, y, scale, walk, distance, graze, glance, call) {
			root.position.set(x, y);
			root.scale.set(scale);
			root.visible = scale > 0;
			if (!root.visible) return;
			// A standing ewe can change position without moving any joint.
			var still = (walk === 0 || walk === 1) && !graze && !glance && !call;
			if (standing && still) return;
			standing = still;
			var motion = still ? 0 : Math.sin(walk * Math.PI);
			// The supporting hoof travels back exactly as fast as the
			// ground. Swing the diagonal pair through on the other half.
			var cycles = Math.max(1, Math.round(distance / 76));
			var phase = walk * cycles * 2 * Math.PI;
			for (var i = 0; i < legs.length; i++) {
				var u = (walk * cycles + (i === 1 || i === 2 ? 0.25 : 0.75)) % 1;
				var dx = ((u < 0.5 ? 0.25 - u : u - 0.75) * distance) / cycles;
				var rise = u < 0.5 ? 0 : 11 * Math.sin((u - 0.5) * 2 * Math.PI) * motion;
				legs[i].rotation = -Math.atan2(dx, 42 - rise);
				legs[i].scale.y = Math.sqrt(dx * dx + (42 - rise) * (42 - rise)) / 42;
			}
			body.y = -62 + motion * 3 * Math.sin(phase * 2) + 6 * graze;
			body.rotation = 0.07 * motion * Math.sin(phase - 0.48) + 0.29 * graze;
			neck.position.set(40 - 5 * glance + 8 * graze, -23 + 24 * graze);
			// The last ewe hears the dog, flicks her ear and glances back.
			// Keep her nose and jaw on the same arc as the head.
			head.rotation =
				0.26 + 0.08 * motion * Math.sin(phase - 0.28) + 0.66 * graze - 0.25 * glance - 0.17 * call;
			mouth(call);
			ear.rotation = -0.19 + 0.26 * motion * Math.cos(phase) + 0.84 * glance - 0.37 * graze;
			pupil.position.set(1.6 - 4.4 * glance, graze * 1.8);
			eye.scale.y = 1 - 0.24 * graze;
		};
	}

	// A short return in the wall hides the flock inside. Its front edge
	// occludes the departing ewe from her nose to the last tuft of wool.
	/** @param {PixiStage} stage */
	function fold(stage) {
		// Lift the far file clear of the shoreline. The top of the slope is
		// fixed with the distant hills so the far wall stays on its own ground.
		/** @param {Brush} b */
		function slope(b) {
			b.path(
				'M0 57Q272-21 507 12Q734 36 960 7V125H0Z',
				b.wash(10, 125, ['#94b954', '#b5cf5e', '#a7c955', 'rgba(167,201,85,0)'])
			);
			b.path('M328 9Q433-5 597 23L453 17Z', '#c4db71');
			for (var i = 0; i < 210; i++)
				b.dot(
					(i * 137) % 955,
					36 + 49 * Math.sin(i * 1.98) * Math.sin(i * 1.98),
					1 + (i % 3),
					0.8,
					'rgba(76,123,59,.24)'
				);
		}
		stage.sprite(stage.background, stage.paint(960, 128, 0, 0, slope, 'slope'), 0, 296);

		var stones = ['#867e84', '#83798a', '#62657a', '#736977', '#918689'];
		/** @param {Brush} b */
		function stonework(b) {
			b.path('M0-5L5-185L201-202V-1Z', '#343753');
			for (var row = 0; row < 6; row++) {
				var x = 3,
					j = 0;
				while (x < 197) {
					var w = Math.min(202 - x, 48 + ((row * 37 + j * 29) % 35));
					b.ctx.save();
					b.ctx.translate(x, -32 - row * 31 - x * 0.05);
					b.ctx.scale(w / 70, 1);
					b.path(
						'M0 21L3 5L15-1L60 0L69 6L68 24L60 30L10 30Z',
						stones[(row * 2 + j) % 5],
						'#34344b',
						2
					);
					b.path('M2 17L9 22L44 22L62 15L67 5L68 24L59 29L10 29Z', '#4d4c64');
					b.path('M5 10L15 0L60 1L66 6L51 4L19 5Z', '#bcb0a3');
					b.dot(15, 13, 4, 2, '#a19d8b');
					b.dot(24, 9, 2, 1.5, '#d6c598');
					b.ctx.restore();
					x += w;
					j++;
				}
			}
			b.path(
				'M2-187Q14-197 37-192L48-198L62-193Q94-201 132-198L144-203L166-197L199-202L202-192L163-189L155-185L136-191L75-185L47-181L38-186L18-180Z',
				'#739246'
			);
			b.path(
				'M4-190Q14-199 37-195L48-200L54-193Q92-201 139-200L119-195L78-192L65-189L39-191L23-187Z',
				'#b0c953'
			);
			b.path(
				'M1 1l-5-14 9 6 2-15 5 14 11-7-3 9 23 3 25-12-4 9 6-1 14-14 1 12 20-14-7 13 105-4v17Z',
				'#628943'
			);
		}
		var wall = stage.detail(216, 225, 6, 210, stonework, 'fold');
		stage.sprite(stage.background, wall, 573, 333, 0.39).width = 167;
		stage.sprite(
			stage.background,
			stage.paint(366, 61, 0, 0, function (b) {
				b.dot(88, 11, 84, 10, 'rgba(47,72,43,.29)');
				b.path('M140 0L275 5L343 48Q255 19 140 0Z', 'rgba(65,83,49,.19)');
			}),
			572,
			322
		);
		stage.sprite(stage.front, wall, 807, 466, 0.88);
	}

	BS.scene.flock = function (stage, total) {
		var rows = [stage.group(stage.front), stage.group(stage.front)];
		if (total > 6) {
			// The near six wait while the uphill row walks. During a pan
			// both rows need their original detailed sprites for the zoom.
			var near = stage.snapshot(rows[1], 369, 102);
			var far = stage.snapshot(rows[0], 264, 99);
			stage.root.on('pose', function (/** @type {SceneMoment} */ moment) {
				var left = total - moment.frame.done;
				var still = stage.camera.scale.x === 1 && moment.frame.action !== 'step';
				near(still && left >= 6 ? 6 : null);
				far(still && left >= 9 ? left : null);
			});
		}
		fold(stage);
		/** @type {EwePieces[]} */
		var coats = [];
		var mouths = BS.scene.sheepMouth(stage);
		var shade = stage.paint(124, 21, 62, 10, function (b) {
			b.dot(0, 0, 61, 9, 'rgba(38,54,43,.34)');
		});
		// Frame the whole group, from the dog's tail to the last muzzle.
		// Reserve an extra file uphill beyond six. A ewe spans 153 units.
		var columns = Math.min(total, 6);
		var size = Math.min(1, 756 / (160 + 224 + 159 * (columns - 1) + 85));
		var gap = 159 * size;
		var gate = 796 - 85 * size;
		/** @type {ReturnType<typeof ewe>[]} */
		var sheep = [];
		// Count from the tail of the queue. Thus the piebald ewe nearest
		// the collie stays the very same animal until the last episode.
		/** @param {number} left */
		function position(left) {
			return left ? gate - (Math.min(6, left) - 1) * gap - 224 * size : 655;
		}
		return {
			scale: size,
			position: position,
			move: function (left, cross, follow, graze, look, call) {
				// A new interlude only needs the ewes still outside the fold.
				// A backwards seek in the demo can bring earlier ones back.
				while (sheep.length < Math.min(left, BS.scene.maxSteps + 1)) {
					var i = sheep.length;
					var colour = i % 3;
					if (!coats[colour]) coats[colour] = wool(stage.detail, colour);
					sheep.push(ewe(stage, rows[i < 6 ? 1 : 0], coats[colour], shade, mouths));
				}
				for (var j = 0; j < sheep.length; j++) {
					var rear = j >= 6;
					// A seventh slot feeds the far row on longer trips. Move each
					// remaining ewe one place without changing her coat or her row.
					var column = rear ? (left - 1 - j) % 7 : Math.min(6, left) - 1 - j;
					var entering = column === 6;
					var movingRow = rear || left <= 6;
					var active = movingRow && column === 0;
					var shift = movingRow ? follow : 0;
					var departing = active ? cross : 0;
					var x = gate - (rear ? 4 : 0) - (column - (active ? 0 : shift)) * gap;
					// The next ewe trots in from beyond the left edge at
					// the same size as her neighbours.
					if (entering) x -= (1 - shift) * (gate - 4 - 6 * gap + 52);
					var y = rear ? 350 : 457;
					var visible = j < left && (!entering || follow > 0) && departing < 1;
					var scale = size * (rear ? 0.91 : 1);
					var distance = active ? 811 + 58 * scale - x : gap;
					sheep[j](
						x + distance * departing,
						y + ((rear ? 395 : 434) - y) * departing,
						visible ? scale : 0,
						active ? departing : shift,
						distance / scale,
						active ? graze : 0,
						active ? look : 0,
						active ? call || 0 : 0
					);
				}
			}
		};
	};
})(window);
