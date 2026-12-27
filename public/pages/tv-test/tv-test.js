// @ts-check
(function (window, document) {
	'use strict';

	// The global namespace is built up across many files and has no type.
	var BS = /** @type {any} */ (window).BS;

	BS.load('tv-test.html');

	/**
	 * @typedef {import('../../../scripts/shared-types').Show} Show
	 * @typedef {import('../../../scripts/shared-types').Episode} Episode
	 */

	var interludeMs = 8000;
	// How many episodes the interlude test goes round between.
	var episodeCount = 6;
	var soundTimeoutMs = 6000;
	// How many key presses are kept per kind of focus.
	var maxKeys = 30;
	// The Web Audio contexts, by kind (see playWebAudio).
	/** @type {Object<string, any>} */
	var audioContexts = {};

	/**
	 * Temporary page for chunk 1 of docs/tv-time-limit-plan.md, deleted in
	 * chunk 9. It finds out what only the TVs can answer: whether something
	 * can show over the video in fullscreen, how smoothly it moves, whether
	 * sound plays without a key press, and which key codes the remote sends.
	 */
	var page = {};
	BS.pages.tvTest = page;

	/**
	 * @param {HTMLElement} root
	 * @param {Show} show the show the interlude test plays
	 * @returns {() => void} cleanup, called when leaving the page
	 */
	page.render = function (root, show) {
		var view = BS.templates.clone('tv-test-page');
		var password = /** @type {HTMLInputElement} */ (view.refs.password);
		/** @type {Object<string, string>} */
		var results = {};
		/** @type {Object<string, string[]>} */
		var keys = {};
		var episodes = shortestEpisodes(show);
		var episodeIndex = 0;
		var interludes = 0;
		// When play() was called after an interlude, until playback runs.
		var playCalledAt = 0;
		// Which way the interlude goes: 'sound' loads the next episode at once
		// and plays the tones, 'quiet' leaves the tones out, and 'late' also
		// loads the next episode only after the interlude.
		var mode = 'sound';
		/** @type {?(() => void)} */
		var stopInterlude = null;
		var player = BS.components.player({
			onLevels: function () {},
			onEnded: runInterlude
		});

		/**
		 * Keeps a result, in place of an earlier one with the same name.
		 *
		 * @param {string} name
		 * @param {string} value
		 */
		function setResult(name, value) {
			var item;
			var key;
			results[name] = value;
			view.refs.sent.hidden = true;
			BS.dom.clear(view.refs.results);
			for (key in results) {
				if (Object.prototype.hasOwnProperty.call(results, key)) {
					item = document.createElement('li');
					item.textContent = key + ': ' + results[key];
					view.refs.results.appendChild(item);
				}
			}
		}

		/**
		 * @param {boolean} autoplay
		 */
		function loadEpisode(autoplay) {
			var episode = episodes[episodeIndex];
			player.load({
				src: BS.data.playlistUrl(episode.mediaId),
				poster: episode.img,
				autoplay: autoplay
			});
		}

		function runInterlude() {
			interludes += 1;
			episodeIndex = (episodeIndex + 1) % episodes.length;
			setResult('Fullur skíggi, tá ið partur endaði', fullscreenName());
			stopInterlude = startInterlude(player, function (fps) {
				stopInterlude = null;
				setResult('Millumspæl ' + interludes, fps);
				setResult('Fullur skíggi eftir millumspæl', fullscreenName());
				playCalledAt = Date.now();
				if (mode === 'late') {
					loadEpisode(true);
				} else {
					player.play();
				}
			});
			if (mode !== 'late') {
				loadEpisode(false);
			}
			if (mode !== 'sound') {
				return;
			}
			// Nobody has pressed anything for these two.
			playAudioElement(function (result) {
				setResult('audio av sær sjálvum', result);
				if (stopInterlude) {
					playWebAudio('self', function (webResult) {
						setResult('Web Audio av sær sjálvum', webResult);
					});
				}
			});
		}

		/**
		 * @param {Event} event
		 */
		function onPlaying(event) {
			if (event.target instanceof HTMLVideoElement && playCalledAt) {
				setResult(
					'Partur eftir millumspæl',
					'spælir eftir ' + (Date.now() - playCalledAt) + ' ms, ' + fullscreenName()
				);
				playCalledAt = 0;
			}
		}

		/**
		 * @param {KeyboardEvent} event
		 */
		function onKeyDown(event) {
			var focused = document.activeElement;
			var name = 'onnur';
			if (focused === password) {
				name = 'í teigi';
			} else if (!focused || focused === document.body) {
				name = 'uttan fokus';
			} else if (focused instanceof HTMLVideoElement) {
				name = 'video';
			}
			keys[name] = (keys[name] || []).concat(event.keyCode + (event.key ? '=' + event.key : ''));
			keys[name] = keys[name].slice(-maxKeys);
			setResult('Knappar, ' + name, keys[name].join(' '));
		}

		/**
		 * @param {string} startMode
		 */
		function start(startMode) {
			mode = startMode;
			setResult('Háttur', mode);
			if (stopInterlude) {
				stopInterlude();
				stopInterlude = null;
			}
			episodeIndex = 0;
			playCalledAt = 0;
			loadEpisode(true);
			player.focus();
			player.requestFullscreen();
		}

		view.refs.start.onclick = function () {
			start('sound');
		};
		view.refs.startQuiet.onclick = function () {
			start('quiet');
		};
		view.refs.startLate.onclick = function () {
			start('late');
		};
		view.refs.audio.onclick = function () {
			playAudioElement(function (result) {
				setResult('audio við knappi', result);
			});
		};
		view.refs.webAudio.onclick = function () {
			playWebAudio('button', function (result) {
				setResult('Web Audio við knappi', result);
			});
		};
		view.refs.keys.onclick = function () {
			view.refs.keys.blur();
		};
		// Some browsers type digits without saying which key was pressed.
		password.oninput = function () {
			setResult('Tekin í teigi', String(password.value.length));
		};
		view.refs.send.onclick = function () {
			BS.logError('TV-roynd:', describeResults(results));
			view.refs.sent.hidden = false;
		};
		document.addEventListener('keydown', onKeyDown, true);
		// Media events don't bubble, but they can be captured.
		player.element.addEventListener('playing', onPlaying, true);

		BS.dom.setTitle('TV-roynd');
		BS.dom.replace(view.refs.player, player.element);
		root.appendChild(view.fragment);
		view.refs.start.focus();

		return function () {
			document.removeEventListener('keydown', onKeyDown, true);
			if (stopInterlude) {
				stopInterlude();
			}
			player.destroy();
		};
	};

	/**
	 * The shortest episodes, so that several interludes fit in a few minutes.
	 *
	 * @param {Show} show
	 * @returns {Episode[]}
	 */
	function shortestEpisodes(show) {
		return show.episodes
			.filter(function (episode) {
				return !!episode.mediaId;
			})
			.sort(function (a, b) {
				return (a.durationSec || Infinity) - (b.durationSec || Infinity) || 0;
			})
			.slice(0, episodeCount);
	}

	/**
	 * @param {Object<string, string>} results
	 * @returns {string}
	 */
	function describeResults(results) {
		return Object.keys(results)
			.map(function (name) {
				return name + ': ' + results[name];
			})
			.join('; ');
	}

	/**
	 * What is in fullscreen, by its class.
	 *
	 * @returns {string}
	 */
	function fullscreenName() {
		// The prefixed properties have no types.
		var doc = /** @type {any} */ (document);
		var element =
			doc.fullscreenElement || doc.webkitFullscreenElement || doc.webkitCurrentFullScreenElement;
		return element ? 'ja (' + element.className + ')' : 'nei';
	}

	/**
	 * Shows the placeholder interlude over the video, and takes it away after
	 * interludeMs.
	 *
	 * @param {any} player the player component, which has no shared type
	 * @param {(fps: string) => void} onDone gets the measured frame rate
	 * @returns {() => void} stops the interlude without calling onDone
	 */
	function startInterlude(player, onDone) {
		var view = BS.templates.clone('tv-test-scene');
		var firstFrameAt = 0;
		var lastFrameAt = 0;
		var longestFrame = 0;
		var frames = 0;
		var shownSecond = 0;
		var frameRequest = 0;
		var timer = 0;
		var scale;

		/**
		 * @returns {string} frames per second so far, with the longest frame
		 */
		function describeFps() {
			var elapsed = lastFrameAt - firstFrameAt;
			return (
				(elapsed > 0 ? ((frames * 1000) / elapsed).toFixed(1) : '0') +
				' fps, longsta ' +
				Math.round(longestFrame) +
				' ms'
			);
		}

		/**
		 * @param {number} now
		 */
		function onFrame(now) {
			var progress;
			var second;
			if (!firstFrameAt) {
				firstFrameAt = now;
				view.refs.dusk.classList.add('tv-test-dusk-shown');
			} else {
				frames += 1;
				longestFrame = Math.max(longestFrame, now - lastFrameAt);
			}
			lastFrameAt = now;
			progress = Math.min((now - firstFrameAt) / interludeMs, 1);
			moveTo(view.refs.sun, 700, 60 + 260 * progress);
			moveTo(view.refs.islets, -400 * progress, 340);
			moveTo(view.refs.animal, 120 + 560 * progress, 290 - 180 * Math.sin(Math.PI * progress));
			second = Math.floor((now - firstFrameAt) / 1000);
			if (second !== shownSecond) {
				shownSecond = second;
				view.refs.fps.textContent = describeFps();
			}
			frameRequest = window.requestAnimationFrame(onFrame);
		}

		function stop() {
			window.cancelAnimationFrame(frameRequest);
			window.clearTimeout(timer);
			player.hideOverlay();
		}

		player.showOverlay(view.element);
		scale = Math.min(view.element.clientWidth / 960, view.element.clientHeight / 540);
		view.refs.stage.style.transform =
			'translate(' +
			(view.element.clientWidth - 960 * scale) / 2 +
			'px, ' +
			(view.element.clientHeight - 540 * scale) / 2 +
			'px) scale(' +
			scale +
			')';
		frameRequest = window.requestAnimationFrame(onFrame);
		// A timer, not the frame loop, so that it ends however slow that is.
		timer = window.setTimeout(function () {
			stop();
			onDone(describeFps());
		}, interludeMs);
		return stop;
	}

	/**
	 * @param {HTMLElement} layer
	 * @param {number} x
	 * @param {number} y
	 */
	function moveTo(layer, x, y) {
		layer.style.transform = 'translate3d(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px, 0)';
	}

	/**
	 * Waits for one answer: the first call to the returned function, or none
	 * within soundTimeoutMs.
	 *
	 * @param {(result: string) => void} callback
	 * @param {() => string} describeState what to say if nothing happened
	 * @returns {(result: string) => void}
	 */
	function once(callback, describeState) {
		var done = false;
		var timer = window.setTimeout(function () {
			finish('einki hendi, ' + describeState());
		}, soundTimeoutMs);

		/**
		 * @param {string} result
		 */
		function finish(result) {
			if (!done) {
				done = true;
				window.clearTimeout(timer);
				callback(result);
			}
		}
		return finish;
	}

	/**
	 * Plays a soft tone (440 Hz) from a file, the way recorded sounds would.
	 *
	 * @param {(result: string) => void} callback
	 */
	function playAudioElement(callback) {
		var audio = document.createElement('audio');
		var finish = once(callback, function () {
			return 'readyState ' + audio.readyState + ', ' + audio.currentTime.toFixed(1) + ' s';
		});
		/** @type {unknown} */
		var result;
		audio.onended = function () {
			finish('spældi');
		};
		audio.onerror = function () {
			finish('feilur ' + (audio.error ? audio.error.code : ''));
		};
		audio.src = '/pages/tv-test/tone.m4a';
		try {
			// Newer browsers return a promise, the LG's returns nothing.
			result = audio.play();
			if (result && typeof (/** @type {any} */ (result).then) === 'function') {
				/** @type {Promise<void>} */ (result).then(null, function (error) {
					finish('noktað ' + (error && error.name));
				});
			}
		} catch (error) {
			finish('feilur ' + String(error));
		}
	}

	/**
	 * Plays a soft, higher tone (660 Hz) made with Web Audio.
	 *
	 * @param {string} kind the audio context to use: one per kind, because a
	 *   context a key press unlocked says nothing about sound played without
	 *   one, and Chrome 38 allows only a few contexts and can't close them
	 * @param {(result: string) => void} callback
	 */
	function playWebAudio(kind, callback) {
		// The prefixed constructor has no type.
		var AudioContextClass =
			/** @type {any} */ (window).AudioContext || /** @type {any} */ (window).webkitAudioContext;
		/** @type {any} */
		var context;
		var oscillator;
		var gain;
		var start;
		var finish = once(callback, function () {
			return 'state ' + context.state + ', ' + context.currentTime.toFixed(1) + ' s';
		});
		if (!AudioContextClass) {
			finish('finst ikki');
			return;
		}
		try {
			context = audioContexts[kind] = audioContexts[kind] || new AudioContextClass();
			oscillator = context.createOscillator();
			gain = context.createGain();
			start = context.currentTime + 0.1;
			oscillator.frequency.value = 660;
			gain.gain.setValueAtTime(0, start);
			gain.gain.linearRampToValueAtTime(0.2, start + 0.3);
			gain.gain.setValueAtTime(0.2, start + 1);
			gain.gain.linearRampToValueAtTime(0, start + 1.5);
			oscillator.connect(gain);
			gain.connect(context.destination);
			oscillator.onended = function () {
				finish('spældi');
			};
			oscillator.start(start);
			oscillator.stop(start + 1.5);
		} catch (error) {
			finish('feilur ' + String(error));
		}
	}
})(window, document);
