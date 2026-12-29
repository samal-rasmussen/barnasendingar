// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;

	/** @param {unknown} value @returns {value is Readable<unknown>} */
	function isSignal(value) {
		return !!value && typeof value === 'object' && 'subscribe' in value;
	}

	/** @param {Node} node @param {Binding<unknown>} binding @param {(value:unknown)=>void} apply */
	function bind(node, binding, apply) {
		var signal = typeof binding === 'function' ? BS.derive(binding) : binding;
		BS.dom.onRemove(node, signal.subscribe(apply));
	}

	/** @param {Node} parent @param {HtmlChild} child */
	function append(parent, child) {
		if (child == null) return;
		if (Array.isArray(child)) {
			for (var i = 0; i < child.length; i += 1) append(parent, child[i]);
		} else if (typeof child === 'function' || isSignal(child)) {
			var text = document.createTextNode('');
			bind(text, child, function (value) {
				text.data = value == null ? '' : String(value);
			});
			parent.appendChild(text);
		} else if (typeof child === 'object' && 'mount' in child) {
			child.mount(parent);
		} else {
			parent.appendChild(
				typeof child === 'object' ? child : document.createTextNode(String(child))
			);
		}
	}

	/** @param {HTMLElement} element @param {string} key @param {unknown} value */
	function property(element, key, value) {
		/** @param {unknown} next */
		function set(next) {
			if (key === 'role' || key.indexOf('aria-') === 0) {
				element.setAttribute(key, String(next));
			} else {
				// The tag's type limits the keys to its writable properties.
				/** @type {HTMLElement & Record<string, unknown>} */ (element)[key] = next;
			}
		}
		// An event handler runs on the event, never while rendering.
		if (typeof value === 'function' && key.indexOf('on') !== 0) {
			bind(element, /** @type {() => unknown} */ (value), set);
		} else if (isSignal(value)) {
			bind(element, value, set);
		} else {
			set(value);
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
			if (
				first &&
				typeof first === 'object' &&
				!Array.isArray(first) &&
				!('nodeType' in first) &&
				!('mount' in first) &&
				!isSignal(first)
			) {
				start = 1;
				/** @type {Object<string, unknown>} */
				var props = first;
				Object.keys(props).forEach(function (key) {
					property(element, key, props[key]);
				});
			}
			for (var i = start; i < arguments.length; i += 1) append(element, arguments[i]);
			return element;
		};
	}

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

	/** @type {Window['BS']['html']['iconButton']} */
	function iconButton(name, label, onclick) {
		var control = BS.html.button(
			{ className: 'button button-icon', title: label, 'aria-label': label },
			icon(name)
		);
		if (onclick) control.onclick = onclick;
		return control;
	}

	// The same names supply the mapped type in scripts/types/bs.ts.
	var html = /** @type {Window['BS']['html']} */ ({ icon: icon, iconButton: iconButton });
	BS.definitions.tags.forEach(function (name) {
		/** @type {Record<string,unknown>} */ (html)[name] = tag(name);
	});
	BS.html = html;
})(window, document);
