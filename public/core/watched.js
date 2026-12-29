// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	/** @typedef {Record<string, string[]>} HistoryByShow */

	/** @returns {HistoryByShow} */
	function read() {
		var stored = BS.storage.read('watched');
		/** @type {HistoryByShow} */
		var result = Object.create(null);
		Object.keys(stored).forEach(function (id) {
			var entries = stored[id];
			if (Array.isArray(entries)) {
				result[id] = entries.filter(function (entry) {
					return typeof entry === 'string';
				});
			}
		});
		return result;
	}

	var history = BS.state(read());
	BS.storage.onChange('watched', function () {
		history.val = read();
	});

	/** @param {Show} show @param {string[]} ids */
	function save(show, ids) {
		/** @type {HistoryByShow} */
		var next = Object.create(null);
		Object.keys(history.val).forEach(function (key) {
			if (key !== show.id) next[key] = history.val[key];
		});
		if (ids.length) next[show.id] = ids;
		if (!BS.storage.write('watched', next)) return false;
		history.val = next;
		return true;
	}

	BS.watched = {
		setWatched: function (show, episode) {
			var ids = history.val[show.id] || [];
			return ids.indexOf(episode.id) >= 0 || save(show, ids.concat(episode.id));
		},
		isWatched: function (show, episode) {
			var ids = history.val[show.id];
			return !!ids && ids.indexOf(episode.id) >= 0;
		},
		clearWatched: function (show) {
			return save(show, []);
		}
	};
})(window);
