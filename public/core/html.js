// @ts-check
(function (window, document) {
	'use strict';

	/** @param {Node} parent @param {HtmlChild} child */
	function append(parent, child) {
		if (child == null) return;
		if (Array.isArray(child)) {
			for (var i = 0; i < child.length; i += 1) append(parent, child[i]);
		} else {
			parent.appendChild(
				typeof child === 'object' ? child : document.createTextNode(String(child))
			);
		}
	}

	/**
	 * The optional first argument holds DOM properties. ARIA and role
	 * must use attributes on the TV. All other arguments are children.
	 * @template {keyof HTMLElementTagNameMap} K
	 * @param {K} name
	 * @returns {HtmlTag<K>}
	 */
	function tag(name) {
		return function (first) {
			var element = document.createElement(name);
			var start = 0;
			if (name === 'button') element.setAttribute('type', 'button');
			if (first && typeof first === 'object' && !Array.isArray(first) && !('nodeType' in first)) {
				start = 1;
				/** @type {Object<string, unknown>} */
				var props = first;
				Object.keys(props).forEach(function (key) {
					var value = props[key];
					if (key === 'role' || key.indexOf('aria-') === 0) {
						element.setAttribute(key, String(value));
					} else {
						// The tag's type limits the keys to its writable properties.
						/** @type {Object<string, unknown>} */ (element)[key] = value;
					}
				});
			}
			for (var i = start; i < arguments.length; i += 1) append(element, arguments[i]);
			return element;
		};
	}

	var button = tag('button');

	/** @param {IconName} name @param {string=} extraClass */
	function icon(name, extraClass) {
		/** @type {'http://www.w3.org/2000/svg'} */
		var ns = 'http://www.w3.org/2000/svg';
		var svg = document.createElementNS(ns, 'svg');
		var use = document.createElementNS(ns, 'use');
		svg.setAttribute('class', extraClass ? 'icon ' + extraClass : 'icon');
		svg.setAttribute('aria-hidden', 'true');
		svg.setAttribute('focusable', 'false');
		use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#icon-' + name);
		svg.appendChild(use);
		return svg;
	}

	window.BS.html = {
		div: tag('div'),
		span: tag('span'),
		p: tag('p'),
		h1: tag('h1'),
		h2: tag('h2'),
		section: tag('section'),
		ol: tag('ol'),
		li: tag('li'),
		img: tag('img'),
		button: button,
		label: tag('label'),
		select: tag('select'),
		option: tag('option'),
		video: tag('video'),
		canvas: tag('canvas'),
		icon: icon,
		iconButton: function (name, label, onclick) {
			var control = button(
				{ className: 'button button-icon', title: label, 'aria-label': label },
				icon(name)
			);
			if (onclick) control.onclick = onclick;
			return control;
		}
	};
})(window, document);
