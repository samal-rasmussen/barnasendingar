# TV Time Limit Plan

> **Status: implemented.** All nine chunks are done, and the TV test page of chunk 1 is deleted. Of the two open points, the second is settled: the sleep sounds are made with Web Audio. The first, whether the player's container can go fullscreen on the LG, waits for that TV; it can on the Samsung. What the TV test found on the Samsung: a tone played while the next episode is loaded and waiting leaves that episode's position stuck at 0. So the scenes between episodes are silent, and the sleep sounds exist only while no episode is loaded.
>
> Everything has been tested on the Samsung TV and works, including a long trip, all three scenes, the sleep sounds and the dimming. The TV check that is still open:
>
> - **On the LG, everything.** Neither the TV test nor any chunk has run on it, and chunks 4 to 9 are built as if the test passes there. The real app now shows what the test page did: fullscreen with a scene over the video, how smoothly the scenes move, the number keys on the parents page, and sound nobody pressed a button for. Its browser can't close an audio context, so one silent context stays open after the first sleep; whether later episodes then play is not known.

## Goal

The app plays every episode of a show one after another, for hours. Small children get overstimulated by that, and find it harder to stop the longer they have watched. This plan adds a limit on how much plays in one sitting, a way for parents alone to set it, and a picture between episodes that shows a child how far along they are and when it is over.

The interface stays as sparse as it is. A household that sets no limit sees no change at all.

## The Design In Brief

These words are used throughout:

- A **trip** is one sitting of TV. It starts with the first episode played and ends when the limit is reached.
- The **limit** is how long a trip may be, in episodes or in minutes. Parents set it.
- A **scene** is the picture of an animal on its way home. There are three: a puffin flying from islet to islet, a puffin eating a row of fish, and a lamb jumping stone walls. One **step** in a scene is one episode.
- An **interlude** is the few seconds between two episodes when the scene shows and the animal takes one step.
- The app is **asleep** when a trip has ended. The animal sleeps, and nothing can be browsed or played.
- The **rest** is how long the app stays asleep: two hours.

What happens:

1. A child picks an episode. If no trip is running, one starts. Where the parents have turned on asking at every start, the **start screen** shows the relevant limits with the usual plan in focus. Pressing one starts the trip with it. There is no lock on this screen.
2. If a limit is set, one of the three scenes is picked at random, and the animal comes into the picture before the episode plays.
3. Every episode plays to its end. After it, the interlude shows the animal taking a step, and the next episode starts by itself.
4. When the limit is reached, the animal arrives home and falls asleep. The app is asleep for two hours, with soft sleep sounds for the first few minutes.
5. A parent can open a locked page at any time to change the limit, allow one more episode, start the trip over or put the animal to sleep.

## How The Work Is Split

Nine chunks. Each one:

- is one cohesive change that can be reviewed, committed and deployed on its own
- leaves the app fully working, with `node --run check`, `node --run lint` and `node --run test` passing
- updates `AGENTS.md` in the same chunk when it changes how things are done, and [`component-model.md`](component-model.md) and [`chrome38-features.md`](chrome38-features.md) when it changes what they describe
- adds or updates tests in the right tier (unit, component or e2e)

| #   | Chunk                                         | Depends on | User-visible                             | TV check      |
| --- | --------------------------------------------- | ---------- | ---------------------------------------- | ------------- |
| 1   | Fullscreen on the player's container, TV test | –          | No: fullscreen should look as it does    | Yes, the gate |
| 2   | Episode lengths in the catalogue              | –          | No                                       | No            |
| 3   | The limit rules                               | 2          | No                                       | No            |
| 4   | Enforcing the limit, with a plain sleep page  | 1, 3       | No: nothing can set a limit yet          | With chunk 5  |
| 5   | The parents page, the lock, the start screen  | 4          | Yes: the limit works, without animals    | Yes           |
| 6   | The scene component and the puffin's flight   | 1, 5       | Yes: arrival, interludes, sleeping scene | Yes           |
| 7   | The fish and the lamb, picked at random       | 6          | Yes                                      | Yes           |
| 8   | Sleep sounds and dimming                      | 6          | Yes                                      | Yes           |
| 9   | Cleanup                                       | 1 to 8     | No                                       | No            |

