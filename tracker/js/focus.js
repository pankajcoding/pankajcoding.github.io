'use strict';
// Picture-in-picture, focus mode, reflection modal.

// ─── Picture-in-Picture ───────────────────────────────────────────────────────
// ─── Focus mode ──────────────────────────────────────────────────────────────
// On/off is remembered per device (a reload comes back into it); the options sync through the account (meta/prefs.focus).
// `var` on purpose: renderButtons() can run before this block during start-up, and fmRender() waits for fmReady.
var fmReady = false, fmPrefs = { hideNumbers: false, autoEnter: false, fullScreen: false };
var fmOwnsFs = false, fmInterval = null, fmRestTimer = null, fmPausedAt = null, fmLock = null, fmLockBusy = false;
const FM_ON_KEY = 'dwt_focus_on', FM_PREFS_KEY = 'dwt_focus_prefs';
try { fmPrefs = { ...fmPrefs, ...JSON.parse(localStorage.getItem(FM_PREFS_KEY) || '{}') }; } catch { }
const fmOn = () => document.body.classList.contains('focus-mode');
const fmHM = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// gesture: false when restoring after a reload, since the browser only grants full screen on a click or key
function fmSet(on, { gesture = true } = {}) {
  if (on === fmOn()) return;
  if (on && ['slim', 'list'].includes(document.documentElement.dataset.mac)) return;   // the Mac app's small sizes have no clock to focus on
  if (on && !$('panel-timer').classList.contains('active')) document.querySelector('.tab[data-tab="timer"]').click();
  document.body.classList.toggle('focus-mode', on);
  if (on && gesture) gaEvent('focus_mode_on', { timer: timerState });
  try { on ? localStorage.setItem(FM_ON_KEY, '1') : localStorage.removeItem(FM_ON_KEY); } catch { }
  clearInterval(fmInterval);
  if (on) {
    [tpWriter, jrWriter].forEach(w => w.close());
    if (gesture && fmPrefs.fullScreen && document.fullscreenEnabled && !document.fullscreenElement)
      document.documentElement.requestFullscreen().then(() => { fmOwnsFs = true; }).catch(() => { });
    fmInterval = setInterval(fmTick, 1000);
  } else {
    fmParkClose();
    document.body.classList.remove('fm-rest');
    if (fmOwnsFs && document.fullscreenElement) document.exitFullscreen().catch(() => { });
    fmOwnsFs = false;
    askNotifyPermission();
  }
  fmRender();
}
// Esc in browser full screen leaves full screen without reaching the page: leave focus mode with it
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && fmOwnsFs) { fmOwnsFs = false; fmSet(false); }
});

