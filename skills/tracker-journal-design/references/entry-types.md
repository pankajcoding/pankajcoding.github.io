# Entry types

Code: `JR_KIND` (key → [label, colour], defines Tab order), `JR_PICK` (what the pills offer), `WR_PH` (placeholder per type), the pill markup in `#tpWriter` and `#jrComposer`, filter chips in `renderJrList`, `PR_TYPE_*` (questions that choose a type).

## Current set (as of 2026-12-12)

| Key | Label | Colour | Placeholder | Notes |
|---|---|---|---|---|
| `quick` | Note | blue | Capture a thought… | **Default, no pill.** No pill picked = Note; clicking the picked pill again goes back to Note |
| `idea` | Idea | purple `--c-idea` | What's the idea? | Something to make or try |
| `insight` | Insight → **renaming to Realisation / Aha** | teal `--c-insight` | (to become) What did you realise? | See below |
| `learning` | Learning | tan `--c-learn` | What did you learn? | Anything you learned (added 2026-12-06). Icon: open book, tritone (lines in `--c-learn-hi`). "What did I learn or notice today?" picks it |
| `question` | Question | orange `--c-question` | What are you wondering about? | An open question you're still working through |
| `pre` | Intention | green | What will you focus on next? | **No pill.** Saved automatically at session START; Intentions chip still lists them |
| `post` | Reflection | yellow | How did that session go? | **No pill** (hidden 2026-12-06). Saved automatically (post-session, park, shutdown); Reflections chip still lists them |
| `win` | Win | lime `--c-win` | What went well? | Something you did well. (User briefly hid it, then kept it) |
| `gratitude` | Gratitude | pink `--c-grat` | What are you grateful for? | Something good that came to you. Two types (Win and Gratitude), not one |
| `diary` | Diary | indigo `--c-diary` `#818CF8` | Dear diary, … | Longer personal writing about the day (added 2026-12-12 at the user's request; name, colour and icon were my first pick, not brainstormed on the canvas — open to change). Indigo is the one hue family no other type used. Filter chip "Diary" |
| `todo` | To-do | grey `--c-todo` | What needs doing? | Checkbox, carries over; edits in place, not full screen |
| `meeting` | Meeting | sky blue `--c-meet` `#38BDF8` | What’s the meeting? | Saved to `meta/meetings`, not the journal; opens with the When picker showing. No chip, and a saved entry can't turn into one. Colour and icon were my pick, open to change |

Red is reserved for errors and delete, so nothing unfinished looks like an error.

## The Insight type: what it means and what it's called

- **Meaning (user's words):** not something you learned — an epiphany, a *realisation in life*; "you realise something". Not an Idea (which is to build something).
- **Name:** "Insight" clashes with the tracker's Stats "Insights" and sounds analytical. Shortlist the user accepted: **Realisation** (exact, plain, British spelling like the rest of the app) or **Aha** (warm; awkward plural). Rejected: Epiphany (too grand), Clarity, Truth, Lesson, Breakthrough, Discovery, Takeaway.
- **Planned changes when built:** placeholder "What did you realise?"; questions that pick it: a new "What did I realise today?" and "What do I understand now that I didn't before?"; "What surprised me this week?" goes back to leaving a Note ("What did I learn or notice today?" already picks Learning).

Writing box: the **time range** button is hidden for now (user, 2026-12-06); code kept, old entries keep their ranges.

## Rules when adding or changing a type

- Keep the pill row short: only types people pick by hand get a pill. Auto-saved types (Intention) keep a chip only.
- A new type needs: `JR_KIND` entry (order = Tab order), pill in **both** writing boxes' markup, chip, `WR_PH`, colour var, badge CSS (`.journal-entry-badge.<key>`), icon (see icons.md), FEATURES.md.
- Don't delete a type that has saved entries: hide it from `JR_PICK` / pills instead.
- A question may choose a type only over a plain Note; a type picked by hand is never overridden.
