// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;

	BS.load('start.html');

	/**
	 * Asks how much may play, before the first episode of a trip. Shows in
	 * place of the episode page when BS.limit.needsStart() (see
	 * core/routes.js), and has no address of its own.
	 */
	var page = {};
	BS.pages.start = page;

	/**
	 * @param {HTMLElement} root
	 * @param {Show} show
	 * @param {Episode} episode the one that plays once the limit is chosen
	 */
	page.render = function (root, show, episode) {
		var view = BS.templates.clone('start-page');
		var settings = BS.limit.getSettings();
		var limitSelect = BS.components.limitSelect({
			unit: settings.unit,
			amount: settings.amount,
			onChange: function (limit) {
				BS.limit.setSettings({
					unit: limit.unit,
					amount: limit.amount,
					askAtStart: settings.askAtStart
				});
				BS.limit.started(episode);
				// Now shows the episode page, while the press still counts for
				// entering fullscreen.
				BS.router.refresh();
			}
		});

		BS.pages.show.rememberEpisode(show, episode);
		BS.dom.setTitle(episode.title, show.title);
		view.refs.title.textContent = show.title;
		view.refs.back.onclick = function () {
			BS.router.back('show', { show: show.title });
		};
		BS.dom.replace(view.refs.limitSelect, limitSelect.element);

		root.appendChild(view.fragment);
		limitSelect.focus();
	};
})(window);
