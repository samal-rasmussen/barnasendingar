import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const publicDir = new URL('../../public/', import.meta.url);

/**
 * Runs runtime scripts from public/ in a fresh sandbox, the way the browser
 * would load them with <script> tags, and returns the sandbox's `window`.
 */
export function loadRuntime(files: string[], globals: Record<string, unknown> = {}): vm.Context {
	const context = vm.createContext({
		document: {},
		addEventListener() {},
		console: { error() {} },
		...globals
	});
	context.window = context;

	for (const file of ['core/app.js', ...files]) {
		const code = readFileSync(new URL(file, publicDir), 'utf8');
		vm.runInContext(code, context, { filename: file });
	}
	return context;
}

/** Copies a value out of the sandbox, so node:assert can compare it. */
export function plain<T>(value: T): T {
	return JSON.parse(JSON.stringify(value));
}

export const storyScripts = [
	'motion',
	'flying',
	'jumping',
	'eating',
	'seal',
	'fulmar',
	'hare',
	'collie'
].map((name) => 'components/scene/' + name + '.js');
