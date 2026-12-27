import type { Page } from '@playwright/test';

/**
 * Stop JS timers and animation frames until the test advances page.clock.
 * CSS animations and transitions still run in real time.
 */
export async function pauseClock(page: Page) {
	await page.clock.install({ time: new Date(0) });
	await page.clock.pauseAt(new Date(60_000));
}
