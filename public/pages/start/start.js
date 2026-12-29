// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;

	var page = {};
	BS.pages.start = page;

	/** @param {number} count */
	function parts(count) {
		return count + (count % 10 === 1 && count % 100 !== 11 ? ' partur' : ' partar');
	}

	/** @param {number} seconds */
	function duration(seconds) {
		var minutes = Math.floor(seconds / 60);
		var rest = seconds % 60;
		return (minutes ? minutes + ' min' : '') + (rest ? (minutes ? ' ' : '') + rest + ' sek' : '');
	}

	/** @param {Episode} episode @param {number} number */
	function episodeRow(episode, number) {
		var image = h.img({ alt: '' });
		image.onerror = function () {
			image.hidden = true;
		};
		image.src = episode.img;
		var length = h.span(
			{ className: 'start-length', role: 'img', 'aria-label': 'Longd ókend' },
			'–'
		);
		if (episode.durationSec) BS.dom.setDuration(length, episode.durationSec);
		return h.li(
			{ className: 'start-episode' },
			h.span({ className: 'start-number' }, number),
			h.span({ className: 'start-picture' }, image),
			h.span({ className: 'start-name' }, episode.title),
			length
		);
	}

	// Keep both ends in view, even for dozens of short songs. The gap has
	// a numeric key of its own, distinct from every string episode ID.
	/** @param {Readable<ViewingPlan>} plan */
	function episodeList(plan) {
		var visible = BS.derive(function () {
			var items = plan.val.episodes;
			if (items.length <= 6) return items;
			return [items[0], items[1], items[2], items[3], null, items[items.length - 1]];
		});
		var rows = BS.each(
			visible,
			function (episode) {
				return episode ? episode.id : 0;
			},
			function (item) {
				var episode = item.val;
				if (!episode) {
					return h.li(
						{ className: 'start-more' },
						'… ',
						h.span(function () {
							return parts(plan.val.episodes.length - 5);
						}),
						' afturat …'
					);
				}
				// Every choice starts at the same episode in catalogue order.
				return episodeRow(episode, plan.val.episodes.indexOf(episode) + 1);
			}
		);
		return h.ol({ className: 'start-list' }, rows);
	}

	/** @param {HTMLElement} root @param {Show} show @param {Episode} episode */
	page.render = function (root, show, episode) {
		var settings = BS.limit.getSettings();
		var choices = BS.limit.choices(settings, show, episode);
		var selected = BS.state(choices.initial);
		// A short show can hide the usual limit. Its equivalent button
		// keeps that limit for the warning, the queue and the next trip.
		var effective = BS.derive(function () {
			var choice = selected.val;
			return choice.unit === choices.initial.unit && choice.amount === choices.initial.amount
				? settings
				: choice;
		});
		var plan = BS.derive(function () {
			return BS.limit.preview(show, episode, effective.val);
		});
		var unlimited = BS.derive(function () {
			return selected.val.unit === 'none';
		});
		var note = BS.derive(function () {
			var choice = effective.val;
			if (choice.unit !== 'minutes' || plan.val.seconds <= choice.amount * 60) return '';
			return plan.val.episodes.length === 1
				? 'Fyrsti parturin er longri enn markið og verður vístur liðugur.'
				: 'Seinasti parturin verður vístur liðugur.';
		});
		var playButton = h.button(
			{ className: 'button start-play', hidden: true, onclick: play },
			h.icon('play'),
			' Spæl'
		);

		/** @param {LimitChoice} choice */
		function preview(choice) {
			if (selected.val.unit !== choice.unit || selected.val.amount !== choice.amount) {
				selected.val = choice;
			}
		}

		/** @type {(() => void) | undefined} */
		var leave;
		function play() {
			// A parent may have changed the trip in another tab.
			if (!BS.limit.needsStart()) {
				BS.router.refresh();
				return;
			}
			// Stay in the OK gesture for fullscreen. Hand off directly so a
			// failed save can't send the viewer back through this prompt.
			BS.dom.clear(root);
			leave = BS.pages.episode.render(root, show, episode, {
				choice: effective.val,
				plan: plan.val
			});
		}

		// On a hybrid device, wait until a tap lands before changing the
		// layout under the finger. Keep the play button available afterwards.
		function showPlayButton() {
			playButton.hidden = false;
			element.classList.add('start-touch');
		}
		var limitSelect = BS.components.limitSelect({
			choices: choices,
			selected: selected,
			onPreview: preview,
			onChange: function (limit) {
				// Taps and some TV pointers can activate without first focusing.
				preview(limit);
				if (BS.input.current() === 'touch') {
					showPlayButton();
				} else {
					play();
				}
			}
		});

		BS.pages.show.rememberEpisode(show, episode);
		BS.dom.setTitle(episode.title, show.title);
		var back = h.iconButton('back', 'Aftur', function () {
			BS.router.back('show', { show: show.id });
		});
		var summary = h.div(
			{ className: 'start-summary' },
			h.span(
				{ className: 'start-runtime' },
				h.span(function () {
					return parts(plan.val.episodes.length);
				}),
				h.span({ className: 'start-separator' }, ' · '),
				h.span({ className: 'start-duration' }, function () {
					return (plan.val.estimated ? 'uml. ' : '') + duration(plan.val.seconds);
				})
			),
			playButton
		);
		var details = h.div(
			{ className: 'start-details' },
			h.h2({ className: 'start-heading' }, 'Hetta fara vit at hyggja at'),
			summary,
			h.p(
				{
					className: 'start-note',
					hidden: function () {
						return !note.val;
					}
				},
				note
			),
			episodeList(plan)
		);
		var element = h.div(
			{ className: 'start', onkeydown: BS.input.navigateButtons },
			h.div({ className: 'start-header' }, back, h.h1({ className: 'start-title' }, show.title)),
			h.div(
				{ className: 'start-body' },
				h.div({ className: 'start-choices' }, limitSelect.element),
				h.section(
					{ className: 'start-preview', 'aria-live': 'polite' },
					details,
					h.div(
						{ className: 'start-end' },
						h.div(
							{ hidden: unlimited },
							h.div(
								{ className: 'start-bedtime' },
								h.icon('sleeping-lamb'),
								h.span('So sovnar dýrið')
							)
						),
						h.p(
							{
								className: 'start-unlimited',
								hidden: function () {
									return !unlimited.val;
								}
							},
							'Einki mark'
						)
					)
				)
			)
		);
		if (BS.input.current() === 'touch') showPlayButton();
		root.appendChild(element);
		limitSelect.focus();
		return function () {
			if (leave) leave();
		};
	};
})(window);
