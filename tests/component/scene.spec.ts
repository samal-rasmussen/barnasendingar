import { test, expect, type Locator, type Page } from '@playwright/test';
import { pauseClock } from '../fixtures/clock.ts';
import { loadComponents } from './mount.ts';

const stage = { width: 960, height: 540 };

/** Shows a scene in a container of the stage's own size, in place of the last. */
const mount = (page: Page, total: number, done: number, scene = 'puffin') =>
	page.evaluate(
		([total, done, scene]) => {
			const root = document.getElementById('root')!;
			window.testScene?.destroy();
			root.textContent = '';
			window.testCalls = [];
			window.testScene = window.BS.components.scene({ scene, total, done });
			root.appendChild(window.testScene.element);
		},
		[total, done, scene] as const
	);

/** Runs a movement to its callback. */
const run = (page: Page, movement: 'arrive' | 'step' | 'fallAsleep') =>
	page.evaluate(
		(movement) => new Promise<void>((resolve) => window.testScene[movement](resolve)),
		movement
	);
const setSpeed = (page: Page, speed: number) =>
	page.evaluate((speed) => (window.BS.components.scene.speed = speed), speed);

const box = async (locator: Locator) => (await locator.boundingBox())!;
const left = (page: Page) => page.locator('.scene-arc:not(.scene-arc-done)');
const taken = (page: Page) => page.locator('.scene-arc-done');
const caption = (page: Page) => page.locator('.scene-caption');
const puffin = (page: Page) => page.locator('.scene-puffin [data-ref="body"] svg');
const home = (page: Page) => page.locator('.scene-home > svg');
const isAsleep = (page: Page) =>
	page
		.locator('.scene-animal .scene-eye-shut')
		.evaluate((eye) => getComputedStyle(eye).display !== 'none');

test.beforeEach(async ({ page }) => {
	await page.setViewportSize(stage);
	await loadComponents(page, ['scene']);
	await page.evaluate(() =>
		document.getElementById('root')!.setAttribute('style', 'position: fixed; height: 100%')
	);
	await setSpeed(page, 100);
});

test('draws the steps of the trip, and shows one more done after each', async ({ page }) => {
	await mount(page, 4, 1);
	await expect(page.locator('.scene-islet')).toHaveCount(4);
	await expect(taken(page)).toHaveCount(1);
	await expect(left(page)).toHaveCount(3);
	await expect(caption(page)).toBeHidden();
	const before = await box(puffin(page));

	await run(page, 'step');
	await expect(taken(page)).toHaveCount(2);
	await expect(left(page)).toHaveCount(2);
	await expect(caption(page)).toBeHidden();
	expect((await box(puffin(page))).x).toBeGreaterThan(before.x + 100);

	await run(page, 'step');
	await expect(left(page)).toHaveCount(1);
	await expect(caption(page)).toHaveText('Seinasti parturin');
});

test('the sun moves right and down before setting behind the hills', async ({ page }) => {
	const sunlight = page.locator('[data-ref="sun"] svg');
	const sunInView = () =>
		sunlight.evaluate((sun) => {
			const { x, y, width, height } = sun.getBoundingClientRect();
			// The moon still receives hits while its layer is transparent.
			const shape = document
				.elementsFromPoint(x + width / 2, y + height / 2)
				.find(
					(element) => element instanceof SVGGeometryElement && !element.closest('.scene-stars')
				);
			return sun.contains(shape || null);
		});
	await mount(page, 4, 0, 'lamb');
	await expect.poll(sunInView).toBe(true);
	const start = await box(sunlight);
	await run(page, 'step');
	const later = await box(sunlight);
	expect(later.x).toBeGreaterThan(start.x);
	expect(later.y).toBeGreaterThan(start.y);
	expect(await sunInView()).toBe(true);
	await run(page, 'step');
	expect(await sunInView()).toBe(false);
});

test('up to twelve steps all lie inside the picture, without overlapping', async ({ page }) => {
	for (const total of [1, 2, 3, 6, 9, 12]) {
		await mount(page, total, 0);
		await expect(page.locator('.scene-islet')).toHaveCount(total);
		const boxes = [];
		for (const islet of await page.locator('.scene-islet svg').all()) {
			boxes.push(await box(islet));
		}
		boxes.push(await box(home(page)));

		let edge = 0;
		for (const { x, y, width, height } of boxes) {
			expect(x, `${total} steps`).toBeGreaterThanOrEqual(edge);
			expect(y + height).toBeLessThan(stage.height);
			edge = x + width;
		}
		expect(edge).toBeLessThanOrEqual(stage.width);
	}
});

