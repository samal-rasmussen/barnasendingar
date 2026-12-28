// @ts-check
/** @typedef {{node:PixiNode,beat:(t:number,perch:number)=>void}} Butterfly */
/**
 * @typedef {{steps:PixiNode,home:PixiNode,lights:PixiNode,grass:PixiNode,lamb:(stance:number)=>Lamb,wall:(x:number,scale:number)=>PixiNode}} Yard
 */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;

	// Admirálur (Vanessa atalanta). Keep the orange-red bands and
	// white forewing spots legible even when the wings nearly meet.
	BS.scene.redAdmiral = function (paint) {
		var wing = paint(38, 47, 3, 39, function (b) {
			b.path(
				'M0-6Q0-27 26-36Q33-38 32-30L31-23Q33-16 24-13Q29-5 23 1Q17 8 5 4Q0 2 0-6Z',
				b.wash(-30, 4, ['#292437', '#42303b', '#56383a']),
				'#312237',
				1.9
			);
			b.path('M4-18L9-25Q21-24 24-14L18-11Q13-18 4-18Z', '#ff5932');
			b.path('M3-1Q15 2 21-10L24-12Q29-4 20 2Q8 8 3-1Z', '#ff772f');
			b.dot(12, 2, 1.3, 1.2, '#392539');
			b.dot(19, -1, 1.3, 1.2, '#392539');
			b.path('M15-29L21-32L24-27L20-25Z', '#fffcea');
			b.dot(28, -30, 1.7, 1.7, '#fffcea');
			b.dot(27, -24, 2.2, 2.2, '#fffcea');
			b.dot(28, -19, 1.3, 1.3, '#fffcea');
		});
		var thorax = paint(26, 38, 13, 34, function (b) {
			b.path('M-8-29Q0-26 0-14Q1-26 9-29', null, '#302239', 1.6);
			b.dot(-8, -29, 1.8, 1.8, '#302239');
			b.dot(9, -29, 1.8, 1.8, '#302239');
			b.dot(0, -7, 2.8, 8, '#261f32');
			b.dot(0, -15, 3.6, 3.6, '#261f32');
			b.dot(-1, -16, 1.4, 1.4, '#fff5bf');
		});
		return { wing: wing, thorax: thorax };
	};

	/** @param {PixiStage} stage @param {PixiNode} field @param {Paint} paint */
	BS.scene.butterfly = function (stage, field, paint) {
		var art = BS.scene.redAdmiral(paint);
		var insect = stage.group(field);
		var left = stage.group(insect),
			right = stage.group(insect);
		stage.sprite(left, art.wing);
		stage.sprite(right, art.wing);
		stage.sprite(insect, art.thorax);
		return {
			node: insect,
			beat: function (t, perch) {
				var beat = 0.63 + 0.34 * Math.sin(20 * t);
				var spread = beat + (0.55 + 0.23 * Math.sin(8 * t) - beat) * perch;
				left.scale.set(-spread * (1 - 0.4 * perch), 0.86);
				right.scale.set(spread, 0.86);
			}
		};
	};

	// Black boards, a stone footing and a deep, irregular turf edge over
	// the white bargeboards. The two lamps are in front of the dusk wash.
	/** @param {ScenePicture} picture @param {PixiNode} home @param {PixiNode} lights */
	function house(picture, home, lights) {
		var paint = picture.detail,
			sprite = picture.stage.sprite;
		var cream = '#fff3d5',
			dark = '#282a3b';
		sprite(
			home,
			paint(246, 196, 123, 181, function (b) {
				var p = b.path,
					ctx = b.ctx;
				b.dot(0, 1, 119, 11, 'rgba(41,74,46,.44)');
				p('M-77-120V-165H-55V-111', '#645560', dark, 2.5);
				p('M-81-167H-51V-159H-81Z', '#e6c9ac', dark, 2);
				p('M-108 0V-81L37-161L109-85V0Z', '#383441', dark, 3.4);
				p('M-105-83H-24V-8H-105Z', '#262737');
				ctx.fillStyle = 'rgba(137,114,114,.29)';
				for (var x = -102; x <= 103; x += 9) {
					var y = x < -24 ? -78 : -151 + 1.09 * Math.abs(x - 39);
					ctx.fillRect(x, y, 2, -15 - y);
				}
				p('M-107-15H109L112 1H-110Z', '#767282', '#433e51', 2);
				p(
					'M-108-7H111M-68-15V-7M-28-15V-7M-53-7V1M-15-7V1M61-15V-7M80-7V1M99-15V-7',
					null,
					'#504658',
					2.6
				);
				p('M-116-85L-27-85L39-159L113-84', null, dark, 12);
				p('M-116-87L-27-87L39-160L114-85', null, cream, 6.5);
				p(
					'M-118-90L-62-154Q-57-162-42-161L40-169L115-92L106-95L39-159L-20-96L-26-91L-66-91L-80-94Z',
					'#436a39'
				);
				p(
					'M-119-93L-68-152Q-59-165-43-164L40-170L-27-94L-39-92L-54-95L-63-91L-84-95L-95-91Z',
					b.wash(-160, -94, ['#adc850', '#7bab40', '#5d8637'])
				);
				p(
					'M-118-99Q-103-116-84-135L-92-124L-42-134L-50-128L-21-139L-34-122L-52-122L-72-110L-76-116Z',
					'#92b743'
				);
				p(
					'M-112-100L-102-114M-86-109L-82-115M-78-137L-66-151M-51-143L-44-150M-23-142L-15-151M-50-107L-40-119M-35-108L-30-113',
					null,
					'#c6d857',
					3.4
				);
				p(
					'M-65-159l-2-10m7 8l7-11M24-168l3-9m1 8l7-8M86-120l3-9m2 14l6-7M-109-99l-4-9M-71-98l-7-9M-31-98l6-16',
					null,
					'#89ad38',
					3.2
				);
				p('M-108-94l12-2 1 8 8-7 10 3 13-5 4 8 8-7 11 4 7-7', null, '#668d39', 3.9);
				p('M1-75H46V2H1Z', cream);
				p('M7-69H40V2H7Z', '#cf4835');
				p('M10-43H37M13-39V-2M23-39V-2M33-39V-2', null, '#a53231', 1.95);
				p('M11-65H35V-48H11Z', '#773e37');
				p('M13-63H33V-50H13Z', '#fbaa5a');
				b.dot(34, -36, 3.3, 3.3, '#ffda72');
				b.dot(39, -108, 14.2, 14.2, cream);
				b.dot(39, -108, 10.6, 10.6, '#f5b763');
				p('M39-119V-97M28-108H50', null, cream, 3.3);
				[-62, 75].forEach(function (x) {
					ctx.fillStyle = cream;
					ctx.fillRect(x - 19, -74, 38, 42);
					ctx.fillStyle = '#edb371';
					for (var i = 0; i < 4; i++)
						ctx.fillRect(x - 14 + 16 * (i % 2), -69 + 18 * Math.floor(i / 2), 12, 14);
				});
			})
		);
		sprite(
			lights,
			paint(244, 169, 122, 151, function (b) {
				[
					[-62, -53, 47],
					[75, -53, 46],
					[39, -108, 36],
					[23, -56, 28]
				].forEach(function (p) {
					var x = p[0],
						y = p[1],
						r = p[2];
					var glow = b.ctx.createRadialGradient(x, y, 0, x, y, r);
					glow.addColorStop(0, 'rgba(255,225,114,.7)');
					glow.addColorStop(1, 'rgba(255,175,67,0)');
					b.dot(x, y, r, r, glow);
				});
				b.ctx.fillStyle = '#fff194';
				[-62, 75].forEach(function (x) {
					for (var i = 0; i < 4; i++)
						b.ctx.fillRect(x - 14 + 16 * (i % 2), -69 + 18 * Math.floor(i / 2), 12, 14);
				});
				b.ctx.fillRect(13, -63, 20, 13);
				b.dot(39, -108, 10.5, 10.5, '#fff097');
				b.path('M39-119V-97M28-108H50', null, cream, 3);
			})
		);
	}

	BS.scene.yard = function (picture, scale, baseY) {
		var group = picture.stage.group,
			sprite = picture.stage.sprite;
		if (!picture.wall) throw new Error('Missing meadow');
		var stoneWall = picture.wall;
		var steps = group(picture.world);
		var home = group(picture.world);
		var lights = group(picture.front);
		house(picture, home, lights);

		var grass = group(picture.front);
		sprite(
			grass,
			picture.paint(170, 58, 85, 48, function (b) {
				for (var i = 0; i < 14; i++) {
					var side = i % 2 ? 1 : -1;
					b.dot(
						side * (20 + i * 4.2),
						-4 - ((i * 17) % 35),
						3,
						7,
						i % 3 ? '#578438' : '#fff1a1',
						side * (1.3 - 0.08 * i)
					);
				}
			})
		);
		/** @param {number} stance */
		function makeLamb(stance) {
			var lamb = BS.scene.riggedLamb(
				picture.stage,
				picture.front,
				BS.scene.lambPieces(picture.detail),
				stance
			);
			picture.actor = lamb.root;
			var butterfly = BS.scene.butterfly(picture.stage, picture.front, picture.detail);
			var insect = butterfly.node;
			picture.animate.push(function (a) {
				var f = a.frame;
				// The red admiral flies by day. Leave the next landing for the bleat.
				var visit = f.action === 'rest' && f.done % 3 === 1 && a.night === 0;
				var t = f.time / 1000;
				var tickle = visit ? m.pulse(t, 1.12, 1.44, 1.88) : 0;
				lamb.idle(a, tickle);
				insect.visible = visit && t > 0 && t < 2.94;
				if (!insect.visible) return;
				var nose = lamb.nose();
				var perch = m.ease(m.part(t, 0.42, 0.72)) * (1 - m.ease(m.part(t, 1.7, 0.61)));
				var flight = 1 - perch;
				insect.position.set(
					nose.x + scale * flight * (98 + 39 * Math.cos(t * 4)),
					nose.y - scale * flight * (58 + 28 * Math.sin(t * 5) + 27 * t)
				);
				insect.rotation = 0.53 * perch - 0.32 * flight;
				insect.alpha = m.ease(m.part(t, 0, 0.4)) * (1 - m.ease(m.part(t, 2.26, 0.65)));
				insect.scale.set(scale * (0.74 + 0.16 * perch));
				butterfly.beat(t, perch);
				if (insect.alpha > 0) lamb.watch(insect);
			});
			/** @type {Lamb} */
			var animal = {
				pose: function (pose) {
					lamb.bound(pose, scale, baseY);
				},
				anchors: lamb.anchors
			};
			return animal;
		}
		return {
			steps: steps,
			home: home,
			grass: grass,
			lights: lights,
			lamb: makeLamb,
			wall: function (x, size) {
				var wall = group(steps, x, baseY);
				var stones = group(wall);
				stones.scale.set(0.406 * size, 0.606 * size);
				sprite(stones, stoneWall);
				return wall;
			}
		};
	};
})(window);
