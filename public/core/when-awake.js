// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;

	// The sleep page and fullscreen bedtime follow the same expiry timer
	// as the parents page. Wait for a visible tab before navigating.
	BS.whenAwake = function (callback) {
		var scope = BS.createScope();
		function check() {
			if (!document.hidden && BS.limit.view.val.phase !== 'asleep') callback();
		}
		scope.cleanup(BS.limit.watchClock());
		scope.cleanup(BS.limit.view.subscribe(check));
		scope.listen(document, 'visibilitychange', check);
		return scope.destroy;
	};
})(window, document);
