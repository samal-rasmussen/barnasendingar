// The Chrome 38 scan: patterns for features the TV's Chrome 38-era browser
// lacks and that ESLint's ES5 parser can't see: built-in methods, DOM APIs,
// CSS and HTML. See docs/chrome38-features.md. It is a safety net of simple
// patterns, not a full compatibility check. In HTML files, the contents of
// <style> elements are also checked against the CSS rules. chrome38.test.ts runs it over the
// runtime code, and chrome38-checks.test.ts checks that it, ESLint and tsc
// together catch every unsupported feature the doc lists.

export type Extension = '.js' | '.css' | '.html';

type Rule = [pattern: RegExp, reason: string];

const jsRules: Rule[] = [
	[
		/\.(includes|startsWith|endsWith|repeat|padStart|padEnd|trimStart|trimEnd)\(/,
		'post-ES5 string/array method'
	],
	[/\.(find|findIndex|findLast|flat|flatMap|fill|copyWithin)\(/, 'post-ES5 array method'],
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
	[/aspect-ratio|place-(items|content|self)|color-scheme/, 'unsupported property'],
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

/**
 * Animations without their -webkit- twin, which Chrome 38 needs: a @keyframes
 * with no @-webkit-keyframes of the same name in the file, and an animation
 * property with no -webkit- version in the same block. Returns the same
 * entries as scanWith.
 */
function scanAnimations(css: string): string[] {
	const problems: string[] = [];
	const report = (index: number, reason: string) => {
		const line = css.slice(0, index).split('\n').length;
		problems.push(`${line}: ${reason}: ${css.split('\n')[line - 1].trim()}`);
	};
	const prefixed = new Set(
		[...css.matchAll(/@-webkit-keyframes\s+([\w-]+)/g)].map((match) => match[1])
	);
	for (const match of css.matchAll(/@keyframes\s+([\w-]+)/g)) {
		if (!prefixed.has(match[1])) {
			report(match.index, '@keyframes without its @-webkit-keyframes');
		}
	}
	for (const block of css.matchAll(/\{[^{}]*\}/g)) {
		const properties = new Set(
			[...block[0].matchAll(/[{;\s]([\w-]+)\s*:/g)].map((match) => match[1])
		);
		for (const match of block[0].matchAll(/(?<=[{;\s])animation(-[\w-]+)?(?=\s*:)/g)) {
			if (!properties.has(`-webkit-${match[0]}`)) {
				report(block.index + match.index, `${match[0]} without -webkit-${match[0]}`);
			}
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
		problems.push(...scanAnimations(stripped));
	}
	if (extension === '.html') {
		const css = stripComments(styleContents(stripped), '.css');
		problems.push(...scanWith(css, cssRules), ...scanAnimations(css));
	}
	return problems;
}