test('with more than twelve steps left, scrolls until home comes into view', async ({ page }) => {
	await mount(page, 14, 0);
	const start = await box(puffin(page));
	expect((await box(home(page))).x).toBeGreaterThanOrEqual(stage.width);

	await run(page, 'step');
	expect((await box(puffin(page))).x).toBeCloseTo(start.x, 0);
	expect((await box(home(page))).x).toBeGreaterThanOrEqual(stage.width);

	await run(page, 'step');
	expect((await box(puffin(page))).x).toBeCloseTo(start.x, 0);
	const arrived = await box(home(page));
	expect(arrived.x + arrived.width).toBeLessThanOrEqual(stage.width);
	await expect(left(page)).toHaveCount(12);

	// From here on the animal moves, not the picture.
	await run(page, 'step');
	expect((await box(puffin(page))).x).toBeGreaterThan(start.x + 30);
	expect(await box(home(page))).toEqual(arrived);
});

test('the landscape gets a head start before the animal enters or moves on', async ({ page }) => {
	await page.addStyleTag({ content: '.scene * { animation: none !important; }' });
	for (const name of ['puffin', 'lamb', 'fish']) {
		await mount(page, 3, 0, name);
		const scene = await page.evaluate(() => {
			const trip = window.testScene;
			return { start: trip.timeline.start(0), firstCue: trip.cueTimes()[0] };
		});
		expect(scene.firstCue).toBeGreaterThanOrEqual(1500);
		for (const start of [0, scene.start]) {
			await page.evaluate((t) => window.testScene.seek(t), start);
			const opening = await picture(page);
			await page.evaluate((t) => window.testScene.seek(t), start + 1499);
			expect(await picture(page), name).toEqual(opening);
			await page.evaluate((t) => window.testScene.seek(t), start + 3000);
			expect(await picture(page), name).not.toEqual(opening);
		}
	}
});

test('the animal comes into the picture from outside it', async ({ page }) => {
	await setSpeed(page, 0.01);
	await mount(page, 3, 0);
	await page.evaluate(() => window.testScene.arrive());
	const flying = await box(page.locator('.scene-bill'));
	expect(flying.x + flying.width).toBeLessThanOrEqual(30);

	await setSpeed(page, 100);
	await run(page, 'arrive');
	const landed = await box(page.locator('.scene-puffin [data-ref="foot"] svg'));
	const islet = await box(page.locator('.scene-islet svg path').first());
	expect(landed.x).toBeGreaterThan(0);
	expect(Math.abs(landed.y + landed.height - islet.y)).toBeLessThan(15);
	await expect(taken(page)).toHaveCount(0);
});

test('the outstretched wing stays in frame on the highest flight and during a pan', async ({
	page
}) => {
	await page.addStyleTag({ content: '.scene * { animation: none !important; }' });
	for (const total of [1, 14]) {
		await mount(page, total, 0);
		const clearance = await page.evaluate(() => {
			const scene = window.testScene;
			const wing = document.querySelectorAll('.scene-wing path');
			let margin = Infinity;
			for (let t = 0; t <= scene.beats[2].time; t += 40) {
				scene.seek(scene.timeline.start(0) + t);
				for (const feather of wing) {
					const { left, top } = feather.getBoundingClientRect();
					margin = Math.min(margin, left, top);
				}
			}
			return margin;
		});
		expect(clearance, `${total} steps`).toBeGreaterThan(0);
	}
});

test('the chick hops and calls while the parent is still approaching', async ({ page }) => {
	await mount(page, 3, 2);
	const mouth = page.locator('.scene-chick [data-ref="peep"] svg');
	const chick = page.locator('.scene-chick > svg');
	const waiting = await box(chick);
	await page.evaluate(() => {
		const scene = window.testScene;
		scene.seek(scene.timeline.start(2) + scene.beats[1].time);
	});
	expect((await box(chick)).y).toBeLessThan(waiting.y - 10);
	expect((await box(mouth)).height).toBeGreaterThan(5);
	await page.evaluate(() => window.testScene.seek(window.testScene.timeline.bedtime));
	expect((await box(mouth)).height).toBe(0);
});