Chunks 2 and 3 don't touch the player and can be done while the TV test of chunk 1 is out. After chunk 5 the limit is real and useful, with a plain sleep page. Chunks 6 to 8 add the animals and the sound on top.

## Decisions

Settled with the user:

1. **All three scenes exist, and one is picked at random per trip.** The same scene never comes twice in a row. The scene stays for the whole trip, including while the app is asleep.
2. **The animal arrives before the first episode** of a trip.
3. **The limit is in episodes or in minutes.** Parents choose one value on one screen: 1 to 12 episodes, 15, 30, 45, 60, 90, 120 or 150 minutes, or no limit.
4. **The first episode of a trip always plays, and every episode plays to its end.** A film is therefore always played whole. The app only ever stops between episodes.
5. **A minute limit plans whole episodes when the trip starts.** After the first, include an episode only if there is time left and it ends at most 5 minutes past the limit. Use catalogue lengths for the plan. Seeking and small differences in measured playback never add another episode.
6. **With a limit in episodes, an episode counts when it ends, or when it is left after more than half of it has played.**
7. **Picking a different episode during a trip replaces only the remaining list.** The new list cannot add steps. For minute limits, check the new choice against time actually played. If it does not fit, the trip ends. Changing the limit on the parents page clears the old list.
8. **Autoplay follows the saved list.** Stop planning at the end of the show or the first entry without video. A limit of six with only four episodes left gives four steps, the usual final episode warning and sleep after the fourth. With no limit, reaching the end of a show leaves the app awake.
9. **The whole app is asleep, not only the player.** While asleep, every address shows the sleep page, except the parents page.
10. **One rule ends a trip's hold: two hours without any playing.** That wakes a sleeping app and also resets a trip that was left half-way. The rest is not a setting.
11. **The parents page sits behind a lock, and the limit stands for every trip** until it is changed. The lock is a 4-digit code the parents choose. Until a code is chosen, the lock is four digits spelled out in words, different each time.
12. **Sleep sounds are mild:** slow heavy breathing with a small whistle, and one quiet night sound that fits the scene. No snoring. They fade out after a few minutes, and the picture dims almost to black.
13. **Asking at every start is a setting, off by default.** With it on, every new trip begins with the start screen, which shows the relevant limits without asking for the code. OK starts the usual plan even when a shorter show changes the focused button. Pressing another option starts with that one, and it becomes the usual limit. With this setting on, anyone holding the remote chooses the amount, a child too. The code then guards the parents page only: this setting, the code itself, starting a trip over and allowing one more episode.
14. **A scene shows up to twelve steps at once.** The drawings shrink as the number of steps grows, so that two steps, six or twelve all fill the picture.

Following from those, and from reading the code:

