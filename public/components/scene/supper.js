// @ts-check
/**
 * @typedef {{root:PIXI.Container,tail:PIXI.Sprite}} Fish
 * @typedef {{prints:PIXI.Container,shadow:PIXI.Container,back:PIXI.Container,row:PIXI.Container,next:PIXI.Container,
 * print:(at:ScenePoint,scale:number)=>void, fish:(layer:PIXI.Container)=>Fish,
 * splash:(x:number,y:number,t:number)=>void}} Supper
 */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;

	BS.scene.supper = function (stage) {
		var paint = stage.detail,
			sprite = stage.sprite,
			group = stage.group;
		var world = stage.world,
			front = stage.front;
		// Low bank with a burrow cut into the turf, behind the straw bed.
		sprite(
			world,
			paint(356, 221, 0, -268, function (b) {
				b.path(
					'M0 292Q110 246 197 340Q246 403 342 420Q310 419 283 432Q263 446 220 441Q80 449 0 441Z',
					b.wash(289, 443, ['#c5de63', '#7db745', '#448348'])
				);
				b.path('M0 304Q139 273 192 396Q192 427 231 437L0 447Z', '#55894a');
				b.path(
					'M8 430Q9 328 83 324Q152 322 171 424Z',
					b.wash(320, 436, ['#25253f', '#40334a', '#685044'])
				);
				b.path('M0 322Q48 305 100 311T186 348Q100 246 0 295Z', '#a6cb52');
				b.path(
					'M10 442Q39 422 96 438Q213 410 281 450L315 445L290 463L305 477Q203 494 40 479L53 467L15 461L51 454Z',
					b.wash(420, 484, ['#e19437', '#f9c857', '#efa43c']),
					'#996039',
					1.8
				);
				b.path(
					'M48 465l22-4m-10-8l21 4m173 11l25-5m-40 13l11-3M24 311l-5-14m14 14l10-18M244 462l15-9',
					null,
					'#ffe38c',
					4
				);
				b.path('M35 474l35-3m172 8l22-10m-35-31l19 8', null, '#d58632', 2.6);
				for (var i = 0; i < 32; i++)
					b.dot(
						(i * 31) % 132,
						298 + ((i * 47) % 17) + i * 0.41,
						1.9,
						1.15,
						i % 4 ? '#ccdf69' : '#ffefae',
						0.4
					);
			})
		);
		var prints = group(world);
		var shadow = group(front, 0, 0, 'shadow');
		sprite(
			shadow,
			paint(184, 26, 92, 13, function (b) {
				b.dot(0, 0, 90, 12, 'rgba(103,56,45,.35)');
			})
		);
		var shape = 'M-46-21Q-28-48 15-27L19-22L15-16Q-24 7-46-21Z';
		var print = paint(100, 48, 50, 46, function (b) {
			b.path(
				'M-46-21Q-28-48 15-27Q28-39 44-39Q39-23 34-21Q44-12 45-3Q28-4 15-16Q-24 7-46-21Z',
				'rgba(42,103,61,.43)'
			);
			b.path('M-39-14Q-24 2 13-14', null, 'rgba(246,239,126,.53)', 2);
		});
		var stroke = '#204666';
		var body = paint(77, 49, 50, 46, function (b) {
			b.path('M-19-31Q-13-42-2-40L5-28Z', '#418fba', stroke, 2.8);
			b.path(shape, b.wash(-36, -6, ['#2d8bb0', '#61d2cf', '#ecffdd', '#ffebb9']), stroke, 3.3);
			b.path('M-43-22Q-26-45 14-25Q-2-18-20-24Q-34-28-43-22Z', '#41b2c8');
			b.path('M-29-29Q-20-34-7-31', null, '#aef5e4', 2.9);
			b.path('M-16-18Q-6-26 4-21Q-1-11-16-18Z', '#3d97b6');
			b.path('M-3-28l-1 2m7-1-1 2m6 0-1 2', null, '#28789a', 2.2);
			b.dot(-30, -22, 4.8, 5, '#202e4c');
			b.dot(-31, -24, 1.75, 1.75, '#fffef2');
			b.path('M-20-28Q-15-21-21-14', null, '#55b3bb', 2.4);
			b.path('M-14-11Q-9-9-2-13', null, '#fffbe5', 2.1);
		});
		var fin = paint(44, 47, 9, 24, function (b) {
			b.path(
				'M-5-1Q14-18 30-18Q28-8 20 0Q30 9 31 18Q13 17-5-1Z',
				b.wash(-18, 18, ['#36a5c1', '#74dcdb', '#409dcc']),
				stroke,
				3.4
			);
			b.path('M8-1L21-9M8 0L21 8', null, '#b0f5e5', 2.6);
		});
		var back = group(front, 0, 0, 'back row'),
			row = group(front, 0, 0, 'front row'),
			next = group(front, 0, 0, 'toss'),
			spray = group(front, 0, 0, 'spray');
		var drop = stage.paint(16, 28, 8, 14, function (b) {
			b.path('M0 12Q-12-11 0-12Q12-11 0 12Z', '#cbffff');
			b.dot(-2, -7, 2, 2, '#ffffff');
		});
		// Offsets are relative to the fish. Smaller drops break away first.
		var drops = [
			[-56, 45, 0.8],
			[26, 53, 1],
			[62, 26, 0.6],
			[-32, 31, 0.42],
			[48, 41, 0.39]
		].map(function (path) {
			return { node: sprite(spray, drop, 0, 0, path[2]), x: path[0], height: path[1] };
		});
		return {
			prints: prints,
			shadow: shadow,
			back: back,
			row: row,
			next: next,
			print: function (at, size) {
				sprite(prints, print, at.x, at.y, size);
			},
			fish: function (layer) {
				var fish = group(layer, 0, 0, 'fish');
				var tail = sprite(fish, fin, 14, -21);
				sprite(fish, body);
				return { root: fish, tail: tail };
			},
			splash: function (x, y, t) {
				spray.visible = t > 0 && t < 1;
				if (!spray.visible) return;
				spray.position.set(x, y - 16);
				for (var i = 0; i < drops.length; i++) {
					var d = drops[i];
					var u = BS.scene.motion.part(t, 0.026 * i, 0.88 - 0.045 * i);
					d.node.position.set(d.x * (0.33 + u), -4 * d.height * u * (1 - u));
					d.node.rotation = Math.atan2(d.x, 4 * d.height * (1 - 2 * u));
					d.node.alpha = BS.scene.motion.pulse(u, 0, 0.22, 1);
				}
			}
		};
	};
})(window);
