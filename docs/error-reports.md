# Investigating a TV run

Production and previews on `*.vercel.app` report to [PostHog EU project 331417](https://eu.posthog.com/project/331417). Localhost and tests send nothing.

For an on-screen diagnostic, put `?debug` **before the hash**, e.g. [local](http://localhost:4387/?debug#/) or [production](https://barnasendingar.vercel.app/?debug#/). Leave fullscreen to read the overlay. It shows the browser, screen dimensions, video support, reporting status, errors and interlude resolutions.

## Read recent errors

Run from the repository root. The git-ignored `.env` holds `POSTHOG_READ_KEY`. Never print it or commit it. The public token in [the reporter](../public/errors/errors.js) can only send events.

```sh
node --env-file=.env --input-type=module <<'JS'
const key = process.env.POSTHOG_READ_KEY;
if (!key) throw new Error('Missing PostHog read key');
const query = `
  select timestamp, distinct_id, properties
  from events
  where event = '$exception' and timestamp > now() - interval 6 hour
  order by timestamp desc limit 30`;
const response = await fetch('https://eu.posthog.com/api/projects/331417/query/', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: { kind: 'HogQLQuery', query } })
});
if (!response.ok) throw new Error('PostHog HTTP ' + response.status);
console.log(JSON.stringify((await response.json()).results, null, 2));
JS
```

- Match `$current_url` to the deployment, `$raw_user_agent` to the TV and `distinct_id` to the browser on that [particular host](architecture.md#what-survives-navigation). Event timestamps are UTC. Breadcrumbs use the device’s **local time**.
- Look for the message in `$exception_values` or the submitted `$exception_list`. The last 20 breadcrumbs include page changes, playback, trip events and earlier errors. `BS.logEvent` adds context without sending a report. `BS.logError` reports errors subject to rate limits. `suppressed_before` counts reports held back since the previous one.
- For playback failures, compare `player`, `limit`, position, buffered ranges and quality with [known TV behaviour](tvs.md). A recovery can also produce a report. A quiet log alone can’t establish successful playback.

## Storage errors

[Storage](../public/core/storage.js) distinguishes access failures, broken JSON and invalid fields. A path such as `$.trip.queue[1]` points to the second entry. `[*]` hides a dictionary key such as a show ID. Keep stored values and the browser’s original JSON error message out of reports, as either can contain the parent code. Recovery is in memory. Reading a damaged key leaves the original available for inspection on the device.

## Interlude resolution

For the Samsung, substitute this HogQL for the query above. Omit the Tizen filter for other browsers.

```sql
select timestamp, distinct_id, properties.scene, properties.step, properties.total,
       properties.start_height, properties.end_height, properties.next_height,
       properties.drop_to_720_ms, properties.drop_to_540_ms, properties.measured_fps,
       properties.motion_fps, properties.p95_ms, properties.p99_ms, properties.rating,
       properties.smooth, properties.failed720, properties.failed1080, properties.renderer_version
from events
where event = 'scene_quality' and properties.$raw_user_agent like '%Tizen%'
  and timestamp > now() - interval 1 day
order by timestamp desc limit 30
```

A normal three-episode trip yields four rows. Step zero is arrival. Only completed normal-speed stretches in the player report. The demo, interrupted stretches and sleep loop don’t. Quality events omit the URL, episode and breadcrumbs, so correlate by device and time.

Heights refer to the **animation canvas**, independently of the stream and screen. Drops happen during playback, with times in milliseconds from the start of the stretch. Upgrades affect only `next_height`.

`measured_fps` covers samples before video loading, excluding hidden frames and long gaps. From renderer version 2, `motion_fps` and the frame interval percentiles also exclude the opening and settling periods. They combine all resolutions sampled in the stretch. A high average can hide jerky motion, so check `p95_ms` and `p99_ms` too. The [quality controller](../public/core/scene-quality.js) defines ratings and retry thresholds.

## Demo benchmarks

A [completed demo suite](scene-animation.md#benchmark-all-stories) on Vercel sends one event containing every story and canvas size. Use this query with the script above. Add `and properties.$raw_user_agent like '%Tizen%'` for the Samsung. A retry uses the same `suite_id` and event UUID.

```sql
select timestamp, distinct_id, properties.deployment, properties.$raw_user_agent,
       properties.suite_id, properties.renderer_version,
       properties.animal_volume, properties.landscape_volume, properties.results
from events
where event = 'scene_benchmark_suite' and timestamp > now() - interval 7 day
order by timestamp desc limit 10
```

Each result identifies the story (`scene`), fixed canvas `height`, episode count (`total`) and `part`. Look for `arrive`, `step1`, `step2`, `step3`, `settle`, `sleep` and `scroll`. Compare `step2` with the older single-step suite on the same device and sound mix. The demo includes the quiet end of the step without video load. For the resolutions a child actually saw, use [interlude resolution](#interlude-resolution).

- `measured_fps` and `longest_ms` cover the whole part. `motion_fps`, `p95_ms` and `p99_ms` exclude the opening as in the player. Settling and sleep have no opening exclusion. Sleep counts paints, deliberately spaced at least 45 ms apart.
- `setup_ms` measures preparation before playback. `first_frame_ms` measures the first interval. Neither measures when the TV presented the opening picture.
- `longest_at_ms` gives the start of the longest interval. Zero means the first tick. Check `motion_longest_ms` and `motion_longest_at_ms` for hitches hidden by a slow opening.
- Inspect `actions` within each part to separate a hold, movement and reaction or distinguish breathing from the peek. Each gives FPS, p95 and the longest gap. All offsets are milliseconds from the start of the **part**. An interval belongs to the action where it began.
