// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;

	BS.pages.notFound = {
		render: function (root) {
			var home = h.button(
				{
					className: 'button button-primary',
					onclick: function () {
						BS.router.go('home');
					}
				},
				'Aftur til forsíðuna'
			);
			BS.dom.setTitle('Ikki funnið');
			root.appendChild(
				h.div(
					{ className: 'not-found panel' },
					h.h1('Ikki funnið'),
					h.p({ className: 'not-found-text' }, 'Sendingin ella parturin finst ikki.'),
					home
				)
			);
			home.focus();
		}
	};
})(window);
