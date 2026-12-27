// @ts-check
(function (window) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('demo.html');

	BS.pages.demo = {
		/** @param {HTMLElement} root */
		render: function (root) {
			var view = BS.templates.clone('demo-page');
			var refs = view.refs;
			var selected = 'puffin';
			/** @type {(() => void) | undefined} */
			var destroy;

			function play() {
				if (destroy) {
					destroy();
					BS.dom.clear(refs.stage);
				}
				var total = Number(refs.total.value);
				var start = refs.start.value;
				var done = 0;
				if (start === 'middle') {
					done = Math.floor(total / 2);
				} else if (start === 'last') {
					done = total - 1;
				} else if (start === 'sleep') {
					done = total;
				}
				var scene = BS.components.scene({ scene: selected, total: total, done: done });
				destroy = scene.destroy;
				refs.stage.appendChild(scene.element);

				function advance() {
					if (done === total) {
						scene.fallAsleep();
					} else {
						done += 1;
						scene.step(advance);
					}
				}

				if (start === 'all') {
					scene.arrive(advance);
				} else if (start !== 'sleep') {
					advance();
				}
			}

			BS.dom.setTitle('Á ferð');
			var names = ['puffin', 'lamb', 'fish'];
			names.forEach(function (name) {
				refs[name].onclick = function () {
					BS.dom.setLit(refs[selected], false);
					selected = name;
					BS.dom.setLit(refs[selected], true);
					play();
				};
				BS.dom.setLit(refs[name], selected === name);
			});
			refs.home.onclick = function () {
				BS.router.go('home');
			};
			refs.total.onchange = play;
			refs.start.onchange = play;
			refs.replay.onclick = play;
			root.appendChild(view.fragment);
			refs[selected].focus();
			play();
			return function () {
				if (destroy) {
					destroy();
				}
			};
		}
	};
})(window);
