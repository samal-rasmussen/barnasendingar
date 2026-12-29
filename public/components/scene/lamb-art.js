// @ts-check
/** @typedef {(head:PIXI.Container)=>(opening:number)=>void} SheepMouth */
/** @typedef {{shadow:Piece, coat:Piece, tail:Piece, head:Piece, eye:Piece, pupil:Piece, happy:Piece, ear:Piece, scarf:Piece, bell:Piece, legs:Piece[], hoof:Piece}} LambPieces */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;
	var ink = '#582f39';
	var cocoa = '#824139';

	// Both the scarfed lamb and the flock have the same short fleece
	// running from brow to chin. The eye and ear move independently.
	/** @param {Paint} paint @param {number} colour */
	BS.scene.sheepHead = function (paint, colour) {
		var brown = colour === 1,
			silver = colour === 2;
		var dark = brown ? '#85402f' : silver ? '#515063' : '#614149';
		var mid = brown ? '#bd673e' : silver ? '#868293' : '#936458';
		var light = brown ? '#ffdfa0' : silver ? '#fffdf2' : '#fff8de';
		var wool = brown ? '#f0a45d' : silver ? '#e0d9d3' : '#ffe7c3';
		var shade = brown ? '#c67548' : silver ? '#aaa4ae' : '#dfaa7d';
		var head = paint(123, 108, 57, 61, function (b) {
			// Short nap on a tapered bridge. The longer locks belong
			// behind the jaw, clear of the eyes and the little nostrils.
			var p = b.path;
			p('M-2-27Q17-48 42-43Q37-27 14-24Z', dark, ink, 3);
			p('M9-29Q20-39 35-39Q28-31 14-28', mid);
			var profile =
				'M-34-14Q-33-35-15-38L-19-41Q-9-41-5-39Q2-42 9-39L8-41Q23-38 30-26Q36-17 48-8Q59-2 59 8Q60 20 51 24Q43 28 31 25L3 20Q-14 20-22 12Q-36 8-34-14Z';
			p(profile, b.wash(-35, 27, [light, light, wool, shade]));
			p(
				'M-32-9Q-32-29-15-34Q-3-32 6-25Q16-22 15-11Q13-3 22 5Q11 3 8 9Q1 16-14 14Q-24 8-32-9Z',
				b.wash(-31, 15, [mid, dark, dark, mid])
			);
			p('M-24-27Q-11-35 1-25Q-16-28-27-16L-24-22L-28-20Z', mid);
			p('M-23-32Q-15-38-5-35L-10-33Q-1-35 9-31L5-30Q13-30 18-25', null, light, 2.8);
			p('M-5-35q4-3 8 0m3 2q4-2 7 2m-10 2l5 2', null, wool, 1.9);
			p('M12-27Q19-26 27-16Q30-10 43-3Q32-4 25-2Q17-9 19-15Z', light);
			p(
				'M16 8Q23-2 34-3Q50-6 55 3Q61 14 48 21Q38 25 16 17L9 14Z',
				b.wash(0, 23, [light, light, wool])
			);
			p(
				'M-28 1L-32 8L-28 8L-32 15Q-25 15-20 11Q-10 19 3 19L-1 16Q5 16 13 11L9 17L23 21L3 22Q-17 23-29 14Z',
				shade
			);
			p('M-29-2L-24 4M-22 3L-17 7M-19 0L-14 4', null, mid, 1.9);
			p(profile, null, ink, 3.3);
			p('M-9-22Q-4-28 5-26', null, light, 2.6);
			b.dot(-8, 6, 7, 3.4, '#cf7965', 0.14);
			p('M39 0Q48-5 56 0Q58 6 51 10L45 9Q40 6 39 0Z', brown ? '#754035' : '#dc8e84');
			p('M44 2Q47 2 49 6M55 3L53 6', null, ink, 2.9);
			p('M51 9L50 12', null, ink, 2.7);
			b.dot(46, -0.4, 2.1, 1.1, '#ffe0c3');
		});
		var ear = paint(57, 42, 49, 19, function (b) {
			b.path('M5-5Q-14-18-46-10Q-27 12-12 10Q-3 10 4 4', dark, ink, 3.1);
			b.path('M-5-2Q-17-10-37-8Q-21 6-11 5Z', '#e99982');
			b.path('M-8-8Q-17-13-34-10', null, mid, 2.3);
		});
		return { head: head, ear: ear };
	};

	// Pin both corners of the smile to the muzzle. Only the lower lip
	// drops, leaving a strip of pale chin even at the top of the bleat.
	BS.scene.sheepMouth = function (stage) {
		var shapes = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (opening) {
			return stage.detail(25, 18, 4, 4, function (b) {
				var lip = 7 + 1.6 * opening;
				b.path('M0 0Q9 7 17 0Q10 ' + lip + ' 0 0Z', ink, ink, 2.7);
				if (opening > 3) b.dot(8.6, lip * 0.5 - 1.6, 3.7, 0.24 * (opening - 3), '#ff9482');
			});
		});
		// All the ewes in a flock share these textures.
		return function (head) {
			var jaw = stage.frames(head, shapes);
			jaw.name = 'mouth';
			jaw.position.set(33, 12);
			return function (opening) {
				jaw.gotoAndStop(Math.round(opening * (shapes.length - 1)));
			};
		};
	};

	// The recording starts straight on the vowel. Open just ahead of it,
	// soften in the middle, then close with the tail of the sound.
	BS.scene.bleat = function (ms, pitch) {
		var t = ms * pitch;
		var m = BS.scene.motion;
		return (
			m.ease(m.between(t, -80, 90)) *
			(1 - 0.24 * m.pulse(t, 135, 285, 435)) *
			(1 - m.ease(m.between(t, 465, 705)))
		);
	};

	/** @param {Paint} paint */
	BS.scene.lambPieces = function (paint) {
		var shadow = paint(168, 24, 84, 12, function (b) {
			b.dot(0, 0, 82, 11, '#30592c');
		});
		var coat = paint(152, 127, 78, 63, function (b) {
			var p = b.path;
			var fleece =
				'M-65-10Q-72-30-54-35Q-52-51-32-49Q-20-62-5-52Q14-62 29-48Q50-50 52-32Q72-26 64-5Q76 12 59 24Q60 44 38 43Q25 60 7 50Q-7 62-25 50Q-43 57-50 40Q-69 40-66 22Q-82 6-65-10Z';
			p(fleece, b.wash(-50, 55, ['#fffbea', '#fff7de', '#ffe5bc', '#efb57e']));
			p(
				'M-62-12Q-67-30-50-33Q-47-49-30-44Q-19-58-5-48Q15-58 26-42Q50-44 48-24Q68-17 58 0Q60 21 40 16Q40 32 20 31Q10 48-10 35Q-27 46-33 29Q-52 34-51 17Q-70 12-62-12',
				'#fff9e3'
			);
			p(
				'M-39 14Q-38 23-29 20M-12 26Q-3 34 3 24M20 37Q31 38 31 29M-49 30Q-57 31-57 23',
				null,
				'#ebc395',
				3.2
			);
			p('M-34 28Q-31 32-25 29', null, '#fff', 4.4);
			// A piebald saddle. Follow the silhouette of the locks at the back,
			// then break up the edge of the dark fleece as it meets the flank.
			p(
				'M-65-10Q-72-30-54-35Q-52-51-32-49Q-20-62-5-52Q-14-45-9-36Q-4-20-18-17Q-16-3-29-1Q-38 2-38 13Q-44 23-55 19Q-54 30-66 25L-66 22Q-82 6-65-10Z',
				b.wash(-48, 26, ['#866052', '#63454a', '#483945'])
			);
			p(
				'M-63-13Q-67-28-51-32Q-48-49-30-46Q-21-56-10-51Q-20-49-23-40Q-36-44-42-27Q-56-24-63-13',
				'#a77a60'
			);
			p(
				'M-48-14Q-54-23-40-25M-33-33Q-24-38-22-29M-66 7Q-64 1-58 1M-53 4Q-50 12-43 6',
				null,
				'#9a6c59',
				3.2
			);
			p('M-22-3Q-15-8-9-1Q-2 1-6 9Q-10 17-18 13Q-28 15-28 6Q-29 0-22-3Z', '#745052');
			p('M-24 6Q-25 1-20 1', null, '#ac7760', 2.5);
			p(fleece, null, cocoa, 3.7);
		});
		var tail = paint(42, 44, 37, 29, function (b) {
			b.path(
				'M0-11Q-12-29-28-25Q-41-21-29-9Q-36 3-20 1Q-14 13-2 7',
				b.wash(-20, 7, ['#fffdeb', '#ffdfac']),
				cocoa,
				3.2
			);
		});
		var face = BS.scene.sheepHead(paint, 0);
		var eye = paint(31, 34, 15, 17, function (b) {
			b.dot(0, 0, 13, 14, ink);
			b.dot(0, 0.5, 11.3, 12.0, '#fffdeb');
		});
		var pupil = paint(24, 28, 12, 14, function (b) {
			b.dot(0, 0, 10, 12, '#2b2435');
			b.dot(1, 6, 6, 4, '#7d4a3d');
			b.dot(3, -5, 4.5, 4.5, 'white');
			b.dot(-4, 3, 1.9, 1.9, '#fff8ce');
		});
		var happy = paint(32, 19, 16, 10, function (b) {
			b.path('M-11 4Q0-12 11 4', null, '#351e2c', 6);
			b.path('M-10 4Q0-10 10 4', null, '#ffc991', 2.6);
		});
		// The ends are tucked inside the neck warmer. The cream stars
		// are knit in short rows that turn with the curve of the band.
		var scarf = paint(80, 51, 40, 30, function (b) {
			b.path(
				'M-35-6Q-37-21-23-27L28-23Q38-21 36-11L34 3Q33 7 27 10Q1 25-28 10Q-35 7-35-6Z',
				b.wash(-16, 17, ['#a62938', '#d6373a', '#ed5143', '#b02938']),
				'#802c39',
				3.4
			);
			b.path('M-30-16Q-10-4 32-13M-30 4Q-6 18 30 6', null, '#ff8760', 2.2);
			var star = [
				'000010000',
				'011010110',
				'011111110',
				'001101100',
				'111000111',
				'001101100',
				'011111110',
				'011010110',
				'000010000'
			];
			var ctx = b.ctx;
			ctx.fillStyle = '#fff3c8';
			for (var i = -2; i <= 2; i++) {
				var x = i * 12;
				ctx.save();
				ctx.translate(x, 3 - x * x * 0.008);
				ctx.rotate(-0.016 * x);
				if (i % 2) {
					b.path('M0-3L2.6 0L0 3L-2.6 0Z M0-8L2-6L0-4L-2-6Z M0 8L2 6L0 4L-2 6Z', '#fff3c8');
				} else {
					for (var row = 0; row < star.length; row++)
						for (var col = 0; col < star[row].length; col++)
							if (star[row].charAt(col) === '1')
								ctx.fillRect((col - 4.5) * 1.77, (row - 4.5) * 1.54, 1.84, 1.61);
				}
				ctx.restore();
			}
			b.path('M12 10L13 16Q17 19 21 14L20 8Z', '#8d3940', ink, 2);
		});
		var bell = paint(29, 30, 14, 3, function (b) {
			b.dot(0, 21, 4, 4, ink);
			b.path(
				'M-11 18Q-7 15-8 9Q-8 1 0 1Q8 1 8 10Q8 16 11 18L11 21H-11Z',
				'#ffb42c',
				'#77372d',
				2.6
			);
			b.path('M-5 11Q-5 5 0 5M-7 17H3', null, '#fff2a5', 2.8);
		});
		/** @param {boolean} near */
		function limb(near) {
			return paint(30, 42, 15, 13, function (b) {
				b.path(
					'M-10 2Q-12-9-1-10Q10-11 10-1Q12 7 9 13L7 22Q0 25-7 21L-8 16Q-11 11-10 2Z',
					b.wash(
						-4,
						22,
						near ? ['#f6d8b1', '#fff6dc', '#e9bd93'] : ['#704b49', '#865e53', '#563c45']
					),
					ink,
					2.7
				);
				b.path(
					'M-6 6Q-4 11 1 8Q6 11 8 6M-6 14Q-5 17-2 16',
					null,
					near ? '#e8bf93' : '#ab7b61',
					2.1
				);
				if (near) b.path('M1 3Q5-3 7 3', null, '#fffef3', 2.5);
			});
		}
		var legs = [limb(false), limb(true)];
		var hoof = paint(26, 14, 10, 4, function (b) {
			b.path('M-8 0L7-1Q15 2 13 8H-8Z', '#3e2b38', ink, 2.3);
		});

		return {
			shadow: shadow,
			coat: coat,
			tail: tail,
			head: face.head,
			eye: eye,
			pupil: pupil,
			happy: happy,
			ear: face.ear,
			scarf: scarf,
			bell: bell,
			legs: legs,
			hoof: hoof
		};
	};
})(window);
