'use strict';
// Timer: revisit, session list, start/pause/stop, live sync, end alert, park, mode toggle, pomodoro end.
// The session record itself (create, update, finish) is in sessions.js.

// One-time, until 2027-02-01: a session an older build left in localStorage (see importOldBackup)
function importOldLocalBackup() {
  const KEY = 'dwt_crash_recovery';
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { }
  localStorage.removeItem(KEY);
  importOldBackup(raw);
}

// ─── Revisit trigger ──────────────────────────────────────────────────────────
async function checkRevisitTrigger() {
  const today = todayStr();
  const lastOpened = localStorage.getItem('dwt_last_opened_date');
  localStorage.setItem('dwt_last_opened_date', today);
  if (lastOpened === today) return; // already ran today

  // Find the most recent date that had entries
  let prevDate, prevCount;
  if (!uid || !db) return;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'journal'), where('date', '<', today), orderBy('date', 'desc'))
    );
    const notes = snap.docs.map(d => d.data()).filter(isNoteEntry);
    if (!notes.length) return;
    prevDate = notes[0].date;
    prevCount = notes.filter(e => e.date === prevDate).length;
  } catch { return; }

  const dismissKey = `dwt_revisit_dismissed_${today}`;
  if (localStorage.getItem(dismissKey)) return;

  showRevisitCard(prevDate, prevCount);
}

function showRevisitCard(prevDate, count) {
  const card = $('revisitCard');
  const text = $('revisitCardText');
  if (!card || !text) return;
  const label = journalNavLabelFor(prevDate);
  text.textContent = `You captured ${count} thought${count !== 1 ? 's' : ''} ${label === 'Yesterday' ? 'yesterday' : `on ${label}`}.`;
  card.style.display = 'flex';
  $('revisitCardReview').onclick = () => {
    card.style.display = 'none';
    showJournalDay(prevDate);
  };
  $('revisitCardClose').onclick = () => {
    card.style.display = 'none';
    localStorage.setItem(`dwt_revisit_dismissed_${todayStr()}`, '1');
  };
}


// N (or J, the older key) opens the writing box; F opens it straight in full screen, or takes an open box there.
// The box beside the clock, or the Journal tab's box when that tab is open. Never while typing: any text field,
// the note editors (contenteditable), a select, or mid-composition (accents, IME); nor with the theme picker open.
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ((k !== 'n' && k !== 'j' && k !== 'f') || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable)) return;
  if (!$('themeSheet').hidden || !$('plSheet').hidden || jrEditRoot.classList.contains('open')) return;
  if (document.body.classList.contains('focus-mode')) {   // focus mode: N parks a thought, J and F do nothing
    if (k === 'n') { e.preventDefault(); fmParkOpen(); }
    return;
  }
  const w = $('panel-journal').classList.contains('active') && !$('jrComposer').hidden ? jrWriter
    : $('panel-timer').classList.contains('active') && !document.body.classList.contains('focus-mode') ? tpWriter : null;
  if (!w) return;
  e.preventDefault();
  w.open();
  if (k === 'f' && !w.isFull()) w.setFull(true);
});
// ⌘/Ctrl+S never downloads the page: it saves the open writing box or editor (the text boxes handle it themselves
// when they have focus; this catches focus on a pill, a button or the page), and otherwise does nothing
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || !jrIsSaveKey(e) || e.key === 'Enter') return;
  e.preventDefault();
  const w = [jrEditor, tpWriter, jrWriter].find(x => x.root.classList.contains('open'));
  if (w) w.save();
});
// Clicking elsewhere folds the box back to one line; the text stays as a draft
document.addEventListener('pointerdown', e => {
  if (e.target.closest('#tpAddTodo, #undoToast, #plSheet')) return;
  [tpWriter, jrWriter].forEach(w => { if (!w.root.contains(e.target)) w.close(); });
});

// To-dos come first everywhere: above the clock on phones, left of it on wide screens
$('panel-timer').prepend($('journalSection'));

