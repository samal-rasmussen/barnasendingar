// @ts-check

/**
 * A labelled select for picking a video quality level. It starts out
 * disabled with only "Auto" until setLevels gets some levels.
 *
 * @callback QualitySelectFactory
 * @param {{id: string, onChange: (level: number) => void}} options
 *   onChange gets the chosen level index, or -1 for automatic.
 * @returns {{element: HTMLElement, setLevels: (levels: QualityLevel[]) => void, destroy: () => void}}
 */
(function (window) {
	'use strict';

	/** @type {ComponentBS} */
	var BS = window.BS;
	var h = BS.html;

	BS.components.qualitySelect = function (options) {
		// The player identifies a level by its index, even when two labels match.
		/** @type {State<Array<{index: number, label: string}>>} */
		var available = BS.state([]);
		var select = h.select(
			{
				className: 'select',
				id: options.id,
				disabled: function () {
					return !available.val.length;
				}
			},
			h.option({ value: '-1' }, 'Auto'),
			BS.each(
				available,
				function (level) {
					return level.index;
				},
				function (level) {
					return h.option({ value: String(level.val.index) }, function () {
						return level.val.label;
					});
				}
			)
		);

		select.onchange = function () {
			var level = parseInt(select.value, 10);
			if (!isNaN(level)) {
				options.onChange(level);
			}
		};

		return {
			element: h.div(
				{ className: 'quality-select' },
				h.label({ className: 'select-label', htmlFor: options.id }, 'Góðska'),
				select
			),

			setLevels: function (levels) {
				available.val = levels.map(function (level, index) {
					return { index: index, label: levelLabel(level, index) };
				});
				select.value = '-1';
			},

			destroy: function () {
				select.onchange = null;
				BS.dom.dispose(select);
			}
		};
	};

	/**
	 * @param {QualityLevel} level
	 * @param {number} index
	 * @returns {string}
	 */
	function levelLabel(level, index) {
		if (level.height) {
			return level.height + 'p';
		}
		if (level.bitrate) {
			return Math.round(level.bitrate / 1000) + ' kbps';
		}
		return 'Góðska ' + (index + 1);
	}
})(window);
