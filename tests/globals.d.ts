// Test hooks, as seen from page.evaluate().
declare global {
	interface Window {
		// The vendored hls.js script has no declarations.
		Hls: any;
		// Each test installs its own hooks and values inside the browser.
		[testHook: `test${string}`]: any;
	}
}

export {};
