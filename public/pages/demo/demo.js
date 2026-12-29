// @ts-check
(function (window, document) {
	'use strict';

	var BS = window.BS;
	var h = BS.html;

	// The cartoons run on elapsed time. Sample them at 60 frames per second
	// for inspection, whatever the display's actual refresh rate.
	var frameMs = 1000 / 60;
	// Dragging the timeline seeks on every mouse move, and browsers refuse
	// to have the address changed that often.
	var addressMs = 300;
	// How the demo was last set up, kept for the next visit: the choice in
	// each of these selects, and each switch of the dock.
	var storageKey = 'demo';
	/** @type {Array<'speed'|'animal'|'landscape'>} */
	var levels = ['speed', 'animal', 'landscape'];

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

	/** @param {string[]} labels */
	function numberedOptions(labels) {
		return labels.map(function (label, i) {
			return h.option({ value: String(i + 1) }, label);
		});
	}

	function volumeSelect() {
		return h.select(
			{ className: 'select' },
			[0, 25, 50, 75, 100, 125].map(function (percent) {
				return h.option({ value: String(percent / 100), selected: percent === 100 }, percent, ' %');
			})
		);
	}

	/** @param {string} text @param {HTMLSelectElement} select */
	function level(text, select) {
		return h.label(
			{ className: 'demo-level' },
			h.span({ className: 'select-label' }, text),
			' ',
			select
		);
	}

	// Controls stay mounted when a change of story replaces the canvas.
	function controls() {
		var dock = {};
		dock.stage = h.div({ className: 'demo-stage' });
		dock.hint = h.span(
			{ className: 'demo-hint', hidden: true },
			'Vel tíð við pílatastunum. Trýst á OK.'
		);
		dock.progress = h.span({ className: 'demo-progress' });
		dock.steps = h.span({ className: 'demo-steps' });
		dock.markers = h.span({ className: 'demo-markers', hidden: true });
		dock.head = h.span({ className: 'demo-head' });
		dock.track = h.button(
			{
				className: 'button demo-track',
				title: 'Vel tíð við pílatastunum',
				'aria-label': 'Tíðarlinja',
				'aria-pressed': false
			},
			h.span({ className: 'demo-rail' }, dock.progress, dock.steps, dock.markers, dock.head)
		);

		dock.home = h.iconButton('back', 'Forsíða');
		dock.scene = h.select(
			{ className: 'select', 'aria-label': 'Søga' },
			h.option({ value: 'puffin' }, 'Lundin'),
			h.option({ value: 'lamb' }, 'Lambið'),
			h.option({ value: 'fish' }, 'Fiskarnir')
		);
		dock.total = h.select({ className: 'select', 'aria-label': 'Partar' });
		for (var i = 1; i <= 14; i += 1) {
			dock.total.appendChild(
				h.option({ value: String(i), selected: i === 3 }, i, i === 1 ? ' partur' : ' partar')
			);
		}

		dock.previous = h.button(
			{ className: 'button button-icon', title: 'Ein mynd aftur', 'aria-label': 'Ein mynd aftur' },
			h.icon('frame', 'demo-previous')
		);
		dock.pause = h.span(h.icon('pause'));
		dock.play = h.span({ hidden: true }, h.icon('play'));
		dock.toggle = h.button(
			{ className: 'button button-icon demo-toggle', title: 'Steðga', 'aria-label': 'Steðga' },
			dock.pause,
			dock.play
		);
		dock.next = h.iconButton('frame', 'Ein mynd fram');
		dock.repeat = h.iconButton('replay', 'Vís stigið aftur');
		dock.current = h.span({ className: 'demo-time-current' });
		dock.length = h.span();
		dock.beat = h.select(
			{ className: 'select demo-beat', 'aria-label': 'Vel løtu' },
			h.option({ value: '' }, 'Vel løtu')
		);
		dock.speed = h.select(
			{ className: 'select demo-speed', 'aria-label': 'Ferð' },
			h.option({ value: '1' }, '1×'),
			h.option({ value: '0.5' }, '0,5×'),
			h.option({ value: '0.25' }, '0,25×')
		);
		var transport = h.div(
			{ className: 'demo-group demo-transport' },
			dock.previous,
			dock.toggle,
			dock.next,
			dock.repeat,
			h.span({ className: 'demo-time' }, dock.current, ' / ', dock.length),
			dock.beat,
			dock.speed
		);
		dock.scenery = h.button(
			{ className: 'button', 'aria-expanded': false, 'aria-controls': 'demo-scenery' },
			'Lendi'
		);
		dock.guides = h.button({ className: 'button', 'aria-pressed': false }, 'Hjálparlinjur');
		dock.sound = h.button(
			{ className: 'button demo-sound', 'aria-expanded': false, 'aria-controls': 'demo-mix' },
			'Ljóð'
		);
		var bar = h.div(
			{ className: 'demo-bar' },
			h.div({ className: 'demo-group' }, dock.home, dock.scene, dock.total),
			transport,
			h.div({ className: 'demo-group' }, dock.scenery, dock.guides, dock.sound)
		);
		dock.background = h.select(
			{ className: 'select' },
			numberedOptions(['Fjørðurin', 'Bygdin', 'Tindhólmur', 'Kallurin'])
		);
		dock.flowers = h.select(
			{ className: 'select' },
			numberedOptions(['Sóljur', 'Sóljur og summardáar', 'Tjaldursbørkubóndi', 'Mýrifípa'])
		);
		dock.choices = h.div(
			{ className: 'demo-panel demo-scenery', id: 'demo-scenery', hidden: true },
			level('Bakgrund', dock.background),
			level('Blómur', dock.flowers)
		);
		dock.animal = volumeSelect();
		dock.landscape = volumeSelect();
		dock.cues = h.button({ className: 'button', 'aria-pressed': false }, 'Ljóðmerki');
		dock.mute = h.button({ className: 'button' }, 'Sløkk ljóðið');
		dock.mixer = h.div(
			{ className: 'demo-panel', id: 'demo-mix', hidden: true },
			level('Dýr', dock.animal),
			level('Umhvørvi', dock.landscape),
			dock.cues,
			dock.mute
		);
		dock.element = h.div(
			{ className: 'demo' },
			dock.stage,
			h.div({ className: 'demo-dock' }, dock.hint, dock.track, bar, dock.choices, dock.mixer)
		);
		return dock;
	}

	BS.pages.demo = {
		/**
		 * The scenes on their own, to watch, stop and step through (see
		 * docs/scene-animation.md).
		 *
		 * @param {HTMLElement} root
		 * @param {{ scene?: string, total?: string, time?: string, background?:string, flowers?:string }} at
		 *   The frame the address names. With a time the trip opens paused
		 *   there, and without one it plays from the beginning.
		 */
		render: function (root, at) {
			var scope = BS.createScope();
			var dock = controls();
			var position = 0;
			// Where a reload opens: the last time the trip stood still.
			var paused = 0;
			var playing = false;
			/** @type {number | undefined} */
			var until;
			// The switches of the dock. sound is the open panel.
			/** @type {Object<string, boolean>} */
			var on = { guides: false, cues: false, muted: false, sound: false };
			var stored = BS.storage.read(storageKey);
			var choosing = false;
			var dragging = false;
			/** @type {number | undefined} */
			var addressTimer;
			// The arrival, each step and bedtime, in order. A stretch with a
			// label is a step.
			/** @type {{ from: number, to: number, label: string }[]} */
			var stretches = [];

			if (at.scene !== undefined) pick(dock.scene, at.scene);
			if (at.background !== undefined) pick(dock.background, at.background);
			if (at.flowers !== undefined) pick(dock.flowers, at.flowers);
			if (at.total !== undefined) pick(dock.total, at.total);
			levels.forEach(function (name) {
				if (typeof stored[name] === 'string') pick(dock[name], stored[name]);
			});
			Object.keys(on).forEach(function (name) {
				on[name] = stored[name] === true;
			});
			var scene = create();

			/** @returns {ScenePlayer} */
			function create() {
				return BS.components.scene({
					scene: dock.scene.value,
					scenery: {
						background: Number(dock.background.value),
						flowers: Number(dock.flowers.value)
					},
					quality: BS.sceneQuality(false),
					total: Number(dock.total.value),
					done: 0
				});
			}

			/**
			 * Shows the scene, and marks its trip on the timeline and in the
			 * list of moments.
			 */
			function mount() {
				var timeline = scene.timeline;
				var total = Number(dock.total.value);
				dock.stage.appendChild(scene.element);
				showGuides();
				mix();
				dock.length.textContent = clock(timeline.duration);

				stretches = [{ from: 0, to: timeline.start(0), label: '' }];
				for (var i = 0; i < total; i += 1) {
					stretches.push({
						from: timeline.start(i),
						to: i + 1 < total ? timeline.start(i + 1) : timeline.bedtime,
						label: String(i + 1)
					});
				}
				stretches.push({ from: timeline.bedtime, to: timeline.duration, label: '' });

				BS.dom.clear(dock.steps);
				while (dock.beat.options.length > 1) dock.beat.remove(1);
				addMoment('Byrjan', 0);
				stretches.forEach(function (stretch) {
					var step = h.span(
						{ className: 'demo-step' },
						h.span({ className: 'demo-step-number' }, stretch.label)
					);
					step.style.flexGrow = String(stretch.to - stretch.from);
					dock.steps.appendChild(step);
					if (!stretch.label) return;
					scene.beats.forEach(function (beat) {
						addMoment(stretch.label + ' · ' + beat.label, stretch.from + beat.time);
					});
				});
				addMoment('Sovnar', timeline.bedtime);
				addMoment('Sovnað', timeline.duration);

				BS.dom.clear(dock.markers);
				showMarkers();
			}

			/** @param {string} label @param {number} time */
			function addMoment(label, time) {
				dock.beat.appendChild(h.option({ value: String(time) }, label));
			}

			function showMarkers() {
				BS.dom.setLit(dock.cues, on.cues);
				dock.markers.hidden = !on.cues;
				if (!on.cues || dock.markers.firstChild) return;
				scene.cueTimes().forEach(function (time) {
					var mark = h.span({ className: 'demo-cue' });
					mark.style.left = (100 * time) / scene.timeline.duration + '%';
					dock.markers.appendChild(mark);
				});
			}

			// Playing, stopping and moving in time.

			/** @param {boolean} active */
			function setPlaying(active) {
				playing = active;
				dock.pause.hidden = !active;
				dock.play.hidden = active;
				dock.toggle.title = active ? 'Steðga' : 'Spæl';
				dock.toggle.setAttribute('aria-label', dock.toggle.title);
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
					dock.current.textContent = clock(time);
				}
				position = time;
				dock.progress.style.transform = 'scaleX(' + progress + ')';
				dock.head.style.transform = 'translateX(' + 100 * progress + '%)';
				if (time === duration || time === until) setPlaying(false);
			}

			/** @param {number} time @param {number=} end */
			function play(time, end) {
				until = end;
				dock.beat.value = '';
				dock.current.textContent = clock(time);
				setPlaying(true);
				scene.playFrom(time, Number(dock.speed.value), update, until);
			}

			/** @param {number} time */
			function seek(time) {
				time = Math.max(0, Math.min(scene.timeline.duration, time));
				setPlaying(false);
				scene.seek(time);
				update(time);
				paused = time;
				dock.beat.value = '';
				pick(dock.beat, String(time));
				remember();
			}

			/**
			 * Keeps the frame in the address: the scene, the count and the
			 * paused time. A reload after changing a drawing returns to it.
			 */
			function remember() {
				window.clearTimeout(addressTimer);
				addressTimer = window.setTimeout(function () {
					/** @type {Params} */
					var frame = {
						scene: dock.scene.value,
						total: dock.total.value,
						time: String(Math.round(paused))
					};
					if (dock.background.selectedIndex) frame.background = dock.background.value;
					if (dock.flowers.selectedIndex) frame.flowers = dock.flowers.value;
					BS.router.go('demo', frame, { replace: true, render: false });
				}, addressMs);
			}

			/**
			 * Keeps how the dock is set up, for every frame and the next visit.
			 */
			function save() {
				/** @type {Object<string, string | boolean>} */
				var settings = {};
				levels.forEach(function (name) {
					settings[name] = dock[name].value;
				});
				Object.keys(on).forEach(function (name) {
					settings[name] = on[name];
				});
				BS.storage.write(storageKey, settings);
			}

			/**
			 * Turns a switch of the dock on or off.
			 *
			 * @param {string} name
			 * @param {() => void} show
			 */
			function flip(name, show) {
				on[name] = !on[name];
				show();
				save();
			}

			function rebuild() {
				scene.destroy();
				BS.dom.clear(dock.stage);
				scene = create();
				mount();
			}
			dock.scene.onchange = dock.total.onchange = function () {
				rebuild();
				position = paused = 0;
				remember();
				play(0);
			};
			// Switch just the scenery at the same point in the action.
			dock.background.onchange = dock.flowers.onchange = function () {
				rebuild();
				if (playing) {
					play(position, until);
					remember();
				} else seek(position);
			};
			dock.toggle.onclick = function () {
				if (playing) seek(position);
				else play(position === scene.timeline.duration ? 0 : position);
			};
			dock.previous.onclick = function () {
				seek(position - frameMs);
			};
			dock.next.onclick = function () {
				seek(position + frameMs);
			};
			dock.repeat.onclick = function () {
				var stretch = stretches[0];
				stretches.forEach(function (next) {
					if (position >= next.from) stretch = next;
				});
				// Hold on the last millisecond so OK replays the same action.
				play(stretch.from, stretch.to === scene.timeline.duration ? stretch.to : stretch.to - 1);
			};
			dock.beat.onchange = function () {
				if (dock.beat.value !== '') seek(Number(dock.beat.value));
			};
			dock.speed.onchange = function () {
				if (playing) play(position, until);
				save();
			};

			// The timeline. OK enters and leaves it, so that the arrows can
			// also navigate the TV.

			/** @param {boolean} active */
			function choose(active) {
				choosing = active;
				BS.dom.setLit(dock.track, active);
				dock.hint.hidden = !active;
			}

			/** @param {number} x */
			function scrub(x) {
				var box = dock.track.getBoundingClientRect();
				seek((scene.timeline.duration * (x - box.left)) / box.width);
			}

			/** @param {MouseEvent} event */
			dock.track.onclick = function (event) {
				// A click without a pointer is OK or Enter.
				if (!event.detail) {
					if (!choosing) seek(position);
					choose(!choosing);
				}
			};
			dock.track.onblur = function () {
				choose(false);
			};

			/** @param {KeyboardEvent} event */
			dock.track.onkeydown = function (event) {
				if (!choosing) return;
				if (event.keyCode === 37 || event.keyCode === 39) {
					event.preventDefault();
					seek(position + (event.keyCode === 37 ? -1000 : 1000));
				}
			};

			/** @param {MouseEvent} event */
			dock.track.onmousedown = function (event) {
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
			dock.track.ontouchstart = dock.track.ontouchmove = function (event) {
				event.preventDefault();
				scrub(event.touches[0].clientX);
			};
			scope.listen(document, 'mousemove', drag);
			scope.listen(document, 'mouseup', release);
			scope.listen(window, 'blur', release);

			// Looking closer and listening.

			function showGuides() {
				BS.dom.setLit(dock.guides, on.guides);
				scene.guides(on.guides);
			}

			function mix() {
				scene.mix(
					on.muted ? 0 : Number(dock.animal.value),
					on.muted ? 0 : Number(dock.landscape.value)
				);
				dock.mute.textContent = on.muted ? 'Tendra ljóðið' : 'Sløkk ljóðið';
				dock.sound.textContent = on.muted ? 'Einki ljóð' : 'Ljóð';
			}

			function showMixer() {
				dock.mixer.hidden = !on.sound;
				dock.sound.classList.toggle('button-lit', on.sound);
				dock.sound.setAttribute('aria-expanded', String(on.sound));
			}

			/** @param {boolean} open */
			function showScenery(open) {
				dock.choices.hidden = !open;
				dock.scenery.classList.toggle('button-lit', open);
				dock.scenery.setAttribute('aria-expanded', String(open));
			}
			dock.scenery.onclick = function () {
				showScenery(!!dock.choices.hidden);
			};
			dock.guides.onclick = function () {
				flip('guides', showGuides);
			};
			dock.cues.onclick = function () {
				flip('cues', showMarkers);
			};
			dock.mute.onclick = function () {
				flip('muted', mix);
			};
			dock.sound.onclick = function () {
				flip('sound', showMixer);
			};
			// The panel stays open while its sound is tried out. A keyboard
			// can also close it from inside.
			/** @param {KeyboardEvent} event */
			dock.element.onkeydown = function (event) {
				if (event.keyCode !== 27) return;
				if (!dock.choices.hidden) {
					showScenery(false);
					dock.scenery.focus();
				} else if (on.sound) {
					flip('sound', showMixer);
					dock.sound.focus();
				}
			};
			dock.animal.onchange = dock.landscape.onchange = function () {
				mix();
				save();
			};

			dock.home.onclick = function () {
				BS.router.back('home');
			};

			BS.dom.setTitle('Á ferð');
			root.appendChild(dock.element);
			dock.toggle.focus();
			showMixer();
			mount();
			if (at.time === undefined) play(0);
			else seek(Number(at.time) || 0);

			scope.cleanup(function () {
				scene.destroy();
				window.clearTimeout(addressTimer);
			});
			return scope.destroy;
		}
	};
})(window, document);
