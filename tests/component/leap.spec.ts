import { test, expect } from '@playwright/test';
import { loadComponents } from './mount.ts';

test('the Pixi lamb plants its feet, clears the wall and lands front hooves first', async ({
	page
}) => {
	await loadComponents(page, ['scene']);
	await page.addScriptTag({ url: '/vendor/pixi/pixi.min.js' });
	const result = await page.evaluate(() => {
		const scene = window.BS.scene;
		const stage = scene.pixiStage(document.createElement('canvas'), 1, false);
		const art = scene.lambPieces(scene.paint(1));
		// Observe the actual sprites in meadow coordinates, independent of the camera.
		const hooves: PixiNode[] = [];
		const sprite = stage.sprite;
		stage.sprite = (parent, piece, ...args) => {
			const node = sprite(parent, piece, ...args);
			if (piece === art.hoof) hooves.push(node);
			return node;
		};
		const field = stage.group(stage.root);
		const lamb = scene.riggedLamb(stage, field, art);
		function feet(time: number) {
			lamb.pose(time);
			return hooves.map((node) => field.toLocal({ x: 0, y: 8 }, node)).sort((a, b) => a.x - b.x);
		}
		const standing = feet(3700);
		const crouching = feet(4150);
		const landing = feet(6050);
		const settled = feet(6300);
		let lowest = 0;
		for (let time = 4350; time <= 6050; time += 20) {
			for (const hoof of feet(time)) {
				if (Math.abs(hoof.x - 640) < 60) lowest = Math.max(lowest, hoof.y);
			}
		}
		stage.destroy();
		return { standing, crouching, landing, settled, lowest };
	});
	expect(result.standing).toHaveLength(4);
	for (const [i, foot] of result.crouching.entries()) {
		expect(foot.x).toBeCloseTo(result.standing[i].x, 0);
		expect(foot.y).toBeCloseTo(438, 0);
	}
	expect(result.lowest).toBeGreaterThan(0);
	expect(result.lowest).toBeLessThan(438 - 108);
	expect(result.landing[3].y).toBeCloseTo(438, 0);
	expect(result.landing[1].y).toBeLessThan(433);
	for (const foot of result.settled) expect(foot.y).toBeCloseTo(438, 0);
});
