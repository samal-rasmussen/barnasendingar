// @ts-check
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	BS.load('flying.html');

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

	var layOutWay = BS.scene.journey;
	/** @type {(shown: number) => number} */
	var sizeFor = BS.scene.sizeFor;

	// All times in a step are milliseconds from the start of the movement.
	var flight = { launch: 560, glide: 1900, touchdown: 3280, finish: 4050 };

	/**
	 * A puffin flies home to its chick, from islet to islet.
	 *
	 * @param {number} total
	 * @param {ScenePicture=} picture
	 * @returns {SceneStory}
	 */
	function drawPuffin(total, picture) {
		var view = picture
			? { refs: BS.scene.roost(picture, flight.touchdown), element: undefined }
			: BS.templates.clone('scene-puffin-world');
		var world = view.refs;
		var shown = Math.min(total, maxSteps);
		// Everything shrinks as the islets do.
		var isletWidth = Math.min(150, 560 / shown);
		var animalScale = 0.55 + 0.45 * sizeFor(shown);
		// Where the islets and home stand in the water.
		var baseY = 410;
		/** @type {SceneLayer | undefined} */
		var lastArc;

		var puffin = picture ? BS.scene.bird(picture, animalScale, true) : BS.scene.puffin(animalScale);
		var zoom = 1.72 / animalScale;
		var way = layOutWay(total, {
			steps: world.steps,
			home: world.home,
			// Keep the outer feathers on screen through the first downstroke.
			firstX: 150 * animalScale,
			// To the left of the burrow.
			landing: 0.29,
			stepWidth: isletWidth,
			stepOffset: 0,
			baseY: baseY,
			pastOpacity: 0.23,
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
				y: Math.min(from.y, to.y) - Math.min(225, 95 + 0.56 * (to.x - from.x))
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
			var from = spot(index),
				to = spot(index + 1);
			/** @type {SceneLayer} */
			var arc;
			if (!view.element) {
				arc = view.refs.islet(index, from, peak(from, to), to, isletWidth);
			} else {
				var path = drawArc(from, to);
				path.classList.toggle('scene-arc-done', index < done);
				var islet = BS.templates.clone('scene-islet').element;
				islet.classList.toggle('scene-islet-first', index === 0);
				standAt(islet, from.x, baseY, isletWidth / 150);
				view.refs.steps.appendChild(path);
				view.refs.steps.appendChild(islet);
				arc = path;
			}
			if (index === done) lastArc = undefined;
			if (index === total - 1 && !way.homeShows(done)) lastArc = arc;
			return arc;
		}

		// Upstrokes are slower than the push down. Hold the wings out
		// between the two launch strokes and the closer pair on approach.
		/** @param {number} t @param {boolean} arriving */
		function stroke(t, arriving) {
			var launch = arriving
				? pulse(t, -0.13, 0.03, 0.12) + pulse(t, 0.12, 0.185, 0.26)
				: pulse(t, 0, 0.105, 0.17) + pulse(t, 0.17, 0.237, 0.31);
			var glide = arriving ? 0.26 : 0.31;
			return (
				launch +
				0.6 * ease(part(t, glide, 0.09)) * (1 - ease(part(t, 0.605, 0.06))) +
				0.4 * pulse(t, 0.51, 0.605, 0.665) +
				pulse(t, 0.665, 0.723, 0.778) +
				0.76 * pulse(t, 0.778, 0.835, 0.965)
			);
		}

		/** @param {ScenePoint} at @param {number} contact */
		function shadow(at, contact) {
			moveTo(world.shadow, at.x, at.y + 2, animalScale * (0.55 + 0.45 * contact));
			setOpacity(world.shadow, contact);
		}

		/** @param {ScenePoint} at @param {number} t @param {boolean} arriving @param {number} glance */
		function fly(at, t, arriving, glance) {
			var windUp = arriving ? 0 : pulse(t, 0, 0.095, 0.147);
			var air = arriving ? 1 : ease(part(t, 0.14, 0.105));
			var level = air * (1 - ease(part(t, 0.59, 0.16)));
			var brake = pulse(t, 0.6, 0.746, 0.81);
			var bounce = pulse(t, 0.81, 0.844, 0.905) - 0.25 * pulse(t, 0.905, 0.94, 1);
			var spread = (arriving ? 1 : ease(part(t, 0.06, 0.09))) * (1 - ease(part(t, 0.81, 0.145)));
			var flap = stroke(t, arriving);
			var lag = stroke(t - 0.023, arriving) - flap;
			var dip = 10 * lag * level + 5 * pulse(t, 0.34, 0.47, 0.59);
			var soar = arriving ? 0 : pulse(t, 0.14, 0.24, 0.47);
			puffin.pose({
				x: at.x,
				y: at.y - dip * animalScale,
				flight: level,
				spread: spread,
				reach: brake,
				squash: 0.26 * windUp + 0.28 * bounce - 0.09 * soar,
				wing: spread * (8 + 114 * flap + 20 * brake * (1 - flap)),
				wrist: 53 * lag - 13 * soar + 9 * brake,
				gaze: glance + 0.8 * pulse(t, 0.53, 0.66, 0.78),
				nod: -15 * soar + 16 * glance + 13 * windUp + 9 * level - 19 * brake + 17 * bounce,
				swing: 48 * level + 28 * lag - 27 * brake + 25 * pulse(t, 0.84, 0.89, 0.96)
			});
		}

		/** @param {number} hop @param {number} peep @param {number} offer @param {number} tuck */
		function chick(hop, peep, offer, tuck) {
			moveTo(
				world.chick,
				58 - 10 * hop - 18 * offer - 13 * tuck,
				-104 - 25 * hop,
				1 + 0.06 * peep,
				-10 * hop - 7 * offer - 12 * tuck,
				1 - 0.12 * tuck
			);
			moveTo(world.flippers, 0, -27, 0.48 + 0.52 * hop, 0, 0.58 + 0.42 * peep);
			moveTo(world.peep, -5, -23, peep);
		}

		/** @param {number} done */
		function perch(done) {
			var at = spot(done);
			return { x: way.toStage(at.x, done), y: at.y };
		}

		return {
			world: view.element,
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
				if (lastArc) setOpacity(lastArc, 0);

				puffin.pose(perch(done));
				setOpacity(world.steps, 1);
				moveTo(world.heart, 0, 0);
				setOpacity(world.heart, 0);
				chick(0, 0, 0, 0);
				shadow(perch(done), 1);
			},

			arrive: function (done, progress) {
				var to = perch(done);
				var t = part(progress, 0, 0.81);
				var at = curvePoint({ x: -154, y: 182 }, { x: to.x - 16, y: 145 }, to, t);
				shadow(to, ease(part(progress, 0.74, 0.07)));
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
				// Let the bird get ahead of the pan on long journeys.
				var pan = done + ease(between(time, flight.launch + 760, flight.touchdown + 300));
				way.scroll(pan, ease(part(time, flight.touchdown, 540)));
				at.x = way.toStage(at.x, pan);
				// The shadow belongs to the rock, even while the camera pans.
				var rock = t < 0.5 ? from : to;
				shadow(
					{ x: way.toStage(rock.x, pan), y: rock.y },
					1 - ease(part(t, 0, 0.09)) + ease(part(t, 0.91, 0.09))
				);
				if (lastArc && way.homeShows(done + 1)) {
					setOpacity(lastArc, ease(part(time, flight.touchdown + 300, 440)));
				}
				// On the last glide the parent looks down. The chick pops up to answer.
				var home = done === total - 1;
				fly(at, progress, false, home ? pulse(time, 1350, flight.glide, 2470) : 0);
				if (home) {
					var hop = pulse(time, 1530, 1880, 2180) + 0.76 * pulse(time, 2220, 2540, 2850);
					var peep = pulse(time, 1700, 1850, 2040) + pulse(time, 2380, 2520, 2700);
					chick(hop, peep, 0, 0);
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
				var offer = ease(part(progress, 0.01, 0.22)) * (1 - ease(part(progress, 0.34, 0.17)));
				var tuck = ease(part(progress, 0.48, 0.38));
				var eaten = ease(part(progress, 0.245, 0.09));
				var heart = part(progress, 0.27, 0.37);

				var at = perch(total);
				puffin.pose({
					x: at.x,
					y: at.y,
					catchLeft: 1 - eaten,
					squash: 0.12 * offer + 0.2 * tuck,
					nod: 37 * offer + 25 * tuck,
					gape: offer * 0.38,
					swing: -88 * offer,
					tuck: tuck
				});
				chick(0, pulse(progress, 0.13, 0.25, 0.36), offer, tuck);
				setOpacity(world.steps, 1 - ease(part(progress, 0, 0.45)));
				moveTo(
					world.heart,
					60 + 9 * Math.sin(Math.PI * heart),
					-186 - 46 * heart,
					0.5 + 0.65 * ease(part(heart, 0, 0.37)),
					-13 + 22 * heart
				);
				setOpacity(world.heart, pulse(heart, 0, 0.35, 1));
			}
		};
	}

	BS.scene.flying = drawPuffin;
})(window);
