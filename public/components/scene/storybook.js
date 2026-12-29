// @ts-check
/**
 * @typedef {(stage:PixiStage,parent:PIXI.Container,x:number,y:number,size:number,lidColour?:string)=>
 * {eye:PIXI.Container, blink:(amount:number)=>void, look:(x:number,y:number)=>void}} DrawEye
 * @typedef {(stage:PixiStage, body:PIXI.Container,head:PIXI.Container,eye:PIXI.Container,
 *    contact:PIXI.Container, hind?:PIXI.Container)=>()=>SceneAnchors} LocateCast
 * @typedef {(stage:PixiStage,total:number,first:number,last:number,
 *    draw:(parent:PIXI.Container)=>void)=>{home:PIXI.Container,
 *    place:(done:number,progress:number)=>PIXI.Container, x:(done:number)=>number}} MarkerTrail
 */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;

	// A wet highlight stays on the pupil when the animal looks around.
	// The closed lid has its own silhouette, even at the smallest trip size.
	BS.scene.drawEye = function (stage, parent, x, y, size, lidColour) {
		var squeeze = 0;
		var eye = stage.group(parent, x, y, 'eye');
		eye.scale.set(size);
		var lids = stage.frames(eye, [
			stage.detail(31, 32, 15, 16, function (b) {
				b.dot(0, 0, 13.4, 14, '#422c3b');
				b.dot(0, 0.9, 11.6, 12, '#fff9e0');
			}),
			stage.detail(31, 32, 15, 16, function (b) {
				b.path('M-13-3Q-3 10 13-3Q3 15-13-3', '#382436', '#382436', 2.6);
				b.path('M-12-3l-2-2', null, '#382436', 2.5);
				if (lidColour) b.path('M-12-3Q-1 10 12-3', null, lidColour, 2.4);
			})
		]);
		lids.name = 'eyelids';
		var pupil = stage.sprite(
			eye,
			stage.detail(24, 25, 12, 12, function (b) {
				b.dot(0, 0, 9.9, 10.7, b.wash(-10, 11, ['#25172d', '#482437', '#9c543a']));
				b.dot(0, -1, 8.6, 8.9, '#21192e');
				b.dot(3.5, -5, 3.6, 3.6, '#fff');
				b.dot(-4.1, 4, 1.7, 1.7, '#ffe1a5');
			}),
			1,
			0
		);
		stage.root.on('pose', function (/** @type {SceneMoment} */ a) {
			var blink = Math.max(squeeze, a.blink);
			var shut = a.peek < 0.12 && (a.shut || blink > 0.79);
			lids.gotoAndStop(shut ? 1 : 0);
			pupil.visible = !shut;
			eye.scale.y = size * (shut ? 1 : a.peek > 0 ? 0.55 + 0.45 * a.peek : 1 - 0.85 * blink);
		});
		return {
			eye: eye,
			blink: function (amount) {
				squeeze = amount;
			},
			look: function (dx, dy) {
				pupil.position.set(1.65 * dx, 1.5 * dy);
			}
		};
	};

	// Let the demo measure actual joints, including nested rotations.
	BS.scene.locateCast = function (stage, body, head, eye, contact, hind) {
		var origin = new window.PIXI.Point();
		/** @param {PIXI.Container} node */
		function at(node) {
			return stage.front.toLocal(origin, node);
		}
		return function () {
			return {
				origin: at(body),
				joint: at(head),
				eye: at(eye),
				contact: at(contact),
				hind: hind ? at(hind) : undefined
			};
		};
	};

	// Unlike a wall, a bubble, puff or flower disappears completely on contact.
	// Line up the next marker with the actor's reach. Slide the scenery only
	// until the destination fits. One spare marker can enter during a pan.
	BS.scene.markerTrail = function (stage, total, first, last, draw) {
		var shown = Math.min(BS.scene.maxSteps, total);
		// On long trips use the space in front of home as well. Let the
		// scenery come into view a little with each step so the markers
		// keep their spacing and the traveller still ends on the same spot.
		var stride = (last - first) / shown;
		var drift = ((880 - last) * (1 - BS.scene.sizeFor(shown))) / shown;
		var gap = stride + drift;
		var home = stage.group(stage.world, 0, 0, 'home');
		/** @type {PIXI.Container[]} */
		var row = [];
		for (var i = 0; i < Math.min(shown + 1, total); i++) {
			var slot = stage.group(stage.front);
			draw(slot);
			row.push(slot);
		}
		/** @param {number} done */
		function x(done) {
			return last - Math.min(shown, total - done) * stride;
		}
		return {
			home: home,
			x: x,
			place: function (done, progress) {
				var left = total - done;
				var pan = left > shown ? progress : 0;
				var shift = drift * progress + stride * pan;
				var remaining = left - progress;
				home.x = drift * Math.min(shown, remaining) + 420 * m.between(remaining, shown, shown + 1);
				for (var j = 0; j < row.length; j++) {
					var token = row[j];
					token.visible = j < left && (j < shown || pan > 0);
					token.alpha = j === shown ? m.ease(pan) : 1;
					token.x = x(done) + (j + 1) * gap - shift;
				}
				return row[0];
			}
		};
	};
})(window);
