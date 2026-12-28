// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS || {};
	window.BS = BS;

	/**
	 * The loading and load-error screens, whose markup and styles are in
	 * index.html. They must work when nothing else has loaded, so this file
	 * uses only the DOM: no core modules, templates, components or router.
	 */
	var boot = {};

	/**
	 * @param {string} id
	 * @returns {HTMLElement}
	 */
	function byId(id) {
		return /** @type {HTMLElement} */ (document.getElementById(id));
	}

	boot.showLoading = function () {
		byId('boot-error').hidden = true;
		byId('boot-loading').hidden = false;
	};

	/**
	 * Shows the load-error screen and focuses its "Royn aftur" button.
	 *
	 * @param {() => void} onRetry
	 */
	boot.showError = function (onRetry) {
		var retry = byId('boot-retry');
		byId('boot-loading').hidden = true;
		byId('boot-error').hidden = false;
		retry.onclick = function () {
			onRetry();
		};
		retry.focus();
	};

	boot.hide = function () {
		byId('boot-loading').hidden = true;
		byId('boot-error').hidden = true;
		byId('boot-retry').onclick = null;
	};

	BS.boot = boot;
})(window, document);
