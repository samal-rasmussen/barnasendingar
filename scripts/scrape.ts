import { writeFileSync } from 'fs';
import { JSDOM } from 'jsdom';
import PQueue from 'p-queue';
// import * as prettier from 'prettier';
import type { Show, Episode } from './shared-types.d.ts';
import { bar, clearStatus, duration, log, setStatus } from './status.ts';

type PartialEpisode = Omit<Episode, 'mediaId' | 'durationSec'>;
type PartialShow = Omit<Show, 'episodes'> & { episodes: PartialEpisode[] };

const collator = new Intl.Collator(undefined, {
	numeric: true,
	sensitivity: 'base'
});
const urlPrefix = 'https://kvf.fo';
const regex = new RegExp(`(var media = ')(.+)';`);
const showsJsonUrl = new URL('../public/assets/shows.json', import.meta.url);
// A z char for every char in a date, so that it sorts last
const missingDate = 'zzzzzzzzzzzzzzzzzzzzzzzzz';
const playlistTimeoutMs = 20_000;
let episodesCount = 0;

// async function pretty(html: string): Promise<string> {
// 	return await prettier.format(html, { parser: 'html' });
// }

async function fetchHtml(urlString: string): Promise<string> {
	try {
		const response = await fetch(urlString, {
			// Prevent automatic redirects
			redirect: 'manual',
			// no-store to prevent caching
			cache: 'no-store'
		});
		if (response.status === 301 || response.status === 302) {
			// Handle redirect manually
			const redirectLocation = response.headers.get('location');
			if (redirectLocation == null) {
				throw new Error(`No redirect location found for ${urlString}`);
			}
			const redirectUrlString = urlPrefix + redirectLocation;
			const redirectUrl = new URL(redirectUrlString);
			redirectUrl.searchParams.set('cache-bust', Date.now().toString());
			const redirect_response = await fetch(redirectUrl, {
				cache: 'no-store'
			});
			const html = await redirect_response.text();
			return html;
		}
		const html = await response.text();
		// console.log('writing html to console');
		// console.log(html);
		return html;
	} catch (error) {
		log(`Failed to fetch HTML from ${urlString}: ${error}`);
		throw error;
	}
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

// Returns undefined for empty cells, which have no episode.
function parseEpisodeElement(el: HTMLElement): PartialEpisode | undefined {
	// console.log('parseEpisodeElement', el.innerHTML);
	if (el.children.length === 0) {
		return;
	}
	// console.log(pretty(el.innerHTML));

	const img = el.querySelector('img') as HTMLImageElement;
	const title_a = el.querySelector('.views-field.views-field-title a') as HTMLAnchorElement;
	const url_a = el.querySelector('.views-field.views-field-field-mynd a') as HTMLAnchorElement;
	const publish_span = el.querySelector('.views-field.views-field-field-publish span');
	const id = parseEpisodeId(url_a.href);
	const url = urlPrefix + url_a.href;
	const title = title_a.textContent ?? '';
	let date = publish_span?.getAttribute('content');
	if (date == null || typeof date !== 'string' || date.trim().length === 0) {
		// console.warn(new Error(`No date found`, { cause: { url, title } }));
		date = missingDate;
	}
	const sortKey = `date: ${date} id: ${id}`;

	const episode: PartialEpisode = {
		date,
		id,
		img: img.src,
		showTitle: title,
		sortKey,
		title,
		url
	};

	return episode;
}

function parseEpisodeId(url: string): string {
	let id = url.split('/vit/sjonvarp/')[1];
	if (id == null) {
		id = url.split('/vit/sending/sv/')[1];
	}
	if (id == null) {
		id = url.split('/node/')[1];
	}
	if (id == null) {
		id = url.split('/vit/')[1];
	}
	if (id == null) {
		log(`[parseEpisodeId] No id found after trying known patterns: ${url}`);
		throw new Error(`No id found for ${url}`);
	}
	return id;
}

async function scrapeEpisode(episode: PartialEpisode): Promise<{ mediaId: string | undefined }> {
	const episodeHtml = await fetchHtml(episode.url);
	const result = regex.exec(episodeHtml);
	const mediaId = result?.[2];

	// const showPage = await fetch(episode.url);
	// const showPageHtml = await showPage.text();
	// console.log(showPageHtml);
	return { mediaId };
}

async function fetchPlaylist(url: string | URL): Promise<{ text: string; url: string }> {
	const response = await fetch(url, { signal: AbortSignal.timeout(playlistTimeoutMs) });
	if (!response.ok) {
		throw new Error(`HTTP ${response.status} for ${response.url}`);
	}
	return { text: await response.text(), url: response.url };
}

// The length in whole seconds of a video, which is the sum of its segments' lengths.
async function scrapeDuration(mediaId: string): Promise<number> {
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
): PartialEpisode | undefined {
	const query = /var __activenode="(\?sid=\d+)"/.exec(html)?.[1];
	const title = document.querySelector('#sending_uvtitle')?.textContent?.trim();
	const img = /var __nimage="([^"]+)"/.exec(html)?.[1];
	if (!regex.test(html) || query == null || !title || img == null) {
		return;
	}

	const url = showUrl + query;
	const id = parseEpisodeId(url);
	// Shown as dd-mm-yyyy, without a time
	const publish = document.querySelector('#sending_publish')?.textContent ?? '';
	const [, day, month, year] = /(\d{2})-(\d{2})-(\d{4})/.exec(publish) ?? [];
	const date = year == null ? missingDate : `${year}-${month}-${day}`;

	return { date, id, img, showTitle: title, sortKey: `date: ${date} id: ${id}`, title, url };
}

