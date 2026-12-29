# AGENTS.md

## What This Is

A custom frontend for the children's TV programmes of **kvf.fo** (Kringvarp Føroya, the public broadcaster of the Faroe Islands), built for one household's **old LG smart TV**. The official site doesn't work in that TV's browser.

- A **scraper** (`scripts/scrape.ts`) collects every children's show and episode from kvf.fo into `public/assets/shows.json`. Only metadata is scraped. Video plays straight from KVF's servers.
- A **static site** (`public/`) shows that catalogue as a grid of tiles and plays the episodes. It moves on to the next episode by itself and marks what has been watched, so a child can use it alone with the TV remote.
- Parents can **limit** how much plays in one sitting. A picture of an animal on its way home shows how much is left. When the limit is reached the animal falls asleep, and nothing plays for two hours.

The site is live at https://barnasendingar.vercel.app.

## Constraints

What the product demands of the code. None of it can be learned from the code itself.

### No build step

The files in `public/` are the site, served exactly as committed. Nothing is bundled, transpiled, minified or generated, and nothing ever will be. Runtime code is written by hand as it will run. The tooling (Prettier, ESLint, `tsc`, the tests) only reads and reports: if all of it vanished, the site would deploy and run unchanged. `shows.json` is committed data, not build output.

### The LG's browser is Chrome 38

Everything under `public/` must run in roughly Chrome 38 (October 2014): ES5 syntax and built-ins, `XMLHttpRequest`, flexbox but no Grid or custom properties, and no Web Components.

- [`docs/chrome38-features.md`](docs/chrome38-features.md) lists what is and isn't available, and which of it the tools catch.
- A modern browser and passing checks prove nothing about the TV. What the tools don't catch is checked by reading the change against that doc.
- Use helper functions instead of polyfilling or patching built-ins.
- `public/vendor/hls.light.min.js` is hls.js 0.14.17, chosen because it fits this browser.
- `scripts/` and `tests/` run in modern Node and are not bound by any of this.

### A second TV, with quirks

The household also has a newer Samsung TV, and most testing on a real TV has been done there. The code works around several quirks of its browser, and new code must not bring them back. [`docs/tvs.md`](docs/tvs.md) lists them, with what is known about the LG and what is still untested on it.

### A child with a remote

- Interactive elements are native `<button>` and `<select>`, so focus and OK work without key handling.
- Every page focuses its main element when it renders, so the remote always has a starting point.
- Everything must be reachable with the arrow keys and on-screen buttons.
- All UI text is in Faroese.

## Architecture

A framework-free single-page app. [`docs/component-model.md`](docs/component-model.md) describes how components and pages are built, loaded and put together.

