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

	// A damaged value can be read repeatedly. Report each kind of failure
	// once per key for this page load.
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

	/** @type {{[K in StoreKey]: Schema<StoredValues[K]>}} */
	var schemas = createBSStorageSchemas();

	/** @param {StoreKey} key @returns {unknown} */
	function load(key) {
		var raw;
		try {
			raw = window.localStorage.getItem(prefix + key);
		} catch (error) {
			logOnce('Could not read ' + key + ' from storage.', error);
		}
		if (raw == null) return {};
		try {
			return JSON.parse(raw);
		} catch (error) {
			// Browser syntax errors can quote the input, including a parent's code.
			var offset =
				error instanceof Error &&
				/at position (\d+)(?: \(line \d+ column \d+\))?$/.exec(error.message);
			logOnce(
				'Invalid JSON in ' + prefix + key + '.',
				new SyntaxError(
					(offset ? 'At position ' + offset[1] + ' of ' : 'Length ') +
						raw.length +
						'. Using defaults.'
				)
			);
			return {};
		}
	}

	/** @template {StoreKey} K @param {K} key @returns {StoredValues[K]} */
	storage.read = function (key) {
		var parse = schemas[key];
		/** @type {string[]} */
		var issues = [];
		var message = 'Invalid data in ' + prefix + key + '.';
		var result = parse(load(key), logged[message] ? undefined : issues);
		if (issues.length) {
			var recovery = result === null ? 'Using defaults.' : 'Recovered valid fields.';
			logOnce(message, new Error(issues.join('. ') + '. ' + recovery));
		}
		if (result !== null) return result;
		var defaults = parse({});
		if (defaults === null) throw new Error('Missing storage defaults for ' + key);
		return defaults;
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

	BS.storage = storage;
})(window);

// The return type also defines the keys and values for read and write.
function createBSStorageSchemas() {
	'use strict';

	var v = window.BS.schema;
	var definitions = window.BS.definitions;
	var off = v.fallback(v.boolean(), false);
	var volume = v.fallback(v.picklist(definitions.demoVolumes), '1');
	var demo = v.object({
		speed: v.fallback(v.picklist(definitions.demoSpeeds), '1'),
		animal: volume,
		landscape: volume,
		guides: off,
		sound: off,
		cues: off,
		muted: off
	});

	var positive = v.check(v.number(), 'positive number', function (n) {
		return n > 0;
	});
	var nonNegative = v.check(v.number(), 'non-negative number', function (n) {
		return n >= 0;
	});
	var amount = v.fallback(nonNegative, 0);
	var variant = v.fallback(v.picklist([1, 2, 3, 4]), 1);
	var scenery = v.object({ background: variant, flowers: variant });
	var code = v.check(v.string(), 'four digits', function (value) {
		return /^\d{4}$/.test(value);
	});
	// The queue holds broadcast IDs. Catalogue membership is checked at playback.
	var idText = v.check(v.string(), 'non-empty episode ID', function (id) {
		return id.length > 0;
	});
	var episodeId = v.transform(idText, function (id) {
		return /** @type {EpisodeId} */ (id);
	});

	/** @type {Schema<Trip>} */
	var trip = v.transform(
		v.object({
			lastPlayedAt: positive,
			scene: v.optional(v.string()),
			scenery: v.optional(scenery),
			queue: v.optional(v.array(episodeId)),
			episodes: amount,
			playedSeconds: amount,
			lastDurationSec: v.optional(positive),
			extraEpisodes: amount,
			asleep: off,
			asleepAt: v.optional(positive)
		}),
		function (saved) {
			saved.scenery = saved.scene ? saved.scenery || { background: 1, flowers: 1 } : undefined;
			saved.asleepAt = saved.asleep ? saved.asleepAt || saved.lastPlayedAt : undefined;
			return saved;
		}
	);

	/** @type {Schema<LimitState>} */
	var limit = v.transform(
		v.object({
			unit: v.fallback(v.picklist(['episodes', 'minutes', 'none']), 'none'),
			amount: amount,
			askAtStart: off,
			code: v.optional(code),
			lastScene: v.optional(v.string()),
			nextScene: v.optional(v.string()),
			trip: v.optional(trip)
		}),
		function (saved, report) {
			if (saved.unit !== 'none' && !saved.amount) {
				report('amount', 'positive amount for a viewing limit');
				saved.unit = 'none';
			} else if (saved.unit === 'none' && saved.amount) {
				report('unit', 'episodes or minutes for a positive amount');
				saved.amount = 0;
			}
			return saved;
		}
	);

	var config = definitions.sceneQuality;
	var waits = config.waits;
	var integer = v.check(v.number(), 'integer', function (n) {
		return n % 1 === 0;
	});
	var failureCount = v.check(integer, 'counter from 0 to ' + waits.length, function (n) {
		return n >= 0 && n <= waits.length;
	});
	var failures = v.fallback(failureCount, 0);
	var quality = v.transform(
		v.object({
			// Only an absent version identifies the original streak format.
			version: v.optional(v.fallback(v.number(), -1)),
			height: v.fallback(v.picklist(config.heights), config.heights[1]),
			failed720: failures,
			failed1080: failures,
			smooth: v.fallback(integer, 0),
			streak: v.fallback(integer, 0)
		}),
		function (saved, report) {
			// Keep a working height across revisions, but let it earn a new try.
			var level = config.heights.indexOf(saved.height);
			var failed = [0, 0];
			var smooth = 0;
			if (saved.version === config.version) {
				failed = [saved.failed720, saved.failed1080];
				var max = level < 2 && failed[level] < waits.length ? waits[failed[level]] - 1 : 0;
				if (saved.smooth >= 0 && saved.smooth <= max) smooth = saved.smooth;
				else report('smooth', 'counter from 0 to ' + max + ' at this quality level');
			} else if (saved.version === undefined && level < 2) {
				// Earlier versions counted from -8 to 2 after a drop.
				if (saved.streak >= -8 && saved.streak < 0) {
					failed[level] = 1;
					smooth = saved.streak + 8;
				} else if (saved.streak === 1) smooth = 1;
			}
			return {
				version: config.version,
				height: saved.height,
				failed720: failed[0],
				failed1080: failed[1],
				smooth: smooth
			};
		}
	);

	// History entries are independent. A trip queue must survive as a whole.
	return {
		'display:theme': v.object({
			id: v.fallback(v.picklist(definitions.themes), definitions.themes[0])
		}),
		'viewing:watched': v.record(v.array(v.string(), 'skipInvalid'), 'skipInvalid'),
		'viewing:limit': limit,
		'scenes:quality': quality,
		'scenes:demo': demo
	};
}
