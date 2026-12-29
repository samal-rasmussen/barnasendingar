# Component Model

How UI is split into components and pages in this project, how their files are loaded, and how they fit together. Read this before adding or changing a component or page.

## Principles

- **Plain HTML, CSS and JavaScript.** No framework, no build step, no component registry, no dependency lists. The constraints in `AGENTS.md` and the feature list in [`chrome38-features.md`](chrome38-features.md) apply to everything here.
- **One folder per component or page.** It owns its markup, styles and behaviour, and nothing outside it reaches into its code. Other folders may only style it from inside their own elements (see [Styles](#styles)).
- **Structure lives in HTML.** Templates hold the markup and static text. JS fills in data, wires up handlers and shows or hides parts.
- **Native elements first.** Buttons are `<button>`, selects are `<select>`. That keeps the TV remote, focus and Enter/OK working without extra code, and the native API (`onclick`, `disabled`, `focus()`, `value`) is the component's API.
- **Adding or removing a folder is one line in `index.html`.**
- **Mistakes fail loudly.** A forgotten `<script>` throws when the code is used, and a missing `.html` file shows the load-error screen at startup.

## Files

```
public/
  index.html                 the boot screens and their <style>, and one <script> per folder,
                             in order: errors, boot, vendor, core, components, pages
  errors/errors.js           BS.errors: reports errors to PostHog, and the ?debug overlay
  boot/boot.js               BS.boot: shows and hides the boot screens, using only the DOM
  core/base.css              global styles only (the one stylesheet file)
  core/*.js                  shared runtime, one namespace per file: app (BS.start,
                             BS.logError), http, dom, input, data, storage, watched, limit, when-awake,
                             scene-quality, audio, sleep-sound, templates (BS.load), router and routes
  components/<name>/
    <name>.js                BS.load('<name>.html'), plus the factory if it has behaviour
    <name>.html              <style>, and <template>s or an icon sprite
  pages/<name>/
    <name>.js                BS.load('<name>.html') and BS.pages.<name>
    <name>.html              <style> if needed, and the page's <template>s
```

The [scene component](scene-animation.md#change-the-right-layer) is the one exception to the file pair. Its scripts share `BS.scene` inside the folder. Pages call only `BS.components.scene`. Keep the scripts together in `index.html`. Load `motion.js` first to initialise the namespace. The last script, `scene.js`, registers the only template, `scene.html`. PixiJS draws the entire scene on its canvas. The episode, sleep and demo pages pass the device’s `BS.sceneQuality` controller to the component.

A component or page `.html` file looks like this:

```html
<style>
	.tile {
		/* ... */
	}
	.tile-title {
		/* ... */
	}
</style>

<template id="tile">
	<button type="button" class="tile">
		<span class="tile-body">
			<span class="tile-title" data-ref="title"></span>
			<img class="tile-image" alt="" data-ref="image" />
		</span>
		<span class="tile-length" data-ref="length" role="img"></span>
		<span class="tile-watched" data-ref="watched">Sæð</span>
	</button>
</template>
```

There are no `.css` files for components or pages. Styles go in a `<style>` at the top of the folder's `.html`.

## Loading

`index.html` loads `errors/errors.js`, `boot/boot.js`, hls.js, PixiJS, the core scripts and then the component and page scripts. Each script that owns markup registers it at the top level.

```js
BS.load('tile.html');
```

`BS.load` resolves the file name relative to the script that calls it, through `document.currentScript`. It therefore only works while the script first runs, at the top of the file, and throws if called later. Moving or renaming a folder doesn't break paths inside it.

At startup, every registered file is fetched with XHR, in parallel with `shows.json`. Each file's top-level content is used like this:

| Top-level element | What happens                                                  |
| ----------------- | ------------------------------------------------------------- |
| `<template id>`   | Stored by id, for `BS.templates.clone(id)`.                   |
| `<style>`         | Added to `<head>`.                                            |
| anything else     | Added to the end of `<body>`. Only the icon sprite uses this. |

Styles and other content are added in the order the files were registered, which is the `<script>` order in `index.html`. The cascade is therefore always `base.css`, then components, then pages, whatever order the requests finish in. If any file fails to load or times out, the load-error screen with "Royn aftur" appears. That screen and the loading screen are static markup in `index.html`, styled by a `<style>` there and driven by `boot/boot.js`, so they work when nothing else has loaded.

## Typing the namespace

[The shared declaration](../scripts/types/bs.ts) describes `window.BS` after the scripts have registered their parts. It is checked with both the runtime and the Playwright tests. Nothing imports it in the browser. The tests use TypeScript's `legacy` module detection so the plain scripts share their top-level JSDoc types even under Node's module rules.

- **Core and pages** use `var BS = window.BS;`. For an API with several methods, build a local object and assign it to its slot. TypeScript checks that the object supplies the declared methods. Only expose methods that other files need.
- **Components** annotate that variable with `ComponentBS`. Scripts inside the scene folder use `SceneBS` for access to the shared drawings and sound. Neither view includes page state or the router.
- **Public types** go above the enclosing function. A factory's `@callback` gives TypeScript the types of its arguments and return value at the definition and at every call. Keep private types inside the function. `Show` and `Episode` already refer to the scraper's shared types.
- **Registration** still depends on script order. The only objects asserted before all their members exist are the component and page tables in `app.js` and the scene helpers in `motion.js`. The script list and registration tests cover loading. TypeScript cannot prove a script actually ran.

## Shared behaviour and input

Put browser detection and behaviour used across screens in `public/core/`. Pages decide how to react. For example, [BS.whenAwake](../public/core/when-awake.js) checks the limit on a timer and when the tab becomes visible. The sleep page and the fullscreen episode page each decide where to go on waking and stop the check during cleanup.

[BS.input](../public/core/input.js) is available to pages and components. It starts once when the script loads and lasts until the tab reloads. There is no stored device type.

- `BS.input.hasTouch()` reports whether the device advertises touch points or has sent a touch event. A hybrid laptop can have touch while someone is using a mouse.
- `BS.input.current()` returns `touch`, `mouse` or `keyboard`. A remote can send keys or act as a mouse. Initially a coarse pointer with touch points selects touch. Other devices default to mouse. Capture listeners update the method before controls handle a gesture, including one that changes the page. They ignore mouse events generated by taps.
- Use `BS.input.onChange(callback)` for changes while a view is open. Call the returned function during cleanup. To respond to an individual action, read `current()` when handling it. For example, the start page waits until a tap lands before moving controls.
- A group of native buttons can opt into spatial arrow navigation with `element.onkeydown = BS.input.navigateButtons`. Keep action-specific handlers local. The demo needs actual drag coordinates, the player needs every key press to renew its idle timer, and the parent lock needs the digits.

## Two Kinds Of Components

Ask one question: does it have behaviour or data of its own?

| Kind         | When                                                                          | Examples                                         | What its folder holds                                 |
| ------------ | ----------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------- |
| **CSS only** | It only looks a certain way. A native element plus classes is enough.         | `button`, `icon`, `select`                       | `<style>` (and the sprite, for icons), one-line `.js` |
| **Factory**  | It builds DOM from data, keeps state that changes, or owns outside resources. | `tile`, `grid`, `limitSelect`, `scene`, `player` | `<style>`, `<template>`s and a factory function       |

Only make a component for UI that is actually reused, or that is complex enough to need its own folder (like the player).

### CSS-only components

The page writes the markup straight into its own template and uses the component's classes. Nothing is created in JS.

```html
<button type="button" class="button" data-ref="clear">Nulstilla "Sæð"</button>

<button type="button" class="button button-icon" aria-label="Aftur" title="Aftur" data-ref="back">
	<svg class="icon" aria-hidden="true" focusable="false"><use xlink:href="#icon-back"></use></svg>
</button>

<label class="select-label" for="quality-selector">Góðska</label
><select class="select" id="quality-selector"></select>
```

```js
view.refs.back.onclick = function () {
	BS.router.back('home');
};
```

Rules:

- Icon-only buttons always have both `aria-label` and `title`.
- Icons come only from the `icon` component's sprite, as `<symbol id="icon-<name>">`. Use them with `xlink:href`, not `href`, because plain `href` on `<use>` is newer than Chrome 38. No other SVG or icon-like text characters (such as `⇦`) in pages or components.

### Factory components

A factory is a function on `BS.components` that takes an options object and returns an object with its root `element` and methods for anything that changes.

```js
// @ts-check
/**
 * @callback TileFactory
 * @param {{ title: string, image: string, watched?: boolean, onActivate: () => void }} options
 * @returns {{ element: HTMLButtonElement, setWatched: (watched: boolean) => void, focus: () => void }}
 */
(function (window) {
	'use strict';

	/** @type {ComponentBS} */
	var BS = window.BS;

	BS.load('tile.html');

	BS.components.tile = function (options) {
		var view = BS.templates.clone('tile');

		view.refs.title.textContent = options.title;
		view.refs.image.src = options.image;
		view.element.onclick = function () {
			options.onActivate();
		};

		function setWatched(watched) {
			view.refs.watched.hidden = !watched;
		}
		setWatched(!!options.watched);

		return {
			element: view.element,
			setWatched: setWatched,
			focus: function () {
				view.element.focus();
			}
		};
	};
})(window);
```

Rules:

- **Data in, callbacks out.** Options carry data and callbacks such as `onActivate` or `onChange`. A component never reads `BS.data`, calls the router or knows which page it is on. The page decides what happens.
- **Methods for change, not re-creation.** If something changes after creation (watched state, quality levels, a message), add a method like `setWatched` instead of rebuilding the component.
- **`destroy()` only when needed.** Listeners on the component's own elements go away with the elements. Add `destroy()` only when the component holds something outside itself: an hls.js instance, a timer, a listener on `document` or `window`.
- **Over the video:** `player.showOverlay(element)` shows an element over the video, also in fullscreen. The page puts a component there, such as `scene`, and destroys it when it calls `hideOverlay()`.
- **Build on native elements**, so focus and Enter/OK work without key handling.

## Templates

- `BS.templates.clone(id)` returns `{ fragment, element, refs }`. `element` is the first element. Append `fragment` to include all roots. `refs` maps each `data-ref` value to its element across the whole fragment.
- Template ids are global, so prefix them with the component or page name (`tile`, `show-page`, `player`).
- Keep structure and static text in the template. Show and hide parts with `hidden` or by removing them, not by building markup in JS.

The [template catalogue](../scripts/types/templates.ts) gives each ID, root and ref its DOM type in runtime JS and Playwright. For example, cloning `tile` gives you a button with `refs.image` typed as `HTMLImageElement`. A template with no refs has `refs: {}`. SVG tags use the `svg:` prefix to distinguish them from HTML tags with the same name.

After adding, renaming or removing a template, changing its first tag or editing a ref, run `node --run check:templates`. Paste the suggested entries into the catalogue and remove any entries it flags as obsolete. Then run `node --run check` to catch callers that need updating. Both commands leave the source files untouched.

## Pages

A page is not a component. It registers itself as `BS.pages.<name>` with a `render` function, and the route table in `core/routes.js` calls it.

```js
BS.load('show.html');

BS.pages.show = {
	render: function (root, show) {
		var view = BS.templates.clone('show-page');
		var tiles = show.episodes.map(function (episode) {
			return BS.components.tile({/* ... */});
		});

		BS.dom.setTitle(show.title);
		view.refs.back.onclick = function () {
			BS.router.back('home');
		};
		BS.dom.replace(view.refs.grid, BS.components.grid({ items: tiles }).element);

		root.appendChild(view.fragment);
		tiles[0].focus();
	}
};
```

- **Empty root and title:** the router empties `root` before it calls `render`, so pages don't clear it themselves. Pages set the title with `BS.dom.setTitle(...parts)`, most specific part first; it adds `- Barnasendingar` at the end.
- **Placing a factory component:** put a placeholder element with a `data-ref` in the page's template where it goes, and swap it with `BS.dom.replace(placeholder, component.element)`. The page's layout stays readable in its HTML, without wrapper elements.
- **Lists** of components (tiles) are created in JS from the data and handed to the component that lays them out (`grid`).
- **Cleanup:** `render` may return a function, which the router calls when leaving the page. Use it to call `destroy()` on components that have one and to remove listeners on `document` or `window`.
- **Focus:** end `render` by focusing the page's main element, so the remote always has a starting point. Coming back to a page focuses the tile you came from. The page module remembers that item, not the router, which stays generic: the page one level down tells it what is open (`BS.pages.home.rememberShow(show)`, `BS.pages.show.rememberEpisode(show, episode)`), so it is also right after autoplay moves on and after opening a page by its address.
- **Pages without an address:** the start screen and the sleep page have no route of their own. The route table shows them in place of the page the address is for, and `BS.router.refresh()` brings that page back once they are done.
- **Data:** pages get their data from the route (`render(root, show, episode)`) and from `BS.data`, `BS.watched` and `BS.limit`. Components get it from the page.

### Where a page keeps things

There are three places, each with one shared way in. Pick by what the thing is. Don't invent an address format, and don't reach for `localStorage`.

| What it is                                                              | Where it goes | Example                                   |
| ----------------------------------------------------------------------- | ------------- | ----------------------------------------- |
| Which page this is                                                      | Path params   | The show and episode of an episode page   |
| What the page shows of itself, that a reload or a link should return to | Query params  | The demo's scene, count and time          |
| What this device should remember, whichever page or address opens next  | `BS.storage`  | Watch history, the limit, the demo's dock |

- **Path and query params** are both declared on the route in `core/routes.js`: `path: '/items/:id'` and `query: ['sort', 'page']` give `#/items/42?sort=name&page=2`. The router encodes and decodes them, and hands the page one `params` object of strings. Path params are always there. Query params can be missing or hold anything, so check them before use. `BS.router.go` and `href` take the same object, and leave out what the route doesn't list.
- **A page that changes what it shows** keeps its address in step with `BS.router.go(name, params, { replace: true, render: false })`, which neither renders nor adds a history entry. Browsers refuse many address changes a second, so don't do it on every frame or mouse move.
- **`BS.storage.read(key)`** returns the JSON object stored under the key, unvalidated, or an empty object when there is none or it can't be read. **`BS.storage.write(key, object)`** returns whether it was saved. Neither throws, and failures are reported once per key.
- **Each key has one owner.** State with rules of its own gets a core module that owns the key, as `BS.watched` and `BS.limit` do, and pages ask that module. A page's own settings are a key of that page, as `demo` is. `AGENTS.md` lists the keys.
- **Components use none of this.** They get data and callbacks from the page.

## Styles

- Every class is prefixed with its component's name: `.tile`, `.tile-title`, `.button`, `.button-icon`. Page classes are prefixed with the page name.
- Every selector in a folder's `<style>` starts from one of its own classes, so its styles stay inside its own elements. After that, it may name another component's classes to style that component in that place: `.show-toolbar .tile-title` changes only the tiles in the show page's toolbar. A bare `.tile-title` in `show.html` is not allowed. `tests/unit/css-prefix.test.ts` enforces this.
- Reaching into a component this way ties the page to the component's class names. When the look is something the component should offer anyway, give it a modifier class (`.button-icon`) or an option instead.
- `core/base.css` holds only global styles: the page, typography, `main` and `h1`.
- No CSS custom properties (the TV lacks them). Repeated values, like colours and breakpoints, are listed in a comment at the top of `base.css`.
- `tests/unit/chrome38.test.ts` scans `<style>` elements as well as `.css` files for unsupported CSS.

## Adding And Removing

- **Add a component:** create `public/components/<name>/` with `<name>.html` and `<name>.js` (starting with `BS.load('<name>.html')`), and add its `<script>` to `index.html` after core and before the pages. For a factory, add its type under `components` in the shared declaration and write a component test.
- **Add a page:** create `public/pages/<name>/` the same way, with `BS.pages.<name>` in the `.js` and its public methods under `pages` in the shared declaration. Add its `<script>` after the components, and a route in `core/routes.js`, wrapped in `unlessAsleep` so that the sleep page can take its place.
- **Remove either:** delete the folder, its `<script>` line, its entry in the shared declaration and any route.

## Automatic checks

- [ESLint](../eslint.config.js) checks direct references to `BS.data`, `BS.watched`, `BS.limit`, `BS.storage`, `BS.router` and `BS.pages` in components. Only `core/storage.js` and the error reporter may use `localStorage`. In components and pages it also flags writes to `document.title`, `innerHTML` and `outerHTML`, and use of `insertAdjacentHTML`. It does not follow aliases or dynamic property names.
- In templates, ESLint checks the folder prefix on IDs, nonempty and unique `data-ref` names **within each template**, icon labels and sprite markup. It rejects scripts, inline handlers and simulated buttons or selects identified by ARIA role. Check focus and actual keyboard behaviour in the browser.
- [Component model tests](../tests/unit/component-model.test.ts) check the script list and layer order, run each component and page script to check its `BS.load` call, and check global template IDs and icon references. [CSS tests](../tests/unit/css-prefix.test.ts) check selector ownership.

## Testing

- **Factory components** get component tests (`tests/component/`): what they render for given options, keyboard and click handling, callbacks and methods.
- **CSS-only components** have nothing to test on their own. The pages that use them are covered by e2e tests, which find elements by role and accessible name (`getByRole('button', { name: 'Aftur' })`).
- **Pages** are tested end to end (`tests/e2e/`), not as components.

## Why This Design

These alternatives from other micro-frameworks were considered and rejected:

- **Dependency lists** (`uses: [...]` per component, as in AMD or Angular modules): too verbose for what they buy.
- **Building markup in JS** (RE:DOM, Mithril and VanJS style): moves structure out of the HTML and means rewriting every template.
- **Mounting components from HTML attributes** (Stimulus, Knockout and Riot style): our HTML is built from JSON, so lists are created in JS anyway, and wiring callbacks by string names is more magic than it saves.
- **Reactive state** (ArrowJS, Alpine, petite-vue, Knockout, Vue): the modern ones need `Proxy` or template literals, which the TV lacks, and the app has too little changing state to need it.
- **Tagged-template HTML** (ArrowJS, lit-html, uhtml): needs template literals.
- **A separate `.css` per component, loaded by its script:** works, but a `<style>` in the `.html` is leaner.
- **The script inside the `.html` as well** (single-file components, with the loader running each `<script>`): one file per component, but `tsc` can't type-check JavaScript inside HTML, the linter's ES5 check needs extra setup to reach it, the unit tests and the Chrome 38 scan would have to extract it, and error line numbers and syntax errors become harder to trace. The loader would also be running code itself, which is framework machinery. So the `.js` stays a separate file, loaded by a plain `<script>` tag, even when it is only `BS.load('<name>.html')`.
- **No `.js` for CSS-only components** (`index.html` calling `BS.load` for them directly): saves the one-line files, but gives `index.html` two kinds of entries. One `<script>` per folder is the simpler rule.
