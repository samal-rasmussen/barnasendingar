// @ts-check
(function (window) {
	'use strict';

	var BS = window.BS;
	BS.load('start.html');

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

	/** @param {HTMLElement} list @param {Episode} episode @param {number} number */
	function addEpisode(list, episode, number) {
		var row = BS.templates.clone('start-episode');
		row.refs.number.textContent = String(number);
		row.refs.image.onerror = function () {
			row.refs.image.hidden = true;
		};
		row.refs.image.src = episode.img;
		row.refs.name.textContent = episode.title;
		if (episode.durationSec) {
			BS.dom.setDuration(row.refs.length, episode.durationSec);
		} else {
			row.refs.length.textContent = '–';
		}
		list.appendChild(row.element);
	}

	/** @param {HTMLElement} root @param {Show} show @param {Episode} episode */
	page.render = function (root, show, episode) {
		var view = BS.templates.clone('start-page');
		var refs = view.refs;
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
			refs.count.textContent = parts(count);
			refs.duration.textContent = (plan.estimated ? 'uml. ' : '') + duration(plan.seconds);
			refs.bedtime.hidden = choice.unit === 'none';
			refs.unlimited.hidden = choice.unit !== 'none';
			var note = '';
			if (choice.unit === 'minutes' && plan.seconds > choice.amount * 60) {
				note =
					count === 1
						? 'Fyrsti parturin er longri enn markið og verður vístur liðugur.'
						: 'Seinasti parturin verður vístur liðugur.';
			}
			refs.note.textContent = note;
			refs.note.hidden = !note;
			BS.dom.clear(refs.list);
			// Keep both ends in view, even for dozens of short songs.
			var first = count > 6 ? 4 : count;
			for (var i = 0; i < first; i++) addEpisode(refs.list, items[i], i + 1);
			if (first < count) {
				var middle = BS.templates.clone('start-more');
				middle.refs.count.textContent = parts(count - first - 1);
				refs.list.appendChild(middle.element);
				addEpisode(refs.list, items[count - 1], count);
			}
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
			refs.play.hidden = false;
			view.element.classList.add('start-touch');
		}
		if (BS.input.current() === 'touch') showPlayButton();
		refs.play.onclick = play;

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
		refs.title.textContent = show.title;
		refs.back.onclick = function () {
			BS.router.back('show', { show: show.title });
		};
		BS.dom.replace(refs.limitSelect, limitSelect.element);
		view.element.onkeydown = BS.input.navigateButtons;
		root.appendChild(view.fragment);
		limitSelect.focus();
	};
})(window);
