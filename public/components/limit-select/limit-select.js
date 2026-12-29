// @ts-check
/**
 * The page owns the selection. On the start screen focus previews a choice.
 * On the parents page the selection follows the saved settings.
 * @callback LimitSelectFactory
 * @param {{choices: LimitChoices, selected:Readable<LimitChoice>, onChange: (limit: LimitChoice) => void, onPreview?: (limit: LimitChoice) => void}} options
 * @returns {{element:HTMLElement,focus:()=>void}}
 */
(function (window) {
	'use strict';

	/** @type {ComponentBS} */
	var BS = window.BS;
	var h = BS.html;

	BS.components.limitSelect = function (options) {
		/** @type {Array<{lit:Readable<boolean>, button:HTMLButtonElement}>} */
		var choices = [];

		/** @param {LimitChoice} choice */
		function option(choice) {
			var lit = BS.derive(function () {
				var current = options.selected.val;
				return current.unit === choice.unit && current.amount === choice.amount;
			});
			var none = choice.unit === 'none';
			var button = h.button(
				{
					className: BS.dom.litClass(lit, none ? 'button' : 'button limit-select-option'),
					'aria-pressed': lit,
					onclick: function () {
						options.onChange(choice);
					}
				},
				none ? 'Einki mark' : choice.amount
			);
			if (options.onPreview) {
				button.onfocus = function () {
					if (options.onPreview) options.onPreview(choice);
				};
				button.onmousemove = function () {
					if (BS.input.current() === 'mouse') button.focus();
				};
			}
			choices.push({ lit: lit, button: button });
			return button;
		}

		/** @param {LimitChoice['unit']} unit @param {number[]} amounts @param {string} label */
		function row(unit, amounts, label) {
			return h.div(
				{ className: 'limit-select-row', role: 'group', 'aria-label': label },
				h.div({ className: 'limit-select-label', 'aria-hidden': true }, label),
				h.div(
					{ className: 'limit-select-options' },
					amounts.map(function (amount) {
						return option({ unit: unit, amount: amount });
					})
				)
			);
		}

		return {
			element: h.div(
				{ className: 'limit-select' },
				h.h2({ className: 'limit-select-question' }, 'Hvussu nógv í senn?'),
				row('episodes', options.choices.episodes, 'Partar'),
				options.choices.minutes.length ? row('minutes', options.choices.minutes, 'Minuttir') : null,
				option({ unit: 'none', amount: 0 })
			),
			focus: function () {
				for (var i = 0; i < choices.length; i++) {
					if (choices[i].lit.val) {
						choices[i].button.focus();
						return;
					}
				}
				choices[0].button.focus();
			}
		};
	};
})(window);
