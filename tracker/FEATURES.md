# Deep Work Tracker — Feature Reference

Single-file app (`index.html`). All HTML, CSS, JS inline. Deployed at `pankajcoding.github.io/tracker/`.

---

## Timer

**Modes:** Pomodoro | Stopwatch (toggle at top)

**Pomodoro**
- Duration pills: 15 / 20 / 25 (default) / 30 / 35 / 40 / 45 / 50 min — picking one while idle shows it on the clock right away (e.g. 30:00); after a stop or park the clock goes back to the full duration, not 00:00
- Circular SVG ring shows progress; ring flashes gold on completion
- **Watch face** (theme picker → Watch face; `themePrefs.face`, `classic` default, `dots` the other one). Both share the numerals and the time text rules below.
  - **Classic:** a thin ring (stroke 7) with flat ends and no glow, a small tip dot at the end of the arc, a flat dial disc (`--dial-inner`), 12 short tick marks inside the ring (faded a little toward `--bg`) and small numerals at the quarters. The time is Georgia serif, 46px, weight 400.
  - **Dots** (`data-face="dots"` on `<html>`, CSS block under `.timer-display`): ring stroke 3 with a glow at 0.45 opacity and no tip dot; 60 small dots instead of lines, every 5th larger, blended halfway from `--tick-major` toward `--muted` (about 2.5× the classic contrast on the Current theme; the light themes gain less, since their classic ticks were already very pale); time 31px, weight 300, no letter-spacing. Focus mode keeps its own clock sizing. `buildTicks()` rebuilds the ticks when the face changes.
  - **Watch colour** (theme picker → Watch colour: Theme / Ember / Violet / Pink / Teal; `themePrefs.faceColor`, `theme` default): replaces the ring colour and the digits' glow while running or idle, for both faces, in any theme. Paused keeps the theme's quiet colour; the Gradient accent still works on top of the chosen colour. The accent button and the rest of the app keep the theme's colour. Colours live in `FACE_COLORS` (`index.html`).
  - **Minimal** (`data-face="minimal"`, CSS block after the Dots one): ring stroke 4, no glow, no tip dot, no dial disc (`.dial-disc` hidden), no tick marks (the numerals at the quarters stay), no state label under the time (`.timer-state-label` hidden); time in DM Sans 45px, weight 300, letter-spacing -2px, tabular figures so the digits don't jitter. Focus mode keeps its own clock sizing. The Watch colour applies to it too.
  - Both are saved with the theme prefs (signed in: synced to the account) and painted early from `dwt_theme_paint` so there's no flash.
  - Shared by both faces: a flat dial disc, a gold flash on completion. In stopwatch mode the numerals read 15 / 30 / 45 / 60; in Pomodoro they follow the chosen length (a 25 min pomodoro reads 6 / 13 / 19 / 25, rounded), since the ring fills clockwise from the top over that length (`setDialNumerals`, run on mode change, length change and remote timer sync). Ticks and numerals use CSS variables, so they follow theme switches
- Auto-completes and opens reflection modal when duration is reached
- **End alert:** a one-shot timeout fires at the exact end time, because background tabs throttle the 500ms tick to as slow as once a minute. The chime plays through an audio context unlocked on START/RESUME, so it works from a background tab. If the page isn't in front, a system notification "Pomodoro done 🍅" shows the task, minutes and today's count; clicking it focuses the tracker tab (`notificationclick` in `sw.js`). Notification permission is requested on the first START (in focus mode: on leaving it, see Focus mode). Only the device that claims the end (see live sync) alerts. A locked phone can't be alerted: the browser suspends the page, and that would need push from a server
- Pomodoro count for today shown next to mode toggle (parked Pomodoros don't count)

**Stopwatch**
- Counts up freely; minimum 5 min to save a session
- The stop button reads STOP under 5 min and FINISH after; FINISH saves the session and opens the reflection

**Controls:** START → PAUSE / STOP (Pomodoro, or stopwatch under 5 min) or FINISH (stopwatch from 5 min) → RESUME. STOP is a neutral grey button, not red, and there's no animation when you stop early. START sends the analytics event `timer_start` (`session_type`: `pomodoro` / `stopwatch`)

**Park sheet (stopping early):** STOP pauses the timer and opens a sheet titled "Park "<task>"" with how long you've been at it. Everything on it is optional:
- **Why stop?** one of My mind / Interrupted / Wrong task / Too tired (`parkReason`: `internal` / `external` / `wrong_task` / `tired`)
- **Where I stopped**, **Next step**, **Open question**: a ready-to-resume note (Leroy & Glomb), so the unfinished task stops nagging and is easy to pick up
- **KEEP GOING** (or Esc, or a tap outside) closes the sheet and resumes if it was running; **PARK IT** (or Enter in a field, or ⌘/Ctrl+Enter) ends the session. While the sheet is open, page shortcuts (N / J / F, Z / Space / Esc for focus mode) are held back
- A Pomodoro parked after 5+ min is saved as **void** (`voided: true`): its minutes count toward today's total, the target and the charts, but it's left out of the 🍅 count (Timer, PiP, notification) and shows faded as "🍅 … · parked" in the Journal timeline. No reflection or break sheet follows, and no "First session!" toast. Under 5 min nothing is saved as a session
- If any reason or field was filled, a Reflection entry goes to the Journal: "Parked "<task>" · N min · <reason>" with **Where I stopped / Next step / Open question** lines
- The task name is put back in the label field so START picks it up again; a "Parked" toast confirms
- PiP's STOP button opens the same sheet in the main window

**Last 15 / 30 days card:** at the bottom of the timer screen, a compact version of the stats chart (same drawing code and colours) showing avg/day and goal days. A **15d / 30d** switch in its header is remembered per device (`localStorage[dwt_month_range]`). Tap anywhere else on the card to open Stats. Hidden in focus mode.

**Label input:** "What are you working on?" — attached to the saved session, editable after the fact

**Live sync across devices (signed in only)**
- Start on one device and every other open device shows the same running timer; pause / resume / stop from any of them
- Firestore doc `users/{uid}/meta/activeTimer` holds the session; it's written on start, pause, resume and end, and other devices calculate the live time from `runStartedAt`
- Every device running the timer writes a `lastSeen` heartbeat every 30s (same cadence as the local crash backup)
- **Lost session:** if no device has checked in for 3+ min (tab closed, laptop asleep, phone locked), the timer pauses at the last check-in and a card asks: **Keep all time** (counts the gap and resumes) or **Stop at <time>** (ends it there → reflection if ≥ 5 min; a Pomodoro cut short this way is saved as **void**, like a parked one). This applies whether the gap is found when a device opens or when the sleeping device itself wakes up; it first checks whether another device kept tracking
- When a session ends, the doc keeps an `{sid, state: 'ended'}` marker so other devices stop too; a stale pause or resume that brings back an ended session gets reverted
- When a Pomodoro reaches zero, every open device tries to claim it through a transaction; only the winner shows the reflection and saves it (a hidden tab waits 3s so a visible device wins)
- If two sessions were started separately (e.g. offline), the one that started earlier wins; the other is saved first if it reached 5 min
- **One record per session:** a timed session is saved with its sync id (`sid`) as the Firestore doc id, so if several open tabs or devices save the same session (or it is recovered after a crash) it stays one entry instead of duplicates. Backup copies (crash recovery, a session another device replaced) are saved **only if no record exists yet**, so they never overwrite a saved reflection; guest sessions follow the same rule in `localStorage`
- **Sleeping tabs don't bring sessions back:** a tab that hasn't ticked for 3+ min (frozen in the background, laptop asleep) and finds another session in the doc follows that session instead of pushing its own stale one back; a tab that saw a session end (on any device) never re-adopts it

---

## Focus mode

A quiet Timer screen, inside the tab (or the whole screen, with the Full screen option). Turn it on with the **FOCUS** button or **Z**; leave with **Esc**, the **✕** at the top right, or "leave focus" in the key hints. Optionally it turns on by itself at START (see Options). Design board: artifact `309a7374-7d73-4a82-a9ea-bb3c613cd78e`.

- **FOCUS button (normal Timer screen):** idle, START and FOCUS are two separate buttons drawn as one joined pill (2px apart; START keeps its colour, FOCUS is a darker shade of it, `color-mix(--blue 68%, --bg)`, with a viewfinder icon and the word). While running or paused it is a 44px icon-only button (aria-label "Focus mode") after PAUSE / STOP. Tooltip "Focus mode (Z)". Clicking it doesn't start the timer. Hidden in focus mode, where START is a plain rounded button again. Built in `makeFocusBtn()` from `renderButtons()`
- **Notification permission:** asking for it makes the browser leave full screen (which would end focus mode), so with the Full screen option on, START / RESUME don't ask while in focus mode or with "Enter focus mode on START" on; leaving focus mode asks instead, if it's still unanswered
- **Hidden:** header, tabs, daily target bar, mode switch and duration pills (both shown while idle, see below), Today's sessions, the 15/30-day card, the panel beside the clock, the revisit banner, and the ⧉ / ⊙ buttons inside the ring. The crash-recovery and lost-session banners stay visible, since focus mode survives reloads
- **Shown:** the ring (sized to the window: 46% of its height, 220–460px, clock text scaled with it: 17% of the ring for a Pomodoro, 12% for the longer Stopwatch hh:mm:ss, via `body[data-mode]`), the label as a title above the ring (or "Pomodoro" / "Stopwatch" when empty), a line under the clock ("left · ends 11:25" for a Pomodoro, "started 10:40" for a Stopwatch, "paused 2:10" counting up while paused, in yellow), a 3px progress line across the top of the screen (yellow while paused), START / PAUSE / STOP, and key hints (**N** park a thought · **Space** pause/resume · **Esc** leave; each is also a button). On touch screens the hints are replaced by a **Park a thought…** button
- **Idle:** the **Pomodoro / Stopwatch** switch is shown so the mode can be changed without leaving; the Pomodoro duration pills (15m–50m) are shown centred above the ring so you can pick the length (not the 🍅 counter, and not in Stopwatch mode); the label input is shown (centred) under the ring so you can type the intention; **Enter** in it starts the session
- **Controls fade:** while running, after 3s without the mouse or a key (4s on touch screens) the buttons, hints, ✕ and the cursor fade out; any move, key or tap brings them back. A tap while they're hidden doesn't press anything under it. Paused and idle never fade
- **Park a thought (N):** a one-line box at the bottom. Enter saves it as a **Note** in today's journal (with Undo); Esc folds it away keeping the text. The timer keeps running
- **Full screen (option, off by default):** off, focus mode stays inside the tab, so other tabs are a click away. On, turning focus mode on with a click or key also asks the browser for full screen (if allowed); leaving focus mode leaves it, and leaving browser full screen (Esc) leaves focus mode. **Wake Lock** (either way) keeps the screen on while a session runs (released when paused, idle, hidden, or on leaving)
- **Remembered per device:** `localStorage[dwt_focus_on]`, so a reload comes back into focus mode (without browser full screen, which needs a click)
- Stays on through the stop sheet, the reflection and the break sheets, which open over it. While one of those or the theme picker is open, Z and Space do nothing; Z and Space never fire while typing or with a button focused
- **Options** (theme picker → Focus mode): **Hide numbers** (while running, only the ring and the top line; the time shows again when paused) **Enter focus mode on START** and **Full screen**. All off by default. Kept in `localStorage[dwt_focus_prefs]` and, signed in, in Firestore `users/{uid}/meta/prefs.focus` (`{ hideNumbers, autoEnter, fullScreen }`), so they follow you to every device: on sign-in the account's copy wins, or this device's is saved there if the account has none

---

## Picture-in-Picture (PiP)

⧉ button opens a floating always-on-top window (Document PiP, Chrome 116+), 240×270 and resizable.
Shows: 🍅 Pomodoro / ⏱ Stopwatch label, today's 🍅 count, a progress ring (counts down for Pomodoro, fills each hour for Stopwatch, same colours as the main ring including Aurora's gradient), time + state, and the current task.
Buttons: **START** when idle (so you can begin the next Pomodoro without switching tabs), **PAUSE/RESUME** and **STOP/FINISH** while running (STOP is neutral grey and opens the park sheet in the main window).
Uses the active theme's colours and fonts and updates live when the theme changes.

