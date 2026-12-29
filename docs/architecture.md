# Architecture

Barnasendingar is a static, framework-free single-page app. The TV browser runs the files in [public/](../public/) directly. It handles navigation, viewing limits and playback locally. There’s no application server or account to keep devices in sync.

## From KVF to the TV

```text
Catalogue refresh, run separately
  KVF pages and playlists → scraper → shows.json → committed with the site

On the TV
  index.html → catalogue → hash router → page → player → KVF video
                                          ↕       ↳ scene overlay
                                     core stores
                                          ↕
                                     localStorage
```

[The scraper](../scripts/scrape.ts) reads playlist metadata so a parent can see running times before choosing a limit. Its two outputs belong together. The TV loads the [catalogue](../public/assets/shows.json), while the [downloader](../scripts/download-show.ts) also needs the [broadcast dates](../scripts/episode-dates.json). Keeping dates outside `public/` saves the TV a download it doesn’t need. Video streams directly from KVF.

**Titles repeat.** [Catalogue IDs](../scripts/catalogue.ts) come from the show’s KVF path and the broadcast’s numeric `sid`. Episode IDs must be unique across shows because a trip can cross show boundaries. Links, focus, watch history and trip queues identify broadcasts. The separate `mediaId` identifies the stream. A broadcast can exist without a playable video. Catalogue order determines autoplay order.

## How the pieces connect

[The entry point](../public/index.html) is the dependency list. Classic scripts run in order and share `window.BS`. The [boot screens](../public/boot/boot.js) and [error reporter](../public/errors/errors.js) depend only on the DOM so they can work during startup failures. Vendor libraries, core, components and pages load before [BS.start](../public/core/app.js) requests the catalogue. If [validation](../public/core/data.js) fails, the whole app stays at the retry screen. Even the demo needs a valid catalogue before routing starts.

- **Core** owns shared services and decisions that can be made without a page, such as which episodes fit a limit.
- **Pages** connect those services to the UI. They choose what to render, where focus goes and what a user action means.
- **Components** receive data and report actions through callbacks. The same [tile](../public/components/tile/tile.js) opens a show on one page and an episode on another. It has no access to navigation, the catalogue or device storage.

[The shared types](../scripts/types/bs.ts) describe the assembled namespace for runtime JSDoc and tests. They derive route parameters and HTML helpers from the same definitions the browser uses. This gives the [component model](component-model.md) type checks without a build step.

## An address and a screen can change independently

The [router](../public/core/router.js) matches the hash and manages history. The [route table](../public/core/routes.js) looks up IDs and decides which page can appear. Consider `#/sending/<show>/partur/<id>`.

1. **Same address, different screen.** A playable episode can first show the [start prompt](../public/pages/start/start.js). OK hands the previewed plan directly to the episode page while the browser still recognises the gesture for fullscreen. The choice and exact queue are saved together. While asleep, even a direct link shows the sleeper. Only the parents route remains accessible.
2. **New address, same player.** Autoplay replaces the episode ID in history without rendering the page again. The player and fullscreen container survive the change. The on-screen Back button can return to the show in one press, with the latest episode focused. On a direct link, the router can replace the current entry with the show so Back stays inside the app.

## When an episode ends

The [player](../public/components/player/player.js) reports playback events. The [viewing session](../public/core/session.js) interprets progress, records watch history and decides whether to stay, advance or go to bed. The [episode page](../public/pages/episode/episode.js) carries out that decision.

The player uses hls.js where supported, with native HLS as a fallback. Each [stream](../public/components/player/stream.js) has its own monitoring and recovery budget. Events from a discarded source must never advance the new episode.

On a limited trip, the page puts the [scene](scene-animation.md) over the video to show a step the session has already counted. Drawing or audio failure must never change that count or strand playback. The [Samsung audio constraint](tvs.md#samsung) determines when the next stream can load.

## What survives navigation

A **session** ends when the viewer leaves the episode page. A **trip** can survive that, a change of show and a reload. [Trip rules](../public/core/trip-rules.js) compute the plan and transitions. [The limit store](../public/core/limit.js) supplies the clock, story selection and persistence. See [viewing limits](viewing-limits.md) for the family’s rules.

Storage belongs to a browser and origin. A Vercel preview on a different host has its own history, settings and reporting ID, even on the same TV. To try a limited trip there, set a limit on that preview.

Each `localStorage` key has one owner. [BS.storage](../public/core/storage.js) adds the `bs:` prefix to each owner’s `domain:name` and reports storage failures. Its [schemas](../public/core/schema.js) validate incoming data and define the [types](../scripts/types/bs.ts) for reads and writes. Recovery depends on what the data means. A broken watch marker can be skipped, but skipping one ID in a trip queue would change the plan. Each owner decides how to handle failed saves.

| Key                    | Owner                                                 | What it remembers                                                                            |
| ---------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `bs:display:theme`     | [Theme](../public/core/theme.js)                      | The style chosen in [Vel snið](design.md)                                                    |
| `bs:viewing:watched`   | [Watch history](../public/core/watched.js)            | Completed broadcasts by show                                                                 |
| `bs:viewing:limit`     | [Limit store](../public/core/limit.js)                | Parent settings, code, current trip, last and next story                                     |
| `bs:scenes:quality`    | [Quality controller](../public/core/scene-quality.js) | Working canvas resolution and history of unsuccessful upgrades                               |
| `bs:scenes:demo`       | [Demo page](../public/pages/demo/demo.js)             | Dock preferences such as speed, guides and mix                                               |
| `bs:errors:reporterId` | [Error reporter](../public/errors/errors.js)          | Random ID for grouping reports. The reporter loads before core and handles storage directly. |

Themes, watch history and limits refresh on storage events from other tabs. Settings and watched markers reflect successful saves. The limit store keeps recent playback progress in memory between saves. Expiry takes effect even if storage is full, so a failed write can’t leave the TV permanently asleep.
