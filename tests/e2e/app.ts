import { test as base, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { fulfillMasterPlaylist } from '../fixtures/hls.ts';

const fixtureShows = fileURLToPath(new URL('../fixtures/shows.json', import.meta.url));

/**
 * The app running against tests/fixtures/shows.json, with every request
 * outside the local server blocked except fake HLS master playlists, and
 * with the scenes of the time limit speeded up and the puffin's flight picked
 * for every trip that can have it.
 * `playlistRequests` collects the playlist URLs the player asked for.
 */
export const test = base.extend<{ playlistRequests: string[] }>({
	playlistRequests: async ({}, use) => {
		await use([]);
	},
	page: async ({ page, playlistRequests }, use) => {
		await page.route(/^https?:\/\/(?!localhost[:/])/, (route) => {
			const url = route.request().url();
			if (url.startsWith('https://vod.kringvarp.fo/') && url.includes('.smil?type=m3u8')) {
				playlistRequests.push(url);
				return fulfillMasterPlaylist(route);
			}
			return route.abort();
		});
		await page.route('**/assets/shows.json', (route) => route.fulfill({ path: fixtureShows }));
		await setSceneSpeed(page, 100);
		await setScene(page, 'puffin');
		await use(page);
	}
});

export { expect };

export const showHash = (show: string) => `#/sending/${encodeURIComponent(show)}`;
export const episodeHash = (show: string, id: string) =>
	`${showHash(show)}/partur/${encodeURIComponent(id)}`;

export const tileTitles = (page: Page) => page.locator('.tile-title');
export const qualityOptions = (page: Page) => page.locator('#quality-selector option');

/** The watch history as the app stored it in localStorage. */
export const storedWatched = (page: Page) =>
	page.evaluate(() => JSON.parse(localStorage.getItem('bs:viewing:watched') || '{}'));

/** Makes the scenes this many times faster. Call before page.goto(). */
export const setSceneSpeed = (page: Page, speed: number) =>
	page.addInitScript((speed) => {
		document.addEventListener('DOMContentLoaded', () => {
			window.BS.components.scene.speed = speed;
		});
	}, speed);

/**
 * Makes new trips get this scene, unless the last trip had it. Call before
 * page.goto().
 */
export const setScene = (page: Page, scene: keyof typeof sleepTexts) =>
	page.addInitScript((scene) => {
		document.addEventListener('DOMContentLoaded', () => {
			const stories = window.BS.stories();
			const index = stories.findIndex((story) => story.id === scene);
			if (index < 0) throw new Error('Unknown story ' + scene);
			window.BS.limit.random = () => index / stories.length;
		});
	}, scene);

/** The scene of a trip, over the video or on the sleep page. */
export const scene = (page: Page) => page.locator('.scene');

/**
 * Fires the video's `ended` event, as if the episode played to the end. Waits
 * for a scene before the episode to be over, since nothing plays behind it.
 */
export const endVideo = async (page: Page) => {
	// The episode page first, or there would be no scene yet to wait for.
	await expect(page.locator('video')).toHaveCount(1);
	await expect(scene(page)).toHaveCount(0);
	await page.locator('video').evaluate((video) => video.dispatchEvent(new Event('ended')));
};

/**
 * Makes the player's fullscreen requests do nothing, for tests that use the
 * page around the player. Call before page.goto().
 */
export const withoutFullscreen = (page: Page) =>
	page.addInitScript(() => {
		Element.prototype.requestFullscreen = () => Promise.resolve();
	});

/** The title of the episode that the episode page shows. */
export const episodeTitle = (page: Page) => page.locator('.episode-heading p');

/** How long the app sleeps after a trip: BS.limit.restMs. */
export const restMs = 2 * 60 * 60 * 1000;

export const sleepTexts = {
	puffin: 'Lundin svevur. Sov væl!',
	fish: 'Lundin er mettur og svevur.',
	lamb: 'Lambið er komið heim og svevur.',
	seal: 'Kópurin svevur. Sov væl!',
	fulmar: 'Havhesturin svevur. Sov væl!',
	hare: 'Haran svevur. Sov væl!',
	collie: 'Seyðahundurin svevur. Sov væl!'
};

/** The caption of a sleeping scene, over the video or on the sleep page. */
export const sleepText = (page: Page, scene: keyof typeof sleepTexts = 'puffin') =>
	page.locator('.scene').getByRole('img', { name: sleepTexts[scene] });

/** The time limit's settings, code and trip as the app stored them. */
export const storedLimit = (page: Page) =>
	page.evaluate(() => JSON.parse(localStorage.getItem('bs:viewing:limit') || '{}'));

/** Seed the limit once, before simulating full storage if requested. */
export const setLimit = (page: Page, limit: object, { failWrites = false } = {}) =>
	page.addInitScript(
		({ limit, failWrites }) => {
			if (!sessionStorage.getItem('seeded')) {
				sessionStorage.setItem('seeded', '1');
				localStorage.setItem('bs:viewing:limit', JSON.stringify(limit));
			}
			if (failWrites) {
				window.testFailedLimits = [];
				Storage.prototype.setItem = (key, value) => {
					if (key === 'bs:viewing:limit') window.testFailedLimits.push(JSON.parse(value));
					throw new Error('full');
				};
			}
		},
		{ limit, failWrites }
	);

/** A limit of one episode, with the trip over and the app asleep. */
export const sleepingTrip = () => ({
	unit: 'episodes',
	amount: 1,
	lastScene: 'puffin',
	trip: { scene: 'puffin', episodes: 1, lastPlayedAt: Date.now(), asleep: true }
});
