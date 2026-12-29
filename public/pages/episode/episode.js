// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;

	var page = {};
	BS.pages.episode = page;

	/**
	 * @param {HTMLElement} root
	 * @param {Show} show
	 * @param {Episode} episode
	 * @param {StartSelection=} selection
	 * @returns {() => void} cleanup, called when leaving the page
	 */
	page.render = function (root, show, episode, selection) {
		var scope = BS.createScope();
		var session = BS.createViewingSession(show, episode, selection);
		var subtitle = h.p();
		function goBack() {
			BS.router.back('show', { show: show.id });
		}
		var back = h.iconButton('back', 'Aftur', goBack);
		/** @type {ScenePlayer|null} */
		var scene = null;
		// Drop the paintings when the player leaves this trip.
		/** @type {TripArt} */
		var art = {};
		var tripOver = false;
		var fullscreen = false;
		var quality = BS.components.qualitySelect({
			id: 'quality-selector',
			onChange: function (level) {
				player.setLevel(level);
			}
		});
		var player = BS.components.player({
			onBack: goBack,
			onLevels: quality.setLevels,
			onTime: session.progress,
			onFullscreenChange: function (isFullscreen) {
				fullscreen = isFullscreen;
				if (tripOver && !fullscreen) {
					showSleepPage();
				}
			},
			onEnded: function () {
				// Playback is paused behind the scene. Ignore stray TV events.
				if (scene || tripOver) return;
				var decision = session.ended();
				if (decision.action === 'stay') return;
				if (decision.action === 'bedtime') {
					endTrip(decision.step);
					return;
				}
				var next = decision.episode;
				var address = { show: show.id, id: next.id };
				if (!next.mediaId) {
					BS.router.go('episode', address, { replace: true });
					return;
				}
				if (decision.step) scene = showScene(1);
				// Replace the address but keep the same player in fullscreen.
				BS.router.go('episode', address, { replace: true, render: false });
				showEpisode(next);
				if (scene) scene.step(playAfterScene, loadEpisode);
			}
		});
		scope.cleanup(quality.destroy);
		scope.cleanup(player.destroy);
		scope.cleanup(session.leave);
		scope.cleanup(function () {
			if (scene) scene.destroy();
		});

		/**
		 * Shows the trip's scene over the video, unless there is no limit.
		 *
		 * @param {number} stepsToTake how many of the steps counted so far the
		 *   animal is still to take
		 */
		function showScene(stepsToTake) {
			var trip = BS.limit.getTrip();
			if (trip && trip.scene) {
				var overlay = BS.components.scene({
					scene: trip.scene,
					scenery: trip.scenery,
					art: art,
					arriving: stepsToTake === 0,
					quality: BS.sceneQuality(true),
					total: trip.total || trip.episodes,
					done: trip.episodes - stepsToTake
				});
				player.showOverlay(overlay.element);
				return overlay;
			}
			return null;
		}

		function hideScene() {
			if (scene) scene.destroy();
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
		 * Shows the animal coming home and falling asleep. It stays in
		 * fullscreen until somebody leaves that, or the rest is over.
		 *
		 * @param {boolean} tookStep false when there is no step to show
		 */
		function endTrip(tookStep) {
			tripOver = true;
			if (tookStep) {
				scene = showScene(1);
			}
			if (!scene) {
				showSleepPage();
				return;
			}
			scope.cleanup(BS.whenAwake(showSleepPage));
			var bedtime = scene;
			bedtime.step(function () {
				bedtime.fallAsleep(function () {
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
				BS.router.go('show', { show: show.id }, { replace: true });
			}
		}

		function onKeyDown() {
			// Does nothing unless the animal is asleep.
			if (scene) {
				scene.stir();
			}
		}

		/**
		 * Update navigation and the trip immediately. When a scene is playing,
		 * wait for its silent tail before attaching the new stream (Samsung).
		 *
		 * @param {Episode} shownEpisode
		 */
		function showEpisode(shownEpisode) {
			episode = shownEpisode;
			BS.pages.show.rememberEpisode(show, shownEpisode);
			BS.dom.setTitle(shownEpisode.title, show.title);
			subtitle.hidden = shownEpisode.title === show.title;
			subtitle.textContent = shownEpisode.title;
			if (shownEpisode.mediaId) {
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
			if (!episode.mediaId) return;
			player.load({
				src: BS.data.playlistUrl(episode.mediaId),
				poster: episode.img,
				autoplay: !scene
			});
		}

		var fullscreenButton = h.iconButton('fullscreen', 'Fullur skíggi', function () {
			player.requestFullscreen();
		});
		scope.listen(document, 'keydown', onKeyDown);
		root.appendChild(
			h.div(
				{ className: 'episode' },
				h.div(
					{ className: 'episode-header', onkeydown: BS.input.navigateToolbar },
					back,
					h.div({ className: 'episode-heading' }, h.h1(show.title), subtitle),
					fullscreenButton,
					quality.element
				),
				h.div({ className: 'episode-player' }, player.element)
			)
		);
		if (session.arrival) scene = showScene(0);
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
			back.focus();
		}

		return scope.destroy;
	};
})(window, document);
