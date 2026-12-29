// @ts-check

/**
 * @typedef {{
 *   element: HTMLElement,
 *   arrive: (callback?: () => void, onQuiet?: () => void) => void,
 *   step: (callback?: () => void, onQuiet?: () => void) => void,
 *   fallAsleep: (callback?: () => void) => void,
 *   stir: () => void,
 *   destroy: () => void,
 *   timeline: SceneTimeline,
 *   beats: SceneBeat[],
 *   cueTimes: () => number[],
 *   mix: (animal:number,landscape:number)=>void,
 *   draw: (frame: SceneFrame) => void,
 *   seek: (time: number) => void,
 *   playFrom: (time: number, rate: number, onTime: (time: number) => void, until?:number) => void,
 *   guides: (show: boolean) => void
 * }} ScenePlayer
 * @typedef {{scene: string|undefined, scenery?:Scenery, art?:TripArt, arriving?:boolean, total: number, done: number, asleepMs?: number, quality?:SceneQuality,
 *   benchmark?:{height:number,begin:()=>void,sample:(ms:number)=>void}}} SceneOptions
 */
(function (window, document) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;
	var h = BS.html;

	var motion = BS.scene.motion;
	var stageWidth = BS.scene.width;
	var stageHeight = BS.scene.height;
	var stirMs = 1500;
	var breathMs = BS.scene.breathMs;
	// How long the picture takes to darken and the sound to fade.
	var dimMs = 20000;

	/**
	 * The picture of an animal on its way home, one step per episode (see
	 * docs/viewing-limits.md). With every step done, the animal is asleep
	 * at home from the start. It breathes audibly at first, and after
	 * BS.components.scene.dimAfterMs asleep the sound fades and the picture
	 * darkens, for good.
	 *
	 * @param {SceneOptions} options
	 *   scene is the name of the scene, the puffin's for an unknown one, total
	 *   the steps of the whole trip and done those already taken. asleepMs is
	 *   how long the animal has slept already, with every step done.
	 *   quality samples frame intervals on the device.
	 * @returns {ScenePlayer}
	 *   The episode page calls arrive, step and fallAsleep in sequence.
	 *   The demo uses playFrom and seek on the same timeline. draw and
	 *   seek pause playback and leave the episode count alone.
	 */
	function scene(options) {
		var scope = BS.createScope();
		var canvas = h.canvas({ role: 'img' });
		var failure = h.p(
			{ className: 'scene-error panel', role: 'status', hidden: true },
			'Kundi ikki vísa myndina.'
		);
		var element = h.div({ className: 'scene' }, canvas, failure);
		var total = Math.max(options.total, 1);
		var done = Math.min(Math.max(options.done, 0), total);
		var stories = BS.scene.stories;
		var definition = stories[options.scene || ''] || stories.puffin;
		var timing = definition.timing;
		var timeline = BS.scene.timeline(total, timing);
		var benchmark = options.benchmark;
		var quality = benchmark ? undefined : options.quality;
		var resolution = benchmark ? benchmark.height : quality ? quality.height : 720;
		/** @type {PixiStage|undefined} */
		var stage;
		/** @type {SceneStory|undefined} */
		var story;
		/** @type {SceneDraw|undefined} */
		var drawFrame;
		var guides = false;
		var label = '';

		// What runs now: a movement or a pause. Only one at a time.
		/** @type {number | undefined} */
		var timer;
		/** @type {((elapsedMS: number) => void) | undefined} */
		var advance;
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
			window.clearTimeout(fadeTimer);
			if (sound) sound.stop();
			else if (audio) audio.stop();
			sound = null;
			audio = null;
		}

		function releaseStage() {
			advance = undefined;
			if (stage) stage.destroy();
			stage = undefined;
			story = undefined;
			drawFrame = undefined;
		}

		// Stop the sound and drawing, but keep the handoff and completion
		// timers. A drawing error must never block an episode or undo bedtime.
		/** @param {unknown} error */
		function failed(error) {
			if (options.art) options.art.sources = undefined;
			BS.logError('Could not draw the PixiJS interlude.', error);
			cutAudio();
			releaseStage();
			canvas.hidden = true;
			failure.hidden = false;
		}

		function unlock() {
			if (audio) audio.unlock();
		}

		/** @returns {SceneAudio} */
		function listen() {
			if (!audio) {
				var session = BS.audio.open(animalVolume, landscapeVolume);
				audio = session;
				atmosphere = BS.scene.ambience(session, definition.night, timeline.duration);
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
				canvas.style.width = stageWidth * scale + 'px';
				canvas.style.height = stageHeight * scale + 'px';
			}
		}

		function stop() {
			window.clearTimeout(timer);
			if (stage) stage.app.stop();
			advance = undefined;
		}

		/** @type {SceneFrame} */
		var currentFrame = { action: 'hold', time: 0, done: done };
		var position = 0,
			asleepSince = 0,
			peekSince = -1,
			dimStart = -1,
			dimDuration = 0;
		var lastBreath = -1,
			lastPaint = -1;

		/** @param {number} now */
		function darkness(now) {
			return dimStart < 0
				? 0
				: dimDuration === 0
					? 0.82
					: 0.82 * motion.part(now, dimStart, dimDuration);
		}

		/** @param {number} now @param {number} age */
		function repaint(now, age) {
			if (!stage || !drawFrame) return;
			var peek =
				peekSince < 0
					? 0
					: motion.pulse((now - peekSince) * BS.components.scene.speed, 0, 410, stirMs);
			try {
				stage.resize(resolution);
				var caption = drawFrame(currentFrame, position, age, peek, darkness(now), guides);
				var next =
					definition.title +
					' · ' +
					currentFrame.done +
					' av ' +
					total +
					(caption ? ' · ' + caption : '');
				if (next !== label) {
					label = next;
					canvas.setAttribute('aria-label', label);
				}
			} catch (error) {
				failed(error);
			}
		}

		// The same clock drives the visible inhale, letters and sound. Stop
		// requesting frames after dimming until a remote press wakes one eye.
		function sleeping() {
			if (!stage) return;
			var now = window.performance.now();
			var dark = dimStart >= 0 && now >= dimStart + dimDuration;
			var age = now - asleepSince;
			if (now - lastPaint >= 45 || lastPaint < 0 || dark) {
				var breath = Math.floor(age / breathMs);
				if (!dark && sound && breath !== lastBreath) sound.breathe();
				lastBreath = breath;
				repaint(now, age);
				// Sleep deliberately skips ticks. Count only paints in the benchmark.
				if (benchmark && lastPaint >= 0) benchmark.sample(now - lastPaint);
				lastPaint = now;
			}
			if (stage && (dark || !sound) && peekSince < 0) stage.app.stop();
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
		 * @param {SceneFrame} frame
		 * @param {number=} at
		 */
		function render(frame, at) {
			currentFrame = frame;
			position = at === undefined ? frameTime(frame) : at;
			repaint(window.performance.now(), 0);
		}

		/** @param {number} asleepMs */
		function sleep(asleepMs) {
			if (!stage) return;
			var delay = BS.components.scene.dimAfterMs - asleepMs;
			asleepSince = window.performance.now();
			lastBreath = lastPaint = -1;
			if (delay <= 0) {
				dimStart = asleepSince;
				dimDuration = 0;
				repaint(asleepSince, 0);
				return;
			}
			sound = sound || BS.sleepSound.start(definition.night, listen());
			dimTimer = window.setTimeout(dim, delay);
			stage.app.start();
			sleeping();
		}

		function dim() {
			dimStart = window.performance.now();
			dimDuration = dimMs / BS.components.scene.speed;
			if (sound) sound.fadeOut(dimDuration / 1000);
		}

		function endStir() {
			stirTimer = undefined;
			peekSince = -1;
			var now = window.performance.now();
			repaint(now, now - asleepSince);
		}

		function stir() {
			if (
				!stage ||
				stirTimer !== undefined ||
				currentFrame.action !== 'settle' ||
				currentFrame.time !== timeline.settle
			)
				return;
			if (sound) sound.unlock();
			peekSince = window.performance.now();
			if (!stage.app.ticker.started) {
				asleepSince = peekSince;
				stage.app.start();
				sleeping();
			}
			stirTimer = window.setTimeout(endStir, stirMs / BS.components.scene.speed);
		}

		function silence() {
			window.clearTimeout(stirTimer);
			stirTimer = undefined;
			peekSince = dimStart = -1;
			window.clearTimeout(dimTimer);
			window.clearTimeout(quietTimer);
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
			fit();
			var speed = rate * BS.components.scene.speed;
			if (!stage || !story || from === to) {
				if (onQuiet) {
					cutAudio();
					onQuiet();
				}
				show(to);
				if (callback) callback();
				return;
			}

			var session = listen();
			var cues = BS.scene.score(story, timeline, total, from, to);
			var playSounds = BS.scene.track(session, cues, speed);
			// Samsung stalls if sound overlaps the waiting video. Use the
			// reaction after landing to fade, disconnect, then load. A skipped
			// frame or a blocked audio clock must never hold up the player.
			function quiet() {
				if (!onQuiet) return;
				var load = onQuiet;
				onQuiet = undefined;
				window.clearTimeout(quietTimer);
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
			var measure = speed === 1 && from < timeline.bedtime ? quality : undefined;
			var startHeight = canvas.height;
			if (measure) measure.begin();
			if (benchmark) benchmark.begin();
			var elapsed = 0;
			advance = function (elapsedMS) {
				elapsed += elapsedMS;
				var time = from + elapsed * speed;
				if (time < to) {
					if (audio === session) {
						// Once the stream starts loading, its work says little about the canvas.
						if (benchmark && elapsedMS > 0) benchmark.sample(elapsedMS);
						if (measure && elapsedMS > 0) resolution = measure.sample(elapsedMS);
						playSounds(time);
						atmosphere(time);
					}
					show(time);
				}
			};
			timer = window.setTimeout(
				function () {
					stop();
					quiet();
					if (measure && stage) {
						// A promotion applies only to the next stage. Report the actual
						// canvas before the episode callback can destroy it.
						measure.finish({
							scene: options.scene && stories[options.scene] ? options.scene : 'puffin',
							step: from === 0 ? 0 : done + 1,
							total: total,
							start_height: startHeight,
							end_height: canvas.height
						});
					}
					show(to);
					if (callback) callback();
				},
				(to - from) / speed
			);
			stage.app.start();
			advance(0);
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
			if (stage) sound = sound || BS.sleepSound.start(definition.night, listen());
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

		try {
			stage = BS.scene.stage(canvas, resolution, options.art);
			story = definition.build(total, stage, options.scenery || { background: 1, flowers: 1 });
			drawFrame = BS.scene.direct(stage, definition, story, timeline, total);
			stage.app.ticker.add(function () {
				// Pixi caps deltaTime on slow frames. Keep the actual interval
				// for quality decisions and to stay with the audio clock.
				if (advance && stage) advance(stage.app.ticker.elapsedMS);
				else sleeping();
			});
		} catch (error) {
			failed(error);
		}
		if (done === total) {
			showTime(timeline.duration);
			sleep(options.asleepMs || 0);
		} else {
			render({ action: options.arriving ? 'arrive' : 'hold', done: done, time: 0 });
		}
		// OK on a remote with a pointer is a click, not a key press.
		element.onclick = stir;

		// The browser can hold audio until a remote key or a pointer click.
		scope.listen(document, 'keydown', unlock);
		scope.listen(document, 'click', unlock);
		// Fullscreen changes the size, and may do so without a resize.
		scope.listen(window, 'resize', fit);
		scope.listen(document, 'fullscreenchange', fit);
		scope.listen(document, 'webkitfullscreenchange', fit);
		// By the next frame the caller has put the element in the page.
		var fitRequest = window.requestAnimationFrame(fit);

		return {
			element: element,
			timeline: timeline,
			beats: definition.beats.map(function (beat) {
				return { label: beat.label, time: timeline.hold + beat.time };
			}),
			cueTimes: function () {
				if (!story) return [];
				return BS.scene.score(story, timeline, total, 0, timeline.duration).map(function (cue) {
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
				var now = window.performance.now();
				repaint(now, stage && stage.app.ticker.started && !advance ? now - asleepSince : 0);
			},
			arrive: function (callback, onQuiet) {
				play(
					0,
					timeline.start(0),
					1,
					function (time) {
						if (time === 0 && position === 0 && currentFrame.action === 'arrive') return;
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
						} else if (time !== position || currentFrame.action !== 'hold') {
							// A fresh stage already shows this exact opening pose.
							// Keep the first audio tick without painting it twice.
							showTime(time);
						}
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
				releaseStage();
				element.onclick = null;
				scope.destroy();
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