// Event wiring — Journal tab
$('journalOpenLink').addEventListener('click', () => showJournalDay(todayStr()));
jrPager.addEventListener('scroll', () => {
  const p = jrPager.scrollLeft / (jrPager.clientWidth || 1);
  $('jrSwitchInd').style.transform = `translateX(${p * 100}%)`;
  document.querySelectorAll('.jr-switch-btn').forEach((b, i) => {
    const on = (p >= 0.5) === (i === 1);
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on);
  });
}, { passive: true });
document.querySelectorAll('.jr-switch-btn').forEach(b => b.addEventListener('click', () => jrGo(+b.dataset.pane)));
$('jrStrip').addEventListener('click', e => {
  const b = e.target.closest('.jr-ds');
  if (b) { jrSel = b.dataset.date; renderJrDay(); }
});
$('jrCarry').addEventListener('click', () => {
  jrFilter = 'todo'; jrQuery = ''; $('jrSearch').value = '';
  renderJrList(); jrGo(1);
});
$('jrTimeline').addEventListener('click', e => jrEntryClick(e, false));
$('jrResults').addEventListener('click', e => {
  const h = e.target.closest('.jr-day-h');
  if (h) { jrOpenDay(h.dataset.date); return; }
  jrEntryClick(e, true);
});
$('jrResults').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.classList.contains('jr-entry')) jrEntryClick(e, true);
});
$('jrSearch').addEventListener('input', e => { jrQuery = e.target.value.trim(); renderJrList(); });
$('jrChips').addEventListener('click', e => {
  const c = e.target.closest('.jr-chip');
  if (c) { jrFilter = c.dataset.filter; renderJrList(); }
});
$('jrMore').addEventListener('click', () => {
  const open = $('jrChips').classList.toggle('open');
  $('jrMore').setAttribute('aria-expanded', open);
  $('jrMore').textContent = open ? 'Less ▴' : 'More ▾';
  jrChipsFit();
});
new ResizeObserver(jrChipsFit).observe($('jrChips'));

// ─── Render sessions ────────────────────────────────────────────────────────
function renderSessions() {
  renderTpNow();
  updateTodayTotal(currentElapsed());
  const pomoEl = $('pomoCount');
  if (pomoEl) pomoEl.textContent = todaySessions.filter(s => s.type === 'pomodoro' && !s.voided).length;

  // Daily target progress
  const TARGET = 3.5 * 3600;
  const doneSecs = todaySessions.reduce((s, x) => s + (x.duration || 0), 0);
  const pct = Math.min(100, Math.round((doneSecs / TARGET) * 100));
  const remain = Math.max(0, TARGET - doneSecs);
  $('dailyTargetFill').style.width = pct + '%';
  $('dailyTargetFill').style.background = pct >= 100 ? 'var(--green)' : 'var(--blue)';
  $('dailyTargetDone').textContent = fmtHM(doneSecs);
  if (pct >= 100) {
    const ts = parseInt(localStorage.getItem('dwt_target_streak') || '0');
    $('dailyTargetRemain').textContent = ts > 1 ? `🔥 ${ts} day streak!` : '🎯 target hit!';
  } else {
    $('dailyTargetRemain').textContent = fmtHM(remain) + ' to go';
  }

  if (todaySessions.length === 0) {
    sessionsList.innerHTML = '<div class="empty-state">No sessions yet. Start your first one!</div>';
    return;
  }

  sessionsList.innerHTML = '';
  if (selectMode) sessionsList.classList.add('select-mode');
  todaySessions.forEach(session => {
    const card = document.createElement('div');
    card.className = 'session-card' + (selectedIds.has(session.id) ? ' selected' : '');
    const timeRange = fmtTimeRange(session.startedAt, session.endedAt);
    card.innerHTML = `
      <div class="session-checkbox"></div>
      <div class="session-dot"></div>
      <div class="session-info">
        <input class="session-label-input" value="${escHtml(session.label || '')}" placeholder="Untitled session" />
        <span class="session-time-range">${timeRange}${session.unsynced ? '<span class="session-unsynced" title="Saved on this device; it reaches your account once you’re online">· not synced yet</span>' : ''}</span>
      </div>
      <span class="session-duration">${fmtHM(session.duration || 0)}</span>
      <button class="session-delete" title="Delete">×</button>
    `;

    const inp = card.querySelector('.session-label-input');
    inp.addEventListener('blur', () => updateLabel(session.id, inp.value));
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });

    card.querySelector('.session-delete').addEventListener('click', () => {
      if (confirm('Delete this session?')) deleteSession(session.id);
    });

    // Long-press to enter select mode
    let pressTimer = null;
    card.addEventListener('pointerdown', () => {
      pressTimer = setTimeout(() => {
        pressTimer = null;
        if (!selectMode) enterSelectMode();
        toggleSelect(session.id, card);
      }, 500);
    });
    card.addEventListener('pointerup', () => clearTimeout(pressTimer));
    card.addEventListener('pointerleave', () => clearTimeout(pressTimer));

    // Tap to toggle when already in select mode
    card.addEventListener('click', e => {
      if (!selectMode) return;
      if (e.target.classList.contains('session-label-input')) return;
      toggleSelect(session.id, card);
    });

    sessionsList.appendChild(card);
  });

  function toggleSelect(id, card) {
    if (selectedIds.has(id)) {
      selectedIds.delete(id);
      card.classList.remove('selected');
    } else {
      selectedIds.add(id);
      card.classList.add('selected');
    }
    updateBulkBar();
    if (selectedIds.size === 0) exitSelectMode();
  }
}



