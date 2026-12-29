import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import type { Page } from '@playwright/test';

const index = new JSDOM(readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8'))
	.window.document;
const styles = Array.from(index.querySelectorAll('link[rel=stylesheet]'), (link) => link.outerHTML);
const sprite = index.querySelector('.icon-sprite')!.outerHTML;

// Keep the site's script order, without starting the app or loading pages.
export async function loadComponents(page: Page, components: string[]) {
	const scripts = Array.from(index.scripts).filter(
		(script) =>
			script.src.startsWith('/core/') ||
			script.src === '/vendor/hls.light.min.js' ||
			(components.includes('scene') && script.src.startsWith('/vendor/pixi/')) ||
			components.some((name) => script.src.startsWith('/components/' + name + '/'))
	);
	await page.route('**/component-test', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html>
<html lang="fo">
<head><meta charset="utf-8">${styles.join('\n')}</head>
<body>
	${sprite}
	<main id="root"></main>
	${scripts.map((script) => script.outerHTML).join('\n')}
</body>
</html>`
		})
	);
	await page.goto('/component-test');
}