---

## Session Tracking

- Today's sessions list below the timer, sorted newest-first. An open tab switches to the new day's list after midnight (checked every 30 s)
- Each card: time range, duration, type badge, editable label (tap to edit inline)
- A session is dated by when it **started**, not when it was saved — rating it (or recovering it) the next day keeps it on the original day
- A finished session waiting in the reflection modal is kept in crash recovery, so closing the tab before rating doesn't lose it. The backup is removed only once the save has landed
- **A finished session is always recorded,** reflection or not: if the tab closes or reloads with the reflection open (or its save failed), the next time the tracker opens it saves the session without asking ("💾 Session recovered") — the backup has an `endedAt`, so nothing about it is uncertain. Opening the tracker in a second tab while the first still shows the reflection does the same; rating it in the first tab afterwards updates that one record (same `sid`)
- **A new session never replaces an unsaved one:** if a session starts while the last one's reflection is still open (START in the floating window, or a session started on another device), the waiting session is saved as it is and the reflection closes
- Another tab or device ending the timer clears this browser's backup only if it holds a running session, never a finished one whose reflection is open in another tab
- The "Unsaved session … Save it →" banner is only for a session that was still **running** when the tab closed (its end time is a guess), and can be saved or dismissed
- **One backup slot:** the crash backup (`localStorage[dwt_crash_recovery]`) holds one session, and START writes the new session into it. So while the "Unsaved session … Save it →" banner is up, START is refused with a toast ("Save or dismiss the unsaved session first") and nothing is overwritten; Save it or dismiss the banner, then START
- **Bulk delete:** long-press any session card to enter select mode → tick multiple → DELETE

**Data saved per session:**
```
date, label, duration (secs), startedAt, endedAt, type (pomodoro|stopwatch),
focusRating, distractions[], note, brainDump, nextUp
```

---

## Post-session Reflection Modal

Appears automatically after every completed session.

| Field | Type | Notes |
|---|---|---|
| Distractions | Multi-select chips | 14 presets + custom "Other" text |
| Focus rating | 1–5 stars | |
| Any thoughts? | Text input, 200 chars | Quick session note |
| Brain dump | Textarea, 400 chars | Offload anything on your mind; also saved as a `post` journal entry |
| What's next? | Text input, 200 chars | Pre-filled hint with previous intention |

SAVE stores all fields on the session. SKIP saves session with no reflection data.  
Tapping the backdrop = SKIP. Leaving it unanswered never loses the session: closing the tab, or starting the next session, saves it without reflection data (see Session Tracking).

---

## Interstitial Journal

ADHD-friendly timestamped note capture. Three entry points:

