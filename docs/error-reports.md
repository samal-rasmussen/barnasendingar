# Error Reports

What the app reports when something goes wrong, where the reports go, and how to read them. `public/errors/errors.js` is the code, and its comments have the details.

## What Is Reported

- Uncaught errors, unhandled promise rejections, and everything passed to `BS.logError`: failed startup loads, fatal hls.js errors, `<video>` errors, stuck playback, refused fullscreen requests and so on.
- Starting **Royn allar** in the [lamb demo](scene-animation.md#compare-the-lamb-renderers) also sends performance measurements as separate events. Manual playback and ordinary viewing send no measurements.
- Only from `*.vercel.app`, which is production and the preview deployments. Localhost and the tests send nothing.
- At most a few error reports a minute, with lower rates over longer windows, so an error that repeats can't flood the project. Each report says how many were held back before it.

Reports go to PostHog's error tracking, in the EU project: https://eu.posthog.com/project/331417.

## On Screen

With `?debug` in the address, before the `#`, an overlay at the bottom of the screen lists errors as they happen. It also shows the user agent, the screen size, the browser's video support and whether reports are being sent.

```
https://barnasendingar.vercel.app/?debug#/
http://localhost:4387/?debug#/
```

It works on any host, and on the TVs. It doesn't show over fullscreen video.

## Reading The Reports

Agents can read the reports themselves. The git-ignored `.env` in the repo root holds `POSTHOG_READ_KEY`, a personal API key that can only read. Look there before asking the user for access, and never print the key or put it in a file that is committed.

Query with HogQL through PostHog's query API:

```sh
set -a && . ./.env && set +a
curl -s -X POST https://eu.posthog.com/api/projects/331417/query/ \
  -H "Authorization: Bearer $POSTHOG_READ_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query":{"kind":"HogQLQuery","query":"select timestamp, properties from events where event = '"'"'$exception'"'"' and timestamp > now() - interval 6 hour order by timestamp desc limit 30"}}'
```

Each row is one report. The row's timestamp is UTC.

## What A Report Holds

In `properties`:

| Property                          | What it holds                                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `$exception_values`               | The message.                                                                                                                                                                               |
| `$current_url`                    | The address, which says which page and which deployment.                                                                                                                                   |
| `$raw_user_agent`                 | The browser, which says which TV.                                                                                                                                                          |
| `$screen_width`, `$screen_height` | The screen size.                                                                                                                                                                           |
| `distinct_id`                     | A random id per install, kept in `localStorage`. It tells devices apart.                                                                                                                   |
| `breadcrumbs`                     | The last 20 notes from before the error: pages opened, playback events, trip events and earlier errors, including ones the rate limits held back. Their times are the device's local time. |
| `player`                          | How video is played: `hls.js <version>`, `native HLS` or `none`.                                                                                                                           |
| `limit`                           | The parents' limit settings.                                                                                                                                                               |
| `native_hls`, `mse`               | The browser's video support.                                                                                                                                                               |
| `suppressed_before`               | How many reports the rate limits held back before this one.                                                                                                                                |

Reports from the player also describe the playback: position, duration, buffered ranges, ready and network state, and the quality level.

## Lamb benchmark results

On Vercel, **Royn allar** sends one `lamb_benchmark_suite` event after all thirteen cases finish. Pressing **Steðga royndini** sends a partial suite with `complete` set to false if at least one case finished or failed. An immediate stop or leaving the page mid-run sends nothing.

**Sent til PostHog** means the request received a successful HTTP response. The event can take a few minutes to appear in queries. If the upload fails or times out after 15 seconds, press **Send aftur** to resend the same snapshot and event UUID. Leaving the page or starting another suite replaces the in-memory snapshot.

Use the query API above with this HogQL query. For a fresh lookup include `"refresh":"force_blocking"` alongside `"query"` in the request body. Each row contains the suite's ordered `results` array. Check the user agent as well as the install ID, which is specific to a browser on a deployment origin.

```sql
SELECT timestamp, distinct_id, properties.$raw_user_agent, properties.deployment,
       properties.suite_id, properties.complete, properties.sound, properties.results
FROM events
WHERE event = 'lamb_benchmark_suite' AND timestamp > now() - INTERVAL 7 DAY
ORDER BY timestamp DESC
LIMIT 20
```

Every result has `case_number`, `renderer`, `width`, `height` and `status`. Cases 1–9 report the Canvas backing size (`size_unit: canvas_px`). Case 10 (`renderer: svg`) is the production HTML/SVG scene, measured once at its fitted size (`size_unit: css_px`). Cases 11–13 (`renderer: rig`) measure the new articulated PixiJS Canvas scene at 540p, 720p and 1080p. Compare those to cases 2, 5 and 8 (`renderer: pixi`) to see the effect of changing the animation while keeping the renderer and resolution fixed. Earlier nine-case suites omit `size_unit`. Only `completed` cases have `first_frame_ms`, `opening_fps`, `jump_fps`, `longest_frame_ms` and `over_33_ms_pct`. The other outcomes are `pixi_unavailable`, `setup_failed`, `context_lost` and `render_failed`. The event includes the screen size and omits error context, viewing history, page addresses and breadcrumbs. It does not consume the exception reporting quota.

Older deployments sent one `lamb_benchmark` event per case. For those, group by `distinct_id` and `properties.suite_id` and read the result fields directly from each event's properties.