test('falls asleep at home, and a key press opens one eye for a moment', async ({ page }) => {
	await mount(page, 2, 1);
	await run(page, 'step');
	expect(await isAsleep(page)).toBe(false);
	await page.evaluate(() => window.testScene.stir());
	await expect(page.locator('.scene-stirring')).toHaveCount(0);

	await run(page, 'fallAsleep');
	expect(await isAsleep(page)).toBe(true);
	await expect(caption(page)).toHaveText('Lundin svevur. Sov væl!');
	await expect(page.locator('.scene-z')).toHaveText(['z', 'z', 'Z']);
	await expect(page.locator('.scene-z').first()).toBeVisible();

	await setSpeed(page, 5);
	await page.evaluate(() => window.testScene.stir());
	expect(await isAsleep(page)).toBe(false);
	await expect.poll(() => isAsleep(page)).toBe(true);
	// OK on a remote with a pointer.
	await page.locator('.scene').click();
	expect(await isAsleep(page)).toBe(false);
});

test('fits its container, also when that changes size', async ({ page }) => {
	const picture = page.locator('.scene-stage');
	await mount(page, 3, 0);
	for (const [width, height, expected] of [
		[1920, 1080, { x: 0, y: 0, width: 1920, height: 1080 }],
		[1200, 540, { x: 120, y: 0, width: 960, height: 540 }],
		[480, 540, { x: 0, y: 135, width: 480, height: 270 }]
	] as const) {
		await page.setViewportSize({ width, height });
		await expect.poll(() => box(picture)).toEqual(expected);
	}
});

// Compare the pose, framing and visibility of the props without depending
// on antialiasing or a permanent screenshot of the artwork.
const picture = (page: Page) =>
	page.locator('.scene-stage svg, .scene-layer, .scene-caption').evaluateAll((elements) =>
		elements.map((element) => {
			const style = getComputedStyle(element);
			return {
				className: element.getAttribute('class'),
				opacity: style.opacity,
				box: style.opacity === '0' ? null : element.getBoundingClientRect().toJSON()
			};
		})
	);

test('a landing leaves the same picture as starting the next interlude', async ({ page }) => {
	await page.addStyleTag({ content: '.scene * { animation: none !important; }' });
	for (const scene of ['puffin', 'lamb', 'fish']) {
		// Home has just scrolled into view, or the last waiting fish has slid in.
		await mount(page, 13, 0, scene);
		await run(page, 'step');
		const landing = await picture(page);
		await mount(page, 13, 1, scene);
		expect(await picture(page), scene).toEqual(landing);
	}
});

test('reopening a long trip asleep keeps the same close-up as bedtime', async ({ page }) => {
	await page.addStyleTag({ content: '.scene * { animation: none !important; }' });
	for (const scene of ['puffin', 'lamb', 'fish']) {
		await mount(page, 12, 11, scene);
		await run(page, 'step');
		const head = page.locator('.scene-animal .scene-peek > svg').first();
		const awake = await box(head);
		await run(page, 'fallAsleep');
		const asleep = await box(head);
		expect(asleep.width).toBeGreaterThan(awake.width * 1.4);
		expect(asleep.x).toBeGreaterThan(0);
		expect(asleep.x + asleep.width).toBeLessThan(stage.width);
		expect(asleep.y).toBeGreaterThan(75);
		expect(asleep.y + asleep.height).toBeLessThan(stage.height);
		const bedtime = await picture(page);
		await mount(page, 12, 12, scene);
		expect(await picture(page), scene).toEqual(bedtime);
	}
});

test('the puffin delivers its catch to the chick before sleeping', async ({ page }) => {
	await mount(page, 3, 2);
	const fish = page.locator('.scene-catch');
	await run(page, 'step');
	await expect(fish).toHaveCSS('opacity', '1');
	await run(page, 'fallAsleep');
	await expect(fish).toHaveCSS('opacity', '0');
	await mount(page, 3, 3);
	await expect(fish).toHaveCSS('opacity', '0');
	expect(await isAsleep(page)).toBe(true);
	await expect(caption(page)).toHaveText('Lundin svevur. Sov væl!');
	await expect(taken(page)).toHaveCount(3);
	await expect(left(page)).toHaveCount(0);
});

test('returning from sleep directly to a moving frame matches ordinary playback', async ({
	page
}) => {
	await pauseClock(page);
	await setSpeed(page, 1);
	// Compare the scripted picture, independent of the breeze and idle loops.
	await page.addStyleTag({
		content: '.scene * { animation: none !important; transition: none !important; }'
	});
	for (const name of ['puffin', 'lamb', 'fish']) {
		await mount(page, 14, 1, name);
		await page.evaluate(() => window.testScene.step());
		await page.clock.runFor(4064);
		const moving = await picture(page);
		await page.evaluate(() => window.testScene.seek(window.testScene.timeline.duration));
		await expect(caption(page)).toBeVisible();
		await page.evaluate(() => {
			const scene = window.testScene;
			scene.draw(scene.timeline.at(scene.timeline.start(1) + 4064));
		});
		expect(await picture(page), name).toEqual(moving);
	}
});

