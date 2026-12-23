# Food marks: decisions so far

Status (Dec 23, 2026): **built** in `tracker/js/food.js` (see "Food marks" in `tracker/FEATURES.md`). `tracker/tests/food-demo.html` is the real tracker on made-up data (untracked). Food marks are separate from habits: they happen every day and they have an "off" state, which habits don't.

## Decided by the user

- **Three marks a day:** Breakfast, Lunch, Dinner. A tap goes yellow (not filled) → green ✓ (healthy) → ✕ (off) → yellow.
- **✕ is soft red:** a muted red tint with a coral ✕, on every surface. Grey (too quiet) and full red were compared side by side and not chosen. This is the one exception to the habit rule "no red".
- **After ✕, two optional taps for any meal:** "What was it?" (Bread, Sweets, Fried, Takeaway, Too much), then "Why?". Each has **+ Other** to type your own (30 characters) and can be skipped. The last three typed answers stay as choices for that question, "pizza" and "Pizza" count as one, and typed answers count in the stats. Typed text must be escaped wherever it is shown.
- **"Why?" is borrowed from the Ate app** because the user liked it. The starting choices are ours: No time, Craving, Stressed, Bored, With friends, No options (nothing healthy around). Keep them short, since they show under the meal's name.
- **Stats lead with the cause:** the plan line reads "Lunch slips most, usually bread when there's no time", and Month and the Stats card count causes.
- **All stats sit behind one button** in the FOOD row beside the clock (chart icon + "78% last 7 days"), which opens a pop-up. An always-visible card on the first page was tried and dropped.
- **Readable in one look:** no colour key to match. Say it in words and use the same ✓ / ✕ as the first page.
- **Week view:** the ✓ / ✕ table of the last 7 days, today last on the right, no future days. Then the plan ("Next lunch, I'll have …") and the 12-week line. A calendar with meal counts was tried here and rejected.
- **Month view:** no future days. A small ring per day (solid = fully healthy), a count per meal, what got in the way.
- **The month is a calendar pad whose page turns** (`tracker/js/flip.js`), after a [subscription calendar the user liked](https://x.com/marten_maxxx/status/2135395547121176906). The user asked for WebGL and for grabbing the page by hand; arrows work too. Ours: up = later, down = earlier; pulling past this month lifts the page a little and drops it; days stay buttons. Keep the flip off week views and the timer: it suits something opened now and then.
- **Header line removed** (app name, palette, email). The palette icon ends the tab row, and its sheet is now called Settings and holds the account. The installed Mac app keeps an empty strip to drag the window.

- **Placement is a setting, synced to the account:** Menu bar (default), Beside clock, Side panel, Top strip, Under START, Like to-dos. Under START is below the fold on a normal laptop window.

## Built from the demo, not discussed one by one

- Journal: three dots per day in the week strip, and the chosen day's meals can be fixed there. Days before the first mark show no dots.
- Shutdown step 1 shows the marks.
- The Stats card uses the same rolling 7-day blocks as the pop-up, so the numbers agree.
- With under 5 marked meals the pop-up says "Just getting started" instead of judging the week.

## Rules

1. Unfilled meals never count against the percentage: it is healthy ÷ marked.
2. No streaks, and no scolding copy ("A mixed week", not "A bad week").
3. The user decides what "healthy" means; the app doesn't judge the food.
4. The FOOD row hides while a session runs.

## What Ate does (checked Dec 23, 2026)

- On-path / off-path means [whatever the user decides](https://help.atemate.com/en/articles/3738160-how-do-i-choose-if-my-food-is-on-path-or-off-path); off-path "is not a failure" and can be changed later. Same stance as our ✓ / ✕.
- Questions and answers are [editable, single or multiple choice, and can be hidden](https://help.atemate.com/en/articles/5473612-custom-questions-and-answer-set). Answers become [bar charts](https://help.atemate.com/en/articles/9473176-insights-meal-q-a-bar-charts).
- Its exact list of "why" answers wasn't found: the help page shows it only as an image.
- Suggested leaving out: photos, calories, how the meal tasted, where and with whom, asking before eating, AI coach. Each adds work to three quick taps.

## Evidence

- Simplified food tracking was logged on 97% of days against 49% for detailed tracking, with near-equal weight loss, in a pilot of 38 people. **Limited.** [PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9795401/)
- Diet apps are linked with guilt and pressure in some studies, but no cause is shown. **Limited.** [Review](https://uhra.herts.ac.uk/id/eprint/27021/2/wallace-et-al-2025-a-systematic-search-and-review-focusing-on-the-influence-of-health-tracking-technologies-on-eating.pdf) No study was found that tests red against grey marks.
- The plan line is an implementation intention; see [research.md](research.md).