// ─── Timer logic ─────────────────────────────────────────────────────────────
let _lastStopLabel = '';

// This tab's timer as a session record (see sessions.js): `elapsed` is the time before the current run
function timerRecord(state = timerState) {
  return { sid: activeSid, state, mode: timerMode, label: labelInput.value.trim(), pomoDuration: pomodoroDuration,
    startedAt: timerStartedAt.getTime(), elapsedBefore: elapsed, runStartedAt: state === 'running' ? runStartedWall : null };
}

// ─── Live sync: every tab and device follows the live session records ───────
// Each running device updates lastSeen every 30 s; a running record nobody updated for STALE_MS was lost
// (tab closed, laptop asleep, phone locked) and comes back paused with the lost card. planLive decides.
let liveUnsubscribe = null;
const liveRec = d => ({ id: d.id, ...d.data(), startedAt: tsMs(d.data().startedAt) });

function subscribeLive() {
  if (liveUnsubscribe) liveUnsubscribe();
  liveUnsubscribe = onSnapshot(liveSessionsQuery(), snap => applyLive(snap.docs.map(liveRec)),
    err => showError('Live timer sync unavailable: ' + err.message));
}

// resync: this tab slept, so its clock may be behind; follow the record even if it looks in step
function applyLive(recs, resync = false) {
  recs.filter(r => isFinished(r)).forEach(r => repairSession(r.id));
  // A session this tab just ended can still show as live until its end write lands
  recs = recs.filter(r => !endedSids.has(r.id));
  const local = timerState === 'idle' ? null : timerRecord();
  const plan = planLive(local, recs, Date.now());
  switch (plan.kind) {
    case 'none': {
      const mine = resync && local && recs.find(r => r.id === local.sid);
      if (mine) adoptLive(mine);
      return;
    }
    case 'ended': return endLocalTimer();
    case 'yield':   // both started offline: ours ends as it is, the earlier one carries on here
      endHere(timerRecord(), Math.floor(currentElapsed()), new Date());
      // falls through
    case 'adopt':
      adoptLive(plan.rec);
      if (plan.lostAt) { updateSession(timerRecord()); showLostCard(plan.lostAt); }
      return;
  }
}

function adoptLive(r) {
  dropReflection();
  const wasIdle = timerState === 'idle';
  clearInterval(intervalId);
  activeSid = r.id;
  timerMode = r.type;
  pomodoroDuration = r.pomoDuration;
  setDialNumerals();
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === r.type));
  $('pomodoroControls').style.display = r.type === 'pomodoro' ? 'flex' : 'none';
  document.querySelectorAll('.pill').forEach(p => p.classList.toggle('selected', parseInt(p.dataset.mins) * 60 === r.pomoDuration));
  labelInput.value = r.label;
  labelInput.disabled = true;
  timerStartedAt = new Date(r.startedAt);
  pomodoroComplete = false;
  timerState = r.state;
  hideLostCard();
  // Same numbers as the record, so the next snapshot finds this tab in step
  elapsed = r.elapsedBefore;
  runStartedWall = r.runStartedAt || Date.now();
  startTs = performance.now() - (r.state === 'running' ? Date.now() - r.runStartedAt : 0);
  lastTickAt = Date.now();
  if (r.state === 'running') intervalId = setInterval(tickTimer, 500);
  timerLabel.textContent = r.state === 'paused' ? 'paused' : (r.type === 'pomodoro' ? 'focus' : 'running');
  setRingColor(r.state);
  _lastStopLabel = stopLabel();
  renderButtons();
  updateDisplay(currentElapsed());
  scheduleEndTimer();
  if (wasIdle) showToast('🔄', 'Timer picked up', r.label || '');   // from another device, or after a reload
}

// Clears the timer here without saving anything (the session was ended elsewhere, or it is being ended by the caller)
function resetTimer() {
  if (activeSid) endedSids.add(activeSid);
  activeSid = null;
  clearInterval(intervalId);
  clearTimeout(endTimeoutId);
  hideLostCard();
  timerState = 'idle';
  elapsed = 0;
  resetRingToIdle();
  timerLabel.textContent = 'idle';
  document.title = 'Deep Work Tracker';
  setRingColor('idle');
  labelInput.disabled = false;
  renderButtons();
}

function endLocalTimer() {
  resetTimer();
  labelInput.value = '';
  showToast('🔄', 'Session ended on another device');
}

