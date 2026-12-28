// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	var storageKey = 'watched';

	var history = {};

	/**
	 * @typedef {Object<string, Object<string, boolean>>} WatchedState
	 *   Show title to episode sortKey to true.
	 */

	/**
	 * @returns {WatchedState}
	 */
	function getAll() {
		return /** @type {WatchedState} */ (BS.storage.read(storageKey));
	}

	/**
	 * @param {WatchedState} watched
	 */
	function saveAll(watched) {
		BS.storage.write(storageKey, watched);
	}

	/**
	 * @param {Show} show
	 * @param {Episode} episode
	 */
	history.setWatched = function (show, episode) {
		var watched = getAll();
		if (watched[show.title] == null) {
			watched[show.title] = {};
		}
		watched[show.title][episode.sortKey] = true;
		saveAll(watched);
	};

	/**
	 * @param {Show} show
	 * @param {Episode} episode
	 * @returns {boolean}
	 */
	history.isWatched = function (show, episode) {
		var watched = getAll();
		return watched[show.title] != null && watched[show.title][episode.sortKey] === true;
	};

	/**
	 * @param {Show} show
	 */
	history.clearWatched = function (show) {
		var watched = getAll();
		delete watched[show.title];
		saveAll(watched);
	};

	BS.watched = history;
})(window);
