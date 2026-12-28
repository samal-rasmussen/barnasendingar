// @ts-check
(function (window, document) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('demo.html');

	// The cartoons run on elapsed time. Sample them at 60 frames per second
	// for inspection, whatever the display's actual refresh rate.
	var frameMs = 1000 / 60;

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

	BS.pages.demo = {
		/** @param {HTMLElement} root */
		render: function (root) {
			var view = BS.templates.clone('demo-page');
			var refs = view.refs;
			var selected = 'puffin';
			var position = 0;
			var playing = false;
			var guides = false;
			var choosing = false;
			var dragging = false;
			var muted = false;
			var markers = true;
			/** @type {number | undefined} */
			var until;
			var scene = create();

			/** @returns {ScenePlayer} */
			function create() {
				return BS.components.scene({ scene: selected, total: Number(refs.total.value), done: 0 });
			}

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
				refs.beat.value = String(time);
				if (refs.beat.selectedIndex < 0) refs.beat.value = '';
			}

			function replay() {
				var total = Number(refs.total.value);
				var start = refs.start.value;
				var time = 0;
				if (start === 'middle') time = scene.timeline.start(Math.floor(total / 2));
				if (start === 'last') time = scene.timeline.start(total - 1);
				if (start === 'sleep') time = scene.timeline.duration;
				play(time);
			}

			/** @param {string} label @param {number} time */
			function moment(label, time) {
				var option = BS.templates.clone('demo-moment').element;
				option.value = String(time);
				option.textContent = label;
				refs.beat.appendChild(option);
			}

			/** @param {HTMLSelectElement} select */
			function volumeOptions(select) {
				[0, 25, 50, 75, 100, 125].forEach(function (value) {
					var option = BS.templates.clone('demo-moment').element;
					option.value = String(value / 100);
					option.textContent = value + ' %';
					select.appendChild(option);
				});
				select.value = '1';
			}

			function mix() {
				scene.mix(muted ? 0 : Number(refs.animal.value), muted ? 0 : Number(refs.landscape.value));
				refs.mute.textContent = muted ? 'Tendra ljóðið' : 'Sløkk ljóðið';
				refs.sound.textContent = muted ? 'Einki ljóð' : 'Ljóð';
			}

			function showMarkers() {
				BS.dom.setLit(refs.cues, markers);
				refs.markers.hidden = refs.mixer.hidden || !markers;
				if (refs.markers.hidden || refs.markers.firstChild) return;
				scene.cueTimes().forEach(function (time) {
					var mark = BS.templates.clone('demo-cue').element;
					mark.style.left = (100 * time) / scene.timeline.duration + '%';
					refs.markers.appendChild(mark);
				});
			}

			refs.sound.onclick = function () {
				refs.mixer.hidden = !refs.mixer.hidden;
				refs.sound.setAttribute('aria-expanded', String(!refs.mixer.hidden));
				BS.dom.setLit(refs.sound, !refs.mixer.hidden);
				showMarkers();
				scene.fit();
			};
			refs.cues.onclick = function () {
				markers = !markers;
				showMarkers();
			};
			refs.mute.onclick = function () {
				muted = !muted;
				mix();
				scene.fit();
			};
			volumeOptions(refs.animal);
			volumeOptions(refs.landscape);
			refs.animal.onchange = refs.landscape.onchange = mix;
			refs.repeat.onclick = function () {
				var timeline = scene.timeline;
				var from = 0;
				var end = timeline.start(0);
				for (var i = 0; i < Number(refs.total.value) && position >= end; i += 1) {
					from = end;
					end = Math.min(timeline.start(i + 1), timeline.bedtime);
				}
				// Hold on the last millisecond so OK replays the same action.
				if (position >= timeline.bedtime) play(timeline.bedtime, timeline.duration);
				else play(from, end - 1);
			};

			function mount() {
				var total = Number(refs.total.value);
				var timeline = scene.timeline;
				refs.stage.appendChild(scene.element);
				scene.guides(guides);
				mix();
				BS.dom.clear(refs.markers);
				showMarkers();
				refs.length.textContent = clock(timeline.duration);
				while (refs.beat.options.length > 1) refs.beat.remove(1);
				moment('Byrjan', 0);
				/** @param {number} index */
				function addStep(index) {
					scene.beats.forEach(function (beat) {
						moment(index + 1 + ' · ' + beat.label, timeline.start(index) + beat.time);
					});
				}
				for (var i = 0; i < total; i += 1) addStep(i);
				moment('Sovnar', timeline.bedtime);
				moment('Sovnað', timeline.duration);
				replay();
			}

			function replace() {
				scene.destroy();
				BS.dom.clear(refs.stage);
				scene = create();
				mount();
			}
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
			refs.guides.onclick = function () {
				guides = !guides;
				BS.dom.setLit(refs.guides, guides);
				scene.guides(guides);
			};
			refs.speed.onchange = function () {
				if (playing) play(position, until);
			};
			refs.beat.onchange = function () {
				if (refs.beat.value !== '') seek(Number(refs.beat.value));
			};

			// OK enters and leaves the timeline so arrows can also navigate the TV.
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

			BS.dom.setTitle('Á ferð');
			['puffin', 'lamb', 'fish'].forEach(function (name) {
				refs[name].onclick = function () {
					BS.dom.setLit(refs[selected], false);
					selected = name;
					BS.dom.setLit(refs[selected], true);
					replace();
				};
				BS.dom.setLit(refs[name], selected === name);
			});
			refs.home.onclick = function () {
				BS.router.go('home');
			};
			refs.total.onchange = replace;
			refs.start.onchange = replay;
			refs.replay.onclick = replay;
			root.appendChild(view.fragment);
			refs[selected].focus();
			mount();
			return function () {
				scene.destroy();
				document.removeEventListener('mousemove', drag);
				document.removeEventListener('mouseup', release);
				window.removeEventListener('blur', release);
			};
		}
	};
})(window, document);
