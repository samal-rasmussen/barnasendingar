// @ts-check
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	BS.load('jumping.html');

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

	var layOutWay = BS.scene.journey;
	/** @type {(shown: number) => number} */
	var sizeFor = BS.scene.sizeFor;

	var leap = {
		crouch: 950,
		launch: 1254,
		apex: 1862,
		touchdown: 2470,
		hind: 2562,
		recover: 2812,
		finish: 3800
	};

	/**
	 * A lamb jumps over stone walls to the house with the turf roof.
	 * @param {number} total
	 * @param {ScenePicture=} picture
	 * @returns {SceneStory}
	 */
	function drawLamb(total, picture) {
		var size = sizeFor(Math.min(total, maxSteps));
		var lambScale = 0.58 + 0.46 * size;
		var wallScale = 0.5 + 0.65 * size;
		var baseY = 450;
		// The cottage sits uphill. The lamb stops in the foreground at its
		// left edge, clear of the door even when it curls up.
		var cottageY = baseY - 42 * lambScale;
		var painted = picture ? BS.scene.yard(picture, lambScale, baseY) : null;
		var back = painted
			? { refs: painted, element: undefined }
			: BS.templates.clone('scene-lamb-world');
		var front = painted ? { refs: painted, element: undefined } : BS.templates.clone('scene-yard');
		var world = back.refs;
		var yard = front.refs;
		var way = layOutWay(total, {
			steps: world.steps,
			home: world.home,
			firstX: margin + 75 * lambScale,
			landing: 0,
			stepWidth: 44 * wallScale,
			stepOffset: 0.5,
			baseY: cottageY,
			pastOpacity: 0.43,
			drawStep: function (index, done) {
				if (!back.element) return back.refs.wall(wallX(index), wallScale);
				var wall = BS.templates.clone('scene-wall').element;
				wall.classList.toggle('scene-wall-done', index < done);
				standAt(wall, wallX(index), baseY, wallScale);
				back.refs.steps.appendChild(wall);
				return wall;
			}
		});
		// Keep the right edge fixed and the cottage the same width at
		// bedtime, however many walls there were.
		var zoom = 420 / way.homeWidth;
		// Leave room for the stones and the hooves on both sides, even
		// with twelve walls. Spread out again during the leap.
		var stance = Math.min(35, (way.gap / 2 - 24 * wallScale - 2) / lambScale - 11);

		var lamb = painted ? painted.lamb(stance - 3) : BS.scene.lamb(lambScale, baseY, stance);
		if (front.element && lamb.element) BS.dom.replace(front.refs.lamb, lamb.element);
		standAt(yard.lights, stageWidth - margin - way.homeWidth / 2, cottageY, way.homeWidth / 240);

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
				phase: (cycle - 0.12) / 0.73,
				strength: 0.49 * strength,
				reach: 0.5 * up,
				kick: 0.45 * up,
				gather: 0.44 * strength * pulse(cycle, 0.04, 0.24, 0.56),
				trail: 0.47 * strength * pulse(cycle, 0.48, 0.8, 0.98),
				pitch: -5 * up * Math.cos(Math.PI * air),
				crouch: 0.29 * strength * (pulse(cycle, 0, 0.07, 0.15) + pulse(cycle, 0.82, 0.9, 1)),
				ears: strength * 18 * Math.sin(2 * Math.PI * cycle),
				scarf: 22 * strength * Math.sin(2 * Math.PI * cycle),
				nod: 4 * up
			});
		}

		// Put the travel into the airborne part of each bound, leaving the
		// ground still under the feet on either side of it.
		/** @param {number} hops */
		function distance(hops) {
			return Math.floor(hops) + part(hops % 1, 0.12, 0.73);
		}

		return {
			world: back.element,
			animal: front.element,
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
					add(leap.hind, 'land', 0.86, 0.96 * pitch);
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
			field: picture ? undefined : BS.scene.meadow('scene-lamb-field'),
			asleepText: 'Lambið er komið heim og svevur.',
			night: 'wind',

			place: function (done) {
				way.place(done);

				setOpacity(world.steps, 1);
				setOpacity(yard.lights, 0);
				setOpacity(yard.grass, 0);
				motion.moveTo(yard.grass, 0, 0);
				lamb.pose({ x: way.toStage(way.spotX(done), done) });
			},

			arrive: function (done, progress) {
				var to = way.toStage(way.spotX(done), done);
				var t = 1 - Math.pow(1 - progress, 1.42);
				trot(-125 + ((to + 125) * distance(5 * t)) / 5, 5 * t, 1);
			},

			step: function (done, time) {
				var from = way.spotX(done);
				var to = way.spotX(done + 1);
				var wall = wallX(done);
				var halfLeap = Math.min(way.gap / 2, 132 * lambScale);
				var takeOff = wall - halfLeap;
				var landing = Math.min(wall + halfLeap, to);

				var before = between(time, 0, leap.crouch);
				var jump = between(time, leap.launch, leap.touchdown);
				var after = between(time, leap.recover, leap.finish);
				// Rise clear of the stones before stretching out, and cross
				// the far edge before the hind hooves drop.
				var across = 0.35 * jump + 0.65 * ease(jump);
				var x =
					from +
					((takeOff - from) * distance(2 * before)) / 2 +
					(landing - takeOff) * across +
					((to - landing) * distance(2 * after)) / 2;
				var moved = done + ease(between(time, leap.launch + 285, leap.hind + 150));
				way.scroll(moved, ease(part(time, leap.touchdown, 450)));
				x = way.toStage(x, moved);
				// Grass kicked loose by the two impacts falls back at the
				// landing spot, even if the lamb has already bounded on.
				var scatter = part(time, leap.touchdown, 520);
				motion.moveTo(
					yard.grass,
					way.toStage(landing, moved),
					baseY - 84 * lambScale * scatter * (1 - scatter),
					lambScale * (0.58 + 0.68 * scatter)
				);
				setOpacity(yard.grass, pulse(scatter, 0, 0.24, 1));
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
					var push = pulse(time, leap.crouch, 1150, 1290);
					var land = pulse(time, leap.touchdown, leap.hind + 32, leap.recover);
					var spring = pulse(time, 1150, 1380, leap.apex);
					var dive = pulse(time, leap.apex, 2360, 2680);
					var reach = pulse(time, 1420, 1760, 2420);
					var trail = pulse(time, 2010, 2390, leap.hind);
					lamb.pose({
						x: x,
						expression: jump > 0.22 && jump < 0.61 ? 'happy' : 'open',
						height: lift * (67 * wallScale + 84 * lambScale),
						phase: (time - leap.launch) / (leap.touchdown - leap.launch),
						pitch: 6 * push - 23 * spring + 16 * dive,
						gather: pulse(time, 1150, 1350, 1640),
						reach: reach,
						kick: pulse(time, 1360, 1940, 2380),
						trail: trail,
						crouch: push + land,
						ears: 22 * push - 33 * spring + 38 * dive - 41 * land,
						scarf: -21 * spring + 42 * pulse(time, 1470, 2170, 2580) - 23 * land,
						wag: 26 * lift - 19 * land,
						nod: 16 * push - 13 * spring + 7 * dive + 18 * pulse(time, 2510, 2630, leap.recover)
					});
				}
			},

			rest: function (done, progress) {
				var pride = pulse(progress, 0.02, 0.34, 0.8);
				var twitch = pulse(progress, 0.31, 0.39, 0.48);
				// A second ear flick follows the nod once the hooves are planted.
				var listen = done < total && done % 2 === 1 ? pulse(progress, 0.46, 0.58, 0.81) : 0;
				var call =
					done < total && (done === 0 || done % 3 === 2) ? pulse(progress, 0.13, 0.22, 0.43) : 0;

				lamb.pose({
					x: way.toStage(way.spotX(done), done),
					expression: pride > 0.81 ? 'happy' : 'open',
					call: call,
					nod: -13 * pride + 12 * listen - 7 * call,
					ears: 16 * pride - 39 * twitch + 29 * listen,
					wag: 28 * pride * Math.sin(8 * Math.PI * progress) - 13 * listen
				});
			},

			settle: function (progress) {
				var nod = pulse(progress, 0.02, 0.31, 0.48);
				var tuck = ease(part(progress, 0.51, 0.35));
				setOpacity(yard.lights, ease(part(progress, 0.04, 0.29)));
				setOpacity(world.steps, 1 - ease(part(progress, 0, 0.45)));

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
