// @ts-check
(function (window) {
	'use strict';

	/** @type {PlayerBS} */
	var BS = window.BS;

	var stuckReportMs = 10000;
	BS.playback.monitor = function (video, hls) {
		var scope = BS.createScope();
		/** @type {string[]} */
		var levelSwitches = [];
		var lastPosition = -1;
		var positionSince = 0;
		var stuckReported = false;
		scope.interval(checkStuck, 1000);
		/**
		 * Notes a playback event as a breadcrumb for error reports.
		 *
		 * @param {Event} event
		 */
		function noteVideoEvent(event) {
			BS.logEvent('Video ' + event.type + ' at ' + seconds(video.currentTime));
		}

		/**
		 * Reports playback that should run but stays at the same position,
		 * once until it moves again. Some TVs freeze without any error or
		 * `waiting` event.
		 */
		function checkStuck() {
			var now = Date.now();
			if (video.paused || video.ended || video.currentTime !== lastPosition) {
				if (stuckReported) {
					BS.logEvent('Video moving again at ' + seconds(video.currentTime));
				}
				lastPosition = video.currentTime;
				positionSince = now;
				stuckReported = false;
				return;
			}
			if (!stuckReported && now - positionSince >= stuckReportMs) {
				stuckReported = true;
				BS.logError('Playback stuck.', describePlayback());
			}
		}

		/**
		 * What the player was doing, for error reports: the position, what
		 * is buffered, the quality level and its history, and the error.
		 *
		 * @returns {string}
		 */
		function describePlayback() {
			var parts = [
				'at ' + seconds(video.currentTime) + ' of ' + seconds(video.duration),
				'buffered ' + describeRanges(video.buffered),
				(video.paused ? 'paused' : 'not paused') +
					', readyState ' +
					video.readyState +
					', networkState ' +
					video.networkState
			];
			if (hls) {
				parts.push('hls.js level ' + describeLevel(hls, hls.currentLevel));
				parts.push('switches ' + (levelSwitches.join(', ') || 'none'));
			} else {
				parts.push('native HLS');
			}
			if (video.error) {
				parts.push(
					'MediaError code ' +
						video.error.code +
						(video.error.message ? ' ' + video.error.message : '')
				);
			}
			return parts.join(', ');
		}

		return {
			note: noteVideoEvent,
			describe: describePlayback,
			switched: function (level) {
				var switched = describeLevel(hls, level) + ' at ' + seconds(video.currentTime);
				levelSwitches.push(switched);
				BS.logEvent('hls.js switched to level ' + switched);
			},
			picked: function (index) {
				BS.logEvent(
					'Quality picked by hand: ' + (index === -1 ? 'automatic' : describeLevel(hls, index))
				);
			},
			destroy: scope.destroy
		};
	};

	/**
	 * @param {number} value
	 * @returns {string}
	 */
	function seconds(value) {
		return isFinite(value) ? value.toFixed(1) + 's' : String(value);
	}

	/**
	 * @param {TimeRanges} ranges
	 * @returns {string}
	 */
	function describeRanges(ranges) {
		var parts = [];
		var i;
		for (i = 0; i < ranges.length; i += 1) {
			parts.push(ranges.start(i).toFixed(1) + '-' + ranges.end(i).toFixed(1));
		}
		return parts.join(' ') || 'nothing';
	}

	/**
	 * A quality level by index, with its height when known, such as "1 (480p)".
	 *
	 * @param {HlsInstance|null} hls
	 * @param {number} index
	 * @returns {string}
	 */
	function describeLevel(hls, index) {
		var level = hls && hls.levels ? hls.levels[index] : null;
		return index + (level && level.height ? ' (' + level.height + 'p)' : '');
	}
})(window);
