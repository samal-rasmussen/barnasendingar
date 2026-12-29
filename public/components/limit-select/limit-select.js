// @ts-check

/**
 * Every choice of how much may play in one sitting, as buttons, with the
 * current one lit. A press only calls onChange: the page decides what it
 * does, and calls setValue if another button should be lit. With onPreview,
 * moving focus also lights the option and reports it without committing.
 *
 * @callback LimitSelectFactory
 * @param {{choices: LimitChoices, onChange: (limit: LimitChoice) => void, onPreview?: (limit: LimitChoice) => void}} options
 * @returns {{
 *   element: HTMLElement,
 *   setValue: (limit: LimitChoice) => void,
 *   focus: () => void
 * }} focus() focuses the lit button, or the first one if none is lit
 */
(function (window) {
	'use strict';

	/** @type {ComponentBS} */
	var BS = window.BS;
	var h = BS.html;

	BS.components.limitSelect = function (options) {
		/** @type {Array<{unit: LimitChoice['unit'], amount: number, element: HTMLButtonElement}>} */
		var choices = [];
		/** @type {?HTMLButtonElement} */
		var lit = null;

		/**
		 * @param {LimitChoice['unit']} unit
		 * @param {number} amount
		 * @param {HTMLButtonElement} element
		 */
		function addChoice(unit, amount, element) {
			if (options.onPreview) {
				element.onfocus = function () {
					var choice = { unit: unit, amount: amount };
					setValue(choice);
					if (options.onPreview) options.onPreview(choice);
				};
				element.onmousemove = function () {
					if (BS.input.current() === 'mouse') element.focus();
				};
			}
			element.onclick = function () {
				options.onChange({ unit: unit, amount: amount });
			};
			choices.push({ unit: unit, amount: amount, element: element });
		}

		/**
		 * @param {LimitChoice['unit']} unit
		 * @param {number[]} amounts
		 * @param {string} label
		 */
		function row(unit, amounts, label) {
			var buttons = amounts.map(function (amount) {
				var button = h.button({ className: 'button limit-select-option' }, amount);
				addChoice(unit, amount, button);
				return button;
			});
			return h.div(
				{ className: 'limit-select-row', role: 'group', 'aria-label': label },
				h.div({ className: 'limit-select-label', 'aria-hidden': true }, label),
				h.div({ className: 'limit-select-options' }, buttons)
			);
		}

		/**
		 * @param {LimitChoice} limit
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

		var none = h.button({ className: 'button' }, 'Einki mark');
		var element = h.div(
			{ className: 'limit-select' },
			h.h2({ className: 'limit-select-question' }, 'Hvussu nógv í senn?'),
			row('episodes', options.choices.episodes, 'Partar'),
			options.choices.minutes.length ? row('minutes', options.choices.minutes, 'Minuttir') : null,
			none
		);
		addChoice('none', 0, none);
		setValue(options.choices.initial);

		return {
			element: element,
			setValue: setValue,
			focus: function () {
				(lit || choices[0].element).focus();
			}
		};
	};
})(window);
