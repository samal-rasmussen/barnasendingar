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

	// Keep both ends in view, even for dozens of short songs.
	/** @param {HTMLElement} list @param {Episode[]} items */
	function showEpisodes(list, items) {
		BS.dom.clear(list);
		var count = items.length;
		var first = count > 6 ? 4 : count;
		for (var i = 0; i < first; i++) list.appendChild(episodeRow(items[i], i + 1));
		if (first < count) {
			list.appendChild(
				h.li({ className: 'start-more' }, '… ', h.span(parts(count - first - 1)), ' afturat …')
			);
			list.appendChild(episodeRow(items[count - 1], count));
		}
	}

	/** @param {HTMLElement} root @param {Show} show @param {Episode} episode */
	page.render = function (root, show, episode) {
		var countText = h.span();
		var durationText = h.span({ className: 'start-duration' });
		var playButton = h.button(
			{ className: 'button start-play', hidden: true, onclick: play },
			h.icon('play'),
			' Spæl'
		);
		var noteText = h.p({ className: 'start-note', hidden: true });
		var list = h.ol({ className: 'start-list' });
		var bedtime = h.div(
			{ hidden: true },
			h.div({ className: 'start-bedtime' }, h.icon('sleeping-lamb'), h.span('So sovnar dýrið'))
		);
		var unlimited = h.p({ className: 'start-unlimited', hidden: true }, 'Einki mark');
		var settings = BS.limit.getSettings();
		var choices = BS.limit.choices(settings, show, episode);
		/** @type {LimitChoice|undefined} */
		var selected;
		/** @type {ViewingPlan|undefined} */
		var plan;

		/** @param {LimitChoice} choice */
		function preview(choice) {
			if (selected && selected.unit === choice.unit && selected.amount === choice.amount) return;
			selected = choice;
			plan = BS.limit.preview(show, episode, choice);
			var items = plan.episodes;
			var count = items.length;
			countText.textContent = parts(count);
			durationText.textContent = (plan.estimated ? 'uml. ' : '') + duration(plan.seconds);
			bedtime.hidden = choice.unit === 'none';
			unlimited.hidden = choice.unit !== 'none';
			var note = '';
			if (choice.unit === 'minutes' && plan.seconds > choice.amount * 60) {
				note =
					count === 1
						? 'Fyrsti parturin er longri enn markið og verður vístur liðugur.'
						: 'Seinasti parturin verður vístur liðugur.';
			}
			noteText.textContent = note;
			noteText.hidden = !note;
			showEpisodes(list, items);
		}

		function play() {
			if (!selected || !plan) return;
			// A shorter show can hide the usual choice. Accepting its equivalent
			// must not lower the saved limit for the next show.
			if (selected.unit !== choices.initial.unit || selected.amount !== choices.initial.amount) {
				BS.limit.setSettings({
					unit: selected.unit,
					amount: selected.amount,
					askAtStart: settings.askAtStart
				});
			}
			BS.limit.started(episode, show, plan);
			// Keep the same user gesture for the fullscreen request.
			BS.router.refresh();
		}

		// On a hybrid device, wait until a tap lands before changing the
		// layout under the finger. Keep the play button available afterwards.
		function showPlayButton() {
			playButton.hidden = false;
			element.classList.add('start-touch');
		}
		var limitSelect = BS.components.limitSelect({
			choices: choices,
			onPreview: preview,
			onChange: function (limit) {
				// Taps and some TV pointers can activate without first focusing.
				preview(limit);
				if (BS.input.current() === 'touch') {
					showPlayButton();
					limitSelect.setValue(limit);
				} else {
					play();
				}
			}
		});

		BS.pages.show.rememberEpisode(show, episode);
		BS.dom.setTitle(episode.title, show.title);
		var back = h.iconButton('back', 'Aftur', function () {
			BS.router.back('show', { show: show.title });
		});
		var summary = h.div(
			{ className: 'start-summary' },
			h.span(
				{ className: 'start-runtime' },
				countText,
				h.span({ className: 'start-separator' }, ' · '),
				durationText
			),
			playButton
		);
		var details = h.div(
			{ className: 'start-details' },
			h.h2({ className: 'start-heading' }, 'Hetta fara vit at hyggja at'),
			summary,
			noteText,
			list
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
					h.div({ className: 'start-end' }, bedtime, unlimited)
				)
			)
		);
		if (BS.input.current() === 'touch') showPlayButton();
		root.appendChild(element);
		limitSelect.focus();
	};
})(window);
