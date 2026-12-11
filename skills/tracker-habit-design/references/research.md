# Habits: the research behind the design

Collected Dec 2026 for the Deep Work Tracker's habit feature. Strength labels: **Strong** = meta-analysis of RCTs; **Moderate** = several controlled studies; **Limited** = one small or exploratory study; **Practice** = how other apps do it, no evidence.

Some of this overlaps `research_notes/Deep work tracker improvement plan/nir_eyal_habits.md` and `reports/Deep work tracker improvement plan.md`, which reached the same conclusions about streaks for the focus target.

## How habits form

- **Lally et al. 2010** (Eur J Soc Psych; 96 people, 82 finished, one daily behaviour for 84 days). Median time to the automaticity plateau was 66 days, with a range of 18 to a projected 254. **Missing one opportunity did not materially affect habit formation.** Very inconsistent people never formed the habit, and many misses had a cumulative cost. → One miss is harmless, so show nothing for it; repeated misses matter, so nudge the day after a miss. Never promise "21" or "66 days". **Moderate.** [BPS Research Digest](https://bps.org.uk/research-digest/how-form-habit), [UCL](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit)
- **Habits are cued by context.** Automaticity grows from repeating a behaviour in the same situation. **Judah, Gardner & Aunger 2013** (50 people): flossing *after* brushing built a stronger habit at 8 months than flossing before. That is small and exploratory evidence for anchoring a new habit to the end of an existing routine ("habit stacking" is the popular name, from S.J. Scott, Fogg and Clear). **Limited.** [PubMed](https://pubmed.ncbi.nlm.nih.gov/22989272/)
- **Implementation intentions** ("When X, I'll Y"): d = 0.65 across 94 tests (Gollwitzer & Sheeran 2006). **Strong.** The shutdown ritual already uses this form for to-dos.

## Apps, reminders and dependency

- **Stawarz, Cox & Blandford 2015** (CHI; a 4-week study plus a review of 115 apps). Reminders helped people repeat a behaviour but **hindered habit development**. Event-based cues ("after X") raised automaticity. Positive reinforcement had no effect. Most apps offered only tracking and reminders. **Moderate.** [UCL Discovery](https://discovery.ucl.ac.uk/id/eprint/1468224/)
- **Renfree et al. 2016** (CHI EA, interviews with users of the Lift app). Reminders and streaks made people **dependent on the app**. When they dropped the app, they often dropped the behaviour too. **Limited** (qualitative). [Bristol](https://research-information.bris.ac.uk/en/publications/dont-kick-the-habit-the-role-of-dependency-in-habit-formation-app/)
  → No push reminders. The cue is a tracker moment plus the user's own "After I…". Plan a way out: graduation.

## Tracking itself

- **Harkin et al. 2016** (Psych Bulletin; 138 RCTs, N = 19,951). Monitoring progress improved goal attainment, d = 0.40 (95% CI 0.32 to 0.48), more so when progress was **physically recorded**. Monitoring a behaviour changed the behaviour; monitoring an outcome changed the outcome. **Strong.** [White Rose](https://eprints.whiterose.ac.uk/87431) → An explicit tap is worth having. Ticking is the intervention, not admin.
- **Etkin 2016** (JCR; 6 experiments). Measuring an activity raised how much people did but **lowered enjoyment and later engagement**. The cost disappeared when the activity was framed as learning. **Moderate.** [Duke Fuqua](https://www.fuqua.duke.edu/duke-fuqua-insights/etkin-counting-steps) → Keep numbers small and informational. Don't track habits that are done for fun (reading for pleasure can be an exception the user chooses).
- **Epstein et al. 2016** (CHI). People stop self-tracking because of effort: "a hassle", "felt lazy", "lost interest". **Limited.** [PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5428074/) → One tap, defaults that tick for you (breaks), and catch-up at shutdown so a forgotten tick costs nothing.

## Streaks and flexible goals

- **Silverman & Barasch 2023** (JCR, 7 studies). An intact streak raised later engagement and a broken one lowered it. The effect was small (in one study 66% vs 58% chose the activity again), stronger when people blamed themselves, and weaker when the streak could be repaired. People will pay costs to repair a streak, which makes the streak itself the goal. **Moderate.** [CU Boulder](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions), [Psychology Today](https://www.psychologytoday.com/us/blog/ulterior-motives/202306/how-broken-streaks-sap-motivation)
- **Sharif & Shu 2017** (JMR) and **2019** (OBHDP), gym field experiment. Goals with an **emergency reserve** (slack that costs a little to use) beat both rigid and loose goals for performance, and kept people going after a missed sub-goal, turning "failure" into "progress". **Moderate.** [UCLA Anderson Review](https://anderson-review.ucla.edu/emergency-reserves/) → A weekly target below 7 is a built-in reserve. "Every day" habits get the small version as a cheap fallback.
- **Breines & Chen 2012**: self-compassion after failure raised motivation to improve. **Moderate.** → Neutral, kind copy after gaps.
- **Loop Habit Tracker** (open source) scores habits with exponential smoothing. A skipped day leaves the score unchanged, a short break barely moves a long-held score, and frequent breaks pull it down. Perfect daily practice reaches 80% in a month and 96% in two. **Practice.** [GitHub](https://github.com/iSoron/uhabits) → A forgiving model exists if a "strength" number is ever wanted. For now, week counts are enough.

## How many at once

Changing several behaviours at once can work, but the evidence is mixed and often at high risk of bias. Nobody has settled whether to change them one at a time or together. **Limited.** [PMC review](https://pmc.ncbi.nlm.nih.gov/articles/PMC3636993) → There's no evidence for a magic number. The cap of 5 comes from screen space and from the effort finding above, not from science.

## What not to claim in copy

- "It takes 21 / 66 days to form a habit." (The range is 18 to 254 days.)
- "Don't break the chain." (Broken-streak salience lowers engagement.)
- Any health or productivity benefit of a specific habit.
