# Animating the interludes

A child across the room should see what the animal is trying to do, how much is left and when it is time to sleep. Watch the current scene at normal speed in [the demo](http://localhost:4387/#/demo) first. Capture the moment you want to improve so you can compare it after the change.

## Research every element before drawing

Every story takes place in the Faroe Islands. **Always search the web for multiple reference photographs of each element in the scene.** This includes background details, insects, flowers, buildings, clothing and props. Apply the same rule when revising a scene or reusing a drawing in a new setting. Only include something once you know it belongs there and how it usually looks in the Faroes. If you are unsure, keep looking, choose a familiar alternative you can verify, or leave it out.

1. **Choose a place and time.** Decide where the child is looking from, the season, the weather and the time of day. Find several wide views of a real Faroese location like it. Compare the slope, horizon, light and relative sizes. Check what grows together and where people build.
2. **Check what is common there.** Identify the species or local breed. Use reliable local sources to choose plants and animals that are common in that habitat and season. A single sighting or a species list cannot establish that a species is typical. Check when animals are active and how they move. A regular summer visitor fits a summer scene if the light and weather suit it.
3. **Compare the details.** Open photographs from different sources and angles, including close views. Search with Faroese place and species names. Check young animals separately from adults. For a house, wall, boat or garment, look at local examples and how the parts fit together. Keep the features that recur across the photos. Use them to draw original shapes in code.
4. **Check the drawing against the photos.** At TV size, can you recognise the place and the subject by their outline, colours and markings? Inspect the action and the sleeping pose as well as the opening frame. Include the useful reference links and what you learned from them when handing off a change.

For example, before putting a butterfly in a meadow, check which kinds people regularly see in the Faroes. [Píkasjey](https://pikasjey.fo/greinir/summarfuglar) names the red admiral (_admirálur_) and painted lady (_tistilfirvaldur_) as the most frequent visiting butterflies. [Trap Føroyar](https://trap.fo/en/nature-and-landscape/insekter-og-spindlere-pa-faeroerne/) describes their summer migration. Compare the local red admiral photo in Píkasjey with [a view of its open wings](https://berlin.deutschland-summt.de/schmetterlinge.html). In the lamb story, the red admiral has dark wings, red-orange bands and white spots near the tips. It visits in daylight and is gone by dusk.

## Draw for small children

Aim for a calm, affectionate picture book. Let a child follow one small event at a time. A glance towards the next stone, a pause and a careful crouch tell the child what will happen. A blink or a small ear flick lets the animal respond. Keep the first 1.5 seconds quiet and give the child time to count afterwards.

- **Characters.** Start with a rounded silhouette, a clear pose, soft curves and a warm, slightly darker outline. Keep the face large enough to read across the room. Use the strongest contrast for the eyes, mouth and point of contact. Let the animal's real anatomy, colouring and way of moving survive the simplification.
- **Colour and depth.** Use broad areas of colour, a few soft shadows and small highlights. Keep the foreground warm and distinct. Give distant hills cooler, lighter colours and fewer details. Use the same direction of light on the animal, ground and buildings. Let the scene settle gradually into cooler evening colours and warm window light.
- **Composition and motion.** Leave clear space around the face, the next landing and the things the child counts. Keep the horizon steady. Wind, water and clouds move gently at different speeds. Avoid sudden camera moves, flashes, busy repeating patterns and several large gestures at once. Watch the scene at normal speed with the sound off to check what draws your eye.

### How the current scenes use the references

- **Coast.** Compare [the valley at Saksun](https://commons.wikimedia.org/wiki/File:Saksun.Streymoy.fo.1.jpg) with [grazed hillsides](https://www.andthenimetyoko.com/travel-blog/faroe-islands-sheep-photography). Carry grass over the tops of long, broken basalt ledges. Follow the slope with the rock layers. In the current south-facing view the sun moves right as it sets. The small houses climb the opposite shore.
- **Pasture.** Distinguish the [cultivated bøur from the grazed hagi](https://trap.fo/en/society-and-business/landbrug-pa-faeroerne/). Compare a [flowering field](https://www.tlotravels.com/travel/faroeislands) with [open grazing land](https://visitfaroeislands.com/en/see-do/cultural-experiences/heim-experiences/the-faroese-wool). Leave open grass between loose patches of buttercups and seed heads. Keep the ground under the hooves clear.
- **Lamb.** Compare [Faroese lambs](https://the-faroe-islands.com/blog/tag/Lambs) and [the breed's range of colours](https://www.nordgen.org/our-work/farm-animals/nordic-native-breeds/the-faroese-sheep/). Our lamb has a cream blaze, dark patches and wool down to the hooves. The red scarf simplifies the repeating stars seen in a [Faroese sweater](https://www.ravelry.com/projects/Figaro123/faroe-sweater-with-stars) and [a knitted band from Navia](https://www.navia.fo/en/accessories/2287-offwhite-and-green-headband.html). Its ends tuck inside the wrap. The bell swings from a loop on the lower edge, even as the lamb lifts its chin or curls up.

## Make one step easy to read

One episode advances the trip by one visible step. Choose the moment that proves it happened. Draw the poses immediately before, at and after that moment. Check their silhouettes at small size before adding detail.

| Scene  | What sells the action                                                                                                                             | Story                                               |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Puffin | A burst of wingbeats, a glide, then feet reaching out and wings braking before touchdown. The chick reacts while the parent is still approaching. | [flying.js](../public/components/scene/flying.js)   |
| Fish   | The bird leans in and opens its bill. The fish follows the moving mouth nose first. The gulp and satisfied look come after contact.               | [eating.js](../public/components/scene/eating.js)   |
| Lamb   | The hooves stay planted through the crouch. The forelegs reach over the wall, the hind legs trail, and the body absorbs the landing.              | [jumping.js](../public/components/scene/jumping.js) |

Give the body weight before animating the details. Vary the spacing of poses so takeoff feels quick and the animal hangs briefly at the top of a leap. Let the bell, ears or catch follow the body slightly late. Give the animal time to react and become still. If everything moves together, try delaying one part or holding a pose before adding more motion.

## Stage the picture

Check the wide view, the closest view and the final sleeping picture. Keep the remaining walls, fish or islets easy to count. If a background detail competes with the action, simplify it or move it.

**When scale feels wrong, check the ground first.** The lamb looked enormous because its hooves and the cottage door shared a baseline. Putting the cottage uphill and the lamb downhill kept its face large and the door visible. Move the animal and home with the same camera through the bedtime zoom. Leave the distant hills still. Check the moon, sleep letters, caption and face together.

## Change the right layer

The episode overlay, sleep page and demo share one player. It uses the [local PixiJS 4.8.9 bundle](../public/vendor/pixi/pixi.min.js) with its Canvas renderer. [paint.js](../public/components/scene/paint.js) paints the pieces into detached canvases once. Build the character out of sprites and containers. Keep the pivots in stage units and pose the same nodes on every frame. There is no authoring tool or generated asset step.

[scene.html](../public/components/scene/scene.html) holds the canvas, captions, sleep letters and inspection guides. The original HTML/SVG drawings share the story clock, count, cues and episode callbacks. The player uses them if PixiJS is missing or the canvas fails, including partway through a trip. Keep their CSS loops on separate layers from scripted movement.

| Change                                        | Start here                                                                                                             |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Sky, mountains, sea, village or shared meadow | [coast.js](../public/components/scene/coast.js) and [pasture.js](../public/components/scene/pasture.js)                |
| Puffin, wing joints, bill and catch           | [bird.js](../public/components/scene/bird.js) and the shared pose in [puffin.js](../public/components/scene/puffin.js) |
| Islets, chick, foam and burrow                | [roost.js](../public/components/scene/roost.js)                                                                        |
| Supper, fish, tails and spray                 | [supper.js](../public/components/scene/supper.js)                                                                      |
| Lamb, hooves, scarf and gaze                  | [lamb-rig.js](../public/components/scene/lamb-rig.js) and [spring.js](../public/components/scene/spring.js)            |
| Cottage, walls and butterfly                  | [yard.js](../public/components/scene/yard.js)                                                                          |
| Acting and bedtime framing                    | The story in the table above                                                                                           |
| Step spacing, scrolling or size on long trips | [journey.js](../public/components/scene/journey.js)                                                                    |
| Easing, curves or transforms                  | [motion.js](../public/components/scene/motion.js)                                                                      |
| Trip time, action boundaries or pauses        | [timeline.js](../public/components/scene/timeline.js)                                                                  |
| Playback, camera or cleanup                   | [scene.js](../public/components/scene/scene.js) and [scene.html](../public/components/scene/scene.html)                |

**Keep the count legible.** The stage stays 960 × 540 in drawing coordinates. The camera moves the animal and nearby props together, then returns to the wide view for counting. Leave the distant cliffs still. Make the reaction quieter than the leap, catch or flight.

[scene-quality.js](../public/core/scene-quality.js) starts at 720p and estimates the local frame interval during the quiet opening. Repeated late frames can drop the backing canvas one level at a time through 1080p, 720p and 540p. An isolated stall or a hidden tab should not trigger a drop. A higher resolution waits for two smooth interludes and takes effect on the next one. After a drop the player waits another eight smooth interludes before retrying. The device remembers only the chosen height and a counter. Only normal-speed episode playback can update this record. The demo can adapt without saving and the comparison clips always keep their chosen size.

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

In a component test, `scene.seek(ms)` pauses at a time in the whole trip. For an action alone, `scene.draw({ done: 1, action: 'step', time: 1862 })` draws the second jump 1862 ms into its movement, after the hold. Both stop sound. The canvas derives even its ambient motion from the frame time. See [scene-canvas.spec.ts](../tests/component/scene-canvas.spec.ts) for the PixiJS version and [scene.spec.ts](../tests/component/scene.spec.ts) for the SVG fallback. Disable independent CSS loops when comparing two SVG poses.

Test observable behaviour such as clearing a wall or reaching the bill. Keep the exact angles and timing free to change. Follow [the project checks and handoff](../AGENTS.md#changing-the-site), including keyboard use, console checks and screenshots. The demo cannot verify fullscreen video handoff or smoothness on a real TV.

## Compare the lamb renderers

Open [the lamb experiment](http://localhost:4387/#/demo/lamb) while the app is awake, or choose **Lambið · Teknihættir** under **Søga** in the demo. No limit is needed. It opens **PixiJS · Nýtt lamb** at 1280 × 720. This prototype uses the PixiJS Canvas renderer. The lamb watches the butterfly, jumps the wall and lets the butterfly land on its nose. Try [the jump](http://localhost:4387/#/demo/lamb?renderer=rig&height=720&time=5200) and [the close-up](http://localhost:4387/#/demo/lamb?renderer=rig&height=720&time=9850). The regular trip uses the same joints with its own count, timing, camera and scenery.

**Canvas 2D**, **PixiJS Canvas** and **PixiJS WebGL** all draw the earlier experimental jump. **HTML/SVG** plays the second jump from the original three-episode lamb trip, including its own scenery, timing and sounds. All clips last 10.5 seconds. The SVG jump omits the final 1.2 seconds of waiting. Use this baseline to compare the two animations as a whole. Only the three modes drawing the earlier jump isolate the cost of the renderer.

On Vercel, the automatic suite sends [benchmark results to PostHog](error-reports.md#lamb-benchmark-results) in one event when the suite finishes or you stop it early. If the upload fails, choose **Send aftur** before leaving or starting a new suite. Manual runs and localhost stay local.

1. Press **Royn allar** to start a fresh comparison. The three earlier modes play at 540p, 720p and 1080p, followed by one HTML/SVG run and the new lamb at all three sizes. Every run uses the current sound setting. HTML/SVG scales directly to the available space, so its row shows the fitted picture size in CSS pixels. Allow about 137 seconds plus setup. **Steðga royndini** stops early. Either way the page restores the original frame, paused, and shows all thirteen rows. The last three rows show the new lamb. **Ótøkt** means the renderer failed or lost its context. A dash means the run did not finish.
2. **Samanber** hides or reopens the results. Before the first automatic run it shows the selected Canvas resolution alongside HTML/SVG. Each complete manual run updates its own row. Manual playback falls back to Canvas 2D if the selected renderer is unavailable. Results last until you leave the page or start another suite.
3. Try **Spæl aftur** with the drawings and textures already loaded. Repeat at **1280 × 720** or **1920 × 1080**. Use the same sound setting across runs. **Tendra ljóðið** enables the meadow sounds and the lamb's cues.
4. To inspect a pose, choose **Vel løtu** and switch renderers while paused. On the timeline press OK, move left or right in 100 ms steps and press OK again. The address holds the renderer, Canvas height when applicable and paused time, as in [the peak of the jump](http://localhost:4387/#/demo/lamb?renderer=canvas&height=720&time=5200). In picture-only mode OK brings the controls back.

**Fyrsta mynd** measures setup through submission of the first frame after selecting a renderer or resolution. It excludes loading the Pixi script and stays the same on replay. **Fyrstu 2 s** and **Lopið** give frame rates for the opening and the jump from takeoff to landing (4.35–6.05 seconds for Canvas and 3.654–4.870 seconds for HTML/SVG). **Longsti steðgur** and **Yvir 33 ms** give the longest interval and the percentage above 33 ms across the run. The clock measures JavaScript frame intervals. It cannot tell when a frame reached the panel. Compare on the TV itself.

[The player](../public/components/scene/leap.js) drives all stories with one clock. For HTML/SVG it requests the SVG fallback from [the scene component](../public/components/scene/scene.js) and uses the same sound cues. [The meadow](../public/components/scene/pasture.js) and [the lamb](../public/components/scene/spring.js) draw the pieces once into detached canvases. [The PixiJS scene](../public/components/scene/pixi-leap.js) builds its layers once. The camera moves the meadow, wall, lamb and butterfly together. The [lamb rig](../public/components/scene/lamb-rig.js) poses joints in their parents’ coordinates. Compute contact points with PixiJS transforms, including the butterfly perch and the direction of the lamb’s gaze. Keep every pose a function of the playback time so a seek gives the same picture as a replay.

[The renderers](../public/components/scene/paint.js) place those pieces with native Canvas 2D or Pixi sprites. [index.html](../public/index.html) loads PixiJS and its polyfills alongside hls.js before the first page. The [MIT license](../public/vendor/pixi/LICENSE) lives beside the bundle.
