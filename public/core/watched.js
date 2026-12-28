// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;
	var storageKey = 'watched';

	BS.watched = {};

	/**
	 * @typedef {import('../../scripts/shared-types').Show} Show
	 * @typedef {import('../../scripts/shared-types').Episode} Episode
	 * @typedef {Object<string, Object<string, boolean>>} WatchedState
	 *   Show title to episode sortKey to true.
	 */

	/**
	 * @returns {WatchedState}
	 */
	function getAll() {
		return BS.storage.read(storageKey);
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
	BS.watched.setWatched = function (show, episode) {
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
	BS.watched.isWatched = function (show, episode) {
		var watched = getAll();
		return watched[show.title] != null && watched[show.title][episode.sortKey] === true;
	};

	/**
	 * @param {Show} show
	 */
	BS.watched.clearWatched = function (show) {
		var watched = getAll();
		delete watched[show.title];
		saveAll(watched);
	};
})(window);
