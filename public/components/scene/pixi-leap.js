// @ts-check
(function (window) {
	'use strict';
	/** @type {SceneBS} */
	var BS = window.BS;
	var m = BS.scene.motion;
	/** @param {number} time @param {number} start @param {number} end */
	function glide(time, start, end) {
		return m.ease(m.between(time, start, end));
	}

	// The butterfly waits for the lamb twice. Interpolate in meadow space so
	// the camera can move independently of both characters.
	var path = [
		[0, 373, 296],
		[1450, 385, 279],
		[2150, 481, 203],
		[2920, 576, 246],
		[3600, 635, 238],
		[4100, 643, 288],
		[4820, 779, 141],
		[5360, 901, 123],
		[6080, 1081, 219],
		[6750, 1110, 184],
		[7550, 1136, 267],
		[8210, 1113, 219],
		[9020, 1080, 252]
	];
	/** @param {number} time @param {number} axis */
	function fly(time, axis) {
		var i = 0;
		while (i < path.length - 2 && time > path[i + 1][0]) i++;
		var a = path[i],
			b = path[i + 1];
		var t = m.between(time, a[0], b[0]);
		var start = (b[axis] - path[Math.max(0, i - 1)][axis]) / 2;
		var end = (path[Math.min(path.length - 1, i + 2)][axis] - a[axis]) / 2;
		return (
			a[axis] +
			(b[axis] - a[axis]) * t * t * (3 - 2 * t) +
			t * (1 - t) * (start * (1 - t) - end * t)
		);
	}

	/** @param {PixiStage} stage @param {PixiNode} field @param {Paint} paint */
	function butterfly(stage, field, paint) {
		var wing = paint(36, 45, 3, 39, function (b) {
			b.path('M0 0C-3-16 8-37 27-36Q36-34 26-13C36-1 17 10 0 0Z', '#543248', '#562841', 2);
			b.path(
				'M1-3Q3-29 25-32Q28-19 19-13Q28-5 19 0Q11 4 1-3Z',
				b.wash(-32, 0, ['#ffe767', '#ff9629', '#ee5040'])
			);
			b.path('M3-4Q9-14 25-16Q10-10 7-2Z', '#a6343d');
			b.path('M7-15Q10-26 20-28Q20-20 7-15Z', '#fff7a2');
			b.dot(15, -5, 3, 3, '#fff3a6');
			b.dot(29, -30, 1.5, 2, '#fff6e7');
			b.dot(28, -24, 1.2, 1.3, '#fff6e7');
			b.dot(25, -6, 1.4, 1.4, '#fff6e7');
		});
		var thorax = paint(26, 32, 13, 28, function (b) {
			b.path('M-8-23Q0-23 0-9Q1-23 9-23', null, '#512943', 1.6);
			b.dot(-8, -23, 2, 2, '#512943');
			b.dot(9, -23, 2, 2, '#512943');
			b.dot(0, -6, 3.2, 7, '#522941');
			b.dot(0, -13, 4, 4, '#522941');
			b.dot(-1, -14, 1.4, 1.4, '#ffe789');
		});
		var insect = stage.group(field);
		var left = stage.group(insect),
			right = stage.group(insect);
		stage.sprite(left, wing);
		stage.sprite(right, wing);
		stage.sprite(insect, thorax);
		/** @param {number} time @param {ScenePoint} nose */
		return function (time, nose) {
			var t = time / 1000;
			var perch = glide(time, 8450, 9130);
			var x = fly(time, 1) + 7 * Math.sin(5 * t);
			var y = fly(time, 2) + 9 * Math.sin(7 * t);
			insect.position.set(x + (nose.x - x) * perch, y + (nose.y - y) * perch);
			insect.rotation =
				(0.17 * Math.sin(t * 6) + 0.34 - 0.67 * glide(time, 7080, 7900)) * (1 - perch) +
				0.62 * perch;
			insect.scale.set(1 + 0.26 * perch);
			var beat = 0.63 + 0.34 * Math.sin(20 * t);
			var spread = beat + (0.55 + 0.23 * Math.sin(8 * t) - beat) * perch;
			left.scale.set(-spread * (1 - 0.4 * perch), 0.86);
			right.scale.set(spread, 0.86);
			return insect;
		};
	}

	/** @param {PixiStage} stage @param {PixiNode} field @param {Paint} paint */
	function scatter(stage, field, paint) {
		var leaf = paint(22, 12, 11, 6, function (b) {
			b.path('M-10 5Q-4-9 10-4Q5 4-10 5', '#588339');
			b.path('M-10 5L3-2', null, '#b9db4f', 1.4);
		});
		var petal = paint(13, 13, 6, 6, function (b) {
			b.dot(0, 0, 5, 3, '#fff3bc');
		});
		var spray = stage.group(field);
		/** @type {PixiNode[]} */
		var pieces = [];
		for (var i = 0; i < 21; i++)
			pieces.push(stage.sprite(spray, i % 3 ? leaf : petal, 0, 0, 0.52 + 0.13 * (i % 4)));
		/** @param {number} time */
		return function (time) {
			var landing = time >= 6050;
			var age = time - (landing ? 6050 : 4350);
			spray.visible = age > 0 && age < 870;
			if (!spray.visible) return;
			spray.position.set(landing ? 854 : 396, 436);
			for (var i = 0; i < pieces.length; i++) {
				var d = m.part(age, (i % 5) * 16, 540 + 13 * i);
				var side = i % 2 ? 1 : -1;
				var node = pieces[i];
				node.x = side * (11 + d * (48 + 5 * i));
				node.y = -4 * d * (1 - d) * (16 + (i % 6) * 13);
				node.rotation = side * (i + 5 * d);
				node.alpha = 1 - d * d;
			}
		};
	}

	// Seed heads catch the light as the wind carries them across the darker
	// cliffs. They drift behind the action, on the same clock as the flowers.
	/** @param {PixiStage} stage @param {Paint} paint */
	function breeze(stage, paint) {
		var seed = paint(28, 34, 14, 12, function (b) {
			b.path('M-11-3Q-2 7 11-3M0 0Q-3 11 3 15M0 0L-4-6M0 0L3-7', null, '#fff9d8', 1.4);
			b.dot(0, -4, 11, 4, 'rgba(255,254,216,0.45)');
			b.dot(4, 16, 1.6, 3, '#ffdb80', -0.5);
		});
		var dust = paint(12, 12, 6, 6, function (b) {
			b.dot(0, 0, 5, 5, 'rgba(255,226,121,.48)');
			b.dot(0, 0, 3, 3, '#fffdd1');
		});
		/** @type {PixiNode[]} */
		var seeds = [];
		for (var i = 0; i < 24; i++) {
			seeds.push(stage.sprite(stage.root, i % 5 ? dust : seed, 0, 0, 0.25 + 0.11 * (i % 4)));
		}
		/** @param {number} t @param {number} pan */
		return function (t, pan) {
			for (var i = 0; i < seeds.length; i++) {
				var node = seeds[i];
				var x = ((i * 361 + 79) % 1290) - pan * 0.56 + t * (13 + (i % 5));
				var drift = Math.sin(t * 1.8 + i * 5);
				node.position.set(
					x + 7 * drift,
					137 + ((i * 97) % 264) - t * 7 + 15 * Math.cos(i + 1.4 * t)
				);
				node.rotation = drift - 0.4;
				node.alpha = 0.48 + 0.35 * Math.sin(i * 3 + t * 2);
			}
		};
	}

	/** @param {PixiStage} stage @param {PasturePieces} art */
	function coast(stage, art) {
		var sprite = stage.sprite;
		var distance = stage.group(stage.root);
		distance.scale.set(1, 1.09);
		sprite(distance, art.sky);
		var clouds = stage.group(stage.root);
		sprite(clouds, art.cloud, 62, 56).alpha = 0.84;
		sprite(clouds, art.cloud, 774, 18, 0.75).alpha = 0.8;
		sprite(clouds, art.cloud, 495, 135, 0.47).alpha = 0.78;
		var cliffs = sprite(stage.root, art.cliffs, 0, 68);
		var boat = sprite(stage.root, art.boat, 0, 0, 0.58);
		/** @type {PixiNode[]} */
		var gulls = [];
		/** @type {PixiNode[]} */
		var ripples = [];
		var i;
		for (i = 0; i < 3; i++) {
			var gull = stage.group(stage.root);
			sprite(gull, art.gull);
			gulls.push(gull);
		}
		for (i = 0; i < 12; i++)
			ripples.push(sprite(stage.root, art.ripple, 0, 297 + i * 5.6, 0.32 + (i % 4) * 0.18));
		/** @param {number} t @param {number} pan */
		return function (t, pan) {
			clouds.x = -t * 3 - pan * 0.05;
			cliffs.x = -pan * 0.16;
			boat.position.set(552 - t * 19 - pan * 0.3, 336 + 2 * Math.sin(t * 2.7));
			boat.rotation = 0.07 * Math.sin(t * 2);
			var i;
			for (i = 0; i < ripples.length; i++) {
				ripples[i].x = 471 + i * 17 + Math.sin(t + i) * 12;
				ripples[i].alpha = 0.45 + 0.4 * Math.sin(t * 2.5 + i * 7);
			}
			for (i = 0; i < gulls.length; i++) {
				var bird = gulls[i];
				bird.position.set(450 - i * 38 - t * 10 - pan * 0.13, 87 + i * 20 + 8 * Math.sin(t + i));
				bird.rotation = -0.14;
				bird.scale.set(0.49 - i * 0.06, 0.5 * Math.sin(t * 4 + i));
			}
		};
	}

	/** @param {PixiStage} stage @param {PasturePieces} art */
	function flowers(stage, art) {
		var bank = stage.group(stage.root);
		/** @type {PixiNode[]} */
		var blooms = [];
		var i;
		for (i = 0; i < 4; i++) stage.sprite(bank, art.bank, 547 * i, 0);
		for (i = 0; i < 25; i++) {
			blooms.push(
				stage.sprite(
					bank,
					art.bunches[(i + Math.floor(i / 4)) % 3],
					i * 78 + 34 + 22 * Math.sin(i * 18),
					99 + 10 * Math.sin(14 * i),
					0.79 + 0.24 * Math.cos(i * 23)
				)
			);
		}
		/** @param {number} t @param {number} pan @param {number} close */
		return function (t, pan, close) {
			bank.position.set(-pan * 1.49, 430 + close * 28);
			for (var i = 0; i < blooms.length; i++) {
				var flower = blooms[i];
				var x = flower.x + bank.x;
				flower.visible = x > -60 && x < 1020;
				flower.rotation = 0.13 * Math.sin(i * 7 + t * 2) + 0.06 * Math.sin(t * 4 - i * 0.6);
			}
		};
	}

	BS.scene.pixiLeap = function (stage, scale) {
		var paint = BS.scene.paint(scale);
		var art = BS.scene.pasturePieces(paint);
		var detail = BS.scene.paint(scale * 2.2);
		var horizon = coast(stage, art);
		var drift = breeze(stage, paint);
		var field = stage.group(stage.root);
		stage.sprite(field, art.field, 0, 310);
		stage.sprite(field, art.wall, 640, 438);
		var lamb = BS.scene.riggedLamb(stage, field, BS.scene.lambPieces(detail));
		var grass = scatter(stage, field, paint);
		var flutter = butterfly(stage, field, detail);
		var foreground = flowers(stage, art);
		// Close flowers frame the final pose, leaving a gap around the hooves.
		var near = stage.group(stage.root);
		stage.sprite(near, art.bunches[2], -21, 11, 1.9);
		stage.sprite(near, art.bunches[0], 35, 24, 1.62);
		stage.sprite(near, art.bunches[1], 907, 9, 1.8);
		stage.sprite(near, art.bunches[2], 981, 44, 2.4);
		return function (time) {
			var t = time / 1000;
			// Pull back for the run, follow the arc and settle in for the greeting.
			var approach = glide(time, 1520, 3700);
			var close = glide(time, 6610, 9640);
			var pan = 132 * approach + 225 * glide(time, 4230, 6440) + 243 * close;
			var zoom = 1.22 - 0.21 * approach + 0.08 * m.pulse(time, 3520, 4180, 4970) + 0.86 * close;
			horizon(t, pan);
			drift(t, pan);
			field.pivot.set(400 + pan, 438);
			field.position.set(480, 438 + 25 * m.pulse(time, 4250, 5200, 6100) + 50 * close);
			field.scale.set(zoom);
			var nose = lamb.pose(time);
			grass(time);
			lamb.watch(flutter(time, nose));
			foreground(t, pan, close);
			near.position.set(75 * (1 - close) + 8 * Math.sin(t * 2), 700 - 151 * close);
		};
	};
})(window);
