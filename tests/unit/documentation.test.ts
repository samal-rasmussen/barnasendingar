import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const docs = readdirSync(new URL('docs/', root), { recursive: true, encoding: 'utf8' })
	.filter((file) => file.endsWith('.md'))
	.map((file) => 'docs/' + file);

// Follow the inline links and ATX headings used here. Ignore examples in
// code blocks and spans, including examples of Markdown itself.
function prose(file: URL) {
	return readFileSync(file, 'utf8')
		.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '')
		.replace(/`([^`\n]*)`/g, (_, text: string) => text.replace(/[\[\]]/g, ''));
}

function links(markdown: string) {
	return Array.from(markdown.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g), (match) => match[1]);
}

test('the documentation index in AGENTS.md links every project document', () => {
	const section = prose(new URL('AGENTS.md', root))
		.split(/^## Documentation$/m)[1]
		?.split(/^## /m)[0];
	assert.ok(section, 'Missing Documentation section');
	const index = new Set(links(section));
	assert.deepEqual(
		docs.filter((file) => !index.has(file)),
		[]
	);
});

test('local documentation links point to existing files and headings', () => {
	const broken: string[] = [];
	for (const file of ['README.md', 'AGENTS.md', ...docs]) {
		const source = new URL(file, root);
		for (const link of links(prose(source))) {
			if (/^(?:[a-z]+:|\/\/)/i.test(link)) continue;
			const target = new URL(link, source);
			if (!existsSync(target)) {
				broken.push(file + ' → ' + link);
			} else if (target.hash && target.pathname.endsWith('.md')) {
				const headings = Array.from(prose(target).matchAll(/^#{1,6}\s+(.+)$/gm), (match) =>
					match[1]
						.trim()
						.toLowerCase()
						.replace(/[^\p{L}\p{N}_ -]/gu, '')
						.replaceAll(' ', '-')
				);
				if (!headings.includes(decodeURIComponent(target.hash.slice(1))))
					broken.push(file + ' → ' + link);
			}
		}
	}
	assert.deepEqual(broken, []);
});
