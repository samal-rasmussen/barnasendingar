import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogueFiles } from '../../scripts/catalogue.ts';
import { scrapeCatalogue } from '../../scripts/scrape.ts';

test('same-titled shows stay separate, overlapping listings fetch once and films use their player', async (t) => {
	const row = (url: string) =>
		`<div class="views-row"><img src="/cover.jpg"><div class="views-field-title"><a href="${url}">Same</a></div></div>`;
	const cell = `<div class="quicktabs-tabpage"><div class="quicktabs-views-group">
		<img src="/episode.jpg"><div class="views-field views-field-title"><a>First</a></div>
		<div class="views-field views-field-field-mynd"><a href="/vit/a?sid=42"></a></div>
	</div></div>`;
	const pages: Record<string, string> = {
		'/vit/sjonvarp/sendingar': `<div class="view-content">${row('/vit/a')}${row('/node/23')}</div>`,
		'/vit/a': cell + '<li class="pager-next"><a href="/vit/a?page=1"></a></li>',
		'/vit/a?page=1': cell,
		'/node/23': `<div id="sending_uvtitle">Film</div><script>var media = 'film';var __activenode="?sid=99";var __nimage="film.jpg";</script>`,
		'/vit/a?sid=42': 'No video',
		'/node/23?sid=99': "var media = 'film';",
		'/stream.m3u8': '#EXTM3U\n#EXTINF:6.4,\n1.ts\n#EXTINF:3.5,\n2.ts'
	};
	const requests: string[] = [];
	t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
		const url = new URL(input);
		const key = url.pathname + url.search;
		requests.push(key);
		const body = key.endsWith('/film.smil?type=m3u8') ? '#EXTM3U\n/stream.m3u8' : pages[key];
		assert.ok(body, key);
		return { ok: true, url: url.href, text: async () => body };
	});
	const { shows, episodesCount } = await scrapeCatalogue();
	assert.equal(episodesCount, 2);
	const files = catalogueFiles(shows);
	assert.equal(files.dates['42'], shows[0].episodes[0].date);
	assert.doesNotMatch(JSON.stringify(files.shows), /"(date|url)":/);
	assert.equal(requests.filter((key) => key === '/vit/a?sid=42').length, 1);
	assert.deepEqual(
		shows.map((show) => [show.id, show.episodes[0].id, show.episodes[0].durationSec]),
		[
			['a', '42', undefined],
			['node-23', '99', 10]
		]
	);
});
