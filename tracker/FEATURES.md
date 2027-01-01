# Deep Work Tracker — what it does and where it lives

A focus timer that counts every deep-work session honestly, keeps the thoughts around it (journal), and shows progress against a 3.5 h day. One person, signed in, on a laptop and a phone. Served at `pankajcoding.github.io/tracker/`, no build step.

This file lists every feature in one line, with the file and the names to search for. The code is the detail; the tests are the spec for saving sessions. Keep it to one line per feature when you add one.

## Files

| File | Holds |
|---|---|
| `index.html` | Markup only, plus a tiny head script that paints the saved theme before first render |
| `app.css` | All styles. Themes are CSS variables set by `applyTheme` |
| `js/firebase.js` | The one ES module: loads the Firebase SDK and hands it over as `window.firebaseSdk` |
| `js/core.js` | Config, analytics `gaEvent`, constants, DOM refs, `THEMES` registry, timer and Firebase state, sign-in, `initFirebase`, date helpers, today's session list subscription, delete / rename, shared helpers (`escHtml`, `showToast`, `showError`) |
| `js/sessions.js` | **The session record**: create at START, update, finish, discard, reflection, `planLive` (what to do with live sessions from other tabs/devices). No DOM; tested in Node |
| `js/when.js` | Days, times and repeats of to-dos and meetings: the rules (no DOM; tested in Node), their words, the picker and its dialog |
| `js/journal.js` | Journal saving/loading, writing box, Journal tab, formatting, undo, rich editor (Crepe) |
| `js/last.js` | While the to-dos load: last time's list, ghost rows, the error |
| `js/prompts.js` | Journal questions (`PROMPTS`), invitation, library, question strip, `makeWriter`, journal V2 backfill |
| `js/timer.js` | Revisit card, session list, start/pause/stop, live sync, lost card, end alert, Park sheet, mode toggle, Pomodoro end |
| `js/shutdown.js` | Shutdown ritual |
| `js/meetings.js` | Meetings: saving, the strip above Today, Coming up rows, the line by the clock |
| `js/stats.js` | Stats tab, column charts, 15/30-day card |
| `js/settings.js` | Theme picker: themes, watch face and colour, gradient, writing paper, settings snapshot |
| `js/focus.js` | Picture-in-picture, focus mode, reflection modal |
| `js/breaks.js` | Break suggestions, countdown, Break tab, library editor, reflection buttons |
| `js/flip.js` | The food month's calendar pad: page turn (WebGL), dragging, rolling numbers. One global, `flipPad` |
| `js/food.js` | Food marks: the three meals, reasons after ✕, where they sit, stats pop-up, Stats card |
| `js/phone.js` | The phone widget's copy of today, its inbox, and the Settings row |
| `js/app.js` | Tabs, milestone toast, close guard, PWA install, **Boot** (runs last) |
| `js/clock.js` | Clock, slim bar or neither, `H` |
| `js/mac.js` | The Mac app's bar and sizes; does nothing in a browser |
| `js/refresh.js` | Reloads the lists when you come back, and the page itself when a new version is out |
| `sw.js` | Service worker: network-first, offline fallback. List new files in `SHELL` and bump `CACHE` |
| `vendor/crepe.*` | Prebuilt Milkdown Crepe editor. Don't edit; rebuild with `vendor/build-crepe.sh` |
| `tests/` | `sessions.test.mjs`, `when.test.mjs` (Node), `e2e-run.js` + `fake-firebase.js` (click-through on the real page) |

**How the JS files load:** plain scripts with `defer`, in the order in `index.html`, sharing one global scope (top-level `let`/`const`/`function` are visible across files). A file may only *call at load time* functions from files loaded before it; anything that must run once everything exists goes in **Boot** at the end of `app.js`. After moving code between files, load the page and check the console.

## Tests

