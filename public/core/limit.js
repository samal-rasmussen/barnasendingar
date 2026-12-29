// @ts-check

/**
 * @typedef {{unit: 'episodes'|'minutes'|'none', amount: number}} LimitChoice
 *   The amount is 0 when the unit is 'none'.
 * @typedef {{initial: LimitChoice, episodes: number[], minutes: number[]}} LimitChoices
 * @typedef {LimitChoice & {askAtStart: boolean}} LimitSettings
 * @typedef {{episodes: Episode[], seconds: number, estimated: boolean}} ViewingPlan
 * @typedef {{background:number, flowers:number}} Scenery
 * @typedef {{scene: string|undefined, scenery?:Scenery, episodes: number, total?: number, isNew: boolean, asleepMs: number|undefined}} TripProgress
 */
(function (window) {
	'use strict';

	var BS = window.BS;
	var storageKey = 'limit';

	// With a limit in minutes, how far past it an episode may end.
	var graceSec = 5 * 60;
	// How often played() writes to storage.
	var saveIntervalMs = 10 * 1000;
	// What the preview counts an episode as when no length is known.
	var assumedDurationSec = 10 * 60;
	// The scenes a trip can get. BS.components.scene draws them.
	var scenes = ['puffin', 'fish', 'lamb'];

	/**
	 * The rules for how much plays in one sitting, a "trip". Pages ask the
	 * questions and report what plays; nothing here touches the DOM. See
	 * docs/tv-time-limit-plan.md for the rules and the words used.
	 */
	var limit = {};

	// How long without playing ends a trip, running or asleep.
	limit.restMs = 2 * 60 * 60 * 1000;

	/**
	 * @returns {number} the time in milliseconds; tests replace it
	 */
	limit.now = function () {
		return Date.now();
	};

	/**
	 * @returns {number} from 0 up to but not including 1, to pick a trip's
	 *   scene with; tests replace it
	 */
	limit.random = function () {
		return Math.random();
	};

	/**
	 * @typedef {object} Trip
	 * @property {string=} scene missing without a limit
	 * @property {Scenery=} scenery
	 * @property {number} episodes counted so far
	 * @property {string[]=} queue IDs still to play, including the current episode
	 * @property {number} playedSeconds
	 * @property {number} lastPlayedAt
	 * @property {number=} lastDurationSec missing when it isn't known
	 * @property {number} extraEpisodes allowed by a parent after the trip ended
	 * @property {boolean} asleep
	 * @property {number=} asleepAt when it fell asleep, missing while awake
	 *
	 * @typedef {object} State what is stored
	 * @property {LimitChoice['unit']} unit
	 * @property {number} amount
	 * @property {boolean} askAtStart
	 * @property {string=} code
	 * @property {string=} lastScene
	 * @property {Trip=} trip
	 */

	// Playing time that isn't in storage yet, and when the last of it played.
	var pendingSeconds = 0;
	/** @type {?number} */
	var pendingAt = null;
	var lastSavedAt = 0;
	var saveFailed = false;

	/**
	 * @param {unknown} value
	 * @returns {number|undefined} the value if it is a positive number
	 */
	function positive(value) {
		return typeof value === 'number' && isFinite(value) && value > 0 ? value : undefined;
	}

	/**
	 * @param {unknown} value
	 * @returns {string|undefined}
	 */
	function text(value) {
		return typeof value === 'string' ? value : undefined;
	}

	/**
	 * @param {any} stored unvalidated JSON from localStorage
	 * @returns {LimitSettings} no limit where the stored one makes no sense
	 */
	function toSettings(stored) {
		var amount = positive(stored.amount);
		var valid = (stored.unit === 'episodes' || stored.unit === 'minutes') && amount;
		return {
			unit: valid ? stored.unit : 'none',
			amount: valid || 0,
			askAtStart: stored.askAtStart === true
		};
	}

	/** @param {unknown} value */
	function variant(value) {
		return value === 1 || value === 2 || value === 3 || value === 4 ? value : 1;
	}

	/**
	 * @param {any} stored unvalidated trip data from localStorage
	 * @returns {Trip|undefined}
	 */
	function toTrip(stored) {
		var asleep;
		if (stored == null || positive(stored.lastPlayedAt) === undefined) {
			return undefined;
		}
		asleep = stored.asleep === true;
		return {
			scene: text(stored.scene),
			// Trips saved before scenery varied keep the original view.
			scenery: stored.scene
				? {
						background: variant(stored.scenery && stored.scenery.background),
						flowers: variant(stored.scenery && stored.scenery.flowers)
					}
				: undefined,
			queue:
				Array.isArray(stored.queue) &&
				stored.queue.every(function (/** @type {unknown} */ id) {
					return typeof id === 'string' && id.length > 0;
				})
					? stored.queue
					: undefined,
			episodes: positive(stored.episodes) || 0,
			playedSeconds: positive(stored.playedSeconds) || 0,
			lastPlayedAt: stored.lastPlayedAt,
			lastDurationSec: positive(stored.lastDurationSec),
			extraEpisodes: positive(stored.extraEpisodes) || 0,
			asleep: asleep,
			// Trips stored before this was kept lack it. They ended at the last
			// playing, or later.
			asleepAt: asleep ? positive(stored.asleepAt) || stored.lastPlayedAt : undefined
		};
	}

	/**
	 * Writes the state, including any pending playing time that load() put
	 * in it.
	 *
	 * @param {State} state
	 * @param {string=} event what happened, noted for error reports if it was saved
	 */
	function save(state, event) {
		lastSavedAt = limit.now();
		saveFailed = !BS.storage.write(storageKey, state);
		if (saveFailed) {
			return;
		}
		pendingSeconds = 0;
		pendingAt = null;
		if (event) {
			BS.logEvent('Limit: ' + event);
		}
	}

	/**
	 * @param {string|undefined} lastScene
	 * @returns {string} any scene but the last one
	 */
	function pickScene(lastScene) {
		var others = scenes.filter(function (scene) {
			return scene !== lastScene;
		});
		return others[Math.floor(limit.random() * others.length)];
	}

	/**
	 * @param {Trip} trip
	 * @param {boolean} asleep
	 */
	function setAsleep(trip, asleep) {
		trip.asleep = asleep;
		if (asleep) trip.queue = undefined;
		trip.asleepAt = asleep ? limit.now() : undefined;
	}

	/**
	 * Makes the trip fit the settings: no trip when nothing is set, a trip
	 * without a scene or an end when there is only asking at the start, and
	 * otherwise a trip with a scene.
	 *
	 * @param {State} state
	 * @returns {boolean} whether a scene was picked, which must then be saved
	 */
	function fitTripToSettings(state) {
		if (state.unit === 'none' && !state.askAtStart) {
			state.trip = undefined;
		}
		if (!state.trip) {
			return false;
		}
		if (state.unit === 'none') {
			state.trip.scene = undefined;
			state.trip.scenery = undefined;
			state.trip.extraEpisodes = 0;
			setAsleep(state.trip, false);
		} else if (!state.trip.scene) {
			state.trip.scene = pickScene(state.lastScene);
			state.lastScene = state.trip.scene;
			state.trip.scenery = {
				background: 1 + Math.floor(limit.random() * 4),
				flowers: 1 + Math.floor(limit.random() * 4)
			};
			return true;
		}
		return false;
	}

	/**
	 * The current state, with pending playing time added. A trip is dropped
	 * here once nothing has played for BS.limit.restMs.
	 *
	 * @returns {State} a new object each time
	 */
	function load() {
		// Unvalidated: storage can hold anything.
		var stored = BS.storage.read(storageKey);
		var code = String(stored.code);
		var settings = toSettings(stored);
		var now = limit.now();
		var picked;
		/** @type {State} */
		var state = {
			unit: settings.unit,
			amount: settings.amount,
			askAtStart: settings.askAtStart,
			code: /^\d{4}$/.test(code) ? code : undefined,
			lastScene: text(stored.lastScene),
			trip: toTrip(stored.trip)
		};
		picked = fitTripToSettings(state);
		if (!state.trip) {
			pendingSeconds = 0;
			pendingAt = null;
			return state;
		}

		if (pendingAt !== null) {
			state.trip.playedSeconds += pendingSeconds;
			state.trip.lastPlayedAt = pendingAt;
		}
		if (now < Math.max(state.trip.lastPlayedAt, state.trip.asleepAt || 0)) {
			// The clock was set back. The rest starts again from now, or it
			// could last for days, and so does the sleep.
			state.trip.lastPlayedAt = Math.min(state.trip.lastPlayedAt, now);
			state.trip.asleepAt = state.trip.asleepAt && now;
			save(state);
		} else if (now - state.trip.lastPlayedAt > limit.restMs) {
			state.trip = undefined;
			save(state, 'trip over, nothing played for a while');
		} else if (picked) {
			// The stored trip had none. It keeps this one from now on.
			save(state);
		}
		return state;
	}

	/**
	 * @returns {Trip}
	 */
	function newTrip() {
		return {
			episodes: 0,
			playedSeconds: 0,
			lastPlayedAt: limit.now(),
			extraEpisodes: 0,
			asleep: false
		};
	}

	/**
	 * @param {State} state
	 * @returns {boolean} whether trips are kept at all
	 */
	function isOn(state) {
		return state.unit !== 'none' || state.askAtStart;
	}

	/**
	 * The running or sleeping trip, or a new one if there is none.
	 *
	 * @param {State} state one where isOn() is true
	 * @param {Episode=} episode the one about to play, for the note
	 * @param {string[]=} queue the planned episodes, if known at the start
	 * @returns {Trip}
	 */
	function ensureTrip(state, episode, queue) {
		if (!state.trip) {
			state.trip = newTrip();
			state.trip.queue = queue;
			fitTripToSettings(state);
			save(
				state,
				'trip started' + (episode ? ' with "' + episode.title + '"' : '') + ', ' + describe(state)
			);
		}
		return state.trip;
	}

	/**
	 * @param {Trip} trip
	 * @returns {boolean} whether the first episode has not begun to play
	 */
	function isNew(trip) {
		return trip.episodes === 0 && trip.playedSeconds === 0;
	}

	/**
	 * Whether an episode may start in the given trip.
	 *
	 * @param {LimitChoice} state
	 * @param {Trip} trip
	 * @param {number|undefined} durationSec
	 * @returns {boolean}
	 */
	function fits(state, trip, durationSec) {
		var limitSec = state.amount * 60;
		var length = positive(durationSec) || trip.lastDurationSec;
		if (state.unit === 'none') {
			return true;
		}
		if (trip.asleep) {
			return false;
		}
		// The first episode always plays, also when the page asks again
		// after started(), before anything has played.
		if (trip.extraEpisodes > 0 || isNew(trip)) {
			return true;
		}
		if (state.unit === 'episodes') {
			return trip.episodes < state.amount;
		}
		return (
			trip.playedSeconds < limitSec &&
			(!length || trip.playedSeconds + length <= limitSec + graceSec)
		);
	}

	/**
	 * Counts one episode. The trip is over again after an extra one, even if
	 * it was put to sleep before the limit was reached.
	 *
	 * @param {Trip} trip
	 */
	function countEpisode(trip) {
		trip.episodes += 1;
		if (trip.queue) trip.queue.shift();
		if (trip.extraEpisodes > 0) {
			trip.extraEpisodes -= 1;
			setAsleep(trip, trip.extraEpisodes === 0);
		}
	}

	/**
	 * @param {LimitSettings} settings
	 * @returns {string} the limit as error reports show it
	 */
	function describe(settings) {
		var amount = settings.unit === 'none' ? 'off' : settings.amount + ' ' + settings.unit;
		return settings.askAtStart ? amount + ', asks at start' : amount;
	}

	/**
	 * @returns {LimitSettings}
	 */
	limit.getSettings = function () {
		return toSettings(load());
	};

	/**
	 * Replaces the settings. All three are needed. A running trip goes on
	 * under the new limit; a sleeping one stays asleep, unless the limit is
	 * removed.
	 *
	 * @param {LimitSettings} settings
	 */
	limit.setSettings = function (settings) {
		var state = load();
		var wanted = toSettings(settings);
		if (state.trip && (state.unit !== wanted.unit || state.amount !== wanted.amount)) {
			state.trip.queue = undefined;
		}
		state.unit = wanted.unit;
		state.amount = wanted.amount;
		state.askAtStart = wanted.askAtStart;
		fitTripToSettings(state);
		save(state, 'set to ' + describe(state));
		BS.setErrorContext('limit', describe(limit.getSettings()));
	};

	/**
	 * @returns {'off'|'awake'|'asleep'} 'off' only with no limit and no
	 *   asking at the start
	 */
	limit.status = function () {
		var state = load();
		if (!isOn(state)) {
			return 'off';
		}
		return state.trip && state.trip.asleep ? 'asleep' : 'awake';
	};

	/**
	 * Whether to ask for the limit before the next episode. Not when the last
	 * save failed: the answer and the trip couldn't be saved either, so the
	 * question would come back every time and nothing could play.
	 *
	 * @returns {boolean}
	 */
	limit.needsStart = function () {
		var state = load();
		return state.askAtStart && !state.trip && !saveFailed;
	};

	/**
	 * @returns {boolean} whether there is a trip, running or asleep
	 */
	limit.hasTrip = function () {
		return !!load().trip;
	};

	/**
	 * What a page needs to know to show the trip as a scene.
	 *
	 * @returns {?TripProgress}
	 *   the trip, running or asleep, or null if there is none. scene is
	 *   missing without a limit, episodes is how many are counted so far,
	 *   total includes the planned episodes still to play. isNew is true
	 *   until something has played, and asleepMs is how long it
	 *   has been asleep, missing while it runs.
	 */
	limit.getTrip = function () {
		var trip = load().trip;
		if (!trip) {
			return null;
		}
		return {
			scene: trip.scene,
			scenery: trip.scenery,
			episodes: trip.episodes,
			total: trip.queue ? trip.episodes + trip.queue.length : undefined,
			isNew: isNew(trip),
			asleepMs: trip.asleepAt && limit.now() - trip.asleepAt
		};
	};

	/**
	 * Whether an episode may start now. Changes nothing: when the answer is
	 * no, the caller ends the trip with sleep().
	 *
	 * @param {Episode} episode
	 * @returns {boolean}
	 */
	limit.mayStart = function (episode) {
		var state = load();
		var trip = state.trip;
		if (!trip) return true;
		if (trip.queue && !trip.queue.length) return false;
		return fits(state, trip, episode.durationSec);
	};

	/**
	 * Walk the actual autoplay sequence once. The copy lets us use the same
	 * first-episode, grace and extra-episode rules without spending the trip.
	 * @param {Show} show
	 * @param {Episode} episode
	 * @param {LimitChoice} choice
	 * @param {Trip=} current
	 * @returns {ViewingPlan}
	 */
	function buildPlan(show, episode, choice, current) {
		var trip = newTrip();
		if (current) {
			trip.episodes = current.episodes;
			trip.playedSeconds = current.playedSeconds;
			trip.lastDurationSec = current.lastDurationSec;
			trip.extraEpisodes = current.extraEpisodes;
		}
		/** @type {ViewingPlan} */
		var plan = { episodes: [], seconds: 0, estimated: false };
		var index = show.episodes.indexOf(episode);
		var left = current && current.queue ? current.queue.length : show.episodes.length;
		for (; index >= 0 && index < show.episodes.length && plan.episodes.length < left; index++) {
			var next = show.episodes[index];
			if (!next.mediaId) break;
			var known = positive(next.durationSec);
			var seconds = known || trip.lastDurationSec || assumedDurationSec;
			if (!fits(choice, trip, known)) break;
			plan.episodes.push(next);
			plan.seconds += seconds;
			if (!known) plan.estimated = true;
			countEpisode(trip);
			trip.playedSeconds += seconds;
			trip.lastDurationSec = seconds;
		}
		return plan;
	}

	/** @type {Window['BS']['limit']['preview']} */
	limit.preview = function (show, episode, choice) {
		return buildPlan(show, episode, choice);
	};

	// Parents choose from every preset. At the start of a show keep only
	// reachable counts and one minute button per distinct autoplay list.
	/** @type {Window['BS']['limit']['choices']} */
	limit.choices = function (usual, show, episode) {
		/** @type {LimitChoices} */
		var choices = {
			initial: usual,
			episodes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
			minutes: [15, 30, 45, 60, 90, 120, 150]
		};
		if (!show || !episode) return choices;
		var all = buildPlan(show, episode, { unit: 'none', amount: 0 });
		var count = all.episodes.length;
		choices.episodes = choices.episodes.slice(0, count);
		var wanted = buildPlan(show, episode, usual).episodes.length;
		// Even if the usual button disappears, OK should play the same list.
		if (usual.unit !== 'none') choices.initial = { unit: 'episodes', amount: wanted };
		var previous = 0;
		choices.minutes = choices.minutes.filter(function (amount) {
			if (count <= 1) return false;
			/** @type {LimitChoice} */
			var choice = { unit: 'minutes', amount: amount };
			var plan = buildPlan(show, episode, choice);
			var length = plan.episodes.length;
			if (length === previous || plan.seconds > amount * 60 + graceSec) return false;
			// For many short songs the only way to finish the show and sleep
			// may be the first preset longer than the whole remaining series.
			if (amount * 60 > all.seconds && count <= choices.episodes.length) return false;
			previous = length;
			if (usual.unit === 'minutes' && amount <= usual.amount && wanted === length) {
				choices.initial = choice;
			}
			return true;
		});
		return choices;
	};

	/** @param {ViewingPlan} plan */
	function episodeIds(plan) {
		return plan.episodes.map(function (episode) {
			return episode.id;
		});
	}

	// Reuse the preview on OK. Reloads and autoplay keep the saved order.
	// A different manual pick can replace only the unspent part of the trip.
	/** @type {Window['BS']['limit']['started']} */
	limit.started = function (episode, show, preview) {
		var state = load();
		var trip = state.trip;
		if (!isOn(state) || (trip && trip.asleep)) return;
		if (trip && trip.queue && trip.queue[0] === episode.id) return;
		var queue;
		if (show && state.unit !== 'none') {
			queue = episodeIds(preview || buildPlan(show, episode, state, trip));
		}
		if (!trip) {
			ensureTrip(state, episode, queue);
		} else if (queue) {
			trip.queue = queue;
			save(state);
		}
	};

	// Called after counting the episode. null ends a limited trip, while
	// undefined leaves the last episode of an unlimited show on screen.
	/** @type {Window['BS']['limit']['nextEpisode']} */
	limit.nextEpisode = function (show, episode) {
		var state = load();
		var trip = state.trip;
		if (!trip || state.unit === 'none' || saveFailed) return BS.data.getNextEpisode(show, episode);
		if (trip.asleep) return null;
		if (!trip.queue) {
			// A trip can expire while a video is paused. Plan the rest before
			// drawing the first step of the new trip.
			var following = BS.data.getNextEpisode(show, episode);
			if (!following || !following.mediaId) return null;
			trip.queue = episodeIds(buildPlan(show, following, state, trip));
			save(state);
		}
		if (!trip.queue.length) return null;
		for (var i = 0; i < show.episodes.length; i++) {
			var next = show.episodes[i];
			if (next.id === trip.queue[0] && next.mediaId) return next;
		}
		return null;
	};

	/**
	 * Some time has played. Can be called often; it writes to storage at
	 * most every ten seconds. If the trip ran out while an episode was
	 * paused, the rest of the episode is the first of a new trip.
	 *
	 * @param {number} seconds
	 */
	limit.played = function (seconds) {
		var state = load();
		var now = limit.now();
		var trip;
		if (!isOn(state) || !positive(seconds)) {
			return;
		}
		trip = ensureTrip(state);
		if (trip.asleep) {
			return;
		}
		pendingSeconds += seconds;
		pendingAt = now;
		if (Math.abs(now - lastSavedAt) >= saveIntervalMs) {
			trip.playedSeconds += seconds;
			trip.lastPlayedAt = now;
			save(state);
		}
	};

	/**
	 * An episode played to its end.
	 *
	 * @param {number|undefined} durationSec its length, if known
	 */
	limit.ended = function (durationSec) {
		var state = load();
		var trip;
		if (!isOn(state)) {
			return;
		}
		trip = ensureTrip(state);
		if (trip.asleep) {
			return;
		}
		countEpisode(trip);
		trip.lastPlayedAt = limit.now();
		trip.lastDurationSec = positive(durationSec);
		save(state, 'episode ' + trip.episodes + ' ended');
	};

	/**
	 * An episode was left before its end. It counts if more than half of it
	 * had played. Not for an episode that ended() has already counted.
	 *
	 * @param {number} fractionPlayed 0 to 1
	 */
	limit.left = function (fractionPlayed) {
		var state = load();
		if (!state.trip || state.trip.asleep) {
			return;
		}
		if (fractionPlayed > 0.5) {
			countEpisode(state.trip);
			save(state, 'episode ' + state.trip.episodes + ' left after more than half');
		} else {
			save(state);
		}
	};

	/**
	 * Ends the running trip. Does nothing without a limit or a trip.
	 */
	limit.sleep = function () {
		var state = load();
		if (state.unit === 'none' || !state.trip || state.trip.asleep) {
			return;
		}
		setAsleep(state.trip, true);
		state.trip.extraEpisodes = 0;
		save(state, 'asleep after ' + state.trip.episodes + ' episodes');
	};

	/**
	 * Clears the trip, running or asleep. The next episode starts a new one.
	 */
	limit.reset = function () {
		var state = load();
		if (state.trip) {
			state.trip = undefined;
			save(state, 'trip cleared');
		}
	};

	/**
	 * Wakes a sleeping app for exactly one more episode. Does nothing while
	 * a trip is running.
	 */
	limit.oneMore = function () {
		var state = load();
		if (state.trip && state.trip.asleep) {
			setAsleep(state.trip, false);
			state.trip.extraEpisodes = 1;
			save(state, 'one more episode allowed');
		}
	};

	/**
	 * @returns {boolean} whether the parents have chosen a code
	 */
	limit.hasCode = function () {
		return load().code !== undefined;
	};

	/**
	 * @param {string} code
	 * @returns {boolean} false also when no code is chosen
	 */
	limit.checkCode = function (code) {
		var chosen = load().code;
		return chosen !== undefined && chosen === code;
	};

	/**
	 * @param {string} code four digits
	 */
	limit.setCode = function (code) {
		var state = load();
		state.code = code;
		save(state);
	};

	BS.limit = limit;
	BS.setErrorContext('limit', describe(limit.getSettings()));
})(window);
