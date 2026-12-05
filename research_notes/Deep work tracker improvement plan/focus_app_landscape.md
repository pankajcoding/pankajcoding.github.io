# Focus, Deep-Work and Time-Tracking App Landscape (as of late 2026): Features Worth Borrowing for a Single-User Deep-Work PWA

Research scope note: ~18 web searches/fetches. Coverage is strongest for Sunsama, Session, Rize, RescueTime, Focusmate, one sec, Opal/Forest, Centered, Reclaim/Akiflow, Tiimo, Newport-style tally apps, Obsidian templates, and iOS PWA capability limits. Coverage is thin or missing for Flow / Be Focused, Structured, Freedom, Motion, Amie, Logseq, and Toggl beyond idle detection. Those are listed in the Gaps sections. Many sources are vendor pages, App Store listings or competitor blogs, and each is flagged where it matters.

## 1. What distinctive features do notable apps offer for planning, session logging, reflection, blocking, accountability, stats and reviews?

### Takeaway
The market splits into five types: (a) **planning-ritual tools** (Sunsama, Akiflow, Motion, Reclaim) built around a morning plan, time estimates, calendar timeboxing and an evening shutdown; (b) **session timers with intention and reflection** (Session, Newport-style tally apps); (c) **automatic trackers with a composite score** (Rize, RescueTime, Toggl); (d) **friction and blocking tools** (one sec, Opal, Forest, Freedom, Centered); and (e) **social accountability** (Focusmate). Most of the Newport-grounded value sits in (a) and (b) and needs no OS access. Most of the native-only value sits in (c) and (d).

### Cited Findings

