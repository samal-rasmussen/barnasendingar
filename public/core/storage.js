// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;

	/**
	 * Shared access to localStorage. Each key holds one JSON object and has
	 * one owner (see docs/architecture.md). The error reporter manages its
	 * own key directly because it loads before core.
	 *
	 * Storage can be full, switched off or hold anything at all. Reads and
	 * writes catch failures. Callers still need to validate what they read.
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

	/**
	 * @param {string} key
	 * @returns {Record<string, unknown>} unvalidated JSON: the object as stored, or an empty one
	 *   when there is none, it is something else or it can't be read
	 */
	storage.read = function (key) {
		var string;
		var stored;
		try {
			string = window.localStorage.getItem(key);
			stored = string == null ? null : JSON.parse(string);
			return stored != null && typeof stored === 'object' ? stored : {};
		} catch (error) {
			logOnce('Could not read ' + key + ' from storage.', error);
			return {};
		}
	};

	/**
	 * @param {string} key
	 * @param {object} value
	 * @returns {boolean} whether it was saved
	 */
	storage.write = function (key, value) {
		try {
			window.localStorage.setItem(key, JSON.stringify(value));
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
			if (event.key === key || event.key === null) refresh();
		});
	};

	BS.storage = storage;
})(window);
