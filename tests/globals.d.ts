// The app's global namespace and test hooks, as seen from page.evaluate().
declare global {
	interface Window {
		// Runtime scripts build the namespace incrementally without a shared type.
		BS: any;
		// The vendored hls.js script has no declarations.
		Hls: any;
		// Each test installs its own hooks and values inside the browser.
		[testHook: `test${string}`]: any;
	}
}

export {};