15. **Nothing set means no change.** The default is no limit and no asking at the start. Then there is no trip, no scene and no interlude, and every existing test passes unchanged. With asking at the start turned on and no limit set, a trip is still kept, without a scene and without an end, so that the app knows when a new start is: the first episode after two hours without playing.
16. **The fullscreen element becomes the player's container, not the `<video>`.** Nothing can be drawn over a fullscreen `<video>`, and fullscreen can only be entered from a key press or click, so leaving it between episodes is not an option when the next episode starts by itself.
17. **Fullscreen is asked for as soon as the episode page renders**, not when the stream is ready as today. The arrival then plays in fullscreen while the stream loads.
18. **The limit rules are one core module without any DOM**, `BS.limit` in `public/core/limit.js`. Pages ask it questions. It is the only code that reads or writes the limit in `localStorage`.
19. **Episode lengths come from the catalogue.** Estimate a missing length from the preceding episode, or use ten minutes if neither is available. Mark the total as approximate and leave the missing individual duration as a dash.
20. **More than twelve steps scroll.** A limit in minutes on short episodes can mean dozens of steps: 30 minutes of Børnini syngja is about 50 episodes. With more than twelve steps left, the rest is beyond the edge and the picture scrolls one step per interlude. Home comes into view when twelve or fewer are left.
21. **Scenes are made of separate layers that only ever move with `transform` and fade with `opacity`.** The TV's browser can do that without redrawing the picture. Moving shapes inside one big SVG would redraw all of it on every frame.
22. **At the end of a trip the sleeping scene stays in fullscreen.** Leaving fullscreen from there, with the remote's back key, shows the sleep page, which has the same sleeping scene and the lock button.
23. **A forgotten code is reset by clearing the browser's data for the site.** That also clears the watch history. A reset that can be done on screen would be a way round the code for any child who reads.
24. **Everything is kept in this browser's `localStorage`.** Each TV or device has its own limit, code and trip. Nothing about the limit is sent anywhere, apart from the context on error reports (decision 25).
25. **Error reports say what the limit was doing.** `BS.limit` notes trip events with `BS.logEvent` and sets the `limit` context, for example `30 min` or `off`.

Added later, with the user:

26. **A parent can start a trip over.** One button on the parents page, behind the code, clears the current trip whether it is running or asleep. It replaces a separate button for waking the animal.

## Open Points

- **If the container can't go fullscreen on the LG** (chunk 1), the fallback is decided then. The candidates: play without real fullscreen, with the episode page filling the browser window and its header hidden during playback; or leave fullscreen after each episode and wait for OK before the next one.
- **Where the sleep sounds come from** (chunk 8): made in the browser with Web Audio, as in the sample on the design page, or short recorded loops as audio files. Chunk 1 tests both ways of playing on the TVs. Recorded loops would have to be found or recorded, with a licence that allows it.

## Wording

The user has approved the Faroese wording. The rows marked new were added after that and are drafts.

| Where                              | Text                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------- |
| Lock button                        | `Foreldur`                                                                                  |
| Settings question                  | `Hvussu nógv í senn?`                                                                       |
| Settings rows                      | `Partar`, `Minuttir`, `Einki mark`                                                          |
| Setting for the start screen (new) | `Spyr hvørja ferð`                                                                          |
| While a trip exists (new)          | `Byrja av nýggjum`                                                                          |
| While asleep, in the settings      | `Ein partur afturat`                                                                        |
| While a trip runs                  | `Lat sova nú`                                                                               |
| Code                               | `Loynital`, `Vel loynital`, `Skriva tað einaferð afturat`, `Skeivt tal`                     |
| Spelled-out lock                   | `Trýst á: sjey, tvey, níggju, fýra`                                                         |
| Before the last episode            | `Seinasti parturin`                                                                         |
| Sleep page, before the scenes      | `Nú er liðugt. Vit síggjast aftur seinni.`                                                  |
| Asleep, per scene                  | `Lundin svevur. Sov væl!`, `Lundin er mettur og svevur.`, `Lambið er komið heim og svevur.` |

## Rules For Every Chunk

- Follow `AGENTS.md` and [`chrome38-features.md`](chrome38-features.md): ES5 only, no build step, nothing generated. The drawings are SVG written by hand in the component's `.html`.
- With no limit set, the app behaves exactly as before the chunk. The existing e2e tests are the proof, and they pass unchanged unless the chunk says otherwise.
- Animation uses `transform` and `opacity` only. Chrome 38 needs the `-webkit-` prefix for `animation` and `@keyframes`, so every keyframe animation is written twice, prefixed and unprefixed. Chunk 1 adds this to `chrome38-features.md` and a scan pattern for an `@keyframes` without its `@-webkit-keyframes`.
- Times that tests need to shorten are properties, as `BS.data.loadShowsTimeoutMs` is: `BS.limit.restMs`, `BS.limit.now`, the scene's speed.
- New UI text is Faroese, from the table under Wording.
- Delete what a chunk makes unused, in the same chunk.
- If a chunk turns out bigger than described, split it rather than leaving it half done.

