// @ts-check
(function (window, document) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('episode.html');

	/**
	 * @typedef {import('../../../scripts/shared-types').Show} Show
	 * @typedef {import('../../../scripts/shared-types').Episode} Episode
	 */

	// A position this many seconds or more after the last one is a seek, not
	// playback.
	var seekStepSec = 2;

	var page = {};
	BS.pages.episode = page;

	/**
	 * @param {HTMLElement} root
	 * @param {Show} show
	 * @param {Episode} episode
	 * @returns {() => void} cleanup, called when leaving the page
	 */
	page.render = function (root, show, episode) {
		var view = BS.templates.clone('episode-page');
		var currentEpisode = episode;
		// What the time limit needs to know about the current episode, reset by
		// showEpisode(): the last position seen, the video's own duration, how
		// much has played since the episode was last counted, and whether its
		// end has been counted.
		var lastPosition = 0;
		var videoDuration = NaN;
		var playedSec = 0;
		var endCounted = false;
		// The scene that shows over the video, if any: a component, which has
		// no shared type. tripOver is true once it shows the end of the trip,
		// and stopWaiting then stops waiting for the app to wake.
		/** @type {any} */
		var scene = null;
		var tripOver = false;
		var fullscreen = false;
		/** @type {?(() => void)} */
		var stopWaiting = null;
		var quality = BS.components.qualitySelect({
			id: 'quality-selector',
			/** @param {number} level */
			onChange: function (level) {
				player.setLevel(level);
			}
		});
		var player = BS.components.player({
			onLevels: quality.setLevels,
			/**
			 * @param {number} position
			 * @param {number} duration
			 */
			onTime: function (position, duration) {
				var step = position - lastPosition;
				lastPosition = position;
				videoDuration = duration;
				if (step > 0 && step < seekStepSec) {
					playedSec += step;
					BS.limit.played(step);
				}
			},
			/** @param {boolean} isFullscreen */
			onFullscreenChange: function (isFullscreen) {
				fullscreen = isFullscreen;
				if (tripOver && !fullscreen) {
					showSleepPage();
				}
			},
			onEnded: function () {
				var nextEpisode = BS.data.getNextEpisode(show, currentEpisode);
				var episodesBefore = countedEpisodes();
				var tookStep;
				// Nothing plays behind a scene, so this can only be a stray event.
				if (scene) {
					return;
				}
				BS.watched.setWatched(show, currentEpisode);
				if (isUncounted()) {
					BS.limit.ended(currentLength());
				}
				endCounted = true;
				playedSec = 0;
				// Not when an end is seen again and counts only once, and not when
				// the count couldn't be saved.
				tookStep = countedEpisodes() > episodesBefore;
				// After the last episode of the show, the trip goes on only if
				// another one like it would fit, as BS.limit.plan() assumes.
				if (!BS.limit.mayStart(nextEpisode || currentEpisode)) {
					BS.limit.sleep();
					// Still awake if that couldn't be saved. Then the episodes go
					// on as if there were no limit.
					if (BS.limit.status() === 'asleep') {
						endTrip(tookStep);
						return;
					}
					tookStep = false;
				}
				if (tookStep) {
					showScene(nextEpisode, 1);
				}
				if (nextEpisode && nextEpisode.mediaId) {
					// Same player, new address: keeps fullscreen (see player.load).
					BS.router.go('episode', episodeParams(nextEpisode), { replace: true, render: false });
					showEpisode(nextEpisode);
					if (scene) {
						scene.step(playAfterScene, loadEpisode);
					}
				} else if (scene) {
					scene.step(function () {
						hideScene();
						openWithoutVideo(nextEpisode);
					});
				} else {
					openWithoutVideo(nextEpisode);
				}
			}
		});

		/**
		 * @param {Episode} episode
		 * @returns {{show: string, episode: string}}
		 */
		function episodeParams(episode) {
			return { show: show.title, episode: episode.title };
		}

		/**
		 * Opens an episode without video, which says so. After the last episode
		 * of the show, the page stays as it is.
		 *
		 * @param {Episode|undefined} nextEpisode
		 */
		function openWithoutVideo(nextEpisode) {
			if (nextEpisode) {
				BS.router.go('episode', episodeParams(nextEpisode), { replace: true });
			}
		}

		/**
		 * @returns {number} how many episodes the trip has counted
		 */
		function countedEpisodes() {
			var trip = BS.limit.getTrip();
			return trip ? trip.episodes : 0;
		}

		/**
		 * Shows the trip's scene over the video, unless there is no limit.
		 *
		 * @param {Episode|undefined} nextEpisode the next one to play
		 * @param {number} stepsToTake how many of the steps counted so far the
		 *   animal is still to take
		 */
		function showScene(nextEpisode, stepsToTake) {
			var trip = BS.limit.getTrip();
			var plan = BS.limit.plan(show, nextEpisode);
			if (trip && plan) {
				scene = BS.components.scene({
					scene: trip.scene,
					total: plan.total,
					done: plan.done - stepsToTake
				});
				player.showOverlay(scene.element);
			}
		}

		function hideScene() {
			scene.destroy();
			scene = null;
			player.hideOverlay();
		}

		/**
		 * Plays the episode that has loaded behind the scene.
		 */
		function playAfterScene() {
			hideScene();
			player.play();
		}

		/**
		 * Shows the animal before the first episode of a trip.
		 */
		function showArrival() {
			var trip;
			if (episode.mediaId) {
				BS.limit.started(episode);
				trip = BS.limit.getTrip();
				if (trip && trip.isNew) {
					showScene(episode, 0);
				}
			}
		}

		/**
		 * Shows the animal coming home and falling asleep. It stays in
		 * fullscreen until somebody leaves that, or the rest is over.
		 *
		 * @param {boolean} tookStep false when there is no step to show
		 */
		function endTrip(tookStep) {
			tripOver = true;
			if (tookStep) {
				showScene(undefined, 1);
			}
			if (!scene) {
				showSleepPage();
				return;
			}
			stopWaiting = BS.pages.sleep.whenAwake(showSleepPage);
			scene.step(function () {
				scene.fallAsleep(function () {
					if (!fullscreen) {
						showSleepPage();
					}
				});
			});
		}

		/**
		 * Goes to the sleep page, or to the show if the rest is already over,
		 * so that this episode doesn't start again by itself.
		 */
		function showSleepPage() {
			player.exitFullscreen();
			if (BS.limit.status() === 'asleep') {
				BS.router.refresh();
			} else {
				BS.router.go('show', { show: show.title }, { replace: true });
			}
		}

		function onKeyDown() {
			// Does nothing unless the animal is asleep.
			if (scene) {
				scene.stir();
			}
		}

		/**
		 * @returns {number|undefined} the current episode's length in seconds,
		 *   from the video where the catalogue doesn't have it
		 */
		function currentLength() {
			return currentEpisode.durationSec || (isFinite(videoDuration) ? videoDuration : undefined);
		}

		/**
		 * @returns {number} how much of the current episode has played since it
		 *   was last counted, 0 when its length isn't known
		 */
		function fractionPlayed() {
			var length = currentLength();
			return length ? playedSec / length : 0;
		}

		/**
		 * Whether the limit should still hear that the current episode ended or
		 * was left. Once its end is counted, only when more than half of it has
		 * played again, so that going back a little from the end doesn't count
		 * it twice.
		 *
		 * @returns {boolean}
		 */
		function isUncounted() {
			return !endCounted || fractionPlayed() > 0.5;
		}

		/**
		 * Update navigation and the trip immediately. When a scene is playing,
		 * wait for its silent tail before attaching the new stream (Samsung).
		 *
		 * @param {Episode} shownEpisode
		 */
		function showEpisode(shownEpisode) {
			currentEpisode = shownEpisode;
			lastPosition = 0;
			videoDuration = NaN;
			playedSec = 0;
			endCounted = false;
			BS.pages.show.rememberEpisode(show, shownEpisode);
			BS.dom.setTitle(shownEpisode.title, show.title);
			view.refs.episodeTitle.textContent = shownEpisode.title;
			if (shownEpisode.mediaId) {
				BS.limit.started(shownEpisode);
				if (scene) {
					player.unload();
				} else {
					loadEpisode();
				}
			} else {
				player.showMessage('Hesin parturin hevur einki video.');
			}
		}

		function loadEpisode() {
			if (!currentEpisode.mediaId) return;
			player.load({
				src: BS.data.playlistUrl(currentEpisode.mediaId),
				poster: currentEpisode.img,
				autoplay: !scene
			});
		}

		view.refs.showTitle.textContent = show.title;
		view.refs.back.onclick = function () {
			BS.router.back('show', { show: show.title });
		};
		view.refs.fullscreen.onclick = function () {
			player.requestFullscreen();
		};
		BS.dom.replace(view.refs.quality, quality.element);
		BS.dom.replace(view.refs.player, player.element);

		document.addEventListener('keydown', onKeyDown);
		root.appendChild(view.fragment);
		showArrival();
		showEpisode(episode);
		if (scene) {
			scene.arrive(playAfterScene, loadEpisode);
		}
		if (player.focus()) {
			// Already now, while the key press or click that opened the page
			// still counts. Samsung's TV browser refuses this every time. The
			// player asks again once the stream is ready.
			player.requestFullscreen({ refusalExpected: true });
		} else {
			// No video to play.
			view.refs.back.focus();
		}

		return function () {
			document.removeEventListener('keydown', onKeyDown);
			if (stopWaiting) {
				stopWaiting();
			}
			if (scene) {
				scene.destroy();
			}
			if (isUncounted()) {
				BS.limit.left(fractionPlayed());
			}
			player.destroy();
			quality.destroy();
		};
	};
})(window, document);
