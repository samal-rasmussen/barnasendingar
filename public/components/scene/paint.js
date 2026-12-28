// @ts-check
/**
 * Each interlude paints each piece once. Its origin is the point that
 * turns (e.g. the base of an ear), in the same units as the 960 × 540 stage.
 * @typedef {{image:HTMLCanvasElement, x:number,y:number,w:number,h:number}} Piece
 * @typedef {string|CanvasGradient} Colour
 * @typedef {{ctx: CanvasRenderingContext2D,
 * path:(data:string,fill:Colour|null,edge?:string,width?:number)=>void,
 * dot:(x:number,y:number,rx:number,ry:number,fill:Colour,tilt?:number)=>void,
 * wash:(y:number,bottom:number,colours:string[])=>CanvasGradient}} Brush
 * @typedef {(w:number,h:number,x:number,y:number,draw:(brush:Brush)=>void)=>Piece} Paint
 * @typedef {(piece:Piece,x:number,y:number,scale?:number,angle?:number,alpha?:number,scaleY?:number)=>void} Stamp
 * Only the part of PixiJS 4's display tree used to pose the scene.
 * @typedef {{x:number,y:number,set:(x:number,y?:number)=>void}} PixiPair
 * @typedef {{x:number,y:number, rotation:number, visible:boolean, alpha:number,
 * position:PixiPair,scale:PixiPair,pivot:PixiPair,removeChildren:()=>void,addChild:(child:PixiNode)=>PixiNode,
 * toLocal:(point:ScenePoint,from:PixiNode,out?:ScenePoint)=>ScenePoint}} PixiNode
 * @typedef {{root:PixiNode, resize:(height:number)=>void, group:(parent:PixiNode,x?:number,y?:number)=>PixiNode,
 * sprite:(parent:PixiNode,piece:Piece,x?:number,y?:number,size?:number)=>PixiNode,
 * stamp:Stamp,finish:()=>void,destroy:()=>void}} PixiStage
 * @typedef {{stamp:Stamp,finish:()=>void,destroy:()=>void}} Surface
 */
