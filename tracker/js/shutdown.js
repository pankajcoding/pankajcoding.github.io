'use strict';
// Shutdown ritual.

// ─── Shutdown ritual ─────────────────────────────────────────────────────────
// Four steps in a fixed order: Today → Open loops → Tonight → Tomorrow.
// Every open to-do gets Tomorrow / Someday / Let go; at most 3 get a committed "When…, I'll…" plan;
// the last step lists what carries over to tomorrow and takes anything else to add.
// Records live in meta/shutdowns { days: { [date]: record } }, so no new rules are needed.
const SD_STEPS = ['Today', 'Open loops', 'Tonight', 'Tomorrow'];
function sdDate(off) { const d = new Date(); d.setDate(d.getDate() + off); return dateStr(d); }
function sdClock(ms) { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }

function sdIsClosed() {
  const r = sdDays[todayStr()];
  return !!(r && r.closedAt && !(r.reopenedAt > r.closedAt));
}

let sdReady = false;   // the button waits until it is known whether the day is closed
async function loadShutdowns() {
  if (uid && db) {
    try { sdDays = (await getDoc(doc(db, 'users', uid, 'meta', 'shutdowns'))).data()?.days || {}; } catch { }
    try {
      const remote = (await getDoc(doc(db, 'users', uid, 'meta', 'prefs'))).data()?.shutdown;
      if (remote?.at) { sdPrefs = { ...sdPrefs, ...remote }; localStorage.setItem(SD_PREFS_KEY, JSON.stringify(sdPrefs)); }
    } catch { }
  }
  sdReady = true;
  renderButtons();
  renderShutdownState();
}

function saveShutdown(date, patch) {
  sdDays[date] = { ...sdDays[date], ...patch };
  if (!uid || !db) return;
  setDoc(doc(db, 'users', uid, 'meta', 'shutdowns'), { days: { [date]: sdDays[date] } }, { merge: true })
    .catch(err => showError('Couldn’t save the shutdown: ' + err.message));
}

// Writes fields onto a journal entry everywhere it's held, then to storage
async function patchJournalEntry(e, patch) {
  jrLists().forEach(list => list.forEach(x => { if (x === e || (e.id && x.id === e.id)) Object.assign(x, patch); }));
  if (!e.id) return;
  if (!uid || !db) return;
  try { await updateDoc(doc(db, 'users', uid, 'journal', e.id), patch); } catch (err) { showError('Couldn’t save the to-do: ' + err.message); }
}

// Button beside "Open journal", the closed card, and the Stats rest notice
function renderShutdownState() {
  const closed = sdIsClosed();
  document.body.classList.toggle('day-closed', closed);
  const now = new Date().toTimeString().slice(0, 5);
  const lit = !closed && todaySessions.length > 0 && now >= sdPrefs.at;
  // Not offered before 5 PM (or the stop time, if that's earlier)
  $('sdEntry').hidden = !sdReady || closed || now < (sdPrefs.at < '17:00' ? sdPrefs.at : '17:00');
  $('sdBtn').classList.toggle('lit', lit);
  if (document.activeElement !== $('sdAt')) $('sdAt').value = sdPrefs.at;
  if (!closed) {
    $('sdClosed').hidden = true;
    $('panel-stats').classList.remove('sd-resting');
    return;
  }
  const r = sdDays[todayStr()];
  $('sdClosed').innerHTML = `<div class="sd-closed-title">Shutdown complete.</div>
    <div class="sd-closed-sub">Closed at ${sdClock(r.closedAt)}. Everything open has a place.</div>
    <button class="sd-reopen" id="sdReopenLink">Reopen day</button>`;
  $('sdClosed').hidden = false;
}

function sdReopen() {
  saveShutdown(todayStr(), { reopenedAt: Date.now() });
  sdStatsPeek = false;
  gaEvent('shutdown_reopened');
  renderShutdownState();
  renderButtons();
}

// Weekly look: once in 7 days, the five that have waited longest across Learn, Ideas and Someday. Keep sends one to the back of the line.
const sdReviewDue = () => !Object.entries(sdDays).some(([d, r]) => r.reviewed && d > sdDate(-7));
const sdReviewPick = later => [...later, ...(isQuiet() ? [] : tpIdeas())]
  .sort((a, b) => (a.reviewedAt || a.ts) - (b.reviewedAt || b.ts)).slice(0, 5);

