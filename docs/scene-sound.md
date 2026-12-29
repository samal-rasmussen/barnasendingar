# Sound for the interludes

A child should hear the one action that changes the count. A second pop in the background can imply that another bubble has gone. The picture still has to tell the whole story with the TV muted.

The landscapes give the action a place. Grass and a stream belong behind the hare, close water behind the seal, distant breakers beneath the cliff. The animal can answer with a gesture or a voice. The collie greets the flock once, then works quietly. The last ewe bleats as she looks back. [Fulmars are usually quiet at sea](https://blog.allaboutbirds.org/guide/Northern_Fulmar/sounds), so the rush of foam carries the excitement of the near miss.

The [demo](scene-animation.md#the-demo) runs continuously. At home a child hears short stretches **many minutes apart**. A distinctive call at the start of every stretch can become an accidental signal. At normal programme volume the change to sleep should feel gentle. The family wanted slow breathing with a little whistle, a quiet night sound and no snoring.

## What the demo can tell you

**Ljóð** separates **Dýr** (animal) and **Umhvørvi** (surroundings). Zero either to hear the other. **Ljóðmerki** shows the character cues. **Vís stigið aftur** repeats the current stretch. Slow motion spaces the cues out while each effect retains its pitch and duration. Volume, speed and mute can persist across visits.

A late cue that sounds clear in the demo can disappear on the TV. When an episode is waiting, the mix fades near the end of the interlude so [the Samsung can load video](tvs.md#samsung). The demo skips that fade. The final step has no episode waiting, so its sound can carry into the first breath.

## Timing and TV constraints

- [Character cues](../public/components/scene/sounds.js) and the animation share movement times. Only playback triggers cues. Scrubbing to a pose or finishing a download mustn’t play its sound. A slow frame mustn’t replay a backlog. Missing or blocked audio must leave movement, the countdown and playback intact.
- [Ambience](../public/components/scene/ambience.js) overlaps recordings at their playback rates. The loop timings depend on the clips’ lengths and fades. [Sleep sound](../public/core/sleep-sound.js) follows the visible breaths.
- [Web Audio](../public/core/audio.js) gives recordings and synthesis a shared output that can be disconnected before video loads. PixiJS 4.8.9 has no built-in player. The [Pixi Sound plugin evaluated here](https://github.com/pixijs/sound/blob/v2.1.5/src/SoundLibrary.ts) opens [its own context](https://github.com/pixijs/sound/blob/v2.1.5/src/webaudio/WebAudioContext.ts) and expects a `state` property that [Chrome 38](chrome38-features.md) can lack.

## Recording credits

The [committed clips](../public/assets/sounds/) are the edited versions, mono at 24 kHz. Short effects are PCM WAV and longer backgrounds are MP3. The app serves them locally. Keep source and licence information here for recordings, and identify generated sounds separately.

### Freesound · [CC0](https://creativecommons.org/publicdomain/zero/1.0/)

| File                    | Source                                                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `lamb.wav`, `birds.wav` | [Lamb and Mother](https://freesound.org/people/swiftoid/sounds/182509/) by swiftoid, the lamb call and the distant birds before it |
| `grass.wav`             | [Foley Footsteps Grass](https://freesound.org/people/FoleyMakers/sounds/800337/) by FoleyMakers                                    |
| `wing.wav`              | [Small Bird Flying](https://freesound.org/people/XfiXy8/sounds/467294/) by Peter Brucker (XfiXy8), performed with a towel          |
| `wool.wav`              | [Clothing Ruffle 03-1](https://freesound.org/people/WhiteFire43/sounds/641381/) by WhiteFire43                                     |
| `pop.wav`               | [Mouth Pop](https://freesound.org/people/qubodup/sounds/188797/) by qubodup                                                        |
| `sea.mp3`               | [Gentle small waves lapping on shore](https://freesound.org/people/Alex_hears_things/sounds/352356/) by Alex_hears_things          |
| `stream.mp3`            | [Small stream in Hvalvík](https://freesound.org/people/davidkrilamhauge/sounds/826152/) by davidkrilamhauge                        |
| `breeze.mp3`            | [Light breeze through grass](https://freesound.org/people/kyles/sounds/454359/) by kyles                                           |

### OpenAI Sound

These effects were generated for the cartoons. The calls are character performances and aren’t suitable for species identification.

| Layer             | Files                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------- |
| Voices and breath | `woof.wav`, `pant.wav`, `ewe.wav`, `coo.wav`, `huff.wav`, `sniff.wav`, `purr.wav`, `peep.wav` |
| Movement          | `chime.wav`, `paw.wav`, `rustle.wav`, `flutter.wav`, `nest.wav`                               |
| Water and food    | `splash.wav`, `bubbles.wav`, `breaker.wav`, `gulp.wav`                                        |
| Landscape         | `pasture.mp3`, `inlet.mp3`, `swells.mp3`, `gulls.wav`                                         |
