# Habits: model, placements and the choices still open

Status (Dec 11, 2026): **brainstorming, nothing built**. The design canvas is artifact `1317ec68-9375-4861-a0ed-8b652c5c303c` ("Tracker habits — design boards", boards A–H). The user picked the scope: beside the clock, shutdown catch-up, and breaks + the week strip. A Stats card ("do habits help your focus?") was offered and **not chosen**, so it stays out until the user asks.

## The habit model (proposed, follows the research)

| Field | Meaning | Why |
|---|---|---|
| `name` | Short, a behaviour ("Walk outside"), not an outcome | Habits are behaviours (Harkin: monitor what you want to change) |
| `when` | `first` (before the first session) · `after` (after any session) · `break` · `shutdown` · `any` | Event cues beat reminders (Stawarz 2015). The tracker owns these events |
| `cue` | Optional free text: "After I make coffee" | An if-then plan in the user's words |
| `target` | Times per week, 1–7 (Every day = 7) | Weekly counts, not chains. A target below 7 is an emergency reserve (Sharif & Shu) |
| `small` | Optional small version ("to the corner and back") | Offered the day after a miss. Doing it counts in full |
| `breakIds` | Break activities that tick it | Breaks already log these; no double entry |
| `paused` / `pausedUntil` | Pause for travel or illness | A paused week has no target |
| `graduatedAt` | Retired because it's automatic | The app should stop being needed (Renfree 2016) |

- **At most 5 active habits.** The editor shows "4 of 5 habits in use".
- **Weeks run Monday to Sunday**, like the Stats week bands. A habit added mid-week gets a target scaled to the days left.
- **Data (proposed):** one doc `users/{uid}/meta/habits` = `{ list: [...], days: { [date]: [habitId] } }`, guest copy in `localStorage[dwt_guest_habits]`. The existing `meta/{id}` Firestore rule covers it, the same way as `meta/shutdowns`. Break ticks are written as ordinary entries in `days`, with the source not stored. A day is dated by the device's local date, like sessions.

## Rules every board follows

1. **No streak number, flame, chain, red or "missed".** Progress reads "N of target this week". Unticked is just unticked.
2. **One tap ticks, a second tap unticks.** No confirm, no note required.
3. **No push reminders.** A habit appears at its `when` moment inside a card that is already on screen.
4. **Habits stay out of sight while a session runs.** Focus mode never shows them.
5. **Kind copy after gaps.** After a miss the only change is the hint line offering the small version.
6. **Ticks for the past** are fixed in the Journal (board G3) or at shutdown, never through a separate history screen.
7. Habit colour is `--green` (`#34A853`), the colour the tracker already uses for goals and CLOSE THE DAY. Journal type colours stay with entry types.

## Beside the clock (choose one: A, B or C)

The block sits above TO-DO in the panel (`.journal-section`). On phones it goes in the same stack, above the clock (to-dos come first at every width). No new nav tab: below 480px the tab bar already hides its icons to fit four.

- **A · Rows with the week** (board `Main`): one row per habit with a tick circle, name, `when` hint, 7 week dots (filled = done, ring = a past day not done, faint = days to come) and "3 of 5". It shows the most, at about 50px per habit, so 5 habits push the to-dos down on a phone.
- **B · One row of chips** (board `ClockChips`): wrapping chips styled like the distraction chips, each with a tick dot and "3/5". It takes about 40px whatever the count. The week view moves to the Journal (G).
- **C · Habits at their moment** (board `ClockMoments`): habits appear in the **Now card** at their moment: morning before the first session, right after a session or in a break, and the evening after shutdown. Nothing shows during a session. A quiet "HABITS 2 of 5 · show all" line at the bottom lets you tick anything at any time. This uses the research most directly (event cues) and adds the least clutter, but it is the most work: it hooks into START, the stop and park flow, breaks and shutdown.

**Recommendation:** C, with B's chips as the "show all" list. A is the fallback if the moments feel hidden.

## Shutdown catch-up (choose one: D or E)

This goes in step 1, "Today, briefly". The other steps are untouched, and the four-step order never changes (shutdown rule).

- **D · A Habits card** (board `ShutdownA`): a third card after Moved forward lists every habit with a tick circle and "N of target this week". A `when: shutdown` habit gets a small "tonight" tag. It's clear, and it adds about 150px to the step.
- **E · Inside Moved forward** (board `ShutdownB`): ticked habits are listed as "habit ✓" lines next to sessions and to-dos. Unticked ones become dashed "+ Also did: Read" chips, and "2 of 4 habits" joins the figures at the top. It's the lightest option and the most in the spirit of the shutdown ("what moved forward").

**Recommendation:** E. It keeps step 1 at about two minutes, and its framing matches the shutdown research ("no misses").

The graduation question (H5) is asked here, at most once every 4 weeks per habit.

## Breaks (board `Breaks`)

