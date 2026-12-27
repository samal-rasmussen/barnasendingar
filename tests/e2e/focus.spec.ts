import type { Page } from '@playwright/test';
import { test, expect, showHash, episodeHash, endVideo, withoutFullscreen } from './app.ts';

const show = 'Alfa og Beta';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
// An episode's tile is named by its title and its length.
const episode = (page: Page, title: string) => page.getByRole('button', { name: title });

test('the front page focuses the first show, or the show you came back from', async ({ page }) => {
	await page.goto('/');
	await expect(button(page, show)).toBeFocused();

	await button(page, 'Søgur / Ævintýr á Øy').click();
	await button(page, 'Aftur').click();
	await expect(button(page, 'Søgur / Ævintýr á Øy')).toBeFocused();
});

test('the show page focuses the first unwatched episode, or the one you came back from', async ({
	page
}) => {
	await withoutFullscreen(page);
	await page.addInitScript(() => {
		localStorage.setItem('watched', JSON.stringify({ 'Alfa og Beta': { '1': true } }));
	});
	await page.goto('/' + showHash(show));
	await expect(episode(page, 'Partur 2')).toBeFocused();

	await episode(page, 'Partur 3').click();
	await button(page, 'Aftur').click();
	await expect(episode(page, 'Partur 3')).toBeFocused();
});

test('after moving on to the next episode, the show page focuses it', async ({ page }) => {
	await withoutFullscreen(page);
	await page.goto('/' + showHash(show));
	await episode(page, 'Partur 1').click();
	await expect(page.locator('video')).toBeFocused();

	await endVideo(page);
	await expect(page).toHaveTitle(`Partur 2 - ${show} - Barnasendingar`);
	await button(page, 'Aftur').click();
	await expect(episode(page, 'Partur 2')).toBeFocused();
});

test('the lock button on the front page leads to the parents page and back', async ({ page }) => {
	await page.goto('/');
	await button(page, 'Foreldur').click();
	await expect(button(page, '1')).toBeFocused();
	await button(page, 'Aftur').click();
	await expect(button(page, show)).toBeFocused();
});

test('an episode without video focuses the back button', async ({ page }) => {
	await page.goto('/' + episodeHash('Einki video', 'Tómur partur'));
	await expect(button(page, 'Aftur')).toBeFocused();
});

test('the not-found page focuses the way back home', async ({ page }) => {
	await page.goto('/#/onki-her');
	await expect(button(page, 'Aftur til forsíðuna')).toBeFocused();
});
