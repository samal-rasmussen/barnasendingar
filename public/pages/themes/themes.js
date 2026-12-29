// @ts-check
(function (window) {
	'use strict';
	var BS = window.BS;
	var h = BS.html;
	var labels = { hagi: 'Í haganum', natt: 'Stjørnunátt', sol: 'Sólskin' };
	/** @type {(()=>void)|null} */
	var opener = null;

	BS.pages.themes = {
		open: function () {
			var current = BS.router.current();
			opener = current && current.back;
			BS.router.go('themes');
		},
		render: function (root) {
			var returnTo = opener;
			opener = null;
			function leave() {
				if (returnTo) returnTo();
				else BS.router.back('home');
			}
			var title = 'Vel snið';
			BS.dom.setTitle(title);
			var failure = h.p({ role: 'alert', hidden: true }, 'Tað bar ikki til at goyma.');
			var buttons = BS.definitions.themes.map(function (id) {
				function selected() {
					return BS.theme.current.val === id;
				}
				return h.button(
					{
						className: 'themes-card themes-' + id,
						'aria-pressed': selected,
						onclick: function () {
							if (BS.theme.choose(id)) leave();
							else failure.hidden = false;
						}
					},
					h.span(
						{ className: 'themes-picture' },
						id === 'hagi' ? null : h.img({ alt: '', src: '/assets/themes/' + id + '.svg' })
					),
					h.span(
						{ className: 'themes-name' },
						labels[id],
						h.span(
							{
								'aria-hidden': true,
								hidden: function () {
									return !selected();
								}
							},
							'✓'
						)
					)
				);
			});
			var page = h.div(
				{
					className: 'themes',
					onkeydown: function (event) {
						if (event.keyCode === 27) {
							event.preventDefault();
							leave();
						} else BS.input.navigateButtons(event);
					}
				},
				BS.components.header({ title: title, back: h.iconButton('back', 'Aftur', leave) }),
				h.div({ className: 'themes-options' }, buttons),
				failure
			);
			root.appendChild(page);
			buttons[BS.definitions.themes.indexOf(BS.theme.current.val)].focus();
		}
	};
})(window);
