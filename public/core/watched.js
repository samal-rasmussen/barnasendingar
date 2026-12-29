// @ts-check
/** @typedef {Record<string, string[]>} HistoryByShow */
(function (window) {
	'use strict';

	var BS = window.BS;
	var storageKey = /** @type {const} */ ('viewing:watched');

	var history = BS.state(BS.storage.read(storageKey));
	BS.storage.onChange(storageKey, function () {
		history.val = BS.storage.read(storageKey);
	});

	/** @param {Show} show @param {string[]} ids */
	function save(show, ids) {
		/** @type {HistoryByShow} */
		var next = Object.create(null);
		Object.keys(history.val).forEach(function (key) {
			if (key !== show.id) next[key] = history.val[key];
		});
		if (ids.length) next[show.id] = ids;
		if (!BS.storage.write(storageKey, next)) return false;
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
