// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	/**
	 * @typedef {(root: HTMLElement, params: Object<string, string>) => ((() => void)|void)} Render
	 */

	/**
	 * @param {HTMLElement} root
	 * @returns {() => void}
	 */
	function renderSleep(root) {
		BS.logEvent('Page: sleep');
		return BS.pages.sleep.render(root);
	}

	/**
	 * Shows the sleep page in place of the page while the app is asleep (see
	 * BS.limit).
	 *
	 * @param {Render} render
	 * @returns {Render}
	 */
	function unlessAsleep(render) {
		return function (root, params) {
			return BS.limit.status() === 'asleep' ? renderSleep(root) : render(root, params);
		};
	}

	/**
	 * Renders any address that matches no route, for BS.createRouter.
	 */
	BS.renderNotFound = unlessAsleep(function (root) {
		BS.logEvent('Page: not found');
		return BS.pages.notFound.render(root);
	});

	/**
	 * The app's pages and their addresses, for BS.createRouter. The render
	 * functions look up the data a page needs, and show the not-found page
	 * when it doesn't exist. Each notes the page for error reports.
	 */
	BS.routes = [
		{
			name: 'home',
			path: '/',
			render: unlessAsleep(function (root) {
				BS.logEvent('Page: home');
				return BS.pages.home.render(root);
			})
		},
		{
			name: 'show',
			path: '/sending/:show',
			render: unlessAsleep(function (root, params) {
				var show = BS.data.getShow(params.show);
				BS.logEvent('Page: show ' + params.show);
				if (!show) {
					return BS.pages.notFound.render(root);
				}
				return BS.pages.show.render(root, show);
			})
		},
		{
			name: 'episode',
			path: '/sending/:show/partur/:episode',
			render: unlessAsleep(function (root, params) {
				var show = BS.data.getShow(params.show);
				var episode = show ? BS.data.getEpisode(show, params.episode) : undefined;
				BS.logEvent('Page: episode ' + params.show + ' / ' + params.episode);
				if (!show || !episode) {
					return BS.pages.notFound.render(root);
				}
				// Picking an episode that doesn't fit ends the trip. If that can't be
				// saved, the app stays awake and the episode plays after all.
				if (!BS.limit.mayStart(episode)) {
					BS.limit.sleep();
					if (BS.limit.status() === 'asleep') {
						return renderSleep(root);
					}
				}
				// Without video nothing plays, so there is nothing to ask about.
				if (episode.mediaId && BS.limit.needsStart()) {
					BS.logEvent('Page: start');
					return BS.pages.start.render(root, show, episode);
				}
				return BS.pages.episode.render(root, show, episode);
			})
		},
		{
			// Works while the app is asleep too, so parents can wake it.
			name: 'parents',
			path: '/foreldur',
			/** @param {HTMLElement} root */
			render: function (root) {
				BS.logEvent('Page: parents');
				return BS.pages.parents.render(root);
			}
		},
		{
			// Temporary, linked from nowhere: see docs/tv-time-limit-plan.md.
			// It stays outside the time limit.
			name: 'tvTest',
			path: '/tv-test',
			/** @param {HTMLElement} root */
			render: function (root) {
				// A show with short episodes, so interludes come often.
				var show = BS.data.getShow('Børnini syngja');
				BS.logEvent('Page: tv-test');
				if (!show) {
					return BS.pages.notFound.render(root);
				}
				return BS.pages.tvTest.render(root, show);
			}
		}
	];
})(window);
