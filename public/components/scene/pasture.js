// @ts-check
/**
 * @typedef {{cloud:Piece, boat:Piece, ripple:Piece, gull:Piece}} CoastPieces
 * @typedef {{field:Piece, wall:Piece, bank:Piece}} MeadowPieces
 */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	// Same tufts and specks for every replay and every resolution.
	function pattern() {
		var seed = 427;
		return function () {
			seed = (seed * 16807) % 2147483647;
			return seed / 2147483647;
		};
	}

	/** @param {Paint} paint @returns {CoastPieces} */
	function headlands(paint) {
		var cloud = paint(305, 86, 0, 0, function (b) {
			b.path(
				'M3 73Q22 65 54 65Q65 35 88 49C88 12 124 13 132 26C155 -8 206 1 213 40Q232 35 242 60Q267 54 273 69L303 76Q144 89 3 73Z',
				b.wash(12, 80, ['#fffde4', '#ffebc6', '#ffd6a4'])
			);
			b.path(
				'M86 51Q92 20 134 31C152 0 192 3 208 34Q169 21 158 48Q137 36 126 58Q108 44 86 51',
				'#fffce8'
			);
		});
		var boat = paint(66, 64, 33, 61, function (b) {
			b.path('M-31-12L-11-6H29L20 0H-19Z', '#b14733', '#314966', 2);
			b.path('M-2-55V-13H-28ZM3-49L24-15L4-13Z', '#fff9dc');
			b.path('M0-8V-58L13-54L0-50', '#db5240', '#714836', 1.7);
			b.path('M-31 1H32M-20-7H22', null, '#fff5c5', 2);
		});
		var ripple = paint(38, 6, 19, 3, function (b) {
			b.dot(0, 0, 18, 1.3, '#fffbdd');
		});
		var gull = paint(54, 25, 27, 13, function (b) {
			b.path('M-25-6Q-7-10 0 4Q7-9 25-6Q8-5 0 10Q-11-4-25-6Z', '#fffadb');
		});

		return { cloud: cloud, boat: boat, ripple: ripple, gull: gull };
	}
	/** @param {Paint} paint @param {()=>number} random @returns {MeadowPieces} */
	function meadow(paint, random) {
		var width = BS.scene.width;
		/** @param {Brush} b */
		function field(b) {
			// Leave a smooth strip of grazed turf under the hooves and walls.
			b.path('M0 12Q162 7 321 44T718 53Q882 11 1001 25T1410 8V234H0Z', '#599758');
			b.path(
				'M0 12Q162 7 321 44T718 53Q882 11 1001 25T1410 8Q1170 69 1003 50T718 77Q643 90 512 79T232 57T0 20Z',
				b.wash(10, 83, ['#aec95e', '#83b050'])
			);
			b.path(
				'M0 27Q170 90 387 67T618 49Q730 31 869 63Q1009 98 1168 65T1410 43V234H0Z',
				b.wash(45, 227, ['#bed463', '#9fc756', '#77b04e', '#418d50'])
			);
			b.path(
				'M0 57Q108 78 172 75T326 81Q235 77 149 86Q47 93 0 81ZM453 68Q626 30 759 59Q680 49 573 66ZM658 94Q747 72 830 84T1059 81T1410 67Q1228 95 1052 91T812 93Z',
				'rgba(86,144,65,.21)'
			);
			b.path(
				'M0 113Q97 95 175 102T386 105T625 101Q774 118 949 93T1410 102V127Q1150 107 918 131T510 127Q416 123 246 134T0 145Z',
				'rgba(255,237,137,.21)'
			);
			b.path('M0 139Q182 179 445 157T772 153T1410 144V234H0Z', 'rgba(42,123,76,.19)');
			b.path(
				'M0 154Q89 166 165 163T396 161Q254 159 170 178T0 177ZM535 162Q636 140 727 157T1022 148Q857 190 714 164Q623 147 535 162Z',
				'rgba(199,216,91,.32)'
			);
			for (var i = 0; i < 1020; i++) {
				var x = random() * 1410,
					y = 66 + random() * 154;
				if (x >= width || (y > 105 && y < 149)) continue;
				var size = ((1 + random() * 3) * y) / 120;
				b.dot(
					x,
					y,
					size,
					0.38 + size * 0.11,
					i % 2 ? 'rgba(253,246,143,.35)' : 'rgba(42,115,56,.21)',
					-random() * 0.42
				);
			}
			// Small pockets of yellow on the banks beyond the short grass.
			for (i = 0; i < 38; i++) {
				var left = random() * width;
				var top = i % 2 ? 80 + random() * 18 : 157 + random() * 38;
				for (var n = 0; n < 5; n++) {
					x = left + random() * 43;
					y = top + random() * 10;
					size = ((0.7 + random() * 0.8) * y) / 125;
					b.dot(x - 1, y + size * 1.5, size * 1.6, size * 0.68, '#64963e');
					b.dot(x, y, size, size * 0.79, n === 0 ? '#fff5c0' : '#ffda46');
				}
			}
		}
		/** @param {Brush} b */
		function wall(b) {
			var p = b.path;
			b.dot(1, 0, 64, 10, 'rgba(38,79,56,.38)');
			p(
				'M-50-3L-48-33L-39-38L-41-57L-35-62L-33-84L-25-95L29-91L35-62L40-52L37-33L46-28L52-4Q1 4-50-3',
				'#354958',
				'#3a4551',
				4
			);
			var stone = ['#77778a', '#8b8490', '#696e84', '#928892'];
			/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} n */
			function rock(x, y, w, h, n) {
				b.ctx.save();
				b.ctx.translate(x, y);
				b.ctx.scale(w / 40, h / 24);
				p('M1 20L3 6L10 1L33 0L39 5L40 18L35 23L12 23Z', stone[n % 4]);
				p('M1 19L10 17L14 20L32 16L39 8L40 18L35 23L12 23Z', '#565e73');
				p('M3 10L5 4L10 1L33 0L37 4L13 5Z', '#c3af9d');
				b.dot(13, 10, 3, 1.5, '#a59b97');
				b.dot(19, 12, 1.5, 1, '#676879');
				b.ctx.restore();
			}
			rock(-50, -29, 35, 26, 1);
			rock(-13, -28, 38, 27, 0);
			rock(26, -28, 24, 25, 2);
			rock(-41, -57, 51, 25, 2);
			rock(11, -56, 29, 26, 1);
			rock(-34, -82, 30, 23, 0);
			rock(-3, -83, 38, 24, 3);
			p(
				'M-43-81Q-47-92-25-98L-7-97L3-108L6-98L28-100Q45-94 39-82L23-83L13-72L7-80L-13-82L-22-74L-25-82Z',
				'#57813f'
			);
			p(
				'M-42-88Q-41-98-30-98L-35-106L-22-99Q-13-105 7-100Q21-107 33-99L39-104L37-96Q43-96 40-90L16-93L9-88L-9-94L-18-88L-31-92Z',
				'#b0cf43'
			);
			for (var i = 0; i < 18; i++)
				b.dot(random() * 70 - 35, -98 + random() * 6, 1.7, 1.2, '#fff09a');
			p(
				'M-54 2L-64-14L-52-8L-54-23L-43-5L-38-17L-35-1L-24-7L-22 3ZM30 3L27-9L41-3L48-20L51-9L61-14L55 3Z',
				'#649638'
			);
		}
		// Low wind-combed tufts. The seed heads and buttercups move
		// independently above them, with open grass between patches.
		// Let the blades overhang the join between adjacent banks.
		/** @param {Brush} b */
		function bank(b) {
			b.path('M0 84Q103 76 221 84T441 83T550 84V114H0Z', '#307552');
			var greens = ['#31794e', '#72aa40', '#448e47', '#8eb744', '#276f4d'];
			for (var i = 0; i < 215; i++) {
				var x = random() * 550,
					y = 82 + random() * 24,
					tall = (9 + random() * 23) * (1 + 0.3 * Math.cos(x * 0.047) + 0.16 * Math.sin(x * 0.072));
				b.ctx.save();
				b.ctx.translate(x, y);
				b.ctx.scale(0.5 + random() * 0.8, tall / 30);
				b.path(
					'M-6 0Q-6-14-12-20Q-3-17 1-7Q1-22 12-31Q6-18 7-10Q10-19 20-22Q10-10 8 0Z',
					greens[i % 5]
				);
				b.ctx.restore();
			}
		}
		// These three drawings consume one seeded pattern in order.
		return {
			field: paint(width, 234, 0, 0, field, 'field'),
			wall: paint(135, 126, 68, 114, wall, 'wall'),
			bank: paint(594, 114, 17, 0, bank, 'bank')
		};
	}

	// The interludes have a changing sky and only the land stories need grass.
	BS.scene.coastalPieces = function (paint, land) {
		var random = pattern();
		return {
			shore: headlands(paint),
			meadow: land ? meadow(paint, random) : undefined
		};
	};
})(window);
