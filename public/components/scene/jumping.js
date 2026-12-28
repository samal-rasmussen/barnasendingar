// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('jumping.html');

	/** @type {SceneMotion} */
	var motion = BS.scene.motion;
	var pulse = motion.pulse;
	var part = motion.part;
	var ease = motion.ease;
	var between = motion.between;
	var standAt = motion.standAt;
	var setOpacity = motion.setOpacity;

	var stageWidth = BS.scene.width;
	var maxSteps = BS.scene.maxSteps;
	var margin = BS.scene.margin;

	/** @type {LayOutWay} */
	var layOutWay = BS.scene.journey;
	/** @type {(shown: number) => number} */
	var sizeFor = BS.scene.sizeFor;

	var leap = {
		crouch: 950,
		launch: 1254,
		apex: 1862,
		touchdown: 2470,
		recover: 2812,
		finish: 3800
	};

	/**
	 * A lamb jumps over stone walls to the house with the turf roof.
	 * @param {number} total
	 * @returns {SceneStory}
	 */
	function drawLamb(total) {
		var world = BS.templates.clone('scene-lamb-world');

		var yard = BS.templates.clone('scene-yard');
		var size = sizeFor(Math.min(total, maxSteps));
		var lambScale = 0.58 + 0.46 * size;
		var wallScale = 0.5 + 0.65 * size;
		var baseY = 450;
		// The cottage sits uphill. The lamb stops in the foreground at its
		// left edge, clear of the door even when it curls up.
		var cottageY = baseY - 42 * lambScale;
		var way = layOutWay(total, {
			steps: world.refs.steps,
			home: world.refs.home,
			firstX: margin + 75 * lambScale,
			landing: 0,
			stepWidth: 44 * wallScale,
			stepOffset: 0.5,
			baseY: cottageY,
			drawStep: function (index, done) {
				var wall = BS.templates.clone('scene-wall').element;
				wall.classList.toggle('scene-wall-done', index < done);
				standAt(wall, wallX(index), baseY, wallScale);
				world.refs.steps.appendChild(wall);
			}
		});
		// Keep the right edge fixed and the cottage the same width at
		// bedtime, however many walls there were.
		var zoom = 420 / way.homeWidth;
		// Leave room for the stones and the hooves on both sides, even
		// with twelve walls. Spread out again during the leap.
		var stance = Math.min(35, (way.gap / 2 - 24 * wallScale - 2) / lambScale - 11);

		/** @type {Lamb} */
		var lamb = BS.scene.lamb(lambScale, baseY, stance);
		BS.dom.replace(yard.refs.lamb, lamb.element);
		standAt(
			yard.refs.lights,
			stageWidth - margin - way.homeWidth / 2,
			cottageY,
			way.homeWidth / 240
		);

		/** @param {number} index */
		function wallX(index) {
			return way.spotX(index) + way.gap / 2;
		}

		/**
		 * Small bounds have a brief contact and a longer time in the air.
		 * @param {number} x
		 * @param {number} hops number of strides including the current fraction
		 * @param {number} strength
		 */
		function trot(x, hops, strength) {
			var cycle = hops % 1;
			var air = part(cycle, 0.12, 0.73);
			var up = 4 * air * (1 - air) * strength;
			lamb.pose({
				x: x,
				height: 25 * lambScale * up,
				reach: 0.63 * up,
				kick: 0.46 * up,
				pitch: -5 * up * Math.cos(Math.PI * air),
				crouch: 0.29 * strength * (pulse(cycle, 0, 0.07, 0.15) + pulse(cycle, 0.82, 0.9, 1)),
				ears: strength * 18 * Math.sin(2 * Math.PI * cycle),
				nod: 4 * up
			});
		}

		return {
			world: world.element,
			animal: yard.element,
			ground: function () {
				return baseY;
			},
			anchors: lamb.anchors,
			timing: { hold: 900, step: leap.finish, rest: 3000, home: 1000 },

			cues: {
				arrive: function (add, duration) {
					// Match the five slowing bounds in trot, including the one offstage.
					for (var i = 1; i <= 5; i += 1) {
						var foot = duration * (1 - Math.pow(1 - (i - 0.13) / 5, 1 / 1.42));
						add(foot, 'hoof', 0.34 + i * 0.1, 1.15 - i * 0.04);
						add(foot + 86, 'hoof', 0.43, 1.16);
					}
					add(duration + 440, 'baa', 0.83, 1.04);
				},
				step: function (add, done) {
					var room = way.gap / 2 - Math.min(way.gap / 2, 132 * lambScale) > 26;
					var pitch = 1 + ((done % 3) - 1) * 0.055;
					if (room) {
						add(0.44 * leap.crouch, 'hoof', 0.76, pitch);
						add(0.93 * leap.crouch, 'hoof', 0.67, 1.14 * pitch);
					} else add(0.48 * leap.crouch, 'wool', 0.49, 1.27);
					add(leap.crouch, 'wool', 0.83, 0.86);
					add(leap.launch, 'spring', 1, pitch);
					add(leap.touchdown, 'hoof', 1.06, pitch);
					add(leap.touchdown + 92, 'land', 0.86, 0.96 * pitch);
					if (room) {
						add(leap.recover + 431, 'hoof', 0.74, 1.08);
						add(leap.finish - 74, 'hoof', 0.66, 0.96);
					} else add(leap.recover + 184, 'wool', 0.54, 1.38);
					if (done + 1 === total) add(leap.finish + 180, 'sigh', 0.88, 0.94);
					else if (done % 3 === 1) add(leap.finish + 424, 'baa', 0.79, pitch);
					else add(leap.finish + 1030, 'wool', 0.49, 1.5);
				},
				settle: function (add, duration) {
					add(duration * 0.15, 'wool', 0.46, 0.82);
					add(duration * 0.58, 'tuck', 1, 0.93);
					add(duration * 0.73, 'sigh', 0.71, 0.81);
				}
			},
			beats: [
				{ label: 'Setur av', time: leap.launch },
				{ label: 'Yvir garðinum', time: leap.apex },
				{ label: 'Lendir', time: leap.touchdown }
			],
			bed: { anchorX: stageWidth - margin, ground: baseY, screenY: 453, scale: zoom },
			field: BS.scene.meadow('scene-lamb-field'),
			asleepText: 'Lambið er komið heim og svevur.',
			night: 'wind',

			place: function (done) {
				way.place(done);

				setOpacity(world.refs.steps, 1);
				setOpacity(yard.refs.lights, 0);
				lamb.pose({ x: way.toStage(way.spotX(done), done) });
			},

			arrive: function (done, progress) {
				var to = way.toStage(way.spotX(done), done);
				var t = 1 - Math.pow(1 - progress, 1.42);
				trot(-125 + (to + 125) * t, 5 * t, 1);
			},

			step: function (done, time) {
				var from = way.spotX(done);
				var to = way.spotX(done + 1);
				var wall = wallX(done);
				var reach = Math.min(way.gap / 2, 132 * lambScale);
				var takeOff = wall - reach;
				var landing = Math.min(wall + reach, to);

				var before = between(time, 0, leap.crouch);
				var jump = between(time, leap.launch, leap.touchdown);
				var after = between(time, leap.recover, leap.finish);
				var x =
					from + (takeOff - from) * before + (landing - takeOff) * jump + (to - landing) * after;
				var moved = done + (x - from) / (to - from);
				way.scroll(moved);
				x = way.toStage(x, moved);
				if (time < leap.crouch) {
					if (takeOff - from > 26) {
						trot(x, before * 2, Math.min(1, (takeOff - from) / 75));
					} else {
						// On closely spaced walls there is no run-up. Size up the jump.
						var look = pulse(before, 0, 0.56, 1);
						lamb.pose({
							x: x,
							nod: 13 * look,
							ears: 27 * look,
							wag: 20 * look * Math.sin(4 * Math.PI * before)
						});
					}
				} else if (time > leap.recover) {
					if (to - landing > 26) {
						trot(x, after * 2, Math.min(1, (to - landing) / 75));
					} else {
						var shake = pulse(after, 0, 0.27, 0.89);
						lamb.pose({
							x: x,
							nod: -7 * shake,
							ears: shake * 27 * Math.sin(3 * Math.PI * after),
							wag: 20 * shake
						});
					}
				} else {
					var lift = 4 * jump * (1 - jump);

					var push = pulse(time, leap.crouch, 1178, 1330);
					var land = pulse(time, 2432, 2565, leap.recover);
					lamb.pose({
						x: x,
						expression: jump > 0.24 && jump < 0.68 ? 'happy' : 'open',
						height: lift * (65 * wallScale + 78 * lambScale),
						pitch: -18 * Math.sin(2 * Math.PI * jump),
						reach: pulse(jump, 0, 0.35, 0.94),
						kick: pulse(jump, 0.07, 0.62, 1),
						crouch: push + 0.92 * land,
						ears: -23 * push + 31 * lift - 38 * land,
						nod: 11 * push - 10 * lift + 12 * land
					});
				}
			},

			rest: function (done, progress) {
				var pride = pulse(progress, 0.02, 0.34, 0.8);
				var twitch = pulse(progress, 0.31, 0.39, 0.48);
				// A second ear flick follows the nod once the hooves are planted.
				var listen = done < total && done % 2 === 1 ? pulse(progress, 0.46, 0.58, 0.81) : 0;

				lamb.pose({
					x: way.toStage(way.spotX(done), done),
					expression: pride > 0.81 ? 'happy' : 'open',
					nod: -10 * pride + 9 * listen,
					ears: 16 * pride - 39 * twitch + 29 * listen,
					wag: 28 * pride * Math.sin(8 * Math.PI * progress) - 13 * listen
				});
			},

			settle: function (progress) {
				var nod = pulse(progress, 0.02, 0.31, 0.48);
				var tuck = ease(part(progress, 0.51, 0.35));
				setOpacity(yard.refs.lights, ease(part(progress, 0.04, 0.29)));
				setOpacity(world.refs.steps, 1 - ease(part(progress, 0, 0.45)));

				lamb.pose({
					x: way.toStage(way.spotX(total), total),
					nod: 16 * nod - 8 * pulse(progress, 0.32, 0.48, 0.63),
					ears:
						-18 * nod +
						28 * pulse(progress, 0.34, 0.43, 0.55) -
						12 * pulse(progress, 0.69, 0.84, 0.95),
					crouch: 0.26 * nod,
					tuck: tuck
				});
			}
		};
	}

	BS.scene.jumping = drawLamb;
})(window);
