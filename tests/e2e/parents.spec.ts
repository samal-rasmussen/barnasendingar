import type { Page } from '@playwright/test';
import {
	test,
	expect,
	episodeHash,
	showHash,
	tileTitles,
	qualityOptions,
	endVideo,
	withoutFullscreen,
	restMs,
	sleepText,
	episodeTitle,
	storedLimit,
	setLimit,
	sleepingTrip
} from './app.ts';

const show = 'Alfa og Beta';
const code = '4071';
const words = ['null', 'eitt', 'tvey', 'trý', 'fýra', 'fimm', 'seks', 'sjey', 'átta', 'níggju'];

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Its name also has "Sæð" once it is watched. */
const partur1 = (page: Page) => page.getByRole('button', { name: 'Partur 1' });
const lit = (page: Page) => page.locator('.limit-select .button-lit');
const question = (page: Page) => page.locator('.parents-question');
const limitQuestion = (page: Page) => page.getByRole('heading', { name: 'Hvussu nógv í senn?' });

async function press(page: Page, digits: string) {
	for (const digit of digits) {
		await button(page, digit).click();
	}
}

/** The digits that the lock spells out. */
async function spelledOut(page: Page) {
	await expect(question(page)).toHaveText(/^Trýst á: (\S+, ){3}\S+$/);
	const text = (await question(page).textContent())!.replace('Trýst á: ', '');
	return text
		.split(', ')
		.map((word) => words.indexOf(word))
		.join('');
}

/** Opens the settings from the front page or the sleep page. */
async function openSettings(page: Page) {
	await button(page, 'Foreldur').click();
	await expect(question(page)).toHaveText('Loynital');
	// Typed, which is quicker than four clicks. The lock's own tests press the pad.
	await page.keyboard.type(code);
	await expect(limitQuestion(page)).toBeVisible();
}

/** Plays the first episode of the show to the end of a one-episode trip. */
async function playPartur1(page: Page) {
	await partur1(page).click();
	await expect(qualityOptions(page)).toHaveCount(3);
	await endVideo(page);
}

test('a code is chosen through the spelled-out lock, and opens it from then on', async ({
	page
}) => {
	await page.goto('/#/foreldur');
	await expect(button(page, '1')).toBeFocused();
	await press(page, await spelledOut(page));

	await expect(question(page)).toHaveText('Vel loynital');
	await press(page, code);
	await expect(question(page)).toHaveText('Skriva tað einaferð afturat');
	await press(page, '1111');
	await expect(page.getByText('Skeivt tal')).toBeVisible();
	await expect(question(page)).toHaveText('Vel loynital');
	// Number keys work as well, in the row and on the number pad.
	await page.keyboard.type(code);
	await expect(question(page)).toHaveText('Skriva tað einaferð afturat');
	for (const digit of code) {
		// With Shift, Playwright sends the codes of a number pad with Num Lock on.
		await page.keyboard.press('Shift+Numpad' + digit);
	}
	await expect(limitQuestion(page)).toBeVisible();
	await expect(button(page, 'Einki mark')).toBeFocused();
	expect((await storedLimit(page)).code).toBe(code);

	// Asked for on every visit.
	await button(page, 'Aftur').click();
	await openSettings(page);

	await button(page, 'Vel loynital').click();
	await page.keyboard.type('22222222');
	await expect(limitQuestion(page)).toBeVisible();
	expect((await storedLimit(page)).code).toBe('2222');
});

test('choosing a code can be skipped', async ({ page }) => {
	await page.goto('/#/foreldur');
	const first = await spelledOut(page);
	await press(page, first);
	await expect(question(page)).toHaveText('Vel loynital');
	await button(page, 'Aftur').click();
	await expect(limitQuestion(page)).toBeVisible();
	await button(page, 'Aftur').click();
	await expect(tileTitles(page)).toHaveCount(3);
	expect((await storedLimit(page)).code).toBeUndefined();
});

