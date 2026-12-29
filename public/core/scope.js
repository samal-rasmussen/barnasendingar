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
