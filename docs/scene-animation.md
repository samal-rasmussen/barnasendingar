# Animating the interludes

A child across the room should see what the animal is trying to do, how much is left and when it is time to sleep. Watch the current scene at normal speed in [the demo](http://localhost:4387/#/demo) first. Capture the moment you want to improve so you can compare it after the change.

## Make one step easy to read

One episode advances the trip by one visible step. Choose the moment that proves it happened. Draw the poses immediately before, at and after that moment. Check their silhouettes at small size before adding detail.

| Scene  | What sells the action                                                                                                                             | Where to look in [scene.js](../public/components/scene/scene.js) |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Puffin | A burst of wingbeats, a glide, then feet reaching out and wings braking before touchdown. The chick reacts while the parent is still approaching. | `drawPuffin`, `fly`, `posePuffin`                                |
| Fish   | The bird leans in and opens its bill. The fish follows the moving mouth nose first. The gulp and satisfied look come after contact.               | `step` inside `drawFish` and the bill position from `posePuffin` |
| Lamb   | The hooves stay planted through the crouch. The forelegs reach over the wall, the hind legs trail, and the body absorbs the landing.              | `drawLamb`, `bound`, `trot`                                      |

Give the body weight before animating the details. Vary the spacing of poses so takeoff feels quick and the animal hangs briefly at the top of a leap. Let the scarf, ears or catch follow the body slightly late. Give the animal time to react and become still. If everything moves together, try delaying one part or holding a pose before adding more motion.

## Stage the picture

Use rounded silhouettes, flat areas of colour and a few high-contrast details around the eyes, mouth and point of contact. Keep the remaining walls, fish or islets easy to count. If a background detail competes with the action, simplify it or move it.

For a new location, look at photographs of the Faroese landscape from the intended viewpoint. In this south-facing view the sun moves right as it sets. Grass slopes broken by long basalt ledges rise behind the cove. Small houses of mixed colours climb the slope. The foreground has yellow buttercups, low white daisies and broad-leaved marsh marigolds. Keep grazed slopes sparse. Pick the cues that make the place recognisable at TV size.

**When scale feels wrong, check the ground first.** The lamb looked enormous because its hooves and the cottage door shared a baseline. Putting the cottage uphill and the lamb downhill kept its face large and the door visible. Move the animal and home with the same camera through the bedtime zoom. Leave the distant hills still. Check the moon, sleep letters, caption and face together.

## Change the right layer

- [scene.html](../public/components/scene/scene.html) holds the hand-drawn SVG and repeating CSS motion. Use nested layers with pivots at joints. Give scripted movement and CSS loops separate elements so one transform cannot overwrite the other.
- In [scene.js](../public/components/scene/scene.js), use the existing 960 × 540 stage. Compute poses from elapsed progress so a missed frame cannot change the outcome. Use `part` for a time window, `pulse` for an action that returns and `ease` where the motion should slow at both ends.
- Check where one movement hands off to the next. The end of `step` should agree with `place(done + 1)`. A fresh scene created asleep should match the end of `settle`. Check both paths if you touch lights, props or camera position.
- Animate transform and opacity only. The [Chrome 38 scan](chrome38-features.md#how-this-is-checked) checks CSS keyframe properties and compares the prefixed and standard versions. Review scripted motion yourself. Keep interludes silent while video loads. See [TV quirks](tvs.md) before changing sound or playback.

## Review, adjust, replay

Use `node --run serve` and open `#/demo` while the app is awake. No limit is needed. Pick the checks affected by the change.

| Demo setting               | What to inspect                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 3 · Øll ferðin             | Watch the whole sequence at normal speed. Can you follow the action and count each step without reading a caption? |
| 1 and 12 · Seinasta stigið | Compare the longest and tightest jumps, landing, zoom and final framing. Check the sleeping pose again via Sovnað. |
| 6 and 7 · Fiskarnir        | Check the change to two rows, including clearance above the flowers.                                               |
| 13 or 14 · Øll ferðin      | Watch the first steps for scrolling and the moment home comes into view. Á veg skips this transition.              |

For a missed contact or a sudden jump, pause the Playwright clock and sample a few frames on either side. See the midair wall test in [scene.spec.ts](../tests/component/scene.spec.ts). Compare the same moments before and after. Fix the cause, then watch again at normal speed. A still frame can prove clearance. Only playback shows rhythm.

Test observable behaviour such as clearing a wall or reaching the bill. Keep the exact angles and timing free to change. Follow [the project checks and handoff](../AGENTS.md#changing-the-site), including keyboard use, console checks and screenshots. The demo cannot verify fullscreen video handoff or smoothness on a real TV.
