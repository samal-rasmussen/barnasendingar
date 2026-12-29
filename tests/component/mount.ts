import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

// Mount the same private scripts in the same order as the site.
const sceneScripts = readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8')
	.match(/<script src="\/components\/scene\/[^"]+"><\/script>/g)
	?.join('\n');

/**
 * Opens a blank test page that loads hls.js and the core scripts plus the
 * given components (folder names under public/components/), with no router
 * or pages, and waits until their HTML files (templates and styles) are
 * loaded. Tests then build the component with page.evaluate() and append it
 * to #root.
 */
export async function loadComponents(page: Page, components: string[]) {
	const scripts = components
		.map((name) =>
			name === 'scene' ? sceneScripts : `<script src="/components/${name}/${name}.js"></script>`
		)
		.join('\n');

	await page.route('**/component-test', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html>
<html lang="fo">
<head>
	<meta charset="utf-8" />
	<link rel="stylesheet" href="/core/base.css" />
</head>
<body>
	<main id="root"></main>
	<script src="/vendor/hls.light.min.js"></script>
	${components.includes('scene') ? '<script src="/vendor/pixi/pixi.min.js"></script>' : ''}
	<script src="/core/app.js"></script>
	<script src="/core/http.js"></script>
	<script src="/core/dom.js"></script>
	<script src="/core/input.js"></script>
	<script src="/core/audio.js"></script>
	<script src="/core/sleep-sound.js"></script>
	<script src="/core/templates.js"></script>
	${scripts}
</body>
</html>`
		})
	);

	await page.goto('/component-test');
	await page.evaluate(
		() =>
			new Promise<void>((resolve, reject) => {
				window.BS.templates.load((error: unknown) => (error ? reject(error) : resolve()));
			})
	);
}
