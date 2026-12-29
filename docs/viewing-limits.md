# Viewing limits

The family wants a stopping point that a small child can anticipate. Once the animal shows three steps, the child expects three episodes and then sleep. Parents need to know how long those episodes will take, especially when the last one runs past a minute limit.

A **trip** is one sitting. It can span shows, page changes and reloads on the same device. With the default **Einki mark** and no start prompt there’s no trip, no animal and no enforced rest. Reaching the end of a show leaves the app awake.

## Who chooses

[Foreldur](http://localhost:4387/#/foreldur) is available from home and the sleep page. Until a parent sets a four-digit code, the lock asks for four random digits written as Faroese words. Back skips setting a code.

Three wrong attempts trigger a 30-second wait. Leaving and reopening the parents page preserves both the attempt count and the wait. There’s deliberately no on-screen reset a child could use. Clearing site data resets the code **and loses the device’s watch history and settings**.

Parents can choose 1–12 episodes, a minute preset or no limit. **Spyr hvørja ferð** is off by default. Turning it on lets anyone holding the remote, including a child, choose the limit at the start of each trip without unlocking the parents page. Even an unlimited choice then keeps track of the sitting so the question comes up only once.

On the [start screen](../public/pages/start/start.js), moving focus previews the episode count and full running time, even when it exceeds the selected minutes. When the list ends in sleep, the animal of the coming trip lies asleep under it. The [limit store](../public/core/limit.js) draws that story the first time the start screen asks and saves the promise, so Back, a reload or another tab shows the same animal and the trip then gets it. Even a long list keeps the first few episodes and the last one visible so parents can see where the trip ends. OK or a pointer click starts playback. Touch lets the viewer explore first and requires **Spæl**. Back leaves the choice unsaved.

The start screen removes unreachable counts and redundant minute choices. Initial focus represents the usual **list**. If the usual limit is six episodes and only two remain, OK plays two and preserves six for the next show. A different choice becomes the usual limit. Unlimited stays available even when it plays the same list, because the ending is different.

## What counts

- **Never cut a programme short.** The first playable episode always fits, even a film longer than the entire budget. A minute limit can add another episode only while time remains and its end would be at most five minutes over. For 30 minutes, three 11-minute episodes fit. Two 15-minute episodes leave no time to start a third, however short.
- **Plan once.** Stop at the end of the show or the first entry without video. Estimate a missing duration from the previous one, otherwise ten minutes. Mark the total as approximate and leave the missing duration as a dash.
- **Play what was promised.** Autoplay follows the saved broadcast IDs. A seek, rounding error or catalogue insertion can’t add another episode. If a planned video disappears, the limited trip ends. A new selection can replace the remaining list, even across shows, but cannot add steps. Under a minute limit it must fit the budget left after actual playback or the trip ends.
- **Watched and counted differ.** Reaching the end earns _Sæð_ and counts the episode. Leaving after **more than half** has actually played also spends a step, without a watched marker. Exactly half is insufficient. Seeking ahead doesn’t count as watching that time.

See [how the app carries the plan across episodes](architecture.md#when-an-episode-ends), [rule examples](../tests/unit/limit.test.ts) and [full trips](../tests/e2e/limit.spec.ts).

## What ends a trip

When the last episode finishes, the animal takes its final step and falls asleep in fullscreen. Back reveals the same sleeping animal with access to **Foreldur**. Sleep covers every other address, including the demo and unknown links.

Leaving early can use the last step without showing that ending. If the viewer leaves after more than half of the last planned episode, they can still browse. The [next attempt to play](../public/core/routes.js) puts the app to sleep. A parent’s extra episode is a special case. As soon as it counts, the app goes back to sleep, even if the viewer left early.

**Two hours without playback** clear either a sleeping or an unfinished trip. The clock runs from last playback. The separate fade into darkness runs from falling asleep. Waking on an episode address returns to the show so an unattended TV can’t start playing. After a long pause mid-episode, only new playback counts towards the new trip.

| Parent action      | Effect                                                                      |
| ------------------ | --------------------------------------------------------------------------- |
| Lat sova nú        | End a limited trip early. The animal can appear already asleep.             |
| Ein partur afturat | Allow exactly one more episode, even after an early stop. Then sleep again. |
| Byrja av nýggjum   | Clear a running or sleeping trip. Keep the code and preferences.            |
| Change the limit   | Keep progress but discard the old plan. Removing the limit wakes the app.   |

Storage can fail on a TV. A failed settings change must leave the previous choice visible. If starting or finishing a trip can’t be saved, playback can continue without enforcement for that session. The next visit uses the saved preferences. A failed write must never trap the viewer at the prompt or prevent a rest from ending.

## Faroese wording

The family approved these phrases. **Spyr hvørja ferð** and **Byrja av nýggjum** were later additions, outside the original wording review.

- **Foreldur** · **Hvussu nógv í senn?** · **Partar** · **Minuttir** · **Einki mark**
- **Loynital** · **Vel loynital** · **Skriva tað einaferð afturat** · **Skeivt tal** · e.g. **Trýst á: sjey, tvey, níggju, fýra**
- **Lat sova nú** · **Ein partur afturat** · **Seinasti parturin**
- _Lundin svevur. Sov væl!_ · _Lundin er mettur og svevur._ · _Lambið er komið heim og svevur._
- The original text-only ending was _Nú er liðugt. Vit síggjast aftur seinni._