// Ends a session here: under 5 min it isn't one, otherwise it is finished in place.
// claim: an automatic Pomodoro end, seen by every device — resolves false if another one already finished it.
async function endHere(t, secs, endedAt, extra = {}, claim = false) {
  endedSids.add(t.sid);
  if (secs < MIN_SESSION_SECS) { discardSession(t.sid); return false; }
  const firstToday = todaySessions.length === 0 && !extra.voided;   // a parked session isn't a start to celebrate
  if (!(await finishSession(t, { endedAt, duration: secs, ...extra }, claim))) return false;
  gaEvent('session_complete', { duration_secs: secs, session_type: t.mode });
  if (firstToday) setTimeout(() => showToast('🎯', 'First session!', "Let's get into flow"), 600);
  renderStats();
  return true;
}

// This device went quiet for > STALE_MS (sleep / locked phone). Lost only if no other device kept it alive.
async function checkOwnGap(gapStart) {
  checkingGap = true;
  let recs = null;
  try { recs = (await getDocs(liveSessionsQuery())).docs.map(liveRec); } catch { }
  checkingGap = false;
  lastTickAt = 0;
  if (timerState !== 'running') return;
  const mine = recs?.find(r => r.id === activeSid);
  const lastAlive = Math.max(gapStart, mine?.lastSeen || 0);
  // Ended, paused or kept alive elsewhere meanwhile: follow the record
  if (recs && (!mine || mine.state !== 'running' || Date.now() - lastAlive <= STALE_MS)) return applyLive(recs, true);
  clearInterval(intervalId);
  clearTimeout(endTimeoutId);
  elapsed += Math.max(0, (lastAlive - runStartedWall) / 1000);
  timerState = 'paused';
  timerLabel.textContent = 'paused';
  setRingColor('paused');
  renderButtons();
  updateDisplay(elapsed);
  updateSession(timerRecord());
  showLostCard(lastAlive);
}

function showLostCard(at) {
  lostAt = at;
  const t = new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('lostCardText').textContent = `Lost track at ${t} (${fmtHM(Math.floor(elapsed))} in)`;
  $('lostCardStop').textContent = `Stop at ${t}`;
  $('lostCard').style.display = 'flex';
}

function hideLostCard() {
  lostAt = 0;
  $('lostCard').style.display = 'none';
}

$('lostCardKeep').onclick = () => {
  if (timerState !== 'paused' || !lostAt) return hideLostCard();
  elapsed += (Date.now() - lostAt) / 1000; // count the untracked gap
  resumeTimer();
};

$('lostCardStop').onclick = () => {
  if (timerState !== 'paused' || !lostAt) return hideLostCard();
  stopTimer(null, new Date(lostAt));
};

let _tpMinute = -1;   // the panel's "N min in" refreshes once a minute
function tickTimer() {
  if (timerState !== 'running' || checkingGap) return;
  const now = Date.now();
  if (lastTickAt && now - lastTickAt > STALE_MS) { checkOwnGap(lastTickAt); return; }
  lastTickAt = now;
  const delta = (performance.now() - startTs) / 1000;
  const current = elapsed + delta;
  updateDisplay(current);
  if (Math.floor(current / 60) !== _tpMinute) { _tpMinute = Math.floor(current / 60); renderTpNow(); }
  if (now - lastPingAt >= 30000) { lastPingAt = now; syncSession(); }
  if (timerMode === 'pomodoro' && current >= pomodoroDuration && !pomodoroComplete) {
    pomodoroComplete = true;
    gaEvent('pomodoro_complete', { duration_mins: Math.round(pomodoroDuration / 60) });
    autoCompletePomodoro();
  }
  // Re-render buttons when stopwatch crosses 5 min threshold
  if (timerMode === 'stopwatch') {
    const lbl = stopLabel();
    if (lbl !== _lastStopLabel) { _lastStopLabel = lbl; renderButtons(); }
  }
}

function updateDisplay(secs) {
  const s = Math.floor(secs);
  if (timerMode === 'pomodoro') {
    const remaining = Math.max(0, pomodoroDuration - s);
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    timerDisplay.textContent = `${mm}:${ss}`;
    updateRing(remaining);
  } else {
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    timerDisplay.textContent = `${hh}:${mm}:${ss}`;
    updateRing(s);
  }
  updateTodayTotal(currentElapsed());
  if (timerState === 'running' || timerState === 'paused') {
    const icon = timerMode === 'pomodoro' ? '🍅' : '⏱';
    document.title = `${icon} ${timerDisplay.textContent} — Deep Work`;
  }
  syncPip();
}

function currentElapsed() {
  if (timerState === 'running') return elapsed + (performance.now() - startTs) / 1000;
  if (timerState === 'paused') return elapsed;
  return 0;
}

