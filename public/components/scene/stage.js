// @ts-check
/**
 * The stage owns a Pixi display tree for one interlude. Drawings share
 * textures within it. The story and all supporting movements share one time.
 * @typedef {{frame:SceneFrame, seconds:number, day:number, night:number,
 *   shut:boolean, breath:number, peek:number, blink:number, settled:number,
 *   sleepPhase:number}} SceneMoment
 * @typedef {{
 *   app: PIXI.Application, root: PIXI.Container, background: PIXI.Container, camera: PIXI.Container,
 *   world: PIXI.Container, foreground: PIXI.Container, front: PIXI.Container,
 *   group:(parent:PIXI.Container,x?:number,y?:number,name?:string)=>PIXI.Container,
 *   sprite:(parent:PIXI.Container,piece:Piece,x?:number,y?:number,size?:number)=>PIXI.Sprite,
 *   frames:(parent:PIXI.Container,pieces:Piece[])=>PIXI.extras.AnimatedSprite,
 *   paint:Paint, detail:Paint,
 *   snapshot:(layer:PIXI.Container, top:number, height:number)=> (key:number|null)=>void,
 *   focus:(x:number,y:number,zoom:number,screenY?:number)=>void,
 *   resize:(height:number)=>void, destroy:()=>void
 * }} PixiStage
 */
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var width = BS.scene.width;
	var height = BS.scene.height;
	var m = BS.scene.motion;

	BS.scene.stage = function (canvas, pixels, art) {
		if (art && (!art.sources || art.height !== pixels)) {
			art.height = pixels;
			art.sources = {};
		}
		var pixi = window.PIXI;
		pixi.utils.skipHello();
		var scale = pixels / height;
		var app = new pixi.Application({
			view: canvas,
			width: width,
			height: height,
			resolution: scale,
			forceCanvas: true,
			autoStart: false,
			clearBeforeRender: false
		});
		// Render explicitly inside the player's error boundary. Seeks need a
		// frame while stopped, and a sleeping scene skips most ticks.
		app.ticker.remove(app.render, app);
		// The remote belongs to the page. Don't start a second ticker for pointer events.
		app.renderer.plugins.interaction.setTargetElement(null);
		var root = app.stage;
		/** @type {PIXI.Texture[]} */
		var textures = [];
		/** @type {PixiStage['group']} */
		function group(parent, x, y, name) {
			var node = parent.addChild(new pixi.Container());
			node.position.set(x || 0, y || 0);
			if (name) node.name = name;
			return node;
		}
		var background = group(root, 0, 0, 'background');
		var camera = group(root, 0, 0, 'camera');
		var world = group(camera, 0, 0, 'world');
		var foreground = group(camera, 0, 0, 'foreground');
		var front = group(camera, 0, 0, 'actors');
		return {
			app: app,
			root: root,
			background: background,
			camera: camera,
			world: world,
			foreground: foreground,
			front: front,
			paint: BS.scene.paint(scale, textures, art && art.sources),
			detail: BS.scene.paint(scale * 2.15, textures, art && art.sources),
			group: group,
			sprite: function (parent, piece, x, y, size) {
				var node = parent.addChild(new pixi.Sprite(piece.texture));
				node.position.set(x || 0, y || 0);
				node.width = piece.w * (size || 1);
				node.height = piece.h * (size || 1);
				return node;
			},
			frames: function (parent, pieces) {
				var frames = pieces.map(function (piece) {
					return piece.texture;
				});
				// The trip selects the frame, including on a backwards seek.
				var node = parent.addChild(new pixi.extras.AnimatedSprite(frames, false));
				node.updateAnchor = true;
				node.onFrameChange = function (index) {
					node.width = pieces[index].w;
					node.height = pieces[index].h;
				};
				node.onFrameChange(0);
				return node;
			},
			// Cache only stationary poses, at the actual output resolution.
			// Pixi 4's cacheAsBitmap uses the global resolution instead.
			snapshot: function (layer, top, rows) {
				var parent = layer.parent;
				var image = new pixi.Sprite();
				parent.addChildAt(image, parent.getChildIndex(layer) + 1);
				image.y = top;
				image.visible = false;
				var last = -1;
				/** @type {PIXI.RenderTexture | undefined} */
				var texture;
				function discard() {
					last = -1;
					if (texture) texture.destroy(true);
					texture = undefined;
					image.texture = pixi.Texture.EMPTY;
					image.visible = false;
					layer.renderable = true;
				}
				root.on('resolution', discard);
				root.on('dispose', discard);
				return function (key) {
					layer.renderable = true;
					image.visible = false;
					if (key === null) return;
					if (key !== last) {
						// CanvasRenderer only clears the screen. Start a changed
						// pose with a transparent target so no old shapes survive.
						discard();
						texture = pixi.RenderTexture.create(width, rows, undefined, app.renderer.resolution);
						image.texture = texture;
						layer.y -= top;
						app.renderer.render(layer, texture);
						layer.y += top;
						last = key;
					}
					layer.renderable = false;
					image.visible = true;
				};
			},
			// One camera carries the props and cast. Keep the grass at the edge of
			// the screen and the wash between the two planes fixed in screen space.
			focus: function (x, y, zoom, screenY) {
				camera.pivot.set(x, y);
				camera.position.set(x, screenY === undefined ? y : screenY);
				camera.scale.set(zoom);
				foreground.pivot.copy(camera.position);
				foreground.position.copy(camera.pivot);
				foreground.scale.set(1 / zoom);
			},
			resize: function (pixels) {
				if (canvas.height === pixels) return;
				app.renderer.resolution = pixels / height;
				app.renderer.resize(width, height);
				root.emit('resolution');
			},
			destroy: function () {
				root.emit('dispose');
				app.destroy(false, { children: true });
				// A texture can be shared by many sprites, or have none yet
				// if the story failed to build. The coast releases its source early.
				textures.forEach(function (texture) {
					if (texture.baseTexture) texture.destroy(true);
				});
				canvas.width = canvas.height = 0;
			}
		};
	};

	// A diagnostic layer in screen coordinates keeps the markers the same
	// size in a close-up. Allocate it only when the demo asks for it.
	/** @param {PixiStage} stage @param {PIXI.Container} layer */
	function guides(stage, layer) {
		var line = layer.addChild(new window.PIXI.Graphics());
		line.lineStyle(1.5, 0xffffff, 0.95);
		for (var x = 0; x < width; x += 10) line.moveTo(x, 0).lineTo(x + 6, 0);
		/** @param {number} colour */
		function marker(colour) {
			var node = layer.addChild(new window.PIXI.Graphics());
			node.beginFill(0x102e45).drawCircle(0, 0, 6.5).endFill();
			node.beginFill(0xffffff).drawCircle(0, 0, 5.5).endFill();
			node.beginFill(colour).drawCircle(0, 0, 3.5).endFill();
			return node;
		}
		var origin = marker(0x00d8f8),
			joint = marker(0x00d8f8),
			eye = marker(0x00d8f8);
		var contact = marker(0xff4e36),
			hind = marker(0xff4e36);
		var local = new window.PIXI.Point();
		/** @param {PIXI.Graphics} node @param {ScenePoint} at */
		function mark(node, at) {
			local.set(at.x, at.y);
			stage.root.toLocal(local, stage.front, node.position);
		}
		/** @param {SceneAnchors} points @param {number} ground */
		return function (points, ground) {
			mark(line, { x: 0, y: ground });
			line.x = 0;
			mark(origin, points.origin);
			mark(joint, points.joint);
			mark(eye, points.eye);
			mark(contact, points.contact);
			hind.visible = !!points.hind;
			if (points.hind) mark(hind, points.hind);
		};
	}

	BS.scene.overlays = function (stage, bed) {
		var pixi = window.PIXI;
		var letters = stage.group(stage.root, bed.letters.x, bed.letters.y, 'sleep');
		// Give each Z a rounded, hand-drawn stroke and its own breath offset.
		var letter = letters.addChild(new pixi.Graphics());
		letter
			.beginFill(0xfff8d6)
			.moveTo(-5, -6)
			.lineTo(5, -6)
			.quadraticCurveTo(8, -6, 6, -3)
			.lineTo(-1, 3)
			.lineTo(5, 3)
			.quadraticCurveTo(8, 4, 5, 7)
			.lineTo(-5, 7)
			.quadraticCurveTo(-8, 7, -6, 4)
			.lineTo(1, -2)
			.lineTo(-5, -2)
			.quadraticCurveTo(-8, -4, -5, -6)
			.endFill();
		var zs = [letter, letters.addChild(letter.clone()), letters.addChild(letter.clone())];
		var markers = stage.group(stage.root, 0, 0, 'guides');
		/** @type {ReturnType<typeof guides>|undefined} */
		var mark;
		var label = stage.group(stage.root, 28, 24, 'caption');
		var card = label.addChild(new pixi.Graphics());
		// Sample the rounded lettering a little larger for the fractional
		// scale between the 540-unit stage and a 720p display.
		var lettering = 1.5;
		var text = label.addChild(
			new pixi.Text('', {
				fontFamily: ['Inter', 'Avenir', 'Helvetica', 'Arial', 'sans-serif'],
				fontSize: 26 * lettering,
				fontWeight: '600',
				fill: 0x332c55
			})
		);
		text.scale.set(1 / lettering);
		text.anchor.set(0, 0.5);
		text.position.set(19, 25);
		var shade = stage.root.addChild(new pixi.Graphics());
		shade.name = 'dimmer';
		shade.beginFill(0).drawRect(0, 0, width, height).endFill();

		return function (a, caption, anchors, ground, darkness) {
			letters.visible = a.settled > 0.8;
			if (letters.visible) {
				letters.alpha = m.ease(m.between(a.settled, 0.8, 1)) * (1 - m.part(a.peek, 0, 0.2));
				for (var i = 0; i < zs.length; i++) {
					var z = zs[i];
					var t = (a.sleepPhase + 0.14 + i / zs.length) % 1;
					z.position.set(8 + 64 * t + 6 * Math.sin(2 * t * Math.PI), -115 * t);
					z.scale.set(0.94 + 1.15 * t);
					z.rotation = -0.18 + 0.33 * Math.sin(t * Math.PI);
					z.alpha = m.ease(m.part(t, 0, 0.17)) * (1 - m.ease(m.part(t, 0.75, 0.25)));
				}
			}
			markers.visible = !!anchors;
			if (anchors) {
				if (!mark) mark = guides(stage, markers);
				mark(anchors, ground);
			}
			label.visible = !!caption;
			if (caption && caption !== text.text) {
				text.text = caption;
				// The rasterised width depends on the previous frame's resolution.
				// Measure the string so a direct seek and a replay agree exactly.
				var textWidth = pixi.TextMetrics.measureText(caption, text.style).width / lettering;
				card
					.clear()
					.beginFill(0xfff9e7)
					.drawRoundedRect(0, 0, textWidth + 38, 50, 25)
					.endFill();
			}
			shade.alpha = darkness;
		};
	};
})(window);