- A break card linked to a habit not yet done today shows "○ Counts for Walk outside" in green, and the suggestion score gives it a lift (add it to the smart-suggestion algorithm, about +6, the size of the long-session boost). Once the habit is done today, the tag goes quiet ("Walk outside · done today") and the lift stops.
- **DONE and END EARLY both tick the habit**, with a toast: "Walk outside ticked · 4 of 5 this week · Undo".
- Links are set in the habit editor ("Ticked by these breaks"). This could be mirrored in the break library editor later.

## Journal week strip (choose one: G1, G2 or G3)

- **G1 · A second row of dots**, one per habit in a fixed order, under the journal-entry dot. It shows which habit is slipping, but it is busy with 5 habits.
- **G2 · A thin ring around the date** filled to the day's share of habits. It's calm, but it hides which habit and reads like a score.
- **G3 · Strip unchanged, one line on the Day pane**: "HABITS ✓ Walk ✓ Stretch · Plan the day" above the timeline. Tap a name to fix that day.

**Recommendation:** G3. Add G1 only if the user wants the week at a glance. G3 is also the place to fix past days.

## Edge states (board `States`)

1. The day after a miss: the hint line becomes "Small version is fine today: …".
2. Target met: the row goes quiet, the circle turns dashed and the hint reads "Done for this week". It can still be ticked ("6 of 5").
3. Paused: dimmed, "Paused until Monday", count "—", moved to the bottom.
4. New mid-week: the target is scaled to the days left, and the hint adds "new this week".
5. Ready to graduate: after the target is met in **7 of the last 8 weeks** (not "8 in a row", which would be a streak), shutdown step 1 asks "Does it happen without thinking now?" with **Graduate** / **Keep tracking**. Graduated habits are listed in the editor and can come back.

## Second round: how it feels (boards I–L, from the app research)

Drawn after `reports/Habit tracker app landscape.md`.

**Decided by the user (12 Dec 2026):**
- **I1:** tap with the richer response. Hold was not chosen.
- **K2:** no "Every day" habits; targets run 1–6 a week, so every habit has a free day.
- **L1:** plain "N of target" counts; no strength score.
- **J1 + J3 together:** the shared plant for delight, and the 12-week grid for the honest look back. J2 was not chosen.

Whole-screen boards (proposals) show where habits sit in the full app:
- **Journal:** the Day pane gets one HABITS line under the rolling 7-day strip (G3). In the List & Search pane, a green "Habits" chip next to the entry-type chips swaps the results for the J1 plant and the J3 12-week grid, so there's no new tab.
- **Break tab:** break cards linked to a habit show "Counts for …". RECENT BREAKS shows the habit a break ticked. In Customize Library, each activity has a "Counts for" picker.
- **Evening:** shutdown step 1 shows E. Once the day is closed, the "After shutdown" habits appear in the Now card.
- **Stats:** unchanged.

The placement picks (A/B/C, D/E, G1–G3) are still open. The combined "a day with habits" row uses the recommended C, E and G3 so they can be judged together.

- **I1 · Tap, richer response** (`TickTap`): one tap as before, but the ring closes, fills, the check draws, a short spring, the count lifts, all within about 400 ms. A soft two-note Web Audio chime, and a 12 ms `navigator.vibrate` on Android. An Undo toast.
- **I2 · Hold to tick** (`TickHold`): press and hold (0.5 / 0.7 / 1 s to compare) while a ring fills and the circle swells. Letting go early shows "Hold until the ring closes". Tapping a done circle unticks it, and Enter or Space ticks at once. On iPhone the web can't buzz at the end of a hold.
- **I3 · Three sizes of celebration** (`Celebrate`): every tick (about 400 ms); week's target met (a small particle burst and a line of text, at most once a week per habit); graduation (a plant grows in, about 1.5 s, once per habit). Reduced motion keeps the colour and words but drops the movement.
- **J1 · One shared plant** (`PlantShared`): it lives in the Journal week and the shutdown. Ticks add leaves and height, and weeks at target make it fuller, then it flowers. Stages: seed, sprout, seedling, young plant, bush, in flower. It only ever gains.
- **J2 · A plant per habit** (`PlantPerHabit`): graduated habits move to a "Planted" bed. Too much picture for beside the clock, so it belongs on a Journal habits view.
- **J3 · No plant** (`CountsGrid`): a 12-week grid, one square per week shaded by share of target, plus a total of weeks at target that only goes up.
- **K1 / K2 · Rest** (`RestPause`): K1 keeps "Every day" habits and adds "Rest today" in a ⋯ menu, shown as a moon, which lowers the week's target by one (two rests a week at most). K2 drops "Every day" altogether, so the highest target is 6. The same board has pause presets: just today, until next week, rest of the month, until a date, until I resume (90 days at most).
- **L1 / L2 · Counts or score** (`ScoreVsCounts`): L1 is plain "N of target". L2 is a Loop-style strength ring with a 12-week line that dips after a missed week but never resets. The research leans to L1, with L2 at most in a weekly review.

Rule for every growth visual: **it only ever gains**. A plant that wilts after a miss would be a streak in disguise.

## Not in scope yet

The Stats card on habits and focus (not chosen), habit notes, a habit strength score (Loop-style smoothing), reminders (rejected by the research), sharing.
