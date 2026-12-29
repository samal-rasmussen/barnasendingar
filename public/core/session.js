// @ts-check
/**
 * @typedef {{choice:LimitChoice,plan:ViewingPlan}} StartSelection
 * @typedef {{action:'stay'} | {action:'advance', episode:Episode, step:boolean} |
 *   {action:'bedtime', step:boolean}} PlaybackDecision
 * @typedef {{arrival:boolean, progress:(position:number, duration:number)=>void,
 *   ended:()=>PlaybackDecision, leave:()=>void}} ViewingSession
 */
(function (window) {
	'use strict';

	var BS = window.BS;

	/**
	 * One viewing session follows autoplay across episodes. The page owns
	 * the player and scenes. Here we only count playback and decide what
	 * comes next, including what to do if storage fails.
	 *
	 * @param {Show} show
	 * @param {Episode} episode
	 * @param {StartSelection=} selection
	 * @returns {ViewingSession}
	 */
	BS.createViewingSession = function (show, episode, selection) {
		var limit = BS.limit;
		var lastPosition = 0;
		var videoDuration = NaN;
		var playedSec = 0;
		var endCounted = false;

		// A failed trip write affects this playback alone. The next visit
		// still follows the saved settings, including the start prompt.
		var tracking = !!episode.mediaId && limit.started(episode, show, selection);
		var trip = tracking && limit.getTrip();

		function length() {
			return episode.durationSec || (isFinite(videoDuration) ? videoDuration : undefined);
		}

		function fractionPlayed() {
			var seconds = length();
			return seconds ? playedSec / seconds : 0;
		}

		// Seeking back from the end only counts again after more than half
		// the episode has actually played again.
		function uncounted() {
			return !endCounted || fractionPlayed() > 0.5;
		}

		function countedEpisodes() {
			var current = limit.getTrip();
			return current ? current.episodes : 0;
		}

		return {
			arrival: !!(episode.mediaId && trip && trip.isNew),
			progress: function (position, duration) {
				var delta = position - lastPosition;
				lastPosition = position;
				videoDuration = duration;
				// Larger jumps and backwards movement are seeks.
				if (tracking && delta > 0 && delta < 2) {
					// Only time played in the current trip counts on leaving.
					if (limit.played(delta) === 'fresh') playedSec = 0;
					playedSec += delta;
				}
			},
			ended: function () {
				var before = countedEpisodes();
				BS.watched.setWatched(show, episode);
				if (tracking && uncounted()) tracking = limit.ended(length());
				endCounted = true;
				playedSec = 0;

				// Only animate a step when the count was saved.
				var step = tracking && countedEpisodes() > before;
				var next = tracking
					? limit.nextEpisode(show, episode)
					: BS.data.getNextEpisode(show, episode);
				if (next === null) {
					if (limit.sleep() && limit.status() === 'asleep')
						return { action: 'bedtime', step: step };
					// Sleeping couldn't be saved. Continue without the limit.
					next = BS.data.getNextEpisode(show, episode);
					tracking = false;
					step = false;
				}
				if (!next) return { action: 'stay' };
				episode = next;
				lastPosition = 0;
				videoDuration = NaN;
				endCounted = false;
				return { action: 'advance', episode: next, step: step };
			},
			leave: function () {
				if (tracking && uncounted()) limit.left(fractionPlayed());
			}
		};
	};
})(window);
