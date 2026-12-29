// @ts-check

/**
 * A button with a title and an image, opened with Enter/OK or a click.
 * A "Sæð" marker shows when it is watched, and its running time when known.
 *
 * @callback TileFactory
 * @param {{
 *   title: string,
 *   image: string,
 *   durationSec?: number,
 *   watched?: boolean,
 *   onActivate: () => void
 * }} options
 * @returns {{
 *   element: HTMLButtonElement,
 *   setWatched: (watched: boolean) => void,
 *   focus: () => void
 * }}
 */
(function (window) {
	'use strict';

	/** @type {ComponentBS} */
	var BS = window.BS;

	BS.load('tile.html');

	BS.components.tile = function (options) {
		var view = BS.templates.clone('tile');
		var element = view.element;

		view.refs.title.textContent = options.title;
		view.refs.image.src = options.image;
		view.refs.length.hidden = !options.durationSec;
		if (options.durationSec) {
			BS.dom.setDuration(view.refs.length, options.durationSec);
		}
		element.onclick = function () {
			options.onActivate();
		};

		/**
		 * @param {boolean} watched
		 */
		function setWatched(watched) {
			view.refs.watched.hidden = !watched;
		}
		setWatched(!!options.watched);

		return {
			element: element,
			setWatched: setWatched,
			focus: function () {
				element.focus();
			}
		};
	};
})(window);
