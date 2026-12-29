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

	/** @param {unknown} value @returns {value is string} */
	function text(value) {
		return typeof value === 'string' && value.trim().length > 0;
	}

	/** @param {unknown} item @param {Record<string,boolean>} seen
	 * @returns {item is Record<string,unknown>} */
	function validItem(item, seen) {
		if (!item || typeof item !== 'object' || !('id' in item) || !text(item.id) || seen[item.id])
			return false;
		seen[item.id] = true;
		return 'title' in item && text(item.title) && 'img' in item && text(item.img);
	}

	// Queues follow episode IDs across shows, so uniqueness is catalogue-wide.
	/** @param {unknown} value @returns {value is Show[]} */
	function validCatalogue(value) {
		/** @type {Record<string,boolean>} */
		var showsSeen = Object.create(null);
		/** @type {Record<string,boolean>} */
		var episodesSeen = Object.create(null);
		return (
			Array.isArray(value) &&
			value.length > 0 &&
			value.every(function (/** @type {unknown} */ show) {
				if (!validItem(show, showsSeen) || !Array.isArray(show.episodes) || !show.episodes.length)
					return false;
				return show.episodes.every(function (/** @type {unknown} */ episode) {
					if (!validItem(episode, episodesSeen)) return false;
					var seconds = episode.durationSec;
					return (
						(episode.mediaId === undefined || text(episode.mediaId)) &&
						(seconds === undefined ||
							(typeof seconds === 'number' && seconds > 0 && seconds % 1 === 0))
					);
				});
			})
		);
	}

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
				if (!validCatalogue(result)) {
					callback(new Error('Invalid show catalogue.'));
					return;
				}
				shows = result;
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
