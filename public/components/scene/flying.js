// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('flying.html');

	/** @type {SceneMotion} */
	var motion = BS.scene.motion;
	var pulse = motion.pulse;
	var part = motion.part;
	var ease = motion.ease;
	var between = motion.between;
	var standAt = motion.standAt;
	var moveTo = motion.moveTo;
	var setOpacity = motion.setOpacity;
	var curvePoint = motion.curvePoint;

	var stageWidth = BS.scene.width;
	var maxSteps = BS.scene.maxSteps;
	var margin = BS.scene.margin;

	/** @type {LayOutWay} */
	var layOutWay = BS.scene.journey;
	/** @type {(shown: number) => number} */
	var sizeFor = BS.scene.sizeFor;

	// All times in a step are milliseconds from the start of the movement.
	var flight = { launch: 560, glide: 1900, touchdown: 3280, finish: 4050 };

	/**
	 * A puffin flies home to its chick, from islet to islet.
	 *
	 * @param {number} total
	 * @returns {SceneStory}
	 */
	function drawPuffin(total) {
		var world = BS.templates.clone('scene-puffin-world');
		var shown = Math.min(total, maxSteps);
		// Everything shrinks as the islets do.
		var isletWidth = Math.min(150, 560 / shown);
		var animalScale = 0.55 + 0.45 * sizeFor(shown);
		// Where the islets and home stand in the water.
		var baseY = 410;

		/** @type {Puffin} */
		var puffin = BS.scene.puffin(animalScale);
		var zoom = 1.72 / animalScale;
		var way = layOutWay(total, {
			steps: world.refs.steps,
			home: world.refs.home,
			firstX: margin + isletWidth / 2,
			// To the left of the burrow.
			landing: 0.29,
			stepWidth: isletWidth,
			stepOffset: 0,
			baseY: baseY,
			drawStep: drawIslet
		});

		/**
		 * Where the puffin stands after the given number of steps, before
		 * scrolling.
		 *
		 * @param {number} done
		 * @returns {ScenePoint}
		 */
		function spot(done) {
			return {
				x: way.spotX(done),
				y: baseY - (done < total ? (60 * isletWidth) / 150 : (104 * way.homeWidth) / 240)
			};
		}

		/**
		 * The highest point between two spots, as the control point of a curve.
		 *
		 * @param {ScenePoint} from
		 * @param {ScenePoint} to
		 */
		function peak(from, to) {
			return {
				x: (from.x + to.x) / 2,
				y: Math.min(from.y, to.y) - Math.min(278, 95 + 0.56 * (to.x - from.x))
			};
		}

		/**
		 * Draws the way between two spots, the same curve that step() follows.
		 *
		 * @param {ScenePoint} from
		 * @param {ScenePoint} to
		 * @returns {HTMLElement}
		 */
		function drawArc(from, to) {
			var arc = BS.templates.clone('scene-arc');
			var svg = arc.refs.svg;
			var control = peak(from, to);
			// Room for the line's own width.
			var left = from.x - 5;
			var top = control.y - 5;
			var width = to.x - from.x + 10;
			var height = Math.max(from.y, to.y) - control.y + 10;
			svg.setAttribute('viewBox', [left, top, width, height].join(' '));
			svg.setAttribute('width', String(width));
			svg.setAttribute('height', String(height));
			svg.style.left = left + 'px';
			svg.style.top = top + 'px';
			arc.refs.path.setAttribute(
				'd',
				['M', from.x, from.y, 'Q', control.x, control.y, to.x, to.y].join(' ')
			);
			return arc.element;
		}

		/**
		 * Draws an islet and the way to the next one.
		 *
		 * @param {number} index
		 * @param {number} done
		 */
		function drawIslet(index, done) {
			var arc = drawArc(spot(index), spot(index + 1));
			var islet = BS.templates.clone('scene-islet').element;
			arc.classList.toggle('scene-arc-done', index < done);
			// The flight home from beyond the edge can't be drawn yet: home
			// scrolls into view faster than the islets.
			if (index < total - 1 || way.homeShows(done)) {
				world.refs.steps.appendChild(arc);
			}
			islet.classList.toggle('scene-islet-first', index === 0);
			standAt(islet, spot(index).x, baseY, isletWidth / 150);
			world.refs.steps.appendChild(islet);
		}

		/**
		 * Fold the wings and reach for the rock before touching down. A short
		 * flutter, a glide, then a quicker pair of braking strokes.
		 *
		 * @param {ScenePoint} at
		 * @param {number} time from launch to the end of the landing bounce
		 * @param {boolean} arriving
		 * @param {number} glance
		 */
		function fly(at, time, arriving, glance) {
			var air = arriving ? 1 : ease(part(time, 0.1, 0.18));
			var level = air * (1 - ease(part(time, 0.62, 0.22)));
			var windUp = arriving ? 0 : pulse(time, 0, 0.12, 0.21);
			var bounce = pulse(time, 0.8, 0.85, 0.94) - 0.27 * pulse(time, 0.88, 0.94, 1);
			var brake = pulse(time, 0.56, 0.74, 0.85);
			var glide = pulse(time, 0.27, 0.47, 0.64);
			var beat = Math.PI * 2 * (6 * time + 0.65 * ease(part(time, 0.6, 0.21)));
			var flap = 0.5 + 0.5 * (1 - glide) * Math.cos(beat);
			var spread =
				(arriving ? 1 : ease(part(time, 0.04, 0.11))) * (1 - ease(part(time, 0.78, 0.18)));
			var tilt = arriving ? 6 : -14 * Math.cos(Math.PI * part(time, 0.14, 0.67));
			var dip = 5 * (1 - glide) * level * Math.sin(beat - 0.9);

			puffin.pose({
				x: at.x,
				y: at.y + dip * animalScale,
				flight: level,
				squash: 0.2 * windUp + 0.21 * bounce - 0.07 * pulse(time, 0.13, 0.2, 0.27),
				wing: spread * (10 + 110 * flap + 18 * brake),
				nod: level * tilt + 11 * glance + 8 * windUp - 18 * brake + 13 * bounce,
				swing: spread * (12 * (1 - glide) * Math.sin(beat - 1.2) + 32 * level) - 18 * brake,
				stride: brake
			});
		}

		/** @param {number} excitement @param {number} tuck */
		function chick(excitement, tuck) {
			moveTo(
				world.refs.chick,
				58 - 17 * excitement - 7 * tuck,
				-104 - 13 * excitement,
				1 - 0.07 * tuck,
				-11 * excitement - 8 * tuck
			);
		}

		/** @param {number} done */
		function perch(done) {
			var at = spot(done);
			return { x: way.toStage(at.x, done), y: at.y };
		}

		return {
			world: world.element,
			animal: puffin.element,
			asleepText: 'Lundin svevur. Sov væl!',
			night: 'waves',

			ground: function (done) {
				return spot(done).y;
			},
			anchors: puffin.anchors,
			timing: { hold: 750, step: flight.finish, rest: 2900, home: 900 },

			cues: {
				arrive: function (add, duration) {
					add(190, 'flap', 0.47, 1.12);
					add(667, 'flap', 0.75, 1.02);
					add(duration * 0.615, 'flap', 0.77, 1.08);
					add(duration * 0.74, 'flap', 0.97, 1.2);
					add(duration * 0.81, 'foot');
					add(duration * 0.81 + 91, 'skid', 0.85);
					add(duration + 343, 'wool', 0.58, 1.3);
				},
				step: function (add, done) {
					var pitch = 1 + 0.046 * ((done % 3) - 1);
					add(211, 'wool', 0.6);
					add(flight.launch - 77, 'flap', 1.17, pitch);
					add(flight.launch + 556, 'flap', 0.88, pitch * 1.08);
					// Leave the glide open so the chick can answer the parent's glance.
					if (done + 1 === total) {
						add(flight.glide - 102, 'peep');
						add(flight.glide + 574, 'peep', 0.85, 1.16);
					}
					add(flight.touchdown - 663, 'flap', 0.79, 1.18 * pitch);
					add(flight.touchdown - 245, 'flap', 0.98, 1.1 * pitch);
					add(flight.touchdown, 'foot', 1.14, pitch);
					add(flight.touchdown + 76, 'skid', 0.93);
					add(flight.finish - 441, 'wool', 0.83, 0.96);
					if (done + 1 < total && done % 2 === 0) add(flight.finish + 1590, 'wool', 0.69, 1.35);
				},
				settle: function (add, duration) {
					add(duration * 0.26, 'peep', 0.57, 0.83);
					add(duration * 0.405, 'heart');
					add(duration * 0.593, 'tuck', 1, 1.04);
					add(duration * 0.731, 'sigh', 0.57, 1.12);
				}
			},
			beats: [
				{ label: 'Á flog', time: flight.launch },
				{ label: 'Á flogi', time: flight.glide },
				{ label: 'Lendir', time: flight.touchdown }
			],
			bed: { anchorX: stageWidth, ground: spot(total).y, screenY: 380, scale: zoom },

			place: function (done) {
				way.place(done);

				puffin.pose(perch(done));
				setOpacity(world.refs.steps, 1);
				world.refs.heart.style.transform = '';
				setOpacity(world.refs.heart, 0);
				chick(0, 0);
			},

			arrive: function (done, progress) {
				var to = perch(done);
				var t = part(progress, 0, 0.81);
				var at = curvePoint({ x: -154, y: 182 }, { x: to.x + 62, y: 165 }, to, t);
				fly(at, progress, true, 0);
			},

			step: function (done, time) {
				var progress = time / flight.finish;
				var from = spot(done);
				var to = spot(done + 1);
				var t = between(time, flight.launch, flight.touchdown);
				// A short run-up to cruising speed, then brake just before landing.
				t = 0.62 * t + 0.38 * ease(t);
				var at = curvePoint(from, peak(from, to), to, t);
				way.scroll(done + t);
				at.x = way.toStage(at.x, done + t);
				// On the last glide the parent looks down. The chick pops up to answer.
				var home = done === total - 1;
				fly(at, progress, false, home ? pulse(time, 1350, flight.glide, 2470) : 0);
				if (home) {
					chick(pulse(progress, 0.35, 0.48, 0.57) + pulse(progress, 0.58, 0.68, 0.79), 0);
				}
			},

			rest: function (done, progress) {
				var look = pulse(progress, 0, 0.31, 0.82);
				// A small wing shake to settle the feathers every other landing.
				var shake = done < total && done % 2 === 1 ? pulse(progress, 0.51, 0.63, 0.83) : 0;

				var at = perch(done);
				puffin.pose({
					x: at.x,
					y: at.y,
					expression: look > 0.7 && done < total ? 'happy' : 'open',
					nod: done === total ? 14 * look : -12 * look,
					wing:
						done === total ? 0 : 33 * look + 16 * pulse(progress, 0.41, 0.51, 0.64) + 13 * shake,
					swing: -9 * look + 10 * shake
				});
			},

			settle: function (progress) {
				// Offer the catch, then lift the head once before tucking in.
				var offer = pulse(progress, 0.02, 0.28, 0.48);
				var tuck = ease(part(progress, 0.48, 0.38));
				var eaten = ease(part(progress, 0.22, 0.11));
				var heart = part(progress, 0.27, 0.37);

				var at = perch(total);
				puffin.pose({
					x: at.x,
					y: at.y,
					catchLeft: 1 - eaten,
					squash: 0.12 * offer + 0.2 * tuck,
					nod: 37 * offer + 25 * tuck,
					gape: offer * 0.38,
					swing: -85 * offer,
					tuck: tuck
				});
				chick(offer, tuck);
				setOpacity(world.refs.steps, 1 - ease(part(progress, 0, 0.45)));
				moveTo(
					world.refs.heart,
					44 + 9 * Math.sin(Math.PI * heart),
					-179 - 46 * heart,
					0.5 + 0.65 * ease(part(heart, 0, 0.37)),
					-13 + 22 * heart
				);
				setOpacity(world.refs.heart, pulse(heart, 0, 0.35, 1));
			}
		};
	}

	BS.scene.flying = drawPuffin;
})(window);
