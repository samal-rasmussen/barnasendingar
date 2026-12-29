// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;

	var dom = {};

	/**
	 * Puts element where placeholder is, and removes placeholder. Pages use it
	 * to put a component in place of a placeholder in their template.
	 *
	 * @param {Element} placeholder
	 * @param {Element} element
	 */
	dom.replace = function (placeholder, element) {
		var parent = placeholder.parentNode;
		if (!parent) {
			throw new Error('BS.dom.replace: the placeholder has no parent.');
		}
		parent.replaceChild(element, placeholder);
	};

	/**
	 * Removes every child of element.
	 *
	 * @param {Element} element
	 */
	dom.clear = function (element) {
		while (element.firstChild) {
			element.removeChild(element.firstChild);
		}
	};

	/**
	 * Lights a button up as the chosen one of several, or as a setting that
	 * is on (see .button-lit in components/button/).
	 *
	 * @param {Element} button
	 * @param {boolean} lit
	 */
	dom.setLit = function (button, lit) {
		button.classList.toggle('button-lit', lit);
		button.setAttribute('aria-pressed', String(lit));
	};

	/**
	 * The same running time on a tile and in the list before playback.
	 * Give the numbers units for screen readers so 7:01 isn't a time of day.
	 * @param {HTMLElement} element
	 * @param {number} seconds
	 */
	dom.setDuration = function (element, seconds) {
		var hours = Math.floor(seconds / 3600);
		var minutes = Math.floor(seconds / 60) % 60;
		var rest = seconds % 60;
		var label = [];
		if (hours) label.push(hours + (hours === 1 ? ' tími' : ' tímar'));
		if (minutes)
			label.push(minutes + (minutes % 10 === 1 && minutes !== 11 ? ' minuttur' : ' minuttir'));
		if (rest || !label.length) label.push(rest + ' sekund');
		element.setAttribute('aria-label', label.join(' '));
		element.textContent =
			(hours ? hours + ':' + ('0' + minutes).slice(-2) : minutes) + ':' + ('0' + rest).slice(-2);
	};

	/**
	 * Sets the page title to the given parts, most specific first, followed
	 * by the site name: setTitle('Partur 2', 'Alfa og Beta') gives
	 * 'Partur 2 - Alfa og Beta - Barnasendingar'. ES5 has no rest
	 * parameters, so it reads the parts from `arguments`.
	 *
	 * @type {(...parts: string[]) => void}
	 */
	dom.setTitle = function () {
		var all = Array.prototype.slice.call(arguments);
		all.push('Barnasendingar');
		document.title = all.join(' - ');
	};

	BS.dom = dom;
})(window, document);