test('calls nobody back after destroy', async ({ page }) => {
	await pauseClock(page);
	await mount(page, 3, 0);
	await page.evaluate(() => {
		window.testScene.step(
			() => window.testCalls.push('step'),
			() => window.testCalls.push('load')
		);
		window.testScene.destroy();
	});
	await page.clock.runFor(400);
	expect(await page.evaluate(() => window.testCalls)).toEqual([]);
});

test('an unknown scene shows the puffin', async ({ page }) => {
	for (const scene of ['unknown', 'constructor']) {
		await mount(page, 3, 1, scene);
		await expect(page.locator('.scene-islet')).toHaveCount(3);
	}
});

test.describe('the fish', () => {
	const fishes = (page: Page) => page.locator('.scene-animal ~ .scene-layer .scene-fish svg');
	const fishBoxes = (page: Page) =>
		fishes(page).evaluateAll((fish) => fish.map((item) => item.getBoundingClientRect()));
	const belly = (page: Page) => page.locator('.scene-eater [data-ref="body"] svg');

	test('the puffin walks past each planted foot on the way to the fish', async ({ page }) => {
		await mount(page, 3, 0, 'fish');
		const planted = await page.evaluate(() => {
			const feet = ['foot', 'farFoot'].map((ref) =>
				document.querySelector(`.scene-eater [data-ref="${ref}"] svg`)!
			);
			const bird = document.querySelector('.scene-eater')!;
			const movingPast = [false, false];
			for (let time = 1500 + 800; time < 1500 + 1500; time += 50) {
				window.testScene.seek(time);
				const start = bird.getBoundingClientRect().left;
				const before = feet.map((foot) => foot.getBoundingClientRect());
				window.testScene.seek(time + 80);
				if (bird.getBoundingClientRect().left < start + 5) continue;
				feet.forEach((foot, i) => {
					const after = foot.getBoundingClientRect();
					if (
						Math.abs(before[i].left - after.left) < 0.5 &&
						Math.abs(before[i].bottom - after.bottom) < 0.5
					)
						movingPast[i] = true;
				});
			}
			return movingPast;
		});
		expect(planted).toEqual([true, true]);
	});

	test('the puffin eats one per step, and its belly grows', async ({ page }) => {
		await mount(page, 3, 0, 'fish');
		await run(page, 'arrive');
		let last = (await box(belly(page))).width;
		for (const left of [2, 1, 0]) {
			await run(page, 'step');
			await expect(fishes(page)).toHaveCount(left);
			await expect(caption(page)).toHaveText(left === 1 ? 'Seinasti parturin' : '');
			const { width } = await box(belly(page));
			expect(width).toBeGreaterThan(last + 10);
			last = width;
		}
		expect(await isAsleep(page)).toBe(false);
	});

	test('up to twelve lie inside the picture without overlapping, six to a row', async ({
		page
	}) => {
		for (const total of [1, 2, 6, 7, 12]) {
			await mount(page, total, 0, 'fish');
			const boxes = await fishBoxes(page);
			expect(boxes).toHaveLength(total);
			const puffin = await box(page.locator('.scene-bill'));
			const rows = new Map<number, { left: number; right: number }[]>();
			for (const { x, y, width, height } of boxes) {
				expect(x, `${total} fish`).toBeGreaterThan(puffin.x + puffin.width);
				expect(x + width).toBeLessThanOrEqual(stage.width);
				expect(y + height).toBeLessThanOrEqual(stage.height);
				const row = Math.round(y);
				rows.set(row, [...(rows.get(row) ?? []), { left: x, right: x + width }]);
			}
			const counts = [...rows.values()].map((row) => row.length).sort();
			expect(counts).toEqual(total <= 6 ? [total] : [total - 6, 6]);
			for (const row of rows.values()) {
				row.sort((a, b) => a.left - b.left);
				row.slice(1).forEach((fish, i) => expect(fish.left).toBeGreaterThan(row[i].right));
			}
			const [a, b] = [...rows.keys()].sort((a, b) => a - b);
			if (b !== undefined) {
				expect(b - a).toBeGreaterThan(boxes[0].height);
			}

			if (total === 12) {
				// The foreground flowers must clear even two full rows.
				const top = await page
					.locator('.scene-breeze-right use')
					.evaluateAll((heads) =>
						Math.min(...heads.map((head) => head.getBoundingClientRect().top))
					);
				expect(Number.isFinite(top)).toBe(true);
				expect(top).toBeGreaterThan(Math.max(...boxes.map((fish) => fish.bottom)));
			}
		}
	});

	test('with more than twelve left, one slides in for each that is eaten', async ({ page }) => {
		const inside = async () => {
			const boxes = await fishBoxes(page);
			return boxes.filter(({ x, width }) => x + width <= stage.width).length;
		};
		await mount(page, 14, 0, 'fish');
		expect(await inside()).toBe(12);
		for (const left of [12, 12, 11]) {
			await run(page, 'step');
			expect(await inside()).toBe(left);
		}
	});

	test('the fish enters the open bill nose first and follows the head', async ({ page }) => {
		await mount(page, 7, 6, 'fish');
		const points = await page.evaluate(() => {
			const scene = window.testScene;
			const contact = scene.beats.find((beat: { label: string }) => beat.label === 'Í nevið');
			return [0, 130].map((offset) => {
				scene.seek(scene.timeline.start(6) + contact.time + offset);
				const fish = document.querySelector<SVGSVGElement>('[data-ref="next"] .scene-fish svg')!;
				const bill = document.querySelector<SVGGElement>('.scene-bill')!;
				// The nose in the SVG drawing, measured in the bill's own coordinates.
				const nose = new DOMPoint(-45, -21).matrixTransform(fish.getScreenCTM()!);
				const local = nose.matrixTransform(bill.getScreenCTM()!.inverse());
				return { x: local.x, y: local.y, height: nose.y };
			});
		});
		for (const { x, y } of points) {
			expect(x).toBeGreaterThan(59);
			expect(x).toBeLessThan(76);
			expect(Math.abs(y)).toBeLessThan(6);
		}
		expect(Math.abs(points[0].height - points[1].height)).toBeGreaterThan(1);
	});

	test('the fish rises above the bill and turns nose down before the catch', async ({ page }) => {
		await mount(page, 3, 0, 'fish');
		const { rising, falling, bill } = await page.evaluate(() => {
			const scene = window.testScene;
			const [launch, contact] = scene.beats;
			const fish = document.querySelector<SVGSVGElement>('[data-ref="next"] .scene-fish svg')!;
			const sample = (progress: number) => {
				scene.seek(scene.timeline.start(0) + launch.time + progress * (contact.time - launch.time));
				const matrix = fish.getScreenCTM()!;
				return {
					nose: new DOMPoint(-45, -21).matrixTransform(matrix).y,
					tail: new DOMPoint(14, -21).matrixTransform(matrix).y
				};
			};
			return {
				rising: sample(0.3),
				falling: sample(0.7),
				bill: document.querySelector('.scene-bill')!.getBoundingClientRect().top
			};
		});
		expect(rising.nose).toBeLessThan(rising.tail);
		expect(falling.nose).toBeGreaterThan(falling.tail);
		expect(falling.nose).toBeLessThan(bill);
	});

	test('they land one at a time on arrival', async ({ page }) => {
		await pauseClock(page);
		await setSpeed(page, 1);
		await mount(page, 3, 0, 'fish');
		const rest = (await box(fishes(page).first())).y;
		await page.evaluate(() => window.testScene.arrive());
		for (const fish of await fishBoxes(page)) {
			expect(fish.bottom).toBeLessThanOrEqual(0);
		}

		// Halfway through the drop sequence, the middle fish is still falling.
		await page.clock.runFor(1500 + 1700);
		const [first, middle, last] = (await fishBoxes(page)).sort((a, b) => a.x - b.x);
		expect(first.y).toBeCloseTo(rest, 0);
		expect(middle.y).toBeGreaterThan(0);
		expect(middle.y).toBeLessThan(rest);
		expect(last.bottom).toBeLessThanOrEqual(0);

		await page.clock.runFor(1500);
		const landed = await fishBoxes(page);
		expect(landed).toHaveLength(3);
		for (const fish of landed) {
			expect(fish.y).toBeCloseTo(rest, 0);
		}
	});
});

