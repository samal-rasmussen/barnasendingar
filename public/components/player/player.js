// @ts-check

/**
 * @typedef {{src: string, poster?: string, autoplay?: boolean}} VideoSource
 * @typedef {{height?: number, bitrate?: number}} QualityLevel
 *   The parts of an hls.js quality level that callers use.
 */

/**
 * A video player for HLS streams. It plays through hls.js where the
 * browser supports it, otherwise through the browser's own HLS support,
 * and otherwise shows a message. It starts playback and asks for
 * fullscreen once a stream is ready. The player's element goes fullscreen,
 * not the <video>, because nothing can be drawn over a fullscreen <video>.
 *
 * @callback PlayerFactory
 * @param {{
 *   onBack?: () => void,
 *   onEnded: () => void,
 *   onLevels: (levels: QualityLevel[]) => void,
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
 *   load: (source: VideoSource) => void,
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
(function (window) {
	'use strict';

	/** @type {PlayerBS} */
	var BS = window.BS;
	var h = BS.html;

	// Private helpers in this folder load before the first player is made.
	BS.playback = /** @type {PlayerBS['playback']} */ ({});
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
	BS.playback.catchRejection = function (result, onRejected) {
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
	};
	BS.components.player = function (options) {
		var video = h.video({
			className: 'player-video',
			controls: true,
			tabIndex: 0,
			autoplay: true,
			preload: 'metadata'
		});
		video.setAttribute('playsinline', '');
		video.setAttribute('webkit-playsinline', '');
		var message = h.div({ className: 'player-message panel', hidden: true });
		var overlay = h.div({ className: 'player-overlay', hidden: true });
		var element = h.div({ className: 'player' }, video, message, overlay);
		var fullscreen = BS.playback.fullscreen(element, video, overlay, options.onFullscreenChange);
		/** @type {VideoStream | undefined} */
		var stream;
		/** @type {HTMLButtonElement | undefined} */
		var retry;

		// The remote's play key can reach a video even with controls off.
		video.onplay = function () {
			if (!overlay.hidden) video.pause();
		};

		function stop() {
			if (stream) stream.destroy();
			stream = undefined;
			retry = undefined;
			BS.dom.clear(message);
			message.classList.remove('player-failure');
			message.hidden = true;
		}

		/** @param {string} text */
		function showMessage(text) {
			stop();
			if (video.parentNode) element.removeChild(video);
			message.textContent = text;
			message.hidden = false;
		}

		/** @param {VideoSource} source */
		function showFailure(source) {
			showMessage('Tað bar ikki til at spæla partin.');
			message.classList.add('player-failure');
			fullscreen.showControls();
			options.onLevels([]);
			retry = h.button(
				{
					className: 'button',
					onclick: function () {
						load({ src: source.src, poster: source.poster });
						focus();
					}
				},
				'Royn aftur'
			);
			message.appendChild(
				h.div(
					{ className: 'player-actions', onkeydown: BS.input.navigateButtons },
					retry,
					options.onBack
						? h.button({ className: 'button', onclick: options.onBack }, 'Aftur')
						: null
				)
			);
			message.hidden = !overlay.hidden;
			if (overlay.hidden) retry.focus();
		}

		function focus() {
			if (retry && overlay.hidden) retry.focus();
			else if (video.parentNode) video.focus();
			else return false;
			return true;
		}

		// Keep the same video and fullscreen container across autoplay.
		/** @param {VideoSource} source */
		function load(source) {
			stop();
			if (!video.parentNode) element.insertBefore(video, message);
			video.poster = source.poster || '';
			options.onLevels([]);
			stream = BS.playback.stream(video, {
				onLevels: options.onLevels,
				onTime: options.onTime,
				onEnded: options.onEnded,
				showControls: fullscreen.showControls,
				onStart: function () {
					fullscreen.enter(false);
				},
				onFailure: function () {
					showFailure(source);
				},
				onUnsupported: function () {
					showMessage('Hesin kaga dugir ikki at spæla video.');
				}
			});
			stream.load(source);
		}

		return {
			element: element,
			load: load,
			unload: function () {
				stop();
				options.onLevels([]);
			},
			play: function () {
				if (stream) stream.play();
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
				fullscreen.showControls();
				if (retry) {
					message.hidden = false;
					retry.focus();
				}
			},

			setLevel: function (index) {
				if (stream) stream.setLevel(index);
			},
			requestFullscreen: function (request) {
				fullscreen.enter(!!(request && request.refusalExpected));
			},
			exitFullscreen: fullscreen.exit,
			focus: focus,
			destroy: function () {
				fullscreen.destroy();
				video.onplay = null;
				stop();
			}
		};
	};
})(window);
