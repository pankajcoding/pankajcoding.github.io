# How productivity/focus apps handle end-of-day shutdown and rollover of unfinished tasks

Research date: 2026-11-29. Scope: concrete UX patterns (step names, copy, flow order) plus user sentiment, to inform a shutdown ritual for a single-user deep-work tracker PWA (timer, journal, to-dos; no calendar). Coverage is uneven: Sunsama, Akiflow, Intend (ex-Complice), Todoist, Bullet Journal and Cal Newport are well sourced. Motion, Things 3 and Llama Life are partly sourced. Several apps from the brief (Rize, Reclaim, Centered, Session, Forest, Toggl, Morgen, Amie, Routine, Tweek, Ellie, Structured, Marvin) were not reached within the tool budget; they are listed under Gaps.

## 1. Sunsama: daily shutdown flow, rollover, archive, customization

### Takeaway
Sunsama's current documented shutdown is short: two screens ("Today in review", then edit AI-drafted highlights and click "Done for the day"), ending in "Shutdown completed!". It does not triage unfinished tasks. They roll over at midnight automatically, and an auto-archive catches tasks that have rolled over several days in a row. Sunsama's blog still teaches a longer five-step ritual that includes deciding the fate of each unfinished task, so the docs and the marketing describe different flows.

### Cited Findings
**Trigger**
- You start shutdown from **Shutdown** under "Daily rituals" in the left nav, with the hotkey `O`, or with **Shutdown** in today's Board column. The shutdown time is the end of the workday set in **Settings > Schedule** (default 5:00 PM). After that time the nav item shows a "Start" label until you shut down, then a checkmark. Shutdown is not available in phone-sized windows. — [Sunsama Help: Daily shutdown](https://help.sunsama.com/docs/daily-shutdown)
- The reminder ("Automated daily shutdown") is on by default. The "Daily shutdown" reminder can be snoozed for 30 minutes or dismissed until tomorrow. — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)
- An older description says the shutdown time is chosen during morning planning and Sunsama sends an in-app nudge at that time. Daily shutdown applies only to people who plan in the morning; the **Evening Daily Planning** flow has no step for "Daily shutdown" reflections. — [Sunsama Help: Evening Daily Planning](https://help.sunsama.com/docs/evening-daily-planning) (search-result summary; may be legacy behavior)

**Flow, in order (current help doc)**
- First-time setup: "Generate your daily highlights" → **Get started** → "Where do you keep track of your work?" (connect tools) → "Draft your first highlights" → **Draft highlights**. — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)
- Step 1, **"Today in review"**: total time, what you worked on, what you didn't get to → **Next**. — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)
- Step 2, **Publish your highlights**: Sunsama picks highlights and writes an AI summary for each. You can remove, star, edit, reorder, or "Add a highlight…" (which creates a task). "Other activities" lists everything tracked that day, each with **Include**. **Personal reflection** is an emoji picker plus a text box that starts "Today was…". You can turn on **Use prompts** in the **Prompts** tab to use custom questions. A right panel shows **Stats**: time spent, weekly objectives, the day's timeline. The button is **Done for the day**. — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)
- Completion: "Shutdown completed!" appears, focus mode stops, and an end-of-day message shows. The message can be "Daily encouragement", "No message", or "Custom message". — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)
- Sharing goes to Sunsama, email, Slack or Teams, with privacy options. A scheduled "Highlights draft email" is also available. — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)
- Users asked for customizable shutdown prompts on the roadmap. Prompts are now customizable via the Daily wrap settings cog → "Prompts" tab. — [Sunsama roadmap](https://roadmap.sunsama.com/improvements/p/customize-shutdown-wrap-up-prompts); [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)
- Sunsama's changelog has a "Daily shutdown" entry. Its page title is now "Legacy Daily Planning", which suggests the flow was redesigned (AI highlights) and older descriptions may be out of date. — [Sunsama changelog](https://roadmap.sunsama.com/changelog/daily-shutdown); [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)

**Rollover and archive (documented)**
- "All tasks automatically roll over to the next day's task list if they are left incomplete at midnight." — [Sunsama Help: Task rollover basics](https://help.sunsama.com/docs/task-rollover-and-recurring-tasks-the-basics)
- **Auto-archive** "can automatically capture incomplete tasks that have rolled over multiple consecutive days". You can disable the archive or change how many consecutive rollover days trigger it. — [Sunsama Help: Task rollover basics](https://help.sunsama.com/docs/task-rollover-and-recurring-tasks-the-basics)
- **Priority rollover** (Settings → General) chooses which priority levels carry over. Recurring tasks roll over until they collide with the next instance. Users have asked for a way to stop incomplete repeating tasks from rolling over; no shipped option was found. — [Sunsama Help](https://help.sunsama.com/docs/task-rollover-and-recurring-tasks-the-basics); [roadmap request](https://roadmap.sunsama.com/improvements/p/option-to-not-rollover-incomplete-repeating-tasks)
- The current shutdown doc says shutdown does not move unfinished tasks; they roll over as usual. — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)

**Sunsama's own recommended ritual (blog, prescriptive rather than the product flow)**
- The blog gives five steps: "Empty your head onto the page" → "Mark what's actually done — and notice it" → "Decide the fate of everything unfinished" → "Give tomorrow a rough shape" → "Say the day is over — and mean it". It says the ritual takes "five to ten minutes". Each unfinished task goes "to tomorrow, to a later day, or off the list entirely". The tomorrow prompt is "what's the one thing that, if it happens, makes tomorrow a win?" — [Sunsama blog: The Shutdown Ritual](https://sunsama.com/blog/the-shutdown-ritual)
- The blog also says consistency matters more than the exact sequence: pick one you can sustain. — [Sunsama blog](https://sunsama.com/blog/the-shutdown-ritual)
- A third-party walkthrough describes the older flow as going through each incomplete task (reschedule or remove), reviewing tomorrow, then optionally posting a blurb to Slack. — [The Sweet Setup](https://thesweetsetup.com/how-to-startup-and-shutdown-your-day-with-sunsama/)

### Inferences
- Sunsama has moved per-task triage out of shutdown and into automatic rollover plus an archive threshold. Shutdown has become a celebration and reflection step (highlights, emoji, "Today was…"). That is a deliberate choice for speed, likely a response to complaints that the ritual took too long (see section 4).
- The auto-archive threshold is a passive "let go": stale tasks drop out of view without the user having to decide.
- A "Start" label that turns into a checkmark is a low-pressure, non-modal trigger. Snoozing for 30 minutes or dismissing until tomorrow keeps the reminder from nagging.

### Gaps
- The default auto-archive threshold (number of days) was not confirmed.
- What happens on a skipped shutdown is not documented; the help page doesn't say.
- The weekly review steps and "channel" time stats were not fetched in detail.

## 2. Other apps: Akiflow, Intend (Complice), Todoist, Things 3, Motion, Llama Life, Marvin, Tiimo and small rollover apps

### Takeaway
Two philosophies show up. **Carry-over** (Sunsama, Motion, Twos, Rollover Tasks, Things-style quiet rollover) never loses tasks but builds piles. **Fresh start** (Intend/Complice, Bullet Journal) makes a new list each day and offers a short "grab from recent days" picker instead of passive rollover. Akiflow notably *removed* automatic overdue-to-tomorrow rollover so users keep control, and it makes a skipped shutdown the first step of the next morning's planning.

### Cited Findings
**Akiflow**
- Daily Shutdown steps: (1) review the tasks you completed today and analyze how you spent your time, (2) **"Rate your Day"**, (3) **"Plan Tomorrow"** (optional). — [Akiflow Help: Rituals](https://akiflow.featurebase.app/en/help/articles/0805246-rituals)
- Daily Planning steps: **"Yesterday's Recap"** → check Inbox, This Week and Month → choose today's focus and "defer non-urgent tasks" → **"Plan your custom Shutdown"** (a calendar task that reminds you to wrap up). — [Akiflow Help: Rituals](https://akiflow.featurebase.app/en/help/articles/0805246-rituals)
- Skipped shutdown: "If you haven't completed your Daily Shutdown, that will be the first step of the Daily Planning for the following day!" — [Akiflow how-to guide](https://how-to-use-guide.akiflow.com/rituals) (via search summary); confirmed in [Akiflow Help](https://akiflow.featurebase.app/en/help/articles/0805246-rituals)
- Trigger: the Shutdown can be scheduled "at custom times every day", with reminders in Settings > Rituals and/or a calendar task. — [Akiflow Help](https://akiflow.featurebase.app/en/help/articles/0805246-rituals)
- Feb 2025 changelog: "We removed the automation that moved overdue tasks to the next day during shutdown, giving you more control over your tasks." It also "Added a slide at the end of the shutdown to avoid going back to Akiflow and enjoy a clean view." — [Akiflow changelog, Feb 3 2025](https://akiflow.featurebase.app/en/changelog/rituals-and-upcoming-improvements-sparkles)
- Nov 2024: weekly rituals with goals, ratings and quick notes were added. — [Akiflow changelog](https://product.akiflow.com/changelog/new-weekly-rituals-goals-ratings-and-quick-notes)
- The rating scale for "Rate your Day" is not documented on the help page.

**Intend (formerly Complice)**: the most relevant fresh-start model
- Complice was renamed Intend. — [Intentionality substack](https://intentionality.substack.com/p/complice-is-now-intend)
- "Most todo lists very quickly become stale, ie full of old tasks… Intend avoids this by having you make a fresh list each day." — [Intend features](https://intend.herokuapp.com/features)
- Carry-over is opt-in: "Intend now has a feature that shows you not-done actions from the last 3 days and lets you grab them for today's intentions." — [Intend features](https://intend.herokuapp.com/features)
- End-of-day is **outcomes**: "For each goal, Intend asks: is this enough?" "It's soft accountability: there's no punishment if you don't complete your intentions." "Tomorrow starts fresh." There is a hotkey for "Draft intentions for tomorrow". — [Intend features](https://intend.herokuapp.com/features)
- Metrics: "total outcomes, total days active, and current streak". Weekly reviews give an "at-a-glance view of what happened towards each goal that week". — [Intend features](https://intend.herokuapp.com/features)
- A forum user asked for automatic carry-over of leftover priorities. The developer was wary because people think they want to keep items that "end up stale anyway"; a quick-add option was suggested instead. — [Beeminder forum](https://forum.beeminder.com/t/figuring-out-this-complice-thing/1610?page=2) (search summary; older thread)
- The default weekly review prompts ask what went well, what got in the way, and whether to approach things differently. — [GreaterWrong comment](https://www.greaterwrong.com/posts/QkoRbPv4XmZFQaSCz/updates-from-boston/comment/wFaoGdqKjocwRMaud) (search summary)

**Todoist**
- Todoist's own blog acknowledges overdue piles. Users let them pile up "as if that will motivate you". One writer says at around 50 overdue tasks "I close out of Todoist on my Mac to avoid seeing the number". The fix offered is to declare "to-do list bankruptcy" and archive rather than delete, because archiving is "mentally much easier than deleting". — [Todoist: To-Do List Bankruptcy](https://todoist.com/inspiration/todo-list-bankruptcy)
- Smart Schedule added a **Reschedule Overdue** button (Today / 7 Days) that suggests new dates for all overdue tasks in one click. Reviewers said the suggestions often missed, and the CEO admitted the implementation "isn't super impressive" (2016). — [MacStories](https://www.macstories.net/news/todoist-launches-smart-schedule-an-ai-based-feature-to-reschedule-overdue-tasks/); [TechCrunch](https://techcrunch.com/2016/11/16/todoist-uses-machine-learning-to-predict-your-task-due-dates/). Note: current Todoist has a different "Reschedule" flow; the 2016 ML feature may since have changed.
- Karma: Productivity settings let you toggle Karma and set a **Daily goal**. While on a break (vacation mode), "You won't gain Karma, and you won't lose your daily or weekly streaks." — [Todoist Help: Productivity view](https://www.todoist.com/help/todoist/features/use-the-productivity-view-in-todoist-6S63uAa9)
- A third-party reviewer says Karma docks points for overdue tasks. — [uporbit comparison](https://uporbit.app/compare/things3-vs-todoist-adhd) (reviewer claim, not verified in Todoist docs)

**Things 3**
- Reviewers describe Things as low-pressure: overdue items move forward "without any bright red warnings", and "nothing appears in Today unless you put it there on purpose". — [uporbit comparison](https://uporbit.app/compare/things3-vs-todoist-adhd); [Medium review](https://taz-in-sales.medium.com/things-3-has-been-on-my-mac-for-4-years-i-still-open-it-every-morning-f6a281dedc03) (reviewer claims; Cultured Code docs not checked)

**Motion** (auto-rescheduling)
- Reviews say tasks are auto-rescheduled if not completed. Some praise this; others say auto-scheduling "can feel rigid" for short-notice changes. — [Capterra](https://www.capterra.com/p/214264/Motion/reviews/); [G2](https://g2.com/products/motionapp/reviews_and_filters?page=3); [GetApp](https://www.getapp.com/emerging-technology-software/a/motion/)
- One third-party reviewer sums up the catch as price ($49/mo solo month-to-month), "a plan that keeps reshuffling itself", and refund/support complaints. — [Carly blog](https://www.usecarly.com/blog/motion-ai-review/) (single author's view)

**Llama Life**
- It celebrates when you cross off a task and gives each task a countdown timer. No documented *end-of-day* celebration was found. — [affine.pro ADHD apps comparison](https://affine.pro/blog/gamified-to-do-list-apps-adhd) (secondary)

**Amazing Marvin**
- The only official page found was the weekly review: you define a checklist once and Marvin adds a recurring "Do weekly review" task on the day you choose. — [Marvin Help: Weekly review](https://help.amazingmarvin.com/strategies/gtd/weekly-review)

**Tiimo and small rollover apps**
- Tiimo users requested "Move unfinished tasks to the next day". The current method is a manual review. — [Tiimo feedback board](https://tiimo.nolt.io/273)
- Rollover Tasks (iOS): unfinished tasks roll over automatically, and each task's counter "increments and subtly turns colour each day it's left undone". — [App Store](https://apps.apple.com/us/app/rollover-tasks/id6748702781)
- TASKn collects tasks left open on earlier days into a carry-over view, where you move each one to today or later with a swipe. — [TASKn blog](https://taskn.app/carry-over-unfinished-tasks-a-to-do-app-that-does-it/)
- Twos moves unchecked to-dos to the next day when you open the app, and admits missed tasks "pile up as overdue". — [Twos](https://www.twosapp.com/for/daily-planner)

### Inferences
- Akiflow removing automatic rollover and Intend refusing passive carry-over point the same way: the end-of-day decision should belong to the user, but it should be cheap.
- Intend's "last 3 days" picker is a built-in time limit on carry-over. Items older than that fall out of view without anyone having to delete them, similar in effect to Sunsama's auto-archive threshold.
- A visible "age" signal (Rollover Tasks' counter and colour) is a gentle way to surface tasks that keep getting migrated, without red overdue badges.
- Akiflow's "skipped shutdown becomes step 1 of tomorrow's planning" is the best documented handling of skipped days, but over several skipped days it could turn into a pile-up.

### Gaps
- Not researched within budget: Rize (focus score/daily summary), Reclaim (overdue habits), Centered, Session, Forest, Toggl Track daily emails, Morgen, Amie, Routine, Tweek's auto carry-over, Ellie (rollover, brain dump), Structured (unfinished tasks to inbox), Marvin's daily review, "task decay" and Procrastination Wizard. No sourced claims are made for these.
- The Akiflow "Rate your Day" scale and what Daily Shutdown stats show were not found.
- Things 3's exact rollover behavior was not confirmed from official docs.

## 3. Paper methods: Bullet Journal migration and Cal Newport's shutdown

### Takeaway
Paper methods put friction and an explicit "let go" option at the centre. Bullet Journal migration forces each open task into one of three outcomes: migrate (>), schedule (<) or strike out. Newport ends with a spoken cue ("Schedule shutdown, complete") that tells the mind it's safe to stop thinking about work.

### Cited Findings
- **Bullet Journal:** X out completed tasks and assess the rest. A task that has become irrelevant gets its entire line struck out, "beginning at the Task Bullet". The aim is to separate what is worth the effort from noise. — [bulletjournal.com FAQ: Migration](https://bulletjournal.com/blogs/faq/migration)
- Three outcomes: migrate to tomorrow (>), schedule into the future/monthly log (<), or cross out as irrelevant. — [Shortform summary](https://www.shortform.com/blog/bullet-journal-migration/) (secondary)
- Rationale: migration isn't simply copying tasks; it's consciously re-evaluating whether they still matter. Rewriting by hand adds deliberate friction so you reconsider why you took each task on. A task that keeps migrating without progress signals avoidance or low importance and can be let go. — [Shortform](https://www.shortform.com/blog/bullet-journal-migration/); [Steven Tennies substack](https://steventennies.substack.com/p/the-bullet-journal-method-by-ryder) (secondary summaries of Carroll's book)
- Carroll's test for keeping a task is whether it's vital, or adds value to your life. — [NBC News](https://www.nbcnews.com/better/business/want-be-more-mindful-organized-try-bullet-journal-ncna820726)
- **Cal Newport:** he reads through his master task list, schedules what's urgent in the near term, reviews the week plan (noting what got done and revising the remaining days), then closes the computer and says "Schedule shutdown, complete!" — [Newport blog via Goodreads: The Work Shutdown Ritual](https://www.goodreads.com/author_blog_posts/23528319-the-work-shutdown-ritual?tab=book)
- In *Deep Work*, the ritual should ensure every incomplete task, goal or project has been reviewed and either has a plan or is captured somewhere it will be revisited. The phrase is a cue that it's safe to release work thoughts. — [Goodreads quote](https://www.goodreads.com/quotes/9374899-this-ritual-should-ensure-that-every-incomplete-task-goal-or)

### Inferences
- "Strike out / let go" is a respected outcome in these methods, not a failure state. Digital apps mostly hide it (auto-archive) rather than offer it as a first-class button.
- Newport's verbal phrase maps directly onto a single completion screen with fixed copy, like Sunsama's "Shutdown completed!".

### Gaps
- The exact checklist in Newport's paper Time-Block Planner was not found.
- Ryder Carroll's primary text on "let go" wording was not fetched; the rationale relies on secondary summaries.

## 4. User sentiment: praise and complaints

### Takeaway
Praise centres on the shutdown as a boundary ("clean break", closing open loops). Complaints centre on rituals growing into chores (about 20 minutes), price (Sunsama around $20–25/mo, Motion $49), skipping on busy days, overdue piles causing guilt and avoidance, and auto-rescheduling that feels like a plan that "keeps reshuffling itself". Direct Reddit evidence was thin in what I could reach.

### Cited Findings
- A 2026 commenter said Sunsama's daily ritual had become a twenty-minute chore and switched to Akiflow. — [YesPress review](https://yespress.io/sunsama) (secondhand, original post not linked)
- A 2025 Reddit reviewer called Sunsama's price "insane" but praised the interface. Another subscriber called it "the single best productivity app I've used." — [saner.ai Sunsama reviews](https://blog.saner.ai/sunsama-reviews) (aggregator quoting Reddit)
- On skipping: "Left to my own devices, I skip planning on busy days… which are exactly the days that need it most." Used only sometimes, the ritual turns into "just another task list". — [Asian Efficiency Sunsama review (updated 2026-07)](https://www.asianefficiency.com/schedule-management/sunsama-review/); [dhruvirzala review](https://dhruvirzala.com/sunsama-review/) (attribution between these two not fully certain)
- Praise: the shutdown creates a clean break and closes cognitive loops that would otherwise follow you into the evening. — [Asian Efficiency](https://www.asianefficiency.com/schedule-management/sunsama-review/); [ClickUp Sunsama review](https://clickup.com/blog/sunsama-review/)
- The Sweet Setup's author says end-of-day momentum is what usually makes them skip the shutdown. — [The Sweet Setup: Startup and shutdown routines](https://thesweetsetup.com/startup-and-shutdown-routines/)
- Overdue guilt: Todoist's own blog says a big overdue count inspires "guilt and anxiety" and avoidance (closing the app). — [Todoist blog](https://todoist.com/inspiration/todo-list-bankruptcy)
- Motion: rigidity and reshuffling complaints, plus billing and support complaints. — [Capterra](https://www.capterra.com/p/214264/Motion/reviews/); [Carly](https://www.usecarly.com/blog/motion-ai-review/)
- Several review pages found (ClickUp, saner.ai, dupple, yespress) are affiliate-driven or competitor-authored. Treat their sentiment as indicative, not representative. — [ClickUp](https://clickup.com/blog/sunsama-review/); [saner.ai](https://blog.saner.ai/sunsama-reviews)

### Inferences
- The two biggest risks for this PWA are length and guilt. Keep the ritual under about 2 minutes, and never show a growing overdue count.
- Skipping happens on exactly the busy days. The skipped-day path must be cheap, or the ritual will be abandoned after the first few skips.

### Gaps
- No direct r/ADHD, r/productivity, r/todoist or r/Sunsama threads were fetched; search did not surface them. Product Hunt and App Store review text was not sampled. The sentiment above comes from reviews and aggregators.

## 5. "First task tomorrow" and morning hand-off

### Takeaway
Several flows end by shaping tomorrow: Akiflow's optional "Plan Tomorrow", Sunsama's blog prompt "the one thing that… makes tomorrow a win", Intend's "Draft intentions for tomorrow" and Newport's "rough plan for tomorrow". Akiflow's "Yesterday's Recap" as step 1 of morning planning is the clearest evening-to-morning bridge. No app was found that explicitly shows a "first task" morning card built from last night's choice.

### Cited Findings
- Akiflow: "Plan Tomorrow" (optional) is the last Shutdown step, and "Yesterday's Recap" is the first Daily Planning step. — [Akiflow Help](https://akiflow.featurebase.app/en/help/articles/0805246-rituals)
- Sunsama blog: step 4, "Give tomorrow a rough shape", asks for the one thing that makes tomorrow a win. — [Sunsama blog](https://sunsama.com/blog/the-shutdown-ritual)
- Intend: a "Draft intentions for tomorrow" hotkey, and "Tomorrow starts fresh". — [Intend features](https://intend.herokuapp.com/features)
- Newport: a rough plan in your head for the next day is part of the ritual. — [Goodreads quote](https://www.goodreads.com/quotes/9374899-this-ritual-should-ensure-that-every-incomplete-task-goal-or)

### Inferences
- A single "first thing tomorrow" field, shown on the timer screen the next morning, would be a distinctive and cheap feature. It also fits a no-calendar app better than time-blocking tomorrow.

### Gaps
- No sourced example of a "morning card" built from the evening plan was found.

## 6. Design implications for the deep-work tracker PWA (synthesis)

### Takeaway
Build a 3-step ritual that takes under 2 minutes: review → triage → close. Use a soft time-based nudge plus an always-available button. Stats come from the app's own timer data. Each unfinished to-do gets one tap: Tomorrow / Later / Let go. Offer one optional "first thing tomorrow" field and a fixed completion phrase. Never show overdue counts or punishing streaks. A skipped shutdown should fold into the next session as a brief, dismissible recap.

### Cited Findings
- A short flow is viable: Sunsama cut its documented flow to two screens, and its blog targets 5–10 minutes. — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown); [Sunsama blog](https://sunsama.com/blog/the-shutdown-ritual)
- Users should own rollover: Akiflow removed automatic overdue-to-tomorrow rollover to give "more control". — [Akiflow changelog](https://akiflow.featurebase.app/en/changelog/rituals-and-upcoming-improvements-sparkles)
- Fresh start with a limited grab-back window: Intend's "last 3 days" picker. — [Intend features](https://intend.herokuapp.com/features)
- Let go is a valid outcome: Bullet Journal strike-through; Todoist bankruptcy by archiving. — [bulletjournal.com](https://bulletjournal.com/blogs/faq/migration); [Todoist blog](https://todoist.com/inspiration/todo-list-bankruptcy)
- Non-nagging trigger: Sunsama's 30-minute snooze or "dismiss until tomorrow", and a "Start" label that becomes a checkmark. — [Sunsama Help](https://help.sunsama.com/docs/daily-shutdown)
- Skipped days: Akiflow makes the missed shutdown the first step of the next planning. — [Akiflow Help](https://akiflow.featurebase.app/en/help/articles/0805246-rituals)
- Streak protection: Todoist vacation mode keeps streaks intact. — [Todoist Help](https://www.todoist.com/help/todoist/features/use-the-productivity-view-in-todoist-6S63uAa9)

### Inferences (recommendations, not sourced facts)
- **Trigger:** use a configurable "end of workday" time that only changes the button state (for example "Shut down" gets an accent dot). Optionally send one notification with snooze or dismiss. Always allow starting manually. Don't use modals that block the timer.
- **Day summary:** show focus minutes, number of sessions, completed to-dos, and a comparison with the 30-day average. The tracker already has this data, so there's no need for AI highlights. Add a one-line reflection or journal entry, optionally with a mood emoji (Sunsama "Today was…"; Akiflow "Rate your Day").
- **Triage:** for each unchecked to-do, offer **Tomorrow** (default), **Later** (into a someday/backlog list) and **Let go** (strike-through, kept in history and reversible). Add a "Tomorrow for all" shortcut so the step costs one tap on busy days. Show a quiet migration count ("moved 3×") after N migrations, in the spirit of BuJo's avoidance signal and Rollover Tasks' counter, instead of red overdue badges.
- **Tomorrow:** add one optional field, "First thing tomorrow", pre-filled from the top rolled-over item. Surface it on the timer screen the next morning.
- **Completion:** use a fixed, calm phrase ("Shutdown complete.", after Newport) plus a minimal summary card, and mark the day as closed. You could also save the summary as a journal entry automatically (decide whether that conflicts with the recent "stop logging sessions as journal entries" change in this repo).
- **Skipped days:** never stack missed shutdowns. On the next open, show one dismissible "Yesterday wasn't closed. Quick triage?" card covering only the most recent unclosed day. Treat older open to-dos as simply open, without forcing a decision. Any shutdown streak should tolerate gaps, or use "days closed this week" instead of a breakable streak.
- **Metrics:** prefer counts that don't punish (days closed this week, focus minutes, tasks done) over overdue totals or decaying scores.

### Gaps
- None of these recommendations was user-tested. They are synthesized from documented app behavior and secondary sentiment.
