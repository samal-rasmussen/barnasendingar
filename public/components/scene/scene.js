// @ts-check

/**
 * @typedef {{ origin: ScenePoint, joint: ScenePoint, eye: ScenePoint, contact: ScenePoint, hind?: ScenePoint }} SceneAnchors
 * @typedef {{ label: string, time: number }} SceneBeat
 *
 * place sets the starting pose and props for any action. Each story
 * describes its step in milliseconds, with other actions normalised.
 * @typedef {{
 *   world?: Element,
 *   field?: Element,
 *   animal?: HTMLElement,
 *   bed: { anchorX: number, ground: number, screenY: number, scale: number },
 *   ground: (done: number) => number,
 *   anchors: () => SceneAnchors,
 *   timing: SceneTiming,
 *   beats: SceneBeat[],
 *   cues: SceneCues,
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
 *   arrive: (callback?: () => void, onQuiet?: () => void) => void,
 *   step: (callback?: () => void, onQuiet?: () => void) => void,
 *   fallAsleep: (callback?: () => void) => void,
 *   stir: () => void,
 *   destroy: () => void,
 *   timeline: SceneTimeline,
 *   beats: SceneBeat[],
 *   stepClip: (duration:number) => {draw:(time:number)=>void, fit:()=>void,
 *     freeze:(paused:boolean)=>void, cues:SceneCue[]},
 *   cueTimes: () => number[],
 *   mix: (animal:number,landscape:number)=>void,
 *   draw: (frame: SceneFrame) => void,
 *   seek: (time: number) => void,
 *   playFrom: (time: number, rate: number, onTime: (time: number) => void, until?:number) => void,
 *   guides: (show: boolean) => void
 * }} ScenePlayer
 * @typedef {{scene: string|undefined, total: number, done: number, asleepMs?: number, quality?:SceneQuality, svg?:boolean}} SceneOptions
 */
