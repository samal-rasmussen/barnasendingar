# Testing

Choose the lowest tier that can demonstrate the behaviour. A limit calculation, selecting a limit with OK and actually stopping playback after two episodes have different failure modes.

| Question                            | Example and setup                                                                                                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Does the episode fit?               | [Unit](../tests/unit/limit.test.ts) · [loadRuntime](../tests/unit/runtime.ts) starts a fresh sandbox with `core/app.js`, then loads the named scripts in order. `plain()` copies JSON values across that boundary. |
| Does the control report the choice? | [Component](../tests/component/limit-select.spec.ts) · [loadComponents](../tests/component/mount.ts) loads the requested folders in site order on a blank page with `#root`. Include their component dependencies. |
| Does the trip end as promised?      | [End to end](../tests/e2e/limit.spec.ts) · Import `test` and `expect` from [the app fixture](../tests/e2e/app.ts). This is also where pages and return focus are exercised.                                        |

## What the browser simulates

The E2E fixture substitutes [a small catalogue](../tests/fixtures/shows.json), serves a [fake HLS master playlist](../tests/fixtures/hls.ts) and blocks other outside requests. The quality choices prove the manifest loaded. **No video segments play.** Check `playlistRequests` for the source. Keep broadcast and media IDs distinct so a mix-up is visible.

The [fixture helpers](../tests/e2e/app.ts) that change startup run before `page.goto()`. For example, `setLimit` seeds storage only once so reloads reveal what the app actually saved. By default scenes run at 100× with the puffin preferred. `endVideo` waits for the interlude to disappear before dispatching `ended`. See `playPart` in [the limit tests](../tests/e2e/limit.spec.ts) for playback time and seeks.

For the remote, verify initial focus before using `page.keyboard.press('Enter')`. A locator’s `press()` focuses its target for you, masking a broken starting point. Desktop Chromium can’t reproduce the [TV quirks](tvs.md).

## Which clock matters

- [pauseClock](../tests/fixtures/clock.ts) stops JS timers and animation frames near January 1970. CSS still runs in real time. Advance past any interlude before waiting for `endVideo`.
- A trip seeded with Node’s `Date.now()` would be in the future on that clock, exercising the clock rollback rule. The [wake-up tests](../tests/e2e/limit.spec.ts) use `page.clock.install()` and `fastForward()` for the two-hour rest.
- For a [scene](../tests/component/scene.spec.ts), `seek(ms)` addresses the whole trip. `draw({ done: 1, action: 'step', time: 500 })` shows the second movement 500 ms after its hold. Both are silent. Playback tests exercise breathing, sound and dimming.

## Running a focused case

```sh
node --test tests/unit/limit.test.ts
node --run test:component -- tests/component/scene.spec.ts
node --run test:e2e -- tests/e2e/demo.spec.ts --trace=on
```

Playwright runs in parallel on its own port. Traces are opt-in locally and retained on failure under CI. See [project checks](../AGENTS.md#changing-the-site).
