// @ts-check
(function (window) {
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
			onEnded: function () {
				var nextEpisode = BS.data.getNextEpisode(show, currentEpisode);
				var nextParams;
				BS.watched.setWatched(show, currentEpisode);
				if (isUncounted()) {
					BS.limit.ended(currentLength());
				}
				endCounted = true;
				playedSec = 0;
				// After the last episode of the show, the trip goes on only if
				// another one like it would fit, as BS.limit.plan() assumes.
				if (!BS.limit.mayStart(nextEpisode || currentEpisode)) {
					BS.limit.sleep();
					// Still awake if that couldn't be saved. Then the episodes go
					// on as if there were no limit.
					if (BS.limit.status() === 'asleep') {
						player.exitFullscreen();
						BS.router.refresh();
						return;
					}
				}
				if (!nextEpisode) {
					return;
				}
				nextParams = { show: show.title, episode: nextEpisode.title };
				if (nextEpisode.mediaId) {
					// Same player, new address: keeps fullscreen (see player.load).
					BS.router.go('episode', nextParams, { replace: true, render: false });
					showEpisode(nextEpisode);
					return;
				}
				BS.router.go('episode', nextParams, { replace: true });
			}
		});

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
				player.load({
					src: BS.data.playlistUrl(shownEpisode.mediaId),
					poster: shownEpisode.img
				});
			} else {
				player.showMessage('Hesin parturin hevur einki video.');
			}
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

		root.appendChild(view.fragment);
		showEpisode(episode);
		if (player.focus()) {
			// Already now, while the key press or click that opened the page
			// still counts. The player asks again once the stream is ready.
			player.requestFullscreen();
		} else {
			// No video to play.
			view.refs.back.focus();
		}

		return function () {
			if (isUncounted()) {
				BS.limit.left(fractionPlayed());
			}
			player.destroy();
			quality.destroy();
		};
	};
})(window);
