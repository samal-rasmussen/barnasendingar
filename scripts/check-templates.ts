import { isDeepStrictEqual } from 'node:util';
import { format, resolveConfig } from 'prettier';
import { files } from './component-files.ts';
import { templates } from './types/templates.ts';

type Catalogue = Record<string, { element: string; refs: Record<string, string> }>;

function tag(element: Element) {
	return element.namespaceURI === 'http://www.w3.org/2000/svg'
		? 'svg:' + element.localName
		: element.localName;
}

// Format just the entries to paste, including quotes for IDs with hyphens.
async function entries(changes: Catalogue) {
	const source = 'const templates = {\n' + JSON.stringify(changes).slice(1);
	const config = await resolveConfig('scripts/types/templates.ts');
	const formatted = await format(source, { ...config, parser: 'typescript' });
	return formatted.split('\n').slice(1, -2).join('\n') + ',';
}

export async function checkTemplates(sources = files, catalogue: Catalogue = templates) {
	const owners = new Map<string, string>();
	const problems: string[] = [];
	const changes: Catalogue = {};
	for (const { path, html } of sources) {
		for (const template of html.querySelectorAll('template')) {
			const { id, content } = template;
			const file = 'public/' + path + '.html';
			if (!id || template.parentNode !== html) {
				problems.push(`${file}: BS.load only registers top-level templates with an ID.`);
				continue;
			}
			if (owners.has(id)) {
				problems.push(`Template "${id}" is in both ${owners.get(id)} and ${file}.`);
				continue;
			}
			owners.set(id, file);
			const root = content.firstElementChild;
			if (!root) {
				problems.push(`${file}: Template "${id}" needs a first element.`);
				continue;
			}
			const refs = new Map<string, string>();
			for (const node of content.querySelectorAll('[data-ref]')) {
				const name = node.getAttribute('data-ref');
				if (!name || refs.has(name)) {
					problems.push(`${file}: Empty or duplicate data-ref "${name}" in "${id}".`);
					continue;
				}
				refs.set(name, tag(node));
			}
			const actual = { element: tag(root), refs: Object.fromEntries(refs) };
			if (!isDeepStrictEqual(actual, catalogue[id])) {
				problems.push(`${file}: ${Object.hasOwn(catalogue, id) ? 'Update' : 'Add'} "${id}".`);
				changes[id] = actual;
			}
		}
	}
	for (const id of Object.keys(catalogue)) {
		if (!owners.has(id)) problems.push(`Remove "${id}" from scripts/types/templates.ts.`);
	}
	if (Object.keys(changes).length) {
		problems.push('\nPaste into scripts/types/templates.ts:\n' + (await entries(changes)));
	}
	return problems;
}

if (import.meta.main) {
	const problems = await checkTemplates();
	if (problems.length) {
		console.error(problems.join('\n'));
		process.exitCode = 1;
	}
}
