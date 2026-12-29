# Components and pages

The site runs directly from `public/`. A component is an ordinary ES5 function that builds native elements. A page puts components together, makes application decisions and gives the remote somewhere to start. Read [the TV constraints](chrome38-features.md) before changing runtime code.

## What loads

[The entry point](../public/index.html) links the stylesheets and contains the boot screens, error overlay, icon sprite and empty `<main>`. Classic scripts run in order. Errors and boot work with just the DOM. The vendor libraries come next, then core, components and pages. Each script adds its API to `window.BS`.

[Startup](../public/core/app.js) requests the catalogue. [The loader](../public/core/data.js) checks every show and episode, including ID uniqueness, before publishing the catalogue. Invalid data and network failures both lead to the boot screen with the retry button focused. The scraper checks source URLs before writing the public catalogue and keeps broadcast dates in [the downloader’s date index](../scripts/episode-dates.json). Both files are committed together. On success the router renders the current address. All UI code is already present when the catalogue arrives.

## Building DOM

[BS.html](../public/core/html.js) returns live DOM nodes. A function named for a tag takes optional properties followed by children. This abbreviated tile receives a read-only watched flag.

```js
var h = BS.html;
var marker = h.span(
	{
		className: 'tile-watched',
		hidden: function () {
			return !options.watched || !options.watched.val;
		}
	},
	'Sæð'
);
var element = h.button(
	{ className: 'tile', onclick: options.onActivate },
	h.span(
		{ className: 'tile-body' },
		h.span({ className: 'tile-title' }, options.title),
		h.img({ className: 'tile-image', alt: '', src: options.image })
	),
	marker
);
```

- Strings and numbers become text nodes. A title containing markup is displayed literally. Arrays append their children in order. Use `null` to omit a child.
- Use DOM property names such as `className`, `htmlFor` and `tabIndex`. The helper writes `role` and `aria-*` as attributes, including `"false"`. Buttons default to `type="button"`. Give handlers functions.
- Bind changing properties directly. Keep references to nodes that need focus or other imperative operations. In a large view, group the controls in a local object as the [demo dock](../public/pages/demo/demo.js) does.
- A parent receives its children directly. Use `h.div({ className: 'episode-player' }, player.element)` to place the player. Appending an existing node moves it.
- Use `h.iconButton('back', 'Aftur', onBack)` for a labelled icon button and `h.icon('play')` for a decorative icon. Add drawings to the sprite in the entry point and names to `IconName`. Chrome 38 needs the XLink namespace on SVG `use`.
- [The shared types](../scripts/types/bs.ts) select a small set of writable properties from the native DOM types. Each constructor returns the corresponding element type. To add a tag, add its name to [BS.definitions.tags](../public/core/app.js). The helper and its type use that list. Keep unusual attributes such as `webkit-playsinline` local to the component that understands them.

## Updating a view

Use a local variable for a single imperative change such as focusing a button. When several parts of a view depend on the same value, [`BS.state`](../public/core/state.js) can keep them in sync. The [start screen](../public/pages/start/start.js) derives its episode list, runtime and bedtime message from one choice. OK starts the very plan shown in the preview.

```js
var episodes = BS.state(show.episodes);
var count = BS.derive(function () {
	return episodes.val.length;
});
var summary = h.span(
	{
		hidden: function () {
			return !count.val;
		}
	},
	count
);
```

- Assign to `.val` to update the view synchronously. For arrays and objects, assign a new value. Mutating the old one won't trigger a change.
- Use `BS.batch(function () { ... })` when several writes belong together. Reads inside the batch see the latest values. Subscribers see the result once the outermost batch finishes. A thrown error still leaves the writes in place and flushes the subscriptions.
- `BS.derive` returns a read-only value. Keep its calculation pure. It runs on demand and caches its result until one of the states it read changes. Conditional reads track the current branch. Circular calculations throw.
- Text children and properties accept a state, a derived value or a function that reads them. A text binding returns a string, number or `null` for empty text. Event handlers still run only on the event.
- For work outside the DOM, `signal.subscribe(callback)` calls back immediately and whenever the result changes. Register the returned stop function with the owner's [scope](#cleanup).

