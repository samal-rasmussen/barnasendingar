// @ts-check
/**
 * @typedef {{ready:number, launch:number, apex:number, landing:number, call:number}} LeapBeats
 * @typedef {{element:HTMLElement, beats:LeapBeats, cues:SceneCue[], fit?:()=>void,
 * freeze?:(paused:boolean)=>void, draw:(time:number)=>void, destroy:()=>void}} LeapStage
 * @typedef {{element:HTMLElement, duration:number, beats:LeapBeats, fit?:()=>void, draw:(time:number)=>void,
 * play:(from:number,onFrame:(time:number)=>void)=>void, pause:()=>void,
 * sound:(on:boolean)=>void,destroy:()=>void}} LeapPlayer
 */

/**
 * A single clock feeds all renderers. Replay keeps the paintings
 * and GPU textures warm, but starts a new score with no old cues.
 * @callback LeapFactory
 * @param {{mode:string,height:number,sound:boolean,onLost:()=>void,onRenderError?:()=>void}} options
 * @returns {LeapPlayer}
 */
(function (window, document) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;
	var duration = 10500;

	/** @param {Paint} paint @param {number} scale */
	function story(paint, scale) {
		var hills = BS.scene.pasture(paint);
		var lamb = BS.scene.springLamb(BS.scene.paint(scale * 1.5));
		var wing = paint(29, 36, 3, 29, function (b) {
			b.path('M0-1Q3-30 22-26Q30-21 15-10Q24-3 13 2Q7 6 0-1Z', '#ff9d24', '#8c3c39', 2);
			b.path('M3-5Q12-26 20-23Q16-13 3-5', '#fff593');
			b.dot(12, -5, 3, 3, '#ffe891');
		});
		var leaf = paint(22, 12, 11, 6, function (b) {
			b.path('M-10 5Q-4-9 10-4Q5 4-10 5', '#588339');
		});
		var seed = paint(13, 13, 6, 6, function (b) {
			b.dot(0, 0, 5, 5, '#fff1a0');
		});
		/** @param {Stamp} put @param {number} time */
		return function (put, time) {
			var t = time / 1000;
			var pan =
				92 * m.ease(m.between(t, 1.54, 3.75)) +
				231 * m.ease(m.between(t, 4.51, 6.87)) +
				155 * m.ease(m.between(t, 6.97, 9.48));
			var zoom = 1 + 0.07 * m.pulse(t, 2.8, 4.24, 5.24) + 0.19 * m.ease(m.between(t, 6.55, 9.6));
			hills.behind(put, t, pan, zoom);
			var nose = lamb(put, time, pan, zoom);
			// Grass kicked up at takeoff, then a second spray on landing.
			var landing = t > 6;
			var scatter = m.part(t, landing ? 6.05 : 4.35, 0.76);
			if (scatter > 0 && scatter < 1) {
				for (var i = 0; i < 17; i++) {
					var side = i % 2 ? 1 : -1;
					var x = (landing ? 845 : 435) + side * (42 + scatter * (i * 6 + 24));
					var y = 127 - 4 * scatter * (1 - scatter) * (25 + (i % 5) * 14);
					put(
						i % 3 ? leaf : seed,
						480 + (x - 480 - pan) * zoom,
						310 + y * zoom,
						0.45 + (i % 4) * 0.18,
						side * (61 * i + 315 * scatter),
						1 - scatter * scatter
					);
				}
			}
			// A meadow butterfly leads the way, then comes back to the lamb.
			var away = m.ease(m.between(t, 1.4, 5.3));
			var perch = m.ease(m.between(t, 7.65, 9.07));
			var bx = 366 + 509 * away - 158 * m.ease(m.between(t, 5.93, 8.7)) + 18 * Math.sin(3 * t);
			var by =
				247 -
				143 * away +
				73 * m.ease(m.between(t, 5.5, 7.6)) +
				31 * Math.cos(t * 2.75) +
				8 * Math.sin(8 * t);
			bx += (nose.x - bx) * perch;
			by += (nose.y - by) * perch;
			var flap = 0.62 + 0.36 * Math.sin(t * 19) * (1 - perch) + 0.19 * Math.sin(t * 5) * perch;
			put(wing, bx, by, flap, 14 * Math.sin(t * 5), 1, 0.76);
			put(wing, bx, by, -flap, -12, 1, 0.69);
			put(seed, bx, by, 0.53);
			hills.front(put, t, pan);
		};
	}

	/** @type {SceneCue[]} */
	var cues = [];
	/** @param {number} time @param {SceneEffect} name @param {number} volume @param {number} pitch */
	function cue(time, name, volume, pitch) {
		cues.push({ time: time, name: name, volume: volume, pitch: pitch });
	}
	cue(1080, 'wool', 0.48, 1.2);
	cue(2388, 'hoof', 0.75, 1.22);
	cue(3188, 'hoof', 0.78, 1.05);
	cue(3970, 'wool', 0.9, 0.94);
	cue(4350, 'spring', 1, 1);
	cue(6050, 'hoof', 1.1, 1.08);
	cue(6160, 'land', 1, 0.94);
	cue(7417, 'hoof', 0.8, 1.12);
	cue(8090, 'baa', 0.85, 1);
	cue(9310, 'wool', 0.47, 1);

	/** @param {string} mode @param {number} height @returns {LeapStage} */
	function canvasStage(mode, height) {
		var scale = height / 540;
		var canvas = document.createElement('canvas');
		/** @type {Surface} */
		var surface;
		/** @type {(time:number)=>void} */
		var draw;
		if (mode === 'rig') {
			var stage = BS.scene.pixiStage(canvas, scale, false);
			surface = stage;
			try {
				draw = BS.scene.pixiLeap(stage, scale);
			} catch (error) {
				stage.destroy();
				throw error;
			}
		} else {
			var show = story(BS.scene.paint(scale), scale);
			surface = BS.scene.surface(canvas, scale, mode);
			draw = function (time) {
				show(surface.stamp, time);
			};
		}
		return {
			element: canvas,
			beats: { ready: 4200, launch: 4350, apex: 5200, landing: 6050, call: 8370 },
			cues: cues,
			draw: function (time) {
				draw(time);
				surface.finish();
			},
			destroy: surface.destroy
		};
	}

	/** @returns {LeapStage} */
	function svgStage() {
		// The second wall includes both a jump and a call, like the Canvas story.
		var scene = BS.components.scene({ scene: 'lamb', total: 3, done: 1 });
		var clip = scene.stepClip(duration);
		var launch = scene.beats[0].time;
		var call = scene.beats[2].time;
		clip.cues.forEach(function (cue) {
			if (cue.name === 'baa') call = cue.time + 236;
		});
		return {
			element: scene.element,
			beats: {
				ready: launch - 150,
				launch: launch,
				apex: scene.beats[1].time,
				landing: scene.beats[2].time,
				call: call
			},
			cues: clip.cues,
			draw: clip.draw,
			fit: clip.fit,
			freeze: clip.freeze,
			destroy: scene.destroy
		};
	}

	BS.components.leap = function (options) {
		var stage = options.mode === 'svg' ? svgStage() : canvasStage(options.mode, options.height);
		var enabled = options.sound;
		/** @type {SceneAudio|null} */
		var audio = null;
		/** @type {(time:number)=>void} */
		var effects;
		/** @type {(time:number)=>void} */
		var wind;
		var request = 0;
		var position = 0;
		var playing = false;
		var fading = false;

		function quiet() {
			if (audio) audio.stop();
			audio = null;
		}
		function listen() {
			if (!enabled || !playing) return;
			var session = BS.audio.open();
			session.unlock();
			audio = session;
			fading = false;
			effects = BS.scene.track(
				session,
				stage.cues.filter(function (cue) {
					return cue.time >= position;
				}),
				'wind',
				1
			);
			wind = BS.scene.ambience(session, 'wind', duration);
		}
		function pause() {
			playing = false;
			if (stage.freeze) stage.freeze(true);
			window.cancelAnimationFrame(request);
			quiet();
		}
		/** @param {number} time */
		function draw(time) {
			position = time;
			stage.draw(time);
		}
		function lost() {
			pause();
			options.onLost();
		}
		stage.element.addEventListener('webglcontextlost', lost);
		return {
			element: stage.element,
			beats: stage.beats,
			fit: stage.fit,
			duration: duration,
			draw: draw,
			pause: pause,
			play: function (from, onFrame) {
				pause();
				position = from;
				playing = true;
				if (stage.freeze) stage.freeze(false);
				listen();
				var start = window.performance.now();
				function tick() {
					present(Math.min(duration, from + (window.performance.now() - start)));
				}
				/** @param {number} time */
				function present(time) {
					if (audio) {
						wind(time);
						effects(time);
						if (!fading && time >= duration - 650) {
							audio.fadeOut((duration - time) / 1000);
							fading = true;
						}
					}
					try {
						draw(time);
					} catch (error) {
						pause();
						// Initial draw failures belong to the caller constructing the player.
						if (!options.onRenderError || time === from) throw error;
						options.onRenderError();
						return;
					}
					if (time === duration) pause();
					else request = window.requestAnimationFrame(tick);
					onFrame(time);
				}
				present(from);
			},
			sound: function (on) {
				enabled = on;
				if (on) listen();
				else quiet();
			},
			destroy: function () {
				pause();
				stage.element.removeEventListener('webglcontextlost', lost);
				stage.destroy();
			}
		};
	};
})(window, document);
