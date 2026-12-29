// Each component or page registers the HTML file named after its folder.
import { readdirSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const root = new URL('../public/', import.meta.url);

export const folders = ['components', 'pages'].flatMap((layer) =>
	readdirSync(new URL(layer + '/', root), { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map(({ name }) => ({ name, path: `${layer}/${name}/${name}` }))
);

export const files = folders.map(({ path }) => ({
	path,
	html: JSDOM.fragment(readFileSync(new URL(path + '.html', root), 'utf8'))
}));
