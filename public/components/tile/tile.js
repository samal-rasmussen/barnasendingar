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
 *   watched?: Readable<boolean>,
 *   onActivate: () => void
 * }} options
 * @returns {{
 *   element: HTMLButtonElement,
 *   focus: () => void
 * }}
 */
(function (window) {
	'use strict';

	/** @type {ComponentBS} */
	var BS = window.BS;
	var h = BS.html;

	BS.components.tile = function (options) {
		var watchedMarker = h.span(
			{
				className: 'tile-watched',
				hidden: function () {
					return !options.watched || !options.watched.val;
				}
			},
			'Sæð'
		);
		var length = h.span({ className: 'tile-length', role: 'img', hidden: !options.durationSec });
		if (options.durationSec) BS.dom.setDuration(length, options.durationSec);
		var element = h.button(
			{ className: 'tile', onclick: options.onActivate },
			h.span(
				{ className: 'tile-body' },
				h.span({ className: 'tile-title' }, options.title),
				h.img({ className: 'tile-image', alt: '', src: options.image })
			),
			length,
			watchedMarker
		);

		return {
			element: element,
			focus: function () {
				element.focus();
			}
		};
	};
})(window);