- `node --test tracker/tests/*.test.mjs` — the session record: one record per session, saved before the reflection, under 5 min discarded, parked = void, offline, two devices, stale tabs, old backups, errors shown.
- `node tracker/tests/make-e2e.mjs`, then open `http://localhost:8765/tracker/tests/e2e.html#run` (`#run=10-11` for only those steps, in a fresh browser profile) — clicks through the real page on a fake backend (finish, Pomodoro end, skip/rate reflection, park short/long, focus mode, reload mid-session, closed tab → lost card, old backup) and checks the Today total adds up. Also the food marks: saving, a second device, reload, turning the month. 39 checks, including hiding the journal, about a minute and a half.

## Data (Firestore, `users/{uid}/…`)

- `sessions/{sid}` — one record per session, created at START (see the header of `js/sessions.js`). Live: `state` running/paused, `elapsedBefore`, `runStartedAt`, `lastSeen`. Finished: `state: 'done'`, `endedAt`, `duration` (secs), plus `date` (start day), `label`, `type` (pomodoro/stopwatch), `pomoDuration`, and optional `voided`, `parkReason`, `done`, `focusRating`, `distractions[]`, `brainDump`, `nextUp`. **Finished = has `endedAt`**; every list and chart filters with `isFinished`.
- `journal/{id}` — `text`, `type`, `date`, `timestamp`, `tags[]`, `isTodo`, `todoCompleted`, optional `sessionId`, `startedAt`/`endedAt`, `prompt`/`promptCat`, shutdown fields (`plannedFor`, `later`, `letGo`, `carryCount`, `nextAction`), when fields (`at`, `until`, `repeat`, `repId`, `repN`). A to-do for a later day has that day as its `date`.
- `meta/prefs` — `theme` (theme prefs), `focus` (focus mode options), `shutdown` (`at`). `meta/meetings` — `items: { [id]: { name, date, at, until, repeat, skip[], gone } }`. `meta/shutdowns` — `days: { [date]: { closedAt, reopenedAt, deepSecs, line, decisions, plans } }`.
- `meta/food` — `days: { [date]: { breakfast|lunch|dinner: { v: 0 not filled / 1 healthy / 2 off, why, how } } }`, `plans: { [meal]: text }`, `place` (where the marks sit). Followed live; a tap writes only its own meal.
- `break_library/{id}`, `break_log/{id}`.
- `meta/phone` — `code` of the phone widget. The one thing outside `users/`: `phone/{code}` (`owner`, `json`, `at`) and `phone/{code}/inbox/{id}` (`do`, `id` and maybe `step`, or `text`, `at`), see Phone widget.
- Security rules: each user reads and writes only their own `users/{uid}/…` documents (set in the Firebase console, not in this repo).
- Offline: Firestore's persistent cache (shared by tabs) keeps every write on disk and syncs later.
- Old, unused: `meta/activeTimer` (live sync before Dec 2026) and `pomodoro`/`stopwatch` journal entries from old builds (hidden by `isNoteEntry`).

## Food marks — `js/food.js`

