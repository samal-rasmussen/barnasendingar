// @ts-check
/**
 * @typedef {{cloud:Piece, cliffs:Piece, boat:Piece, ripple:Piece, gull:Piece}} CoastPieces
 * @typedef {{field:Piece, wall:Piece, bank:Piece, bunches:Piece[]}} MeadowPieces
 * @typedef {CoastPieces & MeadowPieces & {sky:Piece}} PasturePieces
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

	/** @param {Paint} paint @param {()=>number} random */
	function daylight(paint, random) {
		return paint(960, 380, 0, 0, function (b) {
			var ctx = b.ctx;
			ctx.fillStyle = b.wash(0, 270, ['#57afd3', '#95d7e1', '#ffe9b4', '#ffc48a']);
			ctx.fillRect(0, 0, 960, 380);
			var glow = ctx.createRadialGradient(747, 119, 22, 747, 119, 245);
			glow.addColorStop(0, '#fff6ad');
			glow.addColorStop(0.34, 'rgba(255,215,124,.62)');
			glow.addColorStop(1, 'rgba(255,197,116,0)');
			b.dot(747, 119, 245, 245, glow);
			b.dot(747, 119, 46, 46, '#fffac8');
			b.path(
				'M0 250L218 130L307 159L331 157L387 180L447 188L526 221L671 203L705 215L843 180L960 218V289H0Z',
				'#abb5ad'
			);
			b.path(
				'M0 258L291 184L402 199L438 216L509 226L543 244L696 233L805 160L960 126V277H0Z',
				'#7999a0'
			);
			b.path(
				'M461 262L569 256L586 245L637 243L673 227L687 226L718 198L775 187L861 131L960 135V272Z',
				'#64879a'
			);
			ctx.fillStyle = b.wash(260, 372, ['#a2d8d0', '#4db1be', '#218395']);
			ctx.fillRect(0, 260, 960, 120);
			for (var i = 0; i < 210; i++) {
				var y = 261 + random() * 103;
				b.dot(
					960 * random(),
					y,
					3 + random() * 23,
					0.3 + random() * 0.96,
					i % 2 ? 'rgba(230,255,240,.38)' : 'rgba(35,119,146,.24)'
				);
			}
			for (i = 0; i < 70; i++) {
				y = 260 + random() * 85;
				b.dot(
					747 + (random() - 0.5) * (32 + 1.9 * (y - 260)),
					y,
					random() * 17,
					0.3 + random() * 1.5,
					'rgba(255,245,174,.72)'
				);
			}
		});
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
		// The two sides of the sound slide more slowly than the pasture.
		var cliffs = paint(1060, 282, 0, 0, function (b) {
			var p = b.path,
				ctx = b.ctx;
			// The far shoulder of the valley is in haze. Each nearer spur
			// hides the foot of the last, right down to the water.
			var ridge =
				'M0 2Q42 13 110 16L153 14Q164 16 166 21L170 33L214 40L249 43L260 58L290 64L304 75L363 87Q370 88 375 101Q383 111 410 117L441 127L455 145';
			p(
				ridge + 'L466 147L474 168L489 179L492 195L501 208L501 217L385 232L0 276Z',
				b.wash(60, 230, ['#679286', '#4b7e80', '#406e81'])
			);
			p(
				ridge +
					'L466 147L474 168L489 179Q459 160 428 155L411 145Q359 132 325 127L276 109L173 98L94 54Z',
				'#86ac69'
			);
			p(ridge + 'Q431 131 399 127L363 114L357 103L286 89L256 72L202 57L178 56L150 39Z', '#bdd273');
			p(
				'M153 14Q164 16 166 21L170 33L195 38L213 39L249 43L252 48L216 45L206 47L187 42L154 39L144 32L139 26L150 29ZM263 78L312 84L339 89L362 92L368 91L375 101L362 98L355 96L320 91L312 88ZM310 113L387 124L401 132L356 125ZM375 158L428 163L444 166L462 182L439 176Z',
				'#4c7970'
			);
			// A grassy bench over broken horizontal shelves of basalt.
			var spur =
				'M0 52L167 67L211 77L246 79L264 89L283 115L331 125L346 139L397 151L402 168L422 173L427 194L454 217';
			p(spur + 'L450 225L273 247L0 275Z', '#385f73');
			p(spur + 'Q390 197 363 170L304 158L250 130Z', '#578e72');
			p(
				'M206 103L260 111L283 115L331 125L346 139L397 151L402 168L383 157L335 150L319 142L289 136L295 144L265 129ZM354 175L395 184L411 192L382 184ZM382 205L415 209L428 215L404 214Z',
				'#466d71'
			);
			var ledge = 'M0 8Q52 20 112 20Q144 22 164 45L177 63L209 72Q233 94 265 107';
			p(
				ledge +
					'L285 117L297 137L332 147L345 171L363 179L365 201L386 224L388 234L351 238L297 240L269 251L222 253L198 261L120 268L100 265L69 274L0 279Z',
				b.wash(80, 277, ['#476a73', '#30556b', '#264962'])
			);
			p(
				ledge +
					'L285 117L297 137L332 147L345 171Q296 152 264 151L244 144Q185 135 143 116L96 108L80 112L24 107L0 113Z',
				'#609362'
			);
			p(ledge + 'Q230 102 201 87L144 72L108 58Q63 51 0 48Z', '#85b15f');
			p(
				'M0 33Q61 41 99 41L136 51L158 53L170 68L209 78L222 93L196 84L160 79L150 68L112 63L67 55L11 55L0 59ZM0 82L76 74L98 77L82 81L43 82ZM139 94L171 96L190 103L240 111L251 121L211 112L187 111L171 104Z',
				'#406f66'
			);
			p(
				'M0 95Q49 81 93 85L122 89Q166 95 203 117L249 126L273 140L315 148L325 156L266 147L207 142L149 124L84 116L0 128Z',
				'#72a559'
			);
			p(
				'M0 109L52 99L73 101L110 96L151 104L192 119L225 135L265 140L298 153L331 158L351 176L310 165L254 161L202 150L170 150L113 137L53 136L0 144Z',
				'#35576a'
			);
			p(
				'M0 109Q40 94 75 95L110 91L151 99Q175 105 192 119L226 132L266 138L293 150L241 140L204 138L189 129L159 119L121 109L91 105L55 112L30 109Z',
				'#95bc61'
			);
			p(
				'M0 148L49 141L87 143L107 139L142 141Q168 152 197 158L252 162L281 170L303 169L350 183L315 177L277 179L254 175L211 173L205 171L192 172L172 167L157 158L122 151L98 151L67 159L59 156L53 159L0 158Z',
				'#528371'
			);
			p(
				'M0 168L47 166L74 160L91 163L49 171L23 170ZM136 175L162 181L176 190L193 193L201 190L230 202L260 200L272 203L292 202L311 208L272 206L211 211L189 201L161 199L158 192L145 189ZM212 178L261 184L298 182L341 193L362 195L365 201L329 199L299 189L263 191ZM8 207L45 202L63 205L97 198L85 207L63 212L31 209ZM51 237L75 228L101 229L84 235ZM166 237L220 225L250 227L281 224L253 231L205 230Z',
				'#426979'
			);
			p(
				'M0 217L51 214L53 226L37 233L33 256L55 254L73 248L81 252L100 253L102 265L69 274L0 279ZM129 256L143 246L166 245L171 250L195 248L210 243L221 253L198 261L121 268ZM235 251L263 239L293 238L269 251Z',
				'#203f57'
			);
			// The stream turns over two turf lips before the long drop.
			p(
				'M182 81Q169 87 143 86L128 89L143 91Q113 94 115 110L113 124Q119 131 116 139L115 157Q115 223 122 265L95 267Q108 219 107 157L111 135L106 125L110 97L131 91L121 89L139 85Z',
				'#8ad1d8'
			);
			p(
				'M182 81L163 86L139 86L126 89L142 91Q112 95 113 101L111 122Q117 132 114 140L112 154Q112 228 117 261L101 264Q109 220 109 155Q115 132 108 125L111 97L134 91L121 89L139 85Z',
				'#d2f3e2'
			);
			p(
				'M112 99L110 124L115 133L110 169L111 155L112 211L114 256L107 259L110 203L109 167L113 134L108 125Z',
				'#fffbe0'
			);
			b.dot(108, 267, 30, 3.3, '#87d5da');
			b.dot(108, 266, 19, 2, '#e2f6d8');
			p('M89 265Q91 259 98 260Q99 252 108 256Q119 249 120 259Q126 257 130 264Z', '#b2e8e0');
			// The sun catches the grassy treads on the village side of the sound.
			var slope =
				'M1060 0Q1017 5 978 23L928 28L913 34L909 46L891 55L881 75Q862 92 822 97L802 106L795 125L771 144L751 150L740 169L710 188L702 205';
			p(slope + 'L704 220L868 237L1060 252Z', '#3b6977');
			p(slope + 'Q780 176 826 171L918 148L1060 138Z', '#7eaa65');
			p(
				slope + 'Q719 183 760 167L784 148L816 137L828 119Q897 94 917 69L934 48L1012 32Z',
				'#bfd373'
			);
			p(
				'M892 81L923 54L965 52L1012 38L1054 38L1006 49L974 58L939 59L913 76ZM799 148L838 126L858 109L894 104L929 86L974 82L1060 63L1038 82L962 95L948 93L911 102L885 117L861 123L846 136ZM713 205L792 178L841 169L866 152L912 143L946 126L1060 99L1058 141L906 167L798 190Z',
				'#508771'
			);
			p(
				'M843 176L903 154L921 152L949 135L1002 121L976 140L968 151L908 169Z M933 97L999 76L1060 75L1058 86L1011 83L973 93Z M797 146L844 133L881 120L851 135L841 146L803 152Z',
				'#426f70'
			);
			p('M1060 89Q1004 146 933 159Q851 177 807 194L754 225L862 246L1060 264Z', '#4b866c');
			p('M1060 115Q975 134 931 169Q847 177 763 219Q879 210 914 216L1060 198Z', '#96b95e');
			p(
				'M1060 151Q994 171 920 178L862 194L842 194L804 206Q881 188 942 194L1060 177ZM1060 188Q1014 184 972 194Q839 192 784 223L1060 235Z',
				'#70a254'
			);
			// Tiny turf roofs and the church by the landing stage.
			var colours = ['#f7dec1', '#bd523c', '#ffbc58', '#fff2cf', '#314c61'];
			/** @param {number} left @param {number} top @param {number} size @param {number} n */
			function house(left, top, size, n) {
				ctx.save();
				ctx.translate(left, top);
				ctx.scale(size, size);
				p('M-10 1V-10L-3-18L4-10V1Z', colours[n % 5]);
				p('M4 1V-10H16V1Z', n % 2 ? '#884c3f' : '#83745f');
				p('M-13-9L-3-20H10L19-9H3L-3-16L-10-9Z', n % 3 ? '#2d5361' : '#ae4536');
				ctx.fillStyle = '#fff8b7';
				ctx.fillRect(-8, -8, 3, 4);
				ctx.fillRect(7, -8, 3, 4);
				ctx.fillRect(12, -8, 2, 4);
				ctx.fillStyle = '#4c4e4a';
				ctx.fillRect(-2, -6, 4, 7);
				ctx.restore();
			}
			house(896, 184, 0.62, 1);
			house(918, 181, 0.73, 0);
			house(858, 198, 0.68, 0);
			house(885, 205, 0.85, 4);
			house(926, 205, 1, 2);
			house(964, 211, 0.8, 0);
			house(796, 224, 0.78, 3);
			house(820, 219, 1, 1);
			house(845, 225, 0.96, 4);
			house(874, 229, 1.1, 2);
			house(912, 231, 1.3, 0);
			p('M932 233V199H945L962 208V233Z', '#ffefce');
			p('M929 201L938 178L947 201ZM944 210L956 196H973L984 210Z', '#284e60');
			p('M944 211H980V233H944Z', '#ead1a0');
			ctx.fillStyle = '#415161';
			for (var i = 0; i < 4; i++) ctx.fillRect(937 + 11 * i, 215, 4, 9);
			p('M725 220L769 218L874 230L981 232L1060 222V270L975 253L887 242L781 231Z', '#2e5962');
			p('M726 220L783 218L828 226L884 227L970 231L1060 220V237L860 233Z', '#b2c865');
			house(1004, 238, 1.1, 1);
			house(1035, 237, 1, 4);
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

		return { cloud: cloud, cliffs: cliffs, boat: boat, ripple: ripple, gull: gull };
	}
	/** @param {Paint} paint @param {()=>number} random @param {number} width @returns {MeadowPieces} */
	function meadow(paint, random, width) {
		var field = paint(width, 234, 0, 0, function (b) {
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
		});
		var wall = paint(135, 126, 68, 114, function (b) {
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
		});
		// Low wind-combed tufts. The seed heads and buttercups move
		// independently above them, with open grass between patches.
		// Let the blades overhang the join between adjacent banks.
		var bank = paint(594, 114, 17, 0, function (b) {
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
		});
		/** @param {number} kind */
		function flowers(kind) {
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
						ctx.translate(i * 12 - 15, 0);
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
		var bunches = [flowers(0), flowers(1), flowers(2)];

		return { field: field, wall: wall, bank: bank, bunches: bunches };
	}

	// The interludes have a changing sky and only the land stories need grass.
	// Paint just the visible width unless the benchmark pans across the hillside.
	BS.scene.coastalPieces = function (paint, land) {
		var random = pattern();
		return {
			shore: headlands(paint),
			meadow: land ? meadow(paint, random, 960) : undefined
		};
	};

	BS.scene.pasturePieces = function (paint) {
		var random = pattern();
		var sky = daylight(paint, random);
		var shore = headlands(paint);
		var grass = meadow(paint, random, 1410);
		return {
			sky: sky,
			cloud: shore.cloud,
			cliffs: shore.cliffs,
			boat: shore.boat,
			ripple: shore.ripple,
			gull: shore.gull,
			field: grass.field,
			wall: grass.wall,
			bank: grass.bank,
			bunches: grass.bunches
		};
	};

	/** @param {Paint} paint */
	BS.scene.pasture = function (paint) {
		var art = BS.scene.pasturePieces(paint);
		/** @param {Stamp} put @param {number} t seconds @param {number} pan @param {number} zoom */
		function behind(put, t, pan, zoom) {
			put(art.sky, 0, 0);
			put(art.cloud, 62 - 3 * t, 56, 1, -2, 0.84);
			put(art.cloud, 774 - 2 * t, 18, 0.75, 0, 0.8);
			put(art.cloud, 502 - 5 * t, 136, 0.47, 0, 0.78);
			put(art.cliffs, -pan * 0.19, 46);
			put(
				art.boat,
				602 - t * 7 - pan * 0.24,
				303 + 2 * Math.sin(t * 2.7),
				0.68,
				4 * Math.sin(t * 2)
			);
			for (var i = 0; i < 12; i++)
				put(
					art.ripple,
					490 + i * 17 + Math.sin(t + i) * 12,
					271 + i * 5.8,
					0.32 + (i % 4) * 0.18,
					0,
					0.45 + 0.4 * Math.sin(t * 2.5 + i * 7)
				);
			for (i = 0; i < 3; i++)
				put(
					art.gull,
					525 - i * 41 + t * 8 - pan * 0.13,
					95 + i * 23 + 8 * Math.sin(t + i),
					0.49 - i * 0.06,
					-8,
					1,
					0.5 * Math.sin(t * 4 + i)
				);
			put(art.field, 480 - (480 + pan) * zoom, 310, zoom);
			put(art.wall, 480 + (640 - pan - 480) * zoom, 310 + 128 * zoom, zoom);
		}
		/** @param {Stamp} put @param {number} t @param {number} pan */
		function front(put, t, pan) {
			var shift = pan * 1.38;
			put(art.bank, -shift, 430);
			put(art.bank, 547 - shift, 430);
			put(art.bank, 1094 - shift, 430);
			for (var i = 0; i < 21; i++) {
				var x = i * 78 + 34 + 22 * Math.sin(i * 18) - shift;
				if (x > -60 && x < 1020)
					put(
						art.bunches[(i + Math.floor(i / 4)) % 3],
						x,
						529 + 10 * Math.sin(14 * i),
						0.86 + 0.24 * Math.cos(i * 23),
						8 * Math.sin(i * 7 + t * 2)
					);
			}
		}
		return { behind: behind, front: front };
	};
})(window);
