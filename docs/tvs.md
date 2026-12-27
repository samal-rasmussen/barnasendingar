# The TVs

The two TVs the app runs on, and what is known about each. Read this before changing video, fullscreen, sound or key handling.

Only the user can try a change on a TV. `AGENTS.md` says how that goes, and [`error-reports.md`](error-reports.md) how to see what went wrong there.

## The LG

The target: an old LG smart TV whose browser behaves like Chrome 38. [`chrome38-features.md`](chrome38-features.md) lists what that browser supports.

What the code does differently because of it:

- `play()` and the fullscreen calls return nothing there, not a promise, so a refused fullscreen request only shows as an error event (`public/components/player/`).
- It never fires `unhandledrejection`, so failed promises that nothing handles go unreported.
- Its own scripts often throw `Script error.`, which the error reporter keeps as a breadcrumb only.
- It can't close an `AudioContext`, and a page can only have six, so `public/core/sleep-sound.js` keeps one and reuses it.

Apart from the `Script error.` reports, these follow from the browser's age. The code is written for them, but they have not been confirmed on the TV itself.

### Untested on the LG

Most testing on a real TV has been done on the Samsung. According to the status notes at the top of [`tv-time-limit-plan.md`](tv-time-limit-plan.md) and [`component-cleanup-plan.md`](component-cleanup-plan.md), these have not been tried on the LG:

- Everything of the time limit: fullscreen with a scene over the video, how smoothly the scenes move, the number keys on the parents page, and sound that nobody pressed a button for.
- Whether episodes still play after the first sleep, which leaves an audio context open there.
- The player and the boot screens as the component cleanup left them.

Update this list and those notes when the user has tested there.

## The Samsung

Tizen 5.5, a browser built on Chrome 94, 1920 by 1080. It runs modern code, so it says nothing about Chrome 38 compatibility, but it has quirks of its own. The code works around each of them, and new code must not bring them back.

| Quirk                                                                                                         | What follows from it                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A sound played while an episode is loaded and waiting leaves that episode's position stuck at 0.              | Nothing may make sound while an episode loads. The scenes between episodes are silent, and the sleep sounds exist only once the animal is asleep (`public/core/sleep-sound.js`). |
| It refuses the fullscreen request made when the episode page renders, every time.                             | The player asks again once the stream is ready, which is granted. The page marks its own request as expected to be refused, so it isn't reported (`public/pages/episode/`).      |
| It fires `ended` when playback fails.                                                                         | The player ignores an `ended` that comes after an error or well before the duration. Otherwise it would skip episode after episode.                                              |
| It runs out of buffer space with hls.js's default buffer sizes (`bufferFullError`), and then fails to decode. | The player caps the buffer.                                                                                                                                                      |
| It leaves the native video controls showing after moving on to the next source.                               | In fullscreen the player hides and shows the controls itself.                                                                                                                    |
| Its remote has no number keys, and OK with the pointer showing is a click, not a key press.                   | Everything must be reachable with on-screen buttons, and nothing may depend on a key press alone.                                                                                |
| It shows a pointer.                                                                                           | The pointer stays visible over anything that doesn't set `cursor: none`.                                                                                                         |
