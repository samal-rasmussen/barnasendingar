// @ts-check
(function (window) {
	'use strict';

	// A write retires one revision. Computed values remember the revisions
	// they read, so even nested calculations see the latest values regardless
	// of the order in which the DOM bindings run.
	/** @typedef {Record<string, () => void>} Listeners */
	/** @typedef {{stale: boolean, listeners: Listeners}} Revision */
	/** @type {Revision[] | undefined} */
	var collecting;
	var nextId = 0;
	/** @type {Listeners | undefined} */
	var pending;

	/** @param {Revision} revision */
	function track(revision) {
		if (collecting && collecting.indexOf(revision) < 0) collecting.push(revision);
	}

	// Snapshot the IDs. A binding can remove another binding (e.g. a row)
	// during the same write. Let all remaining bindings run before reporting
	// an error to the caller.
	/** @param {Listeners} listeners */
	function notify(listeners) {
		var failure;
		var ids = Object.keys(listeners);
		if (pending) {
			for (var j = 0; j < ids.length; j++) pending[ids[j]] = listeners[ids[j]];
			return;
		}
		for (var i = 0; i < ids.length; i++) {
			var id = ids[i];
			if (!(id in listeners)) continue;
			try {
				listeners[id]();
			} catch (error) {
				if (!failure) failure = { error: error };
				else window.BS.logError('Another binding failed.', error);
			}
		}
		if (failure) throw failure.error;
	}

	// Writes invalidate cached values immediately. Delay only subscribers,
	// once per ID, until the outermost batch finishes.
	window.BS.batch = function (update) {
		if (pending) {
			update();
			return;
		}
		/** @type {Listeners} */
		var queue = Object.create(null);
		pending = queue;
		var failure;
		try {
			update();
		} catch (error) {
			failure = { error: error };
		}
		pending = undefined;
		try {
			notify(queue);
		} catch (error) {
			if (!failure) throw error;
			window.BS.logError('A binding failed during a failed batch.', error);
		}
		if (failure) throw failure.error;
	};

	/**
	 * @template T
	 * @param {() => T} compute
	 * @returns {Readable<T>}
	 */
	function derive(compute) {
		/** @type {Revision[] | undefined} */
		var dependencies;
		/** @type {T} */
		var value;
		var computing = false;

		function read() {
			if (
				!dependencies ||
				dependencies.some(function (revision) {
					return revision.stale;
				})
			) {
				if (computing) throw new Error('Circular derived value.');
				computing = true;
				var outer = collecting;
				collecting = [];
				try {
					value = compute();
					dependencies = collecting;
				} finally {
					computing = false;
					collecting = outer;
				}
			}
			if (collecting) dependencies.forEach(track);
			return value;
		}

		return {
			get val() {
				return read();
			},
			subscribe: function (apply) {
				var id = ++nextId;
				/** @type {Revision[]} */
				var watching = [];
				/** @type {T} */
				var previous;
				var first = true;
				var stopped = false;

				function detach() {
					watching.forEach(function (revision) {
						delete revision.listeners[id];
					});
				}

				function refresh() {
					if (stopped) return;
					var next = read();
					detach();
					watching = dependencies || [];
					watching.forEach(function (revision) {
						revision.listeners[id] = refresh;
					});
					if (first || next !== previous) {
						first = false;
						previous = next;
						apply(next);
					}
				}

				try {
					refresh();
				} catch (error) {
					detach();
					throw error;
				}
				return function () {
					stopped = true;
					detach();
				};
			}
		};
	}

	window.BS.derive = derive;
	window.BS.state = function (value) {
		/** @type {Listeners} */
		var listeners = Object.create(null);
		var revision = { stale: false, listeners: listeners };
		var signal = derive(function () {
			track(revision);
			return value;
		});
		return {
			get val() {
				return signal.val;
			},
			set val(next) {
				if (value === next) return;
				value = next;
				revision.stale = true;
				revision = { stale: false, listeners: listeners };
				notify(listeners);
			},
			subscribe: signal.subscribe
		};
	};
})(window);
