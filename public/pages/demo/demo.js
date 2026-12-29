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
	var storageKey = /** @type {const} */ ('scenes:demo');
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
			BS.definitions.demoVolumes.map(function (value) {
				return h.option({ value: value, selected: value === '1' }, Number(value) * 100, ' %');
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
	/** @param {StoredValues['scenes:demo']} stored */
	function controls(stored) {
		var playing = BS.state(false);
		var choosing = BS.state(false);
		var scenery = BS.state(false);
		var more = BS.state(false);
		var shortCount = BS.state(window.innerWidth <= 460);
		var on = {
			guides: BS.state(stored.guides),
			cues: BS.state(stored.cues),
			muted: BS.state(stored.muted),
			sound: BS.state(stored.sound)
		};
		/** @type {State<Array<{from:number,to:number,label:string}>>} */
		var stretches = BS.state([]);
		/** @type {State<Array<{id:string,time:number,label:string}>>} */
		var moments = BS.state([]);
		var dock = {};
		dock.playing = playing;
		dock.choosing = choosing;
		dock.sceneryOpen = scenery;
		dock.moreOpen = more;
		dock.shortCount = shortCount;
		dock.on = on;
		dock.stretches = stretches;
		dock.moments = moments;
		dock.stage = h.div({ className: 'demo-stage' });
		var saveFailed = BS.state(false);
		dock.saveFailed = saveFailed;
		dock.hint = h.span(
			{
				className: 'demo-hint',
				hidden: function () {
					return !choosing.val && !saveFailed.val;
				}
			},
			function () {
				return choosing.val
					? 'Vel tíð við pílatastunum. Trýst á OK.'
					: 'Tað bar ikki til at goyma.';
			}
		);
		dock.progress = h.span({ className: 'demo-progress' });
		dock.steps = h.span(
			{ className: 'demo-steps' },
			BS.each(
				stretches,
				function (step) {
					return step.label || (step.from === 0 ? 'arrival' : 'bedtime');
				},
				function (step) {
					var element = h.span(
						{ className: 'demo-step' },
						h.span({ className: 'demo-step-number' }, step.val.label)
					);
					BS.dom.onRemove(
						element,
						step.subscribe(function (value) {
							element.style.flexGrow = String(value.to - value.from);
						})
					);
					return element;
				}
			)
		);
		dock.markers = h.span({
			className: 'demo-markers',
			hidden: function () {
				return !on.cues.val;
			}
		});
		dock.head = h.span({ className: 'demo-head' });
		dock.track = h.button(
			{
				className: BS.dom.litClass(choosing, 'button demo-track'),
				title: 'Vel tíð við pílatastunum',
				'aria-label': 'Tíðarlinja',
				'aria-pressed': choosing
			},
			h.span({ className: 'demo-rail' }, dock.progress, dock.steps, dock.markers, dock.head)
		);

		dock.home = h.iconButton('back', 'Forsíða');
		dock.scene = h.select(
			{ className: 'select', 'aria-label': 'Søga' },
			BS.stories().map(function (story) {
				return h.option({ value: story.id }, story.title);
			})
		);
		dock.total = h.select({ className: 'select', 'aria-label': 'Partar' });
		var singular = BS.derive(function () {
			return shortCount.val ? '' : ' partur';
		});
		var plural = BS.derive(function () {
			return shortCount.val ? '' : ' partar';
		});
		for (var i = 1; i <= 14; i += 1) {
			dock.total.appendChild(
				h.option({ value: String(i), selected: i === 3 }, i, i === 1 ? singular : plural)
			);
		}

		dock.previous = h.button(
			{ className: 'button button-icon', title: 'Ein mynd aftur', 'aria-label': 'Ein mynd aftur' },
			h.icon('frame', 'demo-previous')
		);
		var toggleLabel = BS.derive(function () {
			return playing.val ? 'Steðga' : 'Spæl';
		});
		dock.toggle = h.button(
			{
				className: 'button button-icon demo-toggle',
				title: toggleLabel,
				'aria-label': toggleLabel
			},
			h.span(
				{
					hidden: function () {
						return !playing.val;
					}
				},
				h.icon('pause')
			),
			h.span({ hidden: playing }, h.icon('play'))
		);
		dock.next = h.iconButton('frame', 'Ein mynd fram');
		dock.repeat = h.iconButton('replay', 'Vís stigið aftur');
		dock.current = h.span({ className: 'demo-time-current' });
		dock.length = h.span();
		dock.beat = h.select(
			{ className: 'select demo-beat', 'aria-label': 'Vel løtu' },
			h.option({ value: '' }, 'Vel løtu'),
			BS.each(
				moments,
				function (moment) {
					return moment.id;
				},
				function (moment) {
					return h.option(
						{
							value: function () {
								return String(moment.val.time);
							}
						},
						function () {
							return moment.val.label;
						}
					);
				}
			)
		);
		dock.speed = h.select(
			{ className: 'select demo-speed', 'aria-label': 'Ferð' },
			BS.definitions.demoSpeeds.map(function (value) {
				return h.option({ value: value }, value.replace('.', ',') + '×');
			})
		);
		var transport = h.div(
			{ className: 'demo-group demo-transport' },
			dock.previous,
			dock.toggle,
			dock.next,
			dock.repeat,
			h.span({ className: 'demo-time' }, dock.current, ' / ', dock.length)
		);
		// On narrow screens Meira reveals the tools. On TVs they are
		// already in the dock and Meira just reveals the benchmark.
		/** @param {string} target */
		function moreButton(target) {
			return h.button(
				{
					className: BS.dom.litClass(more, 'button button-icon demo-more'),
					title: 'Meira',
					'aria-label': 'Meira',
					'aria-expanded': more,
					'aria-controls': target
				},
				h.icon('more')
			);
		}
		dock.more = moreButton('demo-tools');
		dock.extra = moreButton('demo-benchmark');
		dock.scenery = h.button(
			{
				className: BS.dom.litClass(scenery, 'button button-icon'),
				title: 'Lendi',
				'aria-label': 'Lendi',
				'aria-expanded': scenery,
				'aria-controls': 'demo-scenery'
			},
			h.icon('scenery')
		);
		dock.guides = h.button(
			{
				className: BS.dom.litClass(on.guides, 'button button-icon'),
				'aria-pressed': on.guides,
				title: 'Hjálparlinjur',
				'aria-label': 'Hjálparlinjur'
			},
			h.icon('guides')
		);
		var soundLabel = BS.derive(function () {
			return on.muted.val ? 'Einki ljóð' : 'Ljóð';
		});
		dock.sound = h.button(
			{
				className: BS.dom.litClass(on.sound, 'button button-icon'),
				title: soundLabel,
				'aria-label': soundLabel,
				'aria-expanded': on.sound,
				'aria-controls': 'demo-mix'
			},
			h.span({ hidden: on.muted }, h.icon('sound')),
			h.span(
				{
					hidden: function () {
						return !on.muted.val;
					}
				},
				h.icon('muted')
			)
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
			{
				className: 'demo-panel demo-scenery',
				id: 'demo-scenery',
				hidden: function () {
					return !scenery.val;
				}
			},
			level('Bakgrund', dock.background),
			level('Blómur', dock.flowers)
		);
		dock.animal = volumeSelect();
		dock.landscape = volumeSelect();
		dock.cues = h.button(
			{ className: BS.dom.litClass(on.cues), 'aria-pressed': on.cues },
			'Ljóðmerki'
		);
		dock.mute = h.button({ className: 'button' }, function () {
			return on.muted.val ? 'Tendra ljóðið' : 'Sløkk ljóðið';
		});
		dock.mixer = h.div(
			{
				className: 'demo-panel',
				id: 'demo-mix',
				hidden: function () {
					return !on.sound.val;
				}
			},
			level('Dýr', dock.animal),
			level('Umhvørvi', dock.landscape),
			dock.cues,
			dock.mute
		);
		dock.benchmark = h.button(
			{ className: 'button demo-run', id: 'demo-benchmark' },
			'Royn allar søgur · FPS'
		);
		var tools = h.div(
			{ className: 'demo-group demo-tools', id: 'demo-tools' },
			dock.beat,
			dock.speed,
			dock.scenery,
			dock.guides,
			dock.sound,
			dock.extra,
			dock.benchmark,
			dock.choices,
			dock.mixer
		);
		var bar = h.div(
			{ className: 'demo-bar' },
			h.div({ className: 'demo-group demo-story' }, dock.home, dock.scene, dock.total),
			transport,
			dock.more,
			tools
		);
		dock.element = h.div(
			{ className: 'demo' },
			dock.stage,
			h.div({ className: 'demo-dock' }, dock.hint, dock.track, bar)
		);
		return dock;
	}

	BS.pages.demo = {
		/**
		 * The scenes on their own, to watch, stop and step through (see
		 * docs/scene-animation.md).
		 *
		 * @param {HTMLElement} root
		 * @param {DemoParams} at
		 *   The frame the address names. With a time the trip opens paused
		 *   there, and without one it plays from the beginning.
		 */
		render: function (root, at) {
			var scope = BS.createScope();
			document.documentElement.classList.add('demo-open');
			scope.cleanup(function () {
				document.documentElement.classList.remove('demo-open');
			});
			var stored = BS.storage.read(storageKey);
			var dock = controls(stored);
			scope.listen(window, 'resize', function () {
				dock.shortCount.val = window.innerWidth <= 460;
			});
			var on = dock.on;
			var playing = dock.playing;
			var choosing = dock.choosing;
			var position = 0;
			// Where a reload opens: the last time the trip stood still.
			var paused = 0;

			/** @type {number | undefined} */
			var until;
			var dragging = false;
			var scheduleAddress = scope.timer(writeAddress);

			if (at.scene !== undefined) pick(dock.scene, at.scene);
			if (at.background !== undefined) pick(dock.background, at.background);
			if (at.flowers !== undefined) pick(dock.flowers, at.flowers);
			if (at.total !== undefined) pick(dock.total, at.total);
			levels.forEach(function (name) {
				dock[name].value = stored[name];
			});
			var scene = create();
			/** @type {(() => void)|undefined} */
			var stopBenchmark;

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

				var stretches = [{ from: 0, to: timeline.start(0), label: '' }];
				for (var i = 0; i < total; i += 1) {
					stretches.push({
						from: timeline.start(i),
						to: i + 1 < total ? timeline.start(i + 1) : timeline.bedtime,
						label: String(i + 1)
					});
				}
				stretches.push({ from: timeline.bedtime, to: timeline.duration, label: '' });

				dock.stretches.val = stretches;
				var moments = [{ id: 'start', label: 'Byrjan', time: 0 }];
				stretches.forEach(function (stretch) {
					if (!stretch.label) return;
					scene.beats.forEach(function (beat, index) {
						moments.push({
							id: stretch.label + '/' + index,
							label: stretch.label + ' · ' + beat.label,
							time: stretch.from + beat.time
						});
					});
				});
				moments.push(
					{ id: 'bedtime', label: 'Sovnar', time: timeline.bedtime },
					{ id: 'end', label: 'Sovnað', time: timeline.duration }
				);
				dock.moments.val = moments;
				BS.dom.clear(dock.markers);
				showMarkers();
			}

			function showMarkers() {
				if (!on.cues.val || dock.markers.firstChild) return;
				scene.cueTimes().forEach(function (time) {
					var mark = h.span({ className: 'demo-cue' });
					mark.style.left = (100 * time) / scene.timeline.duration + '%';
					dock.markers.appendChild(mark);
				});
			}

			// Playing, stopping and moving in time.

			/** @param {number} time */
			function update(time) {
				var duration = scene.timeline.duration;
				var progress = time / duration;
				// The time readout only needs millisecond precision when paused.
				if (
					!playing.val ||
					Math.floor(position / 100) !== Math.floor(time / 100) ||
					time === duration ||
					time === until
				) {
					dock.current.textContent = clock(time);
				}
				position = time;
				dock.progress.style.transform = 'scaleX(' + progress + ')';
				dock.head.style.transform = 'translateX(' + 100 * progress + '%)';
				if (time === duration || time === until) playing.val = false;
			}

			/** @param {number} time @param {number=} end */
			function play(time, end) {
				until = end;
				dock.beat.value = '';
				dock.current.textContent = clock(time);
				playing.val = true;
				scene.playFrom(time, Number(dock.speed.value), update, until);
			}

			/** @param {number} time */
			function seek(time) {
				time = Math.max(0, Math.min(scene.timeline.duration, time));
				playing.val = false;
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
				scheduleAddress(addressMs);
			}

			function writeAddress() {
				/** @type {DemoParams} */
				var frame = {
					scene: dock.scene.value,
					total: dock.total.value,
					time: String(Math.round(paused))
				};
				if (dock.background.selectedIndex) frame.background = dock.background.value;
				if (dock.flowers.selectedIndex) frame.flowers = dock.flowers.value;
				BS.router.go('demo', frame, { replace: true, render: false });
			}

			/**
			 * Keeps how the dock is set up, for every frame and the next visit.
			 */
			function save() {
				var settings = {
					speed: BS.definitions.demoSpeeds[dock.speed.selectedIndex],
					animal: BS.definitions.demoVolumes[dock.animal.selectedIndex],
					landscape: BS.definitions.demoVolumes[dock.landscape.selectedIndex],
					guides: on.guides.val,
					sound: on.sound.val,
					cues: on.cues.val,
					muted: on.muted.val
				};
				dock.saveFailed.val = !BS.storage.write(storageKey, settings);
			}

			/** @param {State<boolean>} flag */
			function flip(flag) {
				flag.val = !flag.val;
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
				if (playing.val) {
					play(position, until);
					remember();
				} else seek(position);
			};
			dock.toggle.onclick = function () {
				if (playing.val) seek(position);
				else play(position === scene.timeline.duration ? 0 : position);
			};
			dock.previous.onclick = function () {
				seek(position - frameMs);
			};
			dock.next.onclick = function () {
				seek(position + frameMs);
			};
			dock.repeat.onclick = function () {
				var stretches = dock.stretches.val;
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
				if (playing.val) play(position, until);
				save();
			};

			// The timeline. OK enters and leaves it, so that the arrows can
			// also navigate the TV.

			/** @param {number} x */
			function scrub(x) {
				var box = dock.track.getBoundingClientRect();
				seek((scene.timeline.duration * (x - box.left)) / box.width);
			}

			/** @param {MouseEvent} event */
			dock.track.onclick = function (event) {
				// A click without a pointer is OK or Enter.
				if (!event.detail) {
					if (!choosing.val) seek(position);
					choosing.val = !choosing.val;
				}
			};
			dock.track.onblur = function () {
				choosing.val = false;
			};

			/** @param {KeyboardEvent} event */
			dock.track.onkeydown = function (event) {
				if (!choosing.val) return;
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
				scene.guides(on.guides.val);
			}

			function volumes() {
				return {
					animal_volume: on.muted.val ? 0 : Number(dock.animal.value),
					landscape_volume: on.muted.val ? 0 : Number(dock.landscape.value)
				};
			}

			function mix() {
				var levels = volumes();
				scene.mix(levels.animal_volume, levels.landscape_volume);
			}

			function returnToDemo() {
				if (!stopBenchmark) return;
				stopBenchmark();
				stopBenchmark = undefined;
				dock.element.classList.remove('demo-testing');
				BS.dom.clear(dock.stage);
				scene = create();
				mount();
				if (playing.val) play(position, until);
				else scene.seek(position);
				(dock.more.offsetWidth ? dock.more : dock.extra).focus();
			}

			dock.benchmark.onclick = function () {
				// Only one Pixi stage at a time, including on low-memory TVs.
				dock.moreOpen.val = false;
				release();
				scene.destroy();
				BS.dom.clear(dock.stage);
				dock.element.classList.add('demo-testing');
				stopBenchmark = BS.sceneBenchmark(dock.stage, volumes(), returnToDemo);
			};

			dock.more.onclick = function () {
				dock.moreOpen.val = !dock.moreOpen.val;
			};
			dock.extra.onclick = function () {
				dock.moreOpen.val = !dock.moreOpen.val;
				if (dock.moreOpen.val) dock.benchmark.focus();
			};
			dock.scenery.onclick = function () {
				dock.sceneryOpen.val = !dock.sceneryOpen.val;
			};
			dock.guides.onclick = function () {
				flip(on.guides);
				showGuides();
			};
			dock.cues.onclick = function () {
				flip(on.cues);
				showMarkers();
			};
			dock.mute.onclick = function () {
				flip(on.muted);
				mix();
			};
			dock.sound.onclick = function () {
				if (dock.extra.offsetWidth) dock.moreOpen.val = false;
				flip(on.sound);
			};
			// The panel stays open while its sound is tried out. A keyboard
			// can also close it from inside.
			/** @param {KeyboardEvent} event */
			dock.element.onkeydown = function (event) {
				if (event.keyCode !== 27) return;
				if (stopBenchmark) {
					returnToDemo();
					return;
				}
				if (dock.extra.offsetWidth && dock.moreOpen.val) {
					dock.moreOpen.val = false;
					dock.extra.focus();
					return;
				}
				if (dock.more.offsetWidth && !dock.moreOpen.val) return;
				if (dock.sceneryOpen.val) {
					dock.sceneryOpen.val = false;
					dock.scenery.focus();
				} else if (on.sound.val) {
					flip(on.sound);
					dock.sound.focus();
				} else if (dock.moreOpen.val) {
					dock.moreOpen.val = false;
					dock.more.focus();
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

			mount();
			if (at.time === undefined) play(0);
			else seek(Number(at.time) || 0);

			scope.cleanup(function () {
				if (stopBenchmark) stopBenchmark();
				else scene.destroy();
			});
			return scope.destroy;
		}
	};
})(window, document);
