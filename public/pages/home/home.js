// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;

	var page = {};
	BS.pages.home = page;

	// The show that was open last, so coming back focuses its tile. The show
	// page sets it, which also covers opening a show by its address.
	/** @type {?ShowId} */
	var lastShowId = null;

	/**
	 * Remembers the show as the one open last.
	 *
	 * @param {Show} show
	 */
	page.rememberShow = function (show) {
		lastShowId = show.id;
	};

	/**
	 * @param {HTMLElement} root
	 */
	page.render = function (root) {
		var parents = h.button(
			{ className: 'button header-parents', onclick: BS.pages.parents.open },
			h.icon('lock'),
			h.span('Foreldur')
		);
		var shows = BS.data.getShows();
		var tiles = shows.map(showTile);
		var focusIndex = 0;
		var i;

		BS.dom.setTitle();

		root.appendChild(
			BS.components.grid({
				title: 'Barnasendingar',
				action: parents,
				items: tiles,
				onThemes: function (index) {
					page.rememberShow(shows[index]);
					BS.pages.themes.open();
				}
			})
		);

		for (i = 0; i < shows.length; i += 1) {
			if (shows[i].id === lastShowId) {
				focusIndex = i;
				break;
			}
		}
		if (tiles[focusIndex]) {
			tiles[focusIndex].focus();
		}
	};

	/**
	 * @param {Show} show
	 */
	function showTile(show) {
		return BS.components.tile({
			title: show.title,
			image: show.img,
			count: show.episodes.length,
			onActivate: function () {
				BS.router.go('show', { show: show.id });
			}
		});
	}
})(window);