function updateTodayTotal(currentSecs) {
  const completedSecs = todaySessions.reduce((s, x) => s + (x.duration || 0), 0);
  const total = completedSecs + Math.floor(currentSecs);
  todayTotal.textContent = total > 0 ? fmtHMS(total) : '—';
}

function updateRing(secs) {
  const fraction = timerMode === 'pomodoro'
    ? secs / pomodoroDuration
    : (secs % HOUR_S) / HOUR_S;
  const offset = RING_CIRC * (1 - fraction);
  ringProgress.style.strokeDashoffset = offset;
  ringGlow.style.strokeDashoffset = offset;
  ringArc.style.setProperty('--ring-p', fraction);
  $('fmBar').style.setProperty('--fm-p', fraction);

  // Move tip dot to arc endpoint (no -π/2 offset — SVG rotation handles it)
  const angle = fraction * 2 * Math.PI;
  const tx = CX + RING_R * Math.cos(angle);
  const ty = CY + RING_R * Math.sin(angle);
  ringTip.setAttribute('cx', tx);
  ringTip.setAttribute('cy', ty);
  ringTip.style.opacity = fraction > 0.005 ? '1' : '0';
}

function setRingColor(state) {
  const t = activeTheme || THEMES.current;
  // the watch-face colour replaces the theme's ring colour; paused keeps the theme's quiet one
  const tint = state !== 'paused' ? faceTint : null;
  const c = tint || t.ring[state] || t.ring.idle;
  // paused stays one quiet colour in every accent style
  const pair = state !== 'paused' && ACCENT_PAIR[document.documentElement.dataset.accent];
  let tip = c;
  if (pair) {   // accent style: .ring-arc draws the arc, the SVG stroke steps aside
    const [a, b] = pair(c, t);
    ringArc.style.setProperty('--ring-a', a);
    ringArc.style.setProperty('--ring-b', b);
    ringProgress.style.stroke = ringGlow.style.stroke = 'transparent';
    tip = b;
  } else {
    const stroke = state === 'running' && t.gradient && !tint ? 'url(#ringGrad)' : c;
    ringProgress.style.stroke = stroke;
    ringGlow.style.stroke = stroke;
  }
  ringArc.hidden = !pair;
  ringTip.style.fill = tip;
  ringTip.style.filter = `drop-shadow(0 0 5px ${tip})`;
  syncPip();
  timerDisplay.style.textShadow = `0 0 40px ${c}22`;
}

function stopLabel() {
  if (timerMode === 'pomodoro') return 'STOP';
  return currentElapsed() >= MIN_SESSION_SECS ? 'FINISH' : 'STOP';
}

function renderButtons() {
  renderTpNow();
  renderMeetLine();
  btnRow.innerHTML = '';
  if (timerState === 'idle') {
    if (sdIsClosed()) btnRow.appendChild(makeBtn('REOPEN DAY', 'secondary', sdReopen));
    else {   // START and FOCUS: two buttons drawn as one joined pill
      const pair = document.createElement('div');
      pair.className = 'btn-pair';
      pair.append(makeBtn('START', 'primary', startTimer), makeFocusBtn(true));
      btnRow.appendChild(pair);
    }
  } else if (timerState === 'running') {
    btnRow.appendChild(makeBtn('PAUSE', 'secondary', pauseTimer));
    btnRow.appendChild(makeBtn(stopLabel(), stopLabel() === 'STOP' ? 'secondary' : 'primary', requestStop));
    btnRow.appendChild(makeFocusBtn(false));
  } else if (timerState === 'paused') {
    btnRow.appendChild(makeBtn('RESUME', 'primary', resumeTimer));
    btnRow.appendChild(makeBtn(stopLabel(), stopLabel() === 'STOP' ? 'secondary' : 'primary', requestStop));
    btnRow.appendChild(makeFocusBtn(false));
  }
  fmRender();
}

// Enters focus mode. With a label beside START while idle; icon only after PAUSE / STOP. Hidden in focus mode.
const FOCUS_ICON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 7V4a1 1 0 0 1 1-1h3M13 3h3a1 1 0 0 1 1 1v3M17 13v3a1 1 0 0 1-1 1h-3M7 17H4a1 1 0 0 1-1-1v-3"/><circle cx="10" cy="10" r="2.2"/></svg>';
function makeFocusBtn(withLabel) {
  const b = document.createElement('button');
  b.className = withLabel ? 'btn btn-focus' : 'btn btn-secondary btn-focus-icon';
  b.innerHTML = FOCUS_ICON + (withLabel ? 'FOCUS' : '');
  b.title = 'Focus mode (Z)';
  if (!withLabel) b.setAttribute('aria-label', 'Focus mode');
  b.addEventListener('click', () => fmSet(true));
  return b;
}

