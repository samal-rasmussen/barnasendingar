// @ts-check
var BS = (function (window) {
	'use strict';

	// Keep these literals visible to both classic scripts and TypeScript.
	// The global var is the same window.BS that boot and errors already use.
	var definitions = /** @type {const} */ ({
		// The storage readers and controls must agree on the available choices.
		themes: ['hagi', 'natt', 'sol'],
		demoSpeeds: ['1', '0.5', '0.25'],
		demoVolumes: ['0', '0.25', '0.5', '0.75', '1', '1.25'],
		sceneQuality: {
			heights: [540, 720, 1080],
			motionStartMs: 1450,
			// Bump after a rendering improvement worth retrying higher resolutions for.
			version: 2,
			waits: [2, 10, 30, 100]
		},
		tags: [
			'div',
			'span',
			'p',
			'h1',
			'h2',
			'section',
			'ol',
			'li',
			'img',
			'button',
			'label',
			'select',
			'option',
			'video',
			'canvas'
		],
		routes: [
			{ name: 'home', path: '/' },
			{ name: 'show', path: '/sending/:show' },
			{ name: 'episode', path: '/sending/:show/partur/:id' },
			{ name: 'demo', path: '/demo', query: ['scene', 'total', 'time', 'background', 'flowers'] },
			{ name: 'themes', path: '/snid' },
			{ name: 'parents', path: '/foreldur' }
		]
	});
	var app =
		/** @type {import('../../scripts/types/bs.js').App & {definitions: typeof definitions}} */ (
			window.BS || {}
		);
	app.definitions = definitions;
	return app;
})(window);

(function (window, document) {
	'use strict';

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
					routes: BS.routes,
					notFound: BS.renderNotFound
				})
			);
			BS.router.start();
		});
	};
})(window, document);