(function (window, document) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	/** @param {CanvasRenderingContext2D} ctx */
	function lambBrush(ctx) {
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		/** @param {string} data @param {Colour|null} fill @param {string=} edge @param {number=} width */
		function path(data, fill, edge, width) {
			var shape = new Path2D(data);
			if (fill) {
				ctx.fillStyle = fill;
				ctx.fill(shape);
			}
			if (edge) {
				ctx.strokeStyle = edge;
				ctx.lineWidth = width || 1;
				ctx.stroke(shape);
			}
		}
		/** @param {number} x @param {number} y @param {number} rx @param {number} ry @param {Colour} fill @param {number=} tilt */
		function dot(x, y, rx, ry, fill, tilt) {
			ctx.beginPath();
			ctx.ellipse(x, y, rx, ry, tilt || 0, 0, 2 * Math.PI);
			ctx.fillStyle = fill;
			ctx.fill();
		}
		/** @param {number} y @param {number} bottom @param {string[]} colours */
		function wash(y, bottom, colours) {
			var g = ctx.createLinearGradient(0, y, 0, bottom);
			for (var i = 0; i < colours.length; i++) g.addColorStop(i / (colours.length - 1), colours[i]);
			return g;
		}
		return { ctx: ctx, path: path, dot: dot, wash: wash };
	}
	/** @param {number} scale @returns {Paint} */
	BS.scene.paint = function (scale) {
		return function (w, h, x, y, draw) {
			var image = document.createElement('canvas');
			// The widest painted layer overhangs the screen during the pan.
			// Keep even that texture within a 2048-pixel GPU limit at 1080p.
			image.width = Math.min(2048, Math.ceil(w * scale));
			image.height = Math.ceil(h * scale);
			var ctx = image.getContext('2d');
			if (!ctx) throw new Error('Canvas 2D unavailable');
			ctx.scale(image.width / w, image.height / h);
			ctx.translate(x, y);
			draw(lambBrush(ctx));
			return { image: image, x: x, y: y, w: w, h: h };
		};
	};

	/** @param {HTMLCanvasElement} canvas @param {number} scale @returns {Surface} */
	function nativeSurface(canvas, scale) {
		canvas.width = 960 * scale;
		canvas.height = 540 * scale;
		var ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('Canvas 2D unavailable');
		return {
			stamp: function (piece, x, y, size, angle, alpha, sy) {
				if (!ctx) return;
				var a = ((angle || 0) * Math.PI) / 180;
				var c = Math.cos(a) * scale,
					s = Math.sin(a) * scale;
				var width = size === undefined ? 1 : size,
					height = sy === undefined ? width : sy;
				ctx.setTransform(c * width, s * width, -s * height, c * height, x * scale, y * scale);
				ctx.globalAlpha = alpha === undefined ? 1 : alpha;
				ctx.drawImage(piece.image, -piece.x, -piece.y, piece.w, piece.h);
			},
			// The opaque sky covers the stage at the beginning of every frame.
			finish: function () {},
			destroy: function () {
				canvas.width = 0;
			}
		};
	}

	/** @param {HTMLCanvasElement} canvas @param {number} scale @param {boolean} gl @returns {PixiStage} */
	BS.scene.pixiStage = function (canvas, scale, gl) {
		// PixiJS 4 is a standalone vendor script without type declarations.
		var pixi = /** @type {any} */ (window).PIXI;
		pixi.utils.skipHello();
		var Renderer = gl ? pixi.WebGLRenderer : pixi.CanvasRenderer;
		var renderer = new Renderer({
			view: canvas,
			width: 960,
			height: 540,
			resolution: scale,
			clearBeforeRender: false
		});
		var stage = new pixi.Container();
		// This stage never handles input. Pixi's interaction manager otherwise runs its own ticker.
		renderer.plugins.interaction.setTargetElement(null);
		var used = 0;
		// Textures are owned by this renderer, while the painted pieces can outlive it.
		/** @type {Piece[]} */
		var pieces = [];
		// Pixi textures come from the untyped browser bundle.
		/** @type {any[]} */
		var textures = [];
		/** @param {Piece} piece */
		function texture(piece) {
			var index = pieces.indexOf(piece);
			if (index === -1) {
				index = pieces.length;
				pieces.push(piece);
				textures.push(pixi.Texture.fromCanvas(piece.image));
			}
			return textures[index];
		}
		return {
			root: stage,
			resize: function (height) {
				if (canvas.height === height) return;
				renderer.resolution = height / 540;
				renderer.resize(960, 540);
			},
			group: function (parent, x, y) {
				var group = new pixi.Container();
				group.position.set(x || 0, y || 0);
				return parent.addChild(group);
			},
			sprite: function (parent, piece, x, y, size) {
				var node = new pixi.Sprite(texture(piece));
				node.anchor.set(piece.x / piece.w, piece.y / piece.h);
				node.position.set(x || 0, y || 0);
				node.width = piece.w * (size || 1);
				node.height = piece.h * (size || 1);
				parent.addChild(node);
				return node;
			},
			stamp: function (piece, x, y, size, angle, alpha, sy) {
				var image = texture(piece);
				var sprite = stage.children[used++];
				if (!sprite) sprite = stage.addChild(new pixi.Sprite(image));
				sprite.visible = true;
				sprite.texture = image;
				sprite.anchor.set(piece.x / piece.w, piece.y / piece.h);
				sprite.position.set(x, y);
				sprite.rotation = ((angle || 0) * Math.PI) / 180;
				var w = size === undefined ? 1 : size;
				sprite.scale.set(
					(w * piece.w) / piece.image.width,
					((sy === undefined ? w : sy) * piece.h) / piece.image.height
				);
				sprite.alpha = alpha === undefined ? 1 : alpha;
			},
			finish: function () {
				// Only the flat benchmark reuses the root children as a pool.
				if (used) {
					for (var i = used; i < stage.children.length; i++) stage.children[i].visible = false;
				}
				renderer.render(stage);
				used = 0;
			},
			destroy: function () {
				stage.destroy({ children: true });
				textures.forEach(function (texture) {
					texture.destroy(true);
				});
				renderer.destroy(false);
				canvas.width = 0;
			}
		};
	};
	/** @param {HTMLCanvasElement} canvas @param {number} scale @param {string} mode */
	BS.scene.surface = function (canvas, scale, mode) {
		return mode === 'canvas'
			? nativeSurface(canvas, scale)
			: BS.scene.pixiStage(canvas, scale, mode === 'webgl');
	};
})(window, document);
