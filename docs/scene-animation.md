# Animating the interludes

These cartoons help small children stop watching. From the sofa, with the words covered and the sound off, can a child point to what’s left and tell when the session is over? The family finds that a familiar animal going to sleep makes the ending clear.

The [story and field notes](interlude-stories.md) have the creative intent, concept paintings and Faroese references. [Sound](scene-sound.md) covers voices, ambience and sources. [Viewing limits](viewing-limits.md) explains how many steps a child should see.

## What the child sees

One [trip](viewing-limits.md) keeps the same story, landscape and flowers through reloads and sleep. Consecutive trips get different stories. The landscape and flowers can repeat independently.

- **Arrival.** The landscape and its sounds give the child time to take in the setting while the TV draws its first frames. The full count is still there when the animal arrives before the first episode.
- **One episode, one step.** Let the child anticipate a single action, see the contact, then count again. The pause after the reaction is part of the story. A joke that works only after an earlier step won’t land on a one-episode trip.
- **One left.** The remaining object and _Seinasti parturin_ must both read clearly, even when this is the opening picture.
- **None left.** Give the empty space time to register. The final pose has to work on its own because parents can end a trip early. A remote press can earn a sleepy peek. It never restores an object, brightens the dimmed picture or restarts sound.

The style is a warm, funny picture book set in the Faroes. Keep faces legible from across the room and the landscape quieter than the action. The best details explain a movement, like a planted hoof during a crouch or an ear that catches up after landing. Scale matters too. When the lamb stood level with the cottage door it looked enormous. Moving the cottage uphill kept the face large while fixing the apparent scale.