- **Loading:** there are no modules. `public/index.html` loads every script with a plain `<script>` tag, in order: errors, boot, hls.js, PixiJS, core, components, pages. Link each stylesheet in the head. The SVG sprite lives in the body.
- **Namespace:** everything hangs on one global, `window.BS`. Each core file adds its own part (`BS.http`, `BS.data`, `BS.limit` and so on), components are functions on `BS.components`, and pages are objects on `BS.pages`. [The shared type](scripts/types/bs.ts) connects the runtime JSDoc to callers and Playwright tests.
- **Folders:** each component and page has a folder. Build native elements with `BS.html` in JS and put styles in a sibling `.css` file. A folder can have just CSS or just JS. The [scene component](docs/scene-animation.md#change-the-right-layer) splits its drawings, stories and playback across several files in its own folder.
- **Layers:** components take data in and give callbacks out. They never read `BS.data` or call the router. Pages decide what happens. `core/router.js` is a generic hash router, and `core/routes.js` is this app's route table.
- **Pages:** front page (`#/`), show (`#/sending/<show>`), episode (`#/sending/<show>/partur/<id>`), parents (`#/foreldur`), scene demo (`#/demo`, with the frame it shows as query params) and not-found. The route table shows the start screen and the sleep page in place of another page. Neither has its own address.
- **Video** is HLS from `vod.kringvarp.fo`, played by the `player` component through hls.js, or the browser's own HLS support. `core/session.js` decides what follows each episode. The page coordinates the player, interludes and navigation.
- **State** lives only in `localStorage`, and `BS.storage` (`core/storage.js`) is the one way to it. Each key has one owner: `watched` (`core/watched.js`), `limit` (`core/limit.js`: the parents' settings, their code and the current trip), `sceneQuality` (`core/scene-quality.js`, the canvas height and a counter for smooth interludes) and `demo` (the demo page: how its dock was last set up). The error reporter keeps `errorReporterId` itself, because it loads first. There are no accounts and no server. Removing a key resets it.
- **What a page needs to keep** has three shared homes: path params for which page it is, query params for what it shows of itself, and `BS.storage` for what the device should remember. The [component model](docs/component-model.md#where-a-page-keeps-things) says which to use. Pages don't invent address formats or touch `localStorage`.
- **Errors** go through `BS.logError`, the only way runtime code logs them. `errors/errors.js` and `boot/boot.js` load first and use only the DOM, so they work whatever else fails to load.

## Glossary

| Term                            | Meaning                                                                                                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| KVF                             | Kringvarp Føroya. `kvf.fo` is its site, and `vod.kringvarp.fo` its video servers.                                                                       |
| Catalogue                       | `public/assets/shows.json`: every show and its episodes, as scraped.                                                                                    |
| Show, episode                   | _Sending_ and _partur_ in addresses and UI text. An episode without a `mediaId` has no video.                                                           |
| Sæð                             | "Watched": the marker on the tile of an episode that has played to its end.                                                                             |
| Limit                           | How much may play in one sitting, in episodes or minutes. Parents set it.                                                                               |
| Trip                            | One sitting under a limit, from its first episode until the limit is reached. Two hours without playing ends it, and the next episode starts a new one. |
| Scene                           | The picture of an animal on its way home, shown over the video between episodes, one step per episode. Each trip gets one of seven.                     |
| Asleep                          | The state after a trip has reached its limit, or the parents have ended it. The sleep page then shows in place of every page except the parents page.   |
| Start screen                    | Asks for a limit before the first episode of a trip, when the parents have turned that on.                                                              |
| Parents page, lock              | The settings for the limit, behind a 4-digit code, or digits spelled out in words until a code is chosen.                                               |
| Boot screens                    | The loading and load-error screens: static markup in `index.html`.                                                                                      |
| CSS-only and factory components | A component that is only classes on a native element, and one that is a function building DOM from options. See the component model.                    |
| Breadcrumb                      | A note from `BS.logEvent` that later error reports carry.                                                                                               |
| Chrome 38 scan                  | The patterns in `tests/unit/chrome38-scan.ts`, run over runtime JS, CSS and HTML to catch features the TV lacks.                                        |

## Where Things Are

| Path                                            | What it is                                                                                                                 |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `public/index.html`                             | Boot screens, SVG icons, stylesheet links and script order.                                                                |
| `public/core/`                                  | Shared runtime: startup, router and routes, data, watch history, the limit's rules, viewing sessions, DOM helpers and CSS. |
| `public/components/<name>/`                     | One folder per reusable UI component.                                                                                      |
| `public/pages/<name>/`                          | One folder per page.                                                                                                       |
| `public/errors/`, `public/boot/`                | Error reporting and the boot screens' script.                                                                              |
| `public/assets/shows.json`                      | The catalogue.                                                                                                             |
| `public/vendor/`                                | hls.js and PixiJS 4.8.9. Not linted, type-checked or formatted.                                                            |
| `scripts/`                                      | Developer tools in TypeScript: the scraper, a show downloader, and the shared `Show`/`Episode` types.                      |
| `tests/unit/`, `tests/component/`, `tests/e2e/` | The three test tiers. `tests/fixtures/` holds their catalogue and fake HLS.                                                |
| `docs/`                                         | Reference docs and old plans. See [Documentation](#documentation).                                                         |
| `dist/`, `.svelte-kit/`, `downloads/`           | Git-ignored leftovers and local output. Ignore them.                                                                       |

## Workflows

### Commands

Run package scripts with `node --run <script>`, not `npm run`. Setup is `npm install`, and `npx playwright install chromium` once. Node must be 22.22.2 or newer in the 22 line, 24.15 or newer in the 24 line, or 26 and up.

| Script                                            | What it does                                                                |
| ------------------------------------------------- | --------------------------------------------------------------------------- |
| `serve`                                           | Serves `public/` on http://localhost:4387. Reload the page to see a change. |
| `check`                                           | Type-checks runtime JS, tests and tools.                                    |
| `lint`                                            | Prettier and ESLint.                                                        |
| `test`, `test:unit`, `test:component`, `test:e2e` | All tests, or one tier.                                                     |
| `scrape`                                          | Refreshes the catalogue from kvf.fo.                                        |
| `download-show`                                   | Saves a show locally. Interactive, and needs `yt-dlp`.                      |

`node --run lint` caches Prettier and ESLint results by file content in `node_modules/.cache/`. Changes to local ESLint rules invalidate the ESLint cache automatically.

Format only the files you changed, with `npx prettier --write <files>`. `node --run format` rewrites the whole repo.

### What the tools check

- ESLint checks runtime JS and HTML. [The config](eslint.config.js) scopes the [project rules](scripts/eslint-rules.js) and the exceptions for logging and storage. It catches direct access across component boundaries, markup built with HTML setters, title assignments, prototype extensions, type suppression comments and missing explanations for JSDoc `any`.
- ESLint also parses TypeScript in `scripts/`, `tests/` and `playwright.config.ts`. Explain each explicit `any` on the same line or directly above it. Type suppression directives are forbidden. Only `scripts/` forbids non-null assertions (`value!`). E2E specs must import `test` and `expect` from [the app fixture](tests/e2e/app.ts). Type imports such as `Page` can come from Playwright.
- The [component model](docs/component-model.md#automatic-checks) lists checks on the DOM helpers, scripts and stylesheets. Unit tests also check Chrome 38 compatibility, CSS scope, animation pairs, the documentation index and local Markdown links.
- Review the meaning of types and comments, Faroese wording, focus, remote navigation, cleanup and animation quality yourself. Passing the checks can't establish those.

### Changing the site

1. Read the Chrome 38 feature doc for any runtime code, the component model for a component or page, and `docs/tvs.md` for video, fullscreen, sound or key handling. Before adding or changing a scene, read [the animation guide](docs/scene-animation.md).
2. Make the change, and add or update tests for it (see [Tests](#tests)).
3. Run `node --run check`, `node --run lint` and `node --run test`.
4. Re-read the change against the Chrome 38 feature doc.
5. Try it in a browser, with the keyboard only, as the remote would. Watch the console for errors.
6. Hand off as described under [Working With The User](#working-with-the-user).

### Tests

Read [Writing tests](docs/testing.md) before adding or changing tests. Write one test per behaviour in the lowest tier that can show it. Check whether an existing test already reaches the state you need.

- **Unit** (`tests/unit/`, Node's test runner): logic that needs no DOM, loaded into a sandbox with `loadRuntime()`. The static checks are here too.
- **Component** (`tests/component/`, Playwright): one component on a blank page, through `loadComponents()`.
- **E2E** (`tests/e2e/`, Playwright): the whole app. Import `test` and `expect` from `tests/e2e/app.ts`, which serves the fixture catalogue, fakes the HLS playlist and blocks all other outside requests. Pages are tested here.

### When a check fails

Fix the cause, not the check.

- Fix type errors with types, never by loosening a tsconfig, and never with `@ts-ignore` or `@ts-expect-error`. In runtime code that means JSDoc. In `scripts/` it means handling values that can really be missing, not asserting them away with `!`.
- `any` is only for values that have no type here, such as the hls.js instance, each with a comment saying why.
- When the Chrome 38 scan flags valid code, fix its pattern, not the runtime code.

### Trying a change on a TV

Agents can't. The user pushes the branch and opens its Vercel preview deployment in the TV's browser. When a change carries real compatibility risk (new DOM APIs, CSS, video, fullscreen or sound), say so and ask the user to try it there.

### Finding out what went wrong

On `*.vercel.app` the app reports its errors to PostHog, and agents can read the reports. [`docs/error-reports.md`](docs/error-reports.md) has the query and what a report holds. The read-only key is in the git-ignored `.env`. Never print it.

Adding `?debug` to the address, before the `#`, lists errors on screen, on any host.

### Refreshing the catalogue

`node --run scrape` takes a while and makes thousands of requests to KVF's servers, so run it only when asked. Look over the diff of `shows.json` before the user commits it.

### Deploying

The user deploys by pushing. `master` goes to production through Vercel's Git integration, and other branches get preview deployments. Nothing is built, and there is no Vercel CLI workflow.

## Working With The User

### Backwards compatibility

Prefer a clean implementation over backwards compatibility. When changing a data format, address or internal API, remove the old implementation unless there is a specific reason to preserve it. Explain any user-visible consequences before making the change.

### Git belongs to the user

- Run read-only git commands only (`status`, `diff`, `log`, `show`, `blame`). `git archive` to a temporary folder is fine too.
- Never run a git command that changes anything: no staging or unstaging, committing, switching branches, stashing, resetting, restoring, fetching, pulling or pushing. Move and delete files with `mv` and `rm`.
- The user stages and unstages while you work. Changes in `git status` that you didn't make are normal: leave them alone and don't report them.

### The machine is shared

- The user may have a server of their own on port 4387, and other agents theirs. Stop the servers you started when you are done, by process id, never by name (`pkill -f sirv`, `killall node`).
- Playwright starts its own server on 4388 and fails if the port is taken. To run beside another run, give it a port: `PLAYWRIGHT_PORT=4389 node --run test`.

### Handing off a change

- Say how to see it: where to go and what has to be set first, for example that a limit must be chosen before any scene shows.
- For anything whose looks matter, such as a drawing or a layout, show screenshots before the user commits.
- For a refactor that shouldn't change the looks, compare screenshots with the last commit (`git archive HEAD public | tar -x -C <tmp dir>`, served on a second port). They should match pixel for pixel.

### Before asking

After the user has tested on a TV, read the error reports before asking what happened. Ask only for what they can't show, such as how something looked or sounded.

### Plans

Before a plan for a new feature is implemented, read it through once as the person who will use the feature, step by step, and look for what they would need that the plan doesn't give them. The time limit plan let parents set a limit in episodes but showed no episode lengths anywhere, which only came up when the limit was used.

## Documentation

Project docs live in [`docs/`](docs/), one subject per file. Add new ones there and link them here. Details belong in the code and its comments, not in this file.

| Document                                                                   | What it is                                                                        |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [`docs/chrome38-features.md`](docs/chrome38-features.md)                   | What the LG's browser supports, and which tools check it.                         |
| [`docs/component-model.md`](docs/component-model.md)                       | How components and pages are built, loaded and put together.                      |
| [`docs/testing.md`](docs/testing.md)                                       | How to choose a test tier, use the fixtures and catch regressions.                |
| [`docs/scene-animation.md`](docs/scene-animation.md)                       | How to draw, animate and review the interludes in the scene demo.                 |
| [`docs/interlude-stories.md`](docs/interlude-stories.md)                   | Research, concept art and scripts for four animal interludes.                     |
| [`docs/tvs.md`](docs/tvs.md)                                               | The two TVs: what is known about each, and what is untested.                      |
| [`docs/error-reports.md`](docs/error-reports.md)                           | What the app reports when something goes wrong, and how to read the reports.      |
| [`docs/tv-time-limit-plan.md`](docs/tv-time-limit-plan.md)                 | Implemented plan for the limit. Holds its rules and the approved Faroese wording. |
| [`docs/component-cleanup-plan.md`](docs/component-cleanup-plan.md)         | Implemented plan that built the component model. Background only.                 |
| [`docs/vanilla-spa-migration-plan.md`](docs/vanilla-spa-migration-plan.md) | Implemented plan that replaced the original SvelteKit app. Background only.       |