---

## Chunk 1: Fullscreen On The Player's Container, And The TV Test

**Why first:** everything the child sees between episodes depends on drawing inside fullscreen. If the LG can't do it, the design changes, and it is far cheaper to know before anything is built on it. A visit to the TV is the expensive part, so this chunk also answers the three other questions that only the TV can: how smoothly it animates, whether it plays sound nobody pressed a button for, and whether the remote's number keys reach the page.

**Player** (`components/player/`), permanent:

- The container (`.player`) goes fullscreen instead of the `<video>`. `isFullscreen` and `requestFullscreen` take the container. The class that hides the pointer moves to the container.
- In fullscreen the container fills the screen and the video fills the container. The rule is written once per pseudo-class (`:-webkit-full-screen`, `:fullscreen`), because Chrome 38 drops a whole rule when its selector list has a pseudo-class it doesn't know.
- The fullscreen button inside the browser's own video controls would put the `<video>` alone in fullscreen again. Hide it with `video::-webkit-media-controls-fullscreen-button`. The page's own fullscreen button stays.
- An overlay slot: `showOverlay(element)` puts an element over the video, filling the container, and `hideOverlay()` removes it. While an overlay shows, the browser's controls stay off.
- `load({ src, poster, autoplay })`: with `autoplay: false` the source loads but waits, and a new `play()` starts it once it is ready. That lets the next episode load during an interlude.
- `exitFullscreen()`, for the end of a trip.
- The idle logic that hides the controls, the error recovery and the reports stay as they are.

**Episode page:** asks for fullscreen when it renders (decision 17). The player still asks again when the stream is ready, which does nothing if it is already fullscreen.

**TV test page** (`pages/tv-test/`, address `#/tv-test`), temporary, linked from nowhere, deleted in chunk 9:

- **Interlude test.** Plays Børnini syngja, whose episodes are about 36 seconds long, with a placeholder interlude of 8 seconds between episodes. The placeholder is built the way the scenes will be: a few layers moved with `transform`, one keyframe loop and one `opacity` cross-fade. It shows the measured frames per second.
- **Sound test.** Two buttons, one playing a soft tone through an `<audio>` element and one through Web Audio. The placeholder interlude also tries both by itself, and the page shows which ones played.
- **Key test.** Shows the key code of every key press, once with nothing focused and once with a password field focused.
- **Send button.** Sends the results as one report through `BS.logError`, so they can be read in PostHog and don't have to be written down.

**Tests**

- Player component test: the container is the element asked to go fullscreen; `showOverlay` and `hideOverlay`; `autoplay: false` waits for `play()`.
- All existing playback e2e tests pass. The comment in the test about reusing the `<video>` is updated: the container keeps fullscreen now.

**TV check, on the LG and on the Samsung.** This is the gate.

| Check                                                                                         | If it fails                                                    |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| An episode plays fullscreen, filling the screen, as before                                    | The fallback under Open Points                                 |
| The remote still pauses, seeks and shows the controls, and they hide again after 4 seconds    | The player gets its own handling of those keys                 |
| The next episode keeps fullscreen                                                             | The fallback under Open Points                                 |
| The placeholder interlude shows over the video in fullscreen, and the next episode then plays | The fallback under Open Points                                 |
| The placeholder moves smoothly, about 20 frames per second or more                            | Simpler scenes: fewer layers, no cross-fade, shorter movements |
| A tone plays by itself during the interlude, through either way                               | The app sleeps without sound on that TV                        |
| Number keys show a key code                                                                   | The code is entered with the on-screen digits only             |

---

