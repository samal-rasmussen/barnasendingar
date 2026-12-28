# Animating the interludes

A child across the room should see what the animal is trying to do, how much is left and when it is time to sleep. Watch the current scene at normal speed in [the demo](http://localhost:4387/#/demo) first. Capture the moment you want to improve so you can compare it after the change.

## Make one step easy to read

One episode advances the trip by one visible step. Choose the moment that proves it happened. Draw the poses immediately before, at and after that moment. Check their silhouettes at small size before adding detail.

| Scene  | What sells the action                                                                                                                             | Story                                               |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Puffin | A burst of wingbeats, a glide, then feet reaching out and wings braking before touchdown. The chick reacts while the parent is still approaching. | [flying.js](../public/components/scene/flying.js)   |
| Fish   | The bird leans in and opens its bill. The fish follows the moving mouth nose first. The gulp and satisfied look come after contact.               | [eating.js](../public/components/scene/eating.js)   |
| Lamb   | The hooves stay planted through the crouch. The forelegs reach over the wall, the hind legs trail, and the body absorbs the landing.              | [jumping.js](../public/components/scene/jumping.js) |

Give the body weight before animating the details. Vary the spacing of poses so takeoff feels quick and the animal hangs briefly at the top of a leap. Let the scarf, ears or catch follow the body slightly late. Give the animal time to react and become still. If everything moves together, try delaying one part or holding a pose before adding more motion.

## Stage the picture

Use rounded silhouettes, flat areas of colour and a few high-contrast details around the eyes, mouth and point of contact. Keep the remaining walls, fish or islets easy to count. If a background detail competes with the action, simplify it or move it.

For a new location, look at photographs of the Faroese landscape from the intended viewpoint. In this south-facing view the sun moves right as it sets. Grass slopes broken by long basalt ledges rise behind the cove. Small houses of mixed colours climb the slope. The foreground has yellow buttercups, low white daisies and broad-leaved marsh marigolds. Keep grazed slopes sparse. Pick the cues that make the place recognisable at TV size.

**When scale feels wrong, check the ground first.** The lamb looked enormous because its hooves and the cottage door shared a baseline. Putting the cottage uphill and the lamb downhill kept its face large and the door visible. Move the animal and home with the same camera through the bedtime zoom. Leave the distant hills still. Check the moon, sleep letters, caption and face together.

## Change the right layer

All these files live in [the scene folder](../public/components/scene/). Each drawing has its own HTML template and matching script. Keep the layer that a CSS loop moves separate from the layer that the script moves.

| Change                                        | Start here                                                                                                               |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Sky, mountains, sea, village or shared meadow | [landscape.html](../public/components/scene/landscape.html) and [landscape.js](../public/components/scene/landscape.js)  |
| Joints, facial expressions or contact points  | [puffin.js](../public/components/scene/puffin.js) or [lamb.js](../public/components/scene/lamb.js) and the matching HTML |
| Acting, props, home or bedtime framing        | The story in the table above and its matching HTML                                                                       |
| Step spacing, scrolling or size on long trips | [journey.js](../public/components/scene/journey.js)                                                                      |
| Easing, curves or transforms                  | [motion.js](../public/components/scene/motion.js)                                                                        |
| Trip time, action boundaries or pauses        | [timeline.js](../public/components/scene/timeline.js)                                                                    |
| Playback, camera or cleanup                   | [scene.js](../public/components/scene/scene.js) and [scene.html](../public/components/scene/scene.html)                  |

**Place the character.** The rig takes one complete pose. Put the joint at the origin of its drawing. Use the rig's attachment points for contact, as the fish uses `puffin.bill()`. Compute these from the pose so playback never has to measure the DOM. For a scrolling journey, calculate the movement in the world and use `way.toStage` once to place it on the 960 × 540 stage. The bedtime camera keeps `anchorX` fixed and moves `ground` to `screenY` at the chosen scale.

**Time the action.** A story supplies `timing` in milliseconds. Each entrance and step opens with 1.5 seconds of scenery and ambience before the story begins. A step then has a hold, the action and a reaction (`home` replaces `rest` on the last step). Between episodes the timeline holds the finished reaction for another 2.5 seconds so the child can count what remains. Name the important moments in the action and use the same times in `beats` for the demo. Use `between` for start and end times, `part` for a start and length, `pulse` for a gesture that returns and `ease` for a slow start and finish. Derive variations from the step number so replay gives the same performance.

**Allow seeking in either direction.** On entering an action or changing the count, `place(done)` restores the layout, expression and props. Within an action, draw each frame from its time alone. The last pose of `step` should agree with `place(done + 1)`. The end of `settle` should match opening asleep. Check both paths when changing lights, props or camera position.

Animate transform and opacity only. The [Chrome 38 scan](chrome38-features.md#how-this-is-checked) compares prefixed and standard keyframes. Review scripted movement yourself. Keep interludes silent while video loads. See [TV quirks](tvs.md) before changing sound or playback.

## Give the action a sound

Time the sound to the gesture that causes it. Give each step one clear contact, leave air around it and make bedtime quieter than the journey. The chick calls into the pause between wingbeats. The lamb lands with a hoof and then a softer thump as its knees bend. The fish reaches the bill before the gulp. Reserve small reactions for steps where the picture supports them.

- Put the cue next to the acting in the story's `cues`. Use `add(time, name, volume, pitch)` with the same movement times as the drawing. The last two values are optional multipliers. Reaction times continue past the movement into the rest. Condition them on the same step as the visible reaction.
- [sounds.js](../public/components/scene/sounds.js) places the cues on the trip timeline and combines short recordings with shaped noise and pitch changes. [ambience.js](../public/components/scene/ambience.js) runs the wind and water on the audio clock. [sleep-sound.js](../public/core/sleep-sound.js) follows the visible breaths. [audio.js](../public/core/audio.js) owns the shared output, buffer cache and older browser fallbacks.
- Keep the drawing silent. Seeking, stepping through frames and restoring a pose must never trigger a cue. A slow frame must neither duplicate a cue nor play a backlog. A missing recording or blocked audio must leave the animation and episode callbacks working.
- On the episode page, the scene fades and disconnects its output before calling `onQuiet` to load the video. Keep the landscape audible through the reaction. The fade takes the penultimate second and the last second is quiet for buffering. Check late cues against the fade. The final step has no waiting episode and can keep its output into bedtime. See [the Samsung playback issue](tvs.md#the-samsung).

In the demo, open **Ljóð**. Its panel lies over the bottom edge of the picture and stays open while you listen. Set **Dýr** or **Umhvørvi** to zero to hear the other layer. **Ljóðmerki** marks the character cues on the timeline. Select a moment and press **Vís stigið aftur**, the round arrow beside play, twice to hear the same step twice. Slow motion spreads out the cues and preserves the pitch and length of each effect. Check the mix at ordinary speed and programme volume, including the transition to the first breath. Use a real trip to test the silent handoff.

### Recordings

These [CC0](https://creativecommons.org/publicdomain/zero/1.0/) recordings from Freesound are edited locally for the scenes. The [sound files](../public/assets/sounds/) are trimmed, filtered and faded mono excerpts at 24 kHz. The short effects are PCM WAVs. The longer beds are MP3s. The app never contacts Freesound.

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

## Review, adjust, replay

Use `node --run serve` and open `#/demo` while the app is awake. No limit is needed. The trip plays from the beginning. Choose the scene and the number of episodes at the left of the bar. The timeline numbers each step. Pick the checks affected by the change.

| Demo setting               | What to inspect                                                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 partar                   | Watch the whole sequence at normal speed. Can you follow the action and count each step without reading a caption?                                         |
| 1 and 12 partar            | Play from the last step's first moment. Compare the longest and tightest jumps, landing, zoom and final framing. Check the sleeping pose again via Sovnað. |
| 6 and 7 partar · Fiskarnir | Check the change to two rows, including clearance above the flowers.                                                                                       |
| 13 or 14 partar            | Watch the first steps for scrolling and the moment home comes into view.                                                                                   |

For a missed contact, choose a numbered moment under **Vel løtu**. Try **Lambið → 2 · Yvir garðinum**. Step either way in 1/60 s increments. **Hjálparlinjur** shows the ground, blue pivots and red contact points. Drag the timeline or press OK on it and use left and right to move by a second. Press OK again to leave it. Play at quarter or half speed, then check the rhythm at normal speed.

The address names the frame: the scene, the number of episodes and the time of the last pause, as in `#/demo?scene=lamb&total=3&time=23662`. Reload after a change to see the same frame again, or open such an address to screenshot a moment. The dock stays as you set it up, on this device and for every frame: speed, guides, cue marks, the sound panel and its mix.

In a component test, `scene.seek(ms)` pauses at a time in the whole trip. For an action alone, `scene.draw({ done: 1, action: 'step', time: 1862 })` draws the second jump 1862 ms into its movement, after the hold. Both stop sound and freeze independent CSS loops where they are. Disable those loops when comparing two scripted poses. See [scene.spec.ts](../tests/component/scene.spec.ts).

Test observable behaviour such as clearing a wall or reaching the bill. Keep the exact angles and timing free to change. Follow [the project checks and handoff](../AGENTS.md#changing-the-site), including keyboard use, console checks and screenshots. The demo cannot verify fullscreen video handoff or smoothness on a real TV.

## Compare the lamb renderers

Open [the lamb experiment](http://localhost:4387/#/demo/lamb) while the app is awake, or choose **Lambið · Teknihættir** under **Søga** in the demo. No limit is needed. It opens **PixiJS · Nýtt lamb** at 1280 × 720. This prototype uses the PixiJS Canvas renderer. The lamb watches the butterfly, jumps the wall and lets the butterfly land on its nose. Try [the jump](http://localhost:4387/#/demo/lamb?renderer=rig&height=720&time=5200) and [the close-up](http://localhost:4387/#/demo/lamb?renderer=rig&height=720&time=9850). Episode playback stays unchanged.

**Canvas 2D**, **PixiJS Canvas** and **PixiJS WebGL** all draw the earlier experimental jump. **HTML/SVG** plays the second jump from the regular three-episode lamb trip, including its own scenery, timing and sounds. All clips last 10.5 seconds. The regular jump omits the final 1.2 seconds of waiting. Use this baseline to compare the two animations as a whole. Only the three modes drawing the earlier jump isolate the cost of the renderer.

On Vercel, the automatic suite sends [benchmark results to PostHog](error-reports.md#lamb-benchmark-results) in one event when the suite finishes or you stop it early. If the upload fails, choose **Send aftur** before leaving or starting a new suite. Manual runs and localhost stay local.

1. Press **Royn allar** to start a fresh comparison. The three earlier modes play at 540p, 720p and 1080p, followed by one HTML/SVG run and the new lamb at all three sizes. Every run uses the current sound setting. HTML/SVG scales directly to the available space, so its row shows the fitted picture size in CSS pixels. Allow about 137 seconds plus setup. **Steðga royndini** stops early. Either way the page restores the original frame, paused, and shows all thirteen rows. The last three rows show the new lamb. **Ótøkt** means the renderer failed or lost its context. A dash means the run did not finish.
2. **Samanber** hides or reopens the results. Before the first automatic run it shows the selected Canvas resolution alongside HTML/SVG. Each complete manual run updates its own row. Manual playback falls back to Canvas 2D if the selected renderer is unavailable. Results last until you leave the page or start another suite.
3. Try **Spæl aftur** with the drawings and textures already loaded. Repeat at **1280 × 720** or **1920 × 1080**. Use the same sound setting across runs. **Tendra ljóðið** enables the meadow sounds and the lamb's cues.
4. To inspect a pose, choose **Vel løtu** and switch renderers while paused. On the timeline press OK, move left or right in 100 ms steps and press OK again. The address holds the renderer, Canvas height when applicable and paused time, as in [the peak of the jump](http://localhost:4387/#/demo/lamb?renderer=canvas&height=720&time=5200). In picture-only mode OK brings the controls back.

**Fyrsta mynd** measures setup through submission of the first frame after selecting a renderer or resolution. It excludes loading the optional Pixi script and stays the same on replay. **Fyrstu 2 s** and **Lopið** give frame rates for the opening and the jump from takeoff to landing (4.35–6.05 seconds for Canvas and 3.654–4.870 seconds for HTML/SVG). **Longsti steðgur** and **Yvir 33 ms** give the longest interval and the percentage above 33 ms across the run. The clock measures JavaScript frame intervals. It cannot tell when a frame reached the panel. Compare on the TV itself.

[The player](../public/components/scene/leap.js) drives all stories with one clock. For HTML/SVG it uses the [regular scene](../public/components/scene/scene.js) and its sound cues. [The meadow](../public/components/scene/pasture.js) and [the lamb](../public/components/scene/spring.js) draw the pieces once into detached canvases. [The PixiJS scene](../public/components/scene/pixi-leap.js) builds its layers once. The camera moves the meadow, wall, lamb and butterfly together. The [lamb rig](../public/components/scene/lamb-rig.js) poses joints in their parents’ coordinates. Compute contact points with PixiJS transforms, including the butterfly perch and the direction of the lamb’s gaze. Keep every pose a function of the playback time so a seek gives the same picture as a replay.

[The renderers](../public/components/scene/paint.js) place those pieces with native Canvas 2D or Pixi sprites. [The page](../public/pages/leap/leap.js) loads the local [PixiJS 4.8.9 browser bundle](../public/vendor/pixi/pixi.min.js) and its polyfills only when a Pixi renderer is selected. The [MIT license](../public/vendor/pixi/LICENSE) lives beside the bundle.
