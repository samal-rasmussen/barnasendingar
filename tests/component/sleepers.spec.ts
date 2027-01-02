import { expect } from '@playwright/test';
import { loadComponents, sharedPage } from './mount.ts';

// The start screen promises the animal that will sleep at the end. Each
// picture in public/assets/sleepers is cut from the story's own last frame.
// After changing an animal, review the difference and regenerate with
// `npx playwright test sleepers --update-snapshots`.
const stories = ['collie', 'fish', 'fulmar', 'hare', 'lamb', 'puffin', 'seal'];
// Two puffin stories share one actor.
const actors: Record<string, string> = { fish: 'puffin' };
// Tall enough for the start screen on a 4K TV and a dense phone.
const height = 160;

const test = sharedPage({ load: (page) => loadComponents(page, ['scene']) });

test('every story has a start-screen picture', async ({ page }) => {
	const registered = await page.evaluate(() => window.BS.stories().map((story) => story.id));
	expect(registered.toSorted()).toEqual(stories);
});

for (const id of stories) {
	test(`the start-screen picture of ${id} is its sleeping pose`, async ({ page }) => {
		const picture = await page.evaluate(
			({ id, actor, height }) => {
				const scene = window.BS.scene;
				const definition = scene.stories[id];
				const timeline = scene.timeline(1, definition.timing);

				/** The sleeping animal alone, on a clear canvas. */
				function cutOut(pixels: number) {
					const canvas = document.createElement('canvas');
					const stage = scene.stage(canvas, pixels);
					const story = definition.build(1, stage, { background: 1, flowers: 1 });
					const draw = scene.direct(stage, definition, story, timeline, 1);
					draw(timeline.at(timeline.duration), timeline.duration, 0, 0, 0, false);
					const animal = stage.front.getChildByName(actor);
					if (!animal) throw new Error('No actor named ' + actor);
					for (const layer of stage.root.children) layer.visible = layer === stage.camera;
					stage.world.visible = stage.foreground.visible = false;
					for (const other of stage.front.children) other.visible = other === animal;
					// The stage is opaque. Paint the animal on black and on white,
					// and recover its soft edges from the difference.
					const ctx = canvas.getContext('2d')!;
					const width = canvas.width;
					const rows = canvas.height;
					function over(colour: string) {
						ctx.setTransform(1, 0, 0, 1, 0, 0);
						ctx.fillStyle = colour;
						ctx.fillRect(0, 0, width, rows);
						stage.app.render();
						return ctx.getImageData(0, 0, width, rows).data;
					}
					const black = over('#000');
					const white = over('#fff');
					const clear = new ImageData(width, rows);
					let left = width;
					let top = rows;
					let right = 0;
					let bottom = 0;
					for (let i = 0; i < black.length; i += 4) {
						const alpha = 255 - (white[i + 1] - black[i + 1]);
						if (alpha <= 0) continue;
						for (let c = 0; c < 3; c++) {
							clear.data[i + c] = Math.min(255, Math.round((black[i + c] * 255) / alpha));
						}
						clear.data[i + 3] = alpha;
						if (alpha > 8) {
							const x = (i / 4) % width;
							const y = Math.floor(i / 4 / width);
							left = Math.min(left, x);
							right = Math.max(right, x + 1);
							top = Math.min(top, y);
							bottom = Math.max(bottom, y + 1);
						}
					}
					const trimmed = document.createElement('canvas');
					trimmed.width = right - left;
					trimmed.height = bottom - top;
					trimmed.getContext('2d')!.putImageData(clear, -left, -top);
					const cut = { url: trimmed.toDataURL('image/png'), height: trimmed.height };
					stage.destroy();
					return cut;
				}

				// Measure on the stage's own scale, then paint at the final size.
				const measured = cutOut(scene.height);
				return cutOut((scene.height * height) / measured.height).url;
			},
			{ id, actor: actors[id] || id, height }
		);
		expect(Buffer.from(picture.split(',')[1], 'base64')).toMatchSnapshot(id + '.png', {
			maxDiffPixelRatio: 0.02
		});
	});
}
