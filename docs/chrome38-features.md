# Chrome 38 on the LG

[The LG TV](tvs.md#lg) behaves roughly like Chrome 38. This is the compatibility target for everything served from `public/`. A feature working on desktop Chromium or the Samsung tells us little about the LG. The notes below distinguish the project baseline from things that need special care.

## Runtime baseline

- **JavaScript.** Classic scripts and ES5 syntax throughout, including in code guarded by a feature check. Promises, typed arrays, `Map` and `Set` exist, but support for later built-ins is patchy. The app uses `XMLHttpRequest`, `requestAnimationFrame`, the History API and native DOM events.
- **Video and sound.** The old [hls.js 0.14.17 bundle](../public/vendor/hls.light.min.js) was chosen for this browser. A newer library has to parse and run here too. `play()` and fullscreen requests can return nothing. The unprefixed Web Audio API exists, but a context may lack `state`, `suspend`, `resume` and `close`. See [the device notes](tvs.md) for the consequences.
- **HTML and SVG.** Native buttons, selects, video, canvas and inline SVG work. SVG `<use>` needs `xlink:href`, including the XLink namespace when set from JS.
- **Layout.** Unprefixed flexbox, media queries, gradients, `calc()`, transforms and transitions are available. Space flex children with margins or padding.
- **CSS animation.** Pair standard animation declarations and keyframes with matching `-webkit-` versions. Only transform and opacity belong in keyframes. The old end event is `webkitAnimationEnd`. Filters need `-webkit-filter`.
- **Fullscreen.** Give `:-webkit-full-screen` and `:fullscreen` separate rules. An unknown pseudo-class invalidates the **entire selector list**, including the supported selector beside it.

## Not Available

These are project exclusions, including unreliable features. [Executable examples](../tests/unit/chrome38-checks.test.ts) show exactly what the tools reject.

| Area               | Common traps                                                                                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Syntax             | `let`, `const`, arrows, classes, template strings, destructuring, spread, modules, generators, async functions, optional chaining, nullish coalescing                                  |
| Built-ins          | String `startsWith`, `endsWith`, `includes`, `repeat`. Array `from`, `of`, `find`, `findIndex`, `fill`, `includes`. `Object.assign`, `Proxy`, `BigInt`                                 |
| Browser APIs       | `fetch`, service workers, Pointer Events, Intersection and Resize observers, Web Animations, Web Components, `<dialog>`, `inputmode`, native lazy loading                              |
| Graphics and audio | Canvas `toBlob`, WebGL 2, stereo panners, constant sources and audio worklets                                                                                                          |
| Layout             | Grid, flex gap, CSS variables, sticky positioning, `display: contents`, logical properties, `inset`, `aspect-ratio`, `place-items`, containment, container queries, modern scroll snap |
| Styling            | `:is()`, `:where()`, `:has()`, cascade layers, `clip-path`, `backdrop-filter`, `color-scheme`, `color-mix()`, `oklch()`                                                                |

## What still needs review

[ESLint](../eslint.config.js) parses runtime JS as ES5. [TypeScript](../tsconfig.json) catches many newer built-ins, but the DOM library also exposes ES2015 declarations and modern browser APIs. [The Chrome 38 scan](../tests/unit/chrome38-scan.ts) checks selected patterns in JS, HTML and CSS. It can miss an unfamiliar API or a different spelling of an existing one.

Check unfamiliar features against [MDN compatibility data](https://github.com/mdn/browser-compat-data) and the [Chrome 38 release](https://chromereleases.googleblog.com/2014/10/stable-channel-update.html). For playback there’s also [Media Source Extensions support](https://caniuse.com/mediasource). Actual TV behaviour takes precedence.

When extending the exclusions, add a probe to [the checks](../tests/unit/chrome38-checks.test.ts) and cover any gap in the scan. If valid code is flagged, fix the pattern and keep an allowed example beside the failing one.
