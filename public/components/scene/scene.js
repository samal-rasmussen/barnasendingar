// @ts-check

/**
 * @typedef {{ origin: ScenePoint, joint: ScenePoint, eye: ScenePoint, contact: ScenePoint, hind?: ScenePoint }} SceneAnchors
 * @typedef {{ label: string, time: number }} SceneBeat
 *
 * place sets the starting pose and props for any action. Each story
 * describes its step in milliseconds, with other actions normalised.
 * @typedef {{
 *   world: Element,
 *   field?: Element,
 *   animal: HTMLElement,
 *   bed: { anchorX: number, ground: number, screenY: number, scale: number },
 *   ground: (done: number) => number,
 *   anchors: () => SceneAnchors,
 *   timing: SceneTiming,
 *   beats: SceneBeat[],
 *   asleepText: string,
 *   night: string,
 *   place: (done: number) => void,
 *   arrive: (done: number, progress: number) => void,
 *   step: (done: number, time: number) => void,
 *   rest: (done: number, progress: number) => void,
 *   settle: (progress: number) => void
 * }} SceneStory
 *
 * @typedef {{
 *   element: HTMLElement,
 *   arrive: (callback?: () => void) => void,
 *   step: (callback?: () => void) => void,
 *   fallAsleep: (callback?: () => void) => void,
 *   stir: () => void,
 *   destroy: () => void,
 *   timeline: SceneTimeline,
 *   beats: SceneBeat[],
 *   draw: (frame: SceneFrame) => void,
 *   seek: (time: number) => void,
 *   playFrom: (time: number, rate: number, onTime: (time: number) => void) => void,
 *   guides: (show: boolean) => void
 * }} ScenePlayer
 */
