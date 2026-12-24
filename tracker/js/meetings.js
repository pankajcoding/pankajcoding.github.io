'use strict';
// Meetings: a name, a day or a repeat, a start and an end. They pass by themselves: never ticked, carried over, asked about at
// shutdown or counted in Stats, so they are not journal entries. Kept in meta/meetings { items: { [id]: { name, date, at, until, repeat,
// skip: [dates], gone } } }, like the shutdown records, so no new database rules are needed.
// Shown as a strip above Today's to-dos, under Coming up, and as one line by the clock.

let meets = {}, mtOpen = null;   // mtOpen: the row whose buttons are showing

const mtFetch = async () => (await getDoc(doc(db, 'users', uid, 'meta', 'meetings'))).data()?.items || {};
async function loadMeetings() {
  if (!uid || !db) return;
  try { meets = await mtFetch(); } catch (err) { console.error('loadMeetings:', err); }
  renderJournalEntries(); renderMeetLine();
}
function saveMeeting(id, patch) {
  meets[id] = { skip: [], gone: false, ...meets[id], ...patch };
  renderJournalEntries(); renderMeetLine();
  if (!uid || !db) return;
  setDoc(doc(db, 'users', uid, 'meta', 'meetings'), { items: { [id]: meets[id] } }, { merge: true })
    .catch(err => showError('Couldn’t save the meeting: ' + err.message));
}
function addMeeting(name, v) {
  const id = crypto.randomUUID();
  saveMeeting(id, { name, ...v });
  gaEvent('meeting_saved', { repeat: v.repeat?.kind || 'none' });
  return id;
}

const mtOn = (m, date) => !m.gone && whFalls(m.repeat, date, m.date) && !m.skip.includes(date);
const mtAll = () => Object.entries(meets).map(([id, m]) => ({ id, ...m }));
const mtToday = () => mtAll().filter(m => mtOn(m, todayStr())).sort((a, b) => a.at.localeCompare(b.at));
// The next day it is on after today (looks a little over a year ahead), or null
function mtNext(m) {
  for (let i = 1, d = todayStr(); i < 400; i++) if (mtOn(m, d = whAdd(d, 1))) return d;
  return null;
}
// For Coming up: meetings that aren't on today
const mtUpcoming = () => mtAll().filter(m => !mtOn(m, todayStr())).map(m => ({ ...m, on: mtNext(m) })).filter(m => m.on);

const mtNowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const mtIn = mins => mins < 1 ? 'now' : mins < 60 ? `in ${mins} min` : `in ${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}`;

function mtActs(m, today) {
  if (mtOpen !== m.id) return '';
  return `<div class="mt-acts">${today && m.repeat ? '<button data-mact="skip">Skip today</button>' : ''}<button data-mact="change">Change</button><button data-mact="stop">${m.repeat ? 'Stop repeating' : 'Delete'}</button></div>`;
}
const mtUpHtml = m => `<div class="tp-up" data-mt="${m.id}"><button class="mt-row" aria-expanded="${mtOpen === m.id}"><span>${escHtml(m.name)}<small>${escHtml([whTime(m.at, m.until), m.repeat && whRepeat(m.repeat)].filter(Boolean).join(' · '))}</small></span><em>${whDateLabel(m.on)}</em></button>${mtActs(m)}</div>`;

// The strip above Today's to-dos; no meetings today, no strip
function renderMeets() {
  const now = mtNowMins(), list = tpTabNow() === 'today' ? mtToday() : [], next = list.find(m => whMins(m.at) > now);
  const html = list.map(m => {
    const from = whMins(m.at), past = whMins(m.until) <= now, on = from <= now && !past;
    const right = on ? 'now' : m === next && from - now <= 60 ? mtIn(from - now) : '';
    return `<div class="mt${past ? ' past' : ''}${right ? ' next' : ''}" data-mt="${m.id}"><button class="mt-row" aria-expanded="${mtOpen === m.id}"><em>${whTime(m.at, m.until)}</em><span>${escHtml(m.name)}</span><em>${right}</em></button>${mtActs(m, true)}</div>`;
  }).join('');
  const el = $('tpMeets');
  el.hidden = !html;
  if (el._html !== html) el.innerHTML = el._html = html;   // redrawn only on a change, so a focused button stays focused
}

// By the clock. Idle: only when this Pomodoro would run into a meeting, with a shorter one that fits. Running: the last 5 minutes before one.
function renderMeetLine() {
  const now = mtNowMins(), idle = timerState === 'idle';
  const m = !sdIsClosed() && mtToday().find(x => whMins(x.at) >= (idle ? now + 1 : now));
  const mins = m ? whMins(m.at) - now : 0;
  let html = '';
  if (m && !idle && mins <= 5) html = `${escHtml(m.name)} ${mtIn(mins)}`;
  if (m && idle && timerMode === 'pomodoro' && mins * 60 < pomodoroDuration) {
    const fit = [...document.querySelectorAll('.pill')].map(p => +p.dataset.mins).filter(x => x < mins).at(-1);
    html = `${escHtml(m.name)} at ${whTime(m.at)}, ${mtIn(mins)}${fit ? `<button data-fit="${fit}">Do ${fit} min instead</button>` : ''}`;
  }
  const el = $('mtLine');
  el.hidden = !html;
  if (el._html !== html) el.innerHTML = el._html = html;
}
$('mtLine').addEventListener('click', e => {
  const fit = e.target.closest('[data-fit]')?.dataset.fit;
  if (fit) document.querySelector(`.pill[data-mins="${fit}"]`).click();
});
$('pomodoroControls').addEventListener('click', renderMeetLine);
document.querySelector('.mode-toggle').addEventListener('click', renderMeetLine);
setInterval(() => { renderMeets(); renderMeetLine(); }, 15000);

$('tpTodoBlock').addEventListener('click', e => {
  const row = e.target.closest('[data-mt]'), id = row?.dataset.mt, m = meets[id];
  if (!m) return;
  const act = e.target.closest('[data-mact]')?.dataset.mact;
  if (!act) { if (e.target.closest('.mt-row')) { mtOpen = mtOpen === id ? null : id; renderJournalEntries(); } return; }
  const before = { ...m }, today = todayStr();
  mtOpen = null;
  if (act === 'skip') { saveMeeting(id, { skip: [...m.skip, today] }); showUndo(`Skipped “${m.name}” today`, () => saveMeeting(id, before)); }
  if (act === 'stop') { saveMeeting(id, { gone: true }); showUndo(`${m.repeat ? 'Stopped' : 'Deleted'} “${m.name}”`, () => saveMeeting(id, before)); }
  if (act === 'change') {
    renderJournalEntries();
    openWhen({ title: 'Meeting', name: m.name, value: { ...m, date: mtOn(m, today) ? today : mtNext(m) || today }, meeting: true, onSave: (v, name) => saveMeeting(id, { ...v, name: name || m.name }) });
  }
});
