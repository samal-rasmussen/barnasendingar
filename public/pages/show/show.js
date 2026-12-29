// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;

	var page = {};
	BS.pages.show = page;

	// The episode that was open last, so coming back focuses its tile. The
	// episode page sets it, which also covers moving on to the next episode
	// and opening an episode by its address.
	/** @type {?{show: ShowId, id: EpisodeId}} */
	var lastEpisode = null;

	/**
	 * Remembers the episode as the one open last.
	 *
	 * @param {Show} show
	 * @param {Episode} episode
	 */
	page.rememberEpisode = function (show, episode) {
		lastEpisode = { show: show.id, id: episode.id };
	};

	/**
	 * @param {HTMLElement} root
	 * @param {Show} show
	 */
	page.render = function (root, show) {
		var back = h.iconButton('back', 'Aftur', function () {
			BS.router.back('home');
		});
		var nothingWatched = BS.derive(function () {
			return !show.episodes.some(function (episode) {
				return BS.watched.isWatched(show, episode);
			});
		});
		var clear = h.button(
			{ className: 'button header-reset', 'aria-disabled': nothingWatched },
			'Nulstilla "Sæð"'
		);
		var failure = h.span(
			{ className: 'grid-message', role: 'alert', hidden: true },
			'Tað bar ikki til at nulstilla.'
		);
		var tiles = show.episodes.map(function (episode) {
			return episodeTile(show, episode);
		});
		var focusIndex = focusIndexFor(show);

		BS.pages.home.rememberShow(show);
		BS.dom.setTitle(show.title);

		// Updates the tiles in place, so focus stays on the button.
		clear.onclick = function () {
			if (!nothingWatched.val) failure.hidden = BS.watched.clearWatched(show);
		};

		root.appendChild(
			BS.components.grid({
				title: show.title,
				back: back,
				action: clear,
				message: failure,
				items: tiles,
				onThemes: function (index) {
					page.rememberEpisode(show, show.episodes[index]);
					BS.pages.themes.open();
				}
			})
		);
		if (tiles[focusIndex]) {
			tiles[focusIndex].focus();
		}
	};

	/**
	 * The episode to focus: the one open last, otherwise the first unwatched
	 * one, otherwise the first.
	 *
	 * @param {Show} show
	 * @returns {number} its index in show.episodes
	 */
	function focusIndexFor(show) {
		var episodes = show.episodes;
		var i;

		if (lastEpisode && lastEpisode.show === show.id) {
			for (i = 0; i < episodes.length; i += 1) {
				if (episodes[i].id === lastEpisode.id) {
					return i;
				}
			}
		}
		for (i = 0; i < episodes.length; i += 1) {
			if (!BS.watched.isWatched(show, episodes[i])) {
				return i;
			}
		}
		return 0;
	}

	/**
	 * @param {Show} show
	 * @param {Episode} episode
	 */
	function episodeTile(show, episode) {
		return BS.components.tile({
			title: episode.title,
			image: episode.img,
			durationSec: episode.durationSec,
			watched: BS.derive(function () {
				return BS.watched.isWatched(show, episode);
			}),
			onActivate: function () {
				BS.router.go('episode', { show: show.id, id: episode.id });
			}
		});
	}
})(window);
