// @ts-check
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	var motion = BS.scene.motion;
	var pulse = motion.pulse;
	var part = motion.part;
	var ease = motion.ease;
	var between = motion.between;
	var moveTo = motion.moveTo;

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
	var restMs = 3000;
	var bleatAt = 440;

	/** @param {number} done */
	function bleatPitch(done) {
		return done === 0 ? 1.04 : 1;
	}

	/**
	 * A lamb jumps over stone walls to the house with the turf roof.
	 * @param {number} total
	 * @param {PixiStage} stage
	 * @param {Scenery} scenery
	 * @returns {SceneStory}
	 */
	function drawLamb(total, stage, scenery) {
		var shown = Math.min(total, maxSteps);
		var size = sizeFor(shown);
		// On crowded trips, scale the lamb and stones together so the feet
		// still fit between walls without bunching up under the belly.
		var spacingScale = 1 - 0.038 * Math.max(0, shown - 6);
		var lambScale = (0.58 + 0.46 * size) * spacingScale;
		var wallScale = (0.5 + 0.65 * size) * (0.6 + 0.4 * spacingScale);
		var baseY = 450;
		// The cottage sits uphill. The lamb stops in the foreground at its
		// left edge, clear of the door even when it curls up.
		var cottageY = baseY - 42 * lambScale;
		var meadow = BS.scene.coast(stage, scenery, {
			water: false,
			cliffX: -53,
			moonX: 393,
			village: false
		});
		if (!meadow) throw new Error('Missing meadow');
		var yard = BS.scene.yard(stage, meadow.wall, baseY);
		var way = layOutWay(total, {
			steps: yard.steps,
			home: yard.home,
			firstX: margin + 75 * lambScale,
			landing: 0,
			stepWidth: 44 * wallScale,
			stepOffset: 0.5,
			baseY: cottageY,
			pastOpacity: 0.43,
			drawStep: function (layer) {
				return yard.wall(layer, wallScale);
			}
		});
		// Keep the right edge fixed and the cottage the same width at
		// bedtime, however many walls there were.
		var zoom = 420 / way.homeWidth;
		// Leave room for the stones and the hooves on both sides, even
		// with twelve walls. Spread out again during the leap.
		var stance = Math.min(42, (way.gap / 2 - 22 * wallScale - 2) / lambScale - 16);

		var lamb = BS.scene.lamb(stage, lambScale, baseY, stance);
		var butterfly = BS.scene.butterfly(stage);
		var insect = butterfly.node;
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			var f = a.frame;
			// The red admiral flies by day. Leave the next landing for the bleat.
			var visit = f.action === 'rest' && f.done % 3 === 1 && a.night === 0;
			var t = f.time / 1000;
			var tickle = visit ? motion.pulse(t, 1.12, 1.44, 1.88) : 0;
			lamb.idle(a, tickle);
			insect.visible = visit && t > 0 && t < 2.94;
			if (!insect.visible) return;
			var nose = lamb.nose();
			var perch =
				motion.ease(motion.part(t, 0.42, 0.72)) * (1 - motion.ease(motion.part(t, 1.7, 0.61)));
			var flight = 1 - perch;
			insect.position.set(
				nose.x + lambScale * flight * (98 + 39 * Math.cos(t * 4)),
				nose.y - lambScale * flight * (58 + 28 * Math.sin(t * 5) + 27 * t)
			);
			insect.rotation = 0.53 * perch - 0.32 * flight;
			insect.alpha =
				motion.ease(motion.part(t, 0, 0.4)) * (1 - motion.ease(motion.part(t, 2.26, 0.65)));
			insect.scale.set(lambScale * (0.74 + 0.16 * perch));
			butterfly.beat(t, perch);
			if (insect.alpha > 0) lamb.watch(insect.position);
		});

		// Leave space above the leap, then come closer for the reaction.
		var arcScale = 0.13 + 0.41 * (1 - size);
		var close = 0.36 + 0.35 * (1 - size);
		/** @param {number} amount */
		function follow(amount) {
			var x = Math.max(0, Math.min(stageWidth, 2 * lamb.root.x - stageWidth / 2));
			stage.focus(x, 395, 1 + amount);
		}

		moveTo(yard.lights, stageWidth - margin - way.homeWidth / 2, cottageY, way.homeWidth / 240);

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
			ground: function () {
				return baseY;
			},
			anchors: lamb.anchors,

			cues: {
				arrive: function (add, duration) {
					// Match the five slowing bounds in trot, including the one offstage.
					for (var i = 1; i <= 5; i += 1) {
						var foot = duration * (1 - Math.pow(1 - (i - 0.13) / 5, 1 / 1.42));
						add(foot, 'hoof', 0.34 + i * 0.1, 1.15 - i * 0.04);
						add(foot + 86, 'hoof', 0.43, 1.16);
					}
					add(duration * 0.7, 'bell', 0.58, 1.09);
					add(duration + bleatAt, 'baa', 0.83, bleatPitch(0));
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
					add(leap.hind + 62, 'bell', 0.83, pitch);
					if (room) {
						add(leap.recover + 431, 'hoof', 0.74, 1.08);
						add(leap.finish - 74, 'hoof', 0.66, 0.96);
					} else add(leap.recover + 184, 'wool', 0.54, 1.38);
					if (done + 1 === total) add(leap.finish + 180, 'sigh', 0.88, 0.94);
					else if (done % 3 === 1) add(leap.finish + bleatAt, 'baa', 0.79, bleatPitch(done + 1));
					else add(leap.finish + 1030, 'wool', 0.49, 1.5);
				},
				settle: function (add, duration) {
					add(duration * 0.15, 'wool', 0.46, 0.82);
					add(duration * 0.58, 'tuck', 1, 0.93);
					add(duration * 0.73, 'sigh', 0.71, 0.81);
				}
			},
			bed: {
				// The lamb is smaller on a long trip. Keep the letters over its back,
				// clear of the lit cottage.
				letters: { x: 516 - 118 * lambScale * zoom, y: 453 - 90 * lambScale * zoom },
				anchorX: stageWidth - margin,
				ground: baseY,
				screenY: 453,
				scale: zoom
			},

			place: function (done) {
				way.place(done);

				yard.steps.alpha = 1;
				yard.lights.alpha = 0;
				yard.scatter(0, 0, 1, 0);
				lamb.pose({ x: way.toStage(way.spotX(done)) });
			},

			arrive: function (done, progress) {
				var to = way.toStage(way.spotX(done));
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
				x = way.toStage(x);
				// Grass kicked loose by the two impacts falls back at the
				// landing spot, even if the lamb has already bounded on.
				yard.scatter(way.toStage(landing), baseY, lambScale, part(time, leap.touchdown, 520));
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

					lamb.pose({
						x: x,
						expression: jump > 0.22 && jump < 0.61 ? 'happy' : 'open',
						height: lift * (67 * wallScale + 84 * lambScale),
						phase: (time - leap.launch) / (leap.touchdown - leap.launch),
						pitch: 6 * push - 23 * spring + 16 * dive,
						reach: reach,
						crouch: push + land,
						ears: 22 * push - 33 * spring + 38 * dive - 41 * land,
						scarf: -21 * spring + 42 * pulse(time, 1470, 2170, 2580) - 23 * land,
						wag: 26 * lift - 19 * land,
						nod: 16 * push - 13 * spring + 7 * dive + 18 * pulse(time, 2510, 2630, leap.recover)
					});
				}
				var t = time / leap.finish;
				var approach = ease(part(t, 0, 0.49));
				var settle = ease(part(t, 0.58, 0.42));
				follow(arcScale * approach * (1 - settle) + (done + 1 < total ? close * settle : 0));
			},

			rest: function (done, progress) {
				var pride = pulse(progress, 0.02, 0.34, 0.8);
				var twitch = pulse(progress, 0.31, 0.39, 0.48);
				// A second ear flick follows the nod once the hooves are planted.
				var listen = done < total && done % 2 === 1 ? pulse(progress, 0.46, 0.58, 0.81) : 0;
				var call =
					done < total && (done === 0 || done % 3 === 2)
						? BS.scene.bleat(progress * restMs - bleatAt, bleatPitch(done))
						: 0;

				lamb.pose({
					x: way.toStage(way.spotX(done)),
					expression: pride > 0.81 ? 'happy' : 'open',
					call: call,
					nod: -13 * pride + 12 * listen - 7 * call,
					ears: 16 * pride - 39 * twitch + 29 * listen,
					wag: 28 * pride * Math.sin(8 * Math.PI * progress) - 13 * listen
				});
				// Pull back in time to read the whole row before the next episode.
				if (done > 0 && done < total)
					follow(close * (1 - ease(part(progress, 0.24, 0.43 + 0.33 * size))));
			},

			settle: function (progress) {
				var nod = pulse(progress, 0.02, 0.31, 0.48);
				var tuck = ease(part(progress, 0.51, 0.35));
				yard.lights.alpha = ease(part(progress, 0.04, 0.29));
				yard.steps.alpha = 1 - ease(part(progress, 0, 0.45));

				lamb.pose({
					x: way.toStage(way.spotX(total)),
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

	BS.scene.register('lamb', {
		title: 'Lambið',
		asleepText: 'Lambið er komið heim og svevur.',
		night: 'wind',
		timing: { hold: 900, step: leap.finish, rest: restMs, home: 1000 },
		beats: [
			{ label: 'Setur av', time: leap.launch },
			{ label: 'Yvir garðinum', time: leap.apex },
			{ label: 'Lendir', time: leap.touchdown }
		],
		build: drawLamb
	});
})(window);