async function scrapeShow(showUrl: string): Promise<PartialEpisode[]> {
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
async function scrapeEpisodeList(document: Document): Promise<PartialEpisode[]> {
	const episodes: PartialEpisode[] = [];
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
		const nextPageUrl = urlPrefix + nextPage.href;
		const nextPageDom = new JSDOM(await fetchHtml(nextPageUrl));
		const nextPageEpisodes = await scrapeEpisodeList(nextPageDom.window.document);
		episodes.push(...nextPageEpisodes);
	}

	return episodes.sort((a, b) => collator.compare(a.sortKey, b.sortKey));
}

async function scrapeShowsList(): Promise<PartialShow[]> {
	const showsHtml = await fetchHtml('https://kvf.fo/vit/sjonvarp/sendingar');
	const showsDom = new JSDOM(showsHtml);

	const partialShows: PartialShow[] = [];
	showsDom.window.document.querySelectorAll('.view-content .views-row').forEach((el) => {
		const img = el.querySelector('img') as HTMLImageElement;
		const a = el.querySelector('.views-field-title a') as HTMLAnchorElement;
		const title = a.textContent ?? '';
		const show: Show = {
			img: img.src,
			title,
			url: urlPrefix + a.href,
			episodes: []
		};
		// if (title === 'Alt í 1um') {
		// }
		partialShows.push(show);
	});

	partialShows.sort((a, b) => collator.compare(a.title, b.title));
	return partialShows;
}

async function run() {
	const partialShows = await scrapeShowsList();

	log(`Scraping ${partialShows.length} shows`);
	const showsStarted = Date.now();
	let showsDone = 0;
	showProgress('shows', showsDone, partialShows.length, 'starting', showsStarted);
	const showPromises: Array<() => Promise<void>> = [];
	for (const show of partialShows) {
		showPromises.push(async () => {
			const episodes = await scrapeShow(show.url);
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
	const showsMap = new Map<string, Episode[]>();
	partialShows.forEach((show) => showsMap.set(show.title, []));
	const collectedEpisodes = (showTitle: string): Episode[] => {
		const episodes = showsMap.get(showTitle);
		if (episodes == null) {
			throw new Error(`No episode list for show ${showTitle}`);
		}
		return episodes;
	};
	for (const partialShow of partialShows) {
		for (const [index, partialEpisode] of Array.from(partialShow.episodes.entries())) {
			episodePromises.push(async () => {
				const { mediaId } = await scrapeEpisode(partialEpisode);
				episodesDone++;
				if (mediaId == null) {
					missingMediaIds++;
					log(`No mediaId: ${partialShow.title} – ${partialEpisode.title} (${partialEpisode.url})`);
				}
				showProgress(
					'episodes',
					episodesDone,
					episodesCount,
					`${partialShow.title} – ${partialEpisode.title}`,
					episodesStarted
				);
				const episode: Episode = {
					date: partialEpisode.date,
					durationSec: undefined,
					id: partialEpisode.id,
					img: partialEpisode.img,
					mediaId,
					showTitle: partialShow.title,
					sortKey: partialEpisode.sortKey,
					title: partialEpisode.title,
					url: partialEpisode.url
				};
				collectedEpisodes(partialShow.title)[index] = episode;
			});
		}
	}
	const episodesQueue = new PQueue({ concurrency: 25 });
	await episodesQueue.addAll(episodePromises);

	const durationsStarted = Date.now();
	let durationsDone = 0;
	let missingDurations = 0;
	const durationPromises: Array<() => Promise<void>> = [];
	for (const episode of Array.from(showsMap.values()).flat()) {
		const { mediaId } = episode;
		if (mediaId == null) {
			continue;
		}
		durationPromises.push(async () => {
			const name = `${episode.showTitle} – ${episode.title}`;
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
	const durationsQueue = new PQueue({ concurrency: 4 });
	await durationsQueue.addAll(durationPromises);

	const shows: Show[] = [];
	partialShows.forEach((partialShow) => {
		const episodes = collectedEpisodes(partialShow.title);
		if (episodes.length === 0) {
			log(`Left out, no episodes: ${partialShow.title} (${partialShow.url})`);
			return;
		}
		const show: Show = {
			...partialShow,
			episodes
		};
		shows.push(show);
	});

	clearStatus();
	// console.log(JSON.stringify(shows));
	writeFileSync(showsJsonUrl, JSON.stringify(shows, null, '\t'));
	log(
		`Wrote ${shows.length} shows, ${episodesCount} episodes (${missingMediaIds} without mediaId, ${missingDurations} with video but no length) in ${duration((Date.now() - started) / 1000)}`
	);
}

run();
