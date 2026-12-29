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
/**
 * @typedef {object} Trip
 * @property {string=} scene missing without a limit
 * @property {Scenery=} scenery
 * @property {number} episodes counted so far
 * @property {EpisodeId[]=} queue IDs still to play, including the current episode
 * @property {number} playedSeconds
 * @property {number} lastPlayedAt
 * @property {number=} lastDurationSec missing when it isn't known
 * @property {number} extraEpisodes allowed by a parent after the trip ended
 * @property {boolean} asleep
 * @property {number=} asleepAt when it fell asleep, missing while awake
 *
 * @typedef {object} LimitState what is stored
 * @property {LimitChoice['unit']} unit
 * @property {number} amount
 * @property {boolean} askAtStart
 * @property {string=} code
 * @property {string=} lastScene
 * @property {string=} nextScene shown on the start screen before its trip exists
 * @property {Trip=} trip
 */

/**
 * @typedef {'off'|'ready'|'watching'|'asleep'} TripPhase
 * @typedef {{type:'clock',restMs:number} | {type:'settings',settings:LimitSettings} |
 *   {type:'code',code:string} | {type:'nextScene',scene:string} | {type:'start',queue?:EpisodeId[],choice?:LimitChoice} |
 *   {type:'played',seconds:number} | {type:'ended',duration?:number} |
 *   {type:'left',fraction:number} | {type:'sleep'|'reset'|'oneMore'}} LimitEvent
 */
(function (window) {
	'use strict';
	var graceSec = 5 * 60;
	var assumedDurationSec = 10 * 60;
	/**
	 * @param {unknown} value
	 * @returns {number|undefined} the value if it is a positive number
	 */
	function positive(value) {
		return typeof value === 'number' && isFinite(value) && value > 0 ? value : undefined;
	}

	/**
	 * @param {number} now
	 * @returns {Trip}
	 */
	function newTrip(now) {
		return {
			episodes: 0,
			playedSeconds: 0,
			lastPlayedAt: now,
			extraEpisodes: 0,
			asleep: false
		};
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
	 * @param {number} now
	 */
	function countEpisode(trip, now) {
		trip.episodes += 1;
		if (trip.queue) trip.queue = trip.queue.slice(1);
		if (trip.extraEpisodes > 0) {
			trip.extraEpisodes -= 1;
			if (!trip.extraEpisodes) sleep(trip, now);
		}
	}

	/** @param {Trip} trip @param {number} now */
	function sleep(trip, now) {
		trip.asleep = true;
		trip.asleepAt = now;
		trip.queue = undefined;
		trip.extraEpisodes = 0;
	}

	/** @param {LimitState} state @returns {TripPhase} */
	function phase(state) {
		if (state.unit === 'none' && !state.askAtStart) return 'off';
		if (!state.trip) return 'ready';
		return state.trip.asleep ? 'asleep' : 'watching';
	}

	// Never mutate a published snapshot. Scenery and queues are replaced
	// whole so progress ticks can share them.
	/** @param {Trip} trip @returns {Trip} */
	function copyTrip(trip) {
		return {
			episodes: trip.episodes,
			playedSeconds: trip.playedSeconds,
			lastPlayedAt: trip.lastPlayedAt,
			lastDurationSec: trip.lastDurationSec,
			extraEpisodes: trip.extraEpisodes,
			asleep: trip.asleep,
			asleepAt: trip.asleepAt,
			scene: trip.scene,
			scenery: trip.scenery,
			queue: trip.queue
		};
	}

	/** @param {LimitState} previous @param {LimitEvent} event @param {number} now @returns {LimitState} */
	function transition(previous, event, now) {
		var before = phase(previous);
		var old = previous.trip;
		// Clock checks are frequent. A no-op returns the very same snapshot.
		if (
			event.type === 'clock' &&
			(!old ||
				(now >= Math.max(old.lastPlayedAt, old.asleepAt || 0) &&
					now - old.lastPlayedAt <= event.restMs &&
					(previous.unit === 'none' || old.scene)))
		)
			return previous;
		var trip = old && copyTrip(old);
		/** @type {LimitState} */
		var state = {
			unit: previous.unit,
			amount: previous.amount,
			askAtStart: previous.askAtStart,
			code: previous.code,
			lastScene: previous.lastScene,
			nextScene: previous.nextScene,
			trip: trip
		};
		switch (event.type) {
			case 'clock':
				if (!trip) return previous;
				if (now < Math.max(trip.lastPlayedAt, trip.asleepAt || 0)) {
					trip.lastPlayedAt = Math.min(trip.lastPlayedAt, now);
					if (trip.asleep) trip.asleepAt = now;
				} else if (now - trip.lastPlayedAt > event.restMs) state.trip = undefined;
				break;
			case 'settings':
				var wanted = event.settings;
				if (trip && (state.unit !== wanted.unit || state.amount !== wanted.amount))
					trip.queue = undefined;
				state.unit = wanted.unit;
				state.amount = wanted.amount;
				state.askAtStart = wanted.askAtStart;
				if (phase(state) === 'off') state.trip = undefined;
				else if (trip && state.unit === 'none') {
					trip.scene = undefined;
					trip.scenery = undefined;
					trip.queue = undefined;
					trip.asleep = false;
					trip.asleepAt = undefined;
					trip.extraEpisodes = 0;
				}
				break;
			case 'code':
				state.code = event.code;
				break;
			case 'nextScene':
				state.nextScene = event.scene;
				break;
			case 'reset':
				if (!trip) return previous;
				state.trip = undefined;
				break;
			case 'sleep':
				if (!trip || before !== 'watching' || state.unit === 'none') return previous;
				sleep(trip, now);
				break;
			case 'oneMore':
				if (!trip || before !== 'asleep') return previous;
				trip.asleep = false;
				trip.asleepAt = undefined;
				trip.extraEpisodes = 1;
				break;
			case 'left':
				if (!trip || before !== 'watching') return previous;
				if (event.fraction > 0.5) countEpisode(trip, now);
				break;
			case 'start':
			case 'played':
			case 'ended':
				if (before === 'off' || before === 'asleep') return previous;
				if (!trip) state.trip = trip = newTrip(now);
				if (event.type === 'start') {
					if (old && !event.queue) return previous;
					// Save the answer and the previewed queue as a single change.
					if (event.choice) {
						state.unit = event.choice.unit;
						state.amount = event.choice.amount;
					}
					trip.queue = event.queue;
				} else if (event.type === 'played') {
					if (!positive(event.seconds)) return previous;
					trip.playedSeconds += event.seconds;
					trip.lastPlayedAt = now;
				} else {
					countEpisode(trip, now);
					trip.lastPlayedAt = now;
					trip.lastDurationSec = positive(event.duration);
				}
				break;
		}
		return state;
	}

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
		var trip = newTrip(0);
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
			countEpisode(trip, 0);
			trip.playedSeconds += seconds;
			trip.lastDurationSec = seconds;
		}
		return plan;
	}

	// Parents choose from every preset. At the start of a show keep only
	// reachable counts and one minute button per distinct autoplay list.
	/** @type {Window['BS']['limit']['choices']} */
	var choicesFor = function (usual, show, episode) {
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

	window.BS.tripRules = {
		phase: phase,
		transition: transition,
		plan: buildPlan,
		choices: choicesFor,
		fits: fits,
		isNew: isNew
	};
})(window);
