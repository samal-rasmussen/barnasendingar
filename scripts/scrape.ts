import { writeFileSync } from 'fs';
import { JSDOM } from 'jsdom';
import PQueue from 'p-queue';
import {
	type Show,
	type Episode,
	catalogueFiles,
	showId,
	episodeId,
	orderedEpisodes,
	validateCatalogue
} from './catalogue.ts';
import type { MediaId } from './shared-types.d.ts';
import { bar, clearStatus, duration, log, setStatus } from './status.ts';

const collator = new Intl.Collator(undefined, {
	numeric: true,
	sensitivity: 'base'
});
const urlPrefix = 'https://kvf.fo';
const mediaPattern = /var media = '([^']+)';/;
const showsJsonUrl = new URL('../public/assets/shows.json', import.meta.url);
// A z char for every char in a date, so that it sorts last
const missingDate = 'zzzzzzzzzzzzzzzzzzzzzzzzz';
const playlistTimeoutMs = 20_000;

async function fetchHtml(url: string): Promise<string> {
	let response = await fetch(url, { redirect: 'manual', cache: 'no-store' });
	if (response.status === 301 || response.status === 302) {
		const location = response.headers.get('location');
		if (!location) throw new Error('No redirect location for ' + url);
		const redirect = new URL(location, url);
		redirect.searchParams.set('cache-bust', String(Date.now()));
		response = await fetch(redirect, { cache: 'no-store' });
	}
	if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + url);
	return response.text();
}

const started = Date.now();

function showProgress(
	label: string,
	done: number,
	total: number,
	detail: string,
	passStarted: number
): void {
	const elapsed = (Date.now() - started) / 1000;
	const left = done ? ((Date.now() - passStarted) / 1000 / done) * (total - done) : NaN;
	const eta = Number.isFinite(left) ? ` · ~${duration(left)} left` : '';
	const percent = total ? Math.floor((100 * done) / total) : 100;
	// Variable-length detail goes last so truncation to terminal width only cuts it
	setStatus(
		`${label} ${bar(total ? done / total : 1)} ${percent}% ${done}/${total} · ${duration(elapsed)}${eta} · ${detail}`
	);
}

function parseEpisodeElement(el: HTMLElement): Episode | undefined {
	if (!el.children.length) return;
	const img = el.querySelector('img')?.src;
	const title = el.querySelector('.views-field.views-field-title a')?.textContent?.trim();
	const href = el.querySelector<HTMLAnchorElement>('.views-field.views-field-field-mynd a')?.href;
	if (!img || !title || !href) throw new Error('Incomplete episode listing');
	const url = new URL(href, urlPrefix).href;
	const date =
		el
			.querySelector('.views-field.views-field-field-publish span')
			?.getAttribute('content')
			?.trim() || missingDate;
	return { date, durationSec: undefined, id: episodeId(url), img, mediaId: undefined, title, url };
}

async function fetchPlaylist(url: string | URL): Promise<{ text: string; url: string }> {
	const response = await fetch(url, { signal: AbortSignal.timeout(playlistTimeoutMs) });
	if (!response.ok) {
		throw new Error(`HTTP ${response.status} for ${response.url}`);
	}
	return { text: await response.text(), url: response.url };
}

// The length in whole seconds of a video, which is the sum of its segments' lengths.
async function scrapeDuration(mediaId: MediaId): Promise<number> {
	const master = await fetchPlaylist(
		`https://vod.kringvarp.fo/redirect/video/_definst_/smil:smil/video/${mediaId}.smil?type=m3u8`
	);
	const stream = /^[^#\s].*$/m.exec(master.text)?.[0].trim();
	if (stream == null) {
		throw new Error(`No stream in ${master.url}`);
	}
	// Stream addresses are relative to the server that the master playlist redirects to
	const { text, url } = await fetchPlaylist(new URL(stream, master.url));
	let seconds = 0;
	for (const [, length] of text.matchAll(/^#EXTINF:([\d.]+)/gm)) {
		seconds += Number(length);
	}
	const durationSec = Math.round(seconds);
	if (!(durationSec > 0)) {
		throw new Error(`No length in ${url}`);
	}
	return durationSec;
}

// Shows with a single video, such as films, can have a player on their page but no episode list.
// Returns undefined if there is no player with a video either.
function parsePlayerEpisode(
	html: string,
	document: Document,
	showUrl: string
): Episode | undefined {
	const query = /var __activenode="(\?sid=\d+)"/.exec(html)?.[1];
	const title = document.querySelector('#sending_uvtitle')?.textContent?.trim();
	const img = /var __nimage="([^"]+)"/.exec(html)?.[1];
	if (!mediaPattern.test(html) || query == null || !title || img == null) {
		return;
	}

	const url = new URL(query, showUrl).href;
	// Shown as dd-mm-yyyy, without a time
	const publish = document.querySelector('#sending_publish')?.textContent ?? '';
	const [, day, month, year] = /(\d{2})-(\d{2})-(\d{4})/.exec(publish) ?? [];
	const date = year == null ? missingDate : `${year}-${month}-${day}`;

	return { date, durationSec: undefined, id: episodeId(url), img, mediaId: undefined, title, url };
}

async function scrapeShow(showUrl: string): Promise<Episode[]> {
	const showHtml = await fetchHtml(showUrl);
	const { document } = new JSDOM(showHtml).window;
	const episodes = await scrapeEpisodeList(document);
	if (episodes.length === 0) {
		const episode = parsePlayerEpisode(showHtml, document, showUrl);
		if (episode != null) {
			episodes.push(episode);
		}
	}
	return episodes;
}

