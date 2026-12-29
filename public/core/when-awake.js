// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;
	// How often to check whether the app is awake again.
	var checkIntervalMs = 30 * 1000;

	/**
	 * Calls back once the app is awake. Looks every 30 seconds and when the
	 * tab is shown, but not while it is hidden. The episode page uses it too,
	 * for the end of a trip in fullscreen.
	 *
	 * @param {() => void} callback may be called again until stopped
	 * @returns {() => void} stops waiting
	 */
	BS.whenAwake = function (callback) {
		var timer = window.setInterval(check, checkIntervalMs);

		function check() {
			if (!document.hidden && BS.limit.status() !== 'asleep') {
				callback();
			}
		}

		document.addEventListener('visibilitychange', check);
		return function () {
			window.clearInterval(timer);
			document.removeEventListener('visibilitychange', check);
		};
	};
})(window, document);
