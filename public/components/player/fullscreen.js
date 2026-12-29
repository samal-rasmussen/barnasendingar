// @ts-check
(function (window, document) {
	'use strict';

	/** @type {PlayerBS} */
	var BS = window.BS;

	var controlsIdleMs = 4000;
	BS.playback.fullscreen = function (element, video, overlay, onChange) {
		var scope = BS.createScope();
		// Where the mouse pointer was last seen over the video, if ever.
		/** @type {?{x: number, y: number}} */
		var pointer = null;

		// What to do if the latest fullscreen request is refused, in browsers
		// that say so only with an event.
		/** @type {?((error: unknown) => void)} */
		var onRefused = null;

		var scheduleHide = scope.timer(hideControls);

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
		scope.listen(document, 'keydown', showControls, true);
		scope.listen(document, 'fullscreenchange', onFullscreenChange);
		scope.listen(document, 'webkitfullscreenchange', onFullscreenChange);
		scope.listen(document, 'fullscreenerror', onFullscreenError);
		scope.listen(document, 'webkitfullscreenerror', onFullscreenError);

		function onFullscreenChange() {
			showControls();
			if (onChange) {
				onChange(isFullscreen(element));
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
			if (overlay.hidden && !video.controls) {
				video.controls = true;
			}
			element.classList.remove('player-idle');
			scheduleHide(controlsIdleMs);
		}

		function hideControls() {
			if (!video.paused && isFullscreen(element)) {
				video.controls = false;
				element.classList.add('player-idle');
			}
		}

		return {
			enter: enterFullscreen,
			exit: function () {
				exitFullscreen(element);
			},
			showControls: showControls,
			destroy: function () {
				video.onmousemove = null;
				scope.destroy();
			}
		};
	};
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
			return !BS.playback.catchRejection(request.call(element), onRefused);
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
				BS.playback.catchRejection(exit.call(doc), function (error) {
					BS.logError('Could not leave fullscreen.', error);
				});
			} catch (error) {
				BS.logError('Could not leave fullscreen.', error);
			}
		}
	}
})(window, document);
