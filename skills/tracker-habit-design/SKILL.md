---
name: tracker-habit-design
description: Research and design decisions for habits in the Deep Work Tracker (tracker/index.html) — the habit model (when/cue, weekly target, small version, pause, graduate), where habits show (beside the clock, shutdown step 1, break cards, Journal week strip), no-streak rules, and the evidence on habit formation, reminders and streaks. Use before adding or changing anything about habits, habit ticks, habit targets, or linking habits to breaks, the shutdown or the journal.
---

# Tracker habits: research and decisions

Habits are **not built yet**. This skill holds the research and the design work done with the user, so the build follows it. `tracker/FEATURES.md` will describe what gets built.

| Task | Read |
|---|---|
| The habit model, data, and where habits show; which variants are still open | [references/placements.md](references/placements.md) |
| Why: habit formation, reminders vs cues, streaks, tracking costs, what not to claim | [references/research.md](references/research.md) |

The mockups are on the design canvas, artifact `1317ec68-9375-4861-a0ed-8b652c5c303c` (boards A–H). Check which variants the user picked before building. Until they pick, it's brainstorming: don't change the tracker.

## Principles

1. **Habits ride on the tracker's own moments.** Each habit has a `when` (first session, after a session, break, shutdown). It shows up in a card that is already on screen then. No push reminders.
2. **Weekly counts, never streaks.** "3 of 5 this week". No chains, flames, red, or the word "missed".
3. **Ticking is one tap**, and ticks happen for you where possible (a linked break ticks its habit). Shutdown step 1 catches anything forgotten.
4. **Small, few, and meant to end.** At most 5 active. Each can have a small version for the day after a miss, and graduates when it's automatic.
5. **Stay out of the deep work.** Habits never show during a session or in focus mode.
6. **No new nav tab.** Habits live inside existing surfaces.
7. **Keep `tracker/FEATURES.md` in step** with anything built (project rule), and record new decisions here.
