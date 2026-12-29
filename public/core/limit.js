// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	var rules = BS.tripRules;
	var saveIntervalMs = 10000;
	var lastSavedAt = 0;

	/** @type {Window['BS']['limit']} */
	var limit = {
		restMs: 2 * 60 * 60 * 1000,
		now: function () {
			return Date.now();
		},
		random: function () {
			return Math.random();
		},
		choices: rules.choices,
		preview: function (show, episode, choice) {
			return rules.plan(show, episode, choice);
		},
		getSettings: function () {
			return toSettings(current());
		},
		setSettings: function (settings) {
			return dispatch({ type: 'settings', settings: toSettings(settings) });
		},
		status: function () {
			var phase = rules.phase(current());
			return phase === 'ready' || phase === 'watching' ? 'awake' : phase;
		},
		needsStart: function () {
			var state = current();
			return state.askAtStart && !state.trip;
		},
		getTrip: function () {
			var trip = current().trip;
			if (!trip) return null;
			return {
				scene: trip.scene,
				scenery: trip.scenery && {
					background: trip.scenery.background,
					flowers: trip.scenery.flowers
				},
				episodes: trip.episodes,
				total: trip.queue ? trip.episodes + trip.queue.length : undefined,
				isNew: rules.isNew(trip),
				asleepMs: trip.asleepAt === undefined ? undefined : limit.now() - trip.asleepAt
			};
		},
		mayStart: function (episode) {
			var state = current();
			var trip = state.trip;
			if (!trip) return true;
			if (trip.queue && !trip.queue.length) return false;
			return rules.fits(state, trip, episode.durationSec);
		},
		started: function (episode, show, selection) {
			var choice = selection && selection.choice;
			var state = current();
			var trip = state.trip;
			if (trip && trip.queue && trip.queue[0] === episode.id) return true;
			var queue =
				show && (choice || state).unit !== 'none'
					? episodeIds(selection ? selection.plan : rules.plan(show, episode, state, trip))
					: undefined;
			return dispatch({ type: 'start', queue: queue, choice: choice }, state, episode);
		},
		nextEpisode: function (show, episode) {
			var state = current();
			var trip = state.trip;
			if (!trip || state.unit === 'none') return BS.data.getNextEpisode(show, episode);
			if (trip.asleep) return null;
			if (!trip.queue) {
				// A long pause can start a fresh trip partway through an episode.
				var following = BS.data.getNextEpisode(show, episode);
				if (!following || !following.mediaId) return null;
				var queue = episodeIds(rules.plan(show, following, state, trip));
				if (!dispatch({ type: 'start', queue: queue })) return following;
				trip = current().trip;
			}
			if (!trip || !trip.queue || !trip.queue.length) return null;
			var next = BS.data.getEpisode(show, trip.queue[0]);
			return next && next.mediaId ? next : null;
		},
		played: function (seconds) {
			var state = current();
			dispatch({ type: 'played', seconds: seconds }, state);
			return state.trip ? 'continued' : 'fresh';
		},
		ended: function (duration) {
			return dispatch({ type: 'ended', duration: duration });
		},
		left: function (fraction) {
			return dispatch({ type: 'left', fraction: fraction });
		},
		sleep: function () {
			return dispatch({ type: 'sleep' });
		},
		reset: function () {
			return dispatch({ type: 'reset' });
		},
		oneMore: function () {
			return dispatch({ type: 'oneMore' });
		},
		hasCode: function () {
			return current().code !== undefined;
		},
		checkCode: function (code) {
			var chosen = current().code;
			return chosen !== undefined && chosen === code;
		},
		setCode: function (code) {
			return dispatch({ type: 'code', code: code });
		},
		// Long-lived settings need to observe expiry even with no playback.
		watchClock: function () {
			var scope = BS.createScope();
			var schedule = scope.timer(check);
			function check() {
				var trip = current().trip;
				if (trip) schedule(Math.max(1, trip.lastPlayedAt + limit.restMs + 1 - limit.now()));
			}
			scope.listen(window.document, 'visibilitychange', check);
			scope.cleanup(snapshot.subscribe(check));
			return scope.destroy;
		},
		view: BS.derive(function () {
			var state = snapshot.val;
			return { settings: toSettings(state), phase: rules.phase(state) };
		})
	};
	BS.limit = limit;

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
	 * @param {{unit?:unknown,amount?:unknown,askAtStart?:unknown}} stored
	 * @returns {LimitSettings} no limit where the stored one makes no sense
	 */
	function toSettings(stored) {
		var amount = positive(stored.amount);
		/** @type {LimitChoice['unit']} */
		var unit = stored.unit === 'episodes' || stored.unit === 'minutes' ? stored.unit : 'none';
		return {
			unit: amount ? unit : 'none',
			amount: unit === 'none' ? 0 : amount || 0,
			askAtStart: stored.askAtStart === true
		};
	}

	/** @param {unknown} value */
	function variant(value) {
		return value === 1 || value === 2 || value === 3 || value === 4 ? value : 1;
	}

	/** @param {unknown} value @returns {value is Record<string, unknown>} */
	function record(value) {
		return !!value && typeof value === 'object' && !Array.isArray(value);
	}

	/** @param {unknown} stored @returns {Trip|undefined} */
	function toTrip(stored) {
		if (!record(stored)) return undefined;
		var lastPlayedAt = positive(stored.lastPlayedAt);
		if (!lastPlayedAt) return undefined;
		var asleep = stored.asleep === true;
		var scene = text(stored.scene);
		var scenery = record(stored.scenery) ? stored.scenery : {};
		var queue = stored.queue;
		return {
			scene: scene,
			scenery: scene
				? { background: variant(scenery.background), flowers: variant(scenery.flowers) }
				: undefined,
			queue:
				Array.isArray(queue) &&
				queue.every(function (id) {
					return typeof id === 'string' && id.length > 0;
				})
					? queue
					: undefined,
			episodes: positive(stored.episodes) || 0,
			playedSeconds: positive(stored.playedSeconds) || 0,
			lastPlayedAt: lastPlayedAt,
			lastDurationSec: positive(stored.lastDurationSec),
			extraEpisodes: positive(stored.extraEpisodes) || 0,
			asleep: asleep,
			// Trips stored before this was kept lack it. They ended at the last
			// playing, or later.
			asleepAt: asleep ? positive(stored.asleepAt) || lastPlayedAt : undefined
		};
	}

	/**
	 * @param {LimitSettings} settings
	 * @returns {string} the limit as error reports show it
	 */
	function describe(settings) {
		var amount = settings.unit === 'none' ? 'off' : settings.amount + ' ' + settings.unit;
		return settings.askAtStart ? amount + ', asks at start' : amount;
	}

	/** @param {ViewingPlan} plan */
	function episodeIds(plan) {
		return plan.episodes.map(function (episode) {
			return episode.id;
		});
	}

	/** @returns {LimitState} */
	function read() {
		var stored = BS.storage.read('limit');
		var settings = toSettings(stored);
		var code = text(stored.code);
		return rules.transition(
			{
				unit: settings.unit,
				amount: settings.amount,
				askAtStart: settings.askAtStart,
				code: code && /^\d{4}$/.test(code) ? code : undefined,
				lastScene: text(stored.lastScene),
				trip: toTrip(stored.trip)
			},
			{ type: 'settings', settings: settings },
			limit.now()
		);
	}

	// The snapshot includes the last few seconds of playback. All other
	// changes are published only after a successful write.
	var snapshot = BS.state(read());
	BS.setErrorContext('limit', describe(snapshot.val));
	BS.storage.onChange('limit', function () {
		snapshot.val = read();
		BS.setErrorContext('limit', describe(snapshot.val));
	});

	// Only called on a fresh candidate, after the deterministic transition.
	/** @param {LimitState} state */
	function assignScene(state) {
		if (!state.trip || state.unit === 'none' || state.trip.scene) return;
		var choices = BS.stories().filter(function (story) {
			return story.id !== state.lastScene;
		});
		if (!choices.length) choices = BS.stories();
		var chosen = choices[Math.floor(limit.random() * choices.length)];
		state.lastScene = state.trip.scene = chosen.id;
		state.trip.scenery = {
			background: 1 + Math.floor(limit.random() * 4),
			flowers: 1 + Math.floor(limit.random() * 4)
		};
	}

	/** @param {LimitState} state @param {number} now @param {string=} note */
	function save(state, now, note) {
		lastSavedAt = now;
		if (!BS.storage.write('limit', state)) return false;
		if (note) BS.logEvent('Limit: ' + note);
		return true;
	}

	function current() {
		var state = snapshot.val;
		var now = limit.now();
		var next = rules.transition(state, { type: 'clock', restMs: limit.restMs }, now);
		if (next === state) return state;
		assignScene(next);
		// Even full storage must allow a rest to end.
		save(next, now, next.trip ? undefined : 'trip over, nothing played for a while');
		snapshot.val = next;
		return next;
	}

	/** @param {LimitEvent} event @param {LimitState=} previous @param {Episode=} episode */
	function dispatch(event, previous, episode) {
		var state = previous || current();
		var now = limit.now();
		var next = rules.transition(state, event, now);
		if (next === state) return true;
		assignScene(next);
		if (event.type === 'played' && state.trip && Math.abs(now - lastSavedAt) < saveIntervalMs) {
			snapshot.val = next;
			return true;
		}
		var note;
		if (event.type === 'settings') note = 'set to ' + describe(next);
		else if (!state.trip && next.trip)
			note =
				'trip started' + (episode ? ' with "' + episode.title + '"' : '') + ', ' + describe(next);
		else if (event.type === 'ended' && next.trip) note = 'episode ' + next.trip.episodes + ' ended';
		else if (event.type === 'left' && event.fraction > 0.5 && next.trip)
			note = 'episode ' + next.trip.episodes + ' left after more than half';
		else if (event.type === 'sleep' && next.trip)
			note = 'asleep after ' + next.trip.episodes + ' episodes';
		else if (event.type === 'reset') note = 'trip cleared';
		else if (event.type === 'oneMore') note = 'one more episode allowed';
		var saved = save(next, now, note);
		if (saved || (event.type === 'played' && state.trip)) {
			snapshot.val = next;
			if (event.type === 'settings' || (event.type === 'start' && event.choice))
				BS.setErrorContext('limit', describe(next));
		}
		return saved;
	}
})(window);
