# Working on Barnasendingar

This is one household’s way to watch children’s programmes from Kringvarp Føroya (KVF). The official site doesn’t work in their old LG TV browser. A small child should be able to pick a programme with the remote, follow the countdown without reading and recognise when TV time is over.

[Local setup and demo](README.md#run-locally) · [Live site](https://barnasendingar.vercel.app)

## What matters here

- **No build step.** Vercel serves [public/](public/) exactly as committed. Write runtime code as it will run. No bundling, transpilation or generated client code. Scripts and tests use modern Node.
- **The LG behaves like Chrome 38.** ES5, classic scripts, XHR and flexbox. Use helpers instead of polyfills or changes to built-ins. Most real TV testing is on a newer Samsung with different quirks.
- **Faroese UI throughout.** Use native buttons and selects. Give each page visible initial focus and a way back. Everything must work with arrows, OK and on-screen controls. The remote may send a click for OK and may have no number keys.
- **The stopping point matters.** By default episodes autoplay without a limit. With a limit, one sitting is a _trip_. An animal takes one step per episode, then sleeps. The family relies on that ending. Preserve the plan the child saw, even across reloads.

## Architecture

This is a static single-page app. [Core](public/core/) owns shared rules and services. [Pages](public/pages/) connect them to [components](public/components/), which receive data and callbacks. The [architecture guide](docs/architecture.md) follows an episode from the KVF catalogue to bedtime and explains [what survives navigation](docs/architecture.md#what-survives-navigation).

## Documentation

Read the relevant guides before changing the area.

- [Architecture](docs/architecture.md) for startup, navigation, state ownership and playback.
- [Runtime compatibility](docs/chrome38-features.md) for any change under `public/`.
- [TV observations](docs/tvs.md) for playback, fullscreen, sound, input and performance.
- [Components and pages](docs/component-model.md) for UI, state, focus and cleanup.
- [Design and themes](docs/design.md) for the view audit, shared controls and three grid layouts.
- [Viewing limits](docs/viewing-limits.md) for the household’s rules, parent controls and agreed wording.
- [Animating interludes](docs/scene-animation.md) for scene changes and the demo.
- [Story and field notes](docs/interlude-stories.md) for the seven stories, Faroese references and concept art.
- [Interlude sound](docs/scene-sound.md) for the sound design, TV constraints and recording credits.
- [Testing](docs/testing.md) for test changes, fixtures and clock traps.
- [Error reports](docs/error-reports.md) for investigating a device or deployment.

### Keeping the guides useful

Ask what a new agent would struggle to learn from the code. Give them a short overview of how the pieces fit together, then explain the decisions, constraints and observations that matter. For example, the code shows when audio disconnects. The guide explains how a waiting episode froze on the Samsung.

Describe the outcome that matters and leave room for a better approach. Link to working code or tests instead of copying APIs or turning one successful workflow into a rule.

Give each topic one home under `docs/` and link it above. Update that guide when a decision changes. When a plan is complete, move lasting decisions and open questions into the relevant guides and remove the plan.

## Working with the user

- **The user owns Git.** Only read-only commands such as `status`, `diff`, `log`, `show` and `blame`. Archiving to a temporary directory for comparison is fine. Never change Git state, including staging, committing, switching branches, fetching or pushing. The user may stage while you work. Leave unrelated changes alone without reporting them.
- **The machine is shared.** Port 4387 may already serve the app. Stop only servers you started, by PID. Playwright needs its own free port (4388 by default). Use e.g. `PLAYWRIGHT_PORT=4389 node --run test` alongside another run.
- **Prefer a clean change.** Retire old formats, addresses and internal APIs unless there’s a concrete reason to support both. Explain user-visible consequences first, especially lost settings, history or links.
- **Check the plan from the viewer’s seat.** Before implementing a feature, walk through what the viewer needs at each decision. The original minute limit was hard to choose until parents could see episode lengths.
- **Refresh the catalogue only on request.** `node --run scrape` makes thousands of KVF requests. Review both [the catalogue](public/assets/shows.json) and [the downloader’s date index](scripts/episode-dates.json) together. The separate `node --run download-show` needs `yt-dlp` and saves video locally.

## Changing the site

Use `node --run` for package scripts. Format only changed files with `npx prettier --write <files>`. The `format` script rewrites the whole repository.

Prove the behaviour with a test, which is usually temporary. Only [a few kinds of test stay](docs/testing.md#which-tests-stay). Run `node --run check`, `node --run lint` and `node --run test`. Fix causes without weakening checks or suppressing type errors. Explain any genuinely untyped `any` at the use site. Review runtime changes against the Chrome 38 guide, then try the affected flow with the keyboard alone and check the console.

Tell the user where to see the change and which settings it needs. Show screenshots for visual work. For refactors intended to look identical, compare screenshots pixel for pixel with the last commit (`git archive HEAD public | tar -x -C <tmp-dir>`, served on a separate port).

The user deploys by pushing. Vercel publishes `master` to production and other branches to previews. Only the user can test on the TVs. For real compatibility risks, explain what to try on a preview. After a TV test, [check the reports](docs/error-reports.md) before asking for observations only the viewer can supply. Never expose the read key in `.env`.
