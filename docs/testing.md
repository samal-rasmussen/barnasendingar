# Writing tests

**What plausible mistake would make this test fail?** Name the behaviour in the test title. Find the nearest test for that behaviour and read its setup before adding another one.

## Choose the lowest tier that can catch the mistake

Consider a change to the parents' limit. Each tier answers a different question. Add a test where the answer could change.

| Question                                                                         | Where to start                                                                     | How to set it up                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does leaving halfway through an episode count towards the limit?                 | [Unit](../tests/unit/limit.test.ts) · `tests/unit/*.test.ts`                       | Use `node:test` and `node:assert/strict`. [`loadRuntime()`](../tests/unit/runtime.ts) loads `core/app.js` first, then the scripts you list in order. Pass a fake clock or storage as globals.                                                 |
| Does pressing 12 report the choice while leaving the current option lit?         | [Component](../tests/component/limit-select.spec.ts) · `tests/component/*.spec.ts` | Import `test` and `expect` from `@playwright/test`. Pass the component and its dependencies to [`loadComponents()`](../tests/component/mount.ts) by folder name. Create the component in `page.evaluate()` and append its element to `#root`. |
| Does choosing two episodes on the parents page actually stop playback after two? | [E2E](../tests/e2e/parents.spec.ts) · `tests/e2e/*.spec.ts`                        | Import `test` and `expect` from [`./app.ts`](../tests/e2e/app.ts). Use the app's controls and check the resulting page, focus and playback requests.                                                                                          |

Test pages end to end. Exercise CSS-only components where they appear. For a new static rule, include a failing example and the closest allowed case, as in [the ESLint rule tests](../tests/unit/eslint-rules.test.ts).

## Make a wrong result easy to see

Choose an observation that would survive a rewrite. For the lamb's jump, measure whether the hooves clear the wall. Leave the exact joint angles and textures free to change.

- **Give competing answers different values.** Keep `id` and `mediaId` distinct in the [fixture catalogue](../tests/fixtures/shows.json). Otherwise a player using the wrong field still requests the expected playlist. For [return focus](../tests/e2e/focus.spec.ts), leave the first episode unwatched and advance from the second to the third. Now fallback focus would land on the wrong tile.
- **Keep the expectation independent.** Give each unit test fresh mutable data. Check [catalogue order](../tests/unit/data.test.ts) against explicit titles. Comparing the result to the input array can pass even if the app reverses it in place. Use `plain()` for JSON-compatible values crossing the sandbox boundary.
- **Show the transition.** In the [demo](../tests/e2e/demo.spec.ts), let the last step finish before going back to it. Check that the sleep caption disappears and the completed steps go from 12 to 11. Checking for 11 twice would pass with a broken button.
- **Prove the trigger happened.** Before checking that the error overlay stayed hidden, [wait for the error](../tests/e2e/errors.spec.ts). For cleanup, show that a callback fires, destroy the component, repeat the action and check the count stayed put. Keep duplicates when counting calls.
- **Test the remote's starting point.** Find a control by role and Faroese name. To test OK from initial focus, assert `toBeFocused()` and use `page.keyboard.press('Enter')`. Calling `locator.press()` would focus the target for you.

## Control the browser and the clock

Call [the E2E setup helpers](../tests/e2e/app.ts) before `page.goto()`. Use `setLimit(page, limit)` to seed storage once so a reload can reveal what the app saved. With `{ failWrites: true }` as the third argument, check the attempted write as well as the fallback. Use `withoutFullscreen(page)` when you need the controls around the player. Leave fullscreen enabled when testing the handoff.

The E2E fixture blocks outside requests and serves a [fake HLS master playlist](../tests/fixtures/hls.ts). The 360p and 720p options show that the manifest loaded. No video segments play. Inspect `playlistRequests` for the requested source. Use `endVideo(page)` to finish an episode. For elapsed playback or a seek, see the local `playPart()` helper in [limit.spec.ts](../tests/e2e/limit.spec.ts).

Prefer a locator assertion or `expect.poll()` over a fixed delay. For a timed transition, choose the clock that drives it.

- **JS timers and frames.** Call [`pauseClock(page)`](../tests/fixtures/clock.ts) before starting the action. Advance with `page.clock.runFor(ms)`. E2E scenes run at 100× by default. Advance past the interlude before calling `endVideo(page)`, which waits for the scene to leave.
- **Stored timestamps.** For the two-hour rest, use `page.clock.install()` and `fastForward()` as in [the wake-up tests](../tests/e2e/limit.spec.ts). The paused clock starts near 1970, so a trip seeded with Node's `Date.now()` would exercise the clock-going-backwards rule.
- **PixiJS scenes.** Use `scene.seek(ms)` to inspect a still or `scene.draw(frame)` to check a particular action, as in the [contact tests](../tests/component/scene.spec.ts). Advance the page clock to test breathing, sound and dimming. All three follow the same player clock. CSS animations elsewhere continue in real time. Review rhythm [at normal speed](scene-animation.md#review-adjust-replay). Check [TV quirks](tvs.md) for what Chromium cannot establish.

## Keep the suite quick to run and easy to diagnose

Each Playwright test sets up a fresh page. Combine assertions along one natural sequence, as in [loading and clearing quality levels](../tests/component/quality-select.spec.ts). Split scenarios that need different starting states or would hide independent failures. Keep tests independent under [parallel execution](../playwright.config.ts).

Run the narrowest useful check while editing. For a regression, confirm the test fails for the intended reason before the fix when possible.

```sh
node --test tests/unit/data.test.ts
node --run test:component -- tests/component/scene.spec.ts -g 'one at a time'
node --run test:e2e -- tests/e2e/demo.spec.ts --trace=on
```

CI keeps traces for failures. Local tracing is opt-in. For intermittent failures, repeat the focused Playwright case with `--repeat-each=5`. Look for two ways to trigger the same event. For example, the [player overlay test](../tests/component/player.spec.ts) disables autoplay so only the simulated remote can trigger play. Finish with the [full project checks](../AGENTS.md#changing-the-site).