(function (window, document) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	BS.load('scene.html');

	var motion = BS.scene.motion;
	var stageWidth = BS.scene.width;
	var stageHeight = BS.scene.height;
	var stirMs = 1500;
	var breathMs = 4600;
	// How long the picture takes to darken and the sound to fade.
	var dimMs = 20000;

	/**
	 * The picture of an animal on its way home, one step per episode (see
	 * docs/tv-time-limit-plan.md). With every step done, the animal is asleep
	 * at home from the start. It breathes audibly at first, and after
	 * BS.components.scene.dimAfterMs asleep the sound fades and the picture
	 * darkens, for good.
	 *
	 * @param {SceneOptions} options
	 *   scene is the name of the scene, the puffin's for an unknown one, total
	 *   the steps of the whole trip and done those already taken. asleepMs is
	 *   how long the animal has slept already, with every step done.
	 *   quality samples frame intervals on the device. svg forces the
	 *   original drawing for the comparison page.
	 * @returns {ScenePlayer}
	 *   The episode page calls arrive, step and fallAsleep in sequence.
	 *   The demo uses playFrom and seek on the same timeline. draw and
	 *   seek pause playback and leave the episode count alone.
	 */
	function scene(options) {
		var view = BS.templates.clone('scene');
		var element = view.element;
		var caption = view.refs.caption;
		var total = Math.max(options.total, 1);
		var done = Math.min(Math.max(options.done, 0), total);
		/** @type {'lamb' | 'fish' | 'puffin'} */
		var name = options.scene === 'lamb' || options.scene === 'fish' ? options.scene : 'puffin';
		var choice = {
			puffin: { story: BS.scene.flying, title: 'Lundin', zX: 764, zY: 212 },
			lamb: { story: BS.scene.jumping, title: 'Lambið', zX: 301, zY: 290 },
			fish: { story: BS.scene.eating, title: 'Fiskarnir', zX: 508, zY: 305 }
		}[name];
		var quality = options.quality;
		var resolution = quality ? quality.height : 720;
		/** @type {ScenePicture|undefined} */
		var picture;
		/** @type {TemplateView<'scene-canvas'>|undefined} */
		var canvas;
		/** @type {((count:number)=>void)|undefined} */
		var setSky;

		function fallback() {
			if (picture) picture.stage.destroy();
			picture = undefined;
			if (canvas && canvas.element.parentNode)
				canvas.element.parentNode.removeChild(canvas.element);
			canvas = undefined;
			view.refs.camera.style.transform = '';
			setSky = BS.scene.landscape(view.refs.landscape, view.refs.shade, total);
			var drawing = choice.story(total);
			if (drawing.field) BS.dom.replace(view.refs.field, drawing.field);
			if (drawing.world) BS.dom.replace(view.refs.world, drawing.world);
			if (drawing.animal) BS.dom.replace(view.refs.animal, drawing.animal);
			return drawing;
		}
		function build() {
			// The comparison page also needs the original SVG performance as a baseline.
			// Pixi's standalone vendor bundle exposes an untyped global.
			if (!options.svg && /** @type {any} */ (window).PIXI) {
				try {
					canvas = BS.templates.clone('scene-canvas');
					picture = BS.scene.coast(canvas.refs.canvas, name, resolution);
					var drawing = choice.story(total, picture);
					motion.moveTo(canvas.refs.letters, choice.zX, choice.zY, 1.45);
					view.refs.landscape.appendChild(canvas.element);
					return drawing;
				} catch (error) {
					BS.logError('Could not prepare the Canvas interlude. Using SVG.', error);
				}
			}
			return fallback();
		}
		var drawing = build();
		var timing = drawing.timing;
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
		/** @type {SleepSound | null} */
		var sound = null;
		/** @type {SceneAudio | null} */
		var audio = null;
		/** @type {(time:number)=>void} */
		var atmosphere;
		var animalVolume = 1;
		var landscapeVolume = 1;
		/** @type {number | undefined} */
		var quietTimer;
		/** @type {number | undefined} */
		var fadeTimer;

		// On the LG the output is disconnected but the context is reusable.
		// A stopped scene can never start sound again on a stray key press.
		function cutAudio() {
			window.clearTimeout(quietTimer);
			window.clearTimeout(fadeTimer);
			if (sound) sound.stop();
			else if (audio) audio.stop();
			sound = null;
			audio = null;
		}

		function unlock() {
			if (audio) audio.unlock();
		}

		/** @returns {SceneAudio} */
		function listen() {
			if (!audio) {
				var session = BS.audio.open(animalVolume, landscapeVolume);
				audio = session;
				atmosphere = BS.scene.ambience(session, drawing.night, timeline.duration);
				unlock();
			}
			return audio;
		}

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
			if (sleepRequest !== undefined) window.cancelAnimationFrame(sleepRequest);
			sleepRequest = undefined;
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
			frameCamera(
				t * bed.anchorX * (1 - bed.scale),
				t * (bed.screenY - bed.ground * bed.scale),
				1 + t * (bed.scale - 1)
			);
		}

		/** @param {number} x @param {number} y @param {number} zoom */
		function frameCamera(x, y, zoom) {
			if (picture) {
				motion.moveTo(picture.world, x, y, zoom);
				motion.moveTo(picture.front, x, y, zoom);
				if (!guides) return;
			}
			motion.moveTo(view.refs.camera, x, y, zoom);
			if (!picture) view.refs.scenery.style.transform = view.refs.camera.style.transform;
		}

		/** @type {SceneFrame} */
		var currentFrame = { action: 'hold', time: 0, done: done };
		var position = 0;
		var asleepSince = 0;
		var peekSince = -1;
		/** @type {number|undefined} */
		var sleepRequest;

		// Hold the complete count before and after the action. Give the
		// smaller animals on long trips more of the screen during the move.
		var distance = 1 - BS.scene.sizeFor(Math.min(total, BS.scene.maxSteps));
		/** @param {SceneFrame} frame */
		function follow(frame) {
			var magnify;
			var y = 268;
			var step = frame.action === 'step';
			var reaction = frame.action === 'rest' && frame.done > 0 && frame.done < total;
			var t = frame.time / timing.step;
			if (!picture || !picture.actor || !(step || (reaction && name === 'lamb'))) {
				frameCamera(0, 0, 1);
				return;
			}
			var x = Math.max(0, Math.min(960, 2 * picture.actor.x - 480));
			if (name === 'lamb') {
				y = 395;
				var arcScale = 0.13 + 0.41 * distance;
				var close = 0.36 + 0.35 * distance;
				if (step) {
					var approach = motion.ease(motion.part(t, 0, 0.49));
					var landing = motion.ease(motion.part(t, 0.58, 0.42));
					magnify =
						arcScale * approach * (1 - landing) + (frame.done + 1 < total ? close * landing : 0);
				} else {
					magnify = close * (1 - motion.ease(motion.part(frame.time / timing.rest, 0.31, 0.69)));
				}
			} else if (name === 'puffin') {
				// The chick needs to stay in view while it answers the last glide.
				if (frame.done + 1 === total)
					x = Math.max(x, 960 * motion.ease(motion.part(t, 0.04, 0.45)));
				magnify = (0.036 + 0.28 * distance) * motion.pulse(t, 0, 0.5, 1);
			} else {
				x = 480;
				y = 330;
				magnify = 0.045 * motion.pulse(t, 0, 0.52, 1);
			}
			frameCamera(-x * magnify, -y * magnify, 1 + magnify);
		}

		/** @param {number} age time since reaching the final frame */
		function paint(age) {
			if (!picture) return;
			var frame = currentFrame;
			var seconds = (position + age) / 1000;
			var settled = frame.action === 'settle' ? frame.time / timeline.settle : 0;
			var asleep = settled === 1;
			var fraction = frame.action === 'step' ? motion.ease(frame.time / timing.step) : 0;
			var day = (frame.done + fraction) / total;
			var phase = (age % breathMs) / breathMs;
			var peek =
				peekSince < 0
					? 0
					: motion.pulse(
							(window.performance.now() - peekSince) * BS.components.scene.speed,
							0,
							410,
							stirMs
						);
			var blink = seconds % 5.8;
			if (frame.action !== 'settle') follow(frame);
			picture.show(
				{
					frame: frame,
					seconds: seconds,
					night: motion.ease(motion.part(day, 0.53, 0.47)),
					shut: (settled > 0.26 && settled < 0.41) || settled > 0.63,
					breath: asleep
						? motion.pulse(phase, 0, 0.39, 0.85)
						: 0.34 * motion.pulse((seconds % 3) / 3, 0, 0.45, 1) * (1 - settled),
					peek: peek,
					blink: motion.pulse(blink, 0.79, 0.88, 1.03) + motion.pulse(blink, 4.07, 4.16, 4.27)
				},
				day
			);
			if (guides) showGuides();
		}

		// Bedtime has no more story frames. Keep the same clock for the visible
		// inhale and its sound. After dimming only a remote press needs any frames.
		var dimEnds = 0;
		var lastBreath = -1;
		var lastPaint = -1;
		function sleeping() {
			if (!picture) return;
			var now = window.performance.now();
			var dark = element.classList.contains('scene-dimmed') && now >= dimEnds;
			var age = now - asleepSince;
			if (now - lastPaint >= 45 || lastPaint < 0) {
				var breath = Math.floor(age / breathMs);
				if (!dark && sound && breath !== lastBreath) sound.breathe();
				lastBreath = breath;
				repaint(age);
				if (!picture) return;
				lastPaint = now;
			}
			if ((!dark && sound) || peekSince >= 0) sleepRequest = window.requestAnimationFrame(sleeping);
			else sleepRequest = undefined;
		}

		/** @param {number} age */
		function repaint(age) {
			try {
				paint(age);
			} catch (error) {
				recover(error);
			}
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

		/** @param {SceneFrame} frame */
		function frameTime(frame) {
			if (frame.action === 'arrive') return frame.time;
			if (frame.action === 'settle') return timeline.bedtime + frame.time;
			if (frame.action === 'rest')
				return (
					(frame.done
						? timeline.start(frame.done - 1) + timeline.hold + timing.step
						: timeline.arrive) + frame.time
				);
			return (
				timeline.start(frame.done) + (frame.action === 'step' ? timeline.hold : 0) + frame.time
			);
		}

		/**
		 * Each action can be entered anywhere. Restore the starting layout
		 * only on a change of action or count, never between its frames.
		 * @param {SceneFrame} frame
		 * @param {number=} at
		 */
		function render(frame, at) {
			currentFrame = frame;
			position = at === undefined ? frameTime(frame) : at;
			if (!picture) {
				pose(frame);
				return;
			}
			try {
				if (quality) picture.stage.resize(resolution);
				pose(frame);
				paint(0);
			} catch (error) {
				recover(error);
			}
		}

		/** @param {unknown} error */
		function recover(error) {
			BS.logError('Could not draw the Canvas interlude. Using SVG.', error);
			drawing = fallback();
			lastDone = -1;
			pose(currentFrame);
		}

		/** @param {SceneFrame} frame */
		function pose(frame) {
			var action = frame.action;
			var count = frame.done;
			var time = frame.time;
			if (lastDone !== count || lastAction !== action) {
				drawing.place(count);
				if (setSky) setSky(count);
				if (canvas && count !== lastDone)
					canvas.refs.canvas.setAttribute(
						'aria-label',
						choice.title + ' · ' + count + ' av ' + total
					);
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
				drawing.arrive(count, motion.between(time, timeline.opening, timeline.arrive));
			} else if (action === 'step') {
				drawing.step(count, time);
				if (setSky) setSky(count + motion.ease(time / timing.step));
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
			if (!picture && guides) showGuides();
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
			sound = sound || BS.sleepSound.start(drawing.night, listen());
			dimTimer = window.setTimeout(dim, dimAfterMs - asleepMs);
			if (picture) {
				asleepSince = window.performance.now();
				lastBreath = lastPaint = -1;
				sleeping();
			}
		}

		function dim() {
			var seconds = dimMs / BS.components.scene.speed / 1000;
			dimEnds = window.performance.now() + seconds * 1000;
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
			if (peekSince >= 0) {
				peekSince = -1;
				repaint(sound ? Math.max(0, window.performance.now() - asleepSince) : 0);
			}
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
			if (picture) {
				peekSince = window.performance.now();
				if (sleepRequest === undefined) {
					asleepSince = peekSince;
					sleeping();
				}
			}
			stirTimer = window.setTimeout(endStir, stirMs / BS.components.scene.speed);
		}

		function silence() {
			endStir();
			window.clearTimeout(dimTimer);
			// Seeking out of a dimmed scene restores daylight immediately.
			view.refs.dark.style.transitionDuration = '0s';
			element.classList.remove('scene-dimmed');
			cutAudio();
		}

		/**
		 * Inspect a still frame without advancing the trip or starting sound.
		 * @param {SceneFrame} frame
		 * @param {number=} at
		 */
		function draw(frame, at) {
			stop();
			silence();
			element.classList.add('scene-frozen');
			// At the boundary the next resting pose owns the step markers.
			if (frame.action === 'step' && frame.time >= timing.step) {
				render({ action: 'rest', done: frame.done + 1, time: 0 });
			} else {
				render(frame, at);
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
		 * @param {(() => void)=} onQuiet load a waiting episode during the quiet rest
		 */
		function play(from, to, rate, show, callback, onQuiet) {
			stop();
			element.classList.remove('scene-frozen');
			fit();
			var speed = rate * BS.components.scene.speed;
			if (from === to) {
				show(to);
				if (callback) callback();
				return;
			}

			var session = listen();
			var cues = BS.scene.score(drawing, timeline, total, from, to);
			var playSounds = BS.scene.track(session, cues, drawing.night, speed);
			// Samsung stalls if sound overlaps the waiting video. Use the
			// reaction after landing to fade, disconnect, then load. A skipped
			// frame or a blocked audio clock must never hold up the player.
			function quiet() {
				if (!onQuiet) return;
				var load = onQuiet;
				onQuiet = undefined;
				cutAudio();
				load();
			}
			if (onQuiet) {
				// Keep the landscape audible through the reaction, then fade
				// gently. Reserve only the last second for silence and buffering.
				var fadeMs = 1000;
				var fadeAt = to - from - 1000 - fadeMs;
				// Leave a short gap after disconnecting before attaching HLS.
				var loadAt = fadeAt + fadeMs + 100;
				fadeTimer = window.setTimeout(function () {
					session.fadeOut(fadeMs / speed / 1000);
				}, fadeAt / speed);
				quietTimer = window.setTimeout(quiet, loadAt / speed);
			}
			var measure = picture && speed === 1 && from < timeline.bedtime ? quality : undefined;
			if (measure) measure.begin();
			var started = window.performance.now();
			function tick() {
				var now = window.performance.now();
				var time = from + (now - started) * speed;
				if (time < to) {
					if (audio === session) {
						// Once the stream starts loading, its work says little about the canvas.
						if (picture && measure) resolution = measure.sample(now);
						playSounds(time);
						atmosphere(time);
					}
					show(time);
					frameRequest = window.requestAnimationFrame(tick);
				}
			}
			tick();
			timer = window.setTimeout(
				function () {
					stop();
					quiet();
					if (measure && picture) measure.finish();
					show(to);
					if (callback) callback();
				},
				(to - from) / speed
			);
		}

		/** @param {number} time */
		function showTime(time) {
			render(timeline.at(time), time);
		}

		/**
		 * The last step, the zoom and the breaths share the same audio output.
		 * @param {number} time
		 * @param {number} rate
		 * @param {(time: number) => void} show
		 * @param {(() => void)=} callback
		 */
		function bedtime(time, rate, show, callback) {
			sound = sound || BS.sleepSound.start(drawing.night, listen());
			play(time, timeline.duration, rate, show, function () {
				sleep(0);
				if (callback) callback();
			});
		}

		/**
		 * @param {number} time
		 * @param {number} rate
		 * @param {(time: number) => void} onTime
		 * @param {number=} until optional end of a single action in the demo
		 */
		function playFrom(time, rate, onTime, until) {
			silence();
			/** @param {number} position */
			function show(position) {
				showTime(position);
				onTime(position);
			}
			if (until !== undefined) {
				play(time, until, rate, show, function () {
					draw(timeline.at(until), until);
				});
			} else if (time >= timeline.bedtime) {
				bedtime(time, rate, show);
			} else {
				play(time, timeline.bedtime, rate, show, function () {
					bedtime(timeline.bedtime, rate, show);
				});
			}
		}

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

		// The browser can hold audio until a remote key or a pointer click.
		document.addEventListener('keydown', unlock);
		document.addEventListener('click', unlock);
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
				return { label: beat.label, time: timeline.hold + beat.time };
			}),
			// Let the benchmark drive this step with its own clock and audio.
			// Seeking each frame would stop the landscape's CSS animations.
			stepClip: function (duration) {
				var start = timeline.start(done);
				var cues = BS.scene.score(drawing, timeline, total, start, start + duration);
				cues.forEach(function (cue) {
					cue.time -= start;
				});
				return {
					cues: cues,
					fit: fit,
					freeze: function (paused) {
						element.classList.toggle('scene-frozen', paused);
					},
					draw: function (time) {
						showTime(start + time);
					}
				};
			},
			cueTimes: function () {
				return BS.scene.score(drawing, timeline, total, 0, timeline.duration).map(function (cue) {
					return cue.time;
				});
			},
			mix: function (animal, landscape) {
				animalVolume = animal;
				landscapeVolume = landscape;
				if (audio) audio.mix(animal, landscape);
			},
			draw: draw,
			playFrom: playFrom,
			seek: function (time) {
				var at = Math.min(timeline.duration, Math.max(0, time));
				draw(timeline.at(at), at);
			},
			guides: function (show) {
				guides = show;
				view.refs.guides.hidden = !show;
				if (show) {
					if (picture) {
						if (currentFrame.action === 'settle') camera(currentFrame.time / timeline.settle);
						repaint(0);
					} else showGuides();
				}
			},
			arrive: function (callback, onQuiet) {
				play(
					0,
					timeline.start(0),
					1,
					function (time) {
						if (time < timeline.arrive) render({ action: 'arrive', done: done, time: time });
						else render({ action: 'rest', done: done, time: time - timeline.arrive });
					},
					callback,
					onQuiet
				);
			},
			step: function (callback, onQuiet) {
				var end = done + 1 === total ? timeline.bedtime : timeline.start(done + 1);
				play(
					timeline.start(done),
					end,
					1,
					function (time) {
						if (time === end) {
							done += 1;
							render(
								{
									action: 'rest',
									done: done,
									time: done === total ? timing.home : timing.rest
								},
								time
							);
						} else showTime(time);
					},
					callback,
					onQuiet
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
				if (picture) picture.stage.destroy();
				picture = undefined;
				element.onclick = null;
				document.removeEventListener('keydown', unlock);
				document.removeEventListener('click', unlock);
				window.removeEventListener('resize', fit);
				document.removeEventListener('fullscreenchange', fit);
				document.removeEventListener('webkitfullscreenchange', fit);
			}
		};
	}

	// Every movement and pause is this many times faster. Tests raise it.
	scene.speed = 1;

	// How long the animal sleeps before the picture darkens and the sound
	// fades. In real time, whatever the speed. Tests shorten it.
	scene.dimAfterMs = 3 * 60 * 1000;
	BS.components.scene = scene;
})(window, document);
