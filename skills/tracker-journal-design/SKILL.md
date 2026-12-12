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
5. **The user decides names and looks.** Brainstorm on the design canvas first (artifact `dff49832-cf37-44a1-8aa5-fb43435d0da4`, boards A–M), then build. Don't change the tracker while the user says "we're only brainstorming".
6. **Keep `tracker/FEATURES.md` in step** with every change (project rule).