## Chunk 2: Episode Lengths In The Catalogue

**Why here:** the 5-minute rule and the number of steps in a scene both need an episode's length before it plays. It is independent of everything else.

- `Episode` in `scripts/shared-types.d.ts` gets `durationSec: number | undefined`.
- `scripts/scrape.ts`: after an episode's `mediaId` is found, fetch its master playlist from `vod.kringvarp.fo`, then the first stream's playlist, and add up its `#EXTINF` lines, rounded to whole seconds. That is two small requests per episode, about 2,700 for the whole catalogue, run through their own queue with low concurrency. A failure logs a line and leaves the length out.
- `tests/unit/catalogue.test.ts`: every length that is there is a positive number, and episodes with video but no length are listed as a diagnostic, the way episodes without video are.
- `tests/fixtures/shows.json` gets lengths, with one episode left without, for the fallback.
- Run `node --run scrape` and look over the diff of `public/assets/shows.json`. Apart from whatever changed at KVF, it should only add `durationSec` lines.
- `AGENTS.md`: the scraper's description.

---

## Chunk 3: The Limit Rules

**Why here:** the rules are the part most worth getting exactly right, and they can be written and tested with no UI at all.

**New module** `public/core/limit.js`, `BS.limit`, loaded after `core/watched.js`. It keeps one `localStorage` key, `limit`:

```js
{
	unit: 'episodes', // or 'minutes' or 'none'
	amount: 3, // 1 to 12 episodes, or 15 to 150 minutes
	askAtStart: false,
	code: '1234', // missing until the parents choose one
	lastScene: 'puffin',
	trip: {
		scene: 'lamb',
		episodes: 2, // counted so far
		queue: ['episode-id'], // remaining IDs, including the current episode
		playedSeconds: 1290,
		lastPlayedAt: 1798380000000,
		lastDurationSec: 645,
		extraEpisodes: 0, // "one more episode" from a parent
		asleep: false
	}
}
```

What it answers and does:

- `getSettings()` and `setSettings({ unit, amount, askAtStart })`.
- `status()`: `'off'`, `'awake'` or `'asleep'`. It first drops a trip whose `lastPlayedAt` is more than `BS.limit.restMs` ago. It is `'off'` only when there is no limit and no asking at the start.
- `needsStart()`: whether the start screen should show, which is when asking at the start is on and no trip is running.
- `mayStart(episode)`: decisions 4 to 7. Always true with no limit and with no trip running.
- `started(episode, show, preview)` starts a trip and saves the planned IDs for a limited trip. Without a preview it computes the same list directly.
- `played(seconds)`, `ended(durationSec)` and `left(fractionPlayed)`: the counting.
- `preview(show, episode, choice)` returns the playable episodes, total seconds and whether any lengths were estimated. It changes no state. After an episode counts, `nextEpisode(show, episode)` follows the remaining saved IDs. A missing planned video ends a limited trip. `getTrip()` gives the counted and total steps.
- `sleep()`, `reset()` and `oneMore()`, for the end of a trip and for the parents page. `reset()` clears the trip, running or asleep, and leaves the limit and the code alone. The next episode then starts a new trip.
- `hasCode()`, `checkCode(code)` and `setCode(code)`.
- `BS.limit.now` returns the time, so tests can set it. If the clock has gone backwards past `lastPlayedAt`, the rest starts again from now.
- Like `BS.watched`, it survives broken or unavailable storage: it logs with `BS.logError` and behaves as if no limit were set.

**Unit tests** (`tests/unit/limit.test.ts`), with a fake `localStorage` and clock:

