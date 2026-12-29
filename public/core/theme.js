// @ts-check
(function (window, document) {
	'use strict';
	var BS = window.BS;
	var key = /** @type {const} */ ('display:theme');
	var current = BS.state(BS.storage.read(key).id);
	current.subscribe(function (id) {
		document.body.setAttribute('data-theme', id);
	});
	BS.storage.onChange(key, function () {
		current.val = BS.storage.read(key).id;
	});
	function input() {
		document.documentElement.setAttribute('data-input', BS.input.current());
	}
	input();
	BS.input.onChange(input);
	BS.theme = {
		current: current,
		choose: function (id) {
			if (id === current.val) return true;
			if (!BS.storage.write(key, { id: id })) return false;
			current.val = id;
			return true;
		}
	};
})(window, document);