test('three wrong codes give a wait, also after leaving the page', async ({ page }) => {
	await page.clock.install();
	await setLimit(page, { code });
	await page.goto('/#/foreldur');
	await press(page, '1234');
	await expect(page.getByText('Skeivt tal')).toBeVisible();
	await expect(page.locator('.parents-dot-filled')).toHaveCount(0);
	await press(page, '407');
	await expect(page.locator('.parents-dot-filled')).toHaveCount(3);
	await press(page, '2');

	// The third, on a new visit.
	await button(page, 'Aftur').click();
	await button(page, 'Foreldur').click();
	await press(page, '5555');
	await expect(page.locator('.parents-wait')).toHaveText(/^0:(30|29)$/);
	await expect(button(page, '1')).toBeFocused();
	await expect(button(page, '1')).toHaveAttribute('aria-disabled', 'true');

	await button(page, 'Aftur').click();
	await button(page, 'Foreldur').click();
	await expect(page.locator('.parents-wait')).toHaveText(/^0:\d\d$/);
	await page.keyboard.type(code);
	await expect(limitQuestion(page)).toHaveCount(0);

	await page.clock.runFor(31_000);
	await expect(page.locator('.parents-wait')).toHaveText('');
	await expect(button(page, '1')).toHaveAttribute('aria-disabled', 'false');
	await press(page, code);
	await expect(limitQuestion(page)).toBeVisible();
});

test('two episodes set on the parents page make a trip of two', async ({ page }) => {
	await withoutFullscreen(page);
	await setLimit(page, { code });
	await page.goto('/');
	await openSettings(page);
	for (const name of ['Byrja av nýggjum', 'Ein partur afturat', 'Lat sova nú']) {
		await expect(button(page, name)).toBeHidden();
	}
	await button(page, '2').click();
	await expect(lit(page)).toHaveText(['2']);
	expect(await storedLimit(page)).toMatchObject({ unit: 'episodes', amount: 2 });

	await button(page, 'Aftur').click();
	await button(page, show).click();
	await playPartur1(page);
	await expect(episodeTitle(page)).toHaveText('Partur 2');
	await endVideo(page);
	await expect(sleepText(page)).toBeVisible();
	await expect(button(page, 'Foreldur')).toBeFocused();
});

test('"Ein partur afturat" plays exactly one more', async ({ page, playlistRequests }) => {
	await withoutFullscreen(page);
	await setLimit(page, { ...sleepingTrip(), code });
	await page.goto('/' + episodeHash('alfa', 'episode-alfa-2'));
	await openSettings(page);
	await button(page, 'Ein partur afturat').click();
	await expect(button(page, 'Ein partur afturat')).toBeHidden();
	await expect(button(page, '1')).toBeFocused();

	// The show, not the episode, which would play by itself.
	await button(page, 'Aftur').click();
	await expect(tileTitles(page)).toHaveText(['Partur 1', 'Partur 2', 'Partur 3']);
	expect(playlistRequests).toHaveLength(0);
	await playPartur1(page);
	await expect(sleepText(page)).toBeVisible();
	expect(playlistRequests).toHaveLength(1);
});

test('"Byrja av nýggjum" wakes the app, and gives the full limit again', async ({
	page,
	playlistRequests
}) => {
	await withoutFullscreen(page);
	await setLimit(page, { ...sleepingTrip(), code });
	await page.goto('/' + episodeHash('alfa', 'episode-alfa-2'));
	await openSettings(page);
	await button(page, 'Byrja av nýggjum').click();
	await expect(button(page, 'Byrja av nýggjum')).toBeHidden();
	await button(page, '2').click();

	// Also with the remote's own back key, no episode starts by itself.
	await page.goBack();
	await expect(tileTitles(page)).toHaveText(['Partur 1', 'Partur 2', 'Partur 3']);
	expect(playlistRequests).toHaveLength(0);
	await playPartur1(page);
	await expect(episodeTitle(page)).toHaveText('Partur 2');

	// One of two has played. Starting over during the trip gives two more.
	await page.goto('/#/');
	await openSettings(page);
	await button(page, 'Byrja av nýggjum').click();
	await button(page, 'Aftur').click();
	await button(page, show).click();
	await playPartur1(page);
	await expect(episodeTitle(page)).toHaveText('Partur 2');
	await endVideo(page);
	await expect(sleepText(page)).toBeVisible();
});

test('"Lat sova nú" ends a running trip, where there is a limit', async ({ page }) => {
	await setLimit(page, {
		unit: 'episodes',
		amount: 5,
		askAtStart: true,
		code,
		trip: { scene: 'puffin', episodes: 1, lastPlayedAt: Date.now() }
	});
	await page.goto('/');
	await openSettings(page);
	await button(page, 'Einki mark').click();
	await expect(button(page, 'Lat sova nú')).toBeHidden();
	await expect(button(page, 'Byrja av nýggjum')).toBeVisible();
	await button(page, '5').click();
	await button(page, 'Lat sova nú').click();
	await expect(button(page, 'Ein partur afturat')).toBeVisible();
	await button(page, 'Aftur').click();
	await expect(sleepText(page)).toBeVisible();
});