### 1. Writing box (Timer panel and Journal tab)
**Rich editor (Milkdown Crepe).** The box is a rich-text editor: formatting shows as you type (`**word**` turns bold, `- ` starts a bullet list) with no symbols left on screen.
- **"/" menu** on an empty line: Text, Heading 1–3, Quote, Divider, Bullet / Ordered / Task list. Image, code block, table and maths are left out of this build
- **Selection toolbar** when you select words: bold, italic, strikethrough, inline code, link (with a pop-up to edit or open the link). **Drag handle** (⋮⋮ and +) next to the line under the mouse to move a block or add one
- Markdown shortcuts as you type: `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `- ` / `1. ` lists, `# ` / `## ` / `### ` headings, `> ` quote, `---` divider; checklists from the "/" menu (Task list). Enter starts a new paragraph or list item; Shift+Enter is a line break within it
- **Loading:** `vendor/crepe.js` (~700 KB minified, ~226 KB over the wire) + `vendor/crepe.css` load the first time a writing box opens (Timer panel) or the Journal tab opens, so the Timer screen loads as before. If they can't load, the plain text box below is used instead (with the styled-text layer, list keys and ⌘B / ⌘I / ⌘K toolbar). Built once by `vendor/build-crepe.sh` (pinned Crepe 7.23.0, journal set of features only); the tracker itself has no build step
- **Stored as plain text, one line per row** (unchanged format): `toCrepe` turns runs of plain lines into one paragraph with line breaks (an empty line becomes an empty paragraph) and `fromCrepe` turns paragraphs back into lines, with `-` bullets. Old notes open with their lines intact and save back unchanged unless edited (trailing spaces are trimmed; a lone `*` may be saved as `\*`, shown as `*`)
- The plain box stays in the page as the source of truth: the editor writes its text there on every change, so the shared draft, the "N left / N over" counter (5,000 chars; saving is refused while over) and the other box stay in step
- Themed from the tracker's colour and font variables (`--crepe-color-*` mapped to `--text`, `--card`, `--border`, `--blue`…), so every theme applies. Only the text area scrolls, so Crepe's menus aren't cut off. Uses the browser's own caret in the accent colour (`--blue`), not Crepe's drawn cursor, which ignores the text area's scroll and showed lines above the text in long notes; the plain text box uses the same caret colour
- Keys: ⌘/Ctrl+Enter saves; Esc closes the "/" menu or link box first, then leaves full screen, then closes the card

One writing box, the same beside the clock and in the Journal tab:
- Type pills: Idea / Insight / Learning / Question / Win / Gratitude / To-do, each with a coloured dot; the picked one is filled dark. **Note is the default and has no pill:** with no pill picked the entry is a Note, and clicking the picked pill again goes back to Note (the choice sticks until a save, then goes back to Note). There's no Intention or Reflection pill: intentions are saved when a session starts ("What are you working on?") and reflections by the post-session sheet, parking a task and shutdown; the Intentions and Reflections chips still list them, and a saved one keeps its type when edited. **Tab / Shift+Tab** in the open box steps Note → Idea → … → To-do → Note (`JR_PICK`; inside a list, Tab still indents). The in-place to-do editor has the same pills. The placeholder follows the type ("Capture a thought…", "What’s the idea?", "What do you understand now?", "What did you learn?", "What are you wondering about?", "What will you focus on next?", "How did that session go?", "What went well?", "What are you grateful for?", "What needs doing?"), a To-do shows an empty checkbox in front of the text, and the button reads "Save note" / "Save idea" / … Up to 5,000 characters
- **Enter adds a new line. ⌘+Enter or ⌘+S (Ctrl on Windows/Linux) or the Save button saves.** ⌘/Ctrl+S never downloads the page: anywhere in the tracker it saves the open writing box or editor (even with focus on a pill or button), or does nothing when none is open. It also saves the in-place to-do edit. Shift+Enter is a new line, like Slack and Messages. On pointer devices the Save button shows the key ("Save note ⌘↵") and its tooltip says "Save (⌘+Enter)"; touch screens show just the label. It is dimmed while the box is empty
- Grows with the text up to about 12 lines (260px), then scrolls. In the last 500 characters a yellow "N left" counter shows in the footer
- **While the timer runs** a "Linked to current session" chip shows (its tooltip names the session and minutes in); notes are tied to a session by time, so they show under it in the Day view and in the Now card. **When the timer is idle** nothing shows: the "+ Time range" button is hidden for now (CSS, `.wr-meta .wr-range-btn`; the code is kept, and older entries keep their ranges)
- **One shared draft:** unsaved text and type are kept on this device (`localStorage[dwt_journal_draft]`) and mirrored between both boxes, so a note started beside the clock is still there in the Journal tab; cleared on save
- Both boxes (beside the clock and on the Journal tab) rest as one line ("Write a note, idea or to-do…", with an **N** hint on pointer devices). Click it or press **N** (or **J**, the older key) to open it, or **F** to open it straight in full screen (F on an open box takes it to full screen, keeping the text). The keys open the box of the screen you're on (beside the clock, or the Journal tab's), not in focus mode (there N parks a thought, see Focus mode) or with the theme picker open, and never while typing: not in any text field, the note editors, a select, or mid-composition (accents, IME), so N, F and J type normally in notes. Open, it is a **Quick capture** card: a **header** (a dot in the type’s colour, "Quick capture", then "· during focus · 48m today" in mono — "during focus" only while the timer runs; ⤢ full screen and ✕ close on the right); the **type pills**; the **text** (17px); a **meta row** (session chip or time range); and a tinted **footer** with "Tab type · Esc close" key hints (pointer devices only), **Cancel** (closes, keeping the draft) and **Save**. **Wide screens:** a 620px card in the middle of the screen over a dimmed, slightly blurred page (it fades and lifts in); the text grows to half the screen. **Phones (< 800px):** a bottom sheet that slides up; the type pills are one row that scrolls sideways. **Esc** or clicking outside folds it back, keeping the draft (a click outside only closes the card; click again to act); saving closes it. Each box has its own dimmed backdrop placed next to it (`.tp-backdrop`)
- **Full screen (⤢)** in the header of either box: the box fills the screen as a quiet page (an 800px column with the same header, pills and footer). **Esc** or ⤡ goes back to the card (Esc again closes it); saving leaves full screen
- **Plain box (fallback) toolbar:** **B** (⌘/Ctrl+B), *I* (⌘/Ctrl+I), link (⌘/Ctrl+K), bulleted list, numbered list. Buttons don't take focus from the text. B / I wrap the selection in `**…**` / `*…*` and unwrap it when pressed again. Link wraps the selection as `[words](https://)` with `https://` selected to paste over (a selected URL becomes `[link](url)`). The list buttons add or remove `- ` / `1. ` on every selected line
- **Lists keep going:** on a line starting with `- `, `* ` or `1. `, Enter starts the next item (numbers count up); Enter on an empty item ends the list; Tab / Shift+Tab indent and outdent list lines (2 spaces). Shift+Enter is a plain new line. Edits go through the browser's editing, so ⌘Z undoes them
- **Paste a link over selected words** to make `[words](url)`
- Notes are stored as plain text; saved entries show them formatted everywhere entries appear (timeline, list, panel): headings, quotes, dividers, list lines with a hanging indent and • or the number, checklists (☐ / ☑, ticked ones struck through), **bold**, *italic*, ~~strike~~, `code`, links (open in a new tab, `[text](url)` or bare URLs), #tags in blue, search matches highlighted. Clicking a link opens it instead of starting an edit
- **Undo (5 s):** after saving, a toast "Saved note · UNDO" takes the entry back out and puts the text and type back in the box. Deleting hides the entry with "Deleted “…” · UNDO"; storage is only touched once the toast goes away (or when a new action replaces it, or the page closes)
- Saved with `type` = the chosen pill (`todo` sets `isTodo: true`)
- Colours: Note blue, Idea purple (`--c-idea`), Insight teal (`--c-insight`), Learning tan (`--c-learn`), Question orange (`--c-question`), Intention green, Reflection yellow, Win lime (`--c-win`), Gratitude pink (`--c-grat`), To-do grey (`--c-todo`).
- Type icons (`JR_ICON`, `jrIcon`): one set on a 16px grid with a 1.6 stroke and round ends, drawn in **three tones** of the type's colour: the line, a soft tint inside (`.jr-ic-tint`, 28%), and an accent on the part that carries the meaning (`.jr-ic-hl` stroked / `.jr-ic-hf` filled, `--ic-hi`: the type colour mixed 40% with white on dark, 62% with black on light, the two swapped on a pill filled with the text colour; full screen's picked pill is only tinted, so no swap there). Accents: Note's lines, Question's ?, Intention's bullseye, Reflection's hands, Win's star on the cup, Gratitude's shine, To-do's tick. Note: a page with lines · Idea: a flask (something to try) in three tones: purple outline, tinted liquid, and bubbles in a light tone (`--c-idea-hi`; darker on the light theme, swapped on a filled pill). No bulb, which is the question button · Insight: three solid dots joined by a line, ending in a spark lit in a warm colour (`--c-spark`: pale gold on dark, amber on light; `--c-spark-on-text` on a filled pill), for connecting the dots and then the click · Learning: an open book, pages tinted and its lines in a light tone (`--c-learn-hi`) · Question: a question mark in a circle · Intention: a target · Reflection: a clock turning back · Win: a trophy · Gratitude: a heart · To-do: a ticked box. They show in the type pills (in place of the coloured dot), the writing box header (the current type), the filter chips, and before the type label under each entry
- What the newer types are for: **Insight**, something you now understand and want to keep; **Learning**, anything you learned; **Question**, an open question you're still working through; **Win**, something you did well; **Gratitude**, something good that came to you. Red is kept for errors and delete, so nothing unfinished looks like an error