- The worked table from the design, 30 minutes on real lengths: Timmy tíð gives 3 episodes, Mouk 3, My little pony 1, KAKUMiKS 1, a 75-minute film 1.
- Six 5-minute episodes fill 30 minutes, even when the player reports a second less per episode.
- Episodes mode, including an episode left after more and after less than half.
- A missing length falls back to the last one played, and to "allowed" when that is unknown.
- The rest: asleep before two hours and awake after; a half-used trip is gone after two hours; the clock going backwards.
- `oneMore()` allows exactly one more episode.
- `reset()` during a trip and while asleep: the next episode is the first of a new trip.
- `needsStart()`: true before a trip and false during one; true again after the rest; with no limit set, a trip is still kept and never ends.
- The stored format, and broken storage.

---

## Chunk 4: Enforcing The Limit, With A Plain Sleep Page

**Why here:** it joins the rules to playback with the least possible UI, so the logic can be tested end to end before any drawing exists. Nothing on screen can set a limit yet, so nothing changes for users.

**Player:** a new option, `onTime(position, duration)`, called from the video's `timeupdate`.

**Episode page:**

- On arrival the page calls `BS.limit.started(episode, show)`.
- While playing: adds up forward movement of the position in steps under two seconds, so seeking isn't counted, and passes it to `BS.limit.played`. `BS.limit` writes to storage at most every ten seconds.
- At the end of each episode, call `BS.limit.ended` then `BS.limit.nextEpisode`. A limited trip sleeps at the end of its list. The last interlude stays in fullscreen until the viewer leaves it.
- When the page is left during an episode: `BS.limit.left(fractionPlayed)`.

**Routes** (`core/routes.js`): every route first asks `BS.limit.status()`, and shows the sleep page when the app is asleep. The episode route also asks `mayStart`, and ends the trip when the answer is no (decision 7). The start screen comes in chunk 5. The not-found page is covered too.

**Sleep page** (`pages/sleep/`): for now only the text. Every 30 seconds, and when the tab becomes visible, it asks `status()` again and calls `BS.router.refresh()` once the app is awake, which shows the page the address is for.

**Tests**

- E2E, with a limit put into `localStorage` before the app loads: a trip of two episodes plays two and then shows the sleep page; every address shows the sleep page while asleep; after the rest, moved forward with Playwright's clock, the grid is back; a limit in minutes with the fixture's lengths; picking an episode that doesn't fit ends the trip.
- Player component test for `onTime`.

**TV check:** together with chunk 5, since the TV can't set a limit before it.

---

## Chunk 5: The Parents Page, The Lock And The Start Screen

**Why here:** it makes the limit usable. After this chunk the feature does its job, with a plain sleep page.

**New component** (`components/limit-select/`): `BS.components.limitSelect({ choices, onChange, onPreview })`. It is the question `Hvussu nógv í senn?` with up to twelve episode counts, up to seven minute values and `Einki mark`, as native buttons. One button is lit across the rows. It returns `{ element, setValue, focus }`, where `focus` focuses the lit button. The start screen supplies the optional `onPreview` callback. The parents page saves only on activation.

**Page** (`pages/parents/`, address `#/foreldur`, never replaced by the sleep page). It has two steps, and the lock is asked for on every visit:

1. **The lock.** With no code chosen: four random digits spelled out in Faroese words, pressed on a row of digit buttons, and after that the offer to choose a code, entered twice. With a code: the code, shown as dots. Three wrong tries give a wait of 30 seconds. If chunk 1 showed that number keys reach the page, they type digits as well.
2. **The settings.** The `limitSelect` component, where pressing a button saves at once. Then `Spyr hvørja ferð`, lit when asking at every start is on. Below, only when they apply: `Byrja av nýggjum` whenever a trip exists, running or asleep, `Ein partur afturat` while asleep, and `Lat sova nú` while a trip runs. `Byrja av nýggjum` clears the trip: nothing is counted any more, the app is awake, and the next episode starts a new trip with a new animal, after the start screen if that is on. A button to change the code, and the back button, which returns to the front page or the sleep page, whichever opened this one.

The buttons use the native `button` element. The start screen handles arrow keys using the positions of the buttons in each row. OK activates the focused button.

