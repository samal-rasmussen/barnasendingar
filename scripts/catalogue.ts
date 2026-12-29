import type {
	Episode as PublicEpisode,
	EpisodeId,
	Show as PublicShow,
	ShowId
} from './shared-types.d.ts';

export interface Episode extends PublicEpisode {
	date: string;
	url: string;
}
export interface Show extends PublicShow {
	url: string;
	episodes: Episode[];
}

// Only the downloader needs broadcast dates. Source URLs have served
// their purpose once the scraper has checked the IDs.
export function catalogueFiles(scraped: Show[]) {
	const dates: Record<string, string> = {};
	const shows: PublicShow[] = scraped.map(({ id, img, title, episodes }) => ({
		id,
		img,
		title,
		episodes: episodes.map(({ date, url: _url, ...episode }) => {
			dates[episode.id] = date;
			return episode;
		})
	}));
	return { shows, dates };
}

// The path belongs to the show. KVF sometimes links to a numbered Drupal
// node directly, so keep those distinct from the named shows.
export function showId(url: string): ShowId {
	const path = new URL(url).pathname;
	const node = /^\/node\/(\d+)\/?$/.exec(path);
	const slug = /^\/vit\/(?:sending\/sv\/|sjonvarp\/)?([^/]+)\/?$/.exec(path);
	if (node) return ('node-' + node[1]) as ShowId;
	if (slug) return slug[1] as ShowId;
	throw new Error('Unknown show address ' + url);
}

export function episodeId(url: string): EpisodeId {
	const id = new URL(url).searchParams.get('sid');
	if (!id || !/^\d+$/.test(id)) throw new Error('Missing episode sid in ' + url);
	return id as EpisodeId;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

// Overlapping archive pages can contain the same broadcast. Resolve that
// before requesting playlists and keep the earliest listing in date order.
export function orderedEpisodes(episodes: Episode[]): Episode[] {
	const unique = new Map<EpisodeId, Episode>();
	for (const episode of episodes.toSorted(
		(a, b) => collator.compare(a.date, b.date) || collator.compare(a.id, b.id)
	)) {
		if (!unique.has(episode.id)) unique.set(episode.id, episode);
	}
	return [...unique.values()];
}

export function validateCatalogue(shows: Show[]) {
	if (!shows.length) throw new Error('Empty catalogue');
	const ids = new Set<ShowId>();
	const broadcasts = new Set<EpisodeId>();
	for (const show of shows) {
		if (!show.title || !show.img || !show.episodes.length || show.id !== showId(show.url))
			throw new Error('Invalid show ' + show.url);
		if (ids.has(show.id)) throw new Error('Duplicate show ' + show.id);
		ids.add(show.id);
		for (const episode of show.episodes) {
			if (
				!episode.title ||
				!episode.img ||
				episode.id !== episodeId(episode.url) ||
				(episode.durationSec !== undefined &&
					(!Number.isInteger(episode.durationSec) || episode.durationSec <= 0))
			)
				throw new Error('Invalid episode ' + episode.url);
			// The trip queue follows broadcasts even across a change of show.
			if (broadcasts.has(episode.id)) throw new Error('Duplicate episode ' + episode.id);
			broadcasts.add(episode.id);
		}
	}
}
