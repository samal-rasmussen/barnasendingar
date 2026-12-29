// @ts-check

/**
 * Lays out items (such as tiles) in centred, left-aligned columns, with an
 * optional toolbar in a row above them that lines up with the first column.
 *
 * @callback GridFactory
 * @param {{
 *   toolbar: HTMLElement[],
 *   items: Array<{element: HTMLElement}>
 * }} options
 * @returns {HTMLDivElement}
 */
(function (window) {
	'use strict';

	/** @type {ComponentBS} */
	var BS = window.BS;
	var h = BS.html;

	BS.components.grid = function (options) {
		var items = options.items.map(function (item) {
			return h.div({ className: 'grid-item' }, item.element);
		});
		return h.div(
			{ className: 'grid' },
			h.div(
				{ className: 'grid-inner' },
				options.toolbar.length ? h.div({ className: 'grid-toolbar' }, options.toolbar) : null,
				h.div({ className: 'grid-items' }, items)
			)
		);
	};
})(window);