test.describe('the lamb', () => {
	const walls = (page: Page) => page.locator('.scene-wall');
	const jumped = (page: Page) => page.locator('.scene-wall-done');
	const hind = (page: Page) => page.locator('.scene-lamb [data-ref="hind"] svg');
	const fore = (page: Page) => page.locator('.scene-lamb [data-ref="fore"] svg');

	test('the hind hooves push off last and the front hooves land first', async ({ page }) => {
		await page.addStyleTag({ content: '.scene * { animation: none !important; }' });
		await mount(page, 3, 0, 'lamb');
		const feet = () => Promise.all([box(fore(page)), box(hind(page))]);
		const [front, back] = await feet();
		const ground = front.y + front.height;
		for (const beat of [0, 2]) {
			await page.evaluate((index) => {
				const scene = window.testScene;
				scene.seek(scene.timeline.start(0) + scene.beats[index].time);
			}, beat);
			const [forefoot, hindfoot] = await feet();
			const [onGround, raised] = beat === 0 ? [hindfoot, forefoot] : [forefoot, hindfoot];
			expect(onGround.y + onGround.height).toBeCloseTo(ground, 0);
			expect(raised.y + raised.height).toBeLessThan(ground - 4);
			if (beat === 0) expect(onGround.x).toBeCloseTo(back.x, 0);
		}
	});

	test('all four hooves clear the stones throughout the jump', async ({ page }) => {
		await page.addStyleTag({ content: '.scene * { animation: none !important; }' });
		for (const total of [4, 5, 12]) {
			await mount(page, total, 0, 'lamb');
			const hit = await page.evaluate(() => {
				const scene = window.testScene;
				const wall = document.querySelector('.scene-wall svg')!;
				const feet = document.querySelectorAll('.scene-lamb [data-ref="ankle"] svg');
				if (feet.length !== 4) throw new Error('Expected four hooves');
				for (let t = scene.beats[0].time; t <= scene.beats[2].time; t += 25) {
					scene.seek(scene.timeline.start(0) + t);
					const stones = wall.getBoundingClientRect();
					for (const foot of feet) {
						const hoof = foot.getBoundingClientRect();
						if (hoof.right > stones.left && hoof.left < stones.right && hoof.bottom > stones.top)
							return t;
					}
				}
				return null;
			});
			expect(hit, `${total} walls`).toBeNull();
		}
	});

	test('clears the wall in midair and lands between closely spaced walls', async ({ page }) => {
		await pauseClock(page);
		await setSpeed(page, 1);
		await mount(page, 12, 5, 'lamb');
		await page.evaluate(() => window.testScene.step());
		await page.clock.runFor(1500 + 2750);
		const wall = await box(walls(page).nth(5).locator('svg'));
		const back = await box(hind(page));
		const front = await box(fore(page));
		expect(back.x).toBeLessThan(wall.x);
		expect(front.x + front.width).toBeGreaterThan(wall.x + wall.width);
		expect(Math.max(back.y + back.height, front.y + front.height)).toBeLessThan(wall.y);

		await page.clock.runFor(5000);
		const landed = await box(fore(page));
		const next = await box(walls(page).nth(6).locator('svg'));
		expect((await box(hind(page))).x).toBeGreaterThan(wall.x + wall.width);
		expect(landed.x + landed.width).toBeLessThan(next.x);
	});

	test('jumps one wall per step, to the house', async ({ page }) => {
		await mount(page, 3, 0, 'lamb');
		await run(page, 'arrive');
		for (const done of [0, 1, 2, 3]) {
			if (done) {
				await run(page, 'step');
			}
			await expect(walls(page)).toHaveCount(3);
			await expect(jumped(page)).toHaveCount(done);
			await expect(caption(page)).toHaveText(done === 2 ? 'Seinasti parturin' : '');
			const back = await box(hind(page));
			const front = await box(fore(page));
			for (let i = 0; i < 3; i += 1) {
				const wall = await box(walls(page).nth(i).locator('svg'));
				if (i < done) {
					expect(wall.x + wall.width).toBeLessThan(back.x);
				} else {
					expect(wall.x).toBeGreaterThan(front.x + front.width);
				}
			}
		}
		const cottage = await box(home(page));
		const front = await box(fore(page));
		expect((await box(hind(page))).x).toBeLessThan(cottage.x);
		expect(front.x).toBeGreaterThan(cottage.x);
		expect(front.y + front.height).toBeGreaterThan(cottage.y + cottage.height);
		expect(await isAsleep(page)).toBe(false);
	});

	test('up to twelve walls lie inside the picture, without overlapping', async ({ page }) => {
		for (const total of [1, 2, 6, 12]) {
			await mount(page, total, 0, 'lamb');
			await expect(walls(page)).toHaveCount(total);
			let edge = 0;
			for (const drawing of [...(await walls(page).locator('svg').all()), home(page)]) {
				const { x, width } = await box(drawing);
				expect(x, `${total} walls`).toBeGreaterThanOrEqual(edge);
				edge = x + width;
			}
			expect(edge).toBeLessThanOrEqual(stage.width);
		}
	});

	test('with more than twelve left, the walls scroll until the house shows', async ({ page }) => {
		await mount(page, 13, 0, 'lamb');
		const start = await box(hind(page));
		expect((await box(home(page))).x).toBeGreaterThanOrEqual(stage.width);
		await run(page, 'step');
		expect((await box(hind(page))).x).toBeCloseTo(start.x, 0);
		const house = await box(home(page));
		expect(house.x + house.width).toBeLessThanOrEqual(stage.width);
		await run(page, 'step');
		expect((await box(hind(page))).x).toBeGreaterThan(start.x + 30);
		expect(await box(home(page))).toEqual(house);
	});
});