### 2. Pre-session Intention Banner
- Slides down from top of screen 400ms after a pomodoro starts (timer already running — non-blocking)
- "What's the focus for this session?" textarea (max 100 chars)
- **START FOCUSED** saves the intention · **Skip** dismisses with no penalty
- Saved as `type: "pre"` journal entry
- Text carried forward as a hint in the "What's next?" field of the next reflection

### 3. Brain Dump (post-session)
- In the reflection modal after each session
- Saved as both a session field and a `type: "post"` journal entry

### 4. Prompts (questions to start writing)
67 questions in 11 categories (`PROMPTS` in `index.html`): Check-in, Thoughts and worries, Gratitude, Kindness, People, Values, Curiosity, Ideas, Thinking, Writing, Looking ahead. Three places use them.

**How the questions are written:** each one makes sense on its own, with nothing before it, because the invitation shows it alone. A question about "something" names it in a short lead-in ("A decision I'm weighing: what am I assuming…", "Pick an idea: …"), never a bare "this" or "here". They talk to yourself in "I" (the answer follows on: "What do I need?" → "I need…"); lead-ins have no pronoun. Freewrite is the one instruction. The set leans on journaling research: a one-word feeling label (affect labelling), outside-view questions ("If a friend watched my day…", self-distancing), a best-possible-self question in Looking ahead, gratitude asked sparingly, and a way out after a worry (below).
- **Invitation beside the clock** (Timer screen, between the Now card and the writing box): "THIS MORNING · LOOKING AHEAD", one question, and **Answer** (opens the writing box with that question), **↻** (another question) and **Browse** (the library, starting on this question). It is **hidden by default**; it shows only when `localStorage[dwt_prompt_invite_on]` = `'1'`. **×** turns it off (`removeItem`), with Undo, which turns it back on. The moment picks the categories (`prMoment`): while the timer runs or is paused, Check-in ("While you focus"); otherwise before noon Looking ahead / Ideas / Check-in, from 5 PM Gratitude on Wednesdays and Sundays only (it wears off when asked too often) and Kindness / People / Looking ahead / Thoughts and worries on other evenings, and in between Check-in / Curiosity / Thinking / Values. Morning and afternoon pools also hold **Freewrite** twice, so it comes up a little more often than any one question (about 1.6× in a 600-pick test). It moves to a new question when the moment changes (checked on every timer change, via `wrRefreshCtx`) or when its question is answered and saved
- **Question strip in the open writing box** (both boxes): a bulb button in the header, left of the paper button, adds a question for the moment, or removes the one there (it shows pressed while there is one). The strip sits between the type pills and the text and stays while you write: the category in small mono caps, the question in the heading font, then **Browse**, **↻** (another question in the same category) and **×** (remove). With a question the text placeholder reads "Start writing…". A question can choose the type, but only over a plain Note (`prType`): Ideas questions make an Idea, Gratitude questions a Gratitude; "What did I learn or notice today?" a Learning; "What do I understand now that I didn’t before?" and "What surprised me this week?" an Insight; "What am I curious about lately?" and "What question am I still turning over?" a Question; "What did I do well today, even if it was small?" a Win. Picking a type by hand (pill or Tab) keeps it. The question is part of the shared draft (`dwt_journal_draft` keeps `prompt`), so it's in both boxes and survives a reload. A question only stays with something written under it: closing the box with nothing written drops it (and a type the question chose goes back to Note), so opening the box by hand (a click, N) starts without a question; a draft is restored with its question only if it has text
- **Prompt library** (`#plSheet`): a sheet with a search box, categories down the left (Favourites first, with counts) and the questions on the right. Search matches the question or its category, across every category. Click a question to select it, double-click or **Write with this** to put it in the box and open it; **☆/★** stars it into Favourites (`localStorage[dwt_prompt_favs]`, this device only); **↻ Surprise me** picks one from any category. It opens on the category of the question already in the box (or the invitation's, or the moment's first category). Esc, × or a click outside closes it, and the writing box behind it stays open. Phones (≤ 640px): a bottom sheet with the categories as a row of chips that scrolls sideways
- **Several questions in one note** (`w.pickPrompt`, used by Answer, Write with this and the strip's ↻): the latest question is the last one added in the text, else the strip's. If nothing is written under it, picking another question swaps it. Once something is written, the new question is added below the writing as a heading line (`### What made me smile today?`) with the caret on a new line under it, so the note reads question, answer, question, answer. ↻ looks in the latest question's category, leaving out questions already in the note. **A way out after a worry:** once a heavy Thoughts and worries question (`PR_HEAVY`: what's on my mind, what am I worried about, what story am I telling myself) has an answer, ↻ offers a turning question instead (`PR_TURN`: what I'd tell a friend in my place, what part I can control, one small step, will it matter in a year, what to let go of); ↻ on an unanswered turning question swaps it for another turning question. The library opens on the latest question. Added questions are found by matching heading lines against the question list (`prInline`), so editing or deleting one by hand needs no bookkeeping. Headings in the editor use the heading font, as in saved entries; an `h3` after other text gets 14px of room above it. The bulb button still adds or removes only the strip's question
- Random picks skip the last 40 questions shown (`localStorage[dwt_prompt_seen]`), unless every question in the categories has been seen
- **Saved as one entry** with the strip's question as `prompt` (the question) and `promptCat` (its category), only when there is one; questions added later are part of `text`. Journal rows show it in small italics above the answer (timeline, list, the Now card); journal search matches it too. Editing an entry keeps it. Undo after saving puts the question back in the box
- Analytics events: `prompt_answered` (with `category` and `count`, the number of questions in the note), `prompt_library_open`

### 5. Dictation
A mic button in the open writing box's header (both boxes), left of the bulb, uses the browser's own speech recognition (`SpeechRecognition` / `webkitSpeechRecognition`): Chrome, Edge and Safari; the button is hidden where there is none (Firefox).
- Tap to start: the mic turns red and a bar under the text shows a pulsing red dot, "Listening…" and, in italics, the words still being heard. Each finished phrase goes in at the caret (replacing a selection), in the rich editor and the plain box alike, so the draft, the other box and the counter update as with typing
- A space goes before the words unless the caret follows one; the first letter is a capital at the start of a line or after . ! ?. Chrome adds little punctuation of its own, so say "period" or fix it after
- It keeps listening through pauses (browsers end recognition after a silence; it restarts while the mic is on). Tap the mic again to stop (the last phrase still lands); closing or saving the box stops it too and drops anything not yet heard. The button doesn't take focus, so the caret stays put
- **Language picker** in the listening bar, after "Listening…": English (India) (default), हिन्दी Hindi, English (US), English (UK) (`WR_LANGS`). The choice is kept on this device (`localStorage[dwt_dictation_lang]`) and used the next time. Changing it mid-note lets the phrase in progress land, then listening restarts in the new language, so one note can mix sentences in each. For Hinglish in Roman letters, English (India) works best; Hindi writes Devanagari. A language the browser can't do stops dictation with a toast
- The first use asks for microphone permission; if it's blocked, a toast says to allow it in the browser's settings; a network or other error stops it with a toast
- **On device when it can be** (Chrome 139+): before each start it asks the browser whether the language's pack is installed (`wrLocal`: `SpeechRecognition.available({ langs, processLocally: true })`, or `availableOnDevice(lang)` in early builds). If it is, recognition runs on the device (`processLocally = true`): private, works offline, no server to throttle it, and a green **On device** tag shows in the bar. If the pack can be downloaded, the bar shows **Offline · ~60 MB**; tapping it downloads the pack (`wrInstall`: `SpeechRecognition.install(…)` / `installOnDevice`), shows "Downloading…", then restarts on the device; until then the cloud is used. If the device refuses a language (`language-not-supported` while on device), that language uses the cloud for the rest of the visit (`wrNoLocal`). Browsers without on-device recognition (Safari, older Chrome) just use their usual service, with no tag
- **Network drop-outs:** Chrome's cloud recognition sometimes fails with a "network" error. The bar says "Reconnecting…" and it tries again after 1.5 s, then 3 s; words coming through reset the count. A third failure in a row stops dictation with a toast ("Couldn't reach the speech service. Check the connection")
- Privacy: in the cloud (Chrome without the pack) the audio is sent to Google's servers to be turned into text; on device it stays on the computer; Safari can do more of it on the device
- Analytics events: `dictation_start` (with `lang`), `dictation_install` (with `lang`)

### Panel beside the clock (Timer screen)
Right-hand card on wide screens (≥ 800px). On phones the same blocks sit right under the START/PAUSE buttons, above Today's sessions; while the timer runs the Now card moves above the to-dos. Hidden in focus mode.
- **To-do:** open to-dos, oldest first. Ones left from earlier days come first with a grey date tag ("Nov 27" / "Yesterday"); today's follow. Ones sent to today at a shutdown show no date tag, and a step planned at shutdown shows under the text ("→ When…, I'll…"). To-dos sent to **Later** at a shutdown are left out, so the list starts fresh; a "N in Later →" link opens Journal → List with the Open to-dos filter. Tick to complete (a ticked one stays listed, struck through, until the next load); tap the text to edit; × deletes. Shows 8 open ones, then "Show all N →" opens Journal → List with the Open to-dos filter. "+ Add a to-do" opens the writing box set to To-do. The open to-dos from earlier days are loaded with today's entries (`carryTodos`, Firestore query `isTodo == true && todoCompleted == false`)
- **Now card** while the timer runs or is paused: "🍅 label" (or Pomodoro / Stopwatch), start – planned end, "N min in" (refreshed once a minute) or "paused", and every note written since the session started (the intention saved from the label is left out because it repeats the title). When idle it shows only "Next up: …" (from the last session's reflection) with **Start this →**, which fills the label field. Hidden when idle and there's nothing to show
- **Prompt invitation** (see Prompts above), off by default (opt in with `localStorage.dwt_prompt_invite_on = '1'`)
- **Writing box** (see above) and **Open journal →**, which reads "Open journal · N notes today →" and opens the Journal tab on Today
- **SHUT DOWN THE DAY** button with "lights up at [6:00 PM]" next to it (see Shutdown ritual; shown from 5 PM)
- Finished sessions are **not** journal entries: they live in Today's sessions, the Journal day timeline and the charts. Older builds logged each session as a `pomodoro`/`stopwatch` journal entry ("25m · label"); those stay in storage but are hidden everywhere (Timer screen, Journal tab, revisit count) via `isNoteEntry`

### Journal tab
JOURNAL tab in the nav, second after Timer (Timer · Journal · Stats · Break). Two panes: **Day** and **List & search**.
- **Phones:** a DAY | LIST & SEARCH switch with a sliding underline; swipe sideways (scroll-snap pager) or tap to switch. The underline follows the swipe
- **Wide screens (≥ 800px):** both panes side by side as cards (Day left, List right), no switch; the List pane is sticky with its own scroll
- Below 480px the main tab bar hides its icons so four tabs fit

**Day pane**
- Title "Today · Sun, Nov 29" (or "Yesterday · …", or the date) and a count of entries and sessions
- **Week strip:** 7 days with day initial, date and a dot on days with entries. Tap to open a day; the strip keeps the chosen day in view, so tapping its left end walks back in time
- **Open to-dos carry over:** on Today, a neutral "↩ N open to-dos from earlier days · Show" card when unticked to-dos exist on earlier dates; Show switches to List with the Open to-dos filter
- **Writing box** (Today only): the shared writing box described above: one line until clicked, then the centered card (bottom sheet on phones), same as beside the clock
- **Timeline:** the day's entries in time order with 🍅 / ⏱ session dividers ("🍅 9:15 AM – 9:40 AM · 25m"). Today's dividers come from the live session list; past days load that day's sessions once and cache them (`jrSessionCache`)
- Each entry: coloured bar by type (or tick box for to-dos), full text with #tags in blue, type label and time, × to delete (shown on hover; always faintly visible on touch screens)
- **Open a note:** click or tap a saved note, idea, intention or reflection (in the day view, the list, or beside the clock) and it opens full screen in its own editor: its text, type pills and question, with the bulb, Browse, ↻ and dictation as in the writing box. Save (⌘/Ctrl+Enter) updates the entry (text, tags, type, and the question, which can be changed or removed); Cancel or Esc (after leaving full screen) drops the changes. The time range isn't edited here. This editor keeps no draft and never touches the writing box's draft. N / F do nothing while it's open
- **Tap to edit (to-dos):** tap a to-do's text to edit it in place in the rich editor (the plain box with its toolbar until the editor has loaded once) plus the **type pills**, so a Note can become an Idea or a To-do (`type` and `isTodo` are saved; an older note turned into an open to-do joins the carried-over list). ⌘/Ctrl+Enter or clicking away saves (tags re-parsed), Esc cancels, an empty edit is ignored

**List & search pane**
- Search box: matches entry text and tags (with or without the #), highlights matches with `<mark>`
- Filter chips: All, Open to-dos (with count), Ideas (with count; entries saved with the Idea button, or tagged #idea / #ideas), Insights, Learnings, Questions, Wins, Gratitude, Intentions, Reflections, Notes, plus your 4 most-used other #tags. On wide screens the chips wrap onto a second line; on phones they scroll sideways
- **All** (with no search) leaves out to-dos and intentions (incl. the one saved from "What are you working on?" at START), so it reads as notes, ideas and reflections. They still show under **Open to-dos** / **Intentions**, in search results, and in the Day timeline
- Results grouped by day (newest first) with a result count; tap a day header to open that day, tap an entry to open its day with the entry highlighted. Ticking and deleting work in the list too
- Shows the newest 300 matches, with a note to narrow down when there are more

**Loading:** opening the tab reads every journal entry once (`jrAll`) and works from memory after that; it reloads if the copy is older than 5 minutes (so entries from other devices show up). Today's entries on the Timer screen share the same objects, so a tick or edit shows in both places. Signing in again drops the copy.

### Revisit Trigger
- On first open of a new day, checks if the previous date with entries had ≥1 entry
- If yes, shows an info-tone card above the timer: "You captured N thoughts yesterday. Review →"
- "Review →" opens the Journal tab on that date
- Dismiss button hides the card for the rest of the current day

**Data per journal entry:**
```
text, type (quick|idea|pre|post|todo), sessionId (nullable), date, timestamp,
isTodo, todoCompleted, startedAt / endedAt (optional time range),
tags: string[]   ← parsed from #hashtags in text (added on save, backfilled by migration)
resolved: false  ← reserved for future use
prompt, promptCat ← the question answered and its category (only on entries written to a prompt)
to-dos, set by the shutdown ritual (all optional):
  plannedFor     ← date it was sent to ("Tomorrow")
  later: true    ← sent to Later; hidden beside the clock
  letGo: true    ← let go (saved with todoCompleted: true, so it drops out of the open-to-do query)
  carryCount     ← how many times it was sent to Tomorrow
  nextAction     ← the "When…, I'll…" step planned for it
```

**One-time migration:** on first login after schema update, all existing entries get `tags` and `resolved` backfilled. Flag: `localStorage[dwt_journal_v2_migrated]`.

---

## Shutdown Ritual

Closes the workday in about two minutes, then keeps the app quiet until tomorrow. The design and the research behind it are in `reports/Shutdown ritual design research.md` (repo root, untracked).

**Trigger:** the **SHUT DOWN THE DAY** button under "Open journal →" in the panel beside the clock. It's hidden before 5 PM (or before the stop time, if that's earlier), so the stop time can only be changed from 5 PM on. Its dot lights up once the stop time has passed on a day with at least one session (checked every 30 s). The stop time defaults to 6:00 PM and is edited in place ("lights up at [time]"). Saved in `localStorage[dwt_shutdown_prefs]` and, when signed in, `users/{uid}/meta/prefs` (`shutdown: { at }`). There is no notification yet.

**If a session is running**, the sheet says "A session is still running" with NOT YET / STOP SESSION (STOP SESSION opens the usual stop or park flow).

**The sheet** (bottom sheet on phones; a centered 560px card on wide screens; Esc or a click outside closes it and nothing is saved). Four steps with a progress bar; the order never changes:
1. **Today, briefly:** focus time, sessions, and a neutral "+/− vs your 15/30-day average" (when the month chart has loaded). "Moved forward" lists sessions' "What did you get done?" notes and to-dos ticked today. One optional line whose prompt alternates by date: "One good thing from today" / "One thing that worked, or that I'd change". It's saved as a Reflection entry. No ratings, misses or streaks
2. **Open loops:** "Anything else on your mind?" (one per line; **+ Add to the list** saves each as a to-do and adds it below). Every open to-do (not in Later) gets **Tomorrow / Later / Let go**. To-dos already sent to Tomorrow start on Tomorrow. **Rest → Tomorrow (N)** decides all undecided ones except those moved 3+ times, which show a "moved N×" tag and must be decided one by one. "N waiting in Later · review" (collapsed) lets Later items come back. NEXT stays disabled ("N TO DECIDE") until everything has a choice
3. **On your mind tonight?** Pick up to 3 of the kept to-dos (zero is fine); each gets one line: "When [time or cue], I'll [first concrete step]". The 4th checkbox is disabled
4. **Tomorrow:** "These carry over", with counts (for later · let go), then every to-do sent to Tomorrow (with its planned step, if any). "Anything to add for tomorrow?" (one per line; **+ Add to tomorrow** saves each as a to-do already set to Tomorrow and adds it to the list; text left in the box is added on close). **CLOSE THE DAY** (green) saves everything. Next morning these show in the to-do list beside the clock

**On close:** each to-do gets its fields (Tomorrow → `plannedFor` tomorrow, `later: false`, `carryCount + 1`; Later → `later: true`; Let go → `todoCompleted: true, letGo: true`; a planned step → `nextAction`). For signed-in users it waits up to 5 s for to-dos added in step 2 to get their Firestore id. The day's record is saved (below).

**Closed state** (until midnight, or until reopened):
- A "Shutdown complete. / Closed at 6:12 PM. Everything open has a place." card at the top of the Timer screen, with a **Reopen day** link
- The daily target bar and the Last 15/30 days card are hidden; the shutdown button is hidden
- The START button reads **REOPEN DAY**. Starting a timer any other way (e.g. the picture-in-picture window) reopens the day first
- The Stats tab shows "The day is closed · Stats are resting until tomorrow" with **Show them anyway**
- The writing box and to-dos still work, so a stray thought can be written down without reopening
- Reopening logs `reopenedAt`; closing again later replaces `closedAt`

**Data:** one doc `users/{uid}/meta/shutdowns` with `days: { [date]: record }` (guest: `localStorage[dwt_guest_shutdowns]`), so the existing `meta/{id}` rule covers it:
```
closedAt, reopenedAt, deepSecs, line,
decisions: [{ todoId, choice: tomorrow|later|letgo }],
plans: [{ todoId, text }]
```
Records saved before Dec 2026 may also hold `firstBlock` / `firstBlockOutcome` from the old "First thing tomorrow" step; nothing reads them now.
Loaded with the day's journal entries (`loadShutdowns` from `loadJournalEntries`). Analytics events: `shutdown_open`, `shutdown_complete`, `shutdown_reopened`.

**Not built yet:** a notification at the stop time, a card for a skipped shutdown, moving untriaged to-dos to Later after 3 days, a date on Later items, a weekly view of closed days (Stats shows only a "days closed" count for the period).

---

## Break System

### Post-session suggestion sheet
- Slides up automatically 350ms after every completed session (after reflection is saved)
- Context-aware subtitle: "Long session — your body needs a real break" / "Quick check-in — try a micro-reset" / "You've been focused — rest your mind"
- 6 activity cards, smart-scored by time of day, session length, and recency; first card is pre-selected
- Anti-distraction reminder: "avoid phone & social during your break"
- START BREAK → countdown timer · SKIP / backdrop click → dismiss

### Break tab
- BREAK tab in nav; shows 6 smart suggestions
- Tap any card → countdown starts immediately (no select step)
- ↻ Refresh button re-runs suggestion engine
- Recent Breaks list: last 5 breaks with time-ago labels

### Break countdown
- Full-screen overlay, MM:SS in green (turns yellow at ≤30s)
- If activity has a link: link button shown, auto-opens after 600ms
- `openJournal: true` (Brain dump) no longer opens anything: the old Quick Capture sheet sat behind the countdown overlay, and the writing box now lives on the Timer screen
- DONE → logs break · END EARLY → logs break as ended early

### Break Impact

Shown below Recent Breaks when ≥3 breaks have been logged (all sessions are loaded on demand if the Stats tab hasn't been opened yet).  
Finds sessions that started within 30 min of each break type, averages their focus rating, and shows a ranked bar chart.  
Requires ≥2 qualifying sessions per activity name to appear.

### Customize Library
- Collapsible editor in Break tab
- Per-activity: name, duration (min), optional URL
- Add new activities, delete existing ones
- SAVE LIBRARY persists to Firestore (auth) or localStorage (guest)

### Smart suggestion algorithm
- Base score 10 per activity
- Morning (<12h): +5 breathing/stretching
- Evening (≥18h): +5 stillness/eye reset
- Long session (>45min): +6 active reset, +4 stretching
- Short session (<20min): +6 eye reset/breathing
- Recently used: −2 to −10 (most recent = −10)
- Random jitter: +0–2
- Greedy pick 6 with category variety; index 0 = recommended

### Data
```
break_library (Firestore: users/{uid}/break_library/lib | guest: dwt_guest_break_library)
  → { categories: [{ id, name, activities: [{ id, name, defaultDuration, links[], openJournal? }] }] }

break_log (Firestore: users/{uid}/break_log/{id} | guest: dwt_guest_break_log)
  → { activityId, name, category, durationSecs, date, timestamp }

dwt_break_recents (localStorage, device-local)
  → [{ activityId, name, category, ts }]  // max 5
```

---

## Stats Panel

Accessible via the STATS tab. It reads as a review of one period, not a wall of numbers: a headline, then one card per question, each answered in a sentence first with its chart under it as the evidence.

**Period switch** (top right): **Week / 30 days / 90 days** (`chartRangeDays`, default 30). Every section follows it, and the headline compares it with the same number of days just before it. Cards with nothing to show hide themselves; ones that need a habit (naming sessions, rating them) say what to do instead.

| Section | Content |
|---|---|
| Headline | Total deep work for the period in large type, the change on the previous period ("▲ 22% on the previous 30 days (14h 5m)"), and a sentence: average per day, how many days reached the 3.5h goal and the best day. Then up to three figures: sessions (with average length), average focus out of 5, and days closed with the shutdown (only once a shutdown has ever been saved). Then the daily column chart (see below) |
| When do you focus best? | Column chart of focus per clock hour (7 AM–9 PM, wider if there's data outside it). A session's minutes are split across the hours it spans; the busiest hour is highlighted. The sentence names the two-hour window holding the most focus, and the start hour whose sessions rate best when that's at least 0.2 above the average (needs 3 rated sessions in the hour). On 30 and 90 days, a second chart shows the average per weekday and the sentence names the strongest one. Hover or tap a bar for minutes and ratings |
| Where did the time go? | Session names grouped case-insensitively: top 5 with time and share of the period, then "N other tasks" and "No name" (unnamed time). The sentence names the biggest one and how many tasks there were |
| What did you capture? (full width) | The journal over the same period, from the same copy of every entry the Journal tab uses (`jrAll`, loaded here if missing or older than 5 min). Intentions are left out (they repeat the session names). Sentence: entries and on how many days, how many answered a question, and the share of to-dos written that are done. Below: a segmented bar of entry types with icon legend and counts (fixed type order and the journal's type colours); a to-do bar (done / let go / still open); the most-used #tags as chips that open Journal → List filtered by that tag; and **Worth reading again**: the newest Win and the newest Insight (or Idea) of the period, which open that day in the Journal with the entry highlighted |
| How good was the focus? | Average rating for the period and the change from the previous one. A column chart of the average rating by session length (under 20, 20–45, 45–60, 60–90, 90+ minutes, scale fixed at 5); the best bucket (2+ rated sessions) is highlighted and named when at least two buckets have enough ratings |
| What pulled you away? | Distractions logged in the period (custom "other: text" ones by their text), how often, and what each cost: the average rating of sessions with it minus the period's average (2+ rated sessions). The sentence names the most common one, the costliest, and how many rated sessions had none |

**Daily chart:** SVG column chart, one bar per day. Days that hit the 3.5h goal are bright; days below it use a dimmer step of the same blue; empty days show as a small tick. A light 0/2h/4h scale, a green goal line with a "goal 3.5h" label, and only the best day gets a value label. Weeks (Monday start) get faint alternating bands. The axis has a day initial under every bar when there's room (today in bold) and the date at the start of each week (every date on Week; on 90 days only the 1st of each month). Hover or tap a bar for a date pill on the axis and a tooltip with hours, sessions, average focus and distance from the goal. Colours come from the `--chart-*` CSS variables (per theme). The small charts in the cards (`drawMini`) use the same colours and tooltip.

**Behind the scenes:** the 3.5h target streak is still worked out here (it feeds the timer screen's goal bar via `localStorage[dwt_target_streak]`, and the 🔥 streak and hours milestone toasts), but it is no longer shown as a card. A day's sessions and notes are read in the Journal tab's Day view, so Stats has no History section.

---

## Auth & Data

**Sign-in options:** Email/password · Google OAuth · Guest mode  
**Guest → auth migration:** Guest sessions and journal entries automatically migrate to Firestore on first sign-in, with every field (reflection, void, to-do state, prompts, time ranges). Each keeps its guest id as its doc id, so an interrupted migration that runs again doesn't duplicate anything.

**Storage:**
| Mode | Sessions | Journal |
|---|---|---|
| Guest | `localStorage[dwt_guest_sessions]` | `localStorage[dwt_guest_journal]` |
| Signed in | Firestore `users/{uid}/sessions/{id}` | Firestore `users/{uid}/journal/{id}` |

**Firestore rules needed:**
```
match /users/{uid}/sessions/{id} { allow read, write: if request.auth.uid == uid; }
match /users/{uid}/journal/{id}  { allow read, write: if request.auth.uid == uid; }
match /users/{uid}/meta/{id}     { allow read, write: if request.auth.uid == uid; }
```

---

## Theme

🎨 button in the header opens the theme picker (Esc or tapping outside closes it).

**13 themes**, each a set of CSS variables (colours, ring colours, chart colours, fonts) defined in `THEMES` in `index.html`:
- Dark: Current (default), Ember, Forest, Nocturne, Mono + Lime, Ocean, Aurora (gradient ring while running), Neon, Graphite
- Light: Arctic (the old light mode), Dawn, Matcha, Sakura

**Watch face and colour** are picked in the same sheet (see the Watch face bullet above); they are not part of a theme, so every theme gets both faces.

**How it applies:** `applyTheme(id)` sets the variables on `<html>`, sets `data-theme="light"` for light themes (the few light-only CSS rules still key off that), loads the theme's Google Fonts on demand, and updates the PiP window and the timer ring. Accent tints use `color-mix()` on `--blue`, so nothing needs a per-theme override.
- **No flash on load:** the resolved theme's variables and the gradient and accent settings are cached in `localStorage[dwt_theme_paint]`, and a small inline `<head>` script applies them before first render.
- **Follow system light / dark:** toggle in the picker. It uses the dark pick when the device is dark and the light pick when it's light (shown as "night" / "day" tags), and switches live with the device appearance.
- **Gradient:** a toggle in the picker (off by default) that works with every theme, because the gradient is built only from that theme's own colours. Three soft blobs sit at the page edges: the accent at the top-left, a second accent at the right, and the goal colour at the bottom. The second accent is `--grad-c` (the ring gradient's second colour, otherwise `hit`). The middle of the page, where the timer and text are, stays close to flat `--bg`. Light themes use pastel versions (mixed halfway to white) at slightly higher strength.
  - Cards get a faint accent wash at the top-left that fades into `--card` by the middle: session, stat (not the accent stat card, which has its own gradient), month, focus, history, insight and patterns cards, plus the to-do panel and journal panes on wide screens (on a phone they aren't cards). The wash is a `background-image` over each card's own colour. Sheets and overlays (theme picker, Quick capture, shutdown) stay solid.
  - How: `<html data-gradient>` turns on a fixed `body::before` layer (painted once, so scrolling doesn't repaint it) and a fine grain layer (`body::after`, SVG noise) that stops banding. Strengths are `--mesh-a/b/c` and `--card-wash`.
  - **Accent:** with Gradient on, an Accent row picks a two-colour style for the main timer button (START / RESUME / FINISH) and the timer ring: Solid (default, unchanged), Sheen (the same colour, lighter top-left and deeper bottom-right), Analogous (the colour sliding 35° to a neighbouring hue at the same lightness, `oklch(from … h + 35)`; stays solid in browsers without relative colour syntax) or Goal (into the theme's goal colour; a ring that is already the goal colour, like the Google ring while running, blends into the accent instead). The button uses `[data-accent]` CSS (`--acc-from`/`--acc-to` from `--blue`). The ring's gradient runs along the arc, from 12 o'clock to the tip: `.ring-arc` is a conic gradient (`--ring-a` → `--ring-b` at `--ring-p` turns, a registered property so it animates with the arc) masked to the ring's band, and the SVG arc turns transparent under it. `ACCENT_PAIR` in JS builds the pair from the ring's state colour; the tip dot takes the end colour. Paused stays one solid colour in every style. With Solid, Aurora keeps its own teal→violet ring while running. Text, other buttons and the picture-in-picture window stay solid.
  - Turned off for `prefers-contrast: more` and forced colours. Full-screen writing keeps its flat page (`--pp-page` or Paper) and the break countdown keeps flat `--bg`.
- **Writing paper:** two rows in the picker (and in the box's dots menu): **Pattern** (Plain, Dots, Lines, Margin, Grid) and **Colour** (Page, Cream, Ivory, Sky, Sage). Each colour has a light and a dark shade, picked by the theme: Cream / Charcoal, Ivory / Graphite, Sky / Ink, Sage / dark sage, and the buttons show the name for the current theme. Page means no colour (the card in the box, `--pp-page` in full screen). Any pattern works on any colour. In the open writing box (Quick capture beside the clock and in the Journal tab) the pattern shows only in the text area, and the pills, time range and footer stay plain; full screen covers the whole screen (below). A colour brings its own ink, dots, rules and Georgia for the text (`--pc-bg` / `--pc-dot` / `--pc-rule` / `--pc-text` / `--pc-muted` / `--pc-line`, set per `[data-paper-color]`, with `[data-theme="light"]` versions; the swatches use the same rules). In the box only the text takes the ink; in full screen the whole page does (header, pills, footer), by swapping `--text`, `--muted` and `--border` on the box. **Margin** is blue rules with a red double margin line down the sheet's left side (a `::after` on `.wr-crepe`, so it stays put while the text scrolls), and the text starts 40px in. The old single "Paper" choice (`paper: 'paper'`) reads as Dots on Cream (`paperPrefs()`).
  - **From the box:** a dots button in the box's header (left of full screen) opens a small menu with the same five papers. It is the same setting as the picker's row. The menu stays open after a pick, so papers can be compared on the text behind it; Esc, the button or a click elsewhere in the box closes it, and closing the box closes it too.
  - The sheet sits 10px in from both sides of the box, with 20px of padding around the text (38px on the left for a to-do, to make room for its checkbox). Dot columns start 8px in from the sheet's edge, and grid lines too, so neither cuts through the first letter. Without a pattern the editor keeps its usual −10px left margin and 30px gutter.
  - **Full screen is the paper:** with a pattern or colour on, full screen puts the pattern and the paper colour on the whole screen, under the header, pills and footer too, instead of only behind the text. With no colour (Page) the patterns sit on a neutral page, not the theme's tinted `--bg`: white in light themes, `#17171a` in dark ones (`--pp-page`). Plain gets that page too, so every full-screen note is white, neutral dark or a paper colour. Each paper is defined once as `--pp-img` / `--pp-size` / `--pp-ox` / `--pp-oy`; in full screen the box's own background uses them, offset by `--pp-x` / `--pp-y`, which `w.alignPaper()` sets from the text area's position minus its scroll (on resize, on scroll inside the box, on entering full screen and when the editor loads), so the rows stay under the text as it scrolls.
  - **Type pills and time range in the footer row (full screen, any paper):** `setFull` moves the pills and the meta row (session link / time range) into the footer, left of Cancel / Save (`foot.prepend(types, meta)`), and puts them back on the way out (`head.after(types)`, `foot.before(meta)`). Both are smaller and quieter there: 28px tall (pills 36px on touch screens), 12px text; pills are muted with no fill, and the chosen type gets a light wash of its colour and a matching outline instead of the dark fill. The Tab / Esc hints are hidden in full screen (the character count stays). The footer wraps when it runs out of room (an open time range puts Cancel / Save on a second row); below 520px wide the pills always take their own row, with the time range and Cancel / Save under them, and scroll sideways if they still don't fit. Tab / Shift+Tab still step through the types.
  - **Quiet while typing (full screen, any paper including Plain):** a key that writes (a character, Enter, Backspace; not with ⌘/Ctrl) adds `.quiet` at once, which fades the header, pills, time range and footer to nothing over 0.4 s and hides the pointer. Moving the pointer brings them back (pointer events with no movement are ignored, since the browser sends those when text scrolls under a still pointer), and anything in them that has focus stays visible. Leaving full screen clears it. No fade with reduced motion.
  - How: `applyTheme` sets `<html data-paper>` (the pattern, left off for Plain), `data-paper-color` (left off for Page) and `data-sheet` when either is on; layout rules key off `data-sheet`, pattern rules off `data-paper`, colour rules off `data-paper-color`. The CSS puts the pattern on `.wr-crepe .ProseMirror` (and on the plain `.wr-text` before the editor loads) with `background-attachment: local`, so it scrolls with the text. While a pattern is on, every line is 28px (paragraph padding removed) and the patterns repeat every 28px, so each line sits on a dot row or rule, wrapped lines included. Other blocks are snapped to the same rhythm while a pattern is on: headings are one 28px row, with one empty row above them unless they open the note (a paper colour sets them in Georgia too), quotes lose their margins, list bullets, numbers and checkboxes are 28px tall (not 32) and get the sheet's own colour behind them (`--pp-sheet`: the card, `--pp-page` in full screen, or the paper colour) so a pattern dot never sits beside a real bullet, and the divider is one row with a darker line. Code blocks keep their own box. Pattern colours come from `--text` (`--pp-ink`, `--pp-rule`) on Page, so they suit every theme, and from the paper colour's own dots and rules otherwise; Margin always uses blue rules and a red margin (`--pp-blue`, `--pp-red`).
- **Saved:** prefs `{ id, follow, dark, light, gradient, accent, paper, paperColor }` are kept in `localStorage[dwt_theme_prefs]` and, when signed in, in Firestore `users/{uid}/meta/prefs` (`theme` field). They're read once at sign-in, so a change on one device reaches another on its next load or sign-in. The old `dwt_theme = light` setting is carried over as Arctic.
- Status colours (red delete, yellow warnings, the focus-quality heatmap scale) and Google-coloured icons stay the same in every theme.

**Adding a theme:** add a `makeTheme(...)` entry to `THEMES`. Check the chart pair (`below`, `hit`) with the dataviz palette validator against the theme's `card`, and keep `onAccent` on `accent` at ≥ 4.5:1.

---

## Offline / PWA

Firestore uses its persistent offline cache (IndexedDB, shared by open tabs): sessions and notes saved offline are kept on disk and sent once back online, even if the tab is closed meanwhile.

`sw.js` is network-first for `/tracker/` requests and falls back to the cache when offline, so new deploys load right away. The install step also stores `vendor/crepe.js` and `vendor/crepe.css` (`SHELL`), so the rich editor works offline. Bump `CACHE` when changing caching behaviour so old caches are cleared on activate (now `dwt-v4`).

---

## Tech Stack

- Vanilla HTML/CSS/JS — no build tool, no framework
- Firebase 10.12.0 (CDN) — Firestore + Auth
- Google Analytics (`gtag`) for usage events
- Fonts: DM Sans · Syne · JetBrains Mono (Google Fonts)
- Color palette: Google blue `#4285F4` · red `#EA4335` · yellow `#FBBC05` · green `#34A853`
