// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;

	BS.load('sleep.html');

	/**
	 * Shows the trip's scene, with the animal asleep, in place of every other
	 * page while the app is asleep (see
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
		var trip = BS.limit.getTrip();
		// Its steps are all done, also when a parent ended the trip early.
		var steps = Math.max(trip ? trip.episodes : 0, 1);
		var scene = BS.components.scene({
			scene: trip ? trip.scene : 'puffin',
			scenery: trip ? trip.scenery : undefined,
			quality: BS.sceneQuality(false),
			total: steps,
			done: steps,
			asleepMs: trip ? trip.asleepMs : 0
		});
		var stopWaiting = BS.whenAwake(function () {
			if (!leaveEpisode(true)) {
				BS.router.refresh();
			}
		});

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
			if (!current || current.name !== 'episode') {
				return false;
			}
			BS.router.go('show', { show: current.params.show }, { replace: true, render: render });
			return true;
		}

		view.refs.parents.onclick = function () {
			// Already now: the parents may wake the app, and then come back here
			// with the button or the remote's back key.
			leaveEpisode(false);
			BS.pages.parents.open();
		};

		document.addEventListener('keydown', scene.stir);
		BS.dom.setTitle();
		BS.dom.replace(view.refs.scene, scene.element);
		root.appendChild(view.fragment);
		view.refs.parents.focus();

		return function () {
			stopWaiting();
			document.removeEventListener('keydown', scene.stir);
			scene.destroy();
		};
	};
})(window, document);
