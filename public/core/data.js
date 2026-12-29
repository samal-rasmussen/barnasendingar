// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;

	/** @type {Show[]} */
	var shows = [];
	/** @type {Object<string, Show>} */
	var showById = Object.create(null);

	var data = {};

	data.loadShowsTimeoutMs = 20000;

	/**
	 * Loads the show catalogue. Until it has loaded, there are no shows. The
	 * callback is called exactly once, with an error if loading fails.
	 *
	 * @param {(error: ?Error) => void} callback
	 */
	data.load = function (callback) {
		BS.http.getJson(
			'/assets/shows.json',
			function (error, result) {
				var i;
				if (error) {
					callback(error);
					return;
				}
				shows = /** @type {Show[]} */ (result);
				showById = Object.create(null);
				for (i = 0; i < shows.length; i += 1) {
					showById[shows[i].id] = shows[i];
				}
				callback(null);
			},
			data.loadShowsTimeoutMs
		);
	};

	/**
	 * @returns {Show[]} every show, in catalogue order
	 */
	data.getShows = function () {
		return shows;
	};

	/**
	 * @param {ShowId} id
	 * @returns {Show|undefined}
	 */
	data.getShow = function (id) {
		return showById[id];
	};

	/**
	 * @param {Show} show
	 * @param {EpisodeId} id
	 * @returns {Episode|undefined}
	 */
	data.getEpisode = function (show, id) {
		for (var i = 0; i < show.episodes.length; i += 1) {
			if (show.episodes[i].id === id) return show.episodes[i];
		}
		return undefined;
	};

	/**
	 * The episode after the given one in the show, matched by ID.
	 *
	 * @param {Show} show
	 * @param {Episode} episode
	 * @returns {Episode|undefined} undefined after the last episode
	 */
	data.getNextEpisode = function (show, episode) {
		var i;
		for (i = 0; i < show.episodes.length; i += 1) {
			if (show.episodes[i].id === episode.id) {
				return show.episodes[i + 1];
			}
		}
		return undefined;
	};

	/**
	 * The address of an episode's HLS master playlist on KVF's video server.
	 *
	 * @param {MediaId} mediaId
	 * @returns {string}
	 */
	data.playlistUrl = function (mediaId) {
		return (
			'https://vod.kringvarp.fo/redirect/video/_definst_/smil:smil/video/' +
			mediaId +
			'.smil?type=m3u8'
		);
	};

	BS.data = data;
})(window);
