# The household’s TVs

The LG sets the compatibility baseline. Most observations come from the Samsung. Keep real device findings here so a future change doesn’t undo a workaround that looks unnecessary on a laptop.

## Samsung

Tizen 5.5, Chrome 94, 1920 × 1080.

**A waiting episode can get stuck at zero.** A tone played while video was loaded and waiting left playback frozen. The [episode page](../public/pages/episode/episode.js) unloads the old stream for the interlude. The [scene](../public/components/scene/scene.js) fades and disconnects its audio output before signalling that the next stream can load. The picture stays up for a quiet interval to allow buffering. Playback starts when the overlay leaves. The [demo](scene-animation.md#the-demo) has no video and cannot establish that this works.

**The fullscreen element matters.** A fullscreen video hides the animal. The player container can show both and stays mounted across autoplay, when there’s no fresh user gesture. The first fullscreen request is made during the opening gesture for browsers that require one. Samsung refused it every time but accepted a second request once the stream was ready. Only the first refusal is expected. See [fullscreen handling](../public/components/player/fullscreen.js).

| Other observations                                                                 | What depends on them                                                                                                                                             |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Playback failures can fire `ended`.                                                | [Stream handling](../public/components/player/stream.js) rejects failed or implausibly early endings. Otherwise a failure could skip a whole show.               |
| Default hls.js buffers filled up (`bufferFullError`), followed by decode failures. | The player caps buffering.                                                                                                                                       |
| Native controls remained visible after switching sources.                          | The fullscreen player manages their visibility.                                                                                                                  |
| No number keys. With the pointer visible, OK fires a click.                        | Keep on-screen digits and click activation. A coarse pointer alone doesn’t establish touch input. The pointer remains visible unless hidden with `cursor: none`. |

The original limited trips, including a long trip, sleep sounds and dimming, worked here. That test predates sound throughout the interludes. In the lamb comparison, 1080p stuttered and 720p looked smooth. Six later reports from two trips at 540p showed 44–50 fps. The viewer found them smooth even though the first controller rated three uneven. Compare [reports](error-reports.md#interlude-resolution) within a renderer version.

The 29 December 2026 [demo suite](error-reports.md#demo-benchmarks) recorded 39 fps in motion for the collie and 40 for the fulmar at 1080p. Their longest intervals were 320 and 236 ms. The later full run that day put the longest gap on the first tick for all 105 fresh stages. No 1080p motion gap exceeded 74 ms, but the collie’s thirteen-episode test averaged 30 fps even at rest. Compare fresh arrivals, later steps and long trips separately when checking the effects of reusing scenery and stationary rows.

## LG

The built-in browser has reported opaque `Script error.` messages. These stay in breadcrumbs. Other limitations are inferred from [Chrome 38](chrome38-features.md). The Chrome 38 comparison ran on Browserling, so it did not exercise this TV’s hardware.

- Playback and fullscreen calls may return no promise. Refusals can surface only as events. Unhandled promise rejections can go unreported.
- A page can run out of audio contexts after six creations because this browser lacks `close()`. [The audio layer](../public/core/audio.js) can disconnect the output and reuse the context.

The current boot and retry screens, fullscreen player and viewing limits still lack confirmation here. In particular, container fullscreen, quality changes, remote digits, animation smoothness, automatic sound and subsequent playback with a silent context open need real-device evidence.

## Still to verify on both

For the current sound handoff, a **two-episode trip in fullscreen** exercises both arrival and the step between programmes. Listen for both interludes. Both episodes should advance past zero, with no sound or picture starting behind the animal and no long wait after it. At bedtime, movement gives way to breathing. After three minutes the sound fades and the picture dims. Back should reveal the same sleeper with access to **Foreldur**.

[Reports](error-reports.md) can reveal errors and uneven frame timing. Only the viewer can judge the pause before playback and the balance between the cartoons and programme volume.
