// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;

	var codeLength = 4;
	var maxWrongTries = 3;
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
	/** @type {?{name: string, params: Object<string, string>}} */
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
		opener = current && current.name ? { name: current.name, params: current.params } : null;
		BS.router.go('parents');
	};

	/**
	 * @param {HTMLElement} root
	 * @returns {() => void} cleanup, called when leaving the page
	 */
	page.render = function (root) {
		var back = h.iconButton('back', 'Aftur');
		var step = h.div();
		/** @type {?(() => void)} */
		var stopStep = null;

		/**
		 * Replaces what shows below the header.
		 *
		 * @param {HTMLElement} element
		 * @param {() => void} onBack
		 * @param {(() => void)=} stop called when the step is replaced or the
		 *   page is left
		 */
		function showStep(element, onBack, stop) {
			if (stopStep) {
				stopStep();
			}
			stopStep = stop || null;
			BS.dom.clear(step);
			step.appendChild(element);
			back.onclick = onBack;
		}

		function leave() {
			if (opener) {
				BS.router.back(opener.name, opener.params);
			} else {
				BS.router.back('home');
			}
		}

		function showLock() {
			var hasCode = BS.limit.hasCode();
			// Without a code, the digits that are spelled out.
			var spelledOut = '';
			/** @type {number|undefined} */
			var timer;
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
					digits.setWait(Math.ceil(leftMs / 1000));
					timer = window.setTimeout(wait, Math.min(leftMs, 1000));
				} else if (timer !== undefined) {
					timer = undefined;
					digits.setWait(0);
					ask();
				}
			}

			showStep(digits.element, leave, function () {
				window.clearTimeout(timer);
				digits.destroy();
			});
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
				} else {
					BS.limit.setCode(code);
					showSettings();
				}
			});
			showStep(digits.element, showSettings, digits.destroy);
			digits.ask('Vel loynital');
		}

		function showSettings() {
			var ask = h.button({ className: 'button' }, 'Spyr hvørja ferð');
			var chooseCode = h.button({ className: 'button', onclick: showChooseCode }, 'Vel loynital');
			var reset = h.button({ className: 'button' }, 'Byrja av nýggjum');
			var oneMore = h.button({ className: 'button' }, 'Ein partur afturat');
			var sleep = h.button({ className: 'button' }, 'Lat sova nú');
			var settings = BS.limit.getSettings();
			var limitSelect = BS.components.limitSelect({
				choices: BS.limit.choices(settings),
				onChange: function (limit) {
					BS.limit.setSettings({
						unit: limit.unit,
						amount: limit.amount,
						askAtStart: settings.askAtStart
					});
					update();
				}
			});

			/**
			 * Shows what is stored now, which stays as it was when a change
			 * couldn't be saved.
			 */
			function update() {
				var asleep = BS.limit.status() === 'asleep';
				var hasTrip = BS.limit.hasTrip();
				settings = BS.limit.getSettings();
				limitSelect.setValue(settings);
				BS.dom.setLit(ask, settings.askAtStart);
				reset.hidden = !hasTrip;
				oneMore.hidden = !asleep;
				// Without a limit there is nothing to put to sleep: BS.limit.sleep()
				// does nothing then.
				sleep.hidden = !hasTrip || asleep || settings.unit === 'none';
			}

			/**
			 * Makes a button change the trip. The button may be gone after that,
			 * so focus moves to the lit one.
			 *
			 * @param {HTMLButtonElement} button
			 * @param {() => void} change
			 */
			function onTripButton(button, change) {
				button.onclick = function () {
					change();
					update();
					limitSelect.focus();
				};
			}

			ask.onclick = function () {
				BS.limit.setSettings({
					unit: settings.unit,
					amount: settings.amount,
					askAtStart: !settings.askAtStart
				});
				update();
			};
			onTripButton(reset, BS.limit.reset);
			onTripButton(oneMore, BS.limit.oneMore);
			onTripButton(sleep, BS.limit.sleep);

			update();
			showStep(
				h.div(
					limitSelect.element,
					h.div({ className: 'parents-row' }, ask, chooseCode),
					h.div({ className: 'parents-row' }, reset, oneMore, sleep)
				),
				leave
			);
			limitSelect.focus();
		}

		BS.dom.setTitle('Foreldur');
		root.appendChild(
			h.div(
				{ className: 'parents' },
				h.div(
					{ className: 'parents-header' },
					back,
					h.h1({ className: 'parents-title' }, 'Foreldur')
				),
				step
			)
		);
		showLock();

		return function () {
			if (stopStep) {
				stopStep();
			}
		};
	};

	/**
	 * @returns {string} four digits
	 */
	function randomDigits() {
		var digits = '';
		while (digits.length < codeLength) {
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
		var heading = h.h2({ className: 'parents-question' });
		var messageText = h.span({ role: 'alert' });
		var wait = h.span({ className: 'parents-wait' });
		/** @type {HTMLSpanElement[]} */
		var dots = [];
		for (var i = 0; i < codeLength; i += 1) dots.push(h.span({ className: 'parents-dot' }));
		var buttons = '1234567890'.split('').map(function (digit) {
			return h.button(
				{
					className: 'button',
					onclick: function () {
						enter(digit);
					}
				},
				digit
			);
		});
		var digits = h.div({ className: 'parents-digits' }, buttons);
		var entered = '';
		var waiting = false;

		function showEntered() {
			var i;
			for (i = 0; i < dots.length; i += 1) {
				dots[i].classList.toggle('parents-dot-filled', i < entered.length);
			}
		}

		/**
		 * @param {string} digit
		 */
		function enter(digit) {
			if (waiting) {
				return;
			}
			entered += digit;
			messageText.textContent = '';
			showEntered();
			if (entered.length === codeLength) {
				onCode(entered);
			}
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

		document.addEventListener('keydown', onKeyDown);

		return {
			element: h.div(
				heading,
				h.div({ className: 'parents-dots', 'aria-hidden': true }, dots),
				digits,
				h.p({ className: 'parents-message' }, messageText, wait)
			),

			/**
			 * Starts over with no digits, and focus on the first button.
			 *
			 * @param {string} question
			 * @param {string=} message such as what was wrong with the last try
			 */
			ask: function (question, message) {
				entered = '';
				showEntered();
				heading.textContent = question;
				messageText.textContent = message || '';
				buttons[0].focus();
			},

			/**
			 * Takes no digits while there are seconds left. The buttons are not
			 * disabled, because that would lose the focus.
			 *
			 * @param {number} seconds
			 */
			setWait: function (seconds) {
				waiting = seconds > 0;
				wait.textContent = waiting ? '0:' + (seconds < 10 ? '0' : '') + seconds : '';
				digits.classList.toggle('parents-digits-waiting', waiting);
				buttons.forEach(function (button) {
					button.setAttribute('aria-disabled', String(waiting));
				});
			},

			destroy: function () {
				document.removeEventListener('keydown', onKeyDown);
			}
		};
	}
})(window, document);
