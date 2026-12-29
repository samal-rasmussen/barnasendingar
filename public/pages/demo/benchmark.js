// @ts-check
/**
 * @typedef {'sent'|'local'|'failed'} BenchmarkStatus
 * @typedef {{animal_volume:number, landscape_volume:number}} BenchmarkMix
 * @typedef {{action:string, fps:number, p95_ms:number|null, longest_ms:number, longest_at_ms:number}} ActionResult
 * @typedef {{scene:string, height:number, part:string, total:number, actions:ActionResult[], measured_fps:number, motion_fps:number,
 *   p95_ms:number, p99_ms:number, setup_ms:number, first_frame_ms:number,
 *   longest_ms:number, longest_at_ms:number, motion_longest_ms:number, motion_longest_at_ms:number}} BenchmarkResult
 * @typedef {BenchmarkMix & {suite_id:string, renderer_version:number,
 *   results:BenchmarkResult[]}} SceneBenchmarkReport
 */
(function (window, document) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;
	var heights = BS.definitions.sceneQuality.heights;

	// Use fresh stages between episodes, but keep the final landing, zoom
	// and breathing on the same stage, just like the player.
	var parts = [
		{ id: 'arrive', title: 'Koma', step: 0, total: 3 },
		{ id: 'step1', title: 'Stig 1', step: 1, total: 3 },
		{ id: 'step2', title: 'Stig 2', step: 2, total: 3 },
		{ id: 'step3', title: 'Stig 3', step: 3, total: 3 },
		{ id: 'settle', title: 'Sovnar', step: 3, total: 3 },
		{ id: 'sleep', title: 'Svevur', step: 3, total: 3 },
		{ id: 'scroll', title: 'Long ferð', step: 1, total: BS.scene.maxSteps + 1 }
	];

	// PostHog accepts a UUID for deduplication. This is only a run label.
	function suiteId() {
		return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
			var n = Math.floor(Math.random() * 16);
			return (c === 'x' ? n : (n & 3) | 8).toString(16);
		});
	}

	// Sample Pixi's actual ticks. The overlay changes only twice a second.
	// The fixed height never reads or changes the device's quality history.
	/** @param {string} scene @param {number} height @param {HTMLElement} counter
	 * @param {typeof parts[number]} part */
	function measure(scene, height, counter, part) {
		var timing = BS.scene.stories[scene].timing;
		var timeline = BS.scene.timeline(part.total, timing);
		var opening =
			part.id === 'sleep' || part.id === 'settle' ? 0 : BS.definitions.sceneQuality.motionStartMs;
		/** @type {ActionResult[]} */
		var actions = [];
		var actionStats = BS.frameStats();
		/** @param {number} at */
		function actionAt(at) {
			if (part.id === 'sleep') return at < BS.scene.breathMs ? 'breathe' : 'peek';
			if (part.id === 'settle') return 'settle';
			if (!part.step) return at < timeline.arrive ? 'arrive' : 'rest';
			if (at < timeline.hold) return 'hold';
			return at < timeline.hold + timing.step ? 'step' : 'rest';
		}
		function finishAction() {
			var last = actions[actions.length - 1];
			if (!last) return;
			var stats = actionStats.read();
			last.fps = Math.round(stats.fps);
			last.p95_ms = stats.p95;
			actionStats = BS.frameStats();
		}
		var start = window.performance.now();
		var motion = BS.frameStats();
		var setup = 0,
			first = 0,
			longestAt = 0,
			motionLongest = 0,
			motionLongestAt = 0;
		var frames = 0,
			elapsed = 0,
			longest = 0,
			since = 0,
			recent = 0;
		return {
			begin: function () {
				setup = window.performance.now() - start;
				counter.textContent = '– fps';
			},
			sample: function (/** @type {number} */ ms) {
				var action = actionAt(elapsed);
				var current = actions[actions.length - 1];
				if (!current || action !== current.action) {
					finishAction();
					current = { action: action, fps: 0, p95_ms: null, longest_ms: 0, longest_at_ms: 0 };
					actions.push(current);
				}
				actionStats.add(ms);
				if (Math.round(ms) > current.longest_ms) {
					current.longest_ms = Math.round(ms);
					current.longest_at_ms = Math.round(elapsed);
				}
				// Record where a gap began, even when it spans the end of the opening.
				if (!frames) first = ms;
				if (ms > longest) {
					longest = ms;
					longestAt = elapsed;
				}
				if (elapsed >= opening) {
					motion.add(ms);
					if (ms > motionLongest) {
						motionLongest = ms;
						motionLongestAt = elapsed;
					}
				}
				elapsed += ms;
				frames++;
				recent++;
				if (elapsed - since >= 500) {
					counter.textContent = Math.round((1000 * recent) / (elapsed - since)) + ' fps';
					recent = 0;
					since = elapsed;
				}
			},
			finish: function () {
				finishAction();
				var stats = motion.read();
				if (stats.p95 === null || stats.p99 === null) return;
				return {
					scene: scene,
					part: part.id,
					total: part.total,
					actions: actions,
					height: height,
					measured_fps: Math.round((1000 * frames) / elapsed),
					motion_fps: Math.round(stats.fps),
					p95_ms: stats.p95,
					p99_ms: stats.p99,
					setup_ms: Math.round(setup),
					first_frame_ms: Math.round(first),
					longest_ms: Math.round(longest),
					longest_at_ms: Math.round(longestAt),
					motion_longest_ms: Math.round(motionLongest),
					motion_longest_at_ms: Math.round(motionLongestAt)
				};
			}
		};
	}

	/** @param {SceneBenchmarkReport} report @param {HTMLButtonElement} back */
	function summary(report, back) {
		var status = h.span({ role: 'status' });
		var retry = h.button({ className: 'button', onclick: send }, 'Send aftur');
		function send() {
			retry.hidden = true;
			status.textContent = 'Sendi til PostHog…';
			back.focus();
			BS.reportSceneBenchmark(report, function (state) {
				status.textContent = {
					local: 'Bert víst her',
					sent: 'Sent til PostHog',
					failed: 'Kundi ikki senda til PostHog'
				}[state];
				retry.hidden = state !== 'failed';
			});
		}
		var part = h.select(
			{ className: 'select', 'aria-label': 'Løta' },
			parts.map(function (entry) {
				return h.option({ value: entry.id }, entry.title);
			})
		);
		var metric = h.select(
			{ className: 'select', 'aria-label': 'Mátital' },
			h.option({ value: 'motion_fps' }, 'FPS · rørsla'),
			h.option({ value: 'measured_fps' }, 'FPS · øll løtan'),
			h.option({ value: 'p95_ms' }, 'P95 · ms'),
			h.option({ value: 'p99_ms' }, 'P99 · ms'),
			h.option({ value: 'longest_ms' }, 'Longsti steðgur · ms'),
			h.option({ value: 'longest_at_ms' }, 'Steðgur við · ms')
		);
		var rows = h.div();
		function show() {
			var field = /** @type {Exclude<keyof BenchmarkResult, 'actions'>} */ (metric.value);
			BS.dom.clear(rows);
			BS.stories().forEach(function (story, i) {
				var row = h.div({ className: 'demo-result' }, h.span(story.title));
				heights.forEach(function (_, j) {
					row.appendChild(
						h.span(
							report.results[(i * heights.length + j) * parts.length + part.selectedIndex][field]
						)
					);
				});
				rows.appendChild(row);
			});
		}
		part.onchange = metric.onchange = show;
		show();
		var card = h.div(
			{ className: 'demo-results panel' },
			h.div({ className: 'demo-result-bar' }, part, metric),
			h.div(
				{ className: 'demo-result demo-result-heading' },
				h.span('Søga'),
				heights.map(function (height) {
					return h.span(height, 'p');
				})
			),
			rows,
			h.div({ className: 'demo-result-bar' }, status, retry, back)
		);
		send();
		return card;
	}

	BS.sceneBenchmark = function (stage, mix, close) {
		var scope = BS.createScope();
		var stories = BS.stories();
		var count = stories.length * heights.length * parts.length;
		/** @type {SceneBenchmarkReport} */
		var report = {
			suite_id: suiteId(),
			renderer_version: BS.definitions.sceneQuality.version,
			animal_volume: mix.animal_volume,
			landscape_volume: mix.landscape_volume,
			results: []
		};
		var label = h.span();
		var counter = h.span({ className: 'demo-fps' });
		var progress = h.span({ className: 'demo-test-progress' });
		var back = h.button({ className: 'button', onclick: close }, 'Steðga royndini');
		var overlay = h.div(
			{ className: 'demo-test' },
			h.div({ className: 'demo-meter panel' }, counter, label, progress),
			back
		);
		stage.appendChild(overlay);
		back.focus();

		/** @type {ScenePlayer|undefined} */
		var scene;
		var finished = false;
		/** @type {TripArt} */
		var art = {};
		/** @type {ReturnType<typeof measure>} */
		var active;
		var peekTimer = 0,
			sleepTimer = 0;
		function release() {
			window.clearTimeout(peekTimer);
			window.clearTimeout(sleepTimer);
			if (!scene) return;
			scene.destroy();
			stage.removeChild(scene.element);
			scene = undefined;
		}
		scope.cleanup(release);

		function run() {
			var index = report.results.length;
			var trip = Math.floor(index / parts.length);
			var story = stories[Math.floor(trip / heights.length)];
			var height = heights[trip % heights.length];
			var part = parts[index % parts.length];
			var meter = measure(story.id, height, counter, part);
			label.textContent =
				story.title + ' · ' + height + 'p · ' + part.title + ' · ' + (index + 1) + '/' + count;
			progress.style.width = (100 * (index + 1)) / count + '%';

			function complete() {
				if (!scene) return;
				var result = meter.finish();
				var canvas = scene.element.querySelector('canvas');
				if (!result || !canvas || canvas.hidden || canvas.height !== height) {
					finished = true;
					release();
					counter.textContent = 'Kundi ikki máta';
					back.textContent = 'Aftur';
					return;
				}
				report.results.push(result);
				if (report.results.length === count) {
					finished = true;
					scene.seek(scene.timeline.start(part.step) - 1);
					back.textContent = 'Aftur';
					BS.dom.clear(overlay);
					overlay.appendChild(summary(report, back));
					back.focus();
				} else {
					if (part.id !== 'step3' && part.id !== 'settle') release();
					run();
				}
			}

			active = meter;
			if (scene) {
				if (part.id === 'settle') scene.fallAsleep(complete);
				else {
					meter.begin();
					peekTimer = window.setTimeout(function () {
						if (scene) scene.stir();
					}, BS.scene.breathMs);
					sleepTimer = window.setTimeout(complete, BS.scene.breathMs + 2000);
				}
				return;
			}

			scene = BS.components.scene({
				scene: story.id,
				art: art,
				arriving: !part.step,
				total: part.total,
				done: Math.max(0, part.step - 1),
				benchmark: {
					height: height,
					begin: function () {
						active.begin();
					},
					sample: function (ms) {
						active.sample(ms);
					}
				}
			});
			stage.insertBefore(scene.element, overlay);
			scene.mix(mix.animal_volume, mix.landscape_volume);
			if (part.step) scene.step(complete);
			else scene.arrive(complete);
		}

		// Background tabs throttle frames while timers can still complete a
		// step. Repeat only that case once the picture is visible again.
		scope.listen(document, 'visibilitychange', function () {
			if (finished) return;
			if (document.hidden) {
				// Recreate the landing before retrying either bedtime phase.
				var next = parts[report.results.length % parts.length];
				if (next.id === 'settle') report.results.pop();
				if (next.id === 'sleep') report.results.splice(-2);
				release();
			} else if (!scene) run();
		});
		run();
		return scope.destroy;
	};
})(window, document);
