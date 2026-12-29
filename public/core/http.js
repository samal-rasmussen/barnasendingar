// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;

	var http = {};

	/**
	 * Report the parsed catalogue or a single error, even if a timed-out
	 * request later fires both readystatechange and error.
	 * @param {string} url
	 * @param {(error: ?Error, result?: unknown) => void} callback
	 * @param {number=} timeoutMs
	 */
	http.getJson = function (url, callback, timeoutMs) {
		var xhr = new XMLHttpRequest();
		var finished = false;
		/** @type {?number} */
		var timer = null;

		/**
		 * @param {?Error} error
		 * @param {unknown=} result
		 */
		function finish(error, result) {
			if (finished) {
				return;
			}
			finished = true;
			if (timer !== null) {
				window.clearTimeout(timer);
				timer = null;
			}
			callback(error, result);
		}

		xhr.open('GET', url, true);
		xhr.onreadystatechange = function () {
			if (xhr.readyState !== 4 || finished) {
				return;
			}
			if (xhr.status < 200 || xhr.status >= 300) {
				finish(new Error('Could not load ' + url));
				return;
			}
			var result;
			try {
				result = JSON.parse(xhr.responseText);
			} catch (error) {
				BS.logError('Could not parse JSON from ' + url, error);
				finish(/** @type {SyntaxError} */ (error));
				return;
			}
			finish(null, result);
		};
		xhr.onerror = function () {
			finish(new Error('Could not load ' + url));
		};

		if (timeoutMs && timeoutMs > 0) {
			timer = window.setTimeout(function () {
				timer = null;
				BS.logError('Timed out loading ' + url, null);
				finish(new Error('Timed out loading ' + url));
				try {
					xhr.abort();
				} catch (error) {
					BS.logError('Could not abort request for ' + url, error);
				}
			}, timeoutMs);
		}

		xhr.send();
	};

	BS.http = http;
})(window);
