# Prompts: research and writing rules

Code: `PROMPTS` (categories → questions), `PR_HEAVY`, `PR_TURN`, `PR_FREEWRITE`, `prMoment()`, `prPick*`, `PR_TYPE_CAT` / `PR_TYPE_Q` (a question choosing the entry type) in `tracker/index.html`.

## What the research says (and what it means for us)

1. **Expressive writing helps, but only a little.** 146 randomised studies: real but small average effect, r ≈ .075 ([Frattaroli 2006](https://pubmed.ncbi.nlm.nih.gov/17073523/)). May suit people without severe ongoing problems best ([Harvard Health](https://www.health.harvard.edu/staying-healthy/writing-about-emotions-may-ease-stress-and-trauma)).
   → Frame prompts as a way to think. Never promise health benefits in the app.
2. **"Why" from inside a feeling feeds rumination; stepping back helps.** Analysing a bad experience while immersed tends to rumination; an observer's distance helps reinterpret it ([Kross et al. 2005](https://pubmed.ncbi.nlm.nih.gov/16137257/), [Kross & Ayduk 2011](https://rascl.studentorg.berkeley.edu/assets/files/kross_ayduk_2011_cd.pdf)).
   → Prefer outside-view questions ("What would I tell a friend in my place?", "If a friend watched my day…"). Avoid bare "why do I feel…".
3. **Rumination is the main risk** of journaling that circles negative events ([Well+Good](https://wellandgood.com/health/journaling-makes-me-feel-worse), [Refinery29](https://www.refinery29.com/en-us/2024/01/11636388/daily-journaling-mental-health-benefits)).
   → After a heavy question is answered, ↻ offers a turning question (`PR_HEAVY` → `PR_TURN`: what can I control, a friend's view, a small step, will it matter in a year).
4. **Naming a feeling in one word calms it** (affect labelling, fMRI; tested picking a word, not writing) ([Lieberman et al. 2007](https://pubmed.ncbi.nlm.nih.gov/17576282/)).
   → "How am I feeling, in one word?" is a first check-in question.
5. **Gratitude can wear off if done too often.** Once a week gained wellbeing; three times a week didn't (Lyubomirsky; other studies disagree, so tentative) ([Greater Good](https://greatergood.berkeley.edu/article/item/tips_for_keeping_a_gratitude_journal)).
   → The evening invitation offers Gratitude only on Wednesdays and Sundays.
6. **A specific to-do list at bedtime helped people fall asleep ~9 min faster** than writing what got done (one night, 57 people) ([Scullin et al. 2018](https://pubmed.ncbi.nlm.nih.gov/29058942/)).
   → Supports the shutdown ritual's "Anything to add for tomorrow?".
7. **"Best possible self" and gratitude are the most consistent positive writing exercises** (29 studies, small-to-moderate gains: [Carrillo et al. 2019](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6756746/); 51-study review: [PLoS ONE 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12094736/)).
8. **What people who journal say** (blogs, not studies): habits stick when the bar is low, the tool is the one you already use, and it's tied to something you already do; fixed schedules can backfire; for ADHD, prompts beat a blank page, keep it to a sentence, vary for novelty, don't force daily.
   → Optional invitation, ↻ for variety, "hide for today", no streaks.

Reddit is blocked for the search tool; sources above are papers plus blogs/newsletters.

## Writing rules for questions

- **"I" voice**, talking to yourself: "What am I worried about right now?", not "you".
- **Short**: fits one line in the strip; one question per prompt (a second clause only when it's the point, e.g. "…Is it true?").
- **General, not session-bound.** The first draft was all about work sessions; the user wanted everyday ones ("how am I feeling, where is my attention").
- **Instructions get a lead-in** so they read as prompts: "Pick an idea: …", "Something I'm stuck on: …". Freewrite stays an instruction ("Freewrite for 10 minutes without stopping.").
- **No near-duplicates.** Two questions that feel the same get merged or one rewritten (the user noticed "How am I feeling right now?" next to "…in one word?").
- **No repeats right away**: the last 40 shown are remembered (`dwt_prompt_seen`) and skipped.
- **Freewrite comes up slightly more often** than any one question (weight 2 in morning/afternoon pools, ≈1.6×).
- **Heavy questions need a way out** (see research 2–3).
- When a question clearly implies a type, map it in `PR_TYPE_Q` / `PR_TYPE_CAT` (it only changes a plain Note).

## Categories (11)

Check-in · Thoughts and worries · Gratitude · Kindness · People · Values · Curiosity · Ideas · Thinking · Writing · Looking ahead.

Sources of wording: Calm, Ness Labs (interoceptive journaling, 90 prompts for insights), PositivePsychology.com, Psych Central, UCSD CAPS, Peter Elbow (freewriting, looping), Paul Graham (writing to think), Zettelkasten (developing ideas), mental models (first principles, inversion, second-order, steelman).

## Design decisions (canvas boards A–E)

- Chosen direction: **D (invitation beside the clock) + E (library to browse and select) + B (question strip inside the open box)**.
- **Several questions per note**: picking a question with nothing written under the current one replaces it; with something written, it's added below as a `### heading` and the caret goes under it. ↻ behaves like Browse. Saved as one note.
- **Opening the box by hand never adds a question**; the bulb and ↻ do. An unanswered question is dropped when the box closes.

## Ideas offered but not built (possible follow-ups)

On this day (week/month/year ago), weekly review sheet, freewrite mode with timer, "Loop this line" (Elbow's looping), develop-an-Idea chips, best-possible-self question in Looking ahead.