// Called from renderButtons() on every timer state change
function fmRender() {
  if (!fmReady) return;
  document.body.dataset.timer = timerState;
  document.body.dataset.mode = timerMode;
  if (timerState === 'paused') fmPausedAt = fmPausedAt || Date.now(); else fmPausedAt = null;
  $('fmTask').textContent = labelInput.value.trim() || (timerMode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch');
  $('fmKeyPause').lastChild.textContent = timerState === 'paused' ? 'resume' : 'pause';
  fmTick();
  fmWake();
  fmPoke();
}

function fmTick() {
  if (!fmReady || !fmOn()) return;
  let t = '';
  if (timerState === 'paused') {
    const s = Math.floor((Date.now() - fmPausedAt) / 1000);
    t = `paused ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  } else if (timerState === 'running') {
    t = timerMode === 'pomodoro'
      ? `left · ends ${fmHM(Date.now() + Math.max(0, pomodoroDuration - currentElapsed()) * 1000)}`
      : timerStartedAt ? `started ${fmHM(+timerStartedAt)}` : '';
  }
  const el = $('fmSub');
  if (el.textContent !== t) el.textContent = t;
}

// Keep the screen awake while a session runs in focus mode
async function fmWake() {
  const want = fmOn() && timerState === 'running' && document.visibilityState === 'visible';
  if (want && !fmLock && !fmLockBusy && 'wakeLock' in navigator) {
    fmLockBusy = true;
    try { fmLock = await navigator.wakeLock.request('screen'); fmLock.addEventListener('release', () => { fmLock = null; }); } catch { }
    fmLockBusy = false;
  } else if (!want && fmLock) { fmLock.release().catch(() => { }); fmLock = null; }
}
document.addEventListener('visibilitychange', fmWake);

// Controls and cursor fade after a few quiet seconds while running; any move, key or tap brings them back
function fmPoke() {
  document.body.classList.remove('fm-rest');
  clearTimeout(fmRestTimer);
  if (fmOn() && timerState === 'running' && $('fmPark').hidden)
    fmRestTimer = setTimeout(() => document.body.classList.add('fm-rest'), matchMedia('(pointer: coarse)').matches ? 4000 : 3000);
}
['mousemove', 'pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { if (fmOn()) fmPoke(); }, { passive: true }));

// Park a thought: one line, saved as a Note; the clock keeps running
function fmParkOpen() {
  if (!fmOn() || timerState === 'idle') return;
  $('fmPark').hidden = false;
  kbTrack($('fmPark'), true);
  document.body.classList.add('fm-parking');
  clearTimeout(fmRestTimer);
  document.body.classList.remove('fm-rest');
  $('fmParkInput').focus();
}
function fmParkClose() {
  if ($('fmPark').hidden) return;
  $('fmPark').hidden = true;
  kbTrack($('fmPark'), false);
  document.body.classList.remove('fm-parking');
  $('fmParkInput').blur();
  fmPoke();
}
$('fmPark').addEventListener('submit', e => {
  e.preventDefault();
  const input = $('fmParkInput'), text = input.value.trim();
  input.value = '';
  fmParkClose();
  if (!text) return;
  const saved = saveJournalEntry({ text, type: 'quick' });
  if (saved) showUndo('Parked as a note', () => {
    saved.cancelled = true;
    dropJournalEntry(saved.id || '\0');
    if (saved.id) removeJournalEntryFromStore(saved.id);
  });
});
$('fmParkInput').addEventListener('keydown', e => {   // Esc folds it away and keeps the text
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fmParkClose(); }
});

function fmTogglePause() {
  if (timerState === 'running') pauseTimer();
  else if (timerState === 'paused') resumeTimer();
}

$('focusExitBtn').addEventListener('click', () => fmSet(false));
$('fmKeyExit').addEventListener('click', () => fmSet(false));
$('fmKeyPause').addEventListener('click', fmTogglePause);
$('fmKeyPark').addEventListener('click', fmParkOpen);
$('fmParkBtn').addEventListener('click', fmParkOpen);
// Idle in focus mode: Enter in the label starts the session
labelInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && fmOn() && timerState === 'idle') { e.preventDefault(); labelInput.blur(); startTimer(); }
});

// Z enters or leaves · Esc leaves · N parks a thought (see the writing box's key handler)
// S starts the timer and Space pauses or resumes it, in focus mode and on the Timer tab
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
  const inFocus = fmOn();
  if (e.key === 'Escape') { if (inFocus) fmSet(false); return; }
  const a = document.activeElement;
  if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)) return;
  if (!$('themeSheet').hidden || !$('plSheet').hidden || jrEditRoot.classList.contains('open')) return;
  if ([reflectionOverlay, $('sdOverlay'), breakSuggestionOverlay, breakCountdownOverlay].some(o => o?.classList.contains('show'))) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.repeat) { e.preventDefault(); fmSet(!inFocus); }
  if (e.defaultPrevented || !inFocus && !$('panel-timer').classList.contains('active') || document.querySelector('dialog[open], .wr.open, .tw-sheet:not([hidden])')) return;
  if (k === 's' && !e.repeat && timerState === 'idle' && !sdIsClosed()) { e.preventDefault(); startTimer(); }
  else if (k === ' ' && timerState !== 'idle' && a?.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) fmTogglePause(); }   // on a button, Space presses it
});

// Options: Hide numbers, Enter focus mode on START
function fmApplyPrefs() {
  document.body.classList.toggle('fm-hide-num', !!fmPrefs.hideNumbers);
  $('fmHideNum').checked = !!fmPrefs.hideNumbers;
  $('fmAuto').checked = !!fmPrefs.autoEnter;
  $('fmFull').checked = !!fmPrefs.fullScreen;
}
function setFocusPrefs(patch, { sync = true } = {}) {
  fmPrefs = { ...fmPrefs, ...patch };
  try { localStorage.setItem(FM_PREFS_KEY, JSON.stringify(fmPrefs)); } catch { }
  fmApplyPrefs();
  if (sync && uid && db) setDoc(doc(db, 'users', uid, 'meta', 'prefs'), { focus: fmPrefs }, { merge: true }).catch(() => { });
}
// On sign-in: adopt the options saved to the account, or save this device's there
async function pullFocusPrefs() {
  if (!uid || !db) return;
  try {
    const remote = (await getDoc(doc(db, 'users', uid, 'meta', 'prefs'))).data()?.focus;
    if (!remote) setFocusPrefs({});
    else setFocusPrefs({ hideNumbers: !!remote.hideNumbers, autoEnter: !!remote.autoEnter, fullScreen: !!remote.fullScreen }, { sync: false });
  } catch { }
}
$('fmHideNum').addEventListener('change', e => setFocusPrefs({ hideNumbers: e.target.checked }));
$('fmAuto').addEventListener('change', e => setFocusPrefs({ autoEnter: e.target.checked }));
$('fmFull').addEventListener('change', e => setFocusPrefs({ fullScreen: e.target.checked }));

fmReady = true;
fmApplyPrefs();
if (localStorage.getItem(FM_ON_KEY)) fmSet(true, { gesture: false });
else fmRender();

const pipBtn = $('pipBtn');

pipBtn.addEventListener('click', async () => {
  if (!('documentPictureInPicture' in window)) {
    showError('Floating timer requires Chrome 116+');
    return;
  }

  // Close if already open
  if (documentPictureInPicture.window) {
    documentPictureInPicture.window.close();
    return;
  }

  gaEvent('pip_open');
  const pipWin = await documentPictureInPicture.requestWindow({ width: 240, height: 270 });
  pipWin.document.head.innerHTML = `
    <title>Deep Work</title>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Syne:wght@700&display=swap" rel="stylesheet">
    <style>
      * { margin:0; padding:0; box-sizing:border-box; }
      :root {
        --pip-bg: #0f1117; --pip-text: #ffffff; --pip-muted: #9fa6b6;
        --pip-btn-bg: #2a2b35; --pip-btn-border: #3a3d55; --pip-bar-bg: #2a2b35;
        --pip-accent: #4285F4; --pip-on-accent: #ffffff;
        --pip-head: 'Syne', sans-serif; --pip-mono: 'JetBrains Mono', monospace;
      }
      body {
        background: var(--pip-bg); color: var(--pip-text); font-family: var(--pip-mono);
        height: 100vh; overflow: hidden; padding: 10px 12px 12px;
        display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 6px;
      }
      .pip-top {
        width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px;
        font-family: var(--pip-head); font-size: 10px; font-weight: 700; letter-spacing: 1.2px;
        text-transform: uppercase; color: var(--pip-muted); white-space: nowrap;
      }
      .pip-count { font-family: var(--pip-mono); font-size: 11px; font-weight: 500; letter-spacing: 0; text-transform: none; color: var(--pip-text); }
      .pip-ring { position: relative; width: min(64vw, 50vh); aspect-ratio: 1; flex-shrink: 1; min-height: 0; }
      .pip-ring svg { width: 100%; height: 100%; display: block; }
      .pip-track { fill: none; stroke: var(--pip-bar-bg); stroke-width: 7; }
      .pip-arc { fill: none; stroke-width: 7; stroke-linecap: round; transition: stroke-dashoffset .5s linear, stroke .3s; }
      .pip-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
      .pip-time { font-size: min(12vw, 10vh); font-weight: 500; letter-spacing: -1px; line-height: 1; }
      .pip-time.long { font-size: min(8.5vw, 7.5vh); }
      .pip-state { font-size: 9px; letter-spacing: 2px; text-transform: uppercase; color: var(--pip-muted); margin-top: 5px; }
      .pip-task { max-width: 100%; font-size: 11px; color: var(--pip-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .pip-task:empty { display: none; }
      .pip-btns { display: flex; gap: 8px; }
      .pip-action {
        padding: 7px 14px; border-radius: 8px; cursor: pointer; transition: opacity .2s;
        font-family: var(--pip-head); font-size: 10px; font-weight: 700; letter-spacing: .8px;
      }
      .pip-action:hover { opacity: .85; }
      .pip-start { background: var(--pip-accent); color: var(--pip-on-accent); border: none; }
      .pip-pause { background: var(--pip-btn-bg); color: var(--pip-text); border: 1px solid var(--pip-btn-border); }
      .pip-stop { background: var(--pip-btn-bg); color: var(--pip-text); border: 1px solid var(--pip-btn-border); }
    </style>`;
  pipWin.document.body.innerHTML = `
    <div class="pip-top"><span id="pipMode"></span><span class="pip-count" id="pipCount" title="Pomodoros today"></span></div>
    <div class="pip-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs><linearGradient id="pipGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" id="pipGradA"/><stop offset="1" id="pipGradB"/></linearGradient></defs>
        <circle class="pip-track" cx="60" cy="60" r="52"/>
        <circle class="pip-arc" id="pipArc" cx="60" cy="60" r="52" transform="rotate(-90 60 60)"/>
      </svg>
      <div class="pip-center"><div class="pip-time" id="pipTime"></div><div class="pip-state" id="pipState"></div></div>
    </div>
    <div class="pip-task" id="pipTask"></div>
    <div class="pip-btns">
      <button class="pip-action pip-start" id="pipStartBtn">START</button>
      <button class="pip-action pip-pause" id="pipPauseBtn">PAUSE</button>
      <button class="pip-action pip-stop" id="pipStopBtn">STOP</button>
    </div>`;
  const pd = pipWin.document;
  pipTimeEl  = pd.getElementById('pipTime');
  pipStateEl = pd.getElementById('pipState');
  pipModeEl  = pd.getElementById('pipMode');
  pipCountEl = pd.getElementById('pipCount');
  pipTaskEl  = pd.getElementById('pipTask');
  pipArcEl   = pd.getElementById('pipArc');
  pipArcEl.style.strokeDasharray = PIP_CIRC;
  pipWin._startBtn = pd.getElementById('pipStartBtn');
  pipWin._pauseBtn = pd.getElementById('pipPauseBtn');
  pipWin._stopBtn  = pd.getElementById('pipStopBtn');
  pipWin._startBtn.addEventListener('click', () => { if (timerState === 'idle') startTimer(); });
  pipWin._pauseBtn.addEventListener('click', () => {
    if (timerState === 'running') pauseTimer();
    else if (timerState === 'paused') resumeTimer();
  });
  pipWin._stopBtn.addEventListener('click', () => requestStop());
  syncPipTheme(pipWin);
  syncPip();

  pipBtn.classList.add('active');
  pipWin.addEventListener('pagehide', () => {
    pipTimeEl = pipStateEl = pipModeEl = pipCountEl = pipTaskEl = pipArcEl = null;
    pipBtn.classList.remove('active');
  });
});

const PIP_CIRC = 2 * Math.PI * 52;
function syncPip() {
  if (!pipTimeEl) return;
  const pipWin = documentPictureInPicture.window;
  const isPomo = timerMode === 'pomodoro', active = timerState !== 'idle';
  pipTimeEl.textContent = timerDisplay.textContent;
  pipTimeEl.classList.toggle('long', timerDisplay.textContent.length > 5);
  pipStateEl.textContent = timerLabel.textContent;
  pipModeEl.textContent = isPomo ? '🍅 Pomodoro' : '⏱ Stopwatch';
  pipCountEl.textContent = `🍅 ${todaySessions.filter(x => x.type === 'pomodoro' && !x.voided).length} today`;
  pipTaskEl.textContent = active ? labelInput.value.trim() : '';
  if (pipWin?._startBtn) {
    pipWin._startBtn.style.display = active ? 'none' : '';
    pipWin._pauseBtn.style.display = active ? '' : 'none';
    pipWin._stopBtn.style.display = active ? '' : 'none';
    pipWin._pauseBtn.textContent = timerState === 'paused' ? 'RESUME' : 'PAUSE';
    pipWin._stopBtn.textContent = stopLabel();
  }
  // Same geometry as the main ring: pomodoro counts down, stopwatch fills each hour
  const secs = currentElapsed();
  const frac = isPomo ? Math.max(0, 1 - secs / pomodoroDuration) : (secs % 3600) / 3600;
  pipArcEl.style.strokeDashoffset = PIP_CIRC * (1 - frac);
  const t = activeTheme || THEMES.current;
  pipArcEl.style.stroke = timerState === 'running' && t.gradient ? 'url(#pipGrad)' : (t.ring[timerState] || t.ring.idle);
}

// ─── Reflection modal ────────────────────────────────────────────────────────
const reflectionOverlay = document.getElementById('reflectionOverlay');
let selectedDistractions = new Set();
let selectedRating = 0;

// The finished session the reflection is about { sid, label, startedAt, durationSecs }. It is already saved;
// the reflection only adds to it, so closing the tab or skipping loses nothing but the answers.
let reflectingOn = null;

function openReflection(session) {
  reflectingOn = session;
  selectedDistractions = new Set();
  selectedRating = 0;
  $('reflDone').value = '';
  $('reflBrainDump').value = '';
  const nextUpEl = $('reflNextUp');
  nextUpEl.value = '';
  const sessionLabel = reflectingOn?.label || '';
  nextUpEl.placeholder = sessionLabel ? `Continue: "${sessionLabel.slice(0, 60)}"` : 'Next task or intention…';
  const otherInp = $('otherDistractionInput');
  otherInp.value = '';
  otherInp.classList.remove('show');
  document.querySelectorAll('.distraction-chip').forEach(c => c.classList.remove('selected'));
  document.querySelectorAll('.star-btn').forEach(s => s.classList.remove('filled'));
  $('reflStep1').style.display = 'block';
  $('reflStep2').style.display = 'none';
  [tpWriter, jrWriter].forEach(w => w.close());
  reflectionOverlay.classList.add('show');
  kbTrack(reflectionOverlay, true);
  setTimeout(() => $('reflDone').focus(), 300);
}

function hideReflection() {
  reflectionOverlay.classList.remove('show');
  kbTrack(reflectionOverlay, false);
  blurInside(reflectionOverlay);
}

document.querySelectorAll('.distraction-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const key = chip.dataset.d;
    if (selectedDistractions.has(key)) {
      selectedDistractions.delete(key);
      chip.classList.remove('selected');
    } else {
      selectedDistractions.add(key);
      chip.classList.add('selected');
    }
    if (key === 'other') {
      document.getElementById('otherDistractionInput').classList.toggle('show', selectedDistractions.has('other'));
    }
  });
});

document.querySelectorAll('.star-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    selectedRating = parseInt(btn.dataset.r);
    document.querySelectorAll('.star-btn').forEach(s =>
      s.classList.toggle('filled', parseInt(s.dataset.r) <= selectedRating));
  });
  btn.addEventListener('mouseenter', () => {
    const h = parseInt(btn.dataset.r);
    document.querySelectorAll('.star-btn').forEach(s =>
      s.classList.toggle('filled', parseInt(s.dataset.r) <= h));
  });
  btn.addEventListener('mouseleave', () => {
    document.querySelectorAll('.star-btn').forEach(s =>
      s.classList.toggle('filled', parseInt(s.dataset.r) <= selectedRating));
  });
});

// Closes the reflection, adding what was filled in, then offers a break. Returns the session's date.
function closeReflection(reflection = null) {
  const s = reflectingOn;
  reflectingOn = null;
  hideReflection();
  if (!s) return;
  if (reflection) addReflection(s.sid, reflection);
  renderStats();
  setTimeout(() => showBreakSuggestionSheet(s.durationSecs), 350);
  return dateStr(s.startedAt);
}

// Another session takes over the screen (START, or one started on another device): close the reflection unanswered
function dropReflection() {
  if (!reflectingOn) return;
  reflectingOn = null;
  hideReflection();
}
