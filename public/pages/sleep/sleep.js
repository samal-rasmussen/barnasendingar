// @ts-check
(function (window, document) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('sleep.html');

	// How often the page looks whether the app is awake again.
	var checkIntervalMs = 30 * 1000;

	/**
	 * Shows in place of every other page while the app is asleep (see
	 * BS.limit and core/routes.js). Once the app is awake, it gives way to the
	 * page the address is for, or to the show page if that is an episode.
	 */
	var page = {};
	BS.pages.sleep = page;

	/**
	 * @param {HTMLElement} root
	 * @returns {() => void} cleanup, called when leaving the page
	 */
	page.render = function (root) {
		var view = BS.templates.clone('sleep-page');
		var timer = window.setInterval(check, checkIntervalMs);

		/**
		 * If the address is an episode, changes it to its show. An episode
		 * would start playing by itself when the app wakes, maybe with nobody
		 * there.
		 *
		 * @param {boolean} render whether to show that page as well
		 * @returns {boolean} whether the address was an episode
		 */
		function leaveEpisode(render) {
			var current = BS.router.current();
			if (current.name !== 'episode') {
				return false;
			}
			BS.router.go('show', { show: current.params.show }, { replace: true, render: render });
			return true;
		}

		/**
		 * Shows the page again once the app is awake. Waits while the tab is
		 * hidden.
		 */
		function check() {
			if (document.hidden || BS.limit.status() === 'asleep') {
				return;
			}
			if (!leaveEpisode(true)) {
				BS.router.refresh();
			}
		}

		view.refs.parents.onclick = function () {
			// Already now: the parents may wake the app, and then come back here
			// with the button or the remote's back key.
			leaveEpisode(false);
			BS.pages.parents.open();
		};

		document.addEventListener('visibilitychange', check);
		BS.dom.setTitle();
		root.appendChild(view.fragment);
		view.refs.parents.focus();

		return function () {
			window.clearInterval(timer);
			document.removeEventListener('visibilitychange', check);
		};
	};
})(window, document);