test('the start screen asks once per trip and remembers the answer', async ({ page }) => {
	await page.clock.install();
	await setLimit(page, { unit: 'episodes', amount: 2, code });
	await page.goto('/');
	await openSettings(page);
	const ask = button(page, 'Spyr hvørja ferð');
	await ask.click();
	await expect(ask).toHaveAttribute('aria-pressed', 'true');
	await button(page, 'Aftur').click();
	await button(page, show).click();

	// Back starts nothing.
	await partur1(page).click();
	await expect(limitQuestion(page)).toBeVisible();
	await button(page, 'Aftur').click();
	await expect(partur1(page)).toBeFocused();
	expect((await storedLimit(page)).trip).toBeUndefined();

	// OK on the lit option plays with the usual limit, in fullscreen.
	await page.keyboard.press('Enter');
	await expect(button(page, '2')).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(episodeTitle(page)).toHaveText('Partur 1');
	await expect
		.poll(() => page.evaluate(() => document.fullscreenElement?.className))
		.toBe('player');
	await expect(qualityOptions(page)).toHaveCount(3);
	await endVideo(page);
	await expect(episodeTitle(page)).toHaveText('Partur 2');
	await endVideo(page);
	await expect(sleepText(page)).toBeVisible();

	// Asks again after the rest. Another answer becomes the usual one.
	await page.clock.fastForward(restMs + 60_000);
	await partur1(page).click();
	await expect(button(page, '2')).toBeFocused();
	await button(page, '1').click();
	await expect(episodeTitle(page)).toHaveText('Partur 1');
	await expect(qualityOptions(page)).toHaveCount(3);
	await endVideo(page);
	// Another trip, so another scene.
	await expect(sleepText(page, 'fish').or(sleepText(page, 'lamb'))).toBeVisible();

	await page.clock.fastForward(restMs + 60_000);
	await partur1(page).click();
	await expect(lit(page)).toHaveText(['1']);
	await expect(button(page, '1')).toBeFocused();
	expect(await storedLimit(page)).toMatchObject({ unit: 'episodes', amount: 1, askAtStart: true });
});

test('the start screen does not ask again when the answer cannot be saved', async ({ page }) => {
	await withoutFullscreen(page);
	await setLimit(page, { unit: 'episodes', amount: 1, askAtStart: true }, { failWrites: true });
	await page.goto('/' + showHash('alfa'));
	await partur1(page).click();
	await button(page, '2').click();
	await expect(episodeTitle(page)).toHaveText('Partur 1');
	// The promised animal was the first write to fail.
	expect(await page.evaluate(() => window.testFailedLimits.at(-1))).toMatchObject({
		unit: 'episodes',
		amount: 2
	});
	expect(await storedLimit(page)).toMatchObject({ unit: 'episodes', amount: 1 });
});

test('the start screen does not ask before an episode without video', async ({ page }) => {
	await setLimit(page, { unit: 'episodes', amount: 1, askAtStart: true });
	await page.goto('/' + episodeHash('einki', 'einki-1'));
	await expect(page.getByText('Hesin parturin hevur einki video.')).toBeVisible();
});

test('a failed save keeps the original code and selection and reports the failure', async ({
	page
}) => {
	await setLimit(
		page,
		{ code, unit: 'episodes', amount: 2, askAtStart: true },
		{ failWrites: true }
	);
	await page.goto('/#/foreldur');
	await expect(question(page)).toHaveText('Loynital');
	await page.keyboard.type(code);
	await button(page, '3').click();
	await expect(lit(page)).toHaveText(['2']);
	await expect(page.getByRole('alert')).toHaveText('Tað bar ikki til at goyma.');
	await button(page, 'Vel loynital').click();
	await page.keyboard.type('11111111');
	await expect(question(page)).toHaveText('Vel loynital');
	await expect(page.getByRole('alert')).toHaveText('Tað bar ikki til at goyma.');
	expect((await storedLimit(page)).code).toBe(code);
	await page.goto('/' + episodeHash('alfa', 'episode-alfa-1'));
	await expect(button(page, '2')).toBeFocused();
});

test('a rest ends while settings are open and moves focus off the expired action', async ({
	page
}) => {
	await page.clock.install();
	await setLimit(page, { ...sleepingTrip(), code });
	await page.goto('/#/foreldur');
	await expect(question(page)).toHaveText('Loynital');
	await page.keyboard.type(code);
	await button(page, 'Ein partur afturat').focus();
	await page.clock.fastForward(restMs + 1000);
	await expect(button(page, 'Ein partur afturat')).toBeHidden();
	await expect(button(page, '1')).toBeFocused();
});
