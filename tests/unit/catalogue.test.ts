// Sanity checks for the scraped catalogue. Run after `node --run scrape`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Show } from '../../scripts/shared-types.d.ts';

import { episodeId, showId, orderedEpisodes, validateCatalogue } from '../../scripts/catalogue.ts';

const shows: Show[] = JSON.parse(
	readFileSync(new URL('../../public/assets/shows.json', import.meta.url), 'utf8')
);

test('the committed catalogue has valid metadata and unambiguous IDs', () => {
	validateCatalogue(shows);
});

test('links use the KVF show path and broadcast ID independently of display names', () => {
	assert.equal(showId('https://kvf.fo/vit/sending/sv/grisa-peppa'), 'grisa-peppa');
	assert.equal(showId('https://kvf.fo/vit/sakin'), 'sakin');
	assert.equal(showId('https://kvf.fo/node/158506'), 'node-158506');
	assert.equal(episodeId('https://kvf.fo/vit/sakin?other=x&sid=302'), '302');
	assert.throws(() => episodeId('https://kvf.fo/vit/sakin?sid=no'), /sid/);
});

test('overlapping pages collapse by broadcast ID before media lookup, keeping distinct repeats', () => {
	const [a, b] = shows.flatMap((show) => show.episodes);
	const first = { ...a, title: 'Repeat', date: '2024-01-01' };
	const second = { ...b, title: 'Repeat', date: '2024-01-02' };
	assert.deepEqual(orderedEpisodes([second, first, { ...first, date: '2024-02-01' }]), [
		first,
		second
	]);
	assert.throws(() => validateCatalogue([]), /Empty/);
	assert.throws(() => validateCatalogue([shows[0], shows[0]]), /Duplicate show/);
	assert.throws(
		() => validateCatalogue([shows[0], { ...shows[1], episodes: [first] }]),
		/Duplicate episode/
	);
});

test('episode lengths are positive when available', (t) => {
	for (const show of shows) {
		for (const { title, durationSec, mediaId } of show.episodes) {
			// Missing metadata is allowed, but worth reporting after a scrape.
			if (!mediaId) {
				t.diagnostic(`no mediaId: ${show.title} / ${title}`);
			} else if (durationSec === undefined) {
				t.diagnostic(`no length: ${show.title} / ${title}`);
			}
			if (durationSec !== undefined) {
				assert.ok(
					typeof durationSec === 'number' && durationSec > 0,
					`${show.title} / ${title}: length ${durationSec}`
				);
			}
		}
	}
});
