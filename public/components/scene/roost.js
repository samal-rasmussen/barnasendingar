// @ts-check
/**
 * @typedef {{steps:PIXI.Container,home:PIXI.Container,shadow:PIXI.Container,heart:PIXI.Container,chick:PIXI.Container,
 * flippers:PIXI.Container,peep:PIXI.Container, islet:(layer:PIXI.Container,index:number,from:ScenePoint,control:ScenePoint,to:ScenePoint,width:number,last:boolean)=>PIXI.Container}} Roost
 */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	BS.scene.roost = function (stage, touchdown) {
		var group = stage.group,
			sprite = stage.sprite,
			paint = stage.detail;
		var steps = group(stage.world, 0, 0, 'islets');
		var home = group(stage.world, 0, 0, 'home');
		var rock = stage.paint(158, 96, 79, 79, function (b) {
			b.dot(0, 4, 78, 11, '#83d6d8');
			b.dot(0, 1, 71, 8, '#dff9e5');
			b.path(
				'M-67 1L-60-31Q-54-52-23-58Q21-65 47-45Q61-32 68 2Q19 11-67 1Z',
				b.wash(-62, 8, ['#7d8496', '#465973', '#344559'])
			);
			b.path('M-51 3L-35-39L-4-56L-22-14L-19 6ZM9 6L21-34L34-40L36 5ZM54 3L50-23L66 1Z', '#293e56');
			b.path('M-65-1L-52-27L-48-20L-55 0ZM-12-8L-5-29L9-40L3-16Z', '#8295a3');
			b.path('M-43-38Q-15-70 40-48Q-9-57-43-38', '#c1b6ab');
			b.path('M-56 9L-48 10M-39 11L-2 12M25 10L44 9', null, '#eefedc', 2.5);
		});
		var grass = stage.paint(150, 84, 75, 78, function (b) {
			b.path('M-68-17Q-57-60 0-55Q46-65 65-20Q39-33 17-22Q0-11-18-26Q-36-35-68-17Z', '#386e50');
			b.path(
				'M-68-28Q-60-61-10-63Q47-67 64-29Q39-40 17-31Q-2-22-20-36Q-41-42-68-28Z',
				b.wash(-64, -26, ['#cce564', '#79ae40'])
			);
			b.path('M-61-41Q-42-69 12-63L39-56Q-15-61-61-41Z', '#ecf398');
			b.path('M-42-51l-4-9m7 8l4-10M33-44l-2-9m5 9l7-7', null, '#4e863d', 3.5);
			b.dot(-46, -62, 5, 4, '#fff9df');
			b.dot(-46, -62, 2.4, 2.4, '#ffaf2e');
			b.dot(-34, -65, 4, 4, '#ffd448');
			b.dot(-34, -66, 2, 1.5, '#ffef82');
		});
		sprite(
			home,
			paint(264, 219, 132, 196, function (b) {
				b.dot(0, 4, 129, 14, '#8bdae0');
				b.dot(0, 2, 120, 9, '#d4f8e9');
				b.path(
					'M-115 3L-112-66Q-104-100-69-103L102-135L118-60L115 4Q-2 14-115 3Z',
					b.wash(-133, 5, ['#263653', '#495974', '#2a3e59'])
				);
				b.path(
					'M-94 6L-81-66L-38-88L-47-21L-39 7ZM-9 8L7-50L30-81L22 9ZM66 7L76-78L94-89L89-6Z',
					'#23344e'
				);
				b.path(
					'M-111-1L-114-42L-104-68L-95-49L-103-7ZM-38-52L-13-64L-30-6ZM41 5L53-43L59-17L54 4Z',
					'#748398'
				);
				b.path(
					'M-119-42Q-120-97-86-103L-12-121Q11-188 74-172Q123-158 121-62L96-72Q80-50 63-66Q34-44 19-63Q2-64-13-51Q-45-33-64-57Q-89-64-119-42Z',
					'#387158'
				);
				b.path(
					'M-121-63Q-111-111-72-109L-15-115Q12-194 80-175Q124-161 122-79Q104-92 85-80Q62-64 42-83Q17-88-9-72Q-34-58-59-75Q-95-79-121-63Z',
					b.wash(-180, -66, ['#bad656', '#84bc4d', '#509746'])
				);
				b.path(
					'M-109-92Q-95-112-60-111L-16-116Q14-188 70-178Q26-172 7-115Q-15-91-109-92Z',
					'#d3e676'
				);
				b.path('M7-106Q15-165 59-163Q101-161 109-103Z', '#477f41');
				b.path(
					'M14-105Q20-156 60-155Q96-155 105-104Q72-97 14-105Z',
					b.wash(-155, -101, ['#182039', '#493247'])
				);
				b.dot(55, -102, 42, 5, '#436c3f');
				b.path(
					'M-91-86l-5-8m7 8l4-8M97-113l4-9m0 9l9-7M19-87l-3-6m6 6l3-8M-41-81l5-6',
					null,
					'#4d873b',
					3
				);
				for (var i = 0; i < 29; i++)
					b.dot(((i * 53) % 188) - 92, -91 + 7 * Math.sin(i * 35), 1.9, 0.94, '#bad360', 0.2);
				b.dot(-12, -120, 4, 4, '#ffcc38');
				b.dot(-24, -115, 3, 3, '#fff6d1');
				b.dot(84, -165, 4, 4, '#ffdd68');
				b.dot(95, -160, 2.6, 3.3, '#fffdd9');
			})
		);
		// The chick stands in front of the dusk wash so it can see its parent
		// through the last glide. Follow the burrow as it scrolls into the stage.
		var ledge = group(stage.front);
		var chick = group(ledge, 0, 0, 'chick');
		var fluff = group(chick);
		var flippers = group(fluff);
		sprite(
			flippers,
			paint(112, 50, 56, 20, function (b) {
				b.path(
					'M-17-5Q-35 0-48-14Q-58-14-47 2Q-52 10-27 18L-15 12ZM17-5Q35 0 48-14Q58-14 47 2Q52 10 27 18L15 12Z',
					'#8997b9',
					'#3b4561',
					3
				);
			})
		);
		sprite(
			fluff,
			paint(80, 83, 40, 77, function (b) {
				b.path('M-23 0q4-12 17-6l3 6zm26 0q4-12 16-5l3 5z', '#ff9f4e');
				b.path(
					'M-27-8Q-37-30-25-49Q-21-58-8-60L-15-67Q-5-70 2-63L5-71Q13-69 14-59Q38-46 28-16Q26-2 3-3Q-18-2-27-8Z',
					b.wash(-65, -9, ['#a6b6cc', '#7c8bab', '#5b617e']),
					'#353653',
					3.1
				);
				b.path(
					'M-26-33C-26-48-14-55-3-47C11-55 23-42 19-29Q19-2-5-5Q-27-5-26-33Z',
					b.wash(-43, -6, ['#fff9e7', '#ffedd6'])
				);
				b.path('M-12-26Q-4-31 4-26L-5-18Z', '#eb773f', '#a05236', 1.5);
				b.dot(-22, -25, 4, 3, '#ffac91');
				b.dot(14, -25, 5, 3, '#ffac91');
				b.path('M-14-55Q-9-59-3-58M19-18L22-22', null, '#c4d0da', 2.2);
			})
		);
		var eyes = group(fluff, -4, -33);
		var awake = paint(44, 19, 22, 10, function (b) {
			for (var i = -12; i <= 12; i += 24) {
				b.dot(i, 0, 5.4, 6, '#25263e');
				b.dot(i - 1.8, -2.7, 2.1, 2.1, 'white');
			}
		});
		var shut = paint(44, 19, 22, 10, function (b) {
			b.path('M-17-1q5 6 10 0M7-1q5 6 10 0', null, '#282744', 3.1);
		});
		var lids = stage.frames(eyes, [awake, shut]);
		var peep = group(fluff, 0, 0, 'peep');
		sprite(
			peep,
			paint(28, 25, 14, 12, function (b) {
				b.path('M-10-2Q-6-10 8-6Q12 1 0 9Z', '#5c273e', '#ff9646', 3);
				b.path('M-4 2Q0-1 4 2L0 6Z', '#ff8d80');
			})
		);
		var heart = group(ledge);
		sprite(
			heart,
			paint(44, 44, 22, 22, function (b) {
				b.path('M0-9C-12-26-34-5 0 16C34-5 12-26 0-9Z', '#ff6d80', '#ffe7cd', 3);
				b.path('M-12-5q0-4 4-4', null, '#ffdacb', 3);
			})
		);
		// Two thin washes of foam catch up with a landing a moment apart.
		var foam = group(stage.world);
		var white = stage.paint(166, 32, 83, 11, function (b) {
			b.path('M-80-1C-72 11-48 12-29 12M-11 12Q44 18 73 4', null, '#e8fff1', 2.4);
			b.dot(80, 0, 1.6, 1.5, '#fbffe6');
		});
		var wave = sprite(foam, white);
		var after = sprite(foam, white, 0, 3, 0.82);
		var shadow = group(stage.front);
		sprite(
			shadow,
			paint(90, 17, 45, 8, function (b) {
				b.dot(0, 0, 43, 7, 'rgba(38,48,75,.4)');
			})
		);
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			ledge.position.copy(home.position);
			ledge.scale.copy(home.scale);
			var t = a.seconds;
			var landing = a.frame.action === 'step' ? a.frame.time - touchdown : -1;
			var wash = BS.scene.motion.part(landing, 0, 770);
			foam.visible = wash > 0 && wash < 1;
			if (foam.visible) {
				foam.position.set(shadow.x, 410);
				var strength = shadow.scale.x;
				foam.scale.set(strength * (0.55 + 0.82 * wash), 0.65 + wash * 0.65);
				wave.alpha = BS.scene.motion.pulse(wash, 0, 0.23, 0.93);
				after.alpha = 0.77 * BS.scene.motion.pulse(wash, 0.14, 0.52, 1);
			}
			// Look up before calling. Let the chick finish its own blink and nestle
			// a heartbeat later than the parent.
			var m = BS.scene.motion;
			var answering =
				a.frame.action === 'step' && home.x < 960 ? m.pulse(a.frame.time, 650, 1750, touchdown) : 0;
			var settled = a.frame.action === 'settle' ? a.frame.time : 0;
			var doze = m.ease(m.part(settled, 2160, 1050));
			var sleepy = settled > 2690;
			var blink = (1 - answering) * m.pulse(t % 4.1, 2.1, 2.23, 2.37);
			lids.gotoAndStop(sleepy ? 1 : 0);
			eyes.scale.set(1, sleepy ? 1 : 1 - 0.91 * blink);
			eyes.position.set(-4 - 2.4 * answering, -33 - 2.7 * answering);
			fluff.rotation = 0.079 * doze + 0.052 * answering + 0.018 * (1 - doze) * Math.sin(2.4 * t);
			fluff.scale.set(1, 1 + (sleepy ? 0.047 * a.breath : 0.016 * Math.sin(3 * t)));
		});
		// Identical spans share a string of painted dots, even on very long trips.
		var arcs = /** @type {Record<string,Piece>} */ ({});
		return {
			steps: steps,
			home: home,
			shadow: shadow,
			heart: heart,
			chick: chick,
			flippers: flippers,
			peep: peep,
			islet: function (layer, index, from, peak, to, width, last) {
				var dx = to.x - from.x;
				var dy = to.y - from.y;
				var h = from.y - peak.y;
				var key = Math.round(dx * 10) + '_' + Math.round(dy * 10);
				var arc = group(layer, 0, from.y, 'arc');
				if (!arcs[key])
					arcs[key] = stage.paint(dx + 16, h + 20, 8, h + 8, function (b) {
						var count = dx < 80 ? 6 : Math.ceil((dx + h * 0.49) / 15);
						for (var i = 1; i < count; i++) {
							var t = i / count;
							var y = -2 * (1 - t) * h * t + dy * t * t;
							b.dot(t * dx, y + 1.2, 3.3, 3.3, 'rgba(24,78,99,.48)');
							b.dot(t * dx, y, 2.86, 2.86, '#fffde6');
						}
					});
				sprite(arc, arcs[key]);
				// Bring each landing rock in with the arc that points to
				// it. The first takeoff rock is bare and home is the final perch.
				/** @param {number} x */
				function perch(x) {
					var island = group(layer, x, 410, 'islet');
					island.scale.set(width / 150);
					sprite(island, rock);
					if (x > 0) sprite(island, grass);
				}
				if (index === 0) perch(0);
				if (!last) perch(dx);
				return arc;
			}
		};
	};
})(window);
