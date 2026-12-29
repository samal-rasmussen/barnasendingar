// @ts-check
/**
 * @callback HeaderFactory
 * @param {{title:string,home?:boolean,back?:HTMLButtonElement,actions?:HTMLButtonElement[]}} options
 * @returns {HTMLDivElement}
 */
(function (window) {
	'use strict';
	/** @type {ComponentBS} */
	var BS = window.BS;
	var h = BS.html;
	BS.components.header = function (options) {
		return h.div(
			{ className: options.home ? 'header header-home' : 'header' },
			h.div(
				{ className: 'header-bar' },
				options.back || null,
				h.h1(h.span(options.title)),
				options.actions ? h.div({ className: 'header-tools' }, options.actions) : null
			)
		);
	};
})(window);
