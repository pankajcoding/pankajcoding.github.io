---
name: tracker-journal-design
description: Research and design decisions for the Deep Work Tracker's journal (tracker/js/journal.js, prompts.js) — journaling prompts and the science behind them, entry types and their names, the type icon set and its drawing style, and voice dictation. Use before adding or changing prompts, entry types, type icons or colours, dictation, or anything in the journal's writing box, library or invitation.
---

# Tracker journal: research and decisions

The journal lives in `tracker/js/journal.js` and `tracker/js/prompts.js` (plain scripts, no build step; styles in `tracker/app.css`). `tracker/FEATURES.md` describes what is built; this skill holds the *why*: the research behind it and decisions taken with the user, so new work stays consistent.

Read the reference that matches the task:

| Task | Read |
|---|---|
| Adding, rewording or choosing prompts / questions; invitation, library, ↻ behaviour | [references/prompts.md](references/prompts.md) |
| Adding, renaming, hiding or recolouring entry types; filter chips; Tab order | [references/entry-types.md](references/entry-types.md) |
| Drawing or changing type icons, icon style, icon colours | [references/icons.md](references/icons.md) |
| Voice dictation (mic button, languages, on-device, errors) | [references/dictation.md](references/dictation.md) |

## Principles that hold across all of it

1. **A question starts the writing; it never becomes a form.** Everything optional, nothing blocks saving, no required fields.
2. **No streaks, ratings or scores on journaling.** Low bar, low friction, missed days are fine (people who journal, and ADHD advice, agree on this).
3. **Never promise health benefits.** The research effects are small; frame prompts as a way to think.
4. **Avoid rumination.** Heavy questions come with a way out (control, a friend's view, a next step). No bare "why do I feel…" questions.
5. **The user decides names and looks.** Brainstorm on the design canvas first (artifact `dff49832-cf37-44a1-8aa5-fb43435d0da4`, boards A–V), then build. Don't change the tracker while the user says "we're only brainstorming".
6. **Journal tab on wide screens is layout C** (canvas board Q): Today as a narrow rail on the right that stays put (the user swapped it there from the left), the library on the left as a reading column the page scrolls (lines about 70 characters, no scroll inside a scroll), chips on one row with More. Rejected: library full width (lines about 150 characters, writing box scrolls away); full-width cards (breaks day order, clips diary), kept as a maybe-later view for Ideas or Wins.
7. **Typewriter mode is built** (board R, after letterfield.site): one switch in Writing paper. Applies to full screen only (not the card or the box beside the clock); text in Courier Prime (a Google font, falls back offline); the typing line held about 40% down, earlier lines scroll up and fade; on save, a finished sheet (date, type, question, words, minutes, Saved; Keep writing / Copy text / New page) that stays until a click. Take the feel, not their art (no landscapes, paper emblems or sound mixer). Library entries use board S option B (built): time and type icon in a margin gutter, colour only on the icon, the question in italics above the answer, word count on long entries. Option D (prose look for Diary and Gratitude) was suggested as an add-on, not chosen. Day breaks use board T option F (built): small gaps between days, a labelled break between weeks (Monday start, as in Stats); the date in the gutter (T option B) was suggested, not chosen.
8. **Panel beside the clock is board U option A** (built): writing box on top; while a session runs the Now card comes right under it; to-dos cut to 2 lines (click shows all); today's to-dos first with no date, older ones under one date line per day, newest first (dates on the right, U option B, was not chosen); ▶ on hover fills the task field; the Review card moves in from above the clock and waits while a session runs. "+ Add a to-do" stays (the user wants it handy). Steps inside a to-do are board V (built): the first line is the to-do, the lines under it a Markdown checklist (`- [ ] step`, one level of nesting), added in the writing box or edit box ("Add a step", or `- [ ] ` in Markdown; Enter / Tab); stored as plain text, so the to-do moves as one at shutdown. Folded in the panel: a thin progress bar and the next two open steps, tickable (V option D; one line "2/11 · Next: …", option B, was not chosen); opens with the arrow; done steps stay struck through; ▶ on a step fills "to-do · step"; ticking the last step ticks the to-do too, with Undo, which also unticks that step (asking first was not chosen). Old to-dos written with ">" are split by hand, no "Split at >" button.
9. **The journal can be hidden, and nothing on screen says so** (built, `setQuiet`). The user chose this over a plain "Show journal" switch: a small unlabelled leaf at the bottom of Settings hides it (not at the top; picked over a moon, ghost, cat, closed eye and book), with no message, holding the palette icon for 2 seconds brings it back. Writing box, to-dos and food stay. New surfaces that quote or link to entries must check `isQuiet()` or join the `[data-quiet]` rule. Not chosen: a passcode, because entries are stored unencrypted on the device.
10. **Keep `tracker/FEATURES.md` in step** with every change (project rule).
