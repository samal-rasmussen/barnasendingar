// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('limit-select.html');

	/**
	 * @typedef {{unit: 'episodes'|'minutes'|'none', amount: number}} Limit
	 *   The amount is 0 when the unit is 'none'.
	 */

	var episodeAmounts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
	var minuteAmounts = [15, 30, 45, 60, 90, 120, 150];

	/**
	 * Every choice of how much may play in one sitting, as buttons, with the
	 * current one lit. A press only calls onChange: the page decides what it
	 * does, and calls setValue if another button should be lit.
	 *
	 * @param {{
	 *   unit: Limit['unit'],
	 *   amount: number,
	 *   onChange: (limit: Limit) => void
	 * }} options
	 * @returns {{
	 *   element: HTMLElement,
	 *   setValue: (limit: Limit) => void,
	 *   focus: () => void
	 * }} focus() focuses the lit button, or the first one if none is lit
	 */
	BS.components.limitSelect = function (options) {
		var view = BS.templates.clone('limit-select');
		/** @type {Array<{unit: Limit['unit'], amount: number, element: HTMLButtonElement}>} */
		var choices = [];
		/** @type {?HTMLButtonElement} */
		var lit = null;

		/**
		 * @param {Limit['unit']} unit
		 * @param {number} amount
		 * @param {HTMLButtonElement} element
		 */
		function addChoice(unit, amount, element) {
			element.onclick = function () {
				options.onChange({ unit: unit, amount: amount });
			};
			choices.push({ unit: unit, amount: amount, element: element });
		}

		/**
		 * @param {Limit['unit']} unit
		 * @param {number[]} amounts
		 * @param {HTMLElement} row
		 */
		function addRow(unit, amounts, row) {
			amounts.forEach(function (amount) {
				var button = BS.templates.clone('limit-select-option').element;
				button.textContent = String(amount);
				addChoice(unit, amount, button);
				row.appendChild(button);
			});
		}

		/**
		 * @param {Limit} limit
		 */
		function setValue(limit) {
			lit = null;
			choices.forEach(function (choice) {
				var isLit =
					choice.unit === limit.unit && (limit.unit === 'none' || choice.amount === limit.amount);
				BS.dom.setLit(choice.element, isLit);
				if (isLit) {
					lit = choice.element;
				}
			});
		}

		addRow('episodes', episodeAmounts, view.refs.episodes);
		addRow('minutes', minuteAmounts, view.refs.minutes);
		addChoice('none', 0, view.refs.none);
		setValue({ unit: options.unit, amount: options.amount });

		return {
			element: view.element,
			setValue: setValue,
			focus: function () {
				(lit || choices[0].element).focus();
			}
		};
	};
})(window);
