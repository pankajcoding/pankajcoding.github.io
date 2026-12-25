'use strict';
// While the to-dos load: the list from last time, dimmed, with a pulsing dot by the tabs; ghost rows on a device that has none (they are in index.html).
// The old list is only drawn. It never gets into journalEntries and the others, so nothing can be ticked, moved or planned from it.

const TP_LAST_KEY = 'dwt_last_list';
const TP_LATE = 12000;   // no answer by then: say so. An answer that comes later still counts
let tpLoad = 'wait', tpLast = null, tpLateT = 0;   // tpLoad: 'wait' | 'fail' | 'ok' (for good, once the lists have arrived)
try { tpLast = JSON.parse(localStorage.getItem(TP_LAST_KEY)); } catch { }

// Keeps what the four tabs show now. Called on every draw, writes only a change
let tpKept = '';
function tpKeep() {
  if (!uid) return;
  const day = todayStr(), seen = new Set();
  const items = [...journalEntries, ...carryTodos, ...upTodos, ...ideaNotes].filter(e => e.id && !seen.has(e.id) && seen.add(e.id)
    && (e.isTodo ? !e.todoCompleted || e.date === day : e.type === 'idea' && !e.letGo));
  const json = JSON.stringify({ uid, items }, (k, v) => k === 'timestamp' ? undefined : v);
  if (json === tpKept) return;
  tpKept = json;
  try { localStorage.setItem(TP_LAST_KEY, json); } catch { localStorage.removeItem(TP_LAST_KEY); }   // no room: ghost rows next time
}

function tpDrawWait() {
  const box = $('tpTodos');
  $('tpFail').hidden = tpLoad !== 'fail';
  $('tpUpd').hidden = !tpLast || tpLoad === 'fail';
  box.inert = true;
  if (!tpLast) {
    if (tpLoad === 'fail') box.innerHTML = '';
    $('tpTabs').querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tp === tpTabNow()); b.lastElementChild.textContent = ''; });
    $('tpAddTodo').textContent = TP_ADD[tpTabNow()];
    return;
  }
  box.classList.add('tp-stale');
  const live = [journalEntries, carryTodos, upTodos, ideaNotes], day = todayStr(), items = tpLast.items.filter(e => !e.todoCompleted || e.date === day);
  journalEntries = items.filter(e => e.date === day);
  carryTodos = items.filter(e => e.isTodo && e.date < day);
  upTodos = items.filter(e => e.isTodo && e.date > day);
  ideaNotes = items.filter(e => !e.isTodo && e.date < day);
  try { tpDrawList(); } finally { [journalEntries, carryTodos, upTodos, ideaNotes] = live; }
}

// The lists are in: draws them. The first time, rows that are new fade in and ones that are gone fade out
function tpLoaded() {
  if (tpLoad === 'ok') return renderJournalEntries();
  const box = $('tpTodos'), id = r => r.dataset.id, old = [...box.querySelectorAll('.jr-entry[data-id]')];
  clearTimeout(tpLateT);
  tpLoad = 'ok'; tpLast = null;
  box.inert = false;
  box.classList.remove('tp-stale');
  $('tpUpd').hidden = $('tpFail').hidden = true;
  renderJournalEntries();
  const now = new Map([...box.querySelectorAll('.jr-entry[data-id]')].map(r => [id(r), r]));
  now.forEach((r, k) => { if (!old.some(o => id(o) === k)) r.classList.add('tp-in'); });
  let above = null;
  old.forEach(r => {
    if (now.has(id(r))) { above = now.get(id(r)); return; }
    r.inert = true;
    delete r.dataset.id;   // no longer a row to drag or act on
    if (above) above.after(r); else box.prepend(r);
    r.style.height = r.offsetHeight + 'px';
    r.classList.add('tp-out');
    above = r;
    setTimeout(() => r.remove(), 300);
  });
}
function tpFailed() {
  if (tpLoad !== 'wait') return;
  clearTimeout(tpLateT);
  tpLoad = 'fail';
  renderJournalEntries();
}
// Before every load; does nothing once the lists have been in
function tpWait() {
  if (tpLoad === 'ok') return;
  if (uid && tpLast && tpLast.uid !== uid) { tpLast = null; $('tpTodos').classList.remove('tp-stale'); $('tpTodos').innerHTML = TP_GHOSTS; }
  if (!tpLast && tpLoad === 'fail') $('tpTodos').innerHTML = TP_GHOSTS;
  tpLoad = 'wait';
  clearTimeout(tpLateT);
  tpLateT = setTimeout(tpFailed, TP_LATE);
  renderJournalEntries();
}
// Signed out: nothing stays on this device's screen or in its copy
function tpForget() {
  clearTimeout(tpLateT);
  localStorage.removeItem(TP_LAST_KEY);
  tpKept = ''; tpLast = null; tpLoad = 'wait';
  journalEntries = []; carryTodos = []; upTodos = []; ideaNotes = [];
  $('tpTodos').classList.remove('tp-stale');
  $('tpTodos').innerHTML = TP_GHOSTS;
  renderJournalEntries();
}
const TP_GHOSTS = $('tpTodos').innerHTML;
$('tpAgain').addEventListener('click', () => { if (uid) loadJournalEntries(); else location.reload(); });
// app.js calls tpWait first, once every script a draw needs is there