function makeBtn(text, variant, handler) {
  const b = document.createElement('button');
  b.className = `btn btn-${variant}`;
  b.textContent = text;
  b.addEventListener('click', handler);
  return b;
}

// ─── End-of-pomodoro alert ────────────────────────────────────────────────────
// The 500ms tick is throttled in background tabs (down to once a minute), so a separate one-shot
// timeout fires at the exact end time. Audio is unlocked on the START/RESUME click so the chime can
// play later from a background tab, and a system notification is shown if the page isn't in front.
let endTimeoutId = null, audioCtx = null;

function scheduleEndTimer() {
  clearTimeout(endTimeoutId);
  endTimeoutId = null;
  if (timerState !== 'running' || timerMode !== 'pomodoro') return;
  const ms = (pomodoroDuration - currentElapsed()) * 1000;
  endTimeoutId = setTimeout(tickTimer, Math.max(0, ms) + 50);
}

function unlockAlerts() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { }
  // Asking drops the browser out of full screen (and so out of focus mode), so with Full screen on, focus mode asks on the way out instead
  if (fmPrefs.fullScreen && (document.body.classList.contains('focus-mode') || fmPrefs.autoEnter)) return;
  askNotifyPermission();
}
function askNotifyPermission() {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => { });
}

async function notifyPomodoroDone(session) {
  const mac = !!document.documentElement.dataset.mac;   // the Mac app shows notifications itself (js/mac.js)
  if (!mac && (!('Notification' in window) || Notification.permission !== 'granted')) return;
  if (document.visibilityState === 'visible' && document.hasFocus()) return; // the on-screen celebration covers it
  const count = todaySessions.filter(x => x.type === 'pomodoro' && !x.voided).length + 1;
  const title = 'Pomodoro done 🍅';
  const opts = {
    body: `${session.label ? session.label + ' · ' : ''}${Math.round(session.durationSecs / 60)} min of focus · ${count} today. Time for a break.`,
    tag: 'dwt-pomodoro', renotify: true, icon: '/tracker/icon-192.png', badge: '/tracker/icon-192.png',
  };
  if (mac) return macAsk('notify', { title, body: opts.body });
  try {
    const reg = await navigator.serviceWorker?.getRegistration('/tracker/');
    if (reg) return await reg.showNotification(title, opts);
  } catch { }
  try { new Notification(title, opts); } catch { }
}

function startTimer() {
  if (sdIsClosed()) sdReopen();   // e.g. START in the picture-in-picture window after the day was closed
  dropReflection();
  timerState = 'running';
  elapsed = 0;
  pomodoroComplete = false;
  _lastStopLabel = 'STOP';
  startTs = performance.now();
  timerStartedAt = new Date();
  intervalId = setInterval(tickTimer, 500);
  timerLabel.textContent = timerMode === 'pomodoro' ? 'focus' : 'running';
  setRingColor('running');
  renderButtons();
  labelInput.disabled = true;
  activeSid = crypto.randomUUID();
  runStartedWall = lastTickAt = lastPingAt = Date.now();
  createSession(timerRecord());
  scheduleEndTimer();
  unlockAlerts();
  gaEvent('timer_start', { session_type: timerMode });
  if (fmPrefs.autoEnter) fmSet(true);
  const startLabel = labelInput.value.trim();
  if (startLabel) saveJournalEntry({ text: startLabel, type: 'pre' });
}

function pauseTimer() {
  timerState = 'paused';
  elapsed += (performance.now() - startTs) / 1000;
  clearInterval(intervalId);
  timerLabel.textContent = 'paused';
  setRingColor('paused');
  renderButtons();
  syncPip();
  syncSession();
  scheduleEndTimer();
}

// Pause, resume and the heartbeat. A record deleted elsewhere (stopped under 5 min) ends the timer here too.
function syncSession() {
  const t = timerRecord();
  updateSession(t).then(ok => { if (!ok && activeSid === t.sid) endLocalTimer(); });
}

function resumeTimer() {
  timerState = 'running';
  hideLostCard();
  startTs = performance.now();
  runStartedWall = lastTickAt = Date.now();
  intervalId = setInterval(tickTimer, 500);
  timerLabel.textContent = timerMode === 'pomodoro' ? 'focus' : 'running';
  setRingColor('running');
  renderButtons();
  syncPip();
  syncSession();
  scheduleEndTimer();
  unlockAlerts();
}

