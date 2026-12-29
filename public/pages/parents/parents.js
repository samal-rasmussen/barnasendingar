// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;

	var digitPositions = [0, 1, 2, 3];
	var maxWrongTries = 3;
	var saveError = 'Tað bar ikki til at goyma.';
	var digitWords = [
		'null',
		'eitt',
		'tvey',
		'trý',
		'fýra',
		'fimm',
		'seks',
		'sjey',
		'átta',
		'níggju'
	];

	/**
	 * The parents' settings for the time limit, behind a lock that is asked
	 * for on every visit. It is never replaced by the sleep page.
	 */
	var page = {};
	BS.pages.parents = page;

	// How long the lock takes no digits after three wrong tries.
	page.waitMs = 30 * 1000;

	// Where the back button leads. Null when the page was opened by its address.
	/** @type {?(() => void)} */
	var opener = null;

	// Kept while the page is closed, so leaving and coming back gives no new
	// tries. The end of the wait is on the clock of performance.now(), which
	// nobody can set.
	var wrongTries = 0;
	var waitEnd = 0;

	/**
	 * Goes to this page from the current one, which the back button then
	 * returns to.
	 */
	page.open = function () {
		var current = BS.router.current();
		// An address that matches no route has no name to go back to.
		opener = current && current.back;
		BS.router.go('parents');
	};

	/**
	 * @param {HTMLElement} root
	 */
	page.render = function (root) {
		var back = h.iconButton('back', 'Aftur');
		var step = h.div({ className: 'parents-panel panel' });
		/** @param {HTMLElement} element @param {() => void} onBack */
		function showStep(element, onBack) {
			BS.dom.clear(step);
			step.appendChild(element);
			back.onclick = onBack;
		}

		function leave() {
			if (opener) {
				opener();
			} else {
				BS.router.back('home');
			}
		}

		function showLock() {
			var hasCode = BS.limit.hasCode();
			// Without a code, the digits that are spelled out.
			var spelledOut = '';
			var digits = createDigits(function (code) {
				if (hasCode ? BS.limit.checkCode(code) : code === spelledOut) {
					wrongTries = 0;
					if (hasCode) {
						showSettings();
					} else {
						showChooseCode();
					}
					return;
				}
				wrongTries += 1;
				ask('Skeivt tal');
				if (wrongTries >= maxWrongTries) {
					wrongTries = 0;
					waitEnd = window.performance.now() + page.waitMs;
					wait();
				}
			});

			/**
			 * @param {string=} message
			 */
			function ask(message) {
				if (hasCode) {
					digits.ask('Loynital', message);
					return;
				}
				spelledOut = randomDigits();
				digits.ask(
					'Trýst á: ' +
						spelledOut
							.split('')
							.map(function (digit) {
								return digitWords[Number(digit)];
							})
							.join(', '),
					message
				);
			}

			/**
			 * Counts down to the end of the wait, if there is one, and then asks
			 * again.
			 */
			function wait() {
				var leftMs = waitEnd - window.performance.now();
				if (leftMs > 0) {
					digits.seconds.val = Math.ceil(leftMs / 1000);
					schedule(Math.min(leftMs, 1000));
				} else if (digits.seconds.val) {
					digits.seconds.val = 0;
					ask();
				}
			}

			var schedule = BS.dom.scope(digits.element).timer(wait);
			showStep(digits.element, leave);
			ask();
			wait();
		}

		/**
		 * Asks for a new code twice. The back button skips it.
		 */
		function showChooseCode() {
			/** @type {?string} */
			var first = null;
			var digits = createDigits(function (code) {
				if (first === null) {
					first = code;
					digits.ask('Skriva tað einaferð afturat');
				} else if (code !== first) {
					first = null;
					digits.ask('Vel loynital', 'Skeivt tal');
				} else if (BS.limit.setCode(code)) {
					showSettings();
				} else {
					first = null;
					digits.ask('Vel loynital', saveError);
				}
			});
			showStep(digits.element, showSettings);
			digits.ask('Vel loynital');
		}

		function showSettings() {
			var view = BS.limit.view;
			var failure = h.p({ className: 'parents-message', role: 'alert', hidden: true }, saveError);
			/** @param {LimitSettings} next */
			function save(next) {
				failure.hidden = BS.limit.setSettings(next);
			}
			var settings = BS.derive(function () {
				return view.val.settings;
			});
			var asking = BS.derive(function () {
				return settings.val.askAtStart;
			});
			var limitSelect = BS.components.limitSelect({
				choices: BS.limit.choices(settings.val),
				selected: settings,
				onChange: function (choice) {
					save({
						unit: choice.unit,
						amount: choice.amount,
						askAtStart: asking.val
					});
				}
			});
			var ask = h.button(
				{
					className: BS.dom.litClass(asking),
					'aria-pressed': asking,
					onclick: function () {
						save({
							unit: settings.val.unit,
							amount: settings.val.amount,
							askAtStart: !asking.val
						});
					}
				},
				'Spyr hvørja ferð'
			);
			var chooseCode = h.button({ className: 'button', onclick: showChooseCode }, 'Vel loynital');

			// Expiry or a change in another tab can hide the focused action.
			/** @param {string} label @param {()=>boolean} hidden @param {()=>boolean} change */
			function action(label, hidden, change) {
				var button = h.button(
					{
						className: 'button',
						onclick: function () {
							failure.hidden = change();
						}
					},
					label
				);
				BS.dom.onRemove(
					button,
					BS.derive(hidden).subscribe(function (hide) {
						if (hide && document.activeElement === button) limitSelect.focus();
						button.hidden = hide;
					})
				);
				return button;
			}
			var reset = action(
				'Byrja av nýggjum',
				function () {
					return view.val.phase === 'off' || view.val.phase === 'ready';
				},
				BS.limit.reset
			);
			var oneMore = action(
				'Ein partur afturat',
				function () {
					return view.val.phase !== 'asleep';
				},
				BS.limit.oneMore
			);
			var sleep = action(
				'Lat sova nú',
				function () {
					return view.val.phase !== 'watching' || settings.val.unit === 'none';
				},
				BS.limit.sleep
			);
			BS.dom.onRemove(limitSelect.element, BS.limit.watchClock());
			showStep(
				h.div(
					limitSelect.element,
					h.div({ className: 'parents-row' }, ask, chooseCode),
					h.div({ className: 'parents-row' }, reset, oneMore, sleep),
					failure
				),
				leave
			);
			limitSelect.focus();
		}

		BS.dom.setTitle('Foreldur');
		root.appendChild(
			h.div(
				{ className: 'parents', onkeydown: BS.input.navigateButtons },
				BS.components.header({ title: 'Foreldur', back: back }),
				step
			)
		);
		showLock();
	};

	/**
	 * @returns {string} four digits
	 */
	function randomDigits() {
		var digits = '';
		while (digits.length < digitPositions.length) {
			digits += Math.floor(Math.random() * 10);
		}
		return digits;
	}

	/**
	 * Asks for four digits, with buttons and number keys, and shows them as
	 * dots.
	 *
	 * @param {(code: string) => void} onCode called with every four digits
	 */
	function createDigits(onCode) {
		var question = BS.state('');
		var message = BS.state('');
		var entered = BS.state('');
		var seconds = BS.state(0);
		var waiting = BS.derive(function () {
			return seconds.val > 0;
		});
		var dots = digitPositions.map(function (index) {
			return h.span({
				className: function () {
					return 'parents-dot' + (index < entered.val.length ? ' parents-dot-filled' : '');
				}
			});
		});
		var buttons = '1234567890'.split('').map(function (digit) {
			return h.button(
				{
					className: 'button',
					// Native disabled would discard remote focus during the wait.
					'aria-disabled': waiting,
					onclick: function () {
						enter(digit);
					}
				},
				digit
			);
		});
		var digits = h.div(
			{
				className: function () {
					return 'parents-digits' + (waiting.val ? ' parents-digits-waiting' : '');
				}
			},
			buttons
		);

		/**
		 * @param {string} digit
		 */
		function enter(digit) {
			if (waiting.val) return;
			entered.val += digit;
			message.val = '';
			if (entered.val.length === digitPositions.length) onCode(entered.val);
		}

		/**
		 * Number keys, in the row and on the number pad. Chrome 38 has no
		 * event.key.
		 *
		 * @param {KeyboardEvent} event
		 */
		function onKeyDown(event) {
			var code = event.keyCode;
			if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) {
				return;
			}
			if (code >= 48 && code <= 57) {
				enter(String(code - 48));
			} else if (code >= 96 && code <= 105) {
				enter(String(code - 96));
			}
		}

		var element = h.div(
			h.h2({ className: 'parents-question' }, question),
			h.div(
				{
					className: 'parents-dots',
					role: 'status',
					'aria-label': function () {
						return entered.val.length + ' av 4';
					}
				},
				dots
			),
			digits,
			h.p(
				{ className: 'parents-message' },
				h.span({ role: 'alert' }, message),
				h.span({ className: 'parents-wait' }, function () {
					return waiting.val ? '0:' + (seconds.val < 10 ? '0' : '') + seconds.val : '';
				})
			)
		);
		BS.dom.scope(element).listen(document, 'keydown', onKeyDown);
		return {
			element: element,
			seconds: seconds,
			/** @param {string} prompt @param {string=} error */
			ask: function (prompt, error) {
				BS.batch(function () {
					entered.val = '';
					question.val = prompt;
					message.val = error || '';
				});
				buttons[0].focus();
			}
		};
	}
})(window, document);