function openShutdown() {
  const seen = new Set();
  const isOpen = e => e.isTodo && !e.todoCompleted && !seen.has(e) && seen.add(e);
  const all = [...carryTodos, ...journalEntries.slice().sort((a, b) => a.ts - b.ts)].filter(isOpen);
  const item = e => ({ e, choice: e.plannedFor === sdDate(1) ? 'tomorrow' : null, plan: e.nextAction || '' });
  sdFlow = {
    step: 0, line: '', capture: '', add: '',
    items: all.filter(e => !e.later).map(item),
    review: sdReviewDue() ? sdReviewPick(all.filter(e => e.later)).map(e => ({ e, choice: 'keep', plan: e.nextAction || '' })) : [],
    reviewOpen: false, looked: false,
    mind: [],
  };
  [tpWriter, jrWriter].forEach(w => w.close());
  renderShutdownSheet();
  $('sdOverlay').classList.add('show');
  kbTrack($('sdOverlay'), true);
  gaEvent('shutdown_open', { open_todos: all.length });
}

function closeShutdownSheet() { $('sdOverlay').classList.remove('show'); kbTrack($('sdOverlay'), false); sdFlow = null; }

const sdKept = () => [...sdFlow.items, ...sdFlow.review].filter(x => x.choice === 'tomorrow' || x.choice === 'later');
const sdTomorrowItems = () => [...sdFlow.items, ...sdFlow.review].filter(x => x.choice === 'tomorrow');
const sdChoice = (x, i, list) => `<div class="sd-card sd-item${x.choice === 'letgo' ? ' letgo' : ''}${!x.choice ? ' undecided' : ''}" data-list="${list}" data-i="${i}">
    <div class="sd-item-top">${x.e.isTodo ? '' : `<i class="tp-idea">${jrIcon('idea')}</i>`}<span>${escHtml(unAngle(x.e.text).replace(/\s+/g, ' '))}</span>
      ${(x.e.carryCount || 0) >= 3 ? `<span class="sd-tag">moved ${x.e.carryCount}×</span>` : ''}
      ${x.e.date < todayStr() ? `<span class="sd-tag">${escHtml(jrDayLabel(x.e.date).replace(/^\w+, /, ''))}</span>` : ''}</div>
    <div class="sd-seg">${[['tomorrow', 'Tomorrow'], list === 'review' ? ['keep', 'Keep'] : ['later', 'Someday'], ['letgo', 'Let go']].map(([v, l]) =>
      `<button data-v="${v}" class="${x.choice === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${x.choice === 'letgo' ? `<div class="sd-hint">${x.e.repeat ? `Skips this one. Next: ${whDateLabel(tpSkipPatch(x.e).date)}.` : `Let go.${isQuiet() ? '' : ` It stays in the Journal; ${x.e.isTodo ? 'untick' : 'edit'} it there to bring it back.`}`}</div>` : ''}
  </div>`;

function renderShutdownSheet() {
  const s = sdFlow;
  if (!s) return;
  const steps = `<div class="sd-steps">${SD_STEPS.map((_, i) => `<i class="${i <= s.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const back = s.step > 0 ? '<button class="btn btn-secondary" data-sd="back">← BACK</button>' : '<button class="btn btn-secondary" data-sd="cancel">NOT NOW</button>';
  let html = '';
  if (timerState !== 'idle') {
    html = `<div class="refl-title" id="sdTitle">A session is still running</div>
      <div class="refl-sub">Finish or park it first, then shut down.</div>
      <div class="refl-actions"><button class="btn btn-secondary" data-sd="cancel" style="flex:1">NOT YET</button>
        <button class="btn btn-primary" data-sd="stop" style="flex:1">STOP SESSION</button></div>`;
  } else if (s.step === 0) {
    const secs = todaySessions.reduce((t, x) => t + (x.duration || 0), 0);
    const avg = monthChartModel ? chartSummary(monthChartModel).avg : null;
    const diff = avg != null ? secs - avg : null;
    const seen = new Set();
    const ticked = [...journalEntries, ...carryTodos].filter(e => e.isTodo && e.todoCompleted && !e.letGo && !seen.has(e) && seen.add(e));
    const moved = [...todaySessions.filter(x => x.done).map(x => [x.done, 'session']), ...ticked.map(e => [e.text, 'to-do ✓'])].slice(0, 6);
    const prompt = new Date().getDate() % 2 ? 'One good thing from today' : "One thing that worked, or that I'd change";
    html = `${steps}<div class="refl-title" id="sdTitle">Today, briefly</div>
      <div class="refl-sub">About two minutes, then the day is closed.</div>
      <div class="sd-card"><div class="sd-kpis"><div><b>${fmtHM(secs)}</b><span>focus time</span></div>
        <div><b>${todaySessions.filter(x => !x.voided).length}</b><span>sessions</span></div>
        ${diff != null && avg > 0 ? `<div><b>${diff >= 0 ? '+' : '−'}${fmtHM(Math.abs(diff))}</b><span>vs your ${monthChartModel.length}-day average</span></div>` : ''}</div></div>
      ${moved.length ? `<div class="sd-card"><div class="refl-label">Moved forward</div><div class="sd-moved">
        ${moved.map(([t, src]) => `<div><span>${escHtml(t.replace(/\s+/g, ' '))}</span><em>${src}</em></div>`).join('')}</div></div>` : ''}
      <div class="sd-card">${fdBlock(todayStr(), 'shutdown')}</div>
      <div class="refl-label">${prompt} · optional</div>
      <input type="text" class="reflection-note" data-f="line" maxlength="200" placeholder="One line" value="${escHtml(s.line)}" />
      <div class="refl-actions">${back}<button class="btn btn-primary" data-sd="next" style="flex:1">NEXT</button></div>`;
  } else if (s.step === 1) {
    const undecided = s.items.filter(x => !x.choice);
    const bulk = undecided.filter(x => (x.e.carryCount || 0) < 3);
    html = `${steps}<div class="refl-title" id="sdTitle">Open loops</div>
      <div class="refl-sub">Give each one a place. Nothing here needs doing tonight.</div>
      <div class="refl-label">Anything else on your mind?</div>
      <textarea class="reflection-note" data-f="capture" rows="2" maxlength="1000" placeholder="One per line. Each becomes a to-do below." style="resize:vertical;margin-bottom:8px">${escHtml(s.capture)}</textarea>
      <button class="sd-link" data-sd="capture"${s.capture.trim() ? '' : ' hidden'}>+ Add to the list</button>
      ${s.items.map((x, i) => sdChoice(x, i, 'items')).join('') || '<div class="sd-hint" style="margin-bottom:12px">No open to-dos. Nice and quiet.</div>'}
      ${bulk.length ? `<button class="sd-link" data-sd="bulk">Rest → Tomorrow (${bulk.length})${undecided.length > bulk.length ? ' · skips ones moved 3×' : ''}</button>` : ''}
      ${s.review.length ? `<details class="sd-later"${s.reviewOpen ? ' open' : ''}><summary>Weekly look: ${s.review.length} that have waited longest · optional</summary>${s.review.map((x, i) => sdChoice(x, i, 'review')).join('')}</details>` : ''}
      <div class="refl-actions">${back}<button class="btn btn-primary" data-sd="next" style="flex:1"${undecided.length ? ' disabled' : ''}>${undecided.length ? `${undecided.length} TO DECIDE` : 'NEXT'}</button></div>`;
  } else if (s.step === 2) {
    const kept = sdKept();
    html = `${steps}<div class="refl-title" id="sdTitle">On your mind tonight?</div>
      <div class="refl-sub">Pick up to 3 that might nag, and park each with one concrete step. None is fine.</div>
      ${kept.map(x => {
        const on = s.mind.includes(x);
        return `<div class="sd-card sd-item${on ? ' sd-sel' : ''}" data-k="${kept.indexOf(x)}">
          <label class="sd-pick"><input type="checkbox" data-f="mind" ${on ? 'checked' : ''} ${!on && s.mind.length >= 3 ? 'disabled' : ''} />
            <span style="flex:1">${escHtml(unAngle(x.e.text).replace(/\s+/g, ' '))}</span><span class="sd-tag">${x.choice === 'tomorrow' ? 'Tomorrow' : 'Someday'}</span></label>
          ${on ? `<input type="text" class="reflection-note" data-f="plan" maxlength="200" style="margin-bottom:0"
            placeholder="When [time or cue], I'll [first concrete step]" value="${escHtml(x.plan)}" />
            <div class="sd-hint">One step, not a list of options.</div>` : ''}
        </div>`;
      }).join('') || '<div class="sd-hint" style="margin-bottom:12px">Nothing kept open. Skip ahead.</div>'}
      <div class="refl-actions">${back}<button class="btn btn-primary" data-sd="next" style="flex:1">NEXT</button></div>`;
  } else {
    const tom = sdTomorrowItems();
    const later = sdKept().length - tom.length, gone = [...s.items, ...s.review].filter(x => x.choice === 'letgo').length;
    html = `${steps}<div class="refl-title" id="sdTitle">Tomorrow</div>
      <div class="refl-sub">These carry over. ${later} for Someday · ${gone} let go</div>
      ${tom.map(x => `<div class="sd-card" style="font-size:13.5px">${escHtml(unAngle(x.e.text).replace(/\s+/g, ' '))}
        ${s.mind.includes(x) && x.plan ? `<div class="sd-hint">→ ${escHtml(x.plan)}</div>` : ''}</div>`).join('')
        || '<div class="sd-hint" style="margin-bottom:12px">Nothing carries over. A clear day.</div>'}
      <div class="refl-label">Anything to add for tomorrow?</div>
      <textarea class="reflection-note" data-f="add" rows="2" maxlength="1000" placeholder="One per line" style="resize:vertical;margin-bottom:8px">${escHtml(s.add)}</textarea>
      <button class="sd-link" data-sd="add"${s.add.trim() ? '' : ' hidden'}>+ Add to tomorrow</button>
      <div class="refl-actions">${back}<button class="btn sd-close-btn" data-sd="close">CLOSE THE DAY</button></div>`;
  }
  $('sdBody').innerHTML = html;
}

// Saves each line of the step's box as a to-do; ones added on the Tomorrow step are already decided
function sdAddCapture(f = 'capture', choice = null) {
  const s = sdFlow;
  s[f].split('\n').map(t => t.trim()).filter(Boolean).forEach(text => {
    const e = saveJournalEntry({ text, type: 'todo', isTodo: true });
    if (e) s.items.push({ e, choice, plan: '' });
  });
  s[f] = '';
}

async function sdClose() {
  const s = sdFlow, today = todayStr(), tomorrow = sdDate(1);
  if (s.capture.trim()) sdAddCapture();
  if (s.add.trim()) sdAddCapture('add', 'tomorrow');
  const all = [...s.items, ...s.review];
  if (s.line.trim()) saveJournalEntry({ text: s.line.trim(), type: 'post' });
  closeShutdownSheet();
  // Notes added in this ritual get their Firestore id a moment after saving
  for (let i = 0; i < 25 && all.some(x => !x.e.id); i++) await new Promise(r => setTimeout(r, 200));
  all.forEach(x => {
    const plan = s.mind.includes(x) ? x.plan.trim() : '';
    if (x.choice === 'letgo') patchJournalEntry(x.e, x.e.repeat ? tpSkipPatch(x.e) : tpPatchFor(x.e, 'letgo'));
    else if (x.choice === 'tomorrow') patchJournalEntry(x.e, { ...(x.e.isTodo && !x.e.later ? {} : { type: 'todo', isTodo: true, todoCompleted: false, learn: false, order: null }), plannedFor: tomorrow, later: false, carryCount: (x.e.carryCount || 0) + 1, nextAction: plan || x.e.nextAction || null });
    else if (x.choice === 'later') patchJournalEntry(x.e, { ...WHEN_OFF, later: true, plannedFor: null, order: null, nextAction: plan || x.e.nextAction || null });
    else if (x.choice === 'keep' && s.looked) patchJournalEntry(x.e, { reviewedAt: Date.now() });
    holdEntry(x.e.id);   // an idea sent to Tomorrow is a to-do now
  });
  saveShutdown(today, {
    closedAt: Date.now(), reopenedAt: null, ...(s.review.length ? { reviewed: true } : {}),
    deepSecs: todaySessions.reduce((t, x) => t + (x.duration || 0), 0),
    line: s.line.trim() || null,
    decisions: all.filter(x => x.e.id).map(x => ({ todoId: x.e.id, choice: x.choice })),
    plans: s.mind.filter(x => x.plan.trim() && x.e.id).map(x => ({ todoId: x.e.id, text: x.plan.trim() })),
  });
  sdStatsPeek = false;
  gaEvent('shutdown_complete', { todos: all.length, plans: s.mind.length });
  renderJournalEntries(); renderJournalTab();
  renderButtons();
}

$('sdBtn').addEventListener('click', openShutdown);
$('sdAt').addEventListener('change', () => {
  if (!/^\d\d:\d\d$/.test($('sdAt').value)) return;
  sdPrefs = { ...sdPrefs, at: $('sdAt').value };
  try { localStorage.setItem(SD_PREFS_KEY, JSON.stringify(sdPrefs)); } catch { }
  if (uid && db) setDoc(doc(db, 'users', uid, 'meta', 'prefs'), { shutdown: sdPrefs }, { merge: true }).catch(() => { });
  renderShutdownState();
});
$('sdClosed').addEventListener('click', e => { if (e.target.id === 'sdReopenLink') sdReopen(); });
$('sdStatsPeek').addEventListener('click', () => { sdStatsPeek = true; $('panel-stats').classList.remove('sd-resting'); });
setInterval(renderShutdownState, 30000);   // lights the button at the stop time; ends the closed state after midnight

$('sdBody').addEventListener('click', e => {
  const s = sdFlow;
  if (!s) return;
  const act = e.target.closest('[data-sd]')?.dataset.sd;
  if (act === 'cancel') return closeShutdownSheet();
  if (act === 'stop') { closeShutdownSheet(); return requestStop(); }
  if (act === 'back') { s.step--; return renderShutdownSheet(); }
  if (act === 'next') { if (!e.target.closest('[data-sd]').disabled) { s.step++; renderShutdownSheet(); } return; }
  if (act === 'close') return sdClose();
  if (act === 'capture') { sdAddCapture(); return renderShutdownSheet(); }
  if (act === 'add') { sdAddCapture('add', 'tomorrow'); renderShutdownSheet(); return $('sdBody').querySelector('[data-f="add"]').focus(); }
  if (act === 'bulk') { s.items.forEach(x => { if (!x.choice && (x.e.carryCount || 0) < 3) x.choice = 'tomorrow'; }); return renderShutdownSheet(); }
  const seg = e.target.closest('.sd-seg button');
  if (seg) {
    const card = seg.closest('[data-list]');
    const x = s[card.dataset.list][+card.dataset.i];
    x.choice = seg.dataset.v;
    if (x.choice === 'letgo') s.mind = s.mind.filter(m => m !== x);
    renderShutdownSheet();
  }
});
$('sdBody').addEventListener('toggle', e => {   // the weekly look stays open while its choices redraw the sheet
  if (sdFlow && e.target.matches('.sd-later') && e.target.isConnected) { sdFlow.reviewOpen = e.target.open; sdFlow.looked ||= e.target.open; }
}, true);
$('sdBody').addEventListener('input', e => {
  const s = sdFlow, f = e.target.dataset.f;
  if (!s || !f) return;
  if (f === 'capture' || f === 'add') { s[f] = e.target.value; $('sdBody').querySelector(`[data-sd="${f}"]`).hidden = !s[f].trim(); }
  else if (f === 'plan') sdKept()[+e.target.closest('[data-k]').dataset.k].plan = e.target.value;
  else if (f in s && f !== 'mind') s[f] = e.target.value;
});
$('sdBody').addEventListener('change', e => {
  const s = sdFlow, f = e.target.dataset.f;
  if (!s) return;
  if (f === 'mind') {
    const x = sdKept()[+e.target.closest('[data-k]').dataset.k];
    s.mind = e.target.checked ? [...s.mind, x] : s.mind.filter(m => m !== x);
    renderShutdownSheet();
    if (e.target.checked) $('sdBody').querySelector(`[data-k="${sdKept().indexOf(x)}"] [data-f="plan"]`)?.focus();
  }
});
$('sdOverlay').addEventListener('click', e => { if (e.target === $('sdOverlay')) closeShutdownSheet(); });
window.addEventListener('keydown', e => {
  if (!$('sdOverlay').classList.contains('show') || e.isComposing) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeShutdownSheet(); }
  else e.stopPropagation();   // typing works; page shortcuts (N / J / F, Esc for focus mode) are held back
}, true);

function resetRingToIdle() {
  if (timerMode === 'pomodoro') {
    updateDisplay(0);   // elapsed 0 → shows the full duration
  } else {
    updateDisplay(0);
    ringProgress.style.strokeDashoffset = `${RING_CIRC}`;
    ringGlow.style.strokeDashoffset = `${RING_CIRC}`;
    ringArc.style.setProperty('--ring-p', 0);
    ringTip.style.opacity = '0';
  }
}