// Ends the session here. park: the Park sheet's answers (stopping early); endedAt: when it really ended (the lost card's "Stop at").
// A Pomodoro stopped before its end keeps its minutes but isn't a 🍅 (voided).
async function stopTimer(park = null, endedAt = new Date()) {
  const t = timerRecord();
  const secs = Math.floor(currentElapsed());
  const label = t.label;
  resetTimer();
  labelInput.value = park ? label : '';   // a parked task is put back so START picks it up again
  const voided = t.mode === 'pomodoro' && secs < t.pomoDuration;
  const extra = voided ? { voided: true, ...(park ? { parkReason: park.reason } : {}) } : {};
  const saved = await endHere(t, secs, endedAt, extra);
  if (park) return parkNote(park, label, secs);
  if (saved) openReflection({ sid: t.sid, label, startedAt: new Date(t.startedAt), durationSecs: secs });
}

// ─── Park (stopping before the session is done) ──────────────────────────────
// STOP pauses the timer and asks where you left off. KEEP GOING resumes; PARK IT ends the session.
// A Pomodoro parked after 5+ min is saved as void: its minutes count toward the day, not toward 🍅.
const PARK_REASONS = { internal: 'my mind wandered', external: 'interrupted', wrong_task: 'wrong task', tired: 'too tired' };
let parkWasRunning = false;

function requestStop() {
  if (stopLabel() !== 'STOP') return stopTimer();
  parkWasRunning = timerState === 'running';
  if (parkWasRunning) pauseTimer();
  const label = labelInput.value.trim();
  const mins = Math.floor(currentElapsed() / 60);
  $('parkTitle').textContent = label ? `Park “${label.length > 60 ? label.slice(0, 60) + '…' : label}”` : 'Park this session';
  $('parkSub').textContent = mins >= MIN_SESSION_SECS / 60
    ? `${mins} min in · ${timerMode === 'pomodoro' ? 'the minutes count toward today' : 'nothing is lost'}`
    : `${mins < 1 ? 'Under a minute' : mins + ' min'} in · a short note helps you pick it up later`;
  document.querySelectorAll('.park-chip').forEach(c => c.classList.remove('selected'));
  ['parkStopped', 'parkNext', 'parkQuestion'].forEach(id => { $(id).value = ''; });
  [tpWriter, jrWriter].forEach(w => w.close());
  $('parkOverlay').classList.add('show');
  kbTrack($('parkOverlay'), true);
  try { window.focus(); } catch { }   // when STOP was pressed in the picture-in-picture window
  setTimeout(() => $('parkStopped').focus(), 300);
}

// A closed sheet must not keep the keyboard focus in its hidden fields, or the page keys (Z, N, Space…) think you're still typing
function blurInside(el) { if (el.contains(document.activeElement)) document.activeElement.blur(); }

function closePark() { $('parkOverlay').classList.remove('show'); kbTrack($('parkOverlay'), false); blurInside($('parkOverlay')); }

function keepGoing() {
  closePark();
  if (parkWasRunning && timerState === 'paused') resumeTimer();
}

function confirmPark() {
  if (timerState === 'idle') return closePark();
  const sel = document.querySelector('.park-chip.selected');
  const park = {
    reason: sel ? sel.dataset.r : null,
    stopped: $('parkStopped').value.trim(),
    next: $('parkNext').value.trim(),
    question: $('parkQuestion').value.trim(),
  };
  closePark();
  stopTimer(park);
}

// The Park sheet's note goes to the Journal (the session itself was saved by stopTimer)
function parkNote(park, label, secs) {
  const mins = Math.floor(secs / 60);
  gaEvent('session_parked', { reason: park.reason || 'none', duration_mins: mins });
  const lines = [park.stopped && `**Where I stopped:** ${park.stopped}`, park.next && `**Next step:** ${park.next}`,
    park.question && `**Open question:** ${park.question}`].filter(Boolean);
  if (lines.length || park.reason) {
    const head = [`Parked ${label ? `“${label}”` : 'a session'}`, mins ? `${mins} min` : '', PARK_REASONS[park.reason] || ''].filter(Boolean).join(' · ');
    saveJournalEntry({ text: [head, ...lines].join('\n'), type: 'post' });
  }
  showToast('⏸', 'Parked', lines.length ? 'Your note is saved' : null);
}

document.querySelectorAll('.park-chip').forEach(chip => chip.addEventListener('click', () => {
  const on = !chip.classList.contains('selected');
  document.querySelectorAll('.park-chip').forEach(c => c.classList.remove('selected'));
  chip.classList.toggle('selected', on);
}));
$('parkKeepBtn').addEventListener('click', keepGoing);
$('parkSaveBtn').addEventListener('click', confirmPark);
$('parkOverlay').addEventListener('click', e => { if (e.target === $('parkOverlay')) keepGoing(); });
// Window capture so no other shortcut (Esc leaving focus mode, N / J / F opening the writing box) fires behind the sheet
window.addEventListener('keydown', e => {
  if (!$('parkOverlay').classList.contains('show') || e.isComposing) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); keepGoing(); }
  else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || e.target.tagName === 'INPUT')) { e.preventDefault(); e.stopPropagation(); confirmPark(); }
  else e.stopPropagation();   // typing still works; only page shortcuts are held back
}, true);


