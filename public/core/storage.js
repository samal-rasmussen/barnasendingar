// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	var prefix = 'bs:';

	/**
	 * Shared access to localStorage. Each key holds one JSON object and has
	 * one owner (see docs/architecture.md). The error reporter manages its
	 * own key directly because it loads before core.
	 *
	 * Storage can be full, switched off or hold anything at all. Reads and
	 * writes catch failures. Each parser supplies defaults from an empty object.
	 */
	var storage = {};

	// Failures already reported. Pages read all the time, and one report per
	// key and direction says all there is to say.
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

	/** @type {{[K in StoreKey]: (stored:Record<string,unknown>)=>StoredValues[K]}} */
	var parsers = {
		'viewing:watched': parseWatched,
		'viewing:limit': parseLimit,
		'scenes:quality': parseQuality,
		'scenes:demo': parseDemo
	};

	/** @template {StoreKey} K @param {K} key @returns {StoredValues[K]} */
	storage.read = function (key) {
		var parse = parsers[key];
		try {
			var string = window.localStorage.getItem(prefix + key);
			var stored = string == null ? null : JSON.parse(string);
			if (record(stored)) return parse(stored);
		} catch (error) {
			logOnce('Could not read ' + key + ' from storage.', error);
		}
		return parse({});
	};

	/**
	 * @param {string} key
	 * @param {object} value
	 * @returns {boolean} whether it was saved
	 */
	storage.write = function (key, value) {
		try {
			window.localStorage.setItem(prefix + key, JSON.stringify(value));
			return true;
		} catch (error) {
			logOnce('Could not save ' + key + ' to storage.', error);
			return false;
		}
	};

	// Each store lives for the lifetime of the app. A storage event only
	// fires in the other tabs, including when all keys are cleared.
	/** @param {string} key @param {() => void} refresh */
	storage.onChange = function (key, refresh) {
		window.addEventListener('storage', function (event) {
			if (event.key === prefix + key || event.key === null) refresh();
		});
	};

	/** @param {Record<string,unknown>} stored @returns {HistoryByShow} */
	function parseWatched(stored) {
		/** @type {HistoryByShow} */
		var result = Object.create(null);
		Object.keys(stored).forEach(function (id) {
			var entries = stored[id];
			if (Array.isArray(entries)) {
				result[id] = entries.filter(function (entry) {
					return typeof entry === 'string';
				});
			}
		});
		return result;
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

	/** @param {Record<string,unknown>} stored @returns {LimitState} */
	function parseLimit(stored) {
		var amount = positive(stored.amount);
		/** @type {LimitChoice['unit']} */
		var unit =
			amount && (stored.unit === 'episodes' || stored.unit === 'minutes') ? stored.unit : 'none';
		var code = text(stored.code);
		return {
			unit: unit,
			amount: unit === 'none' ? 0 : amount || 0,
			askAtStart: stored.askAtStart === true,
			code: code && /^\d{4}$/.test(code) ? code : undefined,
			lastScene: text(stored.lastScene),
			trip: toTrip(stored.trip)
		};
	}

	/** @param {unknown} value @param {number} max */
	function counter(value, max) {
		return typeof value === 'number' && value % 1 === 0 && value >= 0 && value <= max ? value : 0;
	}

	/** @param {Record<string,unknown>} saved @returns {StoredValues['scenes:quality']} */
	function parseQuality(saved) {
		var config = BS.definitions.sceneQuality;
		var waits = config.waits;
		var rendererVersion = config.version;
		var level = saved.height === config.heights[0] ? 0 : saved.height === config.heights[2] ? 2 : 1;
		// Each lower level remembers failures of the next size up. Keep the
		// working height across renderer revisions, but let it earn a new try.
		var failures = [0, 0];
		var smooth = 0;
		if (saved.version === rendererVersion) {
			failures[0] = counter(saved.failed720, waits.length);
			failures[1] = counter(saved.failed1080, waits.length);
			if (level < 2 && failures[level] < waits.length)
				smooth = counter(saved.smooth, waits[failures[level]] - 1);
		} else if (saved.version === undefined && level < 2) {
			// Earlier versions counted from -8 to 2 after a drop.
			var streak = saved.streak;
			if (typeof streak === 'number' && streak % 1 === 0 && streak >= -8 && streak < 0) {
				failures[level] = 1;
				smooth = streak + 8;
			} else smooth = counter(streak, 1);
		}

		return {
			version: rendererVersion,
			height: config.heights[level],
			failed720: failures[0],
			failed1080: failures[1],
			smooth: smooth
		};
	}

	/** @param {unknown} value @param {readonly string[]} choices */
	function selection(value, choices) {
		return typeof value === 'string' && choices.indexOf(value) !== -1 ? value : '1';
	}

	/** @param {Record<string,unknown>} stored @returns {StoredValues['scenes:demo']} */
	function parseDemo(stored) {
		return {
			speed: selection(stored.speed, BS.definitions.demoSpeeds),
			animal: selection(stored.animal, BS.definitions.demoVolumes),
			landscape: selection(stored.landscape, BS.definitions.demoVolumes),
			guides: stored.guides === true,
			sound: stored.sound === true,
			cues: stored.cues === true,
			muted: stored.muted === true
		};
	}

	BS.storage = storage;
})(window);
