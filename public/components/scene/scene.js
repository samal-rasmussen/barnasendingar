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

	/** @typedef {{x: number, y: number}} Point */

	/**
	 * One of the three scenes: what is drawn into the stage, and where things
	 * are along the way. The rest of the component is the same for all.
	 *
	 * @typedef {{
	 *   world: Element,
	 *   animal: HTMLElement,
	 *   settle: HTMLElement,
	 *   asleepText: string,
	 *   place: (done: number) => void,
	 *   arrive: (done: number, progress: number) => void,
	 *   step: (done: number, progress: number) => void
	 * }} Drawing
	 *   settle is the part of the animal that sinks a little as it falls
	 *   asleep. place() draws everything with the animal at rest after `done`
	 *   steps. arrive() and step() move the animal, with progress from 0 to 1:
	 *   arrive() into the picture, and step() from `done` to the next step.
	 *
	 * @type {Object<string, (total: number) => Drawing>}
	 */
	var drawings = { puffin: drawPuffin };

	/**
	 * The picture of an animal on its way home, one step per episode (see
	 * docs/tv-time-limit-plan.md). With every step done, the animal is asleep
	 * at home from the start.
	 *
	 * @param {{ scene: string, total: number, done: number }} options
	 *   scene is the name of the scene, total the steps of the whole trip and
	 *   done those already taken.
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
		var drawing = (drawings[options.scene] || drawings.puffin)(total);
		// What runs now: a movement or a pause. Only one at a time.
		/** @type {number|undefined} */
		var timer;
		/** @type {number|undefined} */
		var frameRequest;
		/** @type {number|undefined} */
		var stirTimer;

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
			var sunk = ease(Math.min(progress / 0.65, 1));
			drawing.settle.style.transform = 'scale(1, ' + (1 - 0.1 * sunk).toFixed(3) + ')';
			element.classList.toggle('scene-eyes-shut', shut);
			if (progress === 1) {
				element.classList.add('scene-asleep');
				setCaption(drawing.asleepText);
			}
		}

		/**
		 * The animal has come to rest after a movement.
		 *
		 * @param {(() => void)=} callback
		 */
		function land(callback) {
			element.classList.remove('scene-flying');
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
			element.classList.add('scene-stirring');
			stirTimer = window.setTimeout(endStir, stirMs / BS.components.scene.speed);
		}

		BS.dom.replace(view.refs.world, drawing.world);
		BS.dom.replace(view.refs.animal, drawing.animal);
		drawing.place(done);
		setSky(done);
		if (done === total) {
			doze(1);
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
				element.classList.add('scene-flying');
				run(
					arriveMs,
					function (progress) {
						drawing.arrive(done, ease(progress));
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
					element.classList.add('scene-flying');
					run(
						stepMs,
						function (progress) {
							drawing.step(done, ease(progress));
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
				run(fallAsleepMs, doze, callback);
			},

			stir: stir,

			destroy: function () {
				stop();
				endStir();
				window.removeEventListener('resize', fit);
				document.removeEventListener('fullscreenchange', fit);
				document.removeEventListener('webkitfullscreenchange', fit);
			}
		};
	};

	// Every movement and pause is this many times faster. Tests raise it.
	BS.components.scene.speed = 1;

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
		// Everything shrinks as the islets do: size is 1 at their full width.
		var isletWidth = Math.min(150, 560 / shown);
		var size = (isletWidth - 47) / 103;
		var homeWidth = 135 + 105 * size;
		var animalScale = 0.6 + 0.4 * size;
		var margin = 24;
		// Where the islets and home stand in the water.
		var baseY = 410;
		var isletTop = baseY - (59 * isletWidth) / 150;
		var homeTop = baseY - (102 * homeWidth) / 240;
		var firstX = margin + isletWidth / 2;
		var homeLeft = stageWidth - margin - homeWidth;
		// Where on home the puffin lands, to the left of the burrow.
		var landingX = homeLeft + homeWidth * 0.32;
		// Even steps, unless the last islet would touch home.
		var gap =
			shown === 1
				? landingX - firstX
				: Math.min(
						(landingX - firstX) / shown,
						(homeLeft - 14 - isletWidth / 2 - firstX) / (shown - 1)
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
		 * Where the puffin stands after the given number of steps, before
		 * scrolling.
		 *
		 * @param {number} done
		 * @returns {Point}
		 */
		function spot(done) {
			return done < total
				? { x: firstX + done * gap, y: isletTop }
				: { x: landingX + scrolled(total) * gap, y: homeTop };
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
		 * @param {number} done
		 */
		function drawIslets(done) {
			var islets = world.refs.islets;
			var start = scrolled(done);
			// One behind, and enough ahead for the next scroll.
			var first = Math.max(start - 1, 0);
			var last = Math.min(start + Math.ceil(stageWidth / gap) + 1, total);
			var islet;
			var arc;
			var i;
			BS.dom.clear(islets);
			for (i = first; i < last; i += 1) {
				arc = drawArc(spot(i), spot(i + 1));
				arc.classList.toggle('scene-arc-done', i < done);
				// The flight home from beyond the edge can't be drawn yet: home
				// scrolls into view faster than the islets.
				if (i < total - 1 || total - start <= shown) {
					islets.appendChild(arc);
				}
				islet = BS.templates.clone('scene-islet').element;
				islet.classList.toggle('scene-islet-first', i === 0);
				// Not moveTo(): these stay still inside their layer.
				islet.style.transform =
					'translate(' + spot(i).x + 'px, ' + baseY + 'px) scale(' + isletWidth / 150 + ')';
				islets.appendChild(islet);
			}
		}

		/**
		 * @param {number} done with part of a step while moving
		 */
		function scroll(done) {
			var offset = scrolled(done);
			// Home is beyond the edge until every step left shows, and then
			// comes in within one step.
			var hidden = Math.min(total - shown - offset, 1);
			moveTo(world.refs.islets, -offset * gap, 0);
			moveTo(
				world.refs.home,
				homeLeft + homeWidth / 2 + hidden * (homeWidth + 2 * margin),
				baseY,
				homeWidth / 240
			);
		}

		return {
			world: world.element,
			animal: puffin.element,
			settle: /** @type {HTMLElement} */ (puffin.refs.settle),
			asleepText: 'Lundin svevur. Sov væl!',

			place: function (done) {
				drawIslets(done);
				scroll(done);
				moveTo(puffin.element, spot(done).x - scrolled(done) * gap, spot(done).y, animalScale);
			},

			arrive: function (done, progress) {
				var to = { x: spot(done).x - scrolled(done) * gap, y: spot(done).y };
				var at = curvePoint({ x: -90, y: 150 }, { x: to.x * 0.6, y: 130 }, to, progress);
				moveTo(puffin.element, at.x, at.y, animalScale, 8 * Math.sin(Math.PI * progress));
			},

			step: function (done, progress) {
				var from = spot(done);
				var to = spot(done + 1);
				var at = curvePoint(from, peak(from, to), to, progress);
				scroll(done + progress);
				moveTo(
					puffin.element,
					at.x - scrolled(done + progress) * gap,
					at.y,
					animalScale,
					-12 * Math.cos(Math.PI * progress)
				);
			}
		};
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
			(scale || 1).toFixed(3) +
			')';
	}
})(window, document);