// ─── Mode toggle ─────────────────────────────────────────────────────────────
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (timerState !== 'idle') return;
    timerMode = btn.dataset.mode;
    setDialNumerals();
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const isPomo = timerMode === 'pomodoro';
    $('pomodoroControls').style.display = isPomo ? 'flex' : 'none';
    if (isPomo) {
      updateDisplay(0);
      timerLabel.textContent = 'ready';
    } else {
      updateDisplay(0);
      ringProgress.style.strokeDashoffset = `${RING_CIRC}`;
      ringGlow.style.strokeDashoffset = `${RING_CIRC}`;
      ringArc.style.setProperty('--ring-p', 0);
      ringTip.style.opacity = '0';
      timerLabel.textContent = 'idle';
    }
    setRingColor('idle');
    fmRender();
  });
});

document.querySelectorAll('.pill').forEach(pill => {
  pill.addEventListener('click', () => {
    if (timerState !== 'idle') return;
    document.querySelectorAll('.pill').forEach(p => p.classList.remove('selected'));
    pill.classList.add('selected');
    pomodoroDuration = parseInt(pill.dataset.mins) * 60;
    setDialNumerals();
    updateDisplay(0);
  });
});

// ─── Pomodoro auto-complete ───────────────────────────────────────────────────
async function autoCompletePomodoro() {
  const t = timerRecord('running');
  const endedAt = new Date();
  clearInterval(intervalId);
  clearTimeout(endTimeoutId);
  endedSids.add(t.sid);
  activeSid = null;
  timerState = 'idle';
  elapsed = 0;
  labelInput.value = '';

  updateDisplay(pomodoroDuration);
  timerLabel.textContent = 'done ✓';
  setRingColor('idle');
  labelInput.disabled = false;
  renderButtons();

  if (document.hidden) await new Promise(r => setTimeout(r, 3000)); // every open device sees the end: let a visible one take it
  if (!(await endHere(t, t.pomoDuration, endedAt, {}, true))) {
    showToast('🔄', 'Pomodoro saved on another device');
    return;
  }
  const session = { sid: t.sid, label: t.label, startedAt: new Date(t.startedAt), durationSecs: t.pomoDuration };
  notifyPomodoroDone(session);
  playCompletionBeep();
  showPomodoroFlash();
  burstConfetti(document.querySelector('.ring-wrap') || document.body);
  openReflection(session);
}

function playCompletionBeep() {
  try {
    const ctx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();

    // 3-note ascending chime: C5 → E5 → G5 (major triad)
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.22;

      // Fundamental — long sustain
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.start(t); osc.stop(t + 0.75);

      // Bell harmonic — quick decay, adds chime quality
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2); gain2.connect(ctx.destination);
      osc2.type = 'sine'; osc2.frequency.value = freq * 2.756;
      gain2.gain.setValueAtTime(0, t);
      gain2.gain.linearRampToValueAtTime(0.07, t + 0.01);
      gain2.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc2.start(t); osc2.stop(t + 0.25);
    });
  } catch {}
}

function showPomodoroFlash() {
  const el = document.createElement('div');
  el.className = 'pomo-flash';
  document.body.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}


function burstConfetti(originEl) {
  const rect = originEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colors = ['#34A853','#4285F4','#FBBC05','#EA4335','#00BFA5','#ffffff'];
  const shapes = ['50%', '2px', '0']; // circle, bar, square
  for (let i = 0; i < 36; i++) {
    const p = document.createElement('div');
    p.className = 'burst-particle';
    const angle = (i / 36) * Math.PI * 2;
    const dist = 60 + Math.random() * 80;
    const tx = Math.cos(angle) * dist;
    const ty = Math.sin(angle) * dist - 30;
    const size = (5 + Math.random() * 7) + 'px';
    p.style.cssText = `
      left:${cx}px; top:${cy}px;
      --tx:${tx}px; --ty:${ty}px;
      --tr:${Math.random()*360}deg;
      --color:${colors[i % colors.length]};
      --size:${size}; --radius:${shapes[i % shapes.length]};
      --dur:${0.6 + Math.random() * 0.5}s;
      margin-left:-4px; margin-top:-4px;
    `;
    document.body.appendChild(p);
    p.addEventListener('animationend', () => p.remove());
  }
}
