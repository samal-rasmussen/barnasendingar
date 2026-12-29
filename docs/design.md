# Design and themes

Open the palette on either grid or go to [Vel snið](http://localhost:4387/#/snid). The check marks the current theme. Move focus freely, press OK to choose, or use **Aftur** to cancel. The picker returns to the same card. Children can choose a look without unlocking parent settings. Bedtime still covers the picker.

| Theme                   | At 1280 × 720 and 1920 × 1080                                                        | At 390px                                                |
| ----------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| **Í haganum** (default) | Four columns, a Faroese landscape and a yellow frame with a dark edge.               | Two columns with the name and count below each picture. |
| **Stjørnunátt**         | Five columns, a dark sky, mint focus and fewer labels to leave room for pictures.    | One wide picture per row, with space for the count.     |
| **Sólskin**             | Three columns with printed colour blocks, titles above pictures and an indigo frame. | Compact rows with a picture on the right.               |

## How it fits together

The [theme store](../public/core/theme.js) reads a validated [device preference](architecture.md#what-survives-navigation) before catalogue loading. A failed save leaves the old selection in place and the chooser open. Other tabs update in place. Changing the theme never needs to reload the page, rebuild a video player or calculate a new trip.

[Base styles](../public/core/base.css) set the type scale. Component sheets own their layout. [Theme rules](../public/core/themes.css) use the theme attribute on the body for colours, art, density and title placement. The LG lacks CSS variables. Keep theme differences here so the [tile](../public/components/tile/tile.js) can stay the same native button, with the same reading order, in all three designs. Nunito and Lilita One are served locally as WOFF, with their licences [beside the artwork](../public/assets/themes/).

The [grid](../public/components/grid/grid.js) remembers the focused card for a visit to the [picker](../public/pages/themes/themes.js). The page translates that position back to a show or episode ID. A column number would point at the wrong item after reflow. The [input helper](../public/core/input.js) follows actual positions. Focus has an outside edge, a saved selection has a fill or check mark, and hover is reserved for mouse input. Keep native OK clicks and Tab order. See [theme tests](../tests/e2e/themes.spec.ts).

## Shared controls and exceptions

Use the shared `button`, `select` and `panel` styles for controls and surfaces, including overlays and failure messages. Page styles set their size and position. The theme sheet loads last so a compact toolbar can use the same type, colours and focus rings as the grids. The [demo](scene-animation.md#the-demo) and video toolbar use Left and Right in Tab order, leaving native selects in charge of Up and Down.

The theme surrounds the picture. Preserve the video, the story artwork and the dark space around them. The video keeps focus in fullscreen without a ring around the picture. The ring returns when the viewer leaves fullscreen. Each sample in the theme picker always shows the look it represents.

## What needs words

A child can find a programme by picture, recognise a watched episode by its check mark and see the trip’s own animal asleep at the end of a [limited preview](viewing-limits.md#who-chooses). Give these cues Faroese accessible names. Show the history reset only when there are checks to clear. Keep its wording explicit because clearing history takes one press.

Keep text that helps someone choose between similar pictures, judge the running time or recover from a failure. The [last-episode cue](scene-animation.md#what-the-child-sees) gives the family a shared warning during playback.

## What the view audit found

These observations describe the starting point before themes. Desktop Chromium with catalogue titles and 16:9 image stand-ins showed four truncated home titles at 1280px and a 345px document at 320px. In the catalogue and on digit 1, Right left focus in place. The start screen already handled arrows. Those differences mattered more from the sofa than matching corner radii.

| Surface                                  | Difference and design decision                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading, retry and unknown addresses     | Retry duplicated the normal button and browser outline. Share the action style, while keeping [boot](../public/index.html) operable when external assets fail. Unknown addresses keep their explicit way home. Diagnostics never take focus.                                                                                      |
| Shows and episodes                       | A separate title and toolbar took space above fixed-width tiles. Time and watched labels competed for the picture. Use one [header](../public/components/header/header.js), reserve the image area on failure, wrap names and put running time beside the title. Clearing history keeps focus on the action.                      |
| Start and parent settings                | The same [selector](../public/components/limit-select/limit-select.js) used different wrapping, sizes, colours and focus treatments. Share the layout while preserving [who chooses](viewing-limits.md#who-chooses). Focus previews at start. Parents must activate a setting to save it. Touch retains the explicit play action. |
| Parent lock, code setup and confirmation | The ten digits wrapped unpredictably. Keep two rows of five buttons, number-key support, visible progress without exposing the digits, and focus during a lockout.                                                                                                                                                                |
| Episode, quality and failures            | The player has a fixed header and native video controls. Its retry buttons used white focus fill, also used for saved settings elsewhere. Share the ring and action sizes. Keep a dark stage, accessible quality label and stable fullscreen container. Missing media and retryable failures need different actions.              |
| Interludes and sleep                     | The [story](scene-animation.md) carries the countdown. Keep its palette and timing intact. The parent lock stays in a quiet corner after exiting fullscreen. No theme or browsing control belongs there.                                                                                                                          |
| Scene demo and benchmark                 | The timeline, transport and panels have their own keyboard meanings and tight space constraints. Use the shared TV type scale, move secondary tools into **Meira** when space runs out and keep the stage steady while panels open.                                                                                               |

## Checks from the sofa

Find a programme by picture, park the pointer elsewhere and move focus with the remote. Change theme and find the same card again. Try a long title, a watched episode and the last incomplete row. Check whether the frame is clear over both pale and dark pictures. On a phone, try the narrow keypad and tap several limits before pressing **Spæl**. On the TVs, follow the [two-episode check](tvs.md#still-to-verify-on-both). Chromium and WebKit checks cannot confirm remote input, overscan or legibility at sofa distance.
