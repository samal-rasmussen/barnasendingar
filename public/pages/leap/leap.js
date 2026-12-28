// @ts-check
/**
 * @typedef {'pixi_unavailable'|'setup_failed'|'context_lost'|'render_failed'} LeapFailure
 * @typedef {{case_number:number, renderer:string, width:number, height:number, size_unit:'canvas_px'|'css_px',
 *   status:'completed'|LeapFailure, first_frame_ms?:number, opening_fps?:number|null,
 *   jump_fps?:number|null, longest_frame_ms?:number|null, over_33_ms_pct?:number|null}} LeapResult
 * @typedef {{suite_id:string, sound:boolean, complete:boolean, results:LeapResult[]}} LeapReport
 */
(function (window, document) {
	'use strict';

	var BS = window.BS;
	BS.load('leap.html');

	// Only this experiment needs Pixi. Keep its download and polyfills out of normal TV playback.
	/** @type {HTMLScriptElement|null} */
	var loading = null;
	/** @param {()=>void} ready */
	function loadPixi(ready) {
		if (!loading) {
			loading = document.createElement('script');
			loading.src = '/vendor/pixi/pixi.min.js';
		}
		function complete() {
			if (loading) loading.onload = loading.onerror = null;
			loading = null;
			ready();
		}
		loading.onload = loading.onerror = complete;
		if (!loading.parentNode) document.head.appendChild(loading);
	}
	function hasPixi() {
		// The optional PixiJS script defines a global with no type declaration.
		return !!(/** @type {any} */ (window).PIXI);
	}

	// Use the same event UUID if the TV retries an upload after a timeout.
	function suiteId() {
		return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (letter) {
			var digit = Math.floor(Math.random() * 16);
			return (letter === 'x' ? digit : 8 + (digit % 4)).toString(16);
		});
	}

	// Count frame intervals on the elapsed playback clock. A seek or pause
	// breaks a measurement, so only runs from the beginning collect results.
	/** @param {LeapBeats=} beats */
	function measure(beats) {
		var last = 0,
			count = 0,
			worst = 0,
			late = 0;
		var first = 0,
			firstMs = 0,
			air = 0,
			airMs = 0;
		// Both the display and PostHog use the same numeric measurements.
		function values() {
			return {
				opening_fps: firstMs ? Math.round((first * 1000) / firstMs) : null,
				jump_fps: airMs ? Math.round((air * 1000) / airMs) : null,
				longest_frame_ms: count ? Math.round(worst) : null,
				over_33_ms_pct: count ? Math.round((late * 1000) / count) / 10 : null
			};
		}
		return {
			values: values,
			/** @param {number} time */
			sample: function (time) {
				var dt = time - last;
				if (dt <= 0) return;
				count++;
				if (dt > 33) late++;
				worst = Math.max(worst, dt);
				if (last < 2000) {
					first++;
					firstMs += dt;
				}
				if (beats && time > beats.launch && last < beats.landing) {
					air++;
					airMs += dt;
				}
				last = time;
			},
			/** @param {Object<string,HTMLElement>} refs */
			report: function (refs) {
				var data = values();
				refs.start.textContent = data.opening_fps === null ? '–' : data.opening_fps + ' fps';
				refs.jump.textContent = data.jump_fps === null ? '–' : data.jump_fps + ' fps';
				refs.worst.textContent =
					data.longest_frame_ms === null ? '–' : data.longest_frame_ms + ' ms';
				refs.late.textContent =
					data.over_33_ms_pct === null
						? '–'
						: data.over_33_ms_pct.toFixed(1).replace('.', ',') + ' %';
			}
		};
	}

	BS.pages.leap = {
		/** @param {HTMLElement} root @param {Object<string,string>} at */
		render: function (root, at) {
			var view = BS.templates.clone('leap-page');
			var refs = view.refs;
			/** @type {LeapPlayer|null} */
			var player = null;
			var playing = false,
				sound = false,
				choosing = false,
				removed = false;
			var position = 0;
			var stats = measure();
			var measuring = false;
			// One complete run per renderer and resolution, just for this visit.
			/** @type {Object<string, {setup:string, size:string, stats:ReturnType<typeof measure>} | null>} */
			var runs = {};
			// Keep the original ten case numbers stable across PostHog reports.
			/** @type {{renderer:HTMLOptionElement,height:string}[]} */
			var cases = [];
			var modes = refs.renderer.options;
			var sizes = refs.height.options;
			for (var h = 0; h < sizes.length; h++) {
				for (var r = 0; r < modes.length; r++) {
					var renderer = modes[r];
					if (renderer.value !== 'svg' && renderer.value !== 'rig') {
						cases.push({ renderer: renderer, height: sizes[h].value });
					}
				}
			}
			for (var i = 0; i < modes.length; i++) {
				// HTML/SVG fits the display directly. It has no backing canvas to resize.
				if (modes[i].value === 'svg') cases.push({ renderer: modes[i], height: '' });
				if (modes[i].value === 'rig') {
					for (var j = 0; j < sizes.length; j++)
						cases.push({ renderer: modes[i], height: sizes[j].value });
				}
			}
			var index = -1;
			/** @type {LeapResult[]} */
			var results = [];
			/** @type {LeapReport|null} */
			var report = null;
			var setupMs = 0;
			var allSizes = false;
			var saved = { renderer: '', height: '', time: 0 };
			var generation = 0;
			var lastReport = -1;
			var message = '';
			if (!at.renderer) refs.renderer.value = 'rig';
			else if (
				at.renderer === 'pixi' ||
				at.renderer === 'webgl' ||
				at.renderer === 'svg' ||
				at.renderer === 'rig'
			)
				refs.renderer.value = at.renderer;
			if (at.height === '1080' || at.height === '720' || at.height === '540')
				refs.height.value = at.height;
			else if (refs.renderer.value === 'rig') refs.height.value = '720';

			function runKey() {
				return refs.renderer.value + (refs.renderer.value === 'svg' ? '' : refs.height.value);
			}
			function dimensions() {
				if (refs.renderer.value === 'svg') {
					var scale = Math.min(refs.stage.clientWidth / 16, refs.stage.clientHeight / 9);
					return { width: Math.round(16 * scale), height: Math.round(9 * scale) };
				}
				var height = Number(refs.height.value);
				return { width: (height * 16) / 9, height: height };
			}

			/** @param {boolean} open */
			function compare(open) {
				refs.results.hidden = !open;
				BS.dom.setLit(refs.compare, open);
				if (!open) return;
				refs.resolution.textContent = allSizes
					? 'Allar upploysnir'
					: 'Canvas · ' + refs.height.options[refs.height.selectedIndex].text;
				refs.results.classList.toggle('leap-all', allSizes);
				BS.dom.clear(refs.rows);
				cases.forEach(function (item) {
					if (!allSizes && item.height && item.height !== refs.height.value) return;
					var row = BS.templates.clone('leap-result');
					if (item.renderer.value === 'rig') row.element.classList.add('leap-rig');
					var run = runs[item.renderer.value + item.height];
					row.refs.mode.textContent =
						(allSizes && item.height ? item.height + 'p · ' : '') + item.renderer.text;
					if (!item.height && run) row.refs.mode.textContent += ' · ' + run.size;
					if (run) {
						row.refs.first.textContent = run.setup;
						run.stats.report(row.refs);
					} else if (run === null) {
						row.refs.first.textContent = 'Ótøkt';
					}
					refs.rows.appendChild(row.element);
				});
			}
			/** @param {boolean} running */
			function controls(running) {
				var keys = /** @type {const} */ ([
					'renderer',
					'height',
					'toggle',
					'track',
					'beat',
					'replay',
					'sound',
					'expand',
					'compare'
				]);
				keys.forEach(function (key) {
					refs[key].disabled = running;
				});
				refs.suite.textContent = running ? 'Steðga royndini' : 'Royn allar';
				refs.suite.focus();
			}
			function upload() {
				if (!report || !BS.reportLambBenchmark) return;
				var current = report;
				refs.retry.hidden = true;
				refs.upload.textContent = 'Sendi til PostHog…';
				BS.reportLambBenchmark(current, function (state) {
					if (removed || current !== report) return;
					refs.retry.hidden = state !== 'failed';
					refs.upload.textContent =
						state === 'local'
							? ''
							: state === 'sent'
								? 'Sent til PostHog'
								: 'Kundi ikki senda til PostHog';
				});
			}
			refs.retry.onclick = function () {
				compare(true);
				refs.compare.focus();
				upload();
			};
			function finishSuite() {
				index = -1;
				controls(false);
				message = '';
				refs.renderer.value = saved.renderer;
				refs.height.value = saved.height;
				mount(saved.time);
				compare(true);
				refs.compare.focus();
				if (results.length) {
					report = {
						suite_id: suiteId(),
						sound: sound,
						complete: results.length === cases.length,
						results: results
					};
					upload();
				}
			}
			function nextCase() {
				index++;
				if (index === cases.length) {
					finishSuite();
					return;
				}
				var item = cases[index];
				refs.renderer.value = item.renderer.value;
				if (item.height) refs.height.value = item.height;
				refs.suite.textContent = 'Steðga royndini · ' + (index + 1) + '/' + cases.length;
				mount();
			}
			// Keep a snapshot for upload, independent of later manual runs in the table.
			/** @param {'completed'|LeapFailure} status */
			function recordCase(status) {
				var item = cases[index];
				var size = dimensions();
				/** @type {LeapResult} */
				var result = {
					case_number: index + 1,
					renderer: item.renderer.value,
					width: size.width,
					height: size.height,
					size_unit: item.height ? 'canvas_px' : 'css_px',
					status: status
				};
				if (status === 'completed') {
					var data = stats.values();
					result.first_frame_ms = setupMs;
					result.opening_fps = data.opening_fps;
					result.jump_fps = data.jump_fps;
					result.longest_frame_ms = data.longest_frame_ms;
					result.over_33_ms_pct = data.over_33_ms_pct;
				}
				results.push(result);
			}
			// Never credit a fallback Canvas run to the renderer that failed.
			/** @param {LeapFailure} status */
			function unavailable(status) {
				recordCase(status);
				runs[runKey()] = null;
				nextCase();
			}
			refs.suite.onclick = function () {
				if (index >= 0) {
					finishSuite();
					return;
				}
				saved = { renderer: refs.renderer.value, height: refs.height.value, time: position };
				runs = {};
				results = [];
				report = null;
				refs.upload.textContent = '';
				refs.retry.hidden = true;
				allSizes = true;
				message = '';
				controls(true);
				nextCase();
			};
			function address() {
				/** @type {Object<string,string>} */
				var params = { renderer: refs.renderer.value };
				if (refs.renderer.value !== 'svg') params.height = refs.height.value;
				if (!playing) params.time = String(Math.round(position));
				BS.router.go('leap', params, { replace: true, render: false });
			}
			/** @param {string} text */
			function note(text) {
				refs.note.hidden = !text;
				refs.note.textContent = text;
			}
			/** @param {boolean} on */
			function active(on) {
				playing = on;
				refs.toggle.title = on ? 'Steðga' : 'Spæl';
				refs.toggle.setAttribute('aria-label', refs.toggle.title);
				refs.play.hidden = on;
				refs.pause.hidden = !on;
			}
			/** @param {number} time */
			function frame(time) {
				if (!player) return;
				position = time;
				var end = time === player.duration;
				if (measuring) stats.sample(time);
				if (lastReport < 0 || time - lastReport > 240 || !playing || end) {
					refs.clock.textContent =
						(time / 1000).toFixed(1).replace('.', ',') +
						' / ' +
						(player.duration / 1000).toFixed(1).replace('.', ',') +
						' s';
					if (measuring) stats.report(refs);
					lastReport = time;
				}
				refs.progress.style.transform = 'scaleX(' + time / player.duration + ')';
				if (end && playing) {
					if (measuring) {
						var size = dimensions();
						runs[runKey()] = {
							size: size.width + ' × ' + size.height,
							setup: refs.first.textContent,
							stats: stats
						};
						if (!refs.results.hidden) compare(true);
					}
					measuring = false;
					active(false);
					if (index >= 0) {
						recordCase('completed');
						nextCase();
					} else address();
				}
			}
			/** @param {number} time */
			function seek(time) {
				if (!player) return;
				compare(false);
				player.pause();
				active(false);
				measuring = false;
				stats = measure();
				stats.report(refs);
				var atTime = Math.min(player.duration, Math.max(0, time));
				player.draw(atTime);
				frame(atTime);
				refs.beat.value = String(atTime);
				if (refs.beat.selectedIndex === -1) refs.beat.value = '';
				address();
			}
			/** @param {number} from */
			function play(from) {
				if (!player) return;
				compare(false);
				active(true);
				refs.beat.value = '';
				lastReport = -1;
				measuring = from === 0;
				stats = measure(player.beats);
				stats.report(refs);
				player.play(from, frame);
				address();
			}
			function dispose() {
				if (player) player.destroy();
				player = null;
				BS.dom.clear(refs.picture);
			}
			function lost() {
				if (index >= 0) return unavailable('context_lost');
				message = 'WebGL steðgaði. Vísir Canvas 2D.';
				refs.renderer.value = 'canvas';
				mount(playing ? undefined : position);
			}
			/** @param {number=} still */
			function mount(still) {
				var current = ++generation;
				dispose();
				compare(false);
				refs.first.textContent = '–';
				var mode = refs.renderer.value;
				refs.height.hidden = mode === 'svg';
				if (mode !== 'canvas' && mode !== 'svg' && !hasPixi()) {
					note('Lesur PixiJS…');
					loadPixi(function () {
						if (removed || current !== generation) return;
						if (!hasPixi()) {
							if (index >= 0) return unavailable('pixi_unavailable');
							message = 'Kundi ikki lesa PixiJS. Vísir Canvas 2D.';
							refs.renderer.value = 'canvas';
						}
						mount(still);
					});
					return;
				}
				note(message);
				var started = window.performance.now();
				try {
					player = BS.components.leap({
						mode: mode,
						height: Number(refs.height.value),
						sound: sound,
						onLost: lost,
						onRenderError:
							index >= 0
								? function () {
										unavailable('render_failed');
									}
								: undefined
					});
					if (!player) return;
					refs.picture.appendChild(player.element);
					if (player.fit) player.fit();
					// Keep a selected pose across stories, but preserve arbitrary seeks in milliseconds.
					var beat = refs.beat.value === String(still) ? refs.beat.selectedIndex : -1;
					var times = player.beats;
					[times.ready, times.launch, times.apex, times.landing, times.call].forEach(
						function (time, i) {
							refs.beat.options[i + 2].value = String(time);
						}
					);
					if (beat > 0) still = Number(refs.beat.options[beat].value);
					if (still !== undefined) seek(still);
					else play(0);
					setupMs = Math.round(window.performance.now() - started);
					refs.first.textContent = setupMs + ' ms';
				} catch (error) {
					dispose();
					if (index >= 0) return unavailable('setup_failed');
					if (mode === 'canvas') {
						BS.logError('Lamb demo: Canvas 2D', error);
						note('Kundi ikki vísa lambið.');
						return;
					}
					BS.logEvent('Lamb demo: ' + String(error));
					message =
						refs.renderer.options[refs.renderer.selectedIndex].text +
						' er ikki tøkt. Vísir Canvas 2D.';
					refs.renderer.value = 'canvas';
					mount(still);
				}
			}
			refs.renderer.onchange = refs.height.onchange = function () {
				message = '';
				mount(playing || (player && position === player.duration) ? undefined : position);
			};
			refs.toggle.onclick = function () {
				if (!player) return;
				if (playing) seek(position);
				else play(position === player.duration ? 0 : position);
			};
			refs.replay.onclick = function () {
				play(0);
			};
			refs.beat.onchange = function () {
				if (refs.beat.value !== '') seek(Number(refs.beat.value));
			};
			refs.sound.onclick = function () {
				sound = !sound;
				refs.sound.textContent = sound ? 'Sløkk ljóðið' : 'Tendra ljóðið';
				if (player) player.sound(sound);
			};
			refs.back.onclick = function () {
				BS.router.back('demo');
			};
			refs.compare.onclick = function () {
				compare(!!refs.results.hidden);
			};
			refs.expand.onclick = function () {
				compare(false);
				refs.dock.hidden = true;
				refs.exit.hidden = false;
				refs.exit.focus();
				if (player && player.fit) player.fit();
				if (player && !playing && position === player.duration) play(0);
			};
			refs.exit.onclick = function () {
				refs.dock.hidden = false;
				refs.exit.hidden = true;
				refs.expand.focus();
				if (player && player.fit) player.fit();
			};
			/** @param {KeyboardEvent} event */
			view.element.onkeydown = function (event) {
				if (event.keyCode === 27) {
					if (index >= 0) finishSuite();
					else if (refs.dock.hidden) refs.exit.click();
					else compare(false);
				}
			};
			/** @param {boolean} on */
			function choose(on) {
				choosing = on;
				BS.dom.setLit(refs.track, on);
				note(on ? 'Vel tíð við pílatastunum. Trýst á OK.' : message);
			}
			/** @param {MouseEvent} event */
			refs.track.onclick = function (event) {
				if (!player) return;
				if (event.detail) {
					var box = refs.track.getBoundingClientRect();
					seek((player.duration * (event.clientX - box.left)) / box.width);
				} else {
					if (!choosing) seek(position);
					choose(!choosing);
				}
			};
			refs.track.onblur = function () {
				choose(false);
			};
			/** @param {KeyboardEvent} event */
			refs.track.onkeydown = function (event) {
				if (choosing && (event.keyCode === 37 || event.keyCode === 39)) {
					event.preventDefault();
					seek(position + (event.keyCode === 37 ? -100 : 100));
				}
			};
			BS.dom.setTitle('Lambið · Teknihættir');
			root.appendChild(view.fragment);
			refs.toggle.focus();
			mount(at.time === undefined ? undefined : Number(at.time) || 0);
			return function () {
				removed = true;
				dispose();
			};
		}
	};
})(window, document);
