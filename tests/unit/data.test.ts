import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain } from './runtime.ts';

const episode = (title: string, number: string) => ({
	title,
	id: 'id-' + number,
	mediaId: number
});

/** Each test gets its own catalogue, served in non-alphabetical order. */
function setup() {
	const alfa = {
		title: 'Alfa',
		id: 'a',
		episodes: [episode('Partur 1', '1'), episode('Partur 2', '2'), episode('Partur 1', '3')]
	};
	const beta = { title: 'Beta', id: 'b', episodes: [episode('Partur 1', '1')] };
	const BS = loadRuntime(['core/http.js', 'core/data.js']).BS;
	BS.http.getJson = (url: string, callback: (error: Error | null, result?: unknown) => void) => {
		assert.equal(url, '/assets/shows.json');
		callback(null, [beta, alfa]);
	};
	return { data: BS.data, alfa, beta };
}

test('has no shows until the catalogue loads, then all of them in order', () => {
	const { data } = setup();
	assert.deepEqual(plain(data.getShows()), []);
	assert.equal(data.getShow('a'), undefined);

	data.load(() => {});
	const shows: { title: string }[] = data.getShows();
	assert.deepEqual(
		Array.from(shows, (show) => show.title),
		['Beta', 'Alfa']
	);
});

test('passes on a failed load', () => {
	const BS = loadRuntime(['core/http.js', 'core/data.js']).BS;
	const failure = new Error('failed');
	const results: (Error | null)[] = [];
	BS.http.getJson = (_url: string, callback: (error: Error) => void) => callback(failure);

	BS.data.load((error: Error | null) => results.push(error));

	assert.deepEqual(results, [failure]);
});

test('finds shows by ID, with no fallback to a title', () => {
	const { data, beta } = setup();
	data.load(() => {});
	assert.equal(data.getShow('b'), beta);
	assert.equal(data.getShow('Beta'), undefined);
	assert.equal(data.getShow('Gamma'), undefined);
	assert.equal(data.getShow('constructor'), undefined);
});

test('episode IDs distinguish identical titles and a missing ID never falls back to a title', () => {
	const { data, alfa } = setup();
	assert.equal(data.getEpisode(alfa, 'id-3'), alfa.episodes[2]);
	assert.equal(data.getEpisode(alfa, 'Partur 1'), undefined);
});

test('finds the next episode by ID', () => {
	const { data, alfa } = setup();
	assert.equal(data.getNextEpisode(alfa, alfa.episodes[0]), alfa.episodes[1]);
	assert.equal(data.getNextEpisode(alfa, { id: 'id-2' }), alfa.episodes[2]);
	assert.equal(data.getNextEpisode(alfa, alfa.episodes[2]), undefined);
	assert.equal(data.getNextEpisode(alfa, { id: 'missing', mediaId: '1' }), undefined);
});

test('builds the playlist address from a mediaId', () => {
	const { data } = setup();
	assert.equal(
		data.playlistUrl('abc-1'),
		'https://vod.kringvarp.fo/redirect/video/_definst_/smil:smil/video/abc-1.smil?type=m3u8'
	);
});
