// @ts-check
/**
 * Shows and episodes share a header and a single arrow navigation area.
 * Remember the last card across a visit to the theme picker even if the
 * new grid will have a different number of columns.
 * @callback GridFactory
 * @param {{
 *   title:string,
 *   back?:HTMLButtonElement,
 *   action:HTMLButtonElement,
 *   message?: HTMLElement,
 *   onThemes:(index:number)=>void,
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
		var focused = 0;
		var themes = h.iconButton('palette', 'Vel snið', function () {
			options.onThemes(focused);
		});
		var items = options.items.map(function (item, index) {
			item.element.addEventListener('focus', function () {
				focused = index;
			});
			return item.element;
		});
		return h.div(
			{ className: 'grid', onkeydown: BS.input.navigateButtons },
			BS.components.header({
				title: options.title,
				home: !options.back,
				back: options.back,
				actions: [themes, options.action]
			}),
			options.message || null,
			h.div({ className: 'grid-items' }, items)
		);
	};
})(window);
