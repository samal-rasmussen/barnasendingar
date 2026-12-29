# Error Reports

What the app reports when something goes wrong, where the reports go, and how to read them. `public/errors/errors.js` is the code, and its comments have the details.

## What Is Reported

- Uncaught errors, unhandled promise rejections, and everything passed to `BS.logError`: failed startup loads, fatal hls.js errors, `<video>` errors, stuck playback, refused fullscreen requests and so on.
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

## Interlude resolution

On Vercel each completed, normal-speed arrival or step also sends one `scene_quality` event. It uses the same random install ID, browser and screen dimensions as an error report, without the URL, episode, breadcrumbs or player settings. The demo, interrupted scenes and sleep loop send none. With `?debug`, the overlay lists the starting, ending and next heights even on localhost. Leave fullscreen to read it.

Use the query API above with this HogQL to check the Samsung. Remove the Tizen condition for other devices.

```sql
select timestamp, properties.scene, properties.step, properties.total,
       properties.start_height, properties.end_height, properties.next_height,
       properties.drop_to_720_ms, properties.drop_to_540_ms, properties.measured_fps,
       properties.motion_fps, properties.p95_ms, properties.p99_ms, properties.rating,
       properties.smooth, properties.failed720, properties.failed1080, properties.renderer_version
from events
where event = 'scene_quality' and properties.$raw_user_agent like '%Tizen%'
  and timestamp > now() - interval 1 day
order by timestamp desc limit 30
```

Step zero is the arrival. A complete three-episode trip normally has four rows. Heights are canvas pixels, independent of the TV screen and video stream. A drop time is the number of milliseconds from the start of this interlude, or null if that drop never happened. An upgrade changes only `next_height`, the choice for the next interlude.

`measured_fps` averages sampled intervals before video loading, excluding hidden frames and gaps over 500 ms. From renderer version 2, `motion_fps`, `p95_ms` and `p99_ms` also exclude the opening and time spent settling after interruptions or resolution changes. They cover all sampled resolutions together. The percentiles are frame intervals rounded to milliseconds. For example, `p95_ms = 40` means at least 95% of those intervals took 40 ms or less.

A `smooth` result earns upgrade progress where possible. A `steady` result has acceptable pacing with less headroom. An `uneven` result missed the average or tail targets or dropped resolution. `insufficient` means fewer than four complete windows since the last interruption. The remaining counters show progress and previous drops after the [quality decision](scene-animation.md#direct-a-frame).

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
