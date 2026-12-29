# Components and pages

[Architecture](architecture.md) explains how the app fits together. For a small example of the UI boundary, follow [the show page](../public/pages/show/show.js) into [a tile](../public/components/tile/tile.js). The page supplies a read-only watched flag and a callback. The tile shows a check mark labelled _Sæð_ and reports activation. It works in isolation because it doesn’t need the catalogue, storage or router.

## How a view fits into the app

- [index.html](../public/index.html) loads each script and stylesheet explicitly and holds the shared SVG sprite. A component can be just styles on a native control. Components with behaviour are factories on `BS.components`. Pages expose `render` on `BS.pages.<name>`.
- [BS.definitions](../public/core/app.js) supplies the tag names, route patterns and allowed query keys. The [route table](../public/core/routes.js) pairs routes with renderers and applies the sleep rule. A new address can accidentally bypass bedtime if it misses that rule.
- [The shared types](../scripts/types/bs.ts) describe public APIs. `ComponentBS` narrows the global namespace inside components. `PlayerBS` and `SceneBS` also expose the private helpers shared across files in their respective folders.
- [BS.html](../public/core/html.js) creates native nodes. A function supplied as text or a changing property is a binding. A function supplied as an event handler runs on the event. The distinction matters when a click starts playback or enters fullscreen.

## State and updates

Path parameters identify the page. Query parameters describe a view a link should reproduce. Device preferences use [BS.storage](../public/core/storage.js). For example, a [demo link](scene-animation.md#the-demo) identifies the exact frame while each viewer keeps their own sound mix. The router handles encoding. Incoming IDs, query values and saved data still need validation.

[BS.state and BS.derive](../public/core/state.js) update bindings synchronously. Assign a new `.val` for arrays or objects. In-place mutations won’t notify bindings. A batch defers subscribers while reads see the latest values. An exception doesn’t undo the writes.

[BS.each](../public/core/each.js) reuses rows by key to preserve focus. The factory runs once per new key, so bindings and handlers read `item.val` when they run. The [quality menu](../public/components/quality-select/quality-select.js) keys levels by index because two streams can have the same label.

On the [start screen](viewing-limits.md#who-chooses), focus changes a local preview. On the [parents page](../public/pages/parents/parents.js), the selected limit reflects saved settings, so a failed write leaves the old choice lit. Time passing alone can also change the available actions. `BS.limit.watchClock()` keeps the page current when a rest expires.

## Focus and lifetime

[BS.input](../public/core/input.js) tracks the gesture that opened a page. A tap may also generate mouse events, and OK on a TV may arrive as a click. The [start screen](../public/pages/start/start.js) needs to tell them apart because a tap previews and OK plays.

The page sets its title with `BS.dom.setTitle` and focuses the main control after rendering. Back restores focus to the last show or episode **viewed**, including after autoplay or a direct link. That’s why the destination remembers its ID. Without a remembered episode the show prefers the first unwatched one. When a list empties, focus needs a target outside it. See [focus examples](../tests/e2e/focus.spec.ts).

The router calls the cleanup function returned by the page before clearing the root. A component that owns external resources exposes `destroy()`. [BS.createScope](../public/core/scope.js) ties listeners, timers and cleanup to the right lifetime. Changing stories in the demo releases the old scene immediately, even though the page stays open.

The router and keyed lists dispose removed subtrees. Native removal alone skips binding cleanup. [BS.dom](../public/core/dom.js) provides `clear`, `dispose` and subtree scopes. Moving a node preserves its bindings.

## Styles

Styles live beside their component or page. The [theme sheet](../public/core/themes.css) holds differences between [themes](design.md) that cross component boundaries. Selectors start with a class named for the folder, such as `.tile` or `.tile-body`. [base.css](../public/core/base.css) sets the shared type scale because the LG lacks CSS variables. The tile’s inner span handles flex layout because old browsers can ignore flex on the button itself.