**Start screen** (`pages/start/`), shown by the episode route in place of the episode page when `BS.limit.needsStart()`:

- On touchscreens, tapping a limit updates the preview, even for the already selected option. Only `Spæl` saves the choice and starts playback. Phones keep the count, runtime and play button at the bottom while the list scrolls. On a TV, OK or a pointer click starts playback directly.
- Moving focus updates a preview of the episodes and total time. Show up to six episodes in full. Longer lists show the first four, the number in between and the last. Explain a time overrun before OK. A sleeping animal marks the end of a limited trip.
- The parents page keeps every preset. At the start, cap episode counts at the playable episodes left. Hide minutes for a single episode. Keep the shortest preset for each distinct list that fits within the five-minute grace period. Omit presets longer than the remaining runtime unless one is needed to finish more than twelve short episodes. Hide an empty minute row. `Einki mark` always remains available because it leaves the app awake.
- Focus the visible option that plays the usual list. Accepting it preserves the saved preference for future shows. A different choice becomes the new usual limit. Pressing OK calls `BS.limit.started(episode, show, plan)` and refreshes the route in the same gesture so the player can enter fullscreen.
- The back button returns to the show page without starting a trip.
- It shows once per trip. Moving on to the next episode, or picking another one during the trip, doesn't show it again. While the app is asleep, the sleep page shows instead.

**Entry points:** a lock icon button with `aria-label` and `title` `Foreldur`, in a toolbar on the front page and on the sleep page. The `icon` sprite gets `icon-lock`.

**Focus:** on the lock, the first digit; on the settings, the lit button; on the start screen, the lit button; on the sleep page, the lock button.

**Tests** (e2e): choosing a code through the spelled-out lock; a wrong code and the wait; setting 2 episodes and running a trip to the sleep page; `Ein partur afturat` plays exactly one more; `Byrja av nýggjum` while asleep wakes the app, and during a trip gives the full limit again; `Lat sova nú`. With `Spyr hvørja ferð` on: the start screen shows before the first episode and not before the second; pressing the lit option plays with the usual limit; pressing another option plays with that one and it is the lit one next time; the start screen shows again after the rest. A component test for `limitSelect`: the lit button for a given value, `onChange` on a press, and `focus`.

**TV check:** enter the code with the arrow keys, with the pointer and with the number keys. Set a limit of two episodes, let a trip run to the sleep page, and check that no address gets past it. Wake it with `Byrja av nýggjum` on the parents page. Check that the 12 episode buttons and 7 minute buttons can be reached with the arrow keys. Turn on `Spyr hvørja ferð` and start a trip through the start screen, once with OK on the lit option and once by moving to another.

---

## Chunk 6: The Scene Component And The Puffin's Flight

**Why here:** the limit works, so this chunk is only about what the child sees. One scene first, to settle the component and its place in the flow before drawing three.

**New component** (`components/scene/`): `BS.components.scene({ scene, total, done })` returns:

- `element`
- `arrive(callback)`: the animal comes into the picture
- `step(callback)`: the animal takes one step, and the day moves on
- `fallAsleep(callback)`: the animal settles and closes its eyes
- `stir()`: one eye opens and closes again, for a key press while asleep
- `destroy()`

How it is built (decisions 14, 20 and 21):

- The picture is designed in a box of 960 by 540 and scaled to its container with one `transform`.
- The sky is three stacked layers, day, dusk and night, cross-faded with `opacity` by how far the trip has come. The sun, the moon and the stars are layers too.
- The ground and each islet, the animal, and the `Z`s are separate layers, each a small inline SVG from a `<template>` in `scene.html`. Movement along a path is a loop on `requestAnimationFrame` that sets `transform`. Loops that repeat, such as the wings, the breathing and the `Z`s, are keyframe animations.
- Up to twelve steps show at once. The spacing between steps and the size of the animal, the islets and the other drawings follow from the number of steps, so two steps fill the picture as well as twelve do. With more than twelve, the world layer scrolls one step per interlude.
- A caption in the corner, `Seinasti parturin` before the last episode and the scene's own line when asleep.
- `BS.components.scene.speed` scales every duration, for tests.

