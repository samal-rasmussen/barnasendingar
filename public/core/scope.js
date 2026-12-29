// @ts-check
(function (window) {
	'use strict';

	// A page or component owns the resources it opens. Release them in reverse
	// order so listeners are detached before their targets are destroyed.
	window.BS.createScope = function () {
		/** @type {Array<() => void>} */
		var cleanups = [];
		var destroyed = false;

		/** @param {() => void} release */
		function run(release) {
			try {
				release();
			} catch (error) {
				window.BS.logError('Could not release a resource.', error);
			}
		}

		/** @param {() => void} callback */
		function guard(callback) {
			return function () {
				if (!destroyed) callback();
			};
		}

		return {
			cleanup: function (release) {
				if (destroyed) run(release);
				else cleanups.push(release);
			},
			listen: function (target, type, handler, capture) {
				if (destroyed) return;
				var listener = /** @type {EventListener} */ (handler);
				target.addEventListener(type, listener, !!capture);
				cleanups.push(function () {
					target.removeEventListener(type, listener, !!capture);
				});
			},
			interval: function (callback, ms) {
				if (destroyed) return;
				var id = window.setInterval(guard(callback), ms);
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
				if (!destroyed) cleanups.push(cancel);
				var fire = guard(callback);
				return function (ms) {
					if (destroyed) return;
					cancel();
					id = window.setTimeout(fire, ms);
				};
			},
			destroy: function () {
				destroyed = true;
				var release;
				while ((release = cleanups.pop())) run(release);
			}
		};
	};
})(window);
