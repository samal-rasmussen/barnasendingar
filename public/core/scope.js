// @ts-check
(function (window) {
	'use strict';

	// A page or component owns the resources it opens. Release them in reverse
	// order so listeners are detached before their targets are destroyed.
	window.BS.createScope = function () {
		/** @type {Array<() => void>} */
		var cleanups = [];

		return {
			cleanup: function (release) {
				cleanups.push(release);
			},
			listen: function (target, type, handler, capture) {
				var listener = /** @type {EventListener} */ (handler);
				target.addEventListener(type, listener, !!capture);
				cleanups.push(function () {
					target.removeEventListener(type, listener, !!capture);
				});
			},
			interval: function (callback, ms) {
				var id = window.setInterval(callback, ms);
				cleanups.push(function () {
					window.clearInterval(id);
				});
			},
			// A reschedulable timeout. Repeated input owns just one cleanup.
			timer: function (callback) {
				/** @type {number|undefined} */
				var id;
				function cancel() {
					window.clearTimeout(id);
				}
				cleanups.push(cancel);
				return function (ms) {
					cancel();
					id = window.setTimeout(callback, ms);
				};
			},
			destroy: function () {
				var release;
				while ((release = cleanups.pop())) {
					try {
						release();
					} catch (error) {
						window.BS.logError('Could not release a resource.', error);
					}
				}
			}
		};
	};
})(window);
