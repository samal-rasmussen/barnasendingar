// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('eating.html');

	/** @type {SceneMotion} */
	var motion = BS.scene.motion;
	var pulse = motion.pulse;
	var part = motion.part;
	var ease = motion.ease;
	var standAt = motion.standAt;
	var moveTo = motion.moveTo;
	var setOpacity = motion.setOpacity;
	var curvePoint = motion.curvePoint;

	var stageWidth = BS.scene.width;
	var maxSteps = BS.scene.maxSteps;
	var margin = BS.scene.margin;

	// Hold the fish in the open bill for an instant before swallowing.
	var meal = { toss: 500, catchFish: 1820, bite: 1980, swallow: 2380, gulp: 2530, finish: 3550 };

	/**
	 * A puffin eats a row of fish, one per step, and its belly grows. With
	 * more than twelve, the front row moves up and one more slides in.
	 *
	 * @param {number} total
	 * @returns {SceneStory}
	 */
	function drawFish(total) {
		var world = BS.templates.clone('scene-fish-world');
		var front = BS.templates.clone('scene-eater');
		var shown = Math.min(total, maxSteps);
		var perRow = 6;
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

		/** @type {Puffin} */
		var puffin = BS.scene.puffin(puffinScale);
		var placed = -1;
		// The fish still to be eaten that show, the next one first.
		/** @type {HTMLElement[]} */
		var fishes = [];
		var slot;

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

		/**
		 * @param {Element} layer
		 * @param {string} template
		 * @param {ScenePoint} at
		 * @returns {HTMLElement}
		 */
		function drawAt(layer, template, at) {
			var drawn = BS.templates.clone(template).element;
			standAt(drawn, at.x, at.y, fishScale);
			layer.appendChild(drawn);
			return drawn;
		}

		BS.dom.replace(front.refs.puffin, puffin.element);
		puffin.element.classList.add('scene-eater');
		// The prints that the fish leave in the grass lie under them from the
		// start.
		for (slot = 0; slot < shown; slot += 1) {
			drawAt(world.refs.prints, 'scene-fish-print', spot(slot));
		}

		return {
			world: world.element,
			animal: front.element,
			field: BS.scene.meadow('scene-fish-field'),
			asleepText: 'Lundin er mettur og svevur.',
			night: 'ripples',

			ground: function () {
				return puffinY;
			},
			anchors: puffin.anchors,
			timing: { hold: 700, step: meal.finish, rest: 3450, home: 1450 },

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
				},
				step: function (add, done) {
					var pitch = 1 + ((done % 4) - 1.5) * 0.039;
					add(meal.toss, 'toss', 1, pitch);
					add(meal.catchFish, 'catch', 0.94, 1.1 * pitch);
					add(meal.gulp - 57, 'gulp', 1, 1.08 - (0.22 * done) / total);
					if (done + 1 === total) add(meal.finish + 243, 'sigh', 0.83, 1.13 * pitch);
					else if (done % 2 === 0) add(meal.finish + 407, 'hum', 0.76, pitch);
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
			beats: [
				{ label: 'Fiskurin fer upp', time: meal.toss },
				{ label: 'Í nevið', time: meal.catchFish },
				{ label: 'Svølgir', time: meal.gulp }
			],
			bed: { anchorX: 0, ground: puffinY, screenY: 462, scale: 1.55 },

			place: function (done) {
				var slot = nextSlot(done);
				var i;

				if (placed !== done) {
					placed = done;
					fishes = [];
					BS.dom.clear(front.refs.back);
					BS.dom.clear(front.refs.row);
					BS.dom.clear(front.refs.next);
					for (i = slot; i < shown; i += 1) {
						fishes.push(
							drawAt(
								i === slot ? front.refs.next : i < perRow ? front.refs.row : front.refs.back,
								'scene-fish',
								spot(i)
							)
						);
					}
					if (waiting(done)) {
						// Beyond the edge, ready to slide in.
						drawAt(front.refs.row, 'scene-fish', {
							x: spot(perRow - 1).x + cell,
							y: spot(0).y
						});
					}
				} else {
					fishes.forEach(function (fish, index) {
						var at = spot(slot + index);
						standAt(fish, at.x, at.y, fishScale);
					});
				}
				moveTo(front.refs.row, 0, 0);
				setOpacity(world.refs.prints, 1);

				puffin.pose({ x: puffinX, y: puffinY, full: done / total });
			},

			arrive: function (done, progress) {
				var walked = 1 - Math.pow(1 - part(progress, 0, 0.52), 1.6);
				var stride = Math.sin(walked * 7 * Math.PI);

				setOpacity(world.refs.prints, 0);

				puffin.pose({
					x: -148 + (puffinX + 148) * walked,
					y: puffinY - 8 * Math.abs(stride),
					pitch: 5 * stride,
					full: done / total,
					stride: stride,
					wing: 12 * Math.abs(stride),
					nod: -20 * pulse(progress, 0.32, 0.53, 0.69) + 12 * pulse(progress, 0.59, 0.77, 0.97)
				});
				fishes.forEach(function (fish, index) {
					var to = spot(nextSlot(done) + index);
					var t = part(progress, 0.22 + index * dropSpacing, fall);
					var drop = part(t, 0, 0.66);
					var bounce = part(t, 0.66, 0.34);
					var height = (1 - drop * drop) * (to.y + 54) + 116 * bounce * (1 - bounce);
					if (t > 0 && t < 1) {
						moveTo(fish, to.x, to.y - height, fishScale, 22 * Math.sin(t * Math.PI * 2) * (1 - t));
					} else {
						standAt(fish, to.x, to.y - height, fishScale);
					}
				});
			},

			step: function (done, time) {
				var progress = time / meal.finish;
				var from = spot(nextSlot(done));
				var lean = pulse(progress, 0, 0.16, 0.34);
				var open = ease(part(progress, 0.22, 0.19)) * (1 - ease(part(progress, 0.59, 0.1)));
				var tip = pulse(progress, 0.27, 0.57, 0.77);
				var gulp = pulse(time, 2220, meal.gulp, 2850);
				var nod = 14 * lean - 34 * tip + 11 * gulp;
				var eaten = ease(motion.between(time, meal.swallow, 3010));

				puffin.pose({
					x: puffinX,
					y: puffinY,
					expression: progress > 0.57 && progress < 0.81 ? 'happy' : 'open',
					full: (done + eaten) / total,
					nod: nod,
					gape: open,
					squash:
						0.09 * lean - 0.08 * tip + 0.14 * gulp - 0.045 * pulse(progress, 0.74, 0.83, 0.94),
					wing: 9 * lean + 44 * tip - 6 * gulp
				});

				var bill = puffin.bill();
				// The fish springs up tail first, tumbles over, then follows the
				// moving bill all the way into the mouth. Rotate about its nose.
				var t = motion.between(time, meal.toss, meal.catchFish);
				var swallow = ease(motion.between(time, meal.bite, meal.swallow));
				var flick = pulse(progress, 0.01, 0.14, 0.21);
				var scale = (fishScale + (0.77 - fishScale) * ease(t)) * (1 - swallow);
				var turn = nod * ease(t) - 22 * flick + 52 * Math.sin(2 * Math.PI * t);
				var angle = (turn * Math.PI) / 180;
				var nose = curvePoint(
					{ x: from.x - 45 * fishScale, y: from.y - 21 * fishScale },
					{ x: from.x - 52, y: 42 },
					{
						x: bill.x - puffinScale * 22 * swallow,
						y: bill.y + puffinScale * 7 * swallow
					},
					1 - (1 - t) * (1 - t)
				);
				moveTo(
					fishes[0],
					nose.x + scale * (45 * Math.cos(angle) - 21 * Math.sin(angle)),
					nose.y + scale * (45 * Math.sin(angle) + 21 * Math.cos(angle)),
					scale,
					turn
				);
				if (waiting(done)) {
					moveTo(front.refs.row, -cell * ease(part(progress, 0.36, 0.48)), 0);
				}
			},

			rest: function (done, progress) {
				var content = pulse(progress, 0.03, 0.32, 0.72);
				// Pull the wing in for a little pat as the belly fills.
				var pat =
					done > 0 && done % 2 === 0 && done < total ? pulse(progress, 0.42, 0.56, 0.72) : 0;

				puffin.pose({
					x: puffinX,
					y: puffinY,
					expression: done > 0 && content > 0.56 ? 'happy' : 'open',
					full: done / total,
					nod: (done ? -11 : 14) * content,
					wing: -19 * content - 18 * pat,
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
				setOpacity(world.refs.prints, 1 - ease(part(progress, 0, 0.45)));
			}
		};
	}

	BS.scene.eating = drawFish;
})(window);
