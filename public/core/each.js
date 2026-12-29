// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;

	/** @param {HTMLElement} row */
	function focusRow(row) {
		var control = row.querySelector('button:enabled, select:enabled');
		(control instanceof HTMLElement ? control : row).focus();
	}

	/**
	 * @template T
	 * @typedef {{element: HTMLElement, item: State<T>}} Row
	 */

	/**
	 * One DOM element and one live value per key. The end marker lets an
	 * empty list grow in the right place among other children.
	 * @template T
	 * @param {Readable<readonly T[]>} items
	 * @param {(item: T) => string | number} key
	 * @param {(item: Readable<T>) => HTMLElement | {element: HTMLElement, destroy?: () => void}} render
	 * @returns {HtmlList}
	 */
	BS.each = function (items, key, render) {
		/** @param {T} value @returns {Row<T>} */
		function create(value) {
			var item = BS.state(value);
			var result = render(item);
			if ('element' in result) {
				if (result.destroy) BS.dom.onRemove(result.element, result.destroy);
				return { element: result.element, item: item };
			}
			return { element: result, item: item };
		}

		return {
			mount: function (parent) {
				var end = parent.appendChild(document.createComment('each'));
				/** @type {Object<string, Row<T>>} */
				var rows = Object.create(null);
				/** @type {string[]} */
				var order = [];

				/** @param {readonly T[]} values */
				function reconcile(values) {
					/** @type {Object<string, Row<T>>} */
					var next = Object.create(null);
					// Check all keys before touching the existing rows.
					var keys = values.map(function (value) {
						var id = key(value);
						var name = typeof id + ':' + id;
						if (name in next) throw new Error('Duplicate list key: ' + id);
						next[name] = rows[name];
						return name;
					});
					// If a factory fails, release its new siblings and leave the
					// previous list mounted for the next update.
					try {
						keys.forEach(function (name, index) {
							if (!next[name]) next[name] = create(values[index]);
						});
					} catch (error) {
						keys.forEach(function (name) {
							if (!rows[name] && next[name]) BS.dom.dispose(next[name].element);
						});
						throw error;
					}

					var active = document.activeElement;
					var removedFocus = -1;
					order.forEach(function (name, index) {
						if (name in next) return;
						var element = rows[name].element;
						if (element.contains(active)) removedFocus = index;
						BS.dom.dispose(element);
						parent.removeChild(element);
					});

					// Moving a focused node with insertBefore can blur it.
					// Place its neighbours around it and leave that node attached.
					/** @type {Node} */
					var before = end;
					for (var i = keys.length - 1; i >= 0; i--) {
						var row = next[keys[i]].element;
						if (row.nextSibling !== before && !row.contains(active)) {
							parent.insertBefore(row, before);
						}
						before = row;
					}
					rows = next;
					order = keys;
					// Publish retained items together, after every factory succeeded.
					BS.batch(function () {
						keys.forEach(function (name, index) {
							next[name].item.val = values[index];
						});
					});
					if (removedFocus >= 0 && keys.length) {
						focusRow(rows[keys[Math.min(removedFocus, keys.length - 1)]].element);
					}
				}

				BS.dom.onRemove(end, items.subscribe(reconcile));
			}
		};
	};
})(window, document);
