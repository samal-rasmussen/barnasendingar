// @ts-check
(function (window, document) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('demo.html');

	// The cartoons run on elapsed time. Sample them at 60 frames per second
	// for inspection, whatever the display's actual refresh rate.
	var frameMs = 1000 / 60;
	// Dragging the timeline seeks on every mouse move, and browsers refuse
	// to have the address changed that often.
	var addressMs = 300;

	/** @param {number} ms */
	function clock(ms) {
		var whole = Math.round(ms);
		var seconds = Math.floor(whole / 1000);
		return (
			Math.floor(seconds / 60) +
			':' +
			('0' + (seconds % 60)).slice(-2) +
			',' +
			('00' + (whole % 1000)).slice(-3)
		);
	}

	/**
	 * Selects the option with this value. A select without such an option
	 * keeps the one it had.
	 *
	 * @param {HTMLSelectElement} select
	 * @param {string} value
	 */
	function pick(select, value) {
		var before = select.value;
		select.value = value;
		if (select.selectedIndex < 0) select.value = before;
	}

	BS.pages.demo = {
		/**
		 * The scenes on their own, to watch, stop and step through (see
		 * docs/scene-animation.md).
		 *
		 * @param {HTMLElement} root
		 * @param {{ scene?: string, total?: string, time?: string }} at
		 *   What the address names. With a time the trip opens paused there,
		 *   and without one it plays from the beginning.
		 */
		render: function (root, at) {
			var view = BS.templates.clone('demo-page');
			var refs = view.refs;
			var position = 0;
			var playing = false;
			/** @type {number | undefined} */
			var until;
			var guides = false;
			var markers = false;
			var muted = false;
			var choosing = false;
			var dragging = false;
			/** @type {number | undefined} */
			var addressTimer;
			// The arrival, each step and bedtime, in order. A stretch with a
			// label is a step.
			/** @type {{ from: number, to: number, label: string }[]} */
			var stretches = [];

			if (at.scene !== undefined) pick(refs.scene, at.scene);
			if (at.total !== undefined) pick(refs.total, at.total);
			var scene = create();

			/** @returns {ScenePlayer} */
			function create() {
				return BS.components.scene({
					scene: refs.scene.value,
					total: Number(refs.total.value),
					done: 0
				});
			}

			/**
			 * Shows the scene, and marks its trip on the timeline and in the
			 * list of moments.
			 */
			function mount() {
				var timeline = scene.timeline;
				var total = Number(refs.total.value);
				refs.stage.appendChild(scene.element);
				scene.guides(guides);
				mix();
				refs.length.textContent = clock(timeline.duration);

				stretches = [{ from: 0, to: timeline.start(0), label: '' }];
				for (var i = 0; i < total; i += 1) {
					stretches.push({
						from: timeline.start(i),
						to: i + 1 < total ? timeline.start(i + 1) : timeline.bedtime,
						label: String(i + 1)
					});
				}
				stretches.push({ from: timeline.bedtime, to: timeline.duration, label: '' });

				BS.dom.clear(refs.steps);
				while (refs.beat.options.length > 1) refs.beat.remove(1);
				addMoment('Byrjan', 0);
				stretches.forEach(function (stretch) {
					var step = BS.templates.clone('demo-step');
					step.element.style.flexGrow = String(stretch.to - stretch.from);
					step.refs.number.textContent = stretch.label;
					refs.steps.appendChild(step.element);
					if (!stretch.label) return;
					scene.beats.forEach(function (beat) {
						addMoment(stretch.label + ' · ' + beat.label, stretch.from + beat.time);
					});
				});
				addMoment('Sovnar', timeline.bedtime);
				addMoment('Sovnað', timeline.duration);

				BS.dom.clear(refs.markers);
				showMarkers();
			}

			/** @param {string} label @param {number} time */
			function addMoment(label, time) {
				var option = BS.templates.clone('demo-moment').element;
				option.value = String(time);
				option.textContent = label;
				refs.beat.appendChild(option);
			}

			function showMarkers() {
				BS.dom.setLit(refs.cues, markers);
				refs.markers.hidden = !markers;
				if (!markers || refs.markers.firstChild) return;
				scene.cueTimes().forEach(function (time) {
					var mark = BS.templates.clone('demo-cue').element;
					mark.style.left = (100 * time) / scene.timeline.duration + '%';
					refs.markers.appendChild(mark);
				});
			}

			// Playing, stopping and moving in time.

			/** @param {boolean} active */
			function setPlaying(active) {
				playing = active;
				refs.pause.hidden = !active;
				refs.play.hidden = active;
				refs.toggle.title = active ? 'Steðga' : 'Spæl';
				refs.toggle.setAttribute('aria-label', refs.toggle.title);
			}

			/** @param {number} time */
			function update(time) {
				var duration = scene.timeline.duration;
				var progress = time / duration;
				// The time readout only needs millisecond precision when paused.
				if (
					!playing ||
					Math.floor(position / 100) !== Math.floor(time / 100) ||
					time === duration ||
					time === until
				) {
					refs.current.textContent = clock(time);
				}
				position = time;
				refs.progress.style.transform = 'scaleX(' + progress + ')';
				refs.head.style.transform = 'translateX(' + 100 * progress + '%)';
				if (time === duration || time === until) setPlaying(false);
			}

			/** @param {number} time @param {number=} end */
			function play(time, end) {
				until = end;
				refs.beat.value = '';
				refs.current.textContent = clock(time);
				setPlaying(true);
				scene.playFrom(time, Number(refs.speed.value), update, until);
			}

			/** @param {number} time */
			function seek(time) {
				time = Math.max(0, Math.min(scene.timeline.duration, time));
				setPlaying(false);
				scene.seek(time);
				update(time);
				refs.beat.value = '';
				pick(refs.beat, String(time));
				remember();
			}

			/**
			 * Keeps the scene, the count and the paused time in the address, so
			 * that a reload after changing a drawing returns to the same frame.
			 */
			function remember() {
				var time = String(Math.round(position));
				window.clearTimeout(addressTimer);
				addressTimer = window.setTimeout(function () {
					BS.router.go(
						'demoMoment',
						{ scene: refs.scene.value, total: refs.total.value, time: time },
						{ replace: true, render: false }
					);
				}, addressMs);
			}

			function restart() {
				scene.destroy();
				BS.dom.clear(refs.stage);
				scene = create();
				mount();
				position = 0;
				remember();
				play(0);
			}

			refs.scene.onchange = refs.total.onchange = restart;
			refs.toggle.onclick = function () {
				if (playing) seek(position);
				else play(position === scene.timeline.duration ? 0 : position);
			};
			refs.previous.onclick = function () {
				seek(position - frameMs);
			};
			refs.next.onclick = function () {
				seek(position + frameMs);
			};
			refs.repeat.onclick = function () {
				var stretch = stretches[0];
				stretches.forEach(function (next) {
					if (position >= next.from) stretch = next;
				});
				// Hold on the last millisecond so OK replays the same action.
				play(stretch.from, stretch.to === scene.timeline.duration ? stretch.to : stretch.to - 1);
			};
			refs.beat.onchange = function () {
				if (refs.beat.value !== '') seek(Number(refs.beat.value));
			};
			refs.speed.onchange = function () {
				if (playing) play(position, until);
			};

			// The timeline. OK enters and leaves it, so that the arrows can
			// also navigate the TV.

			/** @param {boolean} active */
			function choose(active) {
				choosing = active;
				BS.dom.setLit(refs.track, active);
				refs.hint.hidden = !active;
			}

			/** @param {number} x */
			function scrub(x) {
				var box = refs.track.getBoundingClientRect();
				seek((scene.timeline.duration * (x - box.left)) / box.width);
			}

			/** @param {MouseEvent} event */
			refs.track.onclick = function (event) {
				// A click without a pointer is OK or Enter.
				if (!event.detail) {
					if (!choosing) seek(position);
					choose(!choosing);
				}
			};
			refs.track.onblur = function () {
				choose(false);
			};

			/** @param {KeyboardEvent} event */
			refs.track.onkeydown = function (event) {
				if (!choosing) return;
				if (event.keyCode === 37 || event.keyCode === 39) {
					event.preventDefault();
					seek(position + (event.keyCode === 37 ? -1000 : 1000));
				}
			};

			/** @param {MouseEvent} event */
			refs.track.onmousedown = function (event) {
				if (event.button === 0) {
					dragging = true;
					scrub(event.clientX);
				}
			};

			/** @param {MouseEvent} event */
			function drag(event) {
				if (dragging) scrub(event.clientX);
			}

			function release() {
				dragging = false;
			}

			/** @param {TouchEvent} event */
			refs.track.ontouchstart = refs.track.ontouchmove = function (event) {
				event.preventDefault();
				scrub(event.touches[0].clientX);
			};
			document.addEventListener('mousemove', drag);
			document.addEventListener('mouseup', release);
			window.addEventListener('blur', release);

			// Looking closer and listening.

			refs.guides.onclick = function () {
				guides = !guides;
				BS.dom.setLit(refs.guides, guides);
				scene.guides(guides);
			};

			function mix() {
				scene.mix(muted ? 0 : Number(refs.animal.value), muted ? 0 : Number(refs.landscape.value));
				refs.mute.textContent = muted ? 'Tendra ljóðið' : 'Sløkk ljóðið';
				refs.sound.textContent = muted ? 'Einki ljóð' : 'Ljóð';
			}

			/** @param {boolean} open */
			function showMixer(open) {
				refs.mixer.hidden = !open;
				refs.sound.classList.toggle('button-lit', open);
				refs.sound.setAttribute('aria-expanded', String(open));
			}

			refs.sound.onclick = function () {
				showMixer(refs.mixer.hidden);
			};
			// The panel stays open while its sound is tried out. A keyboard
			// can also close it from inside.
			/** @param {KeyboardEvent} event */
			view.element.onkeydown = function (event) {
				if (event.keyCode === 27 && !refs.mixer.hidden) {
					showMixer(false);
					refs.sound.focus();
				}
			};
			refs.animal.onchange = refs.landscape.onchange = mix;
			refs.cues.onclick = function () {
				markers = !markers;
				showMarkers();
			};
			refs.mute.onclick = function () {
				muted = !muted;
				mix();
			};

			refs.home.onclick = function () {
				BS.router.back('home');
			};

			BS.dom.setTitle('Á ferð');
			root.appendChild(view.fragment);
			refs.toggle.focus();
			mount();
			if (at.time === undefined) play(0);
			else seek(Number(at.time) || 0);

			return function () {
				scene.destroy();
				window.clearTimeout(addressTimer);
				document.removeEventListener('mousemove', drag);
				document.removeEventListener('mouseup', release);
				window.removeEventListener('blur', release);
			};
		}
	};
})(window, document);
