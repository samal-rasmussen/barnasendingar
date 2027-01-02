# Testing

Choose the lowest tier that can demonstrate the behaviour. A limit calculation, selecting a limit with OK and actually stopping playback after two episodes have different failure modes.

| Question                            | Example and setup                                                                                                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Does the episode fit?               | [Unit](../tests/unit/limit.test.ts) · [loadRuntime](../tests/unit/runtime.ts) starts a fresh sandbox with `core/app.js`, then loads the named scripts in order. `plain()` copies JSON values across that boundary. |
| Does the control report the choice? | [Component](../tests/component/limit-select.spec.ts) · [loadComponents](../tests/component/mount.ts) loads the requested folders in site order on a blank page with `#root`. Include their component dependencies. |
| Does the trip end as promised?      | [End to end](../tests/e2e/limit.spec.ts) · Import `test` and `expect` from [the app fixture](../tests/e2e/app.ts). This is also where pages and return focus are exercised.                                        |

## Which tests stay

Most tests should be temporary. Write one to prove the change works, run it, show the result and delete it before handing over. Name the file `*.temp.test.ts` or `*.temp.spec.ts` beside the permanent tests of its tier. The usual commands run it, and Git ignores it, so one left behind cannot be committed. That covers drawing details, layout, the demo’s controls and other behaviour that is easy to see and cheap to fix. The suite once pinned the puffin’s pupil and the lamb’s bell. Those tests cost more to run and keep than the mistakes they would have caught.

A permanent test has to earn every future run. Keep one only when all of these hold:

- **The household relies on the behaviour.** The trip ends when promised and stays ended. Episodes play and move on. The parents’ lock holds. Every page works with the remote alone. A saved setting or history survives.
- **A break would go unnoticed.** Nobody would see it while developing on a desktop, or it only shows on the TV, after a reload, when storage fails or at bedtime.
- **It states a rule, not the implementation.** It would survive a rewrite of the code underneath, and fails if the rule is broken. Break the rule once to see it fail.
- **Nothing cheaper already shows it.** Use the lowest tier that can, and extend an existing workflow before adding a page load.
- **It is steady.** It passes alone, in the full run and on a busy machine.

When unsure, keep the test temporary and say what it showed.

## What the browser simulates

The E2E fixture substitutes [a small catalogue](../tests/fixtures/shows.json), serves a [fake HLS master playlist](../tests/fixtures/hls.ts) and blocks other outside requests. The quality choices prove the manifest loaded. **No video segments play.** Check `playlistRequests` for the source. Keep broadcast and media IDs distinct so a mix-up is visible.

The [fixture helpers](../tests/e2e/app.ts) that change startup run before `page.goto()`. For example, `setLimit` seeds storage only once so reloads reveal what the app actually saved. By default scenes run at 100× with the puffin preferred. `endVideo` waits for the interlude to disappear before dispatching `ended`. See `playPart` in [the limit tests](../tests/e2e/limit.spec.ts) for playback time and seeks.

For the remote, verify initial focus before using `page.keyboard.press('Enter')`. A locator’s `press()` focuses its target for you, masking a broken starting point. Desktop Chromium can’t reproduce the [TV quirks](tvs.md).

## Which clock matters

- [pauseClock](../tests/fixtures/clock.ts) stops JS timers and animation frames near January 1970. CSS still runs in real time. Advance past any interlude before waiting for `endVideo`.
- A trip seeded with Node’s `Date.now()` would be in the future on that clock, exercising the clock rollback rule. The [wake-up tests](../tests/e2e/limit.spec.ts) use `page.clock.install()` and `fastForward()` for the two-hour rest.
- For a [scene](../tests/component/scene.spec.ts), `seek(ms)` addresses the whole trip. `draw({ done: 1, action: 'step', time: 500 })` shows the second movement 500 ms after its hold. Both are silent. Playback tests exercise breathing, sound and dimming.
- `fastForward()` paints one frame and fires each due timer once. `runFor()` paints every frame on the way, which a test of a caption or a count rarely needs. A scene that is on screen only briefly is easier to catch on a paused clock than by slowing the scenes down.
- Downloads arrive in real time, but PixiJS hands each recording over from a timer. On a paused clock, [keep advancing while waiting for them](../tests/component/scene-sound.spec.ts). A single advance passed alone and failed when the machine was busy.

## What a test costs

Opening a page is the expensive step, and the one that slows down when workers compete. Loading the app takes about 55 ms on an idle machine, but a quarter of a second of processor time across the browser’s processes, Playwright and the server. Four loads at once took 190 ms each, so page loads gain almost nothing from running in parallel. A fresh context adds about 35 ms. Clicks, waits and `evaluate()` barely notice the other workers. Extending a workflow is therefore cheaper than starting a new test for its next step. Workers beyond the default four gained less than a second.

The fixture’s routes make Chromium pause every request, the local ones too. Without them a load took 38 ms instead of 52, but the fake playlists depend on them. When timing pages outside the fixture, block outside requests some other way. The start page otherwise fetches every thumbnail from KVF.

- Most component files open one page for the whole file with [sharedPage](../tests/component/mount.ts). Between tests it empties `#root` and puts back every function and setting under `BS`, so a test can still replace them. A test that changes a browser prototype, intercepts requests or adds scripts needs a page of its own, like [the player tests](../tests/component/player.spec.ts). After a failure the rest of the file gets a new page.
- [Scene tests](../tests/component/scene.spec.ts) paint at 540p unless the size is the subject. Joints are measured in stage units, which are the same at any size.
- [The benchmark test](../tests/e2e/demo.spec.ts) runs two of the seven stories. Every stage costs clock round trips, and the scene tests already play each story.

`--workers=1 --reporter=list` shows what each test costs without competition.

## Running a focused case

```sh
node --test tests/unit/limit.test.ts
node --run test:component -- tests/component/scene.spec.ts
node --run test:e2e -- tests/e2e/demo.spec.ts --trace=on
```

Playwright runs in parallel on its own port. Traces are opt-in locally and retained on failure under CI. See [project checks](../AGENTS.md#changing-the-site).
