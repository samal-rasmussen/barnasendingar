// @ts-check
(function (window, document) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('player.html');

	/**
	 * @typedef {{height?: number, bitrate?: number}} Level
	 *   The parts of an hls.js quality level that callers use.
	 *
	 * @typedef {{fatal?: boolean, type?: string, details?: string}} HlsErrorData
	 *   The parts of an hls.js error event that the player uses.
	 */

	/**
	 * A video player for HLS streams. It plays through hls.js where the
	 * browser supports it, otherwise through the browser's own HLS support,
	 * and otherwise shows a message. It starts playback and asks for
	 * fullscreen once a stream is ready. The player's element goes fullscreen,
	 * not the <video>, because nothing can be drawn over a fullscreen <video>.
	 *
	 * @param {{
	 *   onEnded: () => void,
	 *   onLevels: (levels: Level[]) => void,
	 *   onTime?: (position: number, duration: number) => void,
	 *   onFullscreenChange?: (fullscreen: boolean) => void
	 * }} options
	 *   onLevels gets the quality levels of the stream: none when a source
	 *   starts loading, then the stream's levels once hls.js has read them.
	 *   onTime is called several times a second during playback, and after a
	 *   seek, with the position and the duration (NaN until known) in seconds.
	 *   onFullscreenChange is called when the player has entered or left
	 *   fullscreen, whoever asked for it.
	 * @returns {{
	 *   element: HTMLElement,
	 *   load: (source: {src: string, poster?: string, autoplay?: boolean}) => void,
	 *   unload: () => void,
	 *   play: () => void,
	 *   showMessage: (text: string) => void,
	 *   showOverlay: (content: Element) => void,
	 *   hideOverlay: () => void,
	 *   setLevel: (index: number) => void,
	 *   requestFullscreen: (options?: {refusalExpected?: boolean}) => void,
	 *   exitFullscreen: () => void,
	 *   focus: () => boolean,
	 *   destroy: () => void
	 * }}
	 */
	BS.components.player = function (options) {
		var view = BS.templates.clone('player');
		var element = /** @type {HTMLElement} */ (view.element);
		var video = /** @type {HTMLVideoElement} */ (view.refs.video);
		var message = /** @type {HTMLElement} */ (view.refs.message);
		var overlay = /** @type {HTMLElement} */ (view.refs.overlay);
		// The hls.js instance. The vendored library has no types.
		/** @type {any} */
		var hls = null;
		// The state of the current source, reset by load().
		// Whether the stream is ready to play, and whether it should play as
		// soon as it is (false after load() with autoplay: false, until play()).
		var ready = false;
		var playWhenReady = true;
		// True from a video error until playback runs again.
		var failed = false;
		// How many times hls.js was asked to recover from a video error, and
		// when it was last asked.
		var recoveries = 0;
		var recoveryStartedAt = 0;
		// The quality levels hls.js switched to, for error reports.
		/** @type {string[]} */
		var levelSwitches = [];
		// The watchdog that reports playback stuck at one position: the
		// interval, the position it last saw and since when, and whether
		// it has reported being stuck there.
		/** @type {?number} */
		var watchdog = null;
		var lastPosition = -1;
		var positionSince = 0;
		var stuckReported = false;
		// Where the mouse pointer was last seen over the video, if ever.
		/** @type {?{x: number, y: number}} */
		var pointer = null;

		// What to do if the latest fullscreen request is refused, in browsers
		// that say so only with an event.
		/** @type {?((error: unknown) => void)} */
		var onRefused = null;

		// The timer that hides the controls.
		/** @type {?number} */
		var idleTimer = null;

		video.onmousemove = function (event) {
			// Browsers also send mousemove when only the page under the
			// pointer changed, so the position has to differ.
			if (pointer && (pointer.x !== event.screenX || pointer.y !== event.screenY)) {
				showControls();
			}
			pointer = { x: event.screenX, y: event.screenY };
		};
		// In the capture phase, so the controls are back in time to handle
		// the same key press.
		document.addEventListener('keydown', showControls, true);
		document.addEventListener('fullscreenchange', onFullscreenChange);
		document.addEventListener('webkitfullscreenchange', onFullscreenChange);
		document.addEventListener('fullscreenerror', onFullscreenError);
		document.addEventListener('webkitfullscreenerror', onFullscreenError);

		function onFullscreenChange() {
			showControls();
			if (options.onFullscreenChange) {
				options.onFullscreenChange(isFullscreen(element));
			}
		}

		/**
		 * @param {Event} event
		 */
		function onFullscreenError(event) {
			var refused = onRefused;
			onRefused = null;
			if (refused) {
				refused(event.type + ' event');
			}
		}

		/**
		 * Asks for fullscreen. A refusal is reported as an error, or only noted
		 * as a breadcrumb when it is expected.
		 *
		 * @param {boolean} refusalExpected
		 */
		function enterFullscreen(refusalExpected) {
			/**
			 * @param {unknown} error
			 */
			function refused(error) {
				if (refusalExpected) {
					BS.logEvent('Fullscreen refused, as expected: ' + String(error));
				} else {
					BS.logError('Could not request fullscreen.', error);
				}
			}
			onRefused = requestFullscreen(element, refused) ? refused : null;
		}

		/**
		 * Shows the browser's controls and the pointer, and hides them again
		 * after a while without input. Browsers do that themselves, but not
		 * reliably: Samsung's TV browser leaves them showing when playback
		 * moves on to the next source, and Chrome while the video has focus.
		 * The controls stay off while an overlay shows.
		 */
		function showControls() {
			stopIdleTimer();
			if (overlay.hidden && !video.controls) {
				video.controls = true;
			}
			element.classList.remove('player-idle');
			idleTimer = window.setTimeout(hideControls, controlsIdleMs);
		}

		function hideControls() {
			idleTimer = null;
			if (!video.paused && isFullscreen(element)) {
				video.controls = false;
				element.classList.add('player-idle');
			}
		}

		function stopIdleTimer() {
			if (idleTimer !== null) {
				window.clearTimeout(idleTimer);
				idleTimer = null;
			}
		}

		video.onplay = function () {
			// A play key on the remote reaches the video without the controls.
			// Nothing may play unseen behind an overlay.
			if (!overlay.hidden) {
				video.pause();
			}
		};
		video.onended = function () {
			// Some TVs (Samsung Tizen) fire `ended` when playback fails. Moving
			// on then would skip episode after episode, so the video stays put.
			if (failed || endedEarly(video)) {
				BS.logError('Video stopped before the end, not moving on.', describePlayback());
				return;
			}
			options.onEnded();
		};
		video.onerror = function () {
			var details = describePlayback();
			failed = true;
			if (!hls || recoveries >= maxRecoveries) {
				BS.logError('Video error.', details);
				return;
			}
			recoveries += 1;
			recoveryStartedAt = Date.now();
			BS.logError('Video error, recovering (attempt ' + recoveries + ').', details);
			// hls.js's documented recovery for decode errors: reattach the
			// media, and if that wasn't enough, also try the other AAC codec.
			if (recoveries > 1) {
				hls.swapAudioCodec();
			}
			hls.recoverMediaError();
			// Reattaching loads a new source, which pauses the video.
			video.oncanplay = function () {
				video.oncanplay = null;
				if (playWhenReady) {
					play(video);
				}
			};
		};
		video.onplaying = function (event) {
			noteVideoEvent(event);
			showControls();
			if (failed && recoveries > 0) {
				BS.logError(
					'Recovered from video error.',
					'after ' +
						seconds((Date.now() - recoveryStartedAt) / 1000) +
						' and ' +
						recoveries +
						' attempts, ' +
						describePlayback()
				);
			}
			failed = false;
		};
		video.onpause = function (event) {
			noteVideoEvent(event);
			showControls();
		};
		video.onwaiting = noteVideoEvent;
		video.onseeking = noteVideoEvent;
		video.onstalled = noteVideoEvent;
		video.ontimeupdate = function () {
			if (options.onTime) {
				options.onTime(video.currentTime, video.duration);
			}
		};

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

		function stopWatchdog() {
			if (watchdog !== null) {
				window.clearInterval(watchdog);
				watchdog = null;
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

		function stop() {
			if (hls && hls.destroy) {
				hls.destroy();
			}
			hls = null;
			ready = false;
			stopWatchdog();
			video.onloadedmetadata = null;
			video.oncanplay = null;
			video.pause();
			video.removeAttribute('src');
		}

		function start() {
			play(video);
			enterFullscreen(false);
		}

		function onReady() {
			ready = true;
			if (playWhenReady) {
				start();
			}
		}

		/**
		 * Shows text in place of the video, which is taken out of the page.
		 *
		 * @param {string} text
		 */
		function showMessage(text) {
			stop();
			if (video.parentNode) {
				element.removeChild(video);
			}
			message.textContent = text;
			message.hidden = false;
		}

		/**
		 * Plays a new source in the same <video> element. The player stays in
		 * fullscreen when moving on to the next source, which matters because
		 * browsers only allow entering fullscreen from a user gesture.
		 *
		 * With autoplay: false the source loads, but waits for play().
		 *
		 * @param {{src: string, poster?: string, autoplay?: boolean}} source
		 */
		function load(source) {
			// hls.js, from the vendored script. It has no types.
			var Hls = /** @type {any} */ (window).Hls;

			stop();
			BS.logEvent('Load ' + source.src);
			playWhenReady = source.autoplay !== false;
			// The attribute would otherwise start playback by itself.
			video.autoplay = playWhenReady;
			failed = false;
			recoveries = 0;
			levelSwitches = [];
			lastPosition = -1;
			stuckReported = false;
			watchdog = window.setInterval(checkStuck, 1000);
			if (!video.parentNode) {
				element.insertBefore(video, message);
			}
			message.hidden = true;
			video.poster = source.poster || '';
			options.onLevels([]);

			if (Hls && Hls.isSupported && Hls.isSupported()) {
				BS.setErrorContext('player', 'hls.js ' + Hls.version);
				hls = attachHls(
					Hls,
					video,
					source.src,
					function (levels) {
						options.onLevels(levels);
						onReady();
					},
					function (level) {
						var switched = describeLevel(hls, level) + ' at ' + seconds(video.currentTime);
						levelSwitches.push(switched);
						BS.logEvent('hls.js switched to level ' + switched);
					}
				);
				return;
			}

			if (video.canPlayType('application/vnd.apple.mpegURL')) {
				BS.setErrorContext('player', 'native HLS');
				video.src = source.src;
				video.onloadedmetadata = onReady;
				return;
			}

			BS.setErrorContext('player', 'none');
			showMessage('Hesin kaga dugir ikki at spæla video.');
		}

		return {
			element: element,
			load: load,

			// Retain focus and fullscreen on the same player during the scene.
			unload: function () {
				stop();
				options.onLevels([]);
			},

			/**
			 * Starts a source loaded with autoplay: false, now or as soon as
			 * it is ready.
			 */
			play: function () {
				playWhenReady = true;
				video.autoplay = true;
				if (ready) {
					start();
				}
			},

			showMessage: showMessage,

			/**
			 * Shows an element over the video, filling the player, also in
			 * fullscreen. Replaces the overlay that shows, if any. The
			 * browser's controls are off until hideOverlay(), and the video
			 * can't be played.
			 *
			 * @param {Element} content
			 */
			showOverlay: function (content) {
				BS.dom.clear(overlay);
				overlay.appendChild(content);
				overlay.hidden = false;
				video.controls = false;
			},

			hideOverlay: function () {
				BS.dom.clear(overlay);
				overlay.hidden = true;
				showControls();
			},

			/**
			 * Picks a quality level by its index in the levels given to
			 * onLevels, or -1 for automatic.
			 *
			 * @param {number} index
			 */
			setLevel: function (index) {
				if (hls) {
					BS.logEvent(
						'Quality picked by hand: ' + (index === -1 ? 'automatic' : describeLevel(hls, index))
					);
					hls.currentLevel = index;
				}
			},

			/**
			 * Asks for fullscreen, which browsers may refuse. That is reported
			 * as an error, unless the caller expects it.
			 *
			 * @param {{refusalExpected?: boolean}=} options
			 */
			requestFullscreen: function (options) {
				enterFullscreen(!!(options && options.refusalExpected));
			},

			exitFullscreen: function () {
				exitFullscreen(element);
			},

			/**
			 * Focuses the video, so OK/Enter controls playback when the
			 * player isn't fullscreen. Returns false, and focuses nothing,
			 * when a message shows instead of the video.
			 */
			focus: function () {
				if (!video.parentNode) {
					return false;
				}
				video.focus();
				return true;
			},

			destroy: function () {
				document.removeEventListener('keydown', showControls, true);
				document.removeEventListener('fullscreenchange', onFullscreenChange);
				document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
				document.removeEventListener('fullscreenerror', onFullscreenError);
				document.removeEventListener('webkitfullscreenerror', onFullscreenError);
				stopIdleTimer();
				video.onmousemove = null;
				video.onplay = null;
				video.onended = null;
				video.onerror = null;
				video.onplaying = null;
				video.onpause = null;
				video.onwaiting = null;
				video.onseeking = null;
				video.onstalled = null;
				video.ontimeupdate = null;
				stop();
			}
		};
	};

	// How often hls.js may try to recover from video errors per source.
	var maxRecoveries = 3;
	// `ended` this many seconds or more before the duration is a failure.
	var endedEarlySeconds = 10;
	// Playback stuck at one position this long is reported.
	var stuckReportMs = 10000;
	// How long the controls stay in fullscreen without input.
	var controlsIdleMs = 4000;

	/**
	 * Whether the video says it ended while its position is still well
	 * before its duration. False when the duration isn't known.
	 *
	 * @param {HTMLVideoElement} video
	 * @returns {boolean}
	 */
	function endedEarly(video) {
		return isFinite(video.duration) && video.duration - video.currentTime >= endedEarlySeconds;
	}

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
	 * @param {any} hls the hls.js instance, which has no types
	 * @param {number} index
	 * @returns {string}
	 */
	function describeLevel(hls, index) {
		var level = hls && hls.levels ? hls.levels[index] : null;
		return index + (level && level.height ? ' (' + level.height + 'p)' : '');
	}

	/**
	 * @param {any} Hls the hls.js constructor, which has no types
	 * @param {HTMLVideoElement} video
	 * @param {string} src
	 * @param {(levels: Level[]) => void} onReady called once the stream's
	 *   levels are known
	 * @param {(level: number) => void} onLevelSwitched called with the index
	 *   of each quality level hls.js switches to
	 * @returns {any} the hls.js instance, which has no types
	 */
	function attachHls(Hls, video, src, onReady, onLevelSwitched) {
		var hls = new Hls({
			enableWorker: false,
			// hls.js would otherwise buffer up to 60 MB ahead, about 80
			// seconds of 1080p. Samsung's Tizen TVs run out of buffer space
			// before that (bufferFullError), and then fail to decode.
			maxBufferLength: 30,
			maxMaxBufferLength: 30,
			maxBufferSize: 20 * 1000 * 1000
		});

		hls.loadSource(src);
		hls.attachMedia(video);
		hls.on(Hls.Events.MANIFEST_PARSED, function () {
			onReady(hls.levels || []);
		});
		hls.on(
			Hls.Events.LEVEL_SWITCHED,
			/**
			 * @param {string} eventName
			 * @param {{level: number}} data
			 */
			function (eventName, data) {
				onLevelSwitched(data.level);
			}
		);
		hls.on(
			Hls.Events.ERROR,
			/**
			 * @param {string} eventName
			 * @param {HlsErrorData} data
			 */
			function (eventName, data) {
				if (data && data.fatal) {
					BS.logError('Fatal hls.js error, trying to recover.', data.type + ' ' + data.details);
					recover(hls, data);
				} else if (data) {
					// Often harmless, but useful before a failure.
					BS.logEvent('hls.js ' + data.type + ' ' + data.details);
				}
			}
		);
		return hls;
	}

	/**
	 * Tries to recover from a fatal hls.js error.
	 *
	 * @param {any} hls the hls.js instance, which has no types
	 * @param {HlsErrorData} data
	 */
	function recover(hls, data) {
		if (data.type === 'networkError') {
			hls.startLoad();
			return;
		}
		if (data.type === 'mediaError') {
			hls.recoverMediaError();
		}
	}

	/**
	 * The prefixed fullscreen APIs of older browsers, which TypeScript's DOM
	 * library doesn't include.
	 *
	 * @typedef {Object} PrefixedFullscreenElement
	 * @property {() => void=} webkitRequestFullscreen
	 * @property {() => void=} webkitRequestFullScreen
	 * @property {() => void=} mozRequestFullScreen
	 * @property {() => void=} msRequestFullscreen
	 *
	 * @typedef {Object} PrefixedFullscreenDocument
	 * @property {?Element=} webkitFullscreenElement
	 * @property {?Element=} webkitCurrentFullScreenElement
	 * @property {() => void=} webkitExitFullscreen
	 * @property {() => void=} webkitCancelFullScreen
	 * @property {() => void=} mozCancelFullScreen
	 * @property {() => void=} msExitFullscreen
	 */

	/**
	 * @param {HTMLElement} element
	 * @returns {boolean}
	 */
	function isFullscreen(element) {
		var doc = /** @type {Document & PrefixedFullscreenDocument} */ (document);
		return (
			(doc.fullscreenElement ||
				doc.webkitFullscreenElement ||
				doc.webkitCurrentFullScreenElement) === element
		);
	}

	/**
	 * @param {HTMLElement} element
	 * @param {(error: unknown) => void} onRefused called if the call throws or
	 *   its promise is rejected
	 * @returns {boolean} whether only a fullscreenerror event can still tell
	 *   that the request was refused
	 */
	function requestFullscreen(element, onRefused) {
		var prefixed = /** @type {HTMLElement & PrefixedFullscreenElement} */ (element);
		var request;
		if (isFullscreen(element)) {
			return false;
		}
		request =
			prefixed.requestFullscreen ||
			prefixed.webkitRequestFullscreen ||
			prefixed.webkitRequestFullScreen ||
			prefixed.mozRequestFullScreen ||
			prefixed.msRequestFullscreen;
		if (!request) {
			return false;
		}
		try {
			return !catchRejection(request.call(element), onRefused);
		} catch (error) {
			onRefused(error);
			return false;
		}
	}

	/**
	 * Leaves fullscreen, if the element is what shows in it.
	 *
	 * @param {HTMLElement} element
	 */
	function exitFullscreen(element) {
		var doc = /** @type {Document & PrefixedFullscreenDocument} */ (document);
		var exit;
		if (!isFullscreen(element)) {
			return;
		}
		exit =
			doc.exitFullscreen ||
			doc.webkitExitFullscreen ||
			doc.webkitCancelFullScreen ||
			doc.mozCancelFullScreen ||
			doc.msExitFullscreen;
		if (exit) {
			try {
				reportRejection(exit.call(doc), 'Could not leave fullscreen.');
			} catch (error) {
				BS.logError('Could not leave fullscreen.', error);
			}
		}
	}

	/**
	 * @param {HTMLMediaElement} media
	 */
	function play(media) {
		try {
			reportRejection(media.play(), 'Could not start media playback.');
		} catch (error) {
			BS.logError('Could not start media playback.', error);
		}
	}

	/**
	 * Reports the failure of a call that may return a promise.
	 *
	 * @param {unknown} result what the call returned
	 * @param {string} message
	 */
	function reportRejection(result, message) {
		catchRejection(result, function (error) {
			BS.logError(message, error);
		});
	}

	/**
	 * Newer browsers, such as Samsung's, return a promise from play() and
	 * the fullscreen calls, and tell of failures through it. Older ones,
	 * such as the LG's, return nothing. An AbortError only means a new
	 * source was loaded before playback started, so it is ignored.
	 *
	 * @param {unknown} result what the call returned
	 * @param {(error: unknown) => void} onRejected
	 * @returns {boolean} whether the result is a promise
	 */
	function catchRejection(result, onRejected) {
		var thenable = /** @type {?{then?: unknown}} */ (result);
		if (!thenable || typeof thenable.then !== 'function') {
			return false;
		}
		thenable.then(null, function (/** @type {?{name?: string}} */ error) {
			if (!error || error.name !== 'AbortError') {
				onRejected(error);
			}
		});
		return true;
	}
})(window, document);
