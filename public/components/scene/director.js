// @ts-check
/**
 * @typedef {{origin:ScenePoint, joint:ScenePoint, eye:ScenePoint, contact:ScenePoint, hind?:ScenePoint}} SceneAnchors
 * @typedef {{label:string, time:number}} SceneBeat
 * @typedef {{anchorX:number,ground:number,screenY:number,scale:number,letters:ScenePoint}} SceneBed
 * @typedef {{title:string, night:string, asleepText:string, timing:SceneTiming, beats:SceneBeat[],
 *   build:(total:number,stage:PixiStage,scenery:Scenery)=>SceneStory}} SceneDefinition
 * @typedef {{
 *   bed: SceneBed,
 *   ground: (done:number)=>number,
 *   anchors: ()=>SceneAnchors,
 *   cues: SceneCues,
 *   place: (done:number,action:SceneFrame['action'])=>void,
 *   arrive: (done:number,progress:number)=>void,
 *   step: (done:number,time:number)=>void,
 *   rest: (done:number,progress:number)=>void,
 *   settle: (progress:number)=>void
 * }} SceneStory
 * @typedef {(frame:SceneFrame, position:number, age:number, peek:number, darkness:number, guides:boolean)=>string} SceneDraw
 */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;

	// Playback and scrubbing both visit an absolute time. The story poses its
	// cast first, then dependent movements (e.g. a visitor perched on a nose)
	// can use the current transforms. Render only after all parts have moved.
	BS.scene.direct = function (stage, definition, story, timeline, total) {
		var timing = definition.timing;
		var overlay = BS.scene.overlays(stage, story.bed);
		var lastAction = '',
			lastDone = -1;

		return function (frame, position, age, peek, darkness, guides) {
			var action = frame.action,
				time = frame.time,
				done = frame.done;
			var settled = action === 'settle' ? time / timeline.settle : 0;
			var asleep = settled === 1;
			var caption = asleep
				? definition.asleepText
				: action === 'rest' && total - done === 1
					? 'Seinasti parturin'
					: '';
			// The picture can hold twelve objects. During a longer playlist,
			// a new one enters as one leaves. Keep the exact count beside it.
			var left = total - done;
			if (action === 'rest' && left > BS.scene.maxSteps) {
				caption = left + (left % 10 === 1 && left % 100 !== 11 ? ' partur eftir' : ' partar eftir');
			}
			if (lastAction !== action || done !== lastDone) {
				stage.focus(0, 0, 1);
				story.place(done, action);
				lastAction = action;
				lastDone = done;
			}
			if (action === 'arrive') {
				story.arrive(done, m.between(time, timeline.opening, timeline.arrive));
			} else if (action === 'step') {
				story.step(done, time);
			} else if (action === 'rest') {
				story.rest(done, time / (done === total ? timing.home : timing.rest));
			} else if (action === 'settle') {
				var bed = story.bed;
				var zoom = m.ease(m.part(settled, 0, 0.88));
				stage.focus(
					bed.anchorX,
					bed.ground,
					1 + (bed.scale - 1) * zoom,
					bed.ground + (bed.screenY - bed.ground) * zoom
				);
				story.settle(settled);
			}

			var seconds = (position + age) / 1000;
			var day = (done + (action === 'step' ? m.ease(time / timing.step) : 0)) / total;
			var phase = (age % BS.scene.breathMs) / BS.scene.breathMs;
			var blink = seconds % 5.8;
			/** @type {SceneMoment} */
			var moment = {
				frame: frame,
				seconds: seconds,
				day: day,
				night: m.ease(m.part(day, 0.53, 0.47)),
				settled: settled,
				sleepPhase: phase,
				peek: peek,
				shut: (settled > 0.26 && settled < 0.41) || settled > 0.63,
				breath: asleep
					? m.pulse(phase, 0, 0.39, 0.85)
					: 0.34 * m.pulse((seconds % 3) / 3, 0, 0.45, 1) * (1 - settled),
				blink: m.pulse(blink, 0.79, 0.88, 1.03) + m.pulse(blink, 4.07, 4.16, 4.27)
			};
			stage.root.emit('pose', moment);
			overlay(
				moment,
				caption,
				guides ? story.anchors() : undefined,
				guides ? story.ground(done) : 0,
				darkness
			);
			stage.app.render();
			return caption;
		};
	};
})(window);
