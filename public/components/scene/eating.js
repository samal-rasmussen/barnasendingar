// @ts-check
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	var motion = BS.scene.motion;
	var pulse = motion.pulse;
	var part = motion.part;
	var ease = motion.ease;
	var moveTo = motion.moveTo;
	var curvePoint = motion.curvePoint;

	var stageWidth = BS.scene.width;
	var maxSteps = BS.scene.maxSteps;
	var margin = BS.scene.margin;

	// Hold the fish in the open bill for an instant before swallowing.
	var meal = { toss: 500, catchFish: 1820, bite: 1980, swallow: 2380, gulp: 2530, finish: 3550 };
	var restMs = 3450;
	var callAt = 405;

	/**
	 * A puffin eats a row of fish, one per step, and its belly grows. With
	 * more than twelve, the front row moves up and one more slides in.
	 *
	 * @param {number} total
	 * @param {PixiStage} stage
	 * @param {Scenery} scenery
	 * @returns {SceneStory}
	 */
	function drawFish(total, stage, scenery) {
		var perRow = 6;
		// Leave the lower row of fish clear of the tallest blades, even in a gust.
		BS.scene.coast(stage, scenery, {
			water: false,
			moonX: 679,
			cliffX: -29,
			bankScale: total > perRow ? 0.47 : 0.62
		});
		var front = BS.scene.supper(stage);
		var prints = front.prints;
		var shown = Math.min(total, maxSteps);
		var fall = 0.235;
		var dropSpacing = Math.min((1 - 0.22 - fall) / Math.max(shown - 1, 1), 0.21);
		var columns = Math.min(shown, perRow);
		// The grass to the right of the puffin, where the fish lie.
		var grassLeft = 332;
		var grassWidth = stageWidth - margin - grassLeft;
		var cell = Math.min(grassWidth / columns, 240);
		var firstX = grassLeft + (grassWidth - columns * cell) / 2 + cell / 2;
		var fishScale = (0.92 * cell) / 100;
		var puffinX = 171;
		var puffinY = 465;
		var puffinScale = 1.42;

		// The fish slips behind both halves of the bill as it closes. Paint
		// the puffin last so even the final sliver of tail passes inside.
		var puffin = BS.scene.puffin(stage, puffinScale, false);
		// Keep a permanent set of places on the grass. Only the fish being
		// tossed needs to move out of its row, behind the bill.
		/** @type {Fish[]} */
		var fishes = [];
		for (var i = 0; i < shown; i++) {
			front.print(spot(i), fishScale);
			fishes.push(front.fish(i < perRow ? front.row : front.back));
		}
		var spare = total > shown ? front.fish(front.row).root : null;

		/**
		 * @param {number} done
		 * @returns {number} how many fish still wait beyond the edge
		 */
		function waiting(done) {
			return Math.max(total - shown - done, 0);
		}

		/**
		 * @param {number} done
		 * @returns {number} the place of the next fish. The first one is
		 *   filled again as long as there are fish waiting.
		 */
		function nextSlot(done) {
			return Math.max(done - (total - shown), 0);
		}

		/**
		 * Where a fish lies: the front row first, from the puffin and out.
		 *
		 * @param {number} slot
		 * @returns {ScenePoint}
		 */
		function spot(slot) {
			var inFront = slot < perRow;
			return {
				x: firstX + (inFront ? slot : slot - perRow) * cell,
				y: shown <= perRow ? 469 : inFront ? 491 : 424
			};
		}

		return {
			ground: function () {
				return puffinY;
			},
			anchors: puffin.anchors,

			cues: {
				arrive: function (add, duration) {
					for (var i = 1; i <= 7; i += 1) {
						var foot = duration * 0.52 * (1 - Math.pow(1 - i / 7, 1 / 1.6));
						add(foot, 'foot', 0.35 + i * 0.052, i % 2 ? 1.08 : 0.91);
					}
					for (var j = 0; j < shown; j += 1) {
						add(
							duration * (0.22 + j * dropSpacing + fall * 0.66),
							'drop',
							shown > 6 ? 0.61 : 0.89,
							0.89 + 0.061 * (j % 5)
						);
					}
					add(duration + callAt, 'purr', 0.85, 1.06);
				},
				step: function (add, done) {
					var pitch = 1 + ((done % 4) - 1.5) * 0.039;
					add(meal.toss, 'toss', 1, pitch);
					add(meal.catchFish, 'catch', 0.94, 1.1 * pitch);
					add(meal.gulp - 57, 'gulp', 1, 1.08 - (0.22 * done) / total);
					if (done + 1 === total) add(meal.finish + 243, 'sigh', 0.83, 1.13 * pitch);
					else if (done % 2 === 0) add(meal.finish + callAt, 'purr', 0.76, pitch);
					else {
						add(meal.finish + 1630, 'pat', 0.7, 1.09);
						add(meal.finish + 1932, 'pat', 0.88, 0.92);
					}
				},
				settle: function (add, duration) {
					add(duration * 0.074, 'yawn', 1, 0.94);
					add(duration * 0.629, 'tuck', 1, 0.82);
				}
			},
			bed: { letters: { x: 508, y: 305 }, anchorX: 0, ground: puffinY, screenY: 462, scale: 1.55 },

			place: function (done) {
				var slot = nextSlot(done);
				for (var i = 0; i < shown; i++) {
					var fish = fishes[i];
					var parent = i === slot ? front.next : i < perRow ? front.row : front.back;
					if (fish.root.parent !== parent) parent.addChild(fish.root);
					fish.root.visible = i >= slot;
					fish.root.pivot.set(0, 0);
					fish.tail.rotation = 0;
					var at = spot(i);
					moveTo(fish.root, at.x, at.y, fishScale);
				}
				if (spare) spare.visible = false;
				front.row.x = 0;
				moveTo(front.shadow, puffinX, puffinY + 2, 0.81 + (0.19 * done) / total);
				front.splash(0, 0, 0);
				prints.alpha = 1;

				puffin.pose({ x: puffinX, y: puffinY, full: done / total });
			},

			arrive: function (done, progress) {
				var walked = 1 - Math.pow(1 - part(progress, 0, 0.52), 1.6);
				var stepsLeft = 7 * (1 - walked);
				var stride = Math.sin(stepsLeft * Math.PI);
				var x = puffinX - puffin.stride * stepsLeft;

				prints.alpha = 0;
				moveTo(
					front.shadow,
					x,
					puffinY + 2,
					0.81 + (0.19 * done) / total - 0.07 * Math.abs(stride)
				);

				puffin.pose({
					x: x,
					y: puffinY,
					stepsLeft: stepsLeft,
					lean: 0.46 * stride,
					squash: -0.04 * Math.abs(stride),
					full: done / total,
					wing: 12 * Math.abs(stride),
					nod: -20 * pulse(progress, 0.32, 0.53, 0.69) + 12 * pulse(progress, 0.59, 0.77, 0.97)
				});
				fishes.forEach(function (item, slot) {
					var fish = item.root;
					if (!fish.visible) return;
					var index = slot - nextSlot(done);
					var to = spot(slot);
					var t = part(progress, 0.22 + index * dropSpacing, fall);
					var drop = part(t, 0, 0.66);
					var bounce = part(t, 0.66, 0.34);
					var height = (1 - drop * drop) * (to.y + 54) + 143 * bounce * (1 - bounce);
					if (t > 0 && t < 1) {
						var squash = 0.25 * pulse(t, 0.62, 0.676, 0.8);
						var roll = (index % 2 ? -1 : 1) * 29 * Math.sin(drop * Math.PI) * (1 - drop);
						moveTo(
							fish,
							to.x,
							to.y - height,
							fishScale * (1 + 0.13 * squash),
							roll,
							fishScale * (1 - squash)
						);
					} else {
						moveTo(fish, to.x, to.y - height, fishScale);
					}
				});
			},

			step: function (done, time) {
				var progress = time / meal.finish;
				var from = spot(nextSlot(done));
				var t = motion.between(time, meal.toss, meal.catchFish);
				var lean = pulse(time, 0, meal.toss, 960);
				var open = ease(part(time, 810, 530)) * (1 - ease(part(time, meal.bite, 380)));
				var tip = pulse(time, 790, 1640, 2440);
				var snap = pulse(time, meal.catchFish, 1940, 2150);
				var gulp = pulse(time, 2300, meal.gulp, 2810);
				var bounce = pulse(time, 2620, 2930, 3370);
				var nod =
					21 * lean -
					39 * tip +
					10 * snap -
					19 * pulse(time, 1990, 2210, 2430) +
					16 * gulp -
					8 * bounce;
				var eaten = ease(motion.between(time, meal.swallow, 2920));
				moveTo(front.shadow, puffinX, puffinY + 2, 0.81 + (0.19 * (done + eaten)) / total);

				puffin.pose({
					x: puffinX,
					y: puffinY,
					expression: time > meal.bite && time < 3030 ? 'happy' : 'open',
					full: (done + eaten) / total,
					lean: lean + 0.64 * snap - 0.42 * tip,
					gaze: 1.3 * lean - 1.25 * pulse(time, 700, 1290, meal.catchFish) + 0.55 * snap,
					nod: nod,
					gape: open,
					gulp: pulse(time, meal.gulp, 2730, 3120),
					squash: 0.16 * lean - 0.09 * tip + 0.1 * snap + 0.18 * gulp - 0.066 * bounce,
					wing: 18 * lean + 66 * tip - 22 * gulp + 18 * bounce
				});

				// The tail kicks against the grass. Let the nose trace one arc
				// into the mouth, then ride the bill through the little recoil.
				var fish = fishes[nextSlot(done)];
				var swallow = ease(motion.between(time, meal.bite, meal.swallow));
				var flick = pulse(time, 130, 410, 690);
				var scale = (fishScale + (0.98 - fishScale) * ease(t)) * (1 - swallow);
				var turn =
					-19 * flick +
					55 * pulse(t, 0, 0.28, 0.56) -
					54 * pulse(t, 0.46, 0.72, 1) +
					nod * ease(part(t, 0.72, 0.28));
				var nose = curvePoint(
					{ x: from.x - 45 * fishScale, y: from.y - 21 * fishScale },
					{ x: Math.min(from.x + 45, 831), y: -42 - 38 * (done % 2) },
					puffin.bill((30 * swallow) / puffinScale),
					t
				);
				fish.root.pivot.set(-45, -21);
				moveTo(fish.root, nose.x, nose.y, scale, turn);
				var swish = -24 * flick + 28 * Math.sin(t * Math.PI * 4) + 25 * snap;
				fish.tail.rotation = swish * window.PIXI.DEG_TO_RAD;
				front.splash(from.x, from.y, part(time, meal.toss, 510));
				stage.focus(480, 330, 1 + 0.045 * pulse(progress, 0, 0.52, 1));
				if (spare && waiting(done)) {
					var slide = ease(part(progress, 0.36, 0.48));
					moveTo(front.row, -cell * slide, 0);
					// Start with even the tip of the spare fish's nose offscreen.
					spare.visible = slide > 0;
					moveTo(spare, spot(perRow - 1).x + cell + margin * (1 - slide), spot(0).y, fishScale);
				}
			},

			rest: function (done, progress) {
				var content = pulse(progress, 0.03, 0.32, 0.72);
				var calling = done < total && (done === 0 || done % 2 === 1);
				var trill = calling ? pulse(progress * restMs - callAt, -65, 190, 565) : 0;
				// Pull the wing in for a little pat as the belly fills.
				var pat =
					done > 0 && done % 2 === 0 && done < total
						? pulse(progress, 0.407, 0.473, 0.517) + pulse(progress, 0.517, 0.56, 0.676)
						: 0;

				puffin.pose({
					x: puffinX,
					y: puffinY,
					expression: done > 0 && content > 0.56 ? 'happy' : 'open',
					full: done / total,
					gape: 0.29 * trill,
					nod: (done ? -14 : 17) * content + 9 * pat - 7 * trill,
					wing: -27 * content - 55 * pat,
					squash: 0.045 * content + 0.055 * pat
				});
			},

			settle: function (progress) {
				var yawn = pulse(progress, 0.04, 0.27, 0.49);
				var tuck = ease(part(progress, 0.48, 0.39));

				puffin.pose({
					x: puffinX,
					y: puffinY,
					full: 1,
					gape: 0.93 * yawn,
					nod: -21 * yawn + 29 * tuck,
					wing: 36 * yawn,
					squash: 0.22 * tuck - 0.04 * yawn,
					tuck: tuck
				});
				prints.alpha = 1 - ease(part(progress, 0, 0.45));
			}
		};
	}

	BS.scene.register('fish', {
		title: 'Fiskarnir',
		asleepText: 'Lundin er mettur og svevur.',
		night: 'ripples',
		timing: { hold: 700, step: meal.finish, rest: restMs, home: 1450 },
		beats: [
			{ label: 'Fiskurin fer upp', time: meal.toss },
			{ label: 'Í nevið', time: meal.catchFish },
			{ label: 'Svølgir', time: meal.gulp }
		],
		build: drawFish
	});
})(window);
