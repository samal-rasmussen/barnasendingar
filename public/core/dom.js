// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;

	var dom = {};
	/** @param {number} count */
	dom.parts = function (count) {
		return count + (count % 10 === 1 && count % 100 !== 11 ? ' partur' : ' partar');
	};

	// Keep a subscription with the node it updates. Moving a node keeps its
	// bindings. Discarding a row or leaving the page releases the whole tree.
	/** @typedef {Node & {bsScope?: ReturnType<Window['BS']['createScope']>}} BoundNode */
	/** @param {BoundNode} node @param {() => void} release */
	dom.onRemove = function (node, release) {
		dom.scope(node).cleanup(release);
	};

	/** @param {BoundNode} node */
	dom.scope = function (node) {
		if (!node.bsScope) node.bsScope = BS.createScope();
		return node.bsScope;
	};

	/** @param {BoundNode} node */
	dom.dispose = function dispose(node) {
		if (node.bsScope) node.bsScope.destroy();
		for (var child = node.lastChild; child; child = child.previousSibling) dispose(child);
	};

	/**
	 * Removes every child of element.
	 *
	 * @param {Element} element
	 */
	dom.clear = function (element) {
		// Release a list's end marker before any of its row cleanups run.
		while (element.lastChild) {
			dom.dispose(element.lastChild);
			element.removeChild(element.lastChild);
		}
	};

	/** @param {Readable<boolean>} lit @param {string=} classes */
	dom.litClass = function (lit, classes) {
		return function () {
			return (classes || 'button') + (lit.val ? ' button-lit' : '');
		};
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
		// A film often has the same title as its show.
		if (all.length === 2 && all[0] === all[1]) all.pop();
		all.push('Barnasendingar');
		document.title = all.join(' - ');
	};

	BS.dom = dom;
})(window, document);
