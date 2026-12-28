// @ts-check
/**
 * Each interlude paints each piece once. Its origin is the point that
 * turns (e.g. the base of an ear), in the same units as the 960 × 540 stage.
 * Keep the exact drawing size. Rounding to whole pixels and limiting the
 * longest edge can give the two axes different pixel densities.
 * @typedef {{texture:PIXI.Texture,w:number,h:number}} Piece
 * @typedef {string|CanvasGradient} Colour
 * @typedef {{ctx: CanvasRenderingContext2D,
 * path:(data:string,fill:Colour|null,edge?:string,width?:number)=>void,
 * dot:(x:number,y:number,rx:number,ry:number,fill:Colour,tilt?:number)=>void,
 * wash:(y:number,bottom:number,colours:string[])=>CanvasGradient}} Brush
 * @typedef {(w:number,h:number,x:number,y:number,draw:(brush:Brush)=>void)=>Piece} Paint
 */
(function (window) {
	'use strict';

	/** @type {SceneBS} */
	var BS = window.BS;

	/** @param {CanvasRenderingContext2D} ctx */
	function brush(ctx) {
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
	// Each texture belongs to one stage. Creating the BaseTexture directly
	// keeps our canvases out of Pixi's global cache, including on setup failure.
	BS.scene.paint = function (scale, textures) {
		return function (w, h, x, y, draw) {
			var pixi = window.PIXI;
			var target = new pixi.CanvasRenderTarget(
				Math.min(2048, Math.ceil(w * scale)),
				Math.min(2048, Math.ceil(h * scale)),
				1
			);
			var ctx = target.context;
			if (!ctx) throw new Error('Canvas 2D unavailable');
			ctx.scale(target.width / w, target.height / h);
			ctx.translate(x, y);
			draw(brush(ctx));
			var texture = new pixi.Texture(new pixi.BaseTexture(target.canvas));
			texture.defaultAnchor.set(x / w, y / h);
			textures.push(texture);
			return { texture: texture, w: w, h: h };
		};
	};
})(window);
