// @ts-check
/**
 * @typedef {{levels:QualityLevel[],currentLevel:number, startLoad:()=>void, recoverMediaError:()=>void,
 * swapAudioCodec:()=>void,loadSource:(src:string)=>void,attachMedia:(video:HTMLVideoElement)=>void,
 * destroy:()=>void,on:(name:string,callback:(name:string,data:HlsEvent)=>void)=>void}} HlsInstance
 * @typedef {{fatal?:boolean,type?:string,details?:string,level?:number}} HlsEvent
 * @typedef {{new (config:Record<string,number|boolean>):HlsInstance,version:string,isSupported:()=>boolean,
 * Events:{MANIFEST_PARSED:string,LEVEL_SWITCHED:string,ERROR:string}}} HlsConstructor
 * @typedef {Pick<Parameters<PlayerFactory>[0],'onLevels'|'onTime'|'onEnded'> & {
 * onStart:()=>void,onFailure:()=>void,onUnsupported:()=>void,showControls:()=>void}} StreamCallbacks
 * @typedef {Pick<ReturnType<PlayerFactory>,'load'|'play'|'setLevel'|'destroy'>} VideoStream
 */
(function (window) {
	'use strict';

	/** @type {PlayerBS} */
	var BS = window.BS;
	var maxRecoveries = 3;
	var recoveryTimeoutMs = 20000;

	// One instance per source. Late events from an earlier episode must
	// never resume playback, change the quality menu or skip an episode.
	BS.playback.stream = function (video, callbacks) {
		/** @type {HlsConstructor|undefined} */
		var Hls = /** @type {Window & {Hls?:HlsConstructor}} */ (window).Hls;
		var hls =
			Hls && Hls.isSupported()
				? new Hls({
						enableWorker: false,
						// Samsung runs out of buffer space with the default 60 MB.
						maxBufferLength: 30,
						maxMaxBufferLength: 30,
						maxBufferSize: 20 * 1000 * 1000
					})
				: null;
		var scope = BS.createScope();
		var monitor = BS.playback.monitor(video, hls);
		var stopped = false;
		var ready = false;
		var playWhenReady = false;
		var recovering = false;
		var attempts = 0;
		var recoveryStartedAt = 0;
		var checkRecovery = scope.timer(function () {
			if (recovering) fail('Video recovery timed out.', monitor.describe());
		});

		/** @param {string} message @param {unknown} details */
		function fail(message, details) {
			if (stopped) return;
			BS.logError(message, details);
			callbacks.onFailure();
		}

		/** @param {unknown} error */
		function playFailed(error) {
			if (stopped) return;
			// A direct link may need OK on the native controls.
			if (
				error &&
				typeof error === 'object' &&
				'name' in error &&
				error.name === 'NotAllowedError'
			) {
				BS.logEvent('Autoplay needs a user gesture.');
				callbacks.showControls();
				return;
			}
			fail('Could not start media playback.', error);
		}

		function start() {
			if (!playWhenReady || !ready || stopped) return;
			try {
				BS.playback.catchRejection(video.play(), playFailed);
			} catch (error) {
				playFailed(error);
				return;
			}
			callbacks.onStart();
		}

		function onReady() {
			if (stopped) return;
			ready = true;
			if (hls) callbacks.onLevels(hls.levels || []);
			start();
		}

		// The media element and hls.js can report the same failing stream.
		// All automatic recovery shares one budget, reset only by a new load.
		/** @param {string} type @param {string} details @param {string} src */
		function recover(type, details, src) {
			if (stopped) return;
			if (!hls || attempts >= maxRecoveries || (type !== 'mediaError' && type !== 'networkError')) {
				fail('Video error.', details);
				return;
			}
			attempts++;
			recovering = true;
			recoveryStartedAt = Date.now();
			checkRecovery(recoveryTimeoutMs);
			BS.logError('Video error, recovering (attempt ' + attempts + ').', details);
			try {
				if (type === 'networkError') {
					// startLoad needs a parsed manifest to resume.
					if (ready) hls.startLoad();
					else hls.loadSource(src);
				} else {
					// Reattaching pauses the video. Try the other AAC codec on repeat.
					video.oncanplay = function () {
						video.oncanplay = null;
						if (recovering) start();
					};
					if (attempts > 1) hls.swapAudioCodec();
					hls.recoverMediaError();
				}
			} catch (error) {
				fail('Could not recover video.', error);
			}
		}

		video.onended = function () {
			// Tizen can report an ending during a decode failure.
			if (stopped) return;
			if (recovering || (isFinite(video.duration) && video.duration - video.currentTime >= 10)) {
				BS.logError('Video stopped before the end, not moving on.', monitor.describe());
				if (!recovering) callbacks.onFailure();
				return;
			}
			callbacks.onEnded();
		};
		video.onplaying = function (event) {
			monitor.note(event);
			callbacks.showControls();
			if (recovering) {
				BS.logError(
					'Recovered from video error.',
					'after ' +
						((Date.now() - recoveryStartedAt) / 1000).toFixed(1) +
						's and ' +
						attempts +
						' attempts, ' +
						monitor.describe()
				);
				recovering = false;
			}
		};
		video.onpause = function (event) {
			monitor.note(event);
			callbacks.showControls();
		};
		video.onwaiting = monitor.note;
		video.onseeking = monitor.note;
		video.onstalled = monitor.note;
		video.ontimeupdate = function () {
			if (callbacks.onTime) callbacks.onTime(video.currentTime, video.duration);
		};

		return {
			load: function (source) {
				BS.logEvent('Load ' + source.src);
				playWhenReady = source.autoplay !== false;
				video.autoplay = playWhenReady;
				video.onerror = function () {
					recover('mediaError', monitor.describe(), source.src);
				};
				if (Hls && hls) {
					BS.setErrorContext('player', 'hls.js ' + Hls.version);
					hls.on(Hls.Events.MANIFEST_PARSED, onReady);
					hls.on(Hls.Events.LEVEL_SWITCHED, function (name, data) {
						if (!stopped && data.level !== undefined) monitor.switched(data.level);
					});
					hls.on(Hls.Events.ERROR, function (name, data) {
						if (stopped || !data) return;
						var details = 'hls.js ' + data.type + ' ' + data.details;
						if (data.fatal) recover(data.type || '', details, source.src);
						else BS.logEvent(details);
					});
					hls.loadSource(source.src);
					if (!stopped) hls.attachMedia(video);
				} else if (video.canPlayType('application/vnd.apple.mpegURL')) {
					BS.setErrorContext('player', 'native HLS');
					video.onloadedmetadata = onReady;
					video.src = source.src;
				} else {
					BS.setErrorContext('player', 'none');
					callbacks.onUnsupported();
				}
			},
			play: function () {
				playWhenReady = true;
				video.autoplay = true;
				start();
			},
			setLevel: function (index) {
				if (hls) {
					monitor.picked(index);
					hls.currentLevel = index;
				}
			},
			destroy: function () {
				stopped = true;
				scope.destroy();
				monitor.destroy();
				video.onloadedmetadata = null;
				video.oncanplay = null;
				video.onended = null;
				video.onerror = null;
				video.onplaying = null;
				video.onpause = null;
				video.onwaiting = null;
				video.onseeking = null;
				video.onstalled = null;
				video.ontimeupdate = null;
				if (hls) hls.destroy();
				video.pause();
				video.removeAttribute('src');
			}
		};
	};
})(window);
