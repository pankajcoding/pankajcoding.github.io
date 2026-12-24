'use strict';
// Keeps an open page current without a button. Coming back to it loads the to-dos, notes and ideas again (other things are followed live),
// and a new version of the tracker is loaded while nobody is using the page. Neither ever interrupts: see rfFree and rfIdle.

const RF_EVERY = 60 * 1000;             // the lists, at most this often
const RF_AWAY = 30 * 60 * 1000;         // a page still in view counts as unused after this long
const RF_KEEP = 'dwt_rf_keep';
let rfAt = Date.now(), rfTouched = Date.now(), rfVersion = null, rfLast = '';

const rfTab = () => document.querySelector('.tab.active')?.dataset.tab;
// Nothing open, half-written, being dragged, waiting for its undo or still on its way to the database
function rfFree() {
  const a = document.activeElement;
  return !!uid && !_undo && !tpDragging && !tpMoving
    && !document.querySelector('.jr-edit, .wr.open, dialog[open], .tw-sheet:not([hidden]), [class*="overlay"].show')
    && $('themeSheet').hidden && $('plSheet').hidden
    && !(a && (a.value || a.isContentEditable && a.textContent.trim()) && a.matches('input:not([type=checkbox], [type=radio], [type=range]), textarea, [contenteditable]'))
    && !jrLists().some(l => l.some(e => !e.id));
}

// ─── Lists ───────────────────────────────────────────────────────────────────
async function rfLists() {
  const tab = rfTab(), day = todayStr();
  if (document.hidden || Date.now() - rfAt < RF_EVERY || !['timer', 'journal'].includes(tab) || !rfFree()) return;
  rfAt = Date.now();
  try {
    const [today, open, ideas, mt] = await Promise.all([jrFetchToday(day), jrFetchOpen(), jrFetchIdeas(day), mtFetch()]);
    const got = JSON.stringify([today, open, ideas, mt]);
    if (got === rfLast || !rfFree() || rfTab() !== tab || todayStr() !== day) return;   // no redraw under a click for nothing, nor over something just begun
    rfLast = got;
    journalEntries = today;
    // Ones ticked here stay in view, as they do without a refresh
    carryTodos = [...carryTodos.filter(e => e.todoCompleted && !open.some(o => o.id === e.id)), ...open.filter(e => e.date < day)].sort((a, b) => a.ts - b.ts);
    upTodos = open.filter(e => e.date > day);
    ideaNotes = ideas;
    meets = mt;
    if (tab === 'journal') loadJournalAll(); else jrAll = null;   // the Journal tab loads its own copy when opened
    renderJournalEntries(); renderJournalTab(); renderMeetLine();
  } catch (err) { console.error('rfLists:', err); }
}

// ─── New version ─────────────────────────────────────────────────────────────
// Every push gives the page a new date. Straight from the server: the service worker leaves HEAD alone
const rfDate = async () => Date.parse((await fetch('/tracker/', { method: 'HEAD', cache: 'no-store' })).headers.get('last-modified')) || 0;
const rfIdle = () => timerState === 'idle' && rfTab() === 'timer' && !labelInput.value.trim() && !document.querySelector('.mac-add')?.value
  && !window.documentPictureInPicture?.window && (document.hidden || Date.now() - rfTouched > RF_AWAY) && rfFree();
let rfReload = () => location.reload();

async function rfUpdate() {
  if (!rfIdle()) return;
  try {
    const now = await rfDate();
    rfVersion ||= now;
    if (now <= rfVersion || !rfIdle()) return;
    rfVersion = now;
    sessionStorage.setItem(RF_KEEP, JSON.stringify({ mode: timerMode, secs: pomodoroDuration, tab: tpTab }));
    rfReload();
  } catch { }   // offline: the next check tries again
}

// What a reload would forget: the mode, the length and the open list
function rfRestore() {
  const k = JSON.parse(sessionStorage.getItem(RF_KEEP) || 'null');
  sessionStorage.removeItem(RF_KEEP);
  if (!k || timerState !== 'idle') return;
  tpTab = k.tab;
  document.querySelector(`.pill[data-mins="${k.secs / 60}"]`)?.click();
  document.querySelector(`.mode-btn[data-mode="${k.mode}"]`)?.click();
}

const rfBack = () => { rfTouched = Date.now(); rfLists(); };
['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, () => { rfTouched = Date.now(); }, true));
window.addEventListener('focus', rfBack);
document.addEventListener('visibilitychange', () => { if (document.hidden) rfUpdate(); else rfBack(); });
setInterval(rfUpdate, 10 * 60 * 1000);
rfDate().then(d => { rfVersion = d; }).catch(() => { });
rfRestore();