(function (window, document) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('scene.html');

	/** @type {SceneMotion} */
	var motion = BS.scene.motion;
	var stageWidth = BS.scene.width;
	var stageHeight = BS.scene.height;
	var stirMs = 1500;
	// How long the picture takes to darken and the sound to fade.
	var dimMs = 20000;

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
	 * @returns {ScenePlayer}
	 *   The episode page calls arrive, step and fallAsleep in sequence.
	 *   The demo uses playFrom and seek on the same timeline. draw and
	 *   seek pause playback and leave the episode count alone.
	 */
	BS.components.scene = function (options) {
		var view = BS.templates.clone('scene');
		var element = /** @type {HTMLElement} */ (view.element);
		var caption = /** @type {HTMLElement} */ (view.refs.caption);
		var total = Math.max(options.total, 1);
		var done = Math.min(Math.max(options.done, 0), total);
		/** @type {Object<string,(total: number) => SceneStory>} */
		var drawings = { puffin: BS.scene.flying, fish: BS.scene.eating, lamb: BS.scene.jumping };
		var drawing = (
			Object.prototype.hasOwnProperty.call(drawings, options.scene)
				? drawings[options.scene]
				: drawings.puffin
		)(total);

		/** @type {(steps: number) => void} */
		var setSky = BS.scene.landscape(view.refs.landscape, view.refs.shade, total);
		var timing = drawing.timing;
		/** @type {SceneTimeline} */
		var timeline = BS.scene.timeline(total, timing);
		var lastDone = -1;
		var lastAction = '';
		var guides = false;
		// What runs now: a movement or a pause. Only one at a time.
		/** @type {number | undefined} */
		var timer;
		/** @type {number | undefined} */
		var frameRequest;
		/** @type {number | undefined} */
		var stirTimer;
		/** @type {number | undefined} */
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

		function stop() {
			window.clearTimeout(timer);
			if (frameRequest !== undefined) {
				window.cancelAnimationFrame(frameRequest);
				frameRequest = undefined;
			}
		}

		/**
		 * The camera holds one horizontal anchor and frames a ground line at
		 * the chosen height. Home and animal straddle the tint so both layers
		 * receive the same transform. The distant hills stay still.
		 * @param {number} progress
		 */
		function camera(progress) {
			var bed = drawing.bed;
			var t = motion.ease(motion.part(progress, 0, 0.88));
			motion.moveTo(
				view.refs.camera,
				t * (bed.anchorX * (1 - bed.scale)),
				t * (bed.screenY - bed.ground * bed.scale),
				1 + t * (bed.scale - 1)
			);
			view.refs.scenery.style.transform = view.refs.camera.style.transform;
		}

		function showGuides() {
			var points = drawing.anchors();
			/** @param {HTMLElement} ref @param {ScenePoint} point */
			function mark(ref, point) {
				motion.moveTo(ref, point.x, point.y);
			}
			mark(view.refs.origin, points.origin);
			mark(view.refs.joint, points.joint);
			mark(view.refs.eye, points.eye);
			mark(view.refs.contact, points.contact);
			view.refs.hind.hidden = !points.hind;
			if (points.hind) mark(view.refs.hind, points.hind);
			motion.moveTo(view.refs.ground, 0, drawing.ground(lastDone));
		}

		/**
		 * Each action can be entered anywhere. Restore the starting layout
		 * only on a change of action or count, never between its frames.
		 * @param {SceneFrame} frame
		 */
		function render(frame) {
			var action = frame.action;
			var count = frame.done;
			var time = frame.time;

			if (lastDone !== count || lastAction !== action) {
				drawing.place(count);
				setSky(count);
				if (lastAction === 'settle') {
					view.refs.camera.style.transform = '';
					view.refs.scenery.style.transform = '';
					element.classList.remove('scene-eyes-shut');
					element.classList.remove('scene-asleep');
				}
				setCaption(action === 'rest' && total - count === 1 ? 'Seinasti parturin' : '');
				lastAction = action;
				lastDone = count;
			}
			if (action === 'arrive') {
				drawing.arrive(count, time / timeline.arrive);
			} else if (action === 'step') {
				drawing.step(count, time);
				setSky(count + motion.ease(time / timing.step));
			} else if (action === 'rest') {
				drawing.rest(count, time / (count === total ? timing.home : timing.rest));
			} else if (action === 'settle') {
				var progress = time / timeline.settle;
				var asleep = progress === 1;
				camera(progress);
				drawing.settle(progress);
				element.classList.toggle(
					'scene-eyes-shut',
					(progress > 0.26 && progress < 0.41) || progress > 0.63
				);
				element.classList.toggle('scene-asleep', asleep);
				setCaption(asleep ? drawing.asleepText : '');
			}
			if (guides) showGuides();
		}

		/**
		 * @param {string} text hides the caption when empty
		 */
		function setCaption(text) {
			if (caption.textContent === text) return;
			caption.textContent = text;
			caption.hidden = !text;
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

		function silence() {
			endStir();
			window.clearTimeout(dimTimer);
			// Seeking out of a dimmed scene restores daylight immediately.
			view.refs.dark.style.transitionDuration = '0s';
			element.classList.remove('scene-dimmed');
			if (sound) {
				sound.stop();
				sound = null;
			}
		}

		/**
		 * Inspect a still frame without advancing the trip or starting sound.
		 * @param {SceneFrame} frame
		 */
		function draw(frame) {
			stop();
			silence();
			element.classList.add('scene-frozen');
			// At the boundary the next resting pose owns the step markers.
			if (frame.action === 'step' && frame.time >= timing.step) {
				render({ action: 'rest', done: frame.done + 1, time: 0 });
			} else {
				render(frame);
			}
		}

		/**
		 * One elapsed clock for both full trips and individual interludes.
		 * Use a timer for completion, even if the TV misses the final frame.
		 * @param {number} from
		 * @param {number} to
		 * @param {number} rate
		 * @param {(time: number) => void} show
		 * @param {(() => void)=} callback
		 */
		function play(from, to, rate, show, callback) {
			stop();
			element.classList.remove('scene-frozen');
			fit();
			var speed = rate * BS.components.scene.speed;
			var started = window.performance.now();

			if (from === to) {
				show(to);
				if (callback) callback();
				return;
			}

			function tick() {
				var time = from + (window.performance.now() - started) * speed;
				if (time < to) {
					show(time);
					frameRequest = window.requestAnimationFrame(tick);
				}
			}
			tick();
			timer = window.setTimeout(
				function () {
					stop();
					show(to);
					if (callback) callback();
				},
				(to - from) / speed
			);
		}

		/** @param {number} time */
		function showTime(time) {
			render(timeline.at(time));
		}

		/**
		 * Preparing audio can take a few frames on first use. Do it during
		 * the still pose at home, before starting the clock for the zoom.
		 * @param {number} time
		 * @param {number} rate
		 * @param {(time: number) => void} show
		 * @param {(() => void)=} callback
		 */
		function bedtime(time, rate, show, callback) {
			sound = sound || BS.sleepSound.start(drawing.night);
			play(time, timeline.duration, rate, show, function () {
				sleep(0);
				if (callback) callback();
			});
		}

		/**
		 * @param {number} time
		 * @param {number} rate
		 * @param {(time: number) => void} onTime
		 */
		function playFrom(time, rate, onTime) {
			silence();
			/** @param {number} position */
			function show(position) {
				showTime(position);
				onTime(position);
			}
			if (time >= timeline.bedtime) {
				bedtime(time, rate, show);
			} else {
				play(time, timeline.bedtime, rate, show, function () {
					bedtime(timeline.bedtime, rate, show);
				});
			}
		}

		if (drawing.field) {
			BS.dom.replace(view.refs.field, drawing.field);
		}
		BS.dom.replace(view.refs.world, drawing.world);
		BS.dom.replace(view.refs.animal, drawing.animal);

		render(
			done === total ? timeline.at(timeline.duration) : { action: 'hold', done: done, time: 0 }
		);
		// Browsers with both names of an event send an element only the
		// unprefixed one.
		element.addEventListener('animationstart', onBreath);
		element.addEventListener('webkitAnimationStart', onBreath);
		element.addEventListener('animationiteration', onBreath);
		element.addEventListener('webkitAnimationIteration', onBreath);
		if (done === total) {
			sleep(options.asleepMs || 0);
		}
		// OK on a remote with a pointer is a click, not a key press.
		element.onclick = stir;

		// Fullscreen changes the size, and may do so without a resize.
		window.addEventListener('resize', fit);
		document.addEventListener('fullscreenchange', fit);
		document.addEventListener('webkitfullscreenchange', fit);
		// By the next frame the caller has put the element in the page.
		var fitRequest = window.requestAnimationFrame(fit);

		return {
			element: element,
			timeline: timeline,
			beats: drawing.beats.map(function (beat) {
				return { label: beat.label, time: timing.hold + beat.time };
			}),
			draw: draw,
			playFrom: playFrom,
			seek: function (time) {
				draw(timeline.at(Math.min(timeline.duration, Math.max(0, time))));
			},
			guides: function (show) {
				guides = show;
				view.refs.guides.hidden = !show;
				if (show) showGuides();
			},
			arrive: function (callback) {
				play(
					0,
					timeline.start(0),
					1,
					function (time) {
						if (time < timeline.arrive) render({ action: 'arrive', done: done, time: time });
						else render({ action: 'rest', done: done, time: time - timeline.arrive });
					},
					callback
				);
			},
			step: function (callback) {
				var end = done + 1 === total ? timeline.bedtime : timeline.start(done + 1);
				play(
					timeline.start(done),
					end,
					1,
					function (time) {
						if (time === end) {
							done += 1;
							render({
								action: 'rest',
								done: done,
								time: done === total ? timing.home : timing.rest
							});
						} else showTime(time);
					},
					callback
				);
			},
			fallAsleep: function (callback) {
				bedtime(timeline.bedtime, 1, showTime, callback);
			},
			stir: stir,
			destroy: function () {
				stop();
				window.cancelAnimationFrame(fitRequest);
				silence();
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
})(window, document);
