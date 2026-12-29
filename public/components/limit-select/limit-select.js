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

	BS.load('limit-select.html');

	BS.components.limitSelect = function (options) {
		var view = BS.templates.clone('limit-select');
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

		addRow('episodes', options.choices.episodes, view.refs.episodes);
		if (options.choices.minutes.length) {
			addRow('minutes', options.choices.minutes, view.refs.minutes);
		} else {
			view.element.removeChild(view.refs.minuteGroup);
		}
		addChoice('none', 0, view.refs.none);
		setValue(options.choices.initial);

		return {
			element: view.element,
			setValue: setValue,
			focus: function () {
				(lit || choices[0].element).focus();
			}
		};
	};
})(window);