for (const [scene, text] of [
	['fish', 'Lundin er mettur og svevur.'],
	['lamb', 'Lambið er komið heim og svevur.']
]) {
	test(`${scene}: falls asleep, stirs, and is asleep from the start when done`, async ({
		page
	}) => {
		await mount(page, 2, 1, scene);
		await run(page, 'step');
		await run(page, 'fallAsleep');
		expect(await isAsleep(page)).toBe(true);
		await expect(caption(page)).toHaveText(text);
		await expect(page.locator('.scene-z').first()).toBeVisible();

		await setSpeed(page, 5);
		await page.evaluate(() => window.testScene.stir());
		expect(await isAsleep(page)).toBe(false);
		await expect.poll(() => isAsleep(page)).toBe(true);

		await mount(page, 14, 14, scene);
		expect(await isAsleep(page)).toBe(true);
		await expect(caption(page)).toHaveText(text);
	});
}

test.describe('asleep for a while', () => {
	const dark = (page: Page) => page.locator('.scene-dark');
	const opacity = (page: Page) =>
		dark(page).evaluate((layer) => Number(getComputedStyle(layer).opacity));
	/** What the scene has asked BS.sleepSound for. */
	const calls = (page: Page) => page.evaluate(() => window.testSound as string[]);
	const setDimAfter = (page: Page, ms: number) =>
		page.evaluate((ms) => (window.BS.components.scene.dimAfterMs = ms), ms);
	const stir = (page: Page) => page.evaluate(() => window.testScene.stir());

	/** Shows a scene that has been asleep for the given time. */
	const mountAsleep = (page: Page, asleepMs: number) =>
		page.evaluate((asleepMs) => {
			window.testScene = window.BS.components.scene({
				scene: 'puffin',
				total: 2,
				done: 2,
				asleepMs
			});
			document.getElementById('root')!.appendChild(window.testScene.element);
		}, asleepMs);

	test.beforeEach(async ({ page }) => {
		await page.evaluate(() => {
			window.testSound = [];
			const note = (call: string) => () => window.testSound.push(call);
			window.BS.sleepSound.start = (night: string) => {
				window.testSound.push('start ' + night);
				return {
					breathe: note('breathe'),
					unlock: note('unlock'),
					fadeOut: note('fadeOut'),
					stop: note('stop')
				};
			};
		});
		// Quicker breaths, to see more than one.
		await page.addStyleTag({
			content: '.scene-asleep .scene-breath { animation-duration: 0.1s !important; }'
		});
	});

	test('sleep sounds begin at bedtime, with one for each breath that shows', async ({ page }) => {
		for (const [scene, night] of [
			['puffin', 'waves'],
			['fish', 'ripples'],
			['lamb', 'wind']
		]) {
			await page.evaluate(() => (window.testSound = []));
			await mount(page, 2, 0, scene);
			await run(page, 'arrive');
			await run(page, 'step');
			await run(page, 'step');
			await stir(page);
			expect(await calls(page)).toEqual([]);
			await page.locator('.scene-breath').evaluate((body) => {
				window.testBreaths = 0;
				const count = (event: Event) => {
					if (event.target === body) window.testBreaths += 1;
				};
				body.addEventListener('animationstart', count);
				body.addEventListener('animationiteration', count);
			});
			await run(page, 'fallAsleep');
			await page.waitForFunction(() => window.testBreaths >= 3);
			// Read both together so another breath cannot start between reads.
			const { breaths, sound } = await page.evaluate(() => ({
				breaths: window.testBreaths,
				sound: window.testSound
			}));
			expect(sound).toEqual([`start ${night}`, ...Array(breaths).fill('breathe')]);
			expect(await opacity(page)).toBe(0);
			await page.evaluate(() => window.testScene.destroy());
		}
	});

	test('the breeze in the meadow stops when the scene dims', async ({ page }) => {
		await setDimAfter(page, 0);
		await mount(page, 1, 0, 'lamb');
		const flowers = page.locator('.scene-breeze').first();
		await expect(flowers).toHaveCSS('animation-play-state', 'running');
		await run(page, 'step');
		await run(page, 'fallAsleep');
		await expect(flowers).toHaveCSS('animation-play-state', 'paused');
	});

	test('after the set time the sound fades and it darkens, and a key press only stirs it', async ({
		page
	}) => {
		await pauseClock(page);
		await setDimAfter(page, 400);
		await mount(page, 1, 0);
		await page.evaluate(() => window.testScene.step(() => window.testScene.fallAsleep()));
		// Finish the step and fall asleep before the dim timer expires.
		await page.clock.runFor(200);
		expect(await opacity(page)).toBe(0);
		await stir(page);
		expect(await calls(page)).toContain('unlock');
		expect(await calls(page)).not.toContain('fadeOut');

		await page.clock.runFor(400);
		await expect.poll(() => opacity(page)).toBeGreaterThan(0.7);
		expect(await opacity(page)).toBeLessThan(0.95);
		expect(await calls(page)).toContain('fadeOut');

		await stir(page);
		expect(await isAsleep(page)).toBe(false);
		expect(await opacity(page)).toBeGreaterThan(0.7);
		expect((await calls(page)).filter((call) => call.startsWith('start'))).toHaveLength(1);
	});

	test('counts the time it has already slept, and is dark and silent at once after that', async ({
		page
	}) => {
		await pauseClock(page);
		await setDimAfter(page, 60_000);
		await mountAsleep(page, 59_500);
		await page.clock.runFor(499);
		expect(await calls(page)).toContain('start waves');
		expect(await calls(page)).not.toContain('fadeOut');
		expect(await opacity(page)).toBe(0);
		await page.clock.runFor(1);
		expect(await calls(page)).toContain('fadeOut');
		await expect.poll(() => opacity(page)).toBeGreaterThan(0.7);

		await page.evaluate(() => {
			window.testScene.destroy();
			window.testScene.element.remove();
			window.testSound = [];
		});
		// Let timers run alongside the CSS breaths while we listen for sound.
		await page.clock.resume();
		await mountAsleep(page, 60_000);
		expect(await opacity(page)).toBeGreaterThan(0.7);
		await stir(page);
		await page.waitForTimeout(300);
		expect(await calls(page)).toEqual([]);
	});

	test('destroy stops the sound at once, also while falling asleep and while it fades', async ({
		page
	}) => {
		const destroyed = () =>
			page.evaluate(() => {
				window.testScene.destroy();
				return window.testSound.at(-1);
			});
		await setSpeed(page, 1);
		await mount(page, 1, 0);
		await page.evaluate(() => window.testScene.fallAsleep());
		expect(await destroyed()).toBe('stop');

		await setDimAfter(page, 100);
		await mountAsleep(page, 0);
		await expect.poll(() => calls(page)).toContain('fadeOut');
		expect(await destroyed()).toBe('stop');
		const before = await calls(page);
		await page.waitForTimeout(300);
		expect(await calls(page)).toEqual(before);
	});
});

test('its sounds are real Web Audio, and quiet', async ({ page }) => {
	// Rendered into memory, because a headless browser may have no speakers.
	const levels = await page.evaluate(async () => {
		const levels: number[] = [];
		for (const night of ['waves', 'ripples', 'wind']) {
			const context = new OfflineAudioContext(1, 5 * 48000, 48000);
			Object.defineProperty(context, 'state', { value: 'running' });
			// The offline stand-in lacks the live AudioContext constructor's type.
			(window as any).AudioContext = function () {
				return context;
			};
			window.BS.sleepSound.start(night).breathe();
			const samples = (await context.startRendering()).getChannelData(0);
			levels.push(samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0));
		}
		return levels;
	});
	for (const level of levels) {
		expect(level).toBeGreaterThan(0.01);
		expect(level).toBeLessThan(0.15);
	}
});
