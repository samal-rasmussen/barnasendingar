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
	 *   animal: HTMLElement,
	 *   settle: (sunk: number) => void,
	 *   asleepText: string,
	 *   night: string,
	 *   place: (done: number) => void,
	 *   arrive: (done: number, progress: number) => void,
	 *   step: (done: number, progress: number) => void
	 * }} Drawing
	 *   place() draws everything with the animal at rest after `done` steps.
	 *   arrive() and step() move the animal, with progress from 0 to 1 at an
	 *   even speed: arrive() into the picture, and step() from `done` to the
	 *   next step. settle() lets it sink down to sleep, from 0 to 1. night
	 *   is the sound under its breathing (see BS.sleepSound).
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
			var night = Math.max(0, (day - 0.6) / 0.4);
			setOpacity(view.refs.dusk, Math.min(1, day / 0.7));
			setOpacity(view.refs.night, night);
			setOpacity(view.refs.stars, Math.max(0, night * 2 - 1));
			moveTo(view.refs.sun, 730, 96 + 270 * Math.min(1, day / 0.85));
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
			var shut = (progress > 0.35 && progress < 0.45) || progress > 0.65;
			drawing.settle(ease(Math.min(progress / 0.65, 1)));
			element.classList.toggle('scene-eyes-shut', shut);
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
			run(done === total ? homeRestMs : restMs, null, callback);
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
		return (Math.min(150, 560 / shown) - 47) / 103;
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
		var animalScale = 0.6 + 0.4 * sizeFor(shown);
		// Where the islets and home stand in the water.
		var baseY = 410;
		var way = layOutWay(total, {
			steps: world.refs.steps,
			home: world.refs.home,
			firstX: margin + isletWidth / 2,
			// To the left of the burrow.
			landing: 0.32,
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
				y: baseY - (done < total ? (59 * isletWidth) / 150 : (102 * way.homeWidth) / 240)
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
				y: Math.min(from.y, to.y) - 60 - 0.55 * (to.x - from.x)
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

		return {
			world: world.element,
			animal: puffin.element,
			asleepText: 'Lundin svevur. Sov væl!',
			night: 'waves',

			place: function (done) {
				puffin.element.classList.remove('scene-flying');
				way.place(done);
				moveTo(puffin.element, way.toStage(spot(done).x, done), spot(done).y, animalScale);
			},

			arrive: function (done, progress) {
				var eased = ease(progress);
				var to = { x: way.toStage(spot(done).x, done), y: spot(done).y };
				var at = curvePoint({ x: -90, y: 150 }, { x: to.x * 0.6, y: 130 }, to, eased);
				puffin.element.classList.add('scene-flying');
				moveTo(puffin.element, at.x, at.y, animalScale, 8 * Math.sin(Math.PI * eased));
			},

			step: function (done, progress) {
				var eased = ease(progress);
				var from = spot(done);
				var to = spot(done + 1);
				var at = curvePoint(from, peak(from, to), to, eased);
				puffin.element.classList.add('scene-flying');
				way.scroll(done + eased);
				moveTo(
					puffin.element,
					way.toStage(at.x, done + eased),
					at.y,
					animalScale,
					-12 * Math.cos(Math.PI * eased)
				);
			},

			settle: function (sunk) {
				squash(puffin.refs.settle, sunk);
			}
		};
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
		var shown = Math.min(total, maxSteps);
		var perRow = 6;
		var columns = Math.min(shown, perRow);
		// The grass to the right of the puffin, where the fish lie.
		var grassLeft = 322;
		var grassWidth = stageWidth - margin - grassLeft;
		var cell = Math.min(grassWidth / columns, 240);
		var firstX = grassLeft + (grassWidth - columns * cell) / 2 + cell / 2;
		var fishScale = (0.92 * cell) / 100;
		var puffinX = 160;
		var puffinY = 488;
		var puffinScale = 1.4;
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
				y: shown <= perRow ? 490 : inFront ? 510 : 440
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

		/**
		 * Shows how full the puffin is, and how its head is held. The body is
		 * scaled, and the head rides on top of it.
		 *
		 * @param {number} eaten with part of a fish while swallowing
		 * @param {number} degrees
		 * @returns {Point} where its open bill is, in the picture
		 */
		function pose(eaten, degrees) {
			var full = eaten / total;
			var angle = (degrees * Math.PI) / 180;
			var neckX = 10 * full;
			var neckY = -98 * (1 + 0.1 * full);
			// The bill, from the neck.
			var billX = 60;
			var billY = -18;
			front.refs.body.style.transform =
				'translate3d(' +
				(8 * full).toFixed(1) +
				'px, 0, 0) scale(' +
				(1 + 0.55 * full).toFixed(3) +
				', ' +
				(1 + 0.1 * full).toFixed(3) +
				')';
			moveTo(front.refs.head, neckX, neckY, 1, degrees);
			return {
				x: puffinX + puffinScale * (neckX + billX * Math.cos(angle) - billY * Math.sin(angle)),
				y: puffinY + puffinScale * (neckY + billX * Math.sin(angle) + billY * Math.cos(angle))
			};
		}

		// The prints that the fish leave in the grass lie under them from the
		// start.
		for (slot = 0; slot < shown; slot += 1) {
			drawAt(world.refs.prints, 'scene-fish-print', spot(slot));
		}

		return {
			world: world.element,
			animal: front.element,
			asleepText: 'Lundin er mettur og svevur.',
			night: 'ripples',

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
				front.refs.puffin.classList.remove('scene-gaping');
				moveTo(front.refs.puffin, puffinX, puffinY, puffinScale);
				pose(done, 0);
			},

			arrive: function (done, progress) {
				var walked = ease(part(progress, 0, 0.4));
				// How long one fish falls, and the time between two.
				var fall = 0.17;
				var between = Math.min((1 - 0.2 - fall) / Math.max(fishes.length - 1, 1), 0.2);
				setOpacity(world.refs.prints, 0);
				// The puffin waddles in, and the fish land one at a time.
				moveTo(
					front.refs.puffin,
					-130 + (puffinX + 130) * walked,
					puffinY,
					puffinScale,
					walked < 1 ? 5 * Math.sin(walked * 6 * Math.PI) : 0
				);
				fishes.forEach(function (fish, index) {
					var to = spot(nextSlot(done) + index);
					var fallen = part(progress, 0.2 + index * between, fall);
					// Lands before the end, and then bounces a little.
					var height =
						fallen < 0.7
							? 1 - (fallen / 0.7) * (fallen / 0.7)
							: 0.05 * Math.sin((Math.PI * (fallen - 0.7)) / 0.3);
					if (fallen > 0 && fallen < 1) {
						moveTo(fish, to.x, to.y - height * (to.y + 20), fishScale);
					} else {
						standAt(fish, to.x, fallen ? to.y : -20, fishScale);
					}
				});
			},

			step: function (done, progress) {
				var from = spot(nextSlot(done));
				var flown = ease(part(progress, 0.08, 0.42));
				var swallowed = part(progress, 0.56, 0.14);
				// Leans towards the fish, tips the head back to swallow, and
				// straightens up.
				var lean = 10 * ease(part(progress, 0, 0.2)) * (1 - ease(part(progress, 0.42, 0.14)));
				var tip = 24 * ease(part(progress, 0.42, 0.14)) * (1 - ease(part(progress, 0.74, 0.18)));
				var bill = pose(done + ease(part(progress, 0.68, 0.24)), lean - tip);
				// Small enough for the bill at the end, and then gone in it.
				var scale = (fishScale + (Math.min(fishScale, 0.8) - fishScale) * flown) * (1 - swallowed);
				var degrees = -tip;
				// The fish's nose goes into the bill.
				var to = { x: bill.x + 34 * scale, y: bill.y + 21 * scale };
				var at = curvePoint(from, { x: (from.x + to.x) / 2, y: 110 }, to, flown);
				front.refs.puffin.classList.toggle('scene-gaping', progress > 0.15 && swallowed < 1);
				moveTo(fishes[0], at.x, at.y, scale, degrees);
				if (waiting(done)) {
					moveTo(front.refs.row, -cell * ease(part(progress, 0.4, 0.5)), 0);
				}
			},

			settle: function (sunk) {
				squash(front.refs.settle, sunk);
			}
		};
	}

	/**
	 * A lamb jumps over stone walls to the house with the turf roof.
	 *
	 * @param {number} total
	 * @returns {Drawing}
	 */
	function drawLamb(total) {
		var world = BS.templates.clone('scene-lamb-world');
		var lamb = BS.templates.clone('scene-lamb');
		var size = sizeFor(Math.min(total, maxSteps));
		var lambScale = 0.62 + 0.53 * size;
		var wallScale = 0.5 + 0.65 * size;
		// Where the lamb, the walls and the house stand.
		var baseY = 450;
		var way = layOutWay(total, {
			steps: world.refs.steps,
			home: world.refs.home,
			firstX: margin + 56 * lambScale,
			// To the left of the door.
			landing: 0.24,
			stepWidth: 44 * wallScale,
			// A wall stands half-way between two spots.
			stepOffset: 0.5,
			baseY: baseY,
			drawStep: function (index, done) {
				var wall = BS.templates.clone('scene-wall').element;
				wall.classList.toggle('scene-wall-done', index < done);
				standAt(wall, wallX(index), baseY, wallScale);
				world.refs.steps.appendChild(wall);
			}
		});

		/**
		 * @param {number} index
		 * @returns {number} in the steps layer
		 */
		function wallX(index) {
			return way.spotX(index) + way.gap / 2;
		}

		/**
		 * @param {number} x in the picture
		 * @param {number} height over the ground
		 * @param {boolean} leaping whether its legs are stretched out
		 * @param {number=} degrees
		 */
		function moveLamb(x, height, leaping, degrees) {
			lamb.element.classList.toggle('scene-leaping', leaping);
			moveTo(lamb.element, x, baseY - height, lambScale, degrees);
		}

		/**
		 * Small hops along the ground.
		 *
		 * @param {number} x in the picture
		 * @param {number} hops how many so far
		 */
		function hopTo(x, hops) {
			var up = Math.abs(Math.sin(Math.PI * hops));
			moveLamb(x, 16 * lambScale * up, up > 0.5);
		}

		return {
			world: world.element,
			animal: lamb.element,
			asleepText: 'Lambið er komið heim og svevur.',
			night: 'wind',

			place: function (done) {
				way.place(done);
				moveLamb(way.toStage(way.spotX(done), done), 0, false);
			},

			arrive: function (done, progress) {
				var to = way.toStage(way.spotX(done), done);
				hopTo(-100 + (to + 100) * ease(progress), 5 * ease(progress));
			},

			step: function (done, progress) {
				var from = way.spotX(done);
				var to = way.spotX(done + 1);
				var wall = wallX(done);
				var reach = Math.min(way.gap / 2, 130 * lambScale);
				// Two hops up to the wall, the jump, and two hops after it.
				var before = part(progress, 0, 0.28);
				var jump = part(progress, 0.28, 0.44);
				var after = part(progress, 0.72, 0.28);
				var takeOff = wall - reach;
				var landing = Math.min(wall + reach, to);
				var x =
					from + (takeOff - from) * before + (landing - takeOff) * jump + (to - landing) * after;
				var moved = done + (x - from) / (to - from);
				way.scroll(moved);
				if (jump > 0 && jump < 1) {
					moveLamb(
						way.toStage(x, moved),
						// Well over the wall, which is 60 high.
						4 * jump * (1 - jump) * (60 * wallScale + 50 * lambScale),
						true,
						-14 * Math.cos(Math.PI * jump)
					);
				} else {
					hopTo(way.toStage(x, moved), 2 * before + 2 * after);
				}
			},

			// It lies down: the legs fold away and the coat sinks to the ground.
			settle: function (sunk) {
				lamb.refs.legs.style.transform = 'scale(1, ' + (1 - sunk).toFixed(3) + ')';
				moveTo(lamb.refs.settle, 0, 31 * sunk);
			}
		};
	}

	/**
	 * Lets a puffin sink a little on its feet.
	 *
	 * @param {HTMLElement} layer
	 * @param {number} sunk from 0 to 1
	 */
	function squash(layer, sunk) {
		layer.style.transform = 'scale(1, ' + (1 - 0.1 * sunk).toFixed(3) + ')';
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
	 */
	function moveTo(layer, x, y, scale, degrees) {
		layer.style.transform =
			'translate3d(' +
			x.toFixed(1) +
			'px, ' +
			y.toFixed(1) +
			'px, 0) rotate(' +
			(degrees || 0).toFixed(1) +
			'deg) scale(' +
			(scale === undefined ? 1 : scale).toFixed(3) +
			')';
	}
})(window, document);
