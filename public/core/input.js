// @ts-check
/**
 * @typedef {'touch'|'mouse'|'keyboard'} InputMethod A remote can send keys or act as a mouse.
 */
(function (window, document) {
	'use strict';

	var BS = window.BS;
	var input = {};
	var touchAvailable = window.navigator.maxTouchPoints > 0;
	// An old TV can report a coarse pointer without having a touchscreen.
	/** @type {InputMethod} */
	var method =
		touchAvailable && window.matchMedia && window.matchMedia('(pointer: coarse)').matches
			? 'touch'
			: 'mouse';
	/** @type {Array<(method: InputMethod) => void>} */
	var listeners = [];

	input.hasTouch = function () {
		return touchAvailable;
	};

	input.current = function () {
		return method;
	};

	/** @type {Window['BS']['input']['onChange']} */
	input.onChange = function (listener) {
		listeners.push(listener);
		return function () {
			var index = listeners.indexOf(listener);
			if (index !== -1) listeners.splice(index, 1);
		};
	};

	/** @param {InputMethod} next */
	function use(next) {
		if (next === method) return;
		method = next;
		listeners.slice().forEach(function (listener) {
			listener(next);
		});
	}

	// Capture before a button handles the gesture, including the gesture
	// that opens another page. Nothing here cancels a native action.
	document.addEventListener(
		'keydown',
		function () {
			use('keyboard');
		},
		true
	);
	document.addEventListener(
		'touchstart',
		function () {
			touchAvailable = true;
			use('touch');
		},
		true
	);

	// Browsers can follow a tap with mousemove, mousedown and click. Older
	// ones don't identify those events, so match the recent tap by position.
	/** @type {{x:number, y:number, at:number}|undefined} */
	var tap;
	document.addEventListener(
		'touchend',
		function (event) {
			var point = event.changedTouches[0];
			if (point) tap = { x: point.clientX, y: point.clientY, at: Date.now() };
		},
		true
	);

	/** @type {number|undefined} */
	var mouseX;
	/** @type {number|undefined} */
	var mouseY;

	/** @param {MouseEvent & {sourceCapabilities?: {firesTouchEvents:boolean}|null}} event */
	function mouse(event) {
		// Enter/OK and programmatic activation can also dispatch a click.
		if (event.type === 'click' && !event.detail) return;
		if (event.sourceCapabilities) {
			if (event.sourceCapabilities.firesTouchEvents) return;
		} else if (
			tap &&
			Date.now() - tap.at < 800 &&
			Math.abs(event.clientX - tap.x) < 25 &&
			Math.abs(event.clientY - tap.y) < 25
		) {
			return;
		}
		// Layout changes under a stationary cursor can generate mousemove.
		if (event.type === 'mousemove' && mouseX === event.screenX && mouseY === event.screenY) return;
		mouseX = event.screenX;
		mouseY = event.screenY;
		tap = undefined;
		use('mouse');
	}

	document.addEventListener('mousemove', mouse, true);
	document.addEventListener('mousedown', mouse, true);
	document.addEventListener('click', mouse, true);

	// The number of buttons per row changes with the screen. Follow their
	// actual positions and leave OK to the native button for fullscreen.
	/** @param {KeyboardEvent} event */
	input.navigateButtons = function (event) {
		var key = event.keyCode;
		if (key < 37 || key > 40) return;
		var root = /** @type {HTMLElement} */ (event.currentTarget);
		var buttons = root.getElementsByTagName('button');
		var active = /** @type {HTMLElement} */ (event.target);
		var here = active.getBoundingClientRect();
		var best = Infinity;
		var target;
		for (var i = 0; i < buttons.length; i++) {
			if (!buttons[i].offsetWidth) continue;
			var rect = buttons[i].getBoundingClientRect();
			var dx = rect.left - here.left;
			var dy = rect.top - here.top;
			if (key === 37 || key === 39) {
				if (dy !== 0 || (key === 37 ? dx >= 0 : dx <= 0)) continue;
			} else if (key === 38 ? dy >= 0 : dy <= 0) continue;
			var distance = Math.abs(dy) * root.clientWidth + Math.abs(dx);
			if (distance < best) {
				best = distance;
				target = buttons[i];
			}
		}
		event.preventDefault();
		if (target) target.focus();
	};

	// In a toolbar, Left and Right follow the visible controls in Tab
	// order, including any open panels. Up and Down still change a native
	// select, and a timeline in seek mode has already handled its arrows.
	/** @param {KeyboardEvent} event */
	input.navigateToolbar = function (event) {
		if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
		if (event.keyCode !== 37 && event.keyCode !== 39) return;
		var root = /** @type {HTMLElement} */ (event.currentTarget);
		var controls = root.querySelectorAll('button:enabled, select:enabled');
		var step = event.keyCode === 37 ? -1 : 1;
		var i;
		for (i = 0; i < controls.length; i++) {
			if (controls[i] === event.target) break;
		}
		if (i === controls.length) return;
		event.preventDefault();
		for (i += step; i >= 0 && i < controls.length; i += step) {
			var next = /** @type {HTMLElement} */ (controls[i]);
			if (next.offsetWidth) {
				next.focus();
				return;
			}
		}
	};

	BS.input = input;
})(window, document);
