// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;

	/**
	 * What the app remembers in this browser, and the only code that touches
	 * localStorage for it. Each key holds one JSON object and belongs to one
	 * module, which is the only one to read and write it (AGENTS.md lists
	 * them). errors/errors.js keeps a key of its own, because it loads before
	 * this file.
	 *
	 * Storage can be full, switched off or hold anything at all. Neither
	 * function throws, and what read returns still has to be checked.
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
