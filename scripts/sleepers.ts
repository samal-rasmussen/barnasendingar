// Cuts each story's start-screen picture from its own last frame and saves it
// in public/assets/sleepers. Run with `node --run sleepers` after changing a
// sleeping pose or adding a story, then look at the pictures before committing.
// Type-checked with the tests, which know the page's BS.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { JSDOM } from 'jsdom';
import { chromium } from '@playwright/test';

const site = new URL('../public/', import.meta.url);
const pictures = new URL('assets/sleepers/', site);
// Two puffin stories share one actor.
const actors: Record<string, string> = { fish: 'puffin' };
// Tall enough for the start screen on a 4K TV and a dense phone.
const height = 160;
const types: Record<string, string> = {
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.png': 'image/png',
	'.svg': 'image/svg+xml'
};

const index = new JSDOM(await readFile(new URL('index.html', site), 'utf8')).window.document;
// The site's script order, without starting the app or loading pages.
const scripts = Array.from(index.scripts).filter(
	(script) =>
		script.src.startsWith('/core/') ||
		script.src.startsWith('/vendor/pixi/') ||
		script.src.startsWith('/components/scene/')
);

const browser = await chromium.launch();
try {
	const page = await browser.newPage();
	// Served from disk, so no server or port is needed and nothing else is fetched.
	await page.route('**/*', async (route) => {
		const url = new URL(route.request().url());
		if (url.origin !== 'http://sleepers.test') return route.abort();
		if (url.pathname === '/') {
			return route.fulfill({
				contentType: 'text/html',
				body: `<!doctype html><meta charset="utf-8">${scripts.map((script) => script.outerHTML).join('\n')}`
			});
		}
		try {
			const body = await readFile(new URL('.' + url.pathname, site));
			return route.fulfill({ body, contentType: types[extname(url.pathname)] });
		} catch {
			return route.abort();
		}
	});
	await page.goto('http://sleepers.test/');
	const stories = await page.evaluate(() => window.BS.stories().map((story) => story.id));

	await mkdir(pictures, { recursive: true });
	for (const id of stories) {
		const picture = await page.evaluate(
			({ id, actor, height }) => {
				const scene = window.BS.scene;
				const definition = scene.stories[id];
				const timeline = scene.timeline(1, definition.timing);

				function context(canvas: HTMLCanvasElement) {
					const ctx = canvas.getContext('2d');
					if (!ctx) throw new Error('No 2D canvas');
					return ctx;
				}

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
					const ctx = context(canvas);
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
					context(trimmed).putImageData(clear, -left, -top);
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
		await writeFile(new URL(id + '.png', pictures), Buffer.from(picture.split(',')[1], 'base64'));
		console.log(id + '.png');
	}
	// A retired story leaves no picture behind.
	for (const file of await readdir(pictures)) {
		if (!stories.includes(file.replace(/\.png$/, ''))) await rm(new URL(file, pictures));
	}
} finally {
	await browser.close();
}