**Episode page**, with a limit set:

- First episode of a trip: the scene shows in the player's overlay and the animal arrives, while the stream loads with `autoplay: false`. Then the overlay goes and the episode plays.
- At each episode end the scene uses the count and total from `BS.limit.getTrip()`. The animal takes one step and the next planned episode plays.
- End of the trip: the last step, then `fallAsleep`. The scene stays in the overlay, in fullscreen (decision 22). A key press calls `stir()`. When fullscreen is left, `BS.router.refresh()` shows the sleep page.

**Sleep page:** shows the trip's scene, asleep, in place of the text.

**Tests**

- Component: the steps drawn for a given `total` and `done`; `step` calls back and shows one more step done; twelve steps all lie inside the picture without overlapping; more than twelve steps scroll; the asleep state.
- E2E, with the speed turned up: the arrival shows before the first episode; an interlude shows between two episodes and the next one plays by itself; the trip ends on the sleeping scene; the sleep page shows the scene.

**TV check:** a trip of three episodes on Børnini syngja. The arrival, the interludes and the end, all in fullscreen. Smoothness. Back key from the sleeping scene. Then a trip of twelve episodes, to see whether the small drawings are still clear from the sofa.

---

## Chunk 7: The Fish And The Lamb, Picked At Random

- Two more scenes in the `scene` component: the puffin eating a row of fish, where the fish land one at a time on arrival and the belly grows, and the lamb jumping stone walls to the house with the turf roof. Both show up to twelve steps at once, with the fish in two rows of six when there are more than six. Beyond twelve, more fish slide in and the walls scroll.
- `BS.limit.started` picks at random among the scenes other than `lastScene`.
- Component tests for each scene's steps and asleep state. A unit test that the same scene is never picked twice in a row.

**TV check:** start trips until all three have shown.

---

## Chunk 8: Sleep Sounds And Dimming

- The source of the sounds is settled first (Open Points), with the result of chunk 1.
- The `scene` component plays the sound from `fallAsleep` on, in time with the breathing animation: about one breath every four and a half seconds. Each scene has its own night sound under it.
- After three minutes asleep the sound fades to nothing and a dark layer fades in over the scene, leaving the animal just visible. A key press brings neither back; it only makes the animal stir.
- The sleep page does the same, measured from when the trip ended, so opening it an hour later is silent and dim.
- Where the browser refuses to play sound, nothing is reported as an error and the scene sleeps silently.

**Tests:** component tests that the sound starts with sleep and that the dimming and the fade come after the set time, with the times shortened.

**TV check:** listen. Loudness against normal programme volume, and whether the breathing sounds mild.

---

## Chunk 9: Cleanup

- Delete `pages/tv-test/`, its route and its `<script>`.
- The episode page's fullscreen request at render is refused on the Samsung every time, and the player's request when the stream is ready then works. A refusal of the first request becomes a breadcrumb instead of an error report. A refusal of the second is still reported.
- `AGENTS.md`: the limit, the trip and the scenes in "Runtime Architecture"; the `limit` key next to `watched`; the sleep and parents pages in the list of pages; the fullscreen container in the player's description.
- [`component-model.md`](component-model.md), if the `scene` component added anything to the model, such as the overlay slot.
- Mark this plan as implemented, with the TV checks that are still open.

## After The Plan

Ideas that came up and were left out. None is needed for the above.

- A setting that waits for OK before each next episode, for parents who don't want any autoplay.
- A curfew: asleep between two times of day, whatever the limit.
- A small sign of the trip on the front page and the show page.
- Episode lengths on the tiles. Added while this plan was being implemented, after chunk 7: the episode tile and start screen both show the running time as `m:ss` or `h:mm:ss`.