**Sunsama (daily planning ritual, workload warning, shutdown)**
- Each morning Sunsama pulls in tasks from connected tools, asks for a time estimate on each, and lets you schedule them onto the calendar. It runs as a step-by-step "planning ritual" meant to keep you from overworking. — [Sunsama: Daily planning and shutdown](https://www.sunsama.com/features/daily-planning-and-shutdown); [Asian Efficiency review (updated 2026-07-06)](https://www.asianefficiency.com/schedule-management/sunsama-review/)
- The **overcommitment warning** is the feature reviewers praise most. Example: 6 h of available time against 10 h of estimated tasks gets flagged, so the user has to defer something. — [Asian Efficiency review](https://www.asianefficiency.com/schedule-management/sunsama-review/); [ClickUp Sunsama review](https://clickup.com/blog/sunsama-review/)
- **Shutdown ritual**: during the morning plan you choose a stop time. At that time an in-app notification prompts you to shut down, which opens a flow to review the day, reflect and stop working. People who plan in the evening get shutdown and planning combined into one flow. — [Sunsama changelog: Daily shutdown](https://roadmap.sunsama.com/changelog/daily-shutdown); [Sunsama help: Evening daily planning](https://help.sunsama.com/docs/evening-daily-planning)
- Sunsama's help docs tell users to import meetings and add time estimates, "even if imperfect", so they can see their workload and decide what to defer. — [Sunsama help: Evening daily planning](https://help.sunsama.com/docs/evening-daily-planning)
- Price: about $16/mo per third-party reviews. No free plan, 14-day trial. — [Dupple review (Nov 2026)](https://dupple.com/reviews/sunsama); [ClickUp](https://clickup.com/blog/sunsama-review/)
- Users have filed a roadmap request for idle detection with task-timer auto-stop (or 2-way Toggl sync). That suggests Sunsama's own timer has no idle detection. — [Sunsama roadmap request](https://roadmap.sunsama.com/improvements/p/idle-detection-with-task-timer-auto-stop-or-2-way-toggl-sync)
- Walkthrough of the startup and shutdown flow: [The Sweet Setup](https://thesweetsetup.com/how-to-startup-and-shutdown-your-day-with-sunsama/)

**Session (macOS/iOS Pomodoro with intentions and reflections, by Translucent LLC)**
- You set an **intention** before each session. A **reflection prompt** at the end exists to handle sessions that ended in distraction. Reviewers mention writing notes or a small retrospective after each session. — [App Store: Session Pomodoro Focus Timer](https://apps.apple.com/us/app/session/id1521432881)
- Other features: session notes, categories, time-usage summaries and a calendar view. The app is free with IAP. Pro adds cross-device sync, dark mode, custom intervals and full analytics. — [App Store listing](https://apps.apple.com/us/app/session/id1521432881); [Product Hunt](https://www.producthunt.com/products/session-1?page=1)

**Rize (automatic tracking + Focus Quality Score)**
- The Focus Quality Score is out of 100 and found under Productivity > Trends. Rize says it combines "over 20 attributes", chiefly **context switching, focus-session length and daily focus time**. After a session it shows how much you switched context and which apps and sites interrupted most. — [Rize features: productivity](https://www.rize.io/features/productivity); [Fresh van Root: 2 years with Rize](https://freshvanroot.com/blog/rize-productivity-tracker-review/); [Ness Labs interview with Rize founder](https://nesslabs.com/rize-featured-tool)
- Rize added a session timer and a weekly productivity assessment. — [Rize changelog: session timer](https://rize.io/changelog/the-rize-session-timer); [Rize blog: weekly productivity assessment](https://rize.io/blog/releasing-the-new-weekly-productivity-assessment)
- No free plan. Pricing from about $9.99/mo per a third-party listing (unverified). — [Slashdot listing](https://slashdot.org/software/p/Rize.io/)

**RescueTime (Productivity Pulse, Focus Sessions, weekly email)**
- **Productivity Pulse** is a 0–100 score: time-weighted average where Focus Work = 100, Other Work = 75, Neutral = 50 (lower tiers lower). Uncategorized time pulls the score toward the middle, so wrong categories distort it. — [RescueTime help: Understanding your data](https://help.rescuetime.com/article/461-understanding-your-data)
- **Focus Sessions** (Premium) block Personal and Distracting sites and apps, silence notifications, and can add Spotify or YouTube focus music. — [RescueTime features](https://www.rescuetime.com/features)
- **Weekly email** summarizes the previous week's total time and Pulse. RescueTime recommends comparing "you last month vs you this month" rather than day to day, and suggests a 30-minute protected morning block as an easy lever. — [RescueTime help: Weekly email](https://help.rescuetime.com/article/168-weekly-email); [Your first productivity insights](https://help.rescuetime.com/article/457-your-first-insights)
- Free plan keeps 2 weeks of history. Premium keeps full history. — [TimeCamp overview](https://www.timecamp.com/blog/?p=53712)

**Focusmate (body doubling)**
- Flow: book a slot, get matched with a partner, greet each other and **state your goals aloud**, work 25/50/75 minutes on camera, then end by sharing progress. — [Focusmate FAQ](https://www.focusmate.com/faq); [Focusmate blog on body doubling](https://focusmate.com/blog/adhd-body-double-productivity-accountability/)
- Limits: it does not plan your day or decide what you bring to a session. Free tier was 3 sessions/week and Plus about $8/mo, possibly out of date. — [Saner.ai Focusmate review 2026](https://blog.saner.ai/focusmate-review/)
- Popular coverage notes there are no large randomized trials showing body doubling works. — [PopSci](https://www.popsci.com/?p=771951); background: [Fast Company](https://www.fastcompany.com/90632591/focusmate-body-doubling-virtual-coworking)

**one sec (friction before opening a distracting app)**
- PNAS 2023 (Grüning, Riedel, Lorenz-Spreen): over 6 weeks, actual opens of target apps fell 57%. By the end, users attempted to open target apps 37% less than in week 1. In 36% of attempts users closed the app after the intervention. — [PMC: PNAS paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- In the paper's preregistered online experiment (N=500), the **option to dismiss** had the strongest effect, the **time delay** also helped, and the **deliberation message was not effective**. — [PMC: PNAS paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- CHI 2024 longitudinal study (1,039 users): frictions reduce open attempts over time. Users take periodic breaks from interventions and "quickly rebound" to overuse when they come back. — [Haliburton et al. CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Caveat: the field sample was self-selected app users, not an RCT. — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)

**Opal / Forest (blocking and gamified commitment)**
- Opal (iPhone/Mac) blocks apps and sites. Its "Deep Focus" mode **cannot be cancelled once started**. Paid tier about $99.99/yr. — [Headway Opal review](https://makeheadway.com/blog/opal-app-review/); [creatoreconomytools](https://creatoreconomytools.com/tool/opal)
- An analysis of Opal's 1–3★ reviews found the top complaint (24%) was subscription surprise or trial-to-charge. The source is a competitor and may be biased. — [Unstar 2026 ranking](https://unstar.app/hi/blog/opal-forest-freedom-one-sec-jomo-screen-time-apps-ranked-2026)
- Forest: a virtual tree grows during a focus session and dies if you leave (loss aversion). In-app currency can fund real trees through Trees for the Future. Sources disagree on pricing: $3.99 one-time vs. free + Forest Plus. — [ClickUp Forest review](https://clickup.com/learn/topic/productivity/tools/forest/); [Opal vs Forest (vendor)](https://opal.so/blog/opal-vs-forest)

**Centered (flow music + coach)**
- A desktop app that blocks distractions, streams ambient low-BPM "Flow Music" (Spotify option), and has a virtual coach that nudges you back on task. One user described the coach as "gently (and sort of relentlessly)" nudging. Mute and do-not-disturb features are Mac-only. — [Medium: Centered all-in-one tool for deep work](https://medium.com/optemization/centered-the-all-in-one-tool-for-deep-work-3b43d48f4353); [DEV: Flow state with Centered](https://dev.to/conr/flow-state-with-centered-33ep); [Product Hunt](https://www.producthunt.com/p/centered/centered-2)
- The coach's name differs between sources ("Noah" vs "Alix"). Current pricing and status were not verified. — same sources; [TechCrunch](https://techcrunch.com/?p=2234386)

**Calendar timeboxing (Reclaim, Motion, Akiflow, Amie)**
- Reclaim reviewers praise automatic protection of focus time and syncing across several Google calendars. Recurring complaints: rescheduling glitches and **duplicate calendar events**. The free Lite plan limits you to 3 habits. — [G2 Reclaim reviews](https://www.g2.com/products/reclaim-ai); [Capterra](https://www.capterra.com/p/10014704/Reclaim/reviews)
- Akiflow is **manual** time-blocking (command bar, lockable durations). Motion **auto-schedules**. People who want automatic rescheduling find Akiflow limiting. Akiflow complaints: weak or buggy mobile app, buggy natural-language input, one-way Slack integration, no task export. — [Morgen: Akiflow vs Motion (competitor)](https://www.morgen.so/blog-posts/akiflow-vs-motion); [G2 Akiflow reviews](https://www.g2.com/products/akiflow/reviews_and_filters); [Product Hunt Akiflow reviews](https://www.producthunt.com/products/akiflow/reviews)
- Amie is described as a design-led calendar with todos, notes and an AI note-taker. No good user-complaint data was found. — [Lifestack](https://lifestack.ai/blog/akiflow-alternative); [Akiflow blog (competitor)](https://akiflow.com/blog/amie-vs-motion)

**Toggl Track**
- Idle detection still exists but is off by default in some setups (enable it in extension settings). When it fires, you choose to keep, discard or separately log the idle time. It is mainly a desktop feature. — [Toggl community](https://community.toggl.com/t/discard-idle-time/4155); [Rize blog on idle detection](https://rize.io/blog/idle-detection-tutorials-and-more)

**Tiimo / Structured (visual planners, ADHD-oriented)**
- Tiimo: color-coded visual day timeline, drag-and-drop tasks, a brain-dump to-do list with AI grouping, a visual countdown timer "to help with transitions", 3,000+ colors and icons, and an AI co-planner from natural language. Runs on iOS, watchOS and web. — [Tiimo product page](https://tiimoapp.com/product); [App Store](https://apps.apple.com/us/app/id1480220328?l=en-us)
- Tiimo complaints: very limited free tier ("false advertising"), cluttered day view, disappearing activities, bugs. One reviewer preferred Structured as "more functional". 4.6★ from 138 ratings on the US App Store. — [App Store](https://apps.apple.com/us/app/id1480220328?l=en-us)

**Newport-style deep-work scoreboards**
- Newport suggests a simple pen-and-paper tally of deep-work hours. Digital versions: KeepTheScore (enter hours per day, week or month for a running tally), Deep Work Tally (start/finish session, tally), Deep Focus (deep-work time per project), and Deep Work: Focus & Flow (deep vs. shallow split). No app is made or endorsed by Newport. — [KeepTheScore blog](https://keepthescore.com/blog/posts/deep-work-scoreboard); [Product Hunt: Deep Work Tally](https://www.producthunt.com/products/deep-work-tally); [App Store: Deep Work: Focus & Flow](https://apps.apple.com/app/id6758516296); [Steve Grossi on deep work](https://www.stevegrossi.com/on/deep-work)
- Mac Power Users forum members ask whether software is even needed over pencil and paper. — [MPU forum](https://talk.macpowerusers.com/t/mac-apps-that-support-your-deep-work-cal-newports-concept/41144/8)

**Obsidian daily-note / journaling patterns**
- Common daily-note sections: start- and end-of-day reflections, a schedule or time-block area, and a work log, plus separate weekly review and preview templates. — [Obsidian forum: daily note template designed to flow with the day](https://forum.obsidian.md/t/my-daily-note-template-designed-to-flow-with-the-day/83240)
- Weekly notes embed each day's "outcomes" section to build a week history automatically. — [DEV: structured daily/weekly notes in Obsidian](https://dev.to/michalbryxi/structured-dailyweekly-notes-in-obsidian-2n5h)
- Rollover of unfinished items into the next day's note (ProdLife plugin). — [ProdLife plugin](https://community.obsidian.md/plugins/prodlife)
- A PKM template with a Focus section, protected deep-work time blocks, an evening shutdown checklist (update tasks, set tomorrow's priority) and a weekly "ONE Big Thing". — [ballred obsidian-claude-pkm daily skill](https://tessl.io/registry/skills/github/ballred/obsidian-claude-pkm/daily)

### Inferences
- Five features recur across the planning-ritual tools: **plan with estimates → capacity check → timebox → shutdown review**. All of it is plain UI plus data. None of it needs OS access, so a PWA can match Sunsama on this core loop.
- Session's **intention → timer → reflection** loop is cheap to build and fits Newport's "schedule every minute / be intentional" ethos well. Recording "did I stay on intention? (yes / partly / no + why)" gives distraction data without surveillance.
- Rize and RescueTime scores both come down to **time-weighted category totals plus fragmentation (context switches, session length)**. A self-reported PWA can't measure app switching, but it can compute a score from data it does have: deep minutes, average and longest session length, number of sessions abandoned early, and self-reported interruptions.
- one sec's evidence argues that **the option to back out plus a short delay** matters more than motivational text. In a PWA with no blocking, the nearest equivalent is friction on your own app actions: a "Are you sure? ending early / switching task" confirm with a short pause, and an "I got distracted" quick-log button.
- Focusmate's value comes from **stating goals to someone and reporting back**. A single-user app can partly approximate this with a stated intention plus a forced end-of-session report. Real body doubling needs other people and is out of scope.

### Gaps
- **Flow (Mac) / Be Focused, Structured, Freedom, Motion, Logseq**: not researched in enough depth to cite specifics (search budget). Structured's timeline UI and Freedom's cross-device block schedules and "Locked Mode" are known from general knowledge but unverified here.
- No verified 2026 pricing for Rize, Centered or Focusmate.
- Centered's current operating status and coach details are unclear (inconsistent sources).
- No first-party Reddit threads were retrieved. Sentiment comes from App Store, G2, Product Hunt and blogs.

## 2. Which features are most commonly cited as valuable?

### Takeaway
The features users and reviewers praise most often are (1) the **daily planning ritual with time estimates and an overcommitment/capacity warning** (Sunsama's standout), (2) a **shutdown ritual** that ends the workday, (3) **per-session intention + reflection** (Session), (4) **protected focus blocks on the calendar** (Reclaim), (5) **trend-level weekly summaries** rather than daily scores (RescueTime weekly email, Rize weekly assessment), and (6) **ambient/flow music** bundled into sessions (Centered, RescueTime). Composite focus scores are valued by some users but contested.

### Cited Findings
- Reviewers name Sunsama's overcommitment warning (estimated task hours vs. available hours) as its standout feature. — [Asian Efficiency](https://www.asianefficiency.com/schedule-management/sunsama-review/); [ClickUp](https://clickup.com/blog/sunsama-review/)
- Sunsama's shutdown prompt fires at a stop time chosen in the morning and opens a review/reflect flow. — [Sunsama changelog](https://roadmap.sunsama.com/changelog/daily-shutdown)
- Session reviewers say specifying an intention at the start of each session helps them focus. — [App Store: Session](https://apps.apple.com/us/app/session/id1521432881)
- Reclaim users praise automatic protection of focus time and multi-calendar sync. — [G2 Reclaim](https://www.g2.com/products/reclaim-ai)
- RescueTime's weekly email reports week totals and Pulse. Its help docs call month-over-month self-comparison the most useful view and recommend Week/Month views to smooth daily noise. — [RescueTime weekly email](https://help.rescuetime.com/article/168-weekly-email); [RescueTime first insights](https://help.rescuetime.com/article/457-your-first-insights)
- A long-term Rize user says the score revealed recurring patterns in when they got distracted. — [Fresh van Root](https://freshvanroot.com/blog/rize-productivity-tracker-review/)
- Flow music in Centered is described as ambient, slow-BPM tracks meant to cue the brain that it's work time. RescueTime Focus Sessions also integrate music. — [Medium: Centered](https://medium.com/optemization/centered-the-all-in-one-tool-for-deep-work-3b43d48f4353); [RescueTime features](https://www.rescuetime.com/features)
- Distraction friction with a "back out" option has the strongest peer-reviewed evidence of any feature found (57% fewer opens). — [PMC: PNAS](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Obsidian users repeatedly build start/end-of-day reflections, work logs, task rollover and weekly reviews that aggregate daily outcomes. — [Obsidian forum](https://forum.obsidian.md/t/my-daily-note-template-designed-to-flow-with-the-day/83240); [DEV](https://dev.to/michalbryxi/structured-dailyweekly-notes-in-obsidian-2n5h); [ProdLife](https://community.obsidian.md/plugins/prodlife)
- Tiimo users praise the visual timeline layout and a visual timer that helps with transitions. — [App Store: Tiimo](https://apps.apple.com/us/app/id1480220328?l=en-us)

### Inferences
- Ranked by value-to-cost for a single-user PWA: (1) capacity warning in daily plan (sum of estimates vs. hours available; trivial to build); (2) shutdown ritual at a chosen time (in-app flow plus a notification when open); (3) session intention + reflection (likely already partly present); (4) weekly review page or digest comparing this week vs. last and vs. a 4-week average; (5) unfinished-task rollover; (6) Web Audio ambient sound; (7) an optional, transparent focus score.
- A "deep hours this week" tally is the most Newport-faithful metric. A visual week grid like a paper scoreboard is the minimal version.

### Gaps
- No quantitative survey ranks features across apps. The ranking above is synthesized from reviews, not measured.
- No sources found measuring whether shutdown rituals or capacity warnings change outcomes (only user praise).

## 3. What do users complain about?

### Takeaway
The recurring complaints are **guilt-inducing streaks and loss mechanics** (dying trees, broken streaks), **opaque or mistrusted scores** (Rize auto-ending sessions, a score that doesn't match output), **nagging coaches and notifications**, **subscription and trial surprise**, **scheduling automation that duplicates or reshuffles events**, and **cluttered or buggy UIs**. The surveillance complaint applies mostly to team trackers and is weakly documented for personal ones in what I found.

### Cited Findings
- Streak guilt: one user reached day 40 of an app "purely out of guilt", then quit for good. Commenters note guilt drives check-ins but not real engagement. — [Product Hunt: daily streak gamification discussion](https://www.producthunt.com/p/sincewhen/has-the-daily-streak-gamification-broken-how-we-track-our-lives); [Product Hunt: streaks vs churn](https://www.producthunt.com/p/general/do-streaks-build-habits-or-just-delay-churn)
- "Why does every focus timer treat you like you're failing if you take a day off" (Product Hunt thread). — [Product Hunt / Ice Study](https://www.producthunt.com/p/ice-study/why-does-every-focus-timer-treat-you-like-you-re-failing-if-you-take-a-day-off)
- Indie developers argue productivity apps "accidentally optimize for guilt retention", and that standard apps "just demand more" of ADHD users, with streaks that break after one missed day. These are opinion and self-promotional sources. — [Indie Hackers: guilt retention](https://www.indiehackers.com/post/i-think-productivity-apps-accidentally-optimize-for-guilt-retention-a6049f01c8); [Indie Hackers: anti-productivity app for ADHD](https://www.indiehackers.com/post/building-an-anti-productivity-app-for-my-adhd-no-broken-streaks-e41c66fe79); [DEV: anxiety machines](https://dev.to/vaicurious/why-most-productivity-apps-slowly-become-anxiety-machines-57c1)
- Mitigations other apps have adopted: grace days, streak freezes, weekend skips, pause tokens. — [HabitDoom: streak anxiety (2026)](https://habitdoom.com/blog/streak-anxiety-habit-trackers)
- Cultural critique of streak design as an "anxious-preoccupied partner". — [Network Cultures (Jan 2026)](https://networkcultures.org/blog/2026/01/19/baby-please-dont-break-the-streak/)
- Forest uses loss/avoidance (the tree dies), the same mechanic Habitica uses with character damage. — [Yu-kai Chou: gamified productivity apps](https://yukaichou.com/lifestyle-gamification/best-gamified-productivity-apps/)
- Rize: Fast Company found little visible correlation between "longer focus" and getting more done, and found the AI coach annoying. A user complained Rize declared their session over while they were deep in writing. — [Fast Company](https://www.fastcompany.com/91035753/ai-productivity-coach-annoying); [Product Hunt Rize reviews](https://www.producthunt.com/products/rizeio/reviews)
- RescueTime's Pulse misreports when categories are wrong (uncategorized time drifts toward 50). — [RescueTime help](https://help.rescuetime.com/article/461-understanding-your-data)
- Centered's coach "gently (and sort of relentlessly)" nudged the user. — [DEV: Centered](https://dev.to/conr/flow-state-with-centered-33ep)
- Opal: subscription and trial-charge surprise is the top 1–3★ complaint (24%, competitor-sourced). — [Unstar](https://unstar.app/hi/blog/opal-forest-freedom-one-sec-jomo-screen-time-apps-ranked-2026)
- Reclaim: rescheduling bugs and duplicate events. — [G2 Reclaim](https://www.g2.com/products/reclaim-ai)
- Akiflow: buggy mobile app ("afterthought"), buggy natural-language parsing, no export. — [G2 Akiflow](https://www.g2.com/products/akiflow/reviews_and_filters); [Product Hunt Akiflow](https://www.producthunt.com/products/akiflow/reviews)
- Tiimo: cluttered day overview, disappearing activities, paywalled "free" tier. — [App Store: Tiimo](https://apps.apple.com/us/app/id1480220328?l=en-us)
- one sec users take breaks from the intervention and quickly relapse when they return, so friction has to stay low-annoyance to remain enabled. — [Haliburton et al. CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- General commentary on productivity apps causing stress. — [Psychologs](https://www.psychologs.com/the-dark-side-of-productivity-apps-are-they-helping-or-hurting-mental-health/?amp=1)

### Inferences
- For a personal tracker: use **weekly targets over daily streaks**, and treat missed days neutrally (e.g. "4 of 5 planned days" rather than a broken chain). If streaks exist at all, add built-in rest days or freezes.
- Any focus score should be **transparent** (show the formula, like RescueTime's documented weights), **never auto-end a session**, and stay secondary to raw deep hours.
- Notifications should be few and user-scheduled: session end, shutdown time, maybe a weekly-review reminder. No nagging "get back to work" coach.
- Avoid auto-rescheduling magic. Akiflow-style manual timeboxing with rollover avoids Reclaim and Motion's duplicate/reshuffle complaints and keeps the single-user app simple.
- Make data export easy (Akiflow's lack of export is a cited complaint). Firebase JSON export is cheap to add.

### Gaps
- Direct Reddit threads (r/productivity, r/ADHD, r/getdisciplined) were not retrieved. The complaint evidence leans on Product Hunt, App Store, G2 and blogs.
- No specific user complaints about Forest itself were found, only the mechanic critique.
- "Surveillance feel" complaints about Rize, RescueTime or Toggl were not found in the retrieved sources (likely more prominent in team or employer contexts).

## 4. Which features are feasible in a browser PWA vs. requiring native apps?

### Takeaway
Everything in the **planning, intention, reflection, logging, stats and review** loop is fully feasible in a PWA. **Floating always-on-top timers** work via Document Picture-in-Picture on Chromium desktop only. **Wake Lock, Web Audio, Web Push and Badging** work on Chromium and on installed iOS PWAs (iOS 16.4+; Wake Lock 18.4+ when installed). **Reliable background scheduling** (Periodic Background Sync, Background Sync) is not available on iOS. **OS-level app/site blocking, automatic app-usage tracking, idle detection across apps and system Do-Not-Disturb** need native apps or browser extensions. Google Calendar read/write via OAuth is feasible from a web app.

### Cited Findings
- **iOS/iPadOS installed PWAs (firt.dev, last updated 13 Oct 2026)**: Web Push supported since 16.4, installed PWAs only, "not available in Safari or other browsers". Badging API supported since 16.4, installed only. Screen Wake Lock 16.4 generally, **18.4 for installed PWAs**. Web Notifications since 16.4. **Background Sync ✗, Periodic Background Sync ✗**. Web Audio since 6.0. Media Session since 15.0. Persistent storage since 15.2. Quota API since 17. Document PiP and notification triggers are not listed. — [firt.dev iOS PWA compatibility](https://firt.dev/notes/pwa-ios/)
- iOS web push has no silent push. Every push must show a visible notification. Some sources say Web Push is unavailable in the EU (conflicting and not verified against Apple docs). — [MagicBell iOS PWA guide](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide); [Apple Developer Forums](https://developer.apple.com/forums/thread/728796?page=2)
- Developers report iOS web-push token expiration issues. — [Apple Developer Forums](https://developer.apple.com/forums/thread/786360)
- Background sync on iOS reportedly happens only when the app is reopened. — [Apple Developer Forums: background sync](https://developer.apple.com/forums/thread/694805)
- MDN overview of what PWAs can do in the background (service workers, background sync, periodic sync, push). — [MDN: Offline and background operation](https://developer.mozilla.org/en-US/docs/Web/Progressive_Web_Apps/Guides/Offline_and_background_operation)
- **Document Picture-in-Picture**: `documentPictureInPicture.requestWindow()` opens an always-on-top window that can hold arbitrary HTML. You move the timer element in and return it on `pagehide`. Styles must be copied manually (one-time copy). The WICG explainer explicitly lists **Pomodoro timers** as a target use case. — [Chrome for Developers: Document PiP](https://developer.chrome.com/docs/web-platform/document-picture-in-picture.md.txt); [WICG explainer](https://github.com/WICG/document-picture-in-picture); [MDN: Using Document PiP](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API/Using)
- Document PiP is **not Baseline** (missing in major browsers). It is Chromium (Chrome/Edge 116+) only. Feature-detect with `'documentPictureInPicture' in window`. — [MDN: Document PiP API](https://developer.mozilla.org/docs/Web/API/Document_Picture-in-Picture_API); [DEV: React PiP implementation](https://dev.to/keni_97e44d198c12a5/how-i-implemented-picture-in-picture-in-react-with-full-code-tips-2aj3)
- iOS PWAs have audio problems on the lock screen (background audio). — [Apple Developer Forums: iOS audio lockscreen problem in PWA](https://developer.apple.com/forums/thread/762582)
- Idle detection in time trackers (Toggl, Rize) is mainly a desktop-app feature. — [Rize blog](https://rize.io/blog/idle-detection-tutorials-and-more); [Toggl desktop](https://toggl.com/track/toggl-desktop/)
- Native-only examples: Centered's mute and DND are Mac-only. Opal and one sec rely on iOS Screen Time / Shortcuts to intercept app launches. — [Product Hunt: Centered](https://www.producthunt.com/p/centered/centered-2); [PMC: one sec](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)

### Inferences
Feasibility matrix for a single-user PWA with Firebase (items marked "training knowledge" are not verified by sources above):

| Feature (borrowed from) | PWA feasibility | Mechanism / caveat |
|---|---|---|
| Morning plan + time estimates + capacity warning (Sunsama) | Full | Pure UI + Firestore |
| Shutdown ritual at chosen time (Sunsama) | Full in-app. Reminder partial | In-app flow. Reminder via a `setTimeout` notification if the tab is open, or server-sent Web Push (needs a push backend such as Firebase Cloud Messaging + a scheduled function). No local scheduled notifications on iOS. |
| Session intention + end reflection (Session) | Full | UI |
| Floating mini-timer (Flow / Session menubar equivalent) | Chromium desktop only | Document PiP. Fall back to updating `document.title` with the countdown (training knowledge) |
| Keep screen awake during session | Chromium + iOS 18.4+ installed | Screen Wake Lock API |
| Ambient sound / flow music (Centered, RescueTime) | Full while page is foreground | Web Audio (generated noise) or `<audio>` loops. Background or lock-screen audio on iOS is unreliable |
| Session-end alert | Partial | Notification API while the page is alive. Timers are throttled in background tabs (training knowledge), so compute from stored start timestamps, not ticking intervals |
| App icon badge (e.g. today's deep minutes or session running) | Chromium desktop installed + iOS 16.4+ installed | Badging API |
| Weekly review digest (RescueTime email, Rize assessment) | Full as an in-app page. Email/push needs a backend | Firebase scheduled Cloud Function + email/FCM. Periodic Background Sync is unavailable on iOS and restricted on Chromium |
| Google Calendar timeboxing (Reclaim, Akiflow) | Feasible | Google Identity Services OAuth + Calendar API from the client. Needs OAuth consent setup (training knowledge) |
| Distraction logging ("I got distracted" button, reason tags) | Full | UI; self-reported |
| Friction on ending early or switching (one sec analogue) | Full, in-app only | Confirm dialog with short delay and "back out" option |
| OS-wide app/website blocking (Opal, Freedom, Centered, RescueTime) | Not feasible | Needs native app or browser extension |
| Automatic app-usage tracking / context-switch score (Rize, RescueTime) | Not feasible | Needs native or extension. A PWA can only use the Page Visibility API for its own tab (training knowledge) |
| Cross-app idle detection (Toggl) | Mostly not feasible | Chromium has a permission-gated Idle Detection API (training knowledge, unverified here). Not on iOS |
| Live body doubling (Focusmate) | Out of scope for single-user | Would need WebRTC + matching |

- Implementation guidance: keep session state as `{startedAt, plannedEnd, pausedMs}` in Firestore or local storage so timers survive tab throttling, reloads and iOS suspension. Everything time-critical should be derived from timestamps.

### Gaps
- Not verified with current sources: Chromium's Periodic Background Sync requirements (installed PWA + site-engagement gating), the status of the Notification Triggers origin trial (believed discontinued), and the Idle Detection API's current shipping status. All are from training knowledge only.
- The EU restriction on iOS Web Push comes from secondary sources and was not confirmed with Apple documentation.
- No primary source retrieved for the Google Calendar API OAuth flow in a client-only web app (Google Identity Services token model). It is standard but uncited here.
- Firefox and Safari desktop support for Badging and Wake Lock was not checked.