### Changing lists

Use `.map()` when the list stays fixed while the page is open, as on the show grid. Use [`BS.each`](../public/core/each.js) when the list can grow, shrink or change order. This example uses the same `episodes` state as the summary above.

```js
var list = h.ol(
	BS.each(
		episodes,
		function (episode) {
			return episode.id;
		},
		function (item) {
			return h.li(function () {
				return item.val.title;
			});
		}
	)
);
episodes.val = show.episodes.slice(0, 3);
```

The key function receives a plain item and must return a unique string or number. The row factory runs once for each new key and receives a read-only state. Read `item.val` inside bindings and event handlers to see fresh data for an existing key. Return one element or a component with `element` and optional `destroy`.

All new rows must be created successfully before retained rows change. If a factory throws, the list disposes the new siblings and keeps its previous rows.

Reordering moves neighbours around the focused row. Removing the focused row tries the control at the same position, or the last row if the list got shorter. If the list can become empty, the page should focus a control outside it.

## Components

Keep a component's styles and behaviour in one folder under `public/components/`. Give it only the files it uses.

- **CSS alone.** A native button or select can use the shared classes directly. The [button stylesheet](../public/components/button/button.css) defines ordinary, lit and icon buttons. Bind `className` to `BS.dom.litClass(flag)` and `aria-pressed` or `aria-expanded` to the same flag.
- **Layout.** A function can return a node directly. [Grid](../public/components/grid/grid.js) lays out the toolbar and tiles it receives.
- **Stateful controls.** Return `element` and the operations a caller needs. [Tile](../public/components/tile/tile.js) can change its watched marker in place. The [player](../public/components/player/player.js) can change streams, show an overlay and release its resources.
- **Video.** The [player](../public/components/player/player.js) owns the video element and retry controls. [Fullscreen](../public/components/player/fullscreen.js) lasts across episodes. Every [stream](../public/components/player/stream.js) gets its own [monitor](../public/components/player/playback-monitor.js) and up to three automatic recovery attempts. A recovery that stalls for 20 seconds also offers manual retry. The page supplies the back action.
- **Scenes.** The [scene component](scene-animation.md#change-the-right-layer) exposes one player. Its private scripts share `BS.scene` and load between `motion.js` and `scene.js`.

Use a `ComponentBS` annotation on the local `BS` in a component. The component receives data and callbacks from its caller. The page owns navigation, storage and access to catalogue, limit and watch history. The scene also has access to its drawing and sound helpers through `SceneBS`.

## Pages

A page registers `BS.pages.<name>.render`. The [route table](../public/core/routes.js) looks up its data and supplies the emptied root element. The page calls `BS.dom.setTitle` with the most specific title first, appends its elements, then focuses the main control. Keep focus on a native button, select or the video. The [show page](../public/pages/show/show.js) remembers which episode to focus by ID, including after autoplay or a direct link.

The [viewing session](../public/core/session.js) counts progress, ignores seeks, records watched episodes and decides whether to stay on the last episode, advance or go to bed. The [episode page](../public/pages/episode/episode.js) coordinates that decision with the player and interludes. It keeps the same player across autoplay to preserve fullscreen. Read [the TV notes](tvs.md) before changing the order of audio, stream loading or fullscreen requests.

The start and sleep screens can take the place of a routed page. `BS.router.refresh()` resolves the address again. The parents page stays available while the app sleeps.

### Cleanup

The router and `BS.each` release DOM bindings and row cleanups when discarding a subtree. For manual removal use `BS.dom.clear(parent)` to empty a container or `BS.dom.dispose(node)` before removing one node. Native DOM removal alone skips cleanup. Moving an existing node preserves its bindings.

A page can return a cleanup function. The router calls it before clearing the root. A component that owns external resources exposes `destroy()`. Local DOM event properties on discarded nodes normally need no cleanup. Global event listeners, timers, playback and graphics resources do.

[BS.createScope()](../public/core/scope.js) groups cleanup for one lifetime. It removes listeners with the same capture flag and runs callbacks once in reverse order. Register cleanup when acquiring a resource.

```js
var scope = BS.createScope();
scope.cleanup(scene.destroy);
scope.listen(document, 'keydown', scene.stir);
scope.cleanup(BS.whenAwake(onWake));
return scope.destroy;
```

Use `BS.dom.scope(element)` for the lifetime of a subtree, such as the parents’ keypad. A scope owns listeners, recurring checks with `scope.interval(callback, ms)` and reschedulable timeouts. Call `var schedule = scope.timer(callback)` once, then `schedule(ms)` to replace any pending timeout.

When a resource can be replaced before the page closes, destroy the old one at replacement time. For instance, switching stories in the demo releases the previous scene immediately.

### Where a page keeps things

| What the page needs                           | Where it goes    | Example                                               |
| --------------------------------------------- | ---------------- | ----------------------------------------------------- |
| Which page to open                            | Path parameters  | A show ID and an episode ID                           |
| A view that a link or reload should reproduce | Query parameters | The demo's scene, count, scenery and time             |
| What the device should remember across visits | `BS.storage`     | Viewing limits, watched episodes and demo preferences |

The [catalogue](../scripts/catalogue.ts) takes a show ID from the KVF path and an episode ID from the broadcast’s numeric `sid`. For example, `#/sending/aftur-mett-i-dag/partur/139254` identifies a broadcast independently of both display titles. Only the separate media ID goes into the playlist URL. The [shared types](../scripts/types/bs.ts) check the route table and the arguments to `go`, `back` and `href`. An incoming ID still needs a catalogue lookup.

Declare paths and query keys in [BS.definitions.routes](../public/core/app.js) and register one renderer per name in [routes.js](../public/core/routes.js). TypeScript derives required path parameters and optional query keys from the runtime definitions. The router encodes and decodes them. Check optional query values before use. Use `BS.router.go(name, params, { replace: true, render: false })` to update the address in place. Limit how often a drag or animation changes the address.

[Watch history](../public/core/watched.js) stores arrays of episode IDs by show ID. [The limit store](../public/core/limit.js) supplies time, random story selection and persistence to the [trip rules](../public/core/trip-rules.js). The rules compute a new snapshot for each transition between off, ready, watching and asleep. Playback progress stays in memory between ten-second checkpoints. Bind settings to `BS.limit.view` so a failed save leaves the previous choice lit. Both stores load once and refresh on storage events from other tabs. Mount `BS.limit.watchClock()` with a scope when a view must update as soon as a rest ends. The start screen hands the previewed queue and choice directly to the episode page, which saves both together. If that write fails, only this playback continues without the limit.

Each storage key has one owner. Validate values from `BS.storage.read(key)` and handle a failed `BS.storage.write(key, value)`. A failed save must not trap a viewer on a start screen or stop playback.

## Styles

Link each stylesheet once in the head after [base.css](../public/core/base.css). Start each selector with a class named for its folder, such as `.tile` or `.tile-title`. A page can position a component within its own layout. Prefer a component option or modifier class for a reusable variation. Chrome 38 lacks CSS custom properties, so base.css documents shared colours and breakpoints.

## Adding and removing

Add a folder under `public/components/` or `public/pages/`. Link any CSS and add any script to the correct layer in the entry point. Declare the public API in the shared type. Add a route for an addressable page, wrapping its renderer in `unlessAsleep` unless it must remain available during sleep. Remove the corresponding entries when removing a feature.

## Automatic checks

- `node --run check` checks runtime JSDoc, tests and developer tools. [Compiler probes](../tests/unit/namespace.test.ts) check that erroneous DOM calls fail in both the site and tests.
- [ESLint](../eslint.config.js) checks component boundaries, HTML string setters, direct title changes, storage, logging and ES5 syntax.
- [Entry point tests](../tests/unit/component-model.test.ts) check script coverage and order and stylesheet coverage. [CSS tests](../tests/unit/css-prefix.test.ts) check ownership. The [Chrome 38 scan](../tests/unit/chrome38.test.ts) covers runtime JS, CSS and HTML.
- [Browser tests](testing.md) cover DOM behaviour, icons, focus, playback and navigation. Check the actual TV for compatibility risks that desktop Chromium cannot reproduce.
