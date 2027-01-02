import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { test as base, type Page } from '@playwright/test';

const index = new JSDOM(readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8'))
	.window.document;
const styles = Array.from(index.querySelectorAll('link[rel=stylesheet]'), (link) => link.outerHTML);
const sprite = index.querySelector('.icon-sprite')!.outerHTML;

// Keep the site's script order, without starting the app or loading pages.
export async function loadComponents(page: Page, components: string[]) {
	const scripts = Array.from(index.scripts).filter(
		(script) =>
			script.src.startsWith('/core/') ||
			(components.includes('player') && script.src === '/vendor/hls.light.min.js') ||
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

/**
 * A `test` whose tests share one page, for files where opening a page costs
 * more than the tests do. `load` prepares the page once. The file then runs in
 * order on one worker.
 *
 * Each test starts as the first one did: `reset` releases what the last test
 * left running, `#root` is emptied, every function and setting under
 * `window.BS` is the one the scripts defined and the `window.test…` hooks made
 * after `load` are gone. So a test may still replace any of them. Changes to
 * browser prototypes, storage and the rest of the document survive, and need
 * a page of their own. After a failure Playwright starts a new worker, and
 * with it a new page.
 */
export function sharedPage(options: {
	load: (page: Page) => Promise<void>;
	reset?: (page: Page) => Promise<void>;
}) {
	let shared: Page;
	// A fixture for the worker would give each file a worker and a browser of its own.
	const test = base.extend<{ page: Page }>({
		page: async ({}, use) => {
			if (options.reset) await options.reset(shared);
			await shared.evaluate(() => window.testRestore());
			await use(shared);
		}
	});
	test.describe.configure({ mode: 'default' });
	test.beforeAll(async ({ browser }) => {
		shared = await browser.newPage();
		await options.load(shared);
		await shared.evaluate(remember);
	});
	test.afterAll(() => shared.close());
	return test;
}

/** Runs in the page after `load`, and keeps what the tests may then change. */
function remember() {
	type Members = Record<string, unknown>;
	const kept = new Map<Members, { names: string[]; values: Members }>();
	// Namespaces, and functions that carry settings such as BS.components.scene.speed.
	// A state's `val` is an accessor, and writing it back would notify its listeners.
	(function visit(value: unknown) {
		// BS.scene.stories has no prototype.
		const prototype = value ? Object.getPrototypeOf(value) : undefined;
		const plain = prototype === Object.prototype || prototype === null;
		if ((!plain && typeof value !== 'function') || kept.has(value as Members)) return;
		const values: Members = {};
		for (const [key, property] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
			if (property.enumerable && property.writable) values[key] = property.value;
		}
		kept.set(value as Members, { names: Object.keys(value as Members), values });
		Object.values(values).forEach(visit);
	})(window.BS);
	const AudioContext = window.AudioContext;
	const hooks = Object.keys(window).filter((key) => key.startsWith('test'));
	window.testRestore = () => {
		for (const [object, { names, values }] of kept) {
			for (const key of Object.keys(object)) {
				if (!names.includes(key)) delete object[key];
			}
			for (const key of Object.keys(values)) {
				if (object[key] !== values[key]) object[key] = values[key];
			}
		}
		window.AudioContext = AudioContext;
		for (const key of Object.keys(window)) {
			if (key.startsWith('test') && key !== 'testRestore' && !hooks.includes(key)) {
				delete window[key as `test${string}`];
			}
		}
		document.getElementById('root')!.replaceChildren();
	};
}