// Reads the episode list on a show page and on the pages after it.
async function scrapeEpisodeList(document: Document): Promise<Episode[]> {
	const episodes: Episode[] = [];
	const cells = document.querySelectorAll<HTMLElement>(
		'.quicktabs-tabpage > .quicktabs-views-group'
	);
	for (let i = 0; i < cells.length; i++) {
		const e = cells[i];
		const episode = parseEpisodeElement(e);
		if (episode != null) {
			episodes.push(episode);
		}
	}

	const nextPage = document.querySelector<HTMLAnchorElement>('li.pager-next a');
	if (nextPage != null) {
		const nextPageUrl = new URL(nextPage.href, urlPrefix).href;
		const nextPageDom = new JSDOM(await fetchHtml(nextPageUrl));
		const nextPageEpisodes = await scrapeEpisodeList(nextPageDom.window.document);
		episodes.push(...nextPageEpisodes);
	}

	return episodes;
}

async function scrapeShowsList(): Promise<Show[]> {
	const showsHtml = await fetchHtml('https://kvf.fo/vit/sjonvarp/sendingar');
	const showsDom = new JSDOM(showsHtml);

	const partialShows: Show[] = [];
	showsDom.window.document.querySelectorAll('.view-content .views-row').forEach((el) => {
		const img = el.querySelector('img')?.src;
		const a = el.querySelector<HTMLAnchorElement>('.views-field-title a');
		const title = a?.textContent?.trim();
		if (!img || !a?.href || !title) throw new Error('Incomplete show listing');
		const url = new URL(a.href, urlPrefix).href;
		const show: Show = { id: showId(url), img, title, url, episodes: [] };
		partialShows.push(show);
	});

	partialShows.sort((a, b) => collator.compare(a.title, b.title));
	return partialShows;
}

export async function scrapeCatalogue() {
	const partialShows = await scrapeShowsList();

	log(`Scraping ${partialShows.length} shows`);
	const showsStarted = Date.now();
	let showsDone = 0;
	let episodesCount = 0;
	showProgress('shows', showsDone, partialShows.length, 'starting', showsStarted);
	const showPromises: Array<() => Promise<void>> = [];
	for (const show of partialShows) {
		showPromises.push(async () => {
			const episodes = orderedEpisodes(await scrapeShow(show.url));
			show.episodes = episodes;
			episodesCount += show.episodes.length;
			showsDone++;
			const count = String(episodes.length).padStart(2);
			const noun = (episodes.length === 1 ? 'episode' : 'episodes').padEnd(8);
			log(`${count} ${noun} ${show.title}`);
			showProgress('shows', showsDone, partialShows.length, show.title, showsStarted);
		});
	}
	const showQueue = new PQueue({ concurrency: 6 });
	await showQueue.addAll(showPromises);
	log(`Found ${episodesCount} episodes`);

	const episodesStarted = Date.now();
	let episodesDone = 0;
	let missingMediaIds = 0;
	showProgress('episodes', episodesDone, episodesCount, 'starting', episodesStarted);
	const episodePromises: Array<() => Promise<void>> = [];
	const shows = partialShows.filter((show) => {
		if (!show.episodes.length) log('Left out, no episodes: ' + show.title);
		return show.episodes.length > 0;
	});
	validateCatalogue(shows);
	for (const show of shows) {
		for (const episode of show.episodes) {
			episodePromises.push(async () => {
				const html = await fetchHtml(episode.url);
				const mediaId = mediaPattern.exec(html)?.[1] as MediaId | undefined;
				episode.mediaId = mediaId;
				episodesDone++;
				if (mediaId == null) {
					missingMediaIds++;
					log(`No mediaId: ${show.title} – ${episode.title} (${episode.url})`);
				}
				showProgress(
					'episodes',
					episodesDone,
					episodesCount,
					`${show.title} – ${episode.title}`,
					episodesStarted
				);
			});
		}
	}
	const episodesQueue = new PQueue({ concurrency: 25 });
	await episodesQueue.addAll(episodePromises);

	const durationsStarted = Date.now();
	let durationsDone = 0;
	let missingDurations = 0;
	const durationPromises: Array<() => Promise<void>> = [];
	for (const show of shows) {
		for (const episode of show.episodes) {
			const { mediaId } = episode;
			if (mediaId == null) {
				continue;
			}
			durationPromises.push(async () => {
				const name = `${show.title} – ${episode.title}`;
				try {
					episode.durationSec = await scrapeDuration(mediaId);
				} catch (error) {
					missingDurations++;
					log(`No length: ${name} (${mediaId}): ${error}`);
				}
				durationsDone++;
				showProgress('lengths', durationsDone, durationPromises.length, name, durationsStarted);
			});
		}
	}
	const durationsQueue = new PQueue({ concurrency: 4 });
	await durationsQueue.addAll(durationPromises);

	clearStatus();
	validateCatalogue(shows);
	return { shows, episodesCount, missingMediaIds, missingDurations };
}

if (import.meta.main) {
	const { shows, episodesCount, missingMediaIds, missingDurations } = await scrapeCatalogue();
	const files = catalogueFiles(shows);
	writeFileSync(
		new URL('./episode-dates.json', import.meta.url),
		JSON.stringify(files.dates, null, '\t') + '\n'
	);
	writeFileSync(showsJsonUrl, JSON.stringify(files.shows, null, '\t'));
	log(
		`Wrote ${shows.length} shows, ${episodesCount} episodes (${missingMediaIds} without mediaId, ${missingDurations} with video but no length) in ${duration((Date.now() - started) / 1000)}`
	);
}
