// Sanity checks for the scraped catalogue. Run after `node --run scrape`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Show } from '../../scripts/shared-types.d.ts';

const shows: Show[] = JSON.parse(
	readFileSync(new URL('../../public/assets/shows.json', import.meta.url), 'utf8')
);

test('the catalogue has shows', () => {
	assert.ok(Array.isArray(shows) && shows.length > 0);
});

test('every show has a unique title, an image and episodes', () => {
	const titles = new Set<string>();
	for (const show of shows) {
		assert.ok(show.title, 'show without a title');
		assert.ok(!titles.has(show.title), `duplicate show title: ${show.title}`);
		titles.add(show.title);
		assert.ok(show.img, `${show.title}: no image`);
		assert.ok(show.episodes.length > 0, `${show.title}: no episodes`);
	}
});

test('every episode has a title, an image and a sortKey unique within its show', () => {
	for (const show of shows) {
		const sortKeys = new Set<string>();
		for (const episode of show.episodes) {
			const name = `${show.title} / ${episode.title}`;
			assert.ok(episode.title, `${show.title}: episode without a title`);
			assert.ok(episode.img, `${name}: no image`);
			assert.ok(episode.sortKey, `${name}: no sortKey`);
			assert.ok(!sortKeys.has(episode.sortKey), `${name}: duplicate sortKey ${episode.sortKey}`);
			sortKeys.add(episode.sortKey);
		}
	}
});

test('every episode has an ID unique within its show', () => {
	for (const show of shows) {
		const ids = new Set<string>();
		for (const episode of show.episodes) {
			assert.ok(episode.id, `${show.title} / ${episode.title}: missing ID`);
			assert.ok(!ids.has(episode.id), `${show.title}: duplicate ID ${episode.id}`);
			ids.add(episode.id);
		}
	}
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
