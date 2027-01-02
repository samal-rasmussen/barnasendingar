import { defineConfig, devices } from '@playwright/test';

// PLAYWRIGHT_PORT lets a second run go on beside this one, each with its
// own server.
const port = Number(process.env.PLAYWRIGHT_PORT || 4388);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
	throw new Error(`PLAYWRIGHT_PORT is not a port: ${process.env.PLAYWRIGHT_PORT}`);
}

export default defineConfig({
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	reporter: 'list',
	// The only snapshots are the pictures the start screen serves.
	snapshotPathTemplate: 'public/assets/sleepers/{arg}{ext}',
	use: {
		baseURL: `http://localhost:${port}`,
		trace: process.env.CI ? 'retain-on-failure' : 'off'
	},
	projects: [
		{
			name: 'component',
			testDir: './tests/component',
			use: { ...devices['Desktop Chrome'] }
		},
		{
			name: 'e2e',
			testDir: './tests/e2e',
			use: { ...devices['Desktop Chrome'] }
		}
	],
	webServer: {
		// Without npx, which takes a quarter of a second to find the same script.
		command: `node_modules/.bin/sirv public --dev --single --port ${port}`,
		url: `http://localhost:${port}`,
		reuseExistingServer: false
	}
});
