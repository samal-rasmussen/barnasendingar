// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;
	var storageKey = 'limit';

	// With a limit in minutes, how far past it an episode may end.
	var graceSec = 5 * 60;
	// How often played() writes to storage.
	var saveIntervalMs = 10 * 1000;
	// What plan() counts an episode as when no length is known.
	var assumedDurationSec = 10 * 60;
	// The scenes a trip can get. BS.components.scene draws them.
	var scenes = ['puffin', 'fish', 'lamb'];

	/**
	 * The rules for how much plays in one sitting, a "trip". Pages ask the
	 * questions and report what plays; nothing here touches the DOM. See
	 * docs/tv-time-limit-plan.md for the rules and the words used.
	 */
	BS.limit = {};

	// How long without playing ends a trip, running or asleep.
	BS.limit.restMs = 2 * 60 * 60 * 1000;

	/**
	 * @returns {number} the time in milliseconds; tests replace it
	 */
	BS.limit.now = function () {
		return Date.now();
	};

	/**
	 * @returns {number} from 0 up to but not including 1, to pick a trip's
	 *   scene with; tests replace it
	 */
	BS.limit.random = function () {
		return Math.random();
	};

	/**
	 * @typedef {import('../../scripts/shared-types').Show} Show
	 * @typedef {import('../../scripts/shared-types').Episode} Episode
	 *
	 * @typedef {'episodes'|'minutes'|'none'} Unit
	 *
	 * @typedef {object} Settings
	 * @property {Unit} unit
	 * @property {number} amount 0 when the unit is 'none'
	 * @property {boolean} askAtStart
	 *
	 * @typedef {object} Trip
	 * @property {string=} scene missing without a limit
	 * @property {number} episodes counted so far
	 * @property {number} playedSeconds
	 * @property {number} lastPlayedAt
	 * @property {number=} lastDurationSec missing when it isn't known
	 * @property {number} extraEpisodes allowed by a parent after the trip ended
	 * @property {boolean} asleep
	 * @property {number=} asleepAt when it fell asleep, missing while awake
	 *
	 * @typedef {object} State what is stored
	 * @property {Unit} unit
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
	// Failures already logged. played() would repeat them all the time.
	/** @type {Object<string, boolean>} */
	var logged = {};

	/**
	 * @param {string} message
	 * @param {unknown} error
	 */
	function logOnce(message, error) {
		if (!logged[message]) {
			logged[message] = true;
			BS.logError(message, error);
		}
	}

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
	 * @returns {Settings} no limit where the stored one makes no sense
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
	 * @returns {any} unvalidated JSON from localStorage, or an empty object
	 */
	function readStored() {
		var string;
		var stored;
		try {
			string = window.localStorage.getItem(storageKey);
			stored = string == null ? null : JSON.parse(string);
			return stored != null && typeof stored === 'object' ? stored : {};
		} catch (error) {
			logOnce('Could not read the limit.', error);
			return {};
		}
	}

	/**
	 * Writes the state, including any pending playing time that load() put
	 * in it.
	 *
	 * @param {State} state
	 * @param {string=} event what happened, noted for error reports if it was saved
	 */
	function save(state, event) {
		lastSavedAt = BS.limit.now();
		try {
			window.localStorage.setItem(storageKey, JSON.stringify(state));
		} catch (error) {
			logOnce('Could not save the limit.', error);
			saveFailed = true;
			return;
		}
		saveFailed = false;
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
		return others[Math.floor(BS.limit.random() * others.length)];
	}

	/**
	 * @param {Trip} trip
	 * @param {boolean} asleep
	 */
	function setAsleep(trip, asleep) {
		trip.asleep = asleep;
		trip.asleepAt = asleep ? BS.limit.now() : undefined;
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
			state.trip.extraEpisodes = 0;
			setAsleep(state.trip, false);
		} else if (!state.trip.scene) {
			state.trip.scene = pickScene(state.lastScene);
			state.lastScene = state.trip.scene;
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
		var stored = readStored();
		var settings = toSettings(stored);
		var now = BS.limit.now();
		var picked;
		/** @type {State} */
		var state = {
			unit: settings.unit,
			amount: settings.amount,
			askAtStart: settings.askAtStart,
			code: /^\d{4}$/.test(stored.code) ? String(stored.code) : undefined,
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
		} else if (now - state.trip.lastPlayedAt > BS.limit.restMs) {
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
			lastPlayedAt: BS.limit.now(),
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
	 * @returns {Trip}
	 */
	function ensureTrip(state, episode) {
		if (!state.trip) {
			state.trip = newTrip();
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
	 * @param {State} state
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
		if (trip.extraEpisodes > 0) {
			trip.extraEpisodes -= 1;
			setAsleep(trip, trip.extraEpisodes === 0);
		}
	}

	/**
	 * @param {Settings} settings
	 * @returns {string} the limit as error reports show it
	 */
	function describe(settings) {
		var limit = settings.unit === 'none' ? 'off' : settings.amount + ' ' + settings.unit;
		return settings.askAtStart ? limit + ', asks at start' : limit;
	}

	/**
	 * @returns {Settings}
	 */
	BS.limit.getSettings = function () {
		return toSettings(load());
	};

	/**
	 * Replaces the settings. All three are needed. A running trip goes on
	 * under the new limit; a sleeping one stays asleep, unless the limit is
	 * removed.
	 *
	 * @param {Settings} settings
	 */
	BS.limit.setSettings = function (settings) {
		var state = load();
		var wanted = toSettings(settings);
		state.unit = wanted.unit;
		state.amount = wanted.amount;
		state.askAtStart = wanted.askAtStart;
		fitTripToSettings(state);
		save(state, 'set to ' + describe(state));
		BS.setErrorContext('limit', describe(BS.limit.getSettings()));
	};

	/**
	 * @returns {'off'|'awake'|'asleep'} 'off' only with no limit and no
	 *   asking at the start
	 */
	BS.limit.status = function () {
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
	BS.limit.needsStart = function () {
		var state = load();
		return state.askAtStart && !state.trip && !saveFailed;
	};

	/**
	 * @returns {boolean} whether there is a trip, running or asleep
	 */
	BS.limit.hasTrip = function () {
		return !!load().trip;
	};

	/**
	 * What a page needs to know to show the trip as a scene.
	 *
	 * @returns {?{scene: string|undefined, episodes: number, isNew: boolean, asleepMs: number|undefined}}
	 *   the trip, running or asleep, or null if there is none. scene is
	 *   missing without a limit, episodes is how many are counted so far,
	 *   isNew is true until something has played, and asleepMs is how long it
	 *   has been asleep, missing while it runs.
	 */
	BS.limit.getTrip = function () {
		var trip = load().trip;
		if (!trip) {
			return null;
		}
		return {
			scene: trip.scene,
			episodes: trip.episodes,
			isNew: isNew(trip),
			asleepMs: trip.asleepAt && BS.limit.now() - trip.asleepAt
		};
	};

	/**
	 * Whether an episode may start now. Changes nothing: when the answer is
	 * no, the caller ends the trip with sleep().
	 *
	 * @param {Episode} episode
	 * @returns {boolean}
	 */
	BS.limit.mayStart = function (episode) {
		var state = load();
		return !state.trip || fits(state, state.trip, episode.durationSec);
	};

	/**
	 * An episode is about to play. Starts a trip if none is running.
	 *
	 * @param {Episode} episode
	 */
	BS.limit.started = function (episode) {
		var state = load();
		if (isOn(state)) {
			ensureTrip(state, episode);
		}
	};

	/**
	 * Some time has played. Can be called often; it writes to storage at
	 * most every ten seconds. If the trip ran out while an episode was
	 * paused, the rest of the episode is the first of a new trip.
	 *
	 * @param {number} seconds
	 */
	BS.limit.played = function (seconds) {
		var state = load();
		var now = BS.limit.now();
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
	BS.limit.ended = function (durationSec) {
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
		trip.lastPlayedAt = BS.limit.now();
		trip.lastDurationSec = positive(durationSec);
		save(state, 'episode ' + trip.episodes + ' ended');
	};

	/**
	 * An episode was left before its end. It counts if more than half of it
	 * had played. Not for an episode that ended() has already counted.
	 *
	 * @param {number} fractionPlayed 0 to 1
	 */
	BS.limit.left = function (fractionPlayed) {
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
	 * How far the trip has come and how long it will be, in episodes, if the
	 * show plays on from the given episode. Past the end of the show it
	 * assumes more episodes of the same length.
	 *
	 * @param {Show} show
	 * @param {Episode|undefined} episode the next one to play, not yet
	 *   started; undefined after the last in the show
	 * @returns {?{done: number, total: number}} null with no limit
	 */
	BS.limit.plan = function (show, episode) {
		var state = load();
		var trip = state.trip || newTrip();
		var done = trip.episodes;
		var next = episode;
		var durationSec;
		if (state.unit === 'none') {
			return null;
		}
		// The state is a copy, so the trip can be played forward in it.
		while (fits(state, trip, next && next.durationSec)) {
			durationSec =
				positive(next && next.durationSec) || trip.lastDurationSec || assumedDurationSec;
			countEpisode(trip);
			trip.playedSeconds += durationSec;
			trip.lastDurationSec = durationSec;
			next = next && BS.data.getNextEpisode(show, next);
		}
		return { done: done, total: trip.episodes };
	};

	/**
	 * Ends the running trip. Does nothing without a limit or a trip.
	 */
	BS.limit.sleep = function () {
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
	BS.limit.reset = function () {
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
	BS.limit.oneMore = function () {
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
	BS.limit.hasCode = function () {
		return load().code !== undefined;
	};

	/**
	 * @param {string} code
	 * @returns {boolean} false also when no code is chosen
	 */
	BS.limit.checkCode = function (code) {
		var chosen = load().code;
		return chosen !== undefined && chosen === code;
	};

	/**
	 * @param {string} code four digits
	 */
	BS.limit.setCode = function (code) {
		var state = load();
		state.code = code;
		save(state);
	};

	BS.setErrorContext('limit', describe(BS.limit.getSettings()));
})(window);
