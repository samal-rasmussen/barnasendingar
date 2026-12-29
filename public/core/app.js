// @ts-check
(function (window, document) {
	'use strict';

	// The boot script normally creates this. Tests can load app.js alone.
	var BS = window.BS || {};
	window.BS = BS;

	// The component and page scripts fill these before startup.
	BS.components = /** @type {Window['BS']['components']} */ ({});
	BS.pages = /** @type {Window['BS']['pages']} */ ({});

	/**
	 * Logs an error to the console, and reports it through BS.errors
	 * (public/errors/errors.js) where that is loaded.
	 *
	 * @param {string} message what the app was doing
	 * @param {unknown} error what was thrown or failed, if anything
	 */
	BS.logError = function (message, error) {
		if (window.console && window.console.error) {
			window.console.error(message, error);
		}
		if (BS.errors) {
			BS.errors.report(message, error);
		}
	};

	/**
	 * Notes something that happened, such as a page change or a quality
	 * switch. It is not reported on its own, but the latest notes go with
	 * every error report, as breadcrumbs (see public/errors/errors.js).
	 *
	 * @param {string} text
	 */
	BS.logEvent = function (text) {
		if (BS.errors) {
			BS.errors.note(text);
		}
	};

	/**
	 * Sets a property that goes with every error report from now on, such
	 * as how the player plays video.
	 *
	 * @param {string} name
	 * @param {string} value
	 */
	BS.setErrorContext = function (name, value) {
		if (BS.errors) {
			BS.errors.setContext(name, value);
		}
	};

	BS.start = function () {
		BS.boot.showLoading();
		BS.data.load(function (error) {
			if (error) {
				BS.logError('Could not start the app.', error);
				BS.boot.showError(BS.start);
				return;
			}
			var app = document.getElementById('app');
			if (!app) return;
			BS.boot.hide();
			// The generic router matches the app's checked table. Decoded IDs
			// still have to be looked up before a page can render.
			BS.router = /** @type {Window['BS']['router']} */ (
				BS.createRouter({
					root: app,
					routes: /** @type {RouteDefinition[]} */ (BS.routes),
					notFound: BS.renderNotFound
				})
			);
			BS.router.start();
		});
	};
})(window, document);