- Three marks a day (breakfast, lunch, dinner): a tap goes yellow (not filled) → green ✓ → soft red ✕ → yellow. Hidden while a session runs and in focus mode (`fdHtml`, `fdSetMeal`).
- After ✕, two optional questions, "What was it?" then "Why?", each with + Other (your last three stay as choices) and Skip (`FD_ASK`, `fdAnswer`, `fdOwn`).
- Where they sit, picked in Settings and synced: Menu bar (default: three dots that open a card), Beside clock, Side panel, Top strip, Under START, Like to-dos (`FD_PLACES`, `FD_PUT`, `fdSetPlace`).
- Also in the Journal (dots under each day, the chosen day's meals can be fixed) and in shutdown step 1.
- Stats pop-up from the "% last 7 days" button: Week (last 7 days, today last, a plan for the hardest meal, 12-week line) and Month (a ring per day) (`fdRenderCard`, `fdWeekHtml`, `fdMonthHtml`). Unfilled meals never count.
- The month is a ring-bound pad: drag up for a later month, down for an earlier one, or use the arrows; let go early and the page falls back. The % and bars roll to the new month. Without WebGL or with reduced motion the arrows just switch months (`flipPad` in `js/flip.js`: `attach`, `turn`, `FLIP_MS`).
- Stats tab card "Are you eating better?", hidden until something is marked (`renderFoodStats`).

## Timer — `js/timer.js`, `js/sessions.js`

- Layout by window width (`app.css`, `.timer-main`, `.timer-day`): one column on phones, to-dos first, then the clock; two from 800px (to-dos left; clock, Today and last 30 days right), wider from 1200px; from 1600px a larger clock, text and controls (`--big`: 1, 1.1 from 2000px), up to 1694px wide.
- Clock, bar or neither: H goes round the three. The panel icon beside Stopwatch folds the clock, Today and the 30-day card into a slim bar under the to-dos, in view while they scroll (start / pause, time, task, today's total, stop, show the clock, ✕); its ✕ hides the bar too, leaving a "Show clock" link in the to-do card. The to-dos take the page. On this device only (`dwt_clock_off`, `data-clock-off` 1 bar / 2 neither, `setClock`, `.clk-bar`, `.clk-back`, `js/clock.js`). ▶ on a to-do then starts it at once. Day closed, lost session, meeting line and food marks stay; focus mode still shows the clock. Changing length or mode needs the clock back.
- Pomodoro (15–50 min pills, 25 default) or Stopwatch; the idle clock shows the chosen length.
- S starts the timer and Space pauses or resumes it, on the Timer tab and in focus mode; not while typing, over a sheet, or once the day is closed (key handler in `js/focus.js`).
- START creates the session record; PAUSE / RESUME update it; a heartbeat every 30 s while running (`syncSession`).
- Stopwatch: STOP under 5 min (Park sheet), FINISH from 5 min (saves, then reflection). `MIN_SESSION_SECS` = 5 min; shorter is discarded.
- Pomodoro reaching its end: chime, notification if the tab isn't in front, gold flash, confetti, reflection (`autoCompletePomodoro`). Only one device claims it (`finishSession(…, claim)`); a hidden tab waits 3 s.
- Park sheet (STOP before the end): optional reason and a resume note (where I stopped / next step / open question) saved as a Reflection; a Pomodoro of 5+ min is saved **void** (minutes count, not a 🍅); the task name is put back (`requestStop`, `stopTimer`, `parkNote`).
- Live sync: every tab and device follows the live session records (`subscribeLive` → `applyLive` → `planLive`): start, pause, stop anywhere. Two sessions started offline: the earlier wins, the other is finished as it is.
- Lost card: a running session nobody kept alive for 3 min (tab closed, sleep, locked phone) comes back paused at its last heartbeat: **Keep all time** or **Stop at <time>** (`checkOwnGap`, `showLostCard`).
- Reload mid-session: the timer carries on ("Timer picked up").
- End alert on time in background tabs (`scheduleEndTimer`), notification permission asked on first START (`unlockAlerts`).
- App font (Theme, Clean, Rounded, Montserrat, Bookish, Technical), a matched set over any theme's own fonts, and Writing font (Match app, Newsreader, Kalam) for the open writing box and saved journal notes, never the to-do lists (`APP_FONTS`, `WRITE_FONTS` in `js/core.js`; `themePrefs.appFont`, `writeFont`; `data-app-font`, `data-write-font`, `--f-write`). Typewriter mode wins in full screen; the Classic and Dots/Minimal digits keep their own rules.
- Watch faces Classic / Dots / Minimal and a watch colour (`themePrefs.face`, `faceColor`, `FACE_COLORS`, `buildTicks`, `setDialNumerals`).
- Today's sessions list: newest first, inline rename, delete, long-press to multi-select and bulk delete; "· not synced yet" on a card whose save hasn't reached the server after 2 s (`renderSessions`).
- Daily target bar (3.5 h, `TARGET`), 🍅 count (void ones excluded), Today total = finished sessions + the running one.
- Last 15 / 30 days card with a switch (`dwt_month_range`), opens Stats.
- Revisit card: first open of a day, "You captured N thoughts yesterday. Review →", in the panel beside the clock under the writing box; hidden while a session runs (`checkRevisitTrigger`).

## Reflection — `js/focus.js`, `js/breaks.js`

- Opens after a finished session; the session is already saved. Step 1: "What did you get done?" + stars, DONE; MORE → distractions (14 + Other), brain dump, next up, SAVE. Tap outside = skip.
- SAVE / DONE add fields to the record (`closeReflection` → `addReflection`); "done" and the brain dump also become Reflection journal entries. A new session starting closes it unanswered (`dropReflection`).
- Then the break suggestion sheet.

## Focus mode — `js/focus.js`

- FOCUS button / Z on, Esc / ✕ off; remembered across reloads (`dwt_focus_on`). Hides everything but the ring, title, time line, controls and key hints (N park a thought, Space pause, Esc leave).
- Idle: mode switch, length pills, task field (Enter starts). Controls fade while running. Wake Lock while running.
- Options: Hide numbers, Enter focus mode on START, Full screen (`fmPrefs`, synced in `meta/prefs.focus`).

## Picture-in-picture — `js/focus.js`

- ⧉ opens an always-on-top window (Document PiP): ring, time, task, 🍅 count, START / PAUSE / STOP; follows the theme.

## Staying current — `js/refresh.js`

- To-dos, notes, ideas and meetings load again when you come back to the page (window focus, tab shown, or the mouse over the Mac app), at most once a minute, on the Timer and Journal tabs; redrawn only if something changed (`rfLists`). Sessions, food and theme are followed live and don't need it.
- A new version of the tracker (a newer `Last-Modified` on `/tracker/`) reloads the page only while it is hidden or untouched for 30 min, the timer is idle and the Timer tab is open; mode, length and the open list are kept (`rfUpdate`, `rfIdle`, `rfRestore`). Checked when the page is hidden and every 10 min. A change under `mac/` still needs an install.
- Neither runs with a sheet or writing box open, text in the focused field, a drag, an undo still showing, or a save on its way (`rfFree`).

## Mac app — `mac/`, `js/mac.js`
- A small Swift app (`mac/Sources/main.swift`) around the live page: one window, a menu bar icon, ⌃⌥T from any app shows or hides it. Build with `zsh tracker/mac/build.sh`, or `… install` to put it in /Applications as Deep Work. Page changes need no rebuild; only `mac/` changes do. `TRACKER_URL` points it at another address, e.g. the test page.
- Three sizes (`<html data-mac="slim|list|full">`, `.mac-bar`): Slim (current to-do, time, start / pause / stop), List (the to-do panel, ▶ starts at once; the bar says "3 left · 40m of 3h 30m" until a timer runs), Full (the whole tracker). Each size is remembered, and Slim and List share one width (`savedSize`); it opens in Slim or List, never Full. A sheet that needs an answer opens List from Slim (`roomForSheets`).
- Pin: on top of every app and full-screen app with no Dock icon, or a normal window with one (`applyOnTop`). Every launch starts on top. A window left past the screen's edge comes back when it is shown or opened again (`backOnScreen`). Open at Login is in the menu bar menu. Without the page's bar (loading, offline) the app shows its own strip to move or hide the window (`Strip`).
- List is as tall as its to-dos, up to about ten, or taller for a sheet (`macFit` → `fitHeight`); only its width is dragged. A one-line "Add a to-do" saves to the open tab with Return (`.mac-add`). Bare links show as site/…/last part (`macShortLinks`). The Now card shows only once it has notes.
- Size, full, pin and hide show while the mouse is over the window (`macHover`, sent by the app); start / pause / stop stay put. A thin line under the bar fills with the Pomodoro, or once an hour for the stopwatch (`.mac-line`). Design: artifact `737f3308-929f-438e-8a1d-6f3bb23823f8`, option A on every board.
- The page asks with `macAsk` (`size`, `height`, `top`, `hide`, `drag`, `notify`, `ready`), the app answers with `macState`. No focus mode in Slim and List.

## Phone widget — `js/phone.js`

- An Android home screen widget made in the Claude app (a private artifact, "Deep Work Today"; its code holds the secret code, so it is never committed). Shows the Today / Learn & Free / Ideas / Someday lists under tabs (narrow sizes: one button that goes to the next list; back on Today each day) and the running timer; ticks to-dos and single steps, and adds to the open list. Ideas have no tick. Reads about every 15 min.
- Off until its code is pasted in Settings → Phone widget (`phDraw`, `#phoneCode`, `#phoneBtn`); Turn off deletes the copy.
- Two styles, picked in the widget's own settings on the phone (`Style`): Underline tabs (the lists as tabs, the default) and Next up (a card with the running timer or the first open to-do of Today, the open list beside or under it). Warm black; orange only for the timer, the add button and the open tab. Design: artifact `0642bb92-5909-4413-9b2b-975d9ecf35b0`.
- Funny lines (`Funny lines` in the widget's settings, on by default): the Next up card shows a short Hinglish line under the to-do's name where it has room. It is picked by the to-do's words, age and steps, and can change each morning, noon and evening. None for health, family or money trouble. The set is in the widget's code (`ABOUT`, `ANY`, `AGED`, `QUIET`).
- Lists as tabs where the cell is wide enough, else one button that goes to the next list; tapping the open tab loads anew. The sync button shows only when something waits or the last load failed. A carried-over to-do shows its age (`9d`), a step that is only an address shows its site (`siteOf`, "Atlassian careers"). From 10 pm to 5 am the Next up card rests (`isLate`), its to-do back in the list.
- The copy (`phCopy`): today's open to-dos with their open steps (`phSteps`, 40 at most) and links, the other three lists (`phList`, 30 each, steps too, ideas by name only and also when the journal is hidden), cut to 45 KB (`PH_MAX`), focus seconds, the running task, which ones are priorities (`pri`, they come first) and the highlight's `ink` (by the account's saved theme, so every open tracker sends the same). Any open tracker sends it when it changes (`phSend`, every 5 s).
- The inbox: ticks and new items from the phone (an add's `id` names its list, Today without one), each taken by one open tracker in a transaction (`phTake`, `phApply`; a step: `phTickStep`). So they reach the list when a tracker is open.
- Database rules it needs, inside `match /databases/{database}/documents`:

```
match /phone/{code} {
  allow get: if true;
  allow create: if request.auth != null && request.resource.data.owner == request.auth.uid;
  allow update: if request.auth != null && resource.data.owner == request.auth.uid && request.resource.data.owner == request.auth.uid;
  allow delete: if request.auth != null && resource.data.owner == request.auth.uid;
  match /inbox/{id} {
    allow create: if exists(/databases/$(database)/documents/phone/$(code))
      && request.resource.data.keys().hasOnly(['do', 'id', 'step', 'text', 'at'])
      && request.resource.data.get('id', '').size() < 200 && request.resource.data.get('step', '').size() < 40
      && request.resource.data.get('text', '').size() <= 500;
    allow read, delete: if request.auth != null
      && get(/databases/$(database)/documents/phone/$(code)).data.owner == request.auth.uid;
  }
}
```

## Journal — `js/journal.js`, `js/prompts.js`

- One writing box beside the clock and in the Journal tab: rests as one line; N / J open, F opens full screen; Quick capture card (bottom sheet on phones); shared draft (`dwt_journal_draft`).
- On-screen keyboard: sheets with a text field (Quick capture, prompts, reflection, Park, shutdown, focus mode's Park a thought) sit on top of it. Android resizes the page (`interactive-widget` in `index.html`); iOS gets the covered height as `--kb`. A new bottom sheet calls `kbTrack(el, true / false)` as it opens and closes and uses `--kb` in `app.css` (`kbTrack`, `kbUpdate` in `js/core.js`). Quick capture's text shrinks first, then the sheet scrolls between its header and Save.
- Rich editor (Crepe): "/" menu, selection toolbar, Markdown shortcuts; plain box with toolbar if it can't load. Stored as plain text. 5,000 chars.
- Entry types: Note (default, no pill), Idea, Insight, Learning, Question, Win, Gratitude, Diary ("Dear diary, …", indigo notebook icon), To-do, Meeting (not a journal entry, see Meetings); Intention and Reflection are saved automatically. Tab cycles types (`JR_KIND`, `JR_PICK`, `WR_PH`, `JR_ICON` tritone icons). Design rules: `skills/tracker-journal-design`.
- ⌘/Ctrl+Enter or ⌘/Ctrl+S saves (never downloads the page); 5 s Undo after save and delete.
- Notes written while the timer runs are linked to the session.
- Writing paper: pattern (Plain, Dots, Lines, Margin, Grid) × colour (Page, Cream, Ivory, Sky, Sage); full screen becomes the paper; quiet while typing (`data-paper`, `data-paper-color`).
- Typewriter mode (switch under Writing paper, `themePrefs.typewriter`, `data-typewriter`; Courier Prime loads only when on): full screen only. Typewriter face, the typing line held about 40% down with earlier lines fading (`holdLine`, `tw-up`), and on saving a new entry a finished sheet until a click: date, type, question, words, minutes, Saved; Keep writing (opens it in the editor), Copy text, New page (`twSheet`, `.tw-sheet`). Rich editor only for the held line.
- Questions: 67 in 11 categories (`PROMPTS`); invitation beside the clock (off unless `dwt_prompt_invite_on` = '1'); question strip in the box (bulb); library sheet with search and favourites; several questions per note; a turning question after a heavy one (`PR_HEAVY`, `PR_TURN`); recent ones skipped (`dwt_prompt_seen`).
- Dictation: mic in the box, browser speech recognition, language picker (English India default, Hindi, US, UK), on-device when available, reconnects on network drop-outs (`WR_LANGS`, `wrLocal`).
- Journal tab: Day pane (week strip, carried-over to-dos card, timeline with 🍅 dividers, click a note to edit full screen, to-dos edit in place) and List & search (search, filter chips by type and top #tags, grouped by day, 300 shown; each row has the time and type icon in a margin gutter, the question in italics above the answer, a time range and word count (40+ words) below: `jr-m`, `jr-gut` in `jrRowHtml`); small gaps between days, and a labelled break between weeks, Monday to Sunday as in Stats: This week / Last week · Dec 7 – 13 / Nov 23 – 29: `jrWeekStart`, `jrWeekLabel`, `.jr-week`). Wide screens: library on the left, Day a 340px rail on the right that stays put (`#jrDayPane` sticky, scrolls itself only when taller than the screen), List is the column the page scrolls, entry text capped at 68ch, chips on one row with More/Less (`jrChipsFit`, `#jrMore`). Swipe on phones.
- Panel beside the clock (on its left on wide screens, above it on phones and small windows), top to bottom: writing box, Review card, Now card (running session and notes since it started; "Next up" when idle), To-do list, Open journal (counts today's notes, not to-dos or the task name START saves), SHUT DOWN THE DAY. Design: board U option A in `skills/tracker-journal-design`.
- Panel to-dos: today's first with no date, older ones under one date line per day, newest first (`tpIsOld`, `.tp-day`); 2 lines each, a click opens all of it to edit; ▶ on hover puts the to-do in the task field, hidden while a session runs, and the to-do being worked on says "now" (`tpStartOn`, `.tp-go`, `.jr-entry.now`); tick, edit, delete.
- While the to-dos load, last time's list shows at once, dimmed and not clickable, with a pulsing dot by the tabs; then gone rows fade out and new ones fade in. It is kept on this device (`dwt_last_list`), only drawn, never used as data, and cleared on sign-out. A new device shows ghost rows (`.tp-ghost`, in `index.html`). Failed, or no answer in 12 s: "Couldn't load your to-dos. Try again" (`tpLoad`, `tpWait`, `tpLoaded`, `tpFailed` in `js/last.js`). Design: board AC option C.
- To-do lists: Today / Learn & Free / Ideas / Someday tabs over the panel's list, always starting on Today (`tpTab`, `TP_TABS`, `#tpTabs`). Ideas are the journal's Idea entries, newest first, with a flask instead of a checkbox (`tpIdeas`, `ideaNotes`, `tpIdeaHtml`); Someday is to-dos with `later` set; Learn & Free (things to learn, read or watch in free time) is to-dos with `later` and `learn` set (`tpListOf`). The arrow on a row opens a small menu of the other lists, with Undo (`tpMove`, `tpPatchFor`, `tpMoveHtml`): the entry itself changes, so it is in one list only. Let go (all but Today) hides it here but keeps it in the Journal; editing a let-go idea brings it back. The add button adds to the open tab. With the journal hidden, Ideas hides too.
- Priority: the pen on a to-do's row, or Priority in the writing box, marks it (`pri`; `tpPri`, `.tp-pen`, `w.whens.pri`). Priorities come first in Today, Learn & Free and Someday (`tpPriFirst`), are dragged only among themselves, and keep the mark when carried over, moved or repeated; an idea has none. Their name is drawn like a highlighter stroke (`.tp-mark`, `.tp-pri`), gone once ticked, not in the Journal tab. A fourth one in Today asks, with Undo. The ink is in Settings → Priority highlight: Theme (each theme's own, `THEME_INK`), No colour (a grey stroke) or eight inks (`INKS`, `inkOn`, `themePrefs.ink`, `--mark`). Design: artifact `77224f6d-49ca-43af-8ed6-661d156d2358`, Marker.
- When, on a to-do: a day, a time (with an optional end), or a repeat: certain days, every few days, monthly. Set with the When button in the writing box, or When… in a row's arrow menu (`whPicker`, `openWhen`, `tpWhen`). To-dos for later days wait folded under "N coming up" at the end of Today and turn up in Today on their day (`upTodos`, `tpUpHtml`, `holdEntry`).
- Repeating to-dos: one open copy at a time. Ticking makes the next one, unticking takes it back; a missed one waits in Today without piling up. Every few days counts from the day it was done, certain days and monthly keep their days (`whFollow`, `todoRepeat`). Skip this one, and Let go at shutdown, move it to its next day (`tpSkip`). Moving to another list, or deleting, ends the repeat.
- Meetings: a name with a start and end, once or repeating. A strip above Today's to-dos in time order, past ones faded, the next one says "in 30 min"; tap one to skip today, change it or stop it. Never ticked, carried over, asked about at shutdown or counted in Stats (`js/meetings.js`, `renderMeets`, `mtUpcoming`).
- Meeting line by the clock: before START only when the Pomodoro would run into a meeting, with a shorter one that fits; during a session only in the last 5 minutes, also in focus mode. No sound or notification (`renderMeetLine`, `#mtLine`).
- Order by hand in each tab: drag the grip left of a row (mouse or touch), or arrow keys on it; saved in `order` and synced (`tpReorder`, `tpOpenList`, `tpKey`, `.tp-grip`). Learn, Ideas and Someday: new ones still come on top. Today: ranked ones stay first, an older one leaves its date line and shows its day under it. Moving to another list clears the order.
- Steps inside a to-do: checklist lines under its name (`- [ ] step`, one level of nesting; also inside a quote, `> - [ ] step`), added with "Add a step" in the writing box or edit box (to-dos only; `addTask` in `makeRich`, `wrAddStep`), Enter continues a step. In the panel: a thin bar and the next two open steps, the arrow opens every step and "+ Add a step" (remembered in `dwt_tp_open`); tick a step in place, ▶ on a step fills "to-do · step"; ticking the last step ticks the to-do, with Undo, which also unticks that step (`todoSteps`, `tpStepsHtml`, `setTodoStep`). Stored in the text, so the to-do moves as one at shutdown.

- Hide the journal, on this device only (`dwt_quiet`, `data-quiet`, `setQuiet`, `isQuiet`): the unlabelled leaf at the bottom of Settings, after the email, hides the tab, Open journal, the Review card, notes in the Now card and the Stats journal card. Writing box, to-dos and food stay, and everything still saves. Holding the palette icon for 2 seconds brings it back. Hides it from view only; it isn't a lock.

## Shutdown ritual — `js/shutdown.js`

- Button from 5 PM (or the stop time), hidden until the day's shutdown record has loaded (`sdReady`), lights up after the stop time on a day with a session. Four steps: Today, briefly → Open loops (Tomorrow / Someday / Let go for every open to-do in Today; once in 7 days an optional folded Weekly look at the five longest-waiting in Learn, Ideas and Someday, Tomorrow / Keep / Let go: `sdReviewDue`, `sdReviewPick`, `reviewedAt`) → On your mind tonight (up to 3 "When…, I'll…" plans) → Tomorrow → CLOSE THE DAY.
- Closed state until midnight: card with Reopen day, START reads REOPEN DAY, Stats rest. Research: `reports/Shutdown ritual design research.md`.

## Stats — `js/stats.js`

- Week / 30 / 90 days. Headline total with change on the previous period and daily column chart (goal line, week bands, tooltips). Cards: When do you focus best (hour, weekday), Where did the time go (top tasks), What did you capture (journal types, to-dos, tags, worth reading again), How good was the focus (by session length), What pulled you away (distractions and their cost).
- The 3.5 h streak is still computed for the target bar and milestone toasts (`dwt_target_streak`).

## Breaks — `js/breaks.js`

- Suggestion sheet after a session: 6 activities scored by time of day, session length and recency; START BREAK → countdown (opens the activity's link). Break tab: suggestions, recent breaks, Break Impact (focus after each break type, from 3 breaks), library editor.

## Shortcut guide — `js/app.js`

- I opens and closes a list of every keyboard shortcut (`keysDlg`, `#keysOpen`); also a row at the bottom of Settings on devices with a mouse. Quiet while typing, with a writing box open, or over another sheet. The list is plain markup in `index.html`: change it whenever a shortcut changes.

## Theme and look — `js/settings.js`

- 13 themes (`THEMES`, `makeTheme`), follow system light/dark, Gradient background with Accent styles (Solid, Sheen, Analogous, Goal), watch face and colour, writing paper. Saved in `dwt_theme_prefs` and `meta/prefs.theme`; painted early from `dwt_theme_paint`.
- Adding a theme: a `makeTheme(...)` entry; check the chart colours against the card and `onAccent` ≥ 4.5:1.

## Other

- Sign in: email/password or Google; there is no guest mode.
- Save errors (sessions, journal, to-dos, shutdown) show in the red banner, never silently.
- PWA: installable, window controls overlay, install banner.
- Analytics (`gaEvent`): `login`, `sign_up`, `timer_start`, `session_complete`, `pomodoro_complete`, `session_parked`, `reflection_submitted`, `journal_entry_saved` {type, todo, prompt}, `todo_moved` {to}, `todo_when` {repeat, time}, `meeting_saved` {repeat}, `focus_mode_on`, `settings_snapshot` (once a day: theme, face, paper, gradient, focus options), `prompt_answered`, `prompt_library_open`, `dictation_start`, `dictation_install`, `pip_open`, `journal_tab_view`, `stats_view`, `break_tab_view`, `break_started`, `break_completed`, `break_ended_early`, `break_skipped`, `shutdown_open`, `shutdown_complete`, `shutdown_reopened`.
- Old-build shim (remove after 2027-02-01): a session left in `localStorage[dwt_crash_recovery]` is imported once (`importOldLocalBackup`).
- Not used anywhere (left in place): `fmtHMfull`, `dayLabel`, `breakLinkLabel`.
