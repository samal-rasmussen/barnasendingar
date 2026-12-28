// @ts-check
/** @typedef {{sky:Piece, cloud:Piece, cliffs:Piece, boat:Piece, ripple:Piece, gull:Piece, field:Piece, wall:Piece, bank:Piece, bunches:Piece[]}} PasturePieces */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	// Same tufts and specks every time, including when comparing two resolutions.
	/** @param {Paint} paint */
	BS.scene.pasturePieces = function (paint) {
		var seed = 427;
		function random() {
			seed = (seed * 16807) % 2147483647;
			return seed / 2147483647;
		}
		var sky = paint(960, 380, 0, 0, function (b) {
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
			p(
				'M0 0L87 24L151 27L190 54L259 65L292 91L346 99L399 137L447 153L494 195L498 218L365 231L207 260L0 278Z',
				b.wash(0, 266, ['#496f7c', '#22536a', '#317687'])
			);
			p(
				'M0 0L87 24L151 27L190 54L259 65L292 91L346 99L399 137L447 153L494 195L453 194L393 167L338 157L264 122L178 108L50 92L0 106Z',
				'#76a762'
			);
			p(
				'M0 0L87 24L151 27L190 54L259 65L292 91L346 99L399 137L447 153L494 195L446 168L392 150L337 117L257 98L233 76L128 56L99 37Z',
				'#c8d779'
			);
			p(
				'M0 46L105 66L198 72L224 94L321 119L261 114L229 105L120 95L0 104ZM280 136L359 142L403 163L336 152Z',
				'#467f69'
			);
			p(
				'M0 133L134 110L238 146L324 152L360 173L418 177L467 209L410 190L338 185L248 157L124 141L0 177Z',
				'#559178'
			);
			p('M19 159L154 143L208 166L251 164L343 199L410 202L413 233L271 251L0 279Z', '#224e64');
			p('M91 152L198 141L260 164L293 172L321 194L279 183L212 171L199 161L141 163Z', '#447587');
			for (var i = 0; i < 48; i++) {
				var x = random() * 421,
					y = 111 + 0.21 * x + random() * 31;
				b.dot(x, y, 1 + random() * 4, 7 + random() * 34, 'rgba(21,55,84,.12)', 0.12);
			}
			ctx.save();
			ctx.translate(-109, -66);
			ctx.scale(1, 1.28);
			p(
				'M232 104Q228 108 221 111L220 144L225 154L223 230L226 257L210 261L218 153L215 142L217 109Z',
				'#c2f4df'
			);
			p(
				'M232 104L219 111V142L222 154L218 218L222 175L222 254L216 258L220 155L217 141L218 110Z',
				'#fffad9'
			);
			b.dot(216, 260, 26, 3, '#87d5da');
			b.dot(217, 259, 15, 2, '#e2f6d8');
			p('M202 259Q204 253 211 255Q211 247 218 252Q229 247 229 254Q234 253 235 257Z', '#b2e8e0');
			ctx.restore();
			p(
				'M1060 0L965 36L912 43L859 96L817 103L791 142L748 159L733 190L705 202L705 220L868 237L1060 252Z',
				'#356878'
			);
			p(
				'M1060 0L965 36L912 43L859 96L817 103L791 142L748 159L733 190L705 202L802 183L905 146L985 139L1060 117Z',
				'#86af66'
			);
			p(
				'M1060 0L965 36L912 43L859 96L817 103L791 142L748 159L733 190L771 165L818 149L857 114L919 93L959 50L1038 41Z',
				'#c3d873'
			);
			p(
				'M1060 76L952 82L918 106L873 117L858 138L809 156L865 146L913 126L1060 99ZM826 170L923 140L977 143L1060 114V152L932 160L864 187Z',
				'#548c6d'
			);
			p('M1060 89Q992 155 912 168Q840 177 775 212L754 228L862 246L1060 264Z', '#45886c');
			p('M1060 121Q960 139 924 175Q843 181 763 219Q879 210 914 216L1060 198Z', '#98bd61');
			p('M1060 166Q956 196 896 191Q809 191 772 223L1060 235Z', '#699c5a');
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
			for (i = 0; i < 4; i++) ctx.fillRect(937 + 11 * i, 215, 4, 9);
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
		var field = paint(1410, 234, 0, 0, function (b) {
			b.path('M0 11Q152-1 299 38T730 48Q921 12 1019 26T1410 8V234H0Z', '#629f55');
			b.path(
				'M0 11Q152-1 299 38T730 48Q921 12 1019 26T1410 8Q1170 69 1003 50T718 77L339 84Z',
				'#a7c955'
			);
			b.path(
				'M0 24Q271 111 500 58T914 77T1410 43V234H0Z',
				b.wash(36, 226, ['#d5e063', '#a6ce4c', '#70ae45', '#338351'])
			);
			b.path(
				'M0 117Q195 80 390 99T817 96T1410 118Q1023 95 758 126T287 125T0 153Z',
				'rgba(255,237,113,.34)'
			);
			b.path('M0 134Q168 189 451 157T806 153T1410 148V234H0Z', 'rgba(46,136,72,.28)');
			for (var i = 0; i < 1900; i++) {
				var x = random() * 1410,
					y = 50 + random() * 172;
				if (y < 92 + 19 * Math.sin(x * 0.014)) continue;
				b.dot(
					x,
					y,
					((0.4 + random() * 2) * y) / 90,
					0.45 + random() * 0.9,
					i % 2 ? 'rgba(254,255,160,.39)' : 'rgba(42,115,56,.22)',
					random() - 0.5
				);
			}
			for (i = 0; i < 150; i++) {
				x = random() * 1410;
				y = 88 + random() * 86;
				if (y < 115 || y > 153) {
					b.dot(x, y, 2, 1, '#629d40');
					b.dot(x + 2, y - 3, 1.9, 1.8, i % 3 ? '#fff9d6' : '#ffb725');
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
		// Three banks of buttercups, oxeye daisies and heath orchids.
		var bank = paint(550, 114, 0, 0, function (b) {
			b.path('M0 82Q125 62 256 81T550 82V114H0Z', '#246d50');
			for (var i = 0; i < 280; i++) {
				var x = random() * 550,
					y = 80 + random() * 36;
				b.dot(
					x,
					y - 11,
					3 + random() * 7,
					7 + random() * 29,
					['#2d8052', '#51993f', '#8aba42', '#29774b'][i % 4],
					random() * 1.7 - 0.85
				);
			}
		});
		/** @param {number} kind */
		function flowers(kind) {
			return paint(78, 115, 39, 93, function (b) {
				for (var i = 0; i < 12; i++)
					b.dot(
						random() * 37 - 19,
						-12,
						5,
						12 + random() * 17,
						i % 2 ? '#377c3f' : '#86b741',
						random() * 2 - 1
					);
				for (i = 0; i < 3; i++) {
					var x = (i - 1) * 21,
						y = i === 1 ? -71 : -33 - random() * 20;
					b.path('M0 0Q' + x + ' -23 ' + x + ' ' + y, null, '#347449', 2.3);
					b.dot(x * 0.8, y * 0.52, 5, 14, '#599636', i - 1.5);
					if (kind === 2) {
						for (var j = 0; j < 8; j++)
							b.dot(
								x + (j % 2 ? 2 : -2),
								y + j * 3,
								2 + j * 0.55,
								3.6,
								['#fee3ec', '#fba3a8', '#e67899', '#b85486'][Math.floor(j / 2)],
								j % 2 ? -0.5 : 0.5
							);
					} else {
						for (j = 0; j < 8; j++) {
							var a = (j * Math.PI) / 4;
							b.dot(
								x + 7 * Math.cos(a),
								y + 7 * Math.sin(a),
								6,
								3.2,
								kind ? '#ffcb2c' : '#fffce7',
								a
							);
						}
						b.dot(x, y, 5, 5, kind ? '#f38221' : '#fba327');
						b.dot(x - 1, y - 1, 3.3, 3, '#ffe15c');
					}
				}
			});
		}
		var bunches = [flowers(0), flowers(1), flowers(2)];
		return {
			sky: sky,
			cloud: cloud,
			cliffs: cliffs,
			boat: boat,
			ripple: ripple,
			gull: gull,
			field: field,
			wall: wall,
			bank: bank,
			bunches: bunches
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
