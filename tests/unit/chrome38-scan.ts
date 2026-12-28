// The Chrome 38 scan: patterns for features the TV's Chrome 38-era browser
// lacks and that ESLint's ES5 parser can't see: built-in methods, DOM APIs,
// CSS and HTML. See docs/chrome38-features.md. chrome38.test.ts runs the
// patterns and CSS Tree checks over the runtime, including <style> elements.
// chrome38-checks.test.ts checks that the scan, ESLint and tsc together
// catch every unsupported feature the doc lists.

import { generate, parse, walk, type CssNode } from 'css-tree';

export type Extension = '.js' | '.css' | '.html';

type Rule = [pattern: RegExp, reason: string];

const jsRules: Rule[] = [
	[
		/\.(includes|startsWith|endsWith|repeat|padStart|padEnd|trimStart|trimEnd)\(/,
		'post-ES5 string/array method'
	],
	// CanvasRenderingContext2D.fill paints a path. Keep checking Array.fill.
	[
		/\.(find|findIndex|findLast|flat|flatMap|copyWithin)\(|(?<!\bctx)\.fill\(/,
		'post-ES5 array method'
	],
	[
		/\b(Object\.(assign|entries|values|fromEntries)|Array\.(from|of)|Proxy|Reflect|BigInt)\b/,
		'post-ES5 built-in'
	],
	[/\bfetch\(/, 'fetch is not available, use XMLHttpRequest'],
	[
		/\.(closest|append|prepend|replaceWith|replaceChildren|toggleAttribute|toBlob|animate)\(/,
		'DOM method newer than Chrome 38'
	],
	[
		// Not right after a quote or slash: there the name is text in a
		// string or regex, such as one matching a browser's error message.
		/(?<!['"/])\b(IntersectionObserver|ResizeObserver|requestIdleCallback|AbortController|PointerEvent|PaymentRequest|WebAssembly|WebGL2RenderingContext|PushManager|SyncManager)\b/,
		'API newer than Chrome 38'
	],
	[
		/\b(createStereoPanner|StereoPannerNode|createConstantSource|ConstantSourceNode|audioWorklet|AudioWorkletNode)\b/,
		'Web Audio node newer than Chrome 38'
	],
	[
		/\bnavigator\.(serviceWorker|share|usb|bluetooth|connection)\b/,
		'navigator API newer than Chrome 38'
	],
	[/\bpointer(down|up|move|over|out|enter|leave|cancel)\b/, 'pointer events'],
	[/['"]webgl2['"]/, 'WebGL 2'],
	[
		/\b(customElements|attachShadow|createShadowRoot|registerElement)\b/,
		'Web Components are banned'
	],
	[/\?\.|\?\?/, 'optional chaining / nullish coalescing']
];

const cssRules: Rule[] = [
	[/display\s*:\s*(inline-)?grid|\bsubgrid\b/, 'CSS Grid'],
	[/display\s*:\s*contents/, 'display: contents'],
	[/var\(--|^\s*--[\w-]+\s*:/m, 'custom properties'],
	[/(^|[\s;{])(row-|column-)?gap\s*:/, 'gap'],
	[/place-(items|content|self)|color-scheme/, 'unsupported property'],
	[
		/(^|[\s;{])(contain|clip-path|filter|backdrop-filter)\s*:/,
		'unsupported or unprefixed property'
	],
	[/(^|[\s;{])((margin|padding|border|inset)-(inline|block)\b|inset\s*:)/, 'logical properties'],
	[/scroll-snap-(type|align|stop)/, 'modern scroll snap'],
	[/\b(color-mix|oklch|oklab|lch|lab)\(/, 'CSS Color 4'],
	[/@(container|layer)\b/, 'container queries / cascade layers'],
	[/position\s*:\s*sticky/, 'position: sticky'],
	[/:(is|where|has)\(/, 'unsupported selector']
];

const htmlRules: Rule[] = [
	[/loading\s*=\s*["']lazy|inputmode\s*=|<dialog\b/, 'unsupported HTML feature'],
	[/rel\s*=\s*["']import["']/, 'HTML Imports'],
	[/<use\b[^>]*\shref\s*=/, 'plain href on <use>, use xlink:href'],
	[/<[a-z]+-[a-z-]*[\s>]/, 'custom element (Web Components are banned)']
];

const rulesByExtension: Record<Extension, Rule[]> = {
	'.js': jsRules,
	'.css': cssRules,
	'.html': htmlRules
};

export function isScanned(extension: string): extension is Extension {
	return Object.hasOwn(rulesByExtension, extension);
}

/** Blanks out comments so they can mention banned features, keeping line numbers. */
function stripComments(source: string, extension: Extension): string {
	const blank = (match: string) => match.replace(/[^\n]/g, ' ');
	if (extension === '.html') {
		return source.replace(/<!--[\s\S]*?-->/g, blank);
	}
	const withoutBlocks = source.replace(/\/\*[\s\S]*?\*\//g, blank);
	return extension === '.js' ? withoutBlocks.replace(/^\s*\/\/.*$/gm, blank) : withoutBlocks;
}

/**
 * Keeps only the contents of <style> elements in HTML, blanking out
 * everything else, so the CSS rules can run with the original line numbers.
 */
function styleContents(html: string): string {
	const blank = (text: string) => text.replace(/[^\n]/g, ' ');
	let result = '';
	let last = 0;
	for (const match of html.matchAll(/(<style\b[^>]*>)([\s\S]*?)<\/style>/g)) {
		const start = match.index + match[1].length;
		result += blank(html.slice(last, start)) + match[2];
		last = start + match[2].length;
	}
	return result + blank(html.slice(last));
}

// Use CSS Tree for checks that need the boundaries of selectors, keyframes
// and declaration blocks. Positions still refer to the original HTML or CSS.
function scanCssBlocks(css: string): string[] {
	const problems: string[] = [];
	const lines = css.split('\n');
	function report(node: CssNode, reason: string) {
		const line = node.loc?.start.line ?? 1;
		problems.push(`${line}: ${reason}: ${lines[line - 1].trim()}`);
	}

	const frames = new Map<string, { standard?: string; webkit?: string; node: CssNode }>();
	walk(parse(css, { positions: true }), function (node) {
		if (
			node.type === 'Rule' &&
			node.prelude.type === 'SelectorList' &&
			node.prelude.children.size > 1
		) {
			// An unknown pseudo-class invalidates the entire list on the LG.
			const selectors = generate(node.prelude);
			if (selectors.includes(':-webkit-full-screen') && selectors.includes(':fullscreen')) {
				report(node, 'put :-webkit-full-screen and :fullscreen in separate rules');
			}
		}

		if (
			node.type === 'Atrule' &&
			node.prelude &&
			node.block &&
			(node.name === 'keyframes' || node.name === '-webkit-keyframes')
		) {
			const name = generate(node.prelude);
			const pair = frames.get(name) ?? { node };
			const version = node.name === 'keyframes' ? 'standard' : 'webkit';
			// generate removes comments and normalizes formatting.
			pair[version] = generate(node.block).replaceAll('-webkit-transform:', 'transform:');
			frames.set(name, pair);
		}

		if (node.type !== 'Declaration') return;
		// Chrome 38 supports aspect ratio media queries, but lacks the CSS property.
		if (node.property === 'aspect-ratio') report(node, 'unsupported property: aspect-ratio');
		if (
			(this.atrule?.name === 'keyframes' || this.atrule?.name === '-webkit-keyframes') &&
			!['transform', '-webkit-transform', 'opacity'].includes(node.property)
		) {
			report(node, `animate transform and opacity only, found ${node.property}`);
		}
		if (
			/^animation($|-)/.test(node.property) &&
			!this.block?.children.some(
				(other) => other.type === 'Declaration' && other.property === '-webkit-' + node.property
			)
		) {
			report(node, `${node.property} without -webkit-${node.property}`);
		}
	});
	for (const [name, pair] of frames) {
		if (!pair.webkit || !pair.standard) {
			report(pair.node, `${name} needs both @keyframes and @-webkit-keyframes`);
		} else if (pair.standard !== pair.webkit) {
			report(pair.node, `@keyframes ${name} differs from @-webkit-keyframes ${name}`);
		}
	}
	return problems;
}

/** Returns one `line: reason: text` entry per rule that matches a line. */
function scanWith(source: string, rules: Rule[]): string[] {
	const problems: string[] = [];
	source.split('\n').forEach((line, index) => {
		for (const [pattern, reason] of rules) {
			if (pattern.test(line)) {
				problems.push(`${index + 1}: ${reason}: ${line.trim()}`);
			}
		}
	});
	return problems;
}

/** Returns one `line: reason: text` entry per rule that matches a line. */
export function scan(source: string, extension: Extension): string[] {
	const stripped = stripComments(source, extension);
	const problems = scanWith(stripped, rulesByExtension[extension]);
	if (extension === '.css') {
		problems.push(...scanCssBlocks(stripped));
	}
	if (extension === '.html') {
		const css = stripComments(styleContents(stripped), '.css');
		problems.push(...scanWith(css, cssRules), ...scanCssBlocks(css));
	}
	return problems;
}