Check local species, breeds, buildings and smaller details against multiple real photos. The sheep and hare both needed corrections after generic drawings lost the features the family recognises. A single sighting doesn’t tell us what children usually see in a particular habitat and season. For example, the [lamb’s butterfly](interlude-stories.md#lambið-and-the-flock) is a regular summer visitor that disappears by dusk.

## The demo

Open [the demo](http://localhost:4387/#/demo) while the app is awake. No limit is needed. A [paused lamb jump](http://localhost:4387/#/demo?scene=lamb&total=3&time=23662&background=3&flowers=4) illustrates what a link preserves. Time is milliseconds from the start of the whole trip. Without it, playback starts at the beginning. The dock’s speed, guides and mix stay on the device.

Left and Right move between visible controls, including open panels. **Vel løtu** jumps to a named moment. The frame buttons move by 1/60 second. **Hjálparlinjur** marks ground, pivots and contact points. OK on the timeline enters or leaves one-second arrow seeking. **Lendi** changes scenery in place. On narrow screens, **Meira** holds secondary controls so the toolbar stays on one line with Back on the far left.

Episode presets stop at twelve, but a minute limit can include dozens of short songs. Above twelve the caption gives the exact count. A child who can’t read may need help until all the markers fit.

| Episode count | What it reveals                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| 1             | The whole story must work from arrival to sleep without an intermediate step.                          |
| 3             | At ordinary speed, look for two, one, then an unmistakable end. Compare the last pose with **Sovnað**. |
| 6 and 7       | Fish and sheep gain a second row. Look for clear gaps, consistent scale and a single departure.        |
| 12            | The tightest spacing. Check landings, all the objects, the face and caption together.                  |
| 13 and 14     | At 13 → 12, twelve whole markers show on both sides of the slide. The next step leaves eleven.         |

### Benchmark all stories

Choose **Meira (…) → Royn allar søgur · FPS**. Allow about 22 minutes. The [benchmark](../public/pages/demo/benchmark.js) runs every story at 540p, 720p and 1080p at normal speed with the default scenery and current sound mix. Each canvas stays at its requested resolution. The run leaves the device’s saved quality alone.

Each story plays the arrival and all three steps of a three-episode trip. The middle step matters for the hare catching a seed, the puffin patting its belly and the lamb’s second landing. The last step continues through settling, one full breath and a simulated remote press to see the sleepy peek. **Long ferð** adds the first step of a thirteen-episode trip to exercise scrolling and extra rows. The suite skips the long wait for the screen to dim.

The overlay shows the current part and recent FPS. At the end, choose a part and a metric. Sleep deliberately paints less often. Compare sleep with other sleep results. Leaving the tab repeats the interrupted part on return, starting from the final step if interrupted during bedtime. Stopping discards the run. **Aftur** returns to the original demo.

On Vercel, look for **Sent til PostHog**. **Send aftur** retries a failed upload without replaying the suite. See [benchmark reports](error-reports.md#demo-benchmarks) to retrieve it. Local runs show **Bert víst her**.

## How the scenes fit together

The episode overlay, sleep page and demo share [one player](../public/components/scene/scene.js). The [lamb story](../public/components/scene/jumping.js) shows how a registered story supplies the poses, sound cues, named moments and bedtime framing. [Registration](../public/components/scene/motion.js) feeds both the demo and random trip selection. Classic scripts load between `motion.js` and `scene.js` in [index.html](../public/index.html).

- [The timeline](../public/components/scene/timeline.js) maps trip time to a movement. [The director](../public/components/scene/director.js) can visit a pose in either direction. The same instant should give the same picture without playing earlier frames. Pay particular attention to the join from the last frame of a step to the next resting pose, and from settling to opening already asleep.
- [The stage](../public/components/scene/stage.js) uses 960 × 540 drawing coordinates. The world and cast move with the camera. The background and foreground stay put.
- [PixiJS 4.8.9](https://pixijs.download/v4.8.9/docs/index.html) runs with CanvasRenderer on the TVs. WebGL shaders and filters are unavailable. [Painted pieces](../public/components/scene/paint.js) belong to the stage, including off-screen textures. [Pixi’s setTransform](https://pixijs.download/v4.8.9/docs/core_display_DisplayObject.js.html) resets the pivot and turns zero scale into one, which can bring back a folded wing or swallowed fish.
- The player and benchmark reuse a small set of [fixed paintings](../public/components/scene/paint.js) between steps at one resolution. Only give a painting a key if its dimensions, drawing and origin stay the same for that key. A new player or a change of resolution starts fresh. Keep the field, wall and bank together as their grass patterns use one repeatable sequence.
- The sky and stationary sheep rows use stage-owned Pixi render textures at the current canvas resolution. Cache only while the entire layer is still. Keep clouds and twinkling stars separate, and restore the live joints before a camera move. Check backwards seeks and resolution drops for stale pictures.
- **Every story plays in front of all four [landscapes](../public/components/scene/landscapes.js).** Look at each pairing by day and at night. The lamb’s cottage hid the fjord village except for a few roofs that seemed to float beside it, and the collie’s moon rose in front of a headland. A story’s [coast setting](../public/components/scene/coast.js) can leave out the village or move the boat, and a landscape can limit where the moon rises.
- **Night falls from the front.** The dusk over the foreground fades out towards the top of the picture, and the sky’s own shade only covers the background. A prop in the world layer above the middle of the screen keeps its daylight colours unless it brings its own dusk. The [fulmar’s swells](../public/components/scene/fulmar.js) and the [lamb’s cottage](../public/components/scene/yard.js) fade in a night twin painted from the same outline.
- **A painted piece is cropped to its box.** Leave room for half the outline’s width and for the far end of a curve. Clipped ears, paws and eyelashes showed up as straight edges. A sprite’s size comes from the piece, so resize it through its width and height. Setting the scale directly tripled the seal’s bubbles.
- Build expensive props in the opening of the step that needs them. The [fulmar](../public/components/scene/fulmar.js) waits until the last flight to paint its ledge. The previous rest has the same episode count, so check the action as well. A direct seek to landing or sleep must work too.
- **Timing survives missed frames.** Pixi’s default delta caps long frames and can let sound get ahead. Playback uses elapsed time. Episode handoff must still happen if frames stop or drawing fails. [Tests](testing.md#which-clock-matters) can check a specific contact without freezing the creative choices around it.

The [quality controller](../public/core/scene-quality.js) aims for steady motion at 30 fps. It can lower canvas resolution during playback but tries a higher one only between interludes. The demo adapts too, but only normal-speed interludes on the episode page save the result. A renderer version change lets devices retry previously unsuccessful heights while retaining the working height. That matters after a substantial rendering improvement. For evidence from a TV see [resolution reports](error-reports.md#interlude-resolution).

## The animal on the start screen

The [start screen](viewing-limits.md#who-chooses) shows the coming trip’s animal already asleep. Building an interlude there would hold up the remote on the LG, so each story has [a small picture](../public/assets/sleepers/) cut from its own last frame. [The picture test](../tests/component/sleepers.spec.ts) redraws that frame and fails when an animal’s sleeping pose no longer matches. Look at the difference, then regenerate with `npx playwright test sleepers --update-snapshots`. A new story needs a named actor and a picture of its own.
