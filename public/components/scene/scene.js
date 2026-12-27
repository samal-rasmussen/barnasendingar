// @ts-check
(function (window, document) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('scene.html');

	// The picture is drawn in a box of this size.
	var stageWidth = 960;
	var stageHeight = 540;
	// How many steps show at once. With more, the picture scrolls.
	var maxSteps = 12;
	// Room between the drawings and the sides of the picture.
	var margin = 24;

	// Before a step, the animal stands still for a moment, and after it lands
	// it rests before the callback. A step is about 8 seconds in all.
	var beforeStepMs = 900;
	var stepMs = 3800;
	var arriveMs = 3200;
	var restMs = 3000;
	// The rest is short when the animal goes on to fall asleep.
	var homeRestMs = 1000;
	var fallAsleepMs = 4000;
	var stirMs = 1500;
	// How long the picture takes to darken and the sound to fade.
	var dimMs = 20000;

	/** @typedef {{x: number, y: number}} Point */

	/**
	 * One of the three scenes: what is drawn into the stage, and where things
	 * are along the way. The rest of the component is the same for all.
	 *
	 * @typedef {{
	 *   world: Element,
	 *   field?: Element,
	 *   animal: HTMLElement,
	 *   bed: { x: number, y: number, scale: number },
	 *   rest: (done: number, progress: number) => void,
	 *   settle: (progress: number) => void,
	 *   asleepText: string,
	 *   night: string,
	 *   place: (done: number) => void,
	 *   arrive: (done: number, progress: number) => void,
	 *   step: (done: number, progress: number) => void
	 * }} Drawing
	 *   place() draws everything with the animal at rest after `done` steps.
	 *   arrive() and step() move the animal, with progress from 0 to 1 at an
	 *   even speed: arrive() into the picture, and step() from `done` to the
	 *   next step. rest() is the reaction after landing. settle() acts out
	 *   bedtime as we move in towards bed. The field behind the animal stays
	 *   still. night is the sound under its breathing (see BS.sleepSound).
	 *
	 * @type {Object<string, (total: number) => Drawing>}
	 */
	var drawings = { puffin: drawPuffin, fish: drawFish, lamb: drawLamb };

	/**
	 * The picture of an animal on its way home, one step per episode (see
	 * docs/tv-time-limit-plan.md). With every step done, the animal is asleep
	 * at home from the start. It breathes audibly at first, and after
	 * BS.components.scene.dimAfterMs asleep the sound fades and the picture
	 * darkens, for good.
	 *
	 * @param {{ scene: string, total: number, done: number, asleepMs?: number }} options
	 *   scene is the name of the scene, the puffin's for an unknown one, total
	 *   the steps of the whole trip and done those already taken. asleepMs is
	 *   how long the animal has slept already, with every step done.
	 * @returns {{
	 *   element: HTMLElement,
	 *   arrive: (callback?: () => void) => void,
	 *   step: (callback?: () => void) => void,
	 *   fallAsleep: (callback?: () => void) => void,
	 *   stir: () => void,
	 *   destroy: () => void
	 * }}
	 *   arrive, step and fallAsleep are called one at a time, each once the one
	 *   before has called back. They need the element to be in the page.
	 */
	BS.components.scene = function (options) {
		var view = BS.templates.clone('scene');
		var element = /** @type {HTMLElement} */ (view.element);
		var caption = /** @type {HTMLElement} */ (view.refs.caption);
		var total = Math.max(options.total, 1);
		var done = Math.min(Math.max(options.done, 0), total);
		var drawing = (
			Object.prototype.hasOwnProperty.call(drawings, options.scene)
				? drawings[options.scene]
				: drawings.puffin
		)(total);
		// What runs now: a movement or a pause. Only one at a time.
		/** @type {number|undefined} */
		var timer;
		/** @type {number|undefined} */
		var frameRequest;
		/** @type {number|undefined} */
		var stirTimer;
		/** @type {number|undefined} */
		var dimTimer;
		// Null until the animal falls asleep, and when it had already slept for
		// long. A scene that is awake must have nothing to do with sound (see
		// BS.sleepSound).
		/** @type {?{breathe: () => void, unlock: () => void, fadeOut: (seconds: number) => void, stop: () => void}} */
		var sound = null;

		/**
		 * Scales the stage to the element, centred. Does nothing until the
		 * element is in the page.
		 */
		function fit() {
			var width = element.clientWidth;
			var height = element.clientHeight;
			var scale = Math.min(width / stageWidth, height / stageHeight);
			if (scale > 0) {
				view.refs.stage.style.transform =
					'translate(' +
					(width - stageWidth * scale) / 2 +
					'px, ' +
					(height - stageHeight * scale) / 2 +
					'px) scale(' +
					scale +
					')';
			}
		}

		/**
		 * Runs something for a while, with its progress from 0 to 1. A timer
		 * ends it, not the frames, so that it ends on time on a slow TV and in
		 * a hidden tab.
		 *
		 * @param {number} ms
		 * @param {?((progress: number) => void)} onProgress null for a pause
		 * @param {(() => void)=} callback
		 */
		function run(ms, onProgress, callback) {
			var startedAt = window.performance.now();
			var duration = ms / BS.components.scene.speed;

			function onFrame() {
				var progress = Math.min((window.performance.now() - startedAt) / duration, 1);
				if (onProgress) {
					onProgress(progress);
					frameRequest = window.requestAnimationFrame(onFrame);
				}
			}

			stop();
			fit();
			onFrame();
			timer = window.setTimeout(function () {
				stop();
				if (onProgress) {
					onProgress(1);
				}
				if (callback) {
					callback();
				}
			}, duration);
		}

		function stop() {
			window.clearTimeout(timer);
			if (frameRequest !== undefined) {
				window.cancelAnimationFrame(frameRequest);
				frameRequest = undefined;
			}
		}

		/**
		 * Moves the day on: the sun sets while dusk and then night fade in.
		 *
		 * @param {number} steps how many are done, with part of one while moving
		 */
		function setSky(steps) {
			var day = steps / total;
			var night = ease(part(day, 0.58, 0.42));
			setOpacity(view.refs.dusk, ease(part(day, 0, 0.68)));
			setOpacity(view.refs.night, night);
			setOpacity(view.refs.shade, night);
			setOpacity(view.refs.stars, ease(part(day, 0.72, 0.26)));
			// Facing south, the sun moves right as it sets between the headlands.
			moveTo(view.refs.sun, 292 + 188 * day, 85 + 250 * ease(part(day, 0, 0.84)));
		}

		/**
		 * @param {string} text hides the caption when empty
		 */
		function setCaption(text) {
			caption.textContent = text;
			caption.hidden = !text;
		}

		/**
		 * Shows the animal falling asleep: it sinks a little, its eyes fall
		 * shut, open once more and then stay shut.
		 *
		 * @param {number} progress from 0 to 1, when it is asleep
		 */
		function doze(progress) {
			var bed = drawing.bed;
			var t = ease(part(progress, 0, 0.88));
			// Move the animal and home together on either side of the dusk tint.
			// The distant hills stay still, even on the closest view (12 steps).
			moveTo(view.refs.camera, t * bed.x, t * bed.y, 1 + t * (bed.scale - 1));
			view.refs.scenery.style.transform = view.refs.camera.style.transform;
			drawing.settle(progress);
			element.classList.toggle(
				'scene-eyes-shut',
				(progress > 0.26 && progress < 0.41) || progress > 0.63
			);
			if (progress === 1) {
				element.classList.add('scene-asleep');
				setCaption(drawing.asleepText);
			}
		}

		/**
		 * The animal is now asleep, or has been for a while already.
		 *
		 * @param {number} asleepMs
		 */
		function sleep(asleepMs) {
			var dimAfterMs = BS.components.scene.dimAfterMs;
			if (asleepMs >= dimAfterMs) {
				// Dark from the start: without a style to change from, the layer
				// doesn't fade.
				element.classList.add('scene-dimmed');
				return;
			}
			sound = sound || BS.sleepSound.start(drawing.night);
			dimTimer = window.setTimeout(dim, dimAfterMs - asleepMs);
		}

		function dim() {
			var seconds = dimMs / BS.components.scene.speed / 1000;
			view.refs.dark.style.transitionDuration = seconds + 's';
			element.classList.add('scene-dimmed');
			if (sound) {
				// Breathes on while it fades, and then stops by itself.
				sound.fadeOut(seconds);
			}
		}

		/**
		 * Each breath sounds when it shows, so the two can't drift apart.
		 *
		 * @param {Event} event
		 */
		function onBreath(event) {
			if (sound && /** @type {AnimationEvent} */ (event).animationName === 'scene-breathe') {
				sound.breathe();
			}
		}

		/**
		 * The animal has come to rest after a movement.
		 *
		 * @param {(() => void)=} callback
		 */
		function land(callback) {
			drawing.place(done);
			setCaption(total - done === 1 ? 'Seinasti parturin' : '');
			run(
				done === total ? homeRestMs : restMs,
				function (progress) {
					drawing.rest(done, progress);
				},
				callback
			);
		}

		function endStir() {
			window.clearTimeout(stirTimer);
			stirTimer = undefined;
			element.classList.remove('scene-stirring');
		}

		/**
		 * Opens one eye for a moment, while asleep.
		 */
		function stir() {
			if (stirTimer !== undefined || !element.classList.contains('scene-asleep')) {
				return;
			}
			if (sound) {
				sound.unlock();
			}
			element.classList.add('scene-stirring');
			stirTimer = window.setTimeout(endStir, stirMs / BS.components.scene.speed);
		}

		if (drawing.field) {
			BS.dom.replace(view.refs.field, drawing.field);
		}
		BS.dom.replace(view.refs.world, drawing.world);
		BS.dom.replace(view.refs.animal, drawing.animal);
		drawing.place(done);
		setSky(done);
		// Browsers with both names of an event send an element only the
		// unprefixed one.
		element.addEventListener('animationstart', onBreath);
		element.addEventListener('webkitAnimationStart', onBreath);
		element.addEventListener('animationiteration', onBreath);
		element.addEventListener('webkitAnimationIteration', onBreath);
		if (done === total) {
			doze(1);
			sleep(options.asleepMs || 0);
		}
		// OK on a remote with a pointer is a click, not a key press.
		element.onclick = stir;

		// Fullscreen changes the size, and may do so without a resize.
		window.addEventListener('resize', fit);
		document.addEventListener('fullscreenchange', fit);
		document.addEventListener('webkitfullscreenchange', fit);
		// By the next frame the caller has put the element in the page.
		window.requestAnimationFrame(fit);

		return {
			element: element,

			/**
			 * The animal comes into the picture, to where it is after the steps
			 * already done.
			 */
			arrive: function (callback) {
				run(
					arriveMs,
					function (progress) {
						drawing.arrive(done, progress);
					},
					function () {
						land(callback);
					}
				);
			},

			/**
			 * The animal takes one step, and the day moves on.
			 */
			step: function (callback) {
				run(beforeStepMs, null, function () {
					run(
						stepMs,
						function (progress) {
							drawing.step(done, progress);
							setSky(done + ease(progress));
						},
						function () {
							done += 1;
							land(callback);
						}
					);
				});
			},

			/**
			 * The animal, home after the last step, settles and closes its eyes.
			 */
			fallAsleep: function (callback) {
				// Already now, because a browser takes a moment to get ready for
				// sound.
				sound = sound || BS.sleepSound.start(drawing.night);
				run(fallAsleepMs, doze, function () {
					sleep(0);
					if (callback) {
						callback();
					}
				});
			},

			stir: stir,

			destroy: function () {
				stop();
				endStir();
				window.clearTimeout(dimTimer);
				if (sound) {
					sound.stop();
					sound = null;
				}
				window.removeEventListener('resize', fit);
				document.removeEventListener('fullscreenchange', fit);
				document.removeEventListener('webkitfullscreenchange', fit);
			}
		};
	};

	// Every movement and pause is this many times faster. Tests raise it.
	BS.components.scene.speed = 1;

	// How long the animal sleeps before the picture darkens and the sound
	// fades. In real time, whatever the speed. Tests shorten it.
	BS.components.scene.dimAfterMs = 3 * 60 * 1000;

	/**
	 * How big to draw things, by how many steps show.
	 *
	 * @param {number} shown
	 * @returns {number} from 1 for a few steps to 0 for twelve
	 */
	function sizeFor(shown) {
		return Math.max(0, (Math.min(150, 560 / shown) - 47) / 103);
	}

	/**
	 * The way home, for the scenes where the animal travels: the steps from
	 * left to right with home at the end. With more steps than fit, they
	 * scroll, and home comes in when the last ones do.
	 *
	 * @param {number} total
	 * @param {{
	 *   steps: HTMLElement,
	 *   home: HTMLElement,
	 *   firstX: number,
	 *   landing: number,
	 *   stepWidth: number,
	 *   stepOffset: number,
	 *   baseY: number,
	 *   drawStep: (index: number, done: number) => void
	 * }} options
	 *   steps and home are layers. firstX is where the animal starts, landing
	 *   how far into home it ends, as a part of home's width. drawStep() adds
	 *   the drawing of a step to the steps layer. Its middle is stepOffset
	 *   gaps after the spot that the step starts from.
	 */
	function layOutWay(total, options) {
		var shown = Math.min(total, maxSteps);
		var homeWidth = 135 + 105 * sizeFor(shown);
		var homeLeft = stageWidth - margin - homeWidth;
		var landingX = homeLeft + homeWidth * options.landing;
		// Even steps, unless the last one would touch home.
		var gap = Math.min(
			(landingX - options.firstX) / shown,
			(homeLeft - 14 - options.stepWidth / 2 - options.firstX) / (shown - 1 + options.stepOffset)
		);

		/**
		 * How many steps the picture has scrolled after the given number: none
		 * until home shows, one for each step before that.
		 *
		 * @param {number} done
		 * @returns {number}
		 */
		function scrolled(done) {
			return Math.min(done, total - shown);
		}

		/**
		 * @param {number} done with part of a step while moving
		 */
		function scroll(done) {
			var offset = scrolled(done);
			// Home is beyond the edge until every step left shows, and then
			// comes in within one step.
			var hidden = Math.min(total - shown - offset, 1);
			moveTo(options.steps, -offset * gap, 0);
			moveTo(
				options.home,
				homeLeft + homeWidth / 2 + hidden * (homeWidth + 2 * margin),
				options.baseY,
				homeWidth / 240
			);
		}

		return {
			gap: gap,
			homeWidth: homeWidth,
			scroll: scroll,

			/**
			 * @param {number} done
			 * @returns {boolean} whether home is in the picture
			 */
			homeShows: function (done) {
				return total - scrolled(done) <= shown;
			},

			/**
			 * Where the animal stands after the given number of steps, in the
			 * steps layer.
			 *
			 * @param {number} done
			 * @returns {number}
			 */
			spotX: function (done) {
				return done < total ? options.firstX + done * gap : landingX + scrolled(total) * gap;
			},

			/**
			 * From the steps layer to the picture.
			 *
			 * @param {number} x
			 * @param {number} done with part of a step while moving
			 * @returns {number}
			 */
			toStage: function (x, done) {
				return x - scrolled(done) * gap;
			},

			/**
			 * Draws the steps that show after the given number.
			 *
			 * @param {number} done
			 */
			place: function (done) {
				var start = scrolled(done);
				// One behind, and enough ahead for the next scroll.
				var last = Math.min(start + Math.ceil(stageWidth / gap) + 1, total);
				var i;
				BS.dom.clear(options.steps);
				for (i = Math.max(start - 1, 0); i < last; i += 1) {
					options.drawStep(i, done);
				}
				scroll(done);
			}
		};
	}

	/**
	 * A puffin flies home to its chick, from islet to islet.
	 *
	 * @param {number} total
	 * @returns {Drawing}
	 */
	function drawPuffin(total) {
		var world = BS.templates.clone('scene-puffin-world');
		var puffin = BS.templates.clone('scene-puffin');
		var shown = Math.min(total, maxSteps);
		// Everything shrinks as the islets do.
		var isletWidth = Math.min(150, 560 / shown);
		var animalScale = 0.55 + 0.45 * sizeFor(shown);
		// Where the islets and home stand in the water.
		var baseY = 410;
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
		 * @returns {Point}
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
		 * @param {Point} from
		 * @param {Point} to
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
		 * @param {Point} from
		 * @param {Point} to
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
		 * @param {Point} at
		 * @param {number} time from launch to the end of the landing bounce
		 * @param {boolean} arriving
		 */
		function fly(at, time, arriving) {
			var air = arriving ? 1 : ease(part(time, 0.1, 0.18));
			var flight = air * (1 - ease(part(time, 0.62, 0.22)));
			var windUp = arriving ? 0 : pulse(time, 0, 0.12, 0.21);
			var bounce = pulse(time, 0.8, 0.85, 0.94) - 0.27 * pulse(time, 0.88, 0.94, 1);
			var brake = pulse(time, 0.56, 0.74, 0.85);
			var glide = pulse(time, 0.27, 0.47, 0.64);
			var beat = Math.PI * 2 * (6 * time + 0.65 * ease(part(time, 0.6, 0.21)));
			var flap = 0.5 + 0.5 * (1 - glide) * Math.cos(beat);
			var spread =
				(arriving ? 1 : ease(part(time, 0.04, 0.11))) * (1 - ease(part(time, 0.78, 0.18)));
			var tilt = arriving ? 6 : -14 * Math.cos(Math.PI * part(time, 0.14, 0.67));
			var dip = 5 * (1 - glide) * flight * Math.sin(beat - 0.9);
			moveTo(puffin.element, at.x, at.y + dip * animalScale, animalScale);
			posePuffin(puffin.refs, {
				flight: flight,
				squash: 0.2 * windUp + 0.21 * bounce - 0.07 * pulse(time, 0.13, 0.2, 0.27),
				wing: spread * (10 + 110 * flap + 18 * brake),
				nod: flight * tilt + 8 * windUp - 18 * brake + 13 * bounce,
				swing: spread * (12 * (1 - glide) * Math.sin(beat - 1.2) + 32 * flight) - 18 * brake,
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

		return {
			world: world.element,
			animal: puffin.element,
			asleepText: 'Lundin svevur. Sov væl!',
			night: 'waves',
			bed: { x: stageWidth * (1 - zoom), y: 380 - spot(total).y * zoom, scale: zoom },

			place: function (done) {
				way.place(done);
				moveTo(puffin.element, way.toStage(spot(done).x, done), spot(done).y, animalScale);
				posePuffin(puffin.refs, {});
				chick(0, 0);
			},

			arrive: function (done, progress) {
				var to = { x: way.toStage(spot(done).x, done), y: spot(done).y };
				var t = part(progress, 0, 0.81);
				var at = curvePoint({ x: -154, y: 182 }, { x: to.x + 62, y: 165 }, to, t);
				fly(at, progress, true);
			},

			step: function (done, progress) {
				var from = spot(done);
				var to = spot(done + 1);
				var t = part(progress, 0.14, 0.67);
				// A short run-up to cruising speed, then brake just before landing.
				t = 0.62 * t + 0.38 * ease(t);
				var at = curvePoint(from, peak(from, to), to, t);
				way.scroll(done + t);
				at.x = way.toStage(at.x, done + t);
				fly(at, progress, false);
				if (done === total - 1) {
					chick(pulse(progress, 0.35, 0.48, 0.57) + pulse(progress, 0.58, 0.68, 0.79), 0);
				}
			},

			rest: function (done, progress) {
				var look = pulse(progress, 0, 0.31, 0.82);
				posePuffin(puffin.refs, {
					nod: done === total ? 14 * look : -12 * look,
					wing: done === total ? 0 : 33 * look + 16 * pulse(progress, 0.41, 0.51, 0.64),
					swing: -9 * look
				});
				puffin.element.classList.toggle('scene-happy', look > 0.7 && done < total);
			},

			settle: function (progress) {
				// Offer the catch, then lift the head once before tucking in.
				var offer = pulse(progress, 0.02, 0.28, 0.48);
				var tuck = ease(part(progress, 0.48, 0.38));
				var eaten = ease(part(progress, 0.22, 0.11));
				var heart = part(progress, 0.27, 0.37);
				posePuffin(puffin.refs, {
					squash: 0.12 * offer + 0.2 * tuck,
					nod: 37 * offer + 25 * tuck,
					gape: offer * 0.38,
					swing: -85 * offer,
					tuck: tuck
				});
				chick(offer, tuck);
				setOpacity(world.refs.steps, 1 - ease(part(progress, 0, 0.45)));
				setOpacity(puffin.refs.catch, 1 - eaten);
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

	/**
	 * The bird pivots about the chest. Its head and feet travel in opposite
	 * directions as it levels out. The bill hinges just below the cheek.
	 *
	 * @param {Object<string,HTMLElement>} refs
	 * @param {{flight?:number, wing?:number, nod?:number, swing?:number,
	 * stride?:number, squash?:number, full?:number, gape?:number, tuck?:number}} pose
	 * @returns {Point} centre of the open bill, relative to the feet
	 */
	function posePuffin(refs, pose) {
		var flight = pose.flight || 0;
		var squash = pose.squash || 0;
		var full = pose.full || 0;
		var stride = pose.stride || 0;
		var nod = pose.nod || 0;
		var angle = (nod * Math.PI) / 180;
		var tuck = pose.tuck || 0;
		var chestY = -54 + 30 * squash - 5 * full + 9 * tuck;
		var neckX = 6 + 40 * flight + 10 * full - 8 * tuck;
		var neckY = -96 + 34 * flight + 78 * squash - 10 * full + 14 * tuck;
		var wing = pose.wing || 0;
		moveTo(
			refs.farFoot,
			15 - 56 * flight + 7 * stride,
			-13 - 9 * tuck - 16 * flight - 8 * Math.max(0, stride),
			0.94,
			66 * flight - 20 * stride
		);
		moveTo(
			refs.foot,
			-18 - 35 * flight - 9 * stride,
			-13 - 9 * tuck - 20 * flight + 8 * Math.min(0, stride),
			1,
			58 * flight + 20 * stride
		);
		moveTo(
			refs.body,
			5 * full,
			chestY,
			1 + 0.46 * full + 0.34 * squash,
			53 * flight,
			1 - squash + 0.09 * full - 0.14 * flight
		);
		moveTo(refs.farWing, 14, chestY - 12, 0.9 * flight, wing + 12);
		moveTo(
			refs.wing,
			-14 - 10 * full,
			chestY - 15 + 8 * squash,
			0.87 + 0.33 * flight + 0.08 * full,
			wing - 6 + 7 * tuck
		);
		moveTo(refs.head, neckX, neckY, 1, nod);
		moveTo(refs.jaw, 36, -7, 1, 32 * (pose.gape || 0));
		moveTo(refs.catch, 60, -3, 1, pose.swing || 0);
		return { x: neckX + 68 * Math.cos(angle), y: neckY + 68 * Math.sin(angle) };
	}

	/**
	 * @param {string} template
	 * @returns {Element} a stretch of coast with grass in front
	 */
	function meadow(template) {
		var field = BS.templates.clone(template);
		BS.dom.replace(field.refs.meadow, BS.templates.clone('scene-meadow').element);
		return field.element;
	}

	/**
	 * A puffin eats a row of fish, one per step, and its belly grows. With
	 * more than twelve, the front row moves up and one more slides in.
	 *
	 * @param {number} total
	 * @returns {Drawing}
	 */
	function drawFish(total) {
		var world = BS.templates.clone('scene-fish-world');
		var front = BS.templates.clone('scene-eater');
		var puffin = BS.templates.clone('scene-puffin');
		var shown = Math.min(total, maxSteps);
		var perRow = 6;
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
		 * @returns {Point}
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
		 * @param {Point} at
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
			field: meadow('scene-fish-field'),
			asleepText: 'Lundin er mettur og svevur.',
			night: 'ripples',
			bed: { x: 0, y: 462 - puffinY * 1.55, scale: 1.55 },

			place: function (done) {
				var slot = nextSlot(done);
				var i;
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
				moveTo(front.refs.row, 0, 0);
				setOpacity(world.refs.prints, 1);
				moveTo(puffin.element, puffinX, puffinY, puffinScale);
				posePuffin(puffin.refs, { full: done / total });
			},

			arrive: function (done, progress) {
				var walked = 1 - Math.pow(1 - part(progress, 0, 0.52), 1.6);
				var stride = Math.sin(walked * 7 * Math.PI);
				var fall = 0.235;
				var between = Math.min((1 - 0.22 - fall) / Math.max(fishes.length - 1, 1), 0.21);
				setOpacity(world.refs.prints, 0);
				moveTo(
					puffin.element,
					-148 + (puffinX + 148) * walked,
					puffinY - 8 * Math.abs(stride),
					puffinScale,
					5 * stride
				);
				posePuffin(puffin.refs, {
					full: done / total,
					stride: stride,
					wing: 12 * Math.abs(stride),
					nod: -20 * pulse(progress, 0.32, 0.53, 0.69) + 12 * pulse(progress, 0.59, 0.77, 0.97)
				});
				fishes.forEach(function (fish, index) {
					var to = spot(nextSlot(done) + index);
					var t = part(progress, 0.22 + index * between, fall);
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

			step: function (done, progress) {
				var from = spot(nextSlot(done));
				var lean = pulse(progress, 0, 0.16, 0.34);
				var open = ease(part(progress, 0.22, 0.19)) * (1 - ease(part(progress, 0.59, 0.1)));
				var tip = pulse(progress, 0.27, 0.57, 0.77);
				var gulp = pulse(progress, 0.62, 0.71, 0.81);
				var nod = 14 * lean - 34 * tip + 11 * gulp;
				var eaten = ease(part(progress, 0.66, 0.19));
				var bill = posePuffin(puffin.refs, {
					full: (done + eaten) / total,
					nod: nod,
					gape: open,
					squash:
						0.09 * lean - 0.08 * tip + 0.14 * gulp - 0.045 * pulse(progress, 0.74, 0.83, 0.94),
					wing: 9 * lean + 44 * tip - 6 * gulp
				});
				// The fish springs up tail first, tumbles over, then follows the
				// moving bill all the way into the mouth. Rotate about its nose.
				var t = part(progress, 0.14, 0.38);
				var swallow = ease(part(progress, 0.54, 0.12));
				var flick = pulse(progress, 0.01, 0.14, 0.21);
				var scale = (fishScale + (0.77 - fishScale) * ease(t)) * (1 - swallow);
				var turn = nod * ease(t) - 22 * flick + 52 * Math.sin(2 * Math.PI * t);
				var angle = (turn * Math.PI) / 180;
				var nose = curvePoint(
					{ x: from.x - 45 * fishScale, y: from.y - 21 * fishScale },
					{ x: from.x - 52, y: 42 },
					{
						x: puffinX + puffinScale * (bill.x - 22 * swallow),
						y: puffinY + puffinScale * (bill.y + 7 * swallow)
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
				puffin.element.classList.toggle('scene-happy', progress > 0.57 && progress < 0.81);
				if (waiting(done)) {
					moveTo(front.refs.row, -cell * ease(part(progress, 0.36, 0.48)), 0);
				}
			},

			rest: function (done, progress) {
				var content = pulse(progress, 0.03, 0.32, 0.72);
				posePuffin(puffin.refs, {
					full: done / total,
					nod: (done ? -11 : 14) * content,
					wing: -19 * content,
					squash: 0.045 * content
				});
				puffin.element.classList.toggle('scene-happy', done > 0 && content > 0.56);
			},

			settle: function (progress) {
				var yawn = pulse(progress, 0.04, 0.27, 0.49);
				var tuck = ease(part(progress, 0.48, 0.39));
				posePuffin(puffin.refs, {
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

	/**
	 * A lamb jumps over stone walls to the house with the turf roof.
	 * @param {number} total
	 * @returns {Drawing}
	 */
	function drawLamb(total) {
		var world = BS.templates.clone('scene-lamb-world');
		var lamb = BS.templates.clone('scene-lamb');
		var refs = lamb.refs;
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
		standAt(refs.lights, stageWidth - margin - way.homeWidth / 2, cottageY, way.homeWidth / 240);
		[refs.farHind, refs.farFore, refs.hind, refs.fore].forEach(function (leg) {
			leg.appendChild(BS.templates.clone('scene-leg').element);
		});

		/** @param {number} index */
		function wallX(index) {
			return way.spotX(index) + way.gap / 2;
		}

		/**
		 * The feet stay on the turf through the crouch. In the air the
		 * forelegs reach first, then the hind legs kick out behind.
		 *
		 * @param {number} x
		 * @param {{height?:number, pitch?:number, reach?:number, kick?:number,
		 * crouch?:number, ears?:number, nod?:number, tuck?:number, wag?:number}} pose
		 */
		function bound(x, pose) {
			var height = pose.height || 0;
			var pitch = pose.pitch || 0;
			var reach = pose.reach || 0;
			var kick = pose.kick || 0;
			var crouch = pose.crouch || 0;
			var tuck = pose.tuck || 0;
			var ears = pose.ears || 0;
			var hip = -43 + 17 * crouch + 43 * tuck;
			var fold = Math.max(0, -hip / 43);
			moveTo(refs.shadow, x, baseY + 2, lambScale * (1 - 0.003 * height));
			setOpacity(refs.shadow, 1 - 0.005 * height);
			moveTo(refs.lamb, x, baseY - height, lambScale, pitch);
			moveTo(refs.farHind, -0.49 * stance, hip, 0.9, 46 * kick + 56 * tuck, fold);
			moveTo(refs.hind, -stance - 7 * kick, hip, 1, 72 * kick + 64 * tuck, fold);
			moveTo(refs.farFore, 0.34 * stance, hip, 0.9, -44 * reach - 56 * tuck, fold);
			moveTo(refs.fore, stance - 4, hip, 1, -69 * reach - 64 * tuck, fold);
			moveTo(
				refs.coat,
				0,
				-70 + 14 * crouch + 34 * tuck,
				1 + 0.08 * crouch,
				0,
				1 - 0.09 * crouch - 0.08 * tuck
			);
			moveTo(
				refs.head,
				32 + 6 * reach + 7 * tuck,
				-107 + 19 * crouch + 53 * tuck,
				1,
				(pose.nod || 0) - 0.5 * pitch + 18 * tuck
			);
			moveTo(refs.ear, -16, -15, 1, ears - 25 * tuck);
			moveTo(refs.scarf, 14, -32, 1, 19 * reach + ears * 0.45);
			moveTo(refs.tail, -53, -15, 1, 0.7 * ears - 18 * kick - 38 * tuck + (pose.wag || 0));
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
			bound(x, {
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
			animal: lamb.element,
			field: meadow('scene-lamb-field'),
			asleepText: 'Lambið er komið heim og svevur.',
			night: 'wind',
			bed: { x: (stageWidth - margin) * (1 - zoom), y: 453 - baseY * zoom, scale: zoom },

			place: function (done) {
				way.place(done);
				bound(way.toStage(way.spotX(done), done), {});
			},

			arrive: function (done, progress) {
				var to = way.toStage(way.spotX(done), done);
				var t = 1 - Math.pow(1 - progress, 1.42);
				trot(-125 + (to + 125) * t, 5 * t, 1);
			},

			step: function (done, progress) {
				var from = way.spotX(done);
				var to = way.spotX(done + 1);
				var wall = wallX(done);
				var reach = Math.min(way.gap / 2, 132 * lambScale);
				var takeOff = wall - reach;
				var landing = Math.min(wall + reach, to);
				var before = part(progress, 0, 0.25);
				var jump = part(progress, 0.33, 0.32);
				var after = part(progress, 0.74, 0.26);
				var x =
					from + (takeOff - from) * before + (landing - takeOff) * jump + (to - landing) * after;
				var moved = done + (x - from) / (to - from);
				way.scroll(moved);
				x = way.toStage(x, moved);
				refs.lamb.classList.toggle('scene-happy', jump > 0.24 && jump < 0.68);
				if (progress < 0.25) {
					if (takeOff - from > 26) {
						trot(x, before * 2, Math.min(1, (takeOff - from) / 75));
					} else {
						// On closely spaced walls there is no run-up. Size up the jump.
						var look = pulse(before, 0, 0.56, 1);
						bound(x, {
							nod: 13 * look,
							ears: 27 * look,
							wag: 20 * look * Math.sin(4 * Math.PI * before)
						});
					}
				} else if (progress > 0.74) {
					if (to - landing > 26) {
						trot(x, after * 2, Math.min(1, (to - landing) / 75));
					} else {
						var shake = pulse(after, 0, 0.27, 0.89);
						bound(x, {
							nod: -7 * shake,
							ears: shake * 27 * Math.sin(3 * Math.PI * after),
							wag: 20 * shake
						});
					}
				} else {
					var lift = 4 * jump * (1 - jump);
					var push = pulse(progress, 0.25, 0.31, 0.35);
					var land = pulse(progress, 0.64, 0.675, 0.74);
					bound(x, {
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
				bound(way.toStage(way.spotX(done), done), {
					nod: -10 * pride,
					ears: 16 * pride - 39 * twitch,
					wag: 28 * pride * Math.sin(8 * Math.PI * progress)
				});
				refs.lamb.classList.toggle('scene-happy', pride > 0.81);
			},

			settle: function (progress) {
				var nod = pulse(progress, 0.02, 0.31, 0.48);
				var tuck = ease(part(progress, 0.51, 0.35));
				setOpacity(refs.lights, ease(part(progress, 0.04, 0.29)));
				setOpacity(world.refs.steps, 1 - ease(part(progress, 0, 0.45)));
				bound(way.toStage(way.spotX(total), total), {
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

	/**
	 * Ease out to a key pose and back. Times outside the beat give zero.
	 * @param {number} time
	 * @param {number} start
	 * @param {number} peak
	 * @param {number} end
	 */
	function pulse(time, start, peak, end) {
		return time < peak
			? ease(part(time, start, peak - start))
			: 1 - ease(part(time, peak, end - peak));
	}

	/**
	 * The progress of one part of a movement.
	 *
	 * @param {number} progress of the whole movement
	 * @param {number} start when the part starts
	 * @param {number} length how much of the whole it takes
	 * @returns {number} 0 before the part, 1 after it
	 */
	function part(progress, start, length) {
		return Math.min(Math.max((progress - start) / length, 0), 1);
	}

	/**
	 * Slow at both ends.
	 *
	 * @param {number} progress
	 * @returns {number}
	 */
	function ease(progress) {
		return (1 - Math.cos(Math.PI * progress)) / 2;
	}

	/**
	 * A point on a quadratic curve.
	 *
	 * @param {Point} from
	 * @param {Point} control
	 * @param {Point} to
	 * @param {number} progress
	 * @returns {Point}
	 */
	function curvePoint(from, control, to, progress) {
		var rest = 1 - progress;
		return {
			x: rest * rest * from.x + 2 * rest * progress * control.x + progress * progress * to.x,
			y: rest * rest * from.y + 2 * rest * progress * control.y + progress * progress * to.y
		};
	}

	/**
	 * Places a drawing that stands still inside its layer. moveTo() would make
	 * it a layer of its own.
	 *
	 * @param {HTMLElement} drawing
	 * @param {number} x
	 * @param {number} y
	 * @param {number} scale
	 */
	function standAt(drawing, x, y, scale) {
		drawing.style.transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + scale + ')';
	}

	/**
	 * @param {HTMLElement} layer
	 * @param {number} opacity
	 */
	function setOpacity(layer, opacity) {
		layer.style.opacity = opacity.toFixed(3);
	}

	/**
	 * @param {HTMLElement} layer
	 * @param {number} x
	 * @param {number} y
	 * @param {number=} scale
	 * @param {number=} degrees
	 * @param {number=} scaleY
	 */
	function moveTo(layer, x, y, scale, degrees, scaleY) {
		layer.style.transform =
			'translate3d(' +
			x.toFixed(1) +
			'px, ' +
			y.toFixed(1) +
			'px, 0) rotate(' +
			(degrees || 0).toFixed(1) +
			'deg) scale(' +
			(scale === undefined ? 1 : scale).toFixed(3) +
			(scaleY === undefined ? '' : ', ' + scaleY.toFixed(3)) +
			')';
	}
})(window, document);
