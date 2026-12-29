import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, plain } from './runtime.ts';

const episode = (title: string, number: string) => ({
	title,
	id: 'id-' + number,
	img: 'episode.png',
	mediaId: number
});

/** Each test gets its own catalogue, served in non-alphabetical order. */
function setup() {
	const alfa = {
		title: 'Alfa',
		id: 'a',
		img: 'a.png',
		episodes: [episode('Partur 1', '1'), episode('Partur 2', '2'), episode('Partur 1', '3')]
	};
	const beta = { title: 'Beta', id: 'b', img: 'b.png', episodes: [episode('Partur 1', '4')] };
	const BS = loadRuntime(['core/http.js', 'core/data.js']).BS;
	BS.http.getJson = (url: string, callback: (error: Error | null, result?: unknown) => void) => {
		assert.equal(url, '/assets/shows.json');
		callback(null, [beta, alfa]);
	};
	return { data: BS.data, http: BS.http, alfa, beta };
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

test('invalid catalogues fail once without replacing any part of a good catalogue', () => {
	const { data, http, alfa, beta } = setup();
	data.load((error: Error | null) => assert.ifError(error));
	const previous = data.getShows();
	const episode = alfa.episodes[0];
	for (const value of [
		null,
		{},
		[],
		[null],
		[alfa, alfa],
		[alfa, { ...beta, episodes: [episode] }],
		[{ ...alfa, img: '' }],
		[{ ...alfa, episodes: [] }],
		...[
			null,
			{ ...episode, id: '' },
			{ ...episode, title: 42 },
			{ ...episode, durationSec: -1 },
			{ ...episode, durationSec: 1.5 },
			{ ...episode, mediaId: 42 }
		].map((item) => [{ ...alfa, episodes: [item] }])
	]) {
		http.getJson = (_url: string, done: (error: null, value: unknown) => void) => done(null, value);
		const messages: string[] = [];
		data.load((error: Error | null) => messages.push(error?.message || 'success'));
		assert.deepEqual(messages, ['Invalid show catalogue.']);
		assert.equal(data.getShows(), previous);
		assert.equal(data.getShow('b'), beta);
	}
});
