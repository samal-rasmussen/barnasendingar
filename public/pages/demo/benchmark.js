// @ts-check
/**
 * @typedef {'sent'|'local'|'failed'} BenchmarkStatus
 * @typedef {{animal_volume:number, landscape_volume:number}} BenchmarkMix
 * @typedef {{scene:string, height:number, measured_fps:number, motion_fps:number,
 *   p95_ms:number, p99_ms:number, longest_ms:number}} BenchmarkResult
 * @typedef {BenchmarkMix & {suite_id:string, renderer_version:number, step:number, total:number,
 *   results:BenchmarkResult[]}} SceneBenchmarkReport
 */
(function (window, document) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;
	var heights = BS.definitions.sceneQuality.heights;

	// PostHog accepts a UUID for deduplication. This is only a run label.
	function suiteId() {
		return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
			var n = Math.floor(Math.random() * 16);
			return (c === 'x' ? n : (n & 3) | 8).toString(16);
		});
	}

	// Sample Pixi's actual ticks. The overlay changes only twice a second.
	// The fixed height never reads or changes the device's quality history.
	/** @param {number} height @param {HTMLElement} counter @param {BenchmarkResult[]} results
	 * @returns {SceneQuality} */
	function measure(height, counter, results) {
		var motion = BS.frameStats();
		var frames = 0,
			elapsed = 0,
			longest = 0,
			since = 0,
			recent = 0;
		return {
			height: height,
			begin: function () {
				counter.textContent = '– fps';
			},
			sample: function (ms) {
				if (elapsed >= BS.definitions.sceneQuality.motionStartMs) motion.add(ms);
				elapsed += ms;
				frames++;
				longest = Math.max(longest, ms);
				recent++;
				if (elapsed - since >= 500) {
					counter.textContent = Math.round((1000 * recent) / (elapsed - since)) + ' fps';
					recent = 0;
					since = elapsed;
				}
				return height;
			},
			finish: function (playback) {
				var stats = motion.read();
				if (stats.p95 === null || stats.p99 === null || playback.end_height !== height) return;
				results.push({
					scene: playback.scene,
					height: height,
					measured_fps: Math.round((1000 * frames) / elapsed),
					motion_fps: Math.round(stats.fps),
					p95_ms: stats.p95,
					p99_ms: stats.p99,
					longest_ms: Math.round(longest)
				});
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
		var metric = h.select(
			{ className: 'select', 'aria-label': 'Mátital' },
			h.option({ value: 'motion_fps' }, 'FPS · rørsla'),
			h.option({ value: 'measured_fps' }, 'FPS · alt stigið'),
			h.option({ value: 'p95_ms' }, 'P95 · ms'),
			h.option({ value: 'p99_ms' }, 'P99 · ms'),
			h.option({ value: 'longest_ms' }, 'Longsti steðgur · ms')
		);
		var rows = h.div();
		function show() {
			var field = /** @type {keyof BenchmarkResult} */ (metric.value);
			BS.dom.clear(rows);
			BS.stories().forEach(function (story, i) {
				var row = h.div({ className: 'demo-result' }, h.span(story.title));
				heights.forEach(function (_, j) {
					row.appendChild(h.span(report.results[i * heights.length + j][field]));
				});
				rows.appendChild(row);
			});
		}
		metric.onchange = show;
		show();
		var card = h.div(
			{ className: 'demo-results' },
			h.div({ className: 'demo-result-bar' }, h.span('Úrslit'), metric),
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
		var count = stories.length * heights.length;
		// The middle step includes the action, dusk and the last-episode caption.
		/** @type {SceneBenchmarkReport} */
		var report = {
			suite_id: suiteId(),
			renderer_version: BS.definitions.sceneQuality.version,
			step: 2,
			total: 3,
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
			h.div({ className: 'demo-meter' }, counter, label, progress),
			back
		);
		stage.appendChild(overlay);
		back.focus();

		/** @type {ScenePlayer|undefined} */
		var scene;
		var finished = false;
		function release() {
			if (!scene) return;
			scene.destroy();
			stage.removeChild(scene.element);
			scene = undefined;
		}
		scope.cleanup(release);

		function run() {
			var index = report.results.length;
			var story = stories[Math.floor(index / heights.length)];
			var height = heights[index % heights.length];
			label.textContent = story.title + ' · ' + height + 'p · ' + (index + 1) + '/' + count;
			progress.style.width = (100 * (index + 1)) / count + '%';
			scene = BS.components.scene({
				scene: story.id,
				total: report.total,
				done: report.step - 1,
				quality: measure(height, counter, report.results)
			});
			stage.insertBefore(scene.element, overlay);
			scene.mix(mix.animal_volume, mix.landscape_volume);
			scene.step(function () {
				if (report.results.length === index) {
					finished = true;
					release();
					counter.textContent = 'Kundi ikki máta';
					back.textContent = 'Aftur';
				} else if (report.results.length === count) {
					finished = true;
					// Leave the last picture behind the results, with no sound.
					if (scene) scene.seek(scene.timeline.start(report.step) - 1);
					back.textContent = 'Aftur';
					BS.dom.clear(overlay);
					overlay.appendChild(summary(report, back));
					back.focus();
				} else {
					release();
					run();
				}
			});
		}

		// Background tabs throttle frames while timers can still complete a
		// step. Repeat only that case once the picture is visible again.
		scope.listen(document, 'visibilitychange', function () {
			if (finished) return;
			if (document.hidden) release();
			else if (!scene) run();
		});
		run();
		return scope.destroy;
	};
})(window, document);
