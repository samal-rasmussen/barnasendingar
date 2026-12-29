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
		var select = h.select({ className: 'select', id: options.id });

		select.onchange = function () {
			var level = parseInt(select.value, 10);
			if (!isNaN(level)) {
				options.onChange(level);
			}
		};

		var api = {
			element: h.div(
				{ className: 'quality-select' },
				h.label({ className: 'select-label', htmlFor: options.id }, 'Góðska'),
				select
			),

			/**
			 * Replaces the options with "Auto" plus one option per level, and
			 * selects "Auto". With no levels the select is disabled.
			 *
			 * @param {QualityLevel[]} levels
			 */
			setLevels: function (levels) {
				var i;

				BS.dom.clear(select);
				select.appendChild(h.option({ value: '-1' }, 'Auto'));
				for (i = 0; i < levels.length; i += 1) {
					select.appendChild(h.option({ value: String(i) }, levelLabel(levels[i], i)));
				}

				select.value = '-1';
				select.disabled = levels.length === 0;
			},

			destroy: function () {
				select.onchange = null;
			}
		};

		api.setLevels([]);
		return api;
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
