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
					time === duration
				) {
					refs.current.textContent = clock(time);
				}
				position = time;
				refs.progress.style.transform = 'scaleX(' + progress + ')';
				refs.head.style.transform = 'translateX(' + 100 * progress + '%)';
				if (time === duration) setPlaying(false);
			}

			/** @param {number} time */
			function play(time) {
				refs.beat.value = '';
				refs.current.textContent = clock(time);
				setPlaying(true);
				scene.playFrom(time, Number(refs.speed.value), update);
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

			function mount() {
				var total = Number(refs.total.value);
				var timeline = scene.timeline;
				refs.stage.appendChild(scene.element);
				scene.guides(guides);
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
				if (playing) play(position);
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
