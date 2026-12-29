// @ts-check

/**
 * A button with a title and an image, opened with Enter/OK or a click.
 * A check mark shows when it is watched, and its running time when known.
 *
 * @callback TileFactory
 * @param {{
 *   title: string,
 *   image: string,
 *   durationSec?: number,
 *   count?: number,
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
	var nextCountId = 0;

	BS.components.tile = function (options) {
		var watchedMarker = h.span({
			className: 'tile-watched',
			role: 'img',
			'aria-label': 'Sæð',
			hidden: function () {
				return !options.watched || !options.watched.val;
			}
		});
		var length = h.span({ className: 'tile-length', role: 'img', hidden: !options.durationSec });
		if (options.durationSec) BS.dom.setDuration(length, options.durationSec);
		var image = h.img({ className: 'tile-image', alt: '' });
		image.onerror = function () {
			image.hidden = true;
		};
		image.src = options.image;
		var count = options.count;
		var detail = count
			? h.span(
					{
						className: 'tile-count',
						id: 'tile-count-' + nextCountId++,
						role: 'img',
						'aria-label': BS.dom.parts(count)
					},
					h.icon('episodes'),
					count
				)
			: null;
		var element = h.button(
			{ className: 'tile', onclick: options.onActivate },
			h.span(
				{ className: 'tile-body' },
				h.span(
					{ className: 'tile-caption' },
					h.span({ className: 'tile-title' }, options.title),
					detail,
					length
				),
				h.span({ className: 'tile-picture' }, image, watchedMarker)
			)
		);
		// The programme name stays stable across layouts that hide the count.
		if (detail) {
			element.setAttribute('aria-label', options.title);
			element.setAttribute('aria-describedby', detail.id);
		}

		return {
			element: element,
			focus: function () {
				element.focus();
			}
		};
	};
})(window);
