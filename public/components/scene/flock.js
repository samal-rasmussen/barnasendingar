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
		// Faroese ewes carry a long outer coat that hangs from the spine in
		// straight locks, and ends in a ragged hem at about the knees.
		var coat = paint(132, 108, 66, 53, function (b) {
			var top = 'M-57-14Q-58-30-45-35L-43-39Q-38-36-31-38Q-20-42-8-40L-5-44Q0-40 7-41';
			var rump = 'Q-61 8-60 0Q-61-8-57-14Z';
			var fleece =
				top +
				'Q22-43 34-36Q46-31 52-17Q58-4 55 10Q57 24 51 34Q49 28 45 24Q46 37 38 45Q36 36 32 30Q33 40 27 44Q25 38 22 33Q23 43 14 50Q12 40 8 32Q8 41 2 45Q0 38-4 31Q-4 42-13 49Q-15 40-19 33Q-20 41-27 44Q-29 37-32 31Q-33 41-42 48Q-44 38-46 30Q-48 38-55 42Q-60 34-60 22' +
				rump;
			b.path(fleece, b.wash(-43, 50, [light, light, warm, warm, deep]));
			var saddle = pie
				? ['#876153', '#61434a', '#392f3e']
				: brown
					? ['#e88644', '#ad522f', '#81352a']
					: ['#a3a1b0', '#726f86', '#55546c'];
			// The pale under-fleece lies in the shade of the outer coat.
			b.path(
				'M13-12Q17 6 11 23Q9 15 5 10Q6 22-3 33Q-6 23-9 17Q-10 27-15 31Q-18 23-21 19Q-23 30-31 39Q-34 28-37 21Q-40 31-46 35Q-48 28-50 22L-52 10Z',
				deep
			);
			b.path(
				top +
					'Q19-30 14-14Q17 2 10 16Q8 9 4 4Q5 16-4 26Q-6 17-10 11Q-10 21-16 24Q-18 17-22 13Q-23 24-32 32Q-34 22-38 15Q-40 25-47 28Q-48 22-50 17Q-52 26-58 30Q-60 27-60 22' +
					rump,
				b.wash(-40, 32, saddle)
			);
			// Sun-bleached strands fall from the spine and part into locks.
			b.path(
				'M-46-30q-7 16-3 30t0 22M-30-34q-6 16-2 32t-1 26M-15-37q-5 14-2 30t0 22M-1-38q-5 16-1 32t-2 24M9-34q4 14 2 26t-1 16',
				null,
				'rgba(255,223,184,.4)',
				2.4
			);
			b.path(
				'M-38 15q3-12 0-24M-22 13q3-14 0-28M-10 11q3-12 1-26M4 4q3-10 1-22',
				null,
				saddle[2],
				1.9
			);
			b.path(
				'M45 24q5-14 1-30M32 30q5-16 1-34M24-34q8 16 3 34M22 33q3-8 1-14M8 32q2-5 1-9M-4 31q2-4 1-7M-19 33q2-4 1-6M-32 31q2-4 1-7M-46 30q1-3 0-5',
				null,
				deep,
				2
			);
			b.path(
				'M39 39q5-16 2-36M27 39q3-10 2-20M41-29q8 14 7 32M14 44q2-7 1-12',
				null,
				'rgba(255,250,228,.75)',
				2.4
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
		// The mane hangs over the chest in the same pointed locks.
		var ruff = paint(61, 75, 33, 35, function (b) {
			b.path(
				'M-30-10Q-30-31-6-32Q11-31 21-16Q28 0 24 16Q23 26 17 32Q17 25 14 20Q13 31 5 37Q5 29 3 24Q0 32-8 34Q-6 27-6 21Q-9 27-15 27Q-6 12-14 4L-25-3Z',
				b.wash(-30, 35, [light, light, warm, deep])
			);
			b.path(
				'M19-14Q28 0 24 16Q23 26 17 32Q17 25 14 20Q13 31 5 37Q5 29 3 24Q0 32-8 34',
				null,
				ink,
				2.6
			);
			b.path('M-19-14q12 6 8 22M-2-8q8 12 4 28M10-10q8 12 4 26', null, deep, 1.9);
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
		stage.sprite(stage.background, wall, 573, 333, 0.33).width = 167;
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
