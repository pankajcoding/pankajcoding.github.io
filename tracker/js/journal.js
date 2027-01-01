'use strict';
// Journal: writing box, Journal tab, live formatting, undo, rich editor (Crepe).

// ─── Journal ─────────────────────────────────────────────────────────────────

function parseTags(text) {
  const matches = (text || '').match(/#[a-zA-Z][a-zA-Z0-9_]*/g) || [];
  return [...new Set(matches.map(t => t.slice(1).toLowerCase()))];
}

// Returns the entry straight away (the Firestore write finishes in the background)
function saveJournalEntry({ text, type, sessionId = null, startedAt = null, endedAt = null, isTodo = false, todoCompleted = false, date = todayStr(), prompt = null, promptCat = null, list = 'today', when = null, pri = false }) {
  if (!text) return;
  if (when) date = when.date;
  const now = date > todayStr() ? whStamp(when) : Date.now();
  const tags = parseTags(text);
  const entry = { text, type, sessionId, date, tags, resolved: false,
    startedAt: startedAt ?? null, endedAt: endedAt ?? null,
    isTodo, todoCompleted, ...(pri && isTodo ? { pri: true } : {}), ...(prompt ? { prompt, promptCat } : {}), ...(list === 'today' ? {} : { later: true, learn: list === 'learn' }),
    ...(when ? { at: when.at, until: when.until, repeat: when.repeat, ...(when.repeat ? { repId: crypto.randomUUID(), repN: 0 } : {}) } : {}) };
  if (!uid || !db) return;
  gaEvent('journal_entry_saved', { type, todo: isTodo, prompt: !!prompt });
  // Shown straight away; a Firestore entry gets its id (needed to edit or delete it) once the write lands
  const local = { ...entry, id: '', ts: now };
  if (date > todayStr()) upTodos.push(local);
  else if (date === todayStr()) journalEntries.unshift(local);
  if (jrAll && date <= todayStr()) jrAll.unshift(local);
  renderJournalEntries(); renderJournalTab();
  (async () => {
    try {
      const fsEntry = { ...entry, timestamp: Timestamp.fromDate(new Date(now)) };
      if (startedAt) fsEntry.startedAt = Timestamp.fromDate(new Date(startedAt));
      if (endedAt)   fsEntry.endedAt   = Timestamp.fromDate(new Date(endedAt));
      const ref = await addDoc(collection(db, 'users', uid, 'journal'), fsEntry);
      local.id = ref.id;
      if (local.cancelled) { removeJournalEntryFromStore(ref.id); return; }   // undone before the write landed
      renderJournalEntries(); renderJournalTab();
    } catch (err) { showError('Couldn’t save the note: ' + err.message); }
  })();
  return local;
}

// A to-do for a later day is dated that day, so it simply turns up in Today when the day comes (at its time, or first thing)
const whStamp = v => whDay(v.date).setHours(0, v.at ? whMins(v.at) : 0, 0, 0);

function journalFromDoc(d) {
  const data = d.data();
  return { id: d.id, ...data,
    ts: data.timestamp?.toMillis?.() ?? 0,
    startedAt: data.startedAt?.toMillis?.() ?? null,
    endedAt:   data.endedAt?.toMillis?.()   ?? null,
  };
}

// The three lists as the database has them; js/refresh.js reads them again later
const jrCol = () => collection(db, 'users', uid, 'journal');
const jrFetchToday = async day => (await getDocs(query(jrCol(), where('date', '==', day)))).docs.map(journalFromDoc).filter(isNoteEntry).sort((a, b) => b.ts - a.ts);
const jrFetchOpen = async () => (await getDocs(query(jrCol(), where('isTodo', '==', true), where('todoCompleted', '==', false)))).docs.map(journalFromDoc);
const jrFetchIdeas = async day => (await getDocs(query(jrCol(), where('type', '==', 'idea')))).docs.map(journalFromDoc).filter(e => e.date < day && !e.letGo);

// Today's entries for the Timer screen. Runs on sign-in, so it also drops the Journal tab's copy.
async function loadJournalEntries() {
  jrAll = null;
  loadShutdowns();
  loadMeetings();
  if ($('panel-journal').classList.contains('active')) loadJournalAll();
  const today = todayStr();
  const isCarry = e => e.isTodo && !e.todoCompleted && e.date < today;
  if (!uid || !db) return;
  tpWait();
  const began = Date.now();
  const [notes, open, ideas] = await Promise.allSettled([jrFetchToday(today), jrFetchOpen(), jrFetchIdeas(today)]);
  [notes, open, ideas].forEach(r => { if (r.reason) console.error('loadJournalEntries:', r.reason); });
  // What was written here while this was loading stays
  if (notes.value) journalEntries = [...journalEntries.filter(e => (!e.id || e.ts >= began) && !notes.value.some(x => x.id === e.id)), ...notes.value];
  if (open.value) {
    carryTodos = open.value.filter(isCarry).sort((a, b) => a.ts - b.ts);
    upTodos = [...upTodos.filter(e => !e.id), ...open.value.filter(e => e.date > today)];
  }
  if (ideas.value) ideaNotes = ideas.value;
  if (tpLoad === 'ok' || (notes.value && open.value)) tpLoaded(); else tpFailed();
  renderJournalTab();
}

function journalNavLabelFor(v) {
  if (v === 'today' || v === todayStr()) return 'Today';
  if (v === 'all') return 'All';
  const d = new Date(v + 'T00:00:00');
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  if (v === dateStr(yesterday)) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Panel beside the clock: open to-dos (with ones left from earlier days), the current pomodoro, a link to the Journal tab
const TP_TODO_MAX = 8;
// A to-do left from an earlier day (one planned for today at shutdown,
// or that repeats, counts as today's)
const tpIsOld = e => e.date < todayStr() && !e.repeat && !(e.plannedFor && e.plannedFor <= todayStr());

// Steps inside a to-do: the checklist lines of its text ("- [ ] step", "  - [x] step", also inside a quote: "> - [ ] step"); the other lines are its name
const TODO_STEP_RE = /^(?:>\s?)*(\s*)[-*•]\s+\[([ xX])\]\s+(.*)$/;
// The rich editor writes an empty line as "<br />", also inside a quote ("> <br />"): read it as an empty line
const BR_LINE = /^((?:\s*>)*)\s*<br \/>\s*$/;
const unBr = l => l.replace(BR_LINE, (_, q) => q.trim());
function todoSteps(text) {
  return (text || '').split('\n').map((l, i) => {
    const m = l.match(TODO_STEP_RE);
    return m && { i, lv: Math.min(1, Math.floor(m[1].replace(/\t/g, '  ').length / 2)), done: m[2] !== ' ', text: m[3] };
  }).filter(Boolean);
}
function todoName(text) {
  const name = (text || '').split('\n').filter(l => !TODO_STEP_RE.test(l)).join('\n').replace(/(\n>\s*)+$/, '').trim();
  return name || text;
}
// The panel folds steps only under a name; a to-do that is all checklist shows as written
const tpSteps = e => todoName(e.text) === e.text ? [] : todoSteps(e.text);
// The rich editor saves a pasted link as <https://…>: the brackets are never shown
const unAngle = s => (s || '').replace(/<(https?:\/\/[^\s<>]+)>/g, '$1');
// Words without Markdown, for the task field
const mdPlain = s => unAngle(s).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^\s*([-*•]|\d+[.)]|#{1,6}|>)\s+/, '').replace(/^\[[ xX]\]\s+/, '').replace(/[*_`]/g, '').trim();
const todoTitle = text => mdPlain((todoName(text) || '').split('\n').find(l => l.trim()) || '');

// Which to-dos have their steps opened in the panel (kept on this device)
const TP_OPEN_KEY = 'dwt_tp_open';
const tpOpen = new Set(JSON.parse(localStorage.getItem(TP_OPEN_KEY) || '[]'));
function tpToggleOpen(id) {
  if (!tpOpen.delete(id)) tpOpen.add(id);
  localStorage.setItem(TP_OPEN_KEY, JSON.stringify([...tpOpen].slice(-50)));
  renderJournalEntries();
}
const TP_PLAY_SVG = '<svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 1.5v7l6-3.5z" fill="currentColor"/></svg>';
const TP_MOVE_SVG = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h9.5M9 4.5L12.5 8 9 11.5"/></svg>';
const TP_PEN_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 14h11M4.5 11V8.5L10 2.500l3 2.700-5.500 5.800z"/></svg>';
const TP_CHEV_SVG = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>';

// Folded: a thin progress bar and the next two open steps. Opened: every step, then "+ Add a step".
function tpStepsHtml(e) {
  const steps = tpSteps(e);
  if (!steps.length || e.todoCompleted) return '';
  const left = steps.filter(x => !x.done), nDone = steps.length - left.length;
  const open = tpOpen.has(e.id);
  const list = open ? steps : left.slice(0, 2);
  const more = open ? '' : [left.length > 2 ? `+ ${left.length - 2} more` : '', nDone ? `${nDone} done` : ''].filter(Boolean).join(' · ');
  return `<div class="tp-steps">
    <div class="tp-bar" role="img" aria-label="${nDone} of ${steps.length} steps done"><i style="width:${Math.round(nDone / steps.length * 100)}%"></i></div>
    ${list.map(x => `<div class="tp-step${x.done ? ' done' : ''}" style="--lv:${x.lv}" data-line="${x.i}">
      <label><input type="checkbox" class="journal-entry-check tp-step-check" ${x.done ? 'checked' : ''} /><span class="tp-step-t">${jrRichText(x.text)}</span></label>
      ${x.done ? '' : `<button class="tp-go" data-go aria-label="Start a session on this step">${TP_PLAY_SVG}</button>`}</div>`).join('')}
    ${more ? `<button class="tp-steps-more" data-fold>${more}</button>` : ''}
    ${open ? '<button class="tp-steps-more" data-addstep>+ Add a step</button>' : ''}
  </div>`;
}
function tpActsHtml(e) {
  const hasSteps = tpSteps(e).length > 0, open = tpOpen.has(e.id);
  return `<span class="tp-acts">${hasSteps && e.isTodo ? `<button class="tp-fold${open ? ' open' : ''}" data-fold aria-expanded="${open}" aria-label="${open ? 'Fold the steps' : 'Show every step'}">${TP_CHEV_SVG}</button>` : ''}`
    + `<span class="tp-float">${e.isTodo ? `<button class="tp-go" data-go aria-label="Start a session on this">${TP_PLAY_SVG}</button><button class="tp-go tp-pen" data-pri aria-pressed="${!!e.pri}" aria-label="Priority" title="${e.pri ? 'Remove priority' : 'Make it a priority'}">${TP_PEN_SVG}</button>` : ''}`
    + `<button class="tp-go tp-mv" data-mv aria-expanded="${tpMoving === e.id}" aria-label="Move to another list" title="Move">${TP_MOVE_SVG}</button></span>${tpMoveHtml(e)}</span>`;
}

// ─── Today / Learn & Free / Ideas / Someday ───
// Ideas are the journal's Idea entries; Someday is a to-do with `later` set, Learn one with `later` and `learn`. Moving changes the entry itself, so it is only ever in one list.
const TP_TABS = { today: 'Today', learn: 'Learn & Free', ideas: 'Ideas', someday: 'Someday' };
const TP_ADD = { today: '+ Add a to-do', learn: '+ Add to Learn & Free', ideas: '+ Add an idea', someday: '+ Add to Someday' };
const TP_EMPTY = { today: 'Nothing to do yet.', learn: 'Nothing here yet. Good for things to learn, read or watch when you have time.', ideas: 'No ideas yet. Anything you save as an Idea shows here.', someday: 'Nothing parked here. Good for things you might do, with no date.' };
let tpTab = 'today', tpMoving = null;   // tpMoving: the row whose move menu is open
const tpListOf = e => !e.isTodo ? 'ideas' : !e.later ? 'today' : e.learn ? 'learn' : 'someday';
const tpTabNow = () => isQuiet() && tpTab === 'ideas' ? 'today' : tpTab;   // ideas are journal entries: hidden with the journal
// Order by hand. Learn, Ideas and Someday: newest first, and `order` is a place on that same scale, so new ones still come on top.
// Today: `order` is a rank; ranked ones come first, then today's others, then older ones by day.
const tpKey = e => e.order ?? -e.ts;
const tpIdeas = () => [...journalEntries, ...ideaNotes.filter(e => !journalEntries.some(x => x.id === e.id))]
  .filter(e => e.type === 'idea' && !e.isTodo && !e.letGo).sort((a, b) => tpKey(a) - tpKey(b));

// Priority to-dos (`pri`) come first in their list; the order inside each half stays
const tpPriFirst = list => [...list.filter(e => e.pri), ...list.filter(e => !e.pri)];

// A tab's open items in the order they show
function tpOpenList(tab) {
  if (tab === 'ideas') return tpIdeas();
  const open = [...carryTodos, ...[...journalEntries].sort((a, b) => a.ts - b.ts)].filter(e => e.isTodo && !e.todoCompleted && tpListOf(e) === tab);
  return tab === 'today' ? tpTodayOrder(open) : tpPriFirst(open.sort((a, b) => tpKey(a) - tpKey(b)));
}
function tpTodayOrder(open) {
  const rest = open.filter(e => e.order == null);
  return tpPriFirst([...open.filter(e => e.order != null).sort((a, b) => a.order - b.order), ...rest.filter(e => !tpIsOld(e)),
    ...rest.filter(tpIsOld).sort((a, b) => b.date.localeCompare(a.date) || a.ts - b.ts)]);
}
// Puts an item right after another one (null: first) and saves only the places that changed
function tpReorder(id, afterId) {
  const tab = tpTabNow(), all = tpOpenList(tab), item = all.find(e => e.id === id), list = all.filter(e => !e.pri === !item?.pri);   // priority to-dos and the others are ordered apart
  const rest = list.filter(e => e !== item), after = all.find(e => e.id === afterId);
  const at = !after || (after.pri && !item?.pri) ? 0 : !after.pri && item?.pri ? rest.length : rest.indexOf(after) + 1;
  if (item && at !== list.indexOf(item)) {
    const next = [...rest.slice(0, at), item, ...rest.slice(at)];
    const a = at && tpKey(rest[at - 1]), b = at < rest.length && tpKey(rest[at]);
    const mid = !at ? b - 1000 : at === rest.length ? a + 1000 : (a + b) / 2;
    if (tab === 'today') {   // everything above the drop is ranked too, so it stays where you see it
      const last = Math.max(at, next.findLastIndex(e => e.order != null));
      next.slice(0, last + 1).forEach((e, i) => { if (e.order !== i) patchJournalEntry(e, { order: i }); });
    } else if ((!at || mid > a) && (at === rest.length || mid < b)) patchJournalEntry(item, { order: mid });
    else { const top = tpKey(next[0]); next.forEach((e, i) => patchJournalEntry(e, { order: top + i * 1000 })); }   // no room left between the two
  }
  renderJournalEntries();
}

// Drag by the grip (mouse or finger), or arrow keys on it. The dragged row stays put in the page and its neighbours hop over it, so a finger never loses it.
let tpDragging = false;
const TP_GRIP = '<button class="tp-grip" data-grip aria-label="Reorder: drag, or use the up and down arrow keys" title="Drag to reorder"><svg width="8" height="14" viewBox="0 0 8 14" fill="currentColor" aria-hidden="true"><circle cx="2" cy="2" r="1.2"/><circle cx="6" cy="2" r="1.2"/><circle cx="2" cy="7" r="1.2"/><circle cx="6" cy="7" r="1.2"/><circle cx="2" cy="12" r="1.2"/><circle cx="6" cy="12" r="1.2"/></svg></button>';
const tpGripRows = () => [...$('tpTodos').querySelectorAll('.jr-entry[data-id]:not([data-id=""]):has(> .tp-grip)')];
$('tpTodos').addEventListener('pointerdown', e => {
  const row = e.target.closest('[data-grip]')?.closest('.jr-entry');
  if (!row?.dataset.id || e.button || tpDragging) return;
  e.preventDefault();
  tpMoveClose();
  const grab = e.clientY - row.getBoundingClientRect().top;
  tpDragging = true;
  row.classList.add('dragging');
  const move = ev => {
    if (ev.pointerId !== e.pointerId) return;
    const rows = tpGripRows(), i = rows.indexOf(row), mid = r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; };
    for (let k = i - 1; k >= 0 && ev.clientY < mid(rows[k]); k--) row.after(rows[k]);
    for (let k = i + 1; k < rows.length && ev.clientY > mid(rows[k]); k++) row.before(rows[k]);
    row.style.transform = '';
    row.style.transform = `translateY(${ev.clientY - grab - row.getBoundingClientRect().top}px)`;
  };
  const end = ev => {
    if (ev.pointerId !== undefined && ev.pointerId !== e.pointerId) return;
    if (ev.type === 'keydown' && ev.key !== 'Escape') return;
    if (ev.type === 'keydown') ev.stopPropagation();
    window.removeEventListener('pointermove', move);
    ['pointerup', 'pointercancel'].forEach(t => window.removeEventListener(t, end));
    window.removeEventListener('keydown', end, true);
    tpDragging = false;
    const rows = tpGripRows();
    if (ev.type === 'pointerup') tpReorder(row.dataset.id, rows[rows.indexOf(row) - 1]?.dataset.id || null);
    else renderJournalEntries();
  };
  window.addEventListener('pointermove', move);
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, end));
  window.addEventListener('keydown', end, true);
});
$('tpTodos').addEventListener('keydown', e => {
  const row = e.target.closest('[data-grip]')?.closest('.jr-entry'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!row?.dataset.id || !d) return;
  e.preventDefault();
  const ids = tpGripRows().map(r => r.dataset.id), id = row.dataset.id, i = ids.indexOf(id);
  if (!ids[i + d]) return;
  tpReorder(id, d > 0 ? ids[i + 1] : ids[i - 2] || null);
  tpGripRows().find(r => r.dataset.id === id)?.querySelector('[data-grip]').focus();
});

function tpMoveHtml(e) {
  if (!e.id || tpMoving !== e.id) return '';
  const here = tpTabNow();
  const later = e.date > todayStr();   // under Coming up
  return `<div class="tp-move">${e.isTodo ? `<button data-when>When…</button>${e.repeat ? '<button data-skip>Skip this one</button>' : ''}` : ''}${Object.entries(TP_TABS).filter(([k]) => (k !== here || later) && !(k === 'ideas' && isQuiet()))
    .map(([k, l]) => `<button data-move="${k}">${l}</button>`).join('')}${here === 'today' ? '' : '<button class="q" data-move="letgo">Let go</button>'}</div>`;
}
// Closes the menu without redrawing the list, so a click elsewhere still lands
function tpMoveClose() {
  if (!tpMoving) return;
  tpMoving = null;
  $('tpTodos').querySelector('.tp-move')?.remove();
  $('tpTodos').querySelector('[data-mv][aria-expanded=true]')?.setAttribute('aria-expanded', 'false');
}
document.addEventListener('click', e => { if (!e.target.closest('.tp-move, [data-mv]')) tpMoveClose(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !tpMoving) return;
  e.stopPropagation();
  const b = $('tpTodos').querySelector('[data-mv][aria-expanded=true]');
  tpMoveClose(); b?.focus();
}, true);

function tpIdeaHtml(e) {
  return `<div class="jr-entry opens" data-id="${e.id || ''}" data-date="${e.date}" style="--tc:var(--c-idea)">
    ${TP_GRIP}<span class="tp-idea">${jrIcon('idea')}</span>
    <div class="jr-body">
      <div class="jr-text">${jrRichText(e.text)}</div>
      <div class="jr-meta">${escHtml(jrDayLabel(e.date).replace(/^\w+, /, ''))}</div>
    </div>
    ${tpActsHtml(e)}
    <button class="journal-entry-del jr-del" aria-label="Delete entry">×</button>
  </div>`;
}

// An entry whose day or kind changed goes to the list the panel reads it from: a later day, today, or left from an earlier one
function holdEntry(id) {
  const e = jrFind(id), today = todayStr();
  if (!e) return;
  const has = l => l.some(x => x.id === id), out = l => has(l) ? l.filter(x => x.id !== id) : l;
  if (e.date > today) {
    journalEntries = out(journalEntries); carryTodos = out(carryTodos);
    if (jrAll) jrAll = out(jrAll);
    if (!has(upTodos)) upTodos = [...upTodos, e];
    return;
  }
  upTodos = out(upTodos);
  if (jrAll && !has(jrAll)) jrAll = [...jrAll, e].sort((a, b) => b.ts - a.ts);
  if (e.date === today) {
    carryTodos = out(carryTodos);
    if (!has(journalEntries)) journalEntries = [...journalEntries, e].sort((a, b) => b.ts - a.ts);
    return;
  }
  journalEntries = out(journalEntries);
  if (e.isTodo && !e.todoCompleted && !carryTodos.some(c => c.id === id)) carryTodos = [...carryTodos, e].sort((a, b) => a.ts - b.ts);
  if (e.type === 'idea' && !e.isTodo && !ideaNotes.some(c => c.id === id)) ideaNotes = [...ideaNotes, e];
}
// No time and no repeat: the other lists are for things without a day
const WHEN_OFF = { at: null, until: null, repeat: null, repId: null, repN: null };
const whenOf = e => ({ date: e.date, at: e.at ?? null, until: e.until ?? null, repeat: e.repeat ?? null, repId: e.repId ?? null, repN: e.repN ?? null });
const tpPatchFor = (e, to) => to === 'letgo' ? (e.isTodo ? { todoCompleted: true, letGo: true } : { letGo: true })
  : { type: to === 'ideas' ? 'idea' : 'todo', isTodo: to !== 'ideas', todoCompleted: false, letGo: false, later: to === 'someday' || to === 'learn', learn: to === 'learn', order: null, ...(e.pri && to === 'ideas' ? { pri: false } : {}), plannedFor: to === 'today' ? todayStr() : null,
    ...(to === 'today' ? {} : WHEN_OFF), ...(e.date > todayStr() ? { date: todayStr() } : {}) };
function tpMove(id, to) {
  const e = jrFind(id);
  if (!e) return;
  const before = { ...whenOf(e), type: e.type, isTodo: !!e.isTodo, todoCompleted: !!e.todoCompleted, letGo: !!e.letGo, later: !!e.later, learn: !!e.learn, plannedFor: e.plannedFor ?? null, order: e.order ?? null, ...(e.pri ? { pri: true } : {}) };
  const set = patch => { patchJournalEntry(jrFind(id) || e, patch); holdEntry(id); renderJournalEntries(); renderJournalTab(); };
  const name = todoTitle(e.text), short = name.length > 40 ? name.slice(0, 40) + '…' : name;
  tpMoving = null;
  set(tpPatchFor(e, to));
  gaEvent('todo_moved', { to });
  showUndo(to === 'letgo' ? `Let go of “${short}”` : `Moved “${short}” to ${TP_TABS[to]}`, () => set(before));
}

// When… in the arrow menu: a day, a time, a repeat. It is a dated to-do then, so it leaves Someday or Learn & Free.
const tpShort = e => { const n = todoTitle(e.text); return n.length > 40 ? n.slice(0, 40) + '…' : n; };
function tpPatchUndo(id, patch, text) {
  const e = jrFind(id), before = { ...whenOf(e), later: !!e.later, learn: !!e.learn, plannedFor: e.plannedFor ?? null, order: e.order ?? null };
  const set = p => { patchJournalEntry(jrFind(id) || e, p); holdEntry(id); renderJournalEntries(); renderJournalTab(); };
  tpMoving = null;
  set(patch);
  showUndo(text, () => set(before));
}
// The pen on a row: marks the to-do as a priority, or takes the mark off. A fourth one in Today is allowed, with a word about it
function tpPri(id) {
  const e = jrFind(id), on = !e.pri, n = tpOpenList('today').filter(x => x.pri).length, today = tpListOf(e) === 'today' && e.date <= todayStr();
  const set = pri => { patchJournalEntry(jrFind(id) || e, { pri }); renderJournalEntries(); };
  set(on);
  gaEvent('todo_priority', { on });
  if (on && today && n >= 3) showUndo(`You already had ${n} priorities. Is this one for today?`, () => set(false));
}
function tpWhen(id) {
  const e = jrFind(id);
  tpMoveClose();
  openWhen({ title: tpShort(e), value: whenOf(e), onSave: v => {
    if (!jrFind(id)) return;
    tpPatchUndo(id, { ...v, repId: v.repeat ? e.repId || crypto.randomUUID() : null, repN: v.repeat ? e.repN || 0 : null, later: false, learn: false, plannedFor: null, ...(v.date === e.date ? {} : { order: null }) }, `“${tpShort(e)}”: ${whShort(v)}`);
    gaEvent('todo_when', { repeat: v.repeat?.kind || 'none', time: !!v.at });
  } });
}
// Skips this time of a repeating to-do: the same one, on its next day
const tpSkipPatch = e => ({ date: whNext(e.repeat, e.date > todayStr() ? e.date : todayStr()), plannedFor: null, order: null });
function tpSkip(id) {
  const e = jrFind(id), patch = tpSkipPatch(e);
  tpPatchUndo(id, patch, `Skipped. Next: ${whDateLabel(patch.date)}`);
}

// Ticking a repeating to-do makes the next one (whFollow); unticking takes it back. Writes go one after another, so a quick Undo can't be overtaken.
let _repWrites = Promise.resolve();
function todoRepeat(e, done) {
  const ref = id => doc(db, 'users', uid, 'journal', id), later = f => { _repWrites = _repWrites.then(f).catch(err => showError('Couldn’t save the next to-do: ' + err.message)); };
  if (!done) {
    const next = jrFind(`${e.repId}-${(e.repN || 0) + 1}`);
    if (!next || next.todoCompleted) { patchJournalEntry(e, WHEN_OFF); return; }   // the ones after it carry on without this one
    dropJournalEntry(next.id);
    if (uid && db) later(() => deleteDoc(ref(next.id)));
    return;
  }
  const { id, ...f } = whFollow(e, todayStr());
  const next = { ...f, type: 'todo', isTodo: true, todoCompleted: false, ...(e.pri ? { pri: true } : {}), tags: e.tags || [], resolved: false, sessionId: null, startedAt: null, endedAt: null };
  const ts = whStamp(next);
  upTodos = [...upTodos.filter(x => x.id !== id), { ...next, id, ts }];
  if (uid && db) later(async () => {
    const was = await getDoc(ref(id)).catch(() => null);
    if (was?.exists() && was.data().todoCompleted) { dropJournalEntry(id); return; }   // ticked on another device long ago
    return void setDoc(ref(id), { ...next, timestamp: Timestamp.fromMillis(ts) }).catch(err => showError('Couldn’t save the next to-do: ' + err.message));
  });
  showUndo(`Done. Next: ${whDateLabel(next.date)}`, () => toggleTodoComplete(e.id, false));
}

// ▶ puts the to-do (or "to-do · step") in the task field, ready for START
function tpStartOn(id, line) {
  const e = jrFind(id);
  if (!e) return;
  const step = line != null && todoSteps(e.text).find(x => x.i === +line);
  labelInput.value = step ? `${todoTitle(e.text)} · ${mdPlain(step.text)}` : todoTitle(e.text);
  labelInput.focus();
}

// Ticks a step in the to-do's text; the last step ticks the to-do too (with Undo)
async function setTodoStep(id, line, done) {
  const e = jrFind(id);
  const lines = (e?.text || '').split('\n');
  if (!e || !TODO_STEP_RE.test(lines[line] || '')) return;
  lines[line] = lines[line].replace(/\[[ xX]\]/, done ? '[x]' : '[ ]');
  const text = lines.join('\n');
  jrLists().forEach(list => list.forEach(x => { if (x.id === id) x.text = text; }));
  if (done && !e.todoCompleted && todoSteps(text).every(x => x.done)) {
    const name = todoTitle(text);
    toggleTodoComplete(id, true);
    showUndo(`All steps done · ticked “${name.length > 40 ? name.slice(0, 40) + '…' : name}”`, () => { toggleTodoComplete(id, false); setTodoStep(id, line, false); });
  } else { renderJournalEntries(); renderJournalTab(); }
  if (!uid || !db) return;
  try { await updateDoc(doc(db, 'users', uid, 'journal', id), { text }); }
  catch (err) { showError('Couldn’t save the step: ' + err.message); }
}
// Coming up: to-dos and meetings for later days, folded at the end of Today
let tpUpOpen = false;
function tpUpHtml() {
  const list = [...upTodos.filter(e => e.isTodo && !e.todoCompleted).map(e => ({ on: e.date, at: e.at, e })), ...mtUpcoming().map(m => ({ on: m.on, at: m.at, m }))]
    .sort((a, b) => a.on.localeCompare(b.on) || (a.at || '').localeCompare(b.at || ''));
  if (!list.length) return '';
  return `<button class="tp-upfold${tpUpOpen ? ' open' : ''}" data-up aria-expanded="${tpUpOpen}">${TP_CHEV_SVG}${list.length} coming up</button>`
    + (tpUpOpen ? list.map(x => x.m ? mtUpHtml(x.m) : `<div class="jr-entry tp-up${x.e.pri ? ' tp-pri' : ''}" data-id="${x.e.id || ''}" data-date="${x.e.date}">
      <div class="jr-body"><div class="jr-text">${jrRichText(todoName(x.e.text), '', x.e.pri)}</div>${whMeta(x.e) ? `<div class="jr-meta">${whMeta(x.e)}</div>` : ''}</div>
      <em>${whDateLabel(x.e.date)}</em>${tpActsHtml({ ...x.e, text: todoName(x.e.text) })}
      <button class="journal-entry-del jr-del" aria-label="Delete entry">×</button></div>`).join('') : '');
}
let tpAll = false;   // "Show all" opened the rest here (every tab but Today, and Today when the journal is hidden)
function renderJournalEntries() {
  renderShutdownState();
  renderMeets();
  if (tpLoad !== 'ok') tpDrawWait();
  else if (tpDrawList()) tpKeep();
  else return;
  renderTpNow();
  const notes = journalEntries.filter(e => !e.isTodo && e.type !== 'pre').length;   // not the task name START saves
  $('journalOpenLink').textContent = notes ? `Open journal · ${notes} note${notes === 1 ? '' : 's'} today →` : 'Open journal →';
}

// The open tab's rows and the numbers on the tabs. False: left as it was
function tpDrawList() {
  const today = journalEntries.filter(e => e.isTodo).sort((a, b) => a.ts - b.ts);
  const carried = carryTodos.filter(e => e.isTodo);
  const open = tpOpenList('today'), tab = tpTabNow(), list = tpOpenList(tab);
  const done = [...carried, ...today].filter(e => e.todoCompleted && !e.letGo && tpListOf(e) === tab);
  // Ranked by hand and today's to-dos first; older ones under one date line per day, newest day first
  const all = isQuiet() && tpAll, byDay = e => !e.pri && e.order == null && tpIsOld(e);
  const shown = open.slice(0, all ? Infinity : TP_TODO_MAX);
  if ($('journalSection').querySelector('.jr-edit') || tpDragging) return false;   // don't wipe an edit or a drag in progress
  $('tpTabs').querySelectorAll('button').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.tp === tab);
    b.lastElementChild.textContent = tpOpenList(b.dataset.tp).length || '';
  });
  $('tpAddTodo').textContent = TP_ADD[tab];
  const row = e => jrRowHtml(e, { compact: true });
  let day = null;
  if (tab !== 'today') {
    $('tpTodos').innerHTML = (tpAll ? list : list.slice(0, TP_TODO_MAX)).map(tab === 'ideas' ? tpIdeaHtml : row).join('')
      + done.map(row).join('')
      + (!tpAll && list.length > TP_TODO_MAX ? `<button class="tp-more" data-more>Show all ${list.length}</button>` : '')
      + (list.length || done.length ? '' : `<div class="tp-empty">${TP_EMPTY[tab]}</div>`);
  } else $('tpTodos').innerHTML = shown.filter(e => !byDay(e)).map(row).join('') + done.map(row).join('')
    + shown.filter(byDay).map(e => (e.date !== day ? `<div class="tp-day">${escHtml(jrDayLabel(day = e.date).replace(/^\w+, /, ''))}</div>` : '') + row(e)).join('')
    + (all ? '' : open.length > shown.length ? `<button class="tp-more" data-more>Show all ${open.length} →</button>` : '')
    + (open.length || done.length ? '' : `<div class="tp-empty">${TP_EMPTY.today}</div>`)
    + tpUpHtml();
  return true;
}

// While the timer runs: what's being worked on and everything written since it started.
// When idle: only the "Next up" from the last session, if one was set.
function renderTpNow() {
  const el = $('tpNow');
  const sec = $('journalSection');
  const live = timerState !== 'idle' && timerStartedAt;
  sec.classList.toggle('running', !!live);
  // the to-do started with ▶ (or by its name) says "now"
  const cur = live && labelInput.value.trim();
  $('tpTodos').querySelectorAll('.jr-entry[data-id]').forEach(r => {
    const t = cur && todoTitle(jrFind(r.dataset.id)?.text);
    r.classList.toggle('now', !!t && (cur === t || cur.startsWith(t + ' · ')));
  });
  wrRefreshCtx();
  if (el.querySelector('.jr-edit')) return;
  if (live) {
    const start = timerStartedAt.getTime();
    const icon = timerMode === 'pomodoro' ? '🍅' : '⏱';
    const label = labelInput.value.trim() || (timerMode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch');
    const mins = Math.floor(currentElapsed() / 60);
    const end = timerMode === 'pomodoro' && timerState === 'running' ? ` – ${jrClock(Date.now() + (pomodoroDuration - currentElapsed()) * 1000)}` : '';
    // the intention saved from the label at start would only repeat the title
    const notes = isQuiet() ? [] : journalEntries.filter(e => !e.isTodo && (e.ts || 0) >= start - 5000 && !(e.type === 'pre' && e.text === label))
      .sort((a, b) => a.ts - b.ts);
    el.className = 'tp-now';
    el.innerHTML = `<div class="tp-now-top"><span class="tp-now-title">${icon} ${escHtml(label)}</span>
      <span class="tp-now-meta" id="tpNowMeta">${jrClock(start)}${end} · ${timerState === 'paused' ? 'paused' : `${mins} min in`}</span></div>
      ${notes.length ? notes.map(e => jrRowHtml(e, { compact: true })).join('') : isQuiet() ? '' : `<div class="tp-now-sub">Notes you write now show up here.</div>`}`;
    el.hidden = false;
    return;
  }
  const nextUp = todaySessions[0]?.nextUp;
  if (!nextUp) { el.hidden = true; el.innerHTML = ''; return; }
  el.className = 'tp-now idle';
  el.innerHTML = `<div class="tp-now-sub">Next up: <b>${escHtml(nextUp)}</b></div>
      <button class="tp-now-start" data-next="${escHtml(nextUp)}">Start this →</button>`;
  el.hidden = false;
}

// Takes an entry off screen; returns what was removed so it can be put back
function dropJournalEntry(id) {
  const gone = { j: journalEntries.find(e => e.id === id), a: jrAll?.find(e => e.id === id), c: carryTodos.find(e => e.id === id), i: ideaNotes.find(e => e.id === id), u: upTodos.find(e => e.id === id) };
  const keep = e => e.id !== id && !e.cancelled;
  journalEntries = journalEntries.filter(keep);
  carryTodos = carryTodos.filter(keep);
  ideaNotes = ideaNotes.filter(keep);
  upTodos = upTodos.filter(keep);
  if (jrAll) jrAll = jrAll.filter(keep);
  renderJournalEntries(); renderJournalTab();
  return gone;
}

function restoreJournalEntry(gone) {
  const newest = (a, b) => b.ts - a.ts;
  if (gone.j) journalEntries = [...journalEntries, gone.j].sort(newest);
  if (gone.a && jrAll) jrAll = [...jrAll, gone.a].sort(newest);
  if (gone.c) carryTodos = [...carryTodos, gone.c].sort((a, b) => a.ts - b.ts);
  if (gone.i) ideaNotes = [...ideaNotes, gone.i];
  if (gone.u) upTodos = [...upTodos, gone.u];
  renderJournalEntries(); renderJournalTab();
}

// Delete waits for the Undo toast to go away before touching storage
function deleteJournalEntry(id) {
  const entry = jrFind(id);
  if (!entry) return;
  const gone = dropJournalEntry(id);
  const words = entry.text.replace(/\s+/g, ' ').trim();
  showUndo(`Deleted “${words.length > 40 ? words.slice(0, 40) + '…' : words}”${entry.isTodo && entry.repeat && !entry.todoCompleted ? ', and its repeats' : ''}`,
    () => restoreJournalEntry(gone),
    () => removeJournalEntryFromStore(id));
}

async function removeJournalEntryFromStore(id) {
  if (!uid || !db) return;
  try { await deleteDoc(doc(db, 'users', uid, 'journal', id)); } catch (err) { showError('Couldn’t delete the note: ' + err.message); }
}

$('tpTodos').addEventListener('click', e => {
  if (e.target.closest('[data-more]') && (isQuiet() || tpTab !== 'today')) { tpAll = true; renderJournalEntries(); return; }
  if (e.target.closest('[data-more]')) { jrFilter = 'todo'; jrQuery = ''; $('jrSearch').value = ''; showJournalDay(todayStr()); jrGo(1, true); return; }
  if (e.target.closest('[data-up]')) { tpUpOpen = !tpUpOpen; renderJournalEntries(); return; }
  const row = e.target.closest('.jr-entry'), id = row?.dataset.id;
  if (id && e.target.closest('[data-when]')) { tpWhen(id); return; }
  if (id && e.target.closest('[data-pri]')) {
    tpPri(id);
    if (!e.detail) $('tpTodos').querySelector(`.jr-entry[data-id="${id}"] [data-pri]`)?.focus();   // by keyboard: stay on the pen
    return;
  }
  if (id && e.target.closest('[data-skip]')) { tpSkip(id); return; }
  if (id && e.target.closest('[data-fold]')) { tpToggleOpen(id); return; }
  if (id && e.target.closest('[data-go]')) { tpStartOn(id, e.target.closest('.tp-step')?.dataset.line); return; }
  if (id && e.target.closest('[data-addstep]')) { jrStartEdit(row, id, { addStep: true }); return; }
  if (id && e.target.closest('[data-mv]')) { tpMoving = tpMoving === id ? null : id; renderJournalEntries(); $('tpTodos').querySelector('.tp-move')?.scrollIntoView({ block: 'nearest' }); return; }
  if (id && e.target.closest('[data-move]')) { tpMove(id, e.target.closest('[data-move]').dataset.move); return; }
  if (e.target.closest('.tp-steps, .tp-move, [data-grip]')) return;
  jrEntryClick(e, false);
});
$('tpTodos').addEventListener('change', e => {
  if (!e.target.classList.contains('tp-step-check')) return;
  const id = e.target.closest('.jr-entry')?.dataset.id;
  if (id) setTodoStep(id, +e.target.closest('.tp-step').dataset.line, e.target.checked);
});
$('tpNow').addEventListener('click', e => {
  const b = e.target.closest('.tp-now-start');
  if (b) { labelInput.value = b.dataset.next; labelInput.focus(); return; }
  jrEntryClick(e, false);
});
$('tpAddTodo').addEventListener('click', () => {
  tpWriter.open(tpTabNow() === 'ideas' ? 'idea' : 'todo');
  tpWriter.list = tpTabNow();
});
$('tpTabs').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  tpTab = b.dataset.tp; tpAll = false; tpMoving = null;
  renderJournalEntries();
});

async function toggleTodoComplete(id, completed) {
  jrLists().forEach(list => list.forEach(e => { if (e.id === id) e.todoCompleted = completed; }));
  const e = jrFind(id);
  if (e?.repeat && e.repId) todoRepeat(e, completed);
  renderJournalEntries(); renderJournalTab();
  if (!uid || !db) return;
  try { await updateDoc(doc(db, 'users', uid, 'journal', id), { todoCompleted: completed }); }
  catch (err) { showError('Couldn’t save the to-do: ' + err.message); }
}

async function editJournalEntry(id, text, type, prompt) {
  const tags = parseTags(text);
  const isTodo = type === 'todo';
  const patch = { text, tags, type, isTodo, ...(prompt !== undefined ? { prompt: prompt?.q || null, promptCat: prompt?.c || null } : {}),
    ...(type === 'idea' ? { letGo: false } : {}), ...(!isTodo && jrFind(id)?.pri ? { pri: false } : {}),
    ...(!isTodo && jrFind(id)?.date > todayStr() ? { date: todayStr() } : {}),
    ...((jrFind(id)?.isTodo ? 'todo' : jrFind(id)?.type) !== type ? { order: null } : {}) };   // editing an idea that was let go brings it back
  jrLists().forEach(list => list.forEach(e => { if (e.id === id) Object.assign(e, patch); }));
  holdEntry(id);
  renderJournalEntries(); renderJournalTab();
  if (!uid || !db) return;
  try { await updateDoc(doc(db, 'users', uid, 'journal', id), patch); }
  catch { showError("Couldn't save the edit — try again"); }
}

// ─── Journal tab ─────────────────────────────────────────────────────────────
// Day pane (week strip, writing box, timeline with 🍅 dividers) and List & search pane.
// Phones swipe between them; wide screens show both side by side (CSS).
const JR_KIND = { quick: ['Note', 'var(--blue)'], idea: ['Idea', 'var(--c-idea)'], insight: ['Insight', 'var(--c-insight)'], learning: ['Learning', 'var(--c-learn)'], question: ['Question', 'var(--c-question)'],
  pre: ['Intention', 'var(--green)'], post: ['Reflection', 'var(--yellow)'], win: ['Win', 'var(--c-win)'], gratitude: ['Gratitude', 'var(--c-grat)'], diary: ['Diary', 'var(--c-diary)'], todo: ['To-do', 'var(--c-todo)'], meeting: ['Meeting', 'var(--c-meet)'] };
// One icon per type. No bulb: the bulb is the writing box's question button.
// Note: a page · Idea: a flask (something to try) · Insight: dots joined into a warm spark (connecting the dots, then it clicks) · Question: a question mark in a circle ·
// Learning: an open book · Intention: a target · Reflection: a clock turning back · Win: a trophy · Gratitude: a heart · Diary: a closed notebook with a ribbon bookmark · To-do: a ticked box · Meeting: a calendar page with one day marked
const JR_ICON = {
  quick: '<rect class="jr-ic-tint" x="3" y="1.8" width="10" height="12.4" rx="2"/><rect x="3" y="1.8" width="10" height="12.4" rx="2"/><path class="jr-ic-hl" d="M5.6 5.6h4.8M5.6 8.2h4.8M5.6 10.8h2.8"/>',
  idea: '<path class="jr-ic-tint" d="M4.4 10.2h7.2l1.1 2.4a1 1 0 0 1-.9 1.4H4.2a1 1 0 0 1-.9-1.4z"/><path d="M6 1.8h4M6.6 1.8v4L3.3 12.6A1 1 0 0 0 4.2 14h7.6a1 1 0 0 0 .9-1.4L9.4 5.8v-4"/><circle class="jr-ic-hi" cx="6.9" cy="12" r=".8"/><circle class="jr-ic-hi" cx="9.3" cy="11.5" r=".65"/><circle class="jr-ic-hi" cx="8.3" cy="8.5" r=".55"/>',
  insight: '<path d="M3 12.8 6.4 7.8 9.8 9.6" stroke-width="1.4"/><circle class="jr-ic-dot" cx="3" cy="12.8" r="1.5"/><circle class="jr-ic-dot" cx="6.4" cy="7.8" r="1.5"/><circle class="jr-ic-dot" cx="9.8" cy="9.6" r="1.5"/><path class="jr-ic-spark" d="M12.4 1.6 13.3 3.5 15.2 4.4 13.3 5.3 12.4 7.2 11.5 5.3 9.6 4.4 11.5 3.5z"/>',
  question: '<circle class="jr-ic-tint" cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="6.2"/><path class="jr-ic-hl" d="M6.2 6.4a1.9 1.9 0 1 1 2.7 1.7c-.6.3-.9.7-.9 1.3v.2M8 11.6v.1"/>',
  learning: '<path class="jr-ic-tint" d="M8 4.2C6.6 3.2 4.8 2.8 2.4 3v9.4c2.4-.2 4.2.2 5.6 1.2zM8 4.2c1.4-1 3.2-1.4 5.6-1.2v9.4c-2.4-.2-4.2.2-5.6 1.2z"/><path d="M8 4.2C6.6 3.2 4.8 2.8 2.4 3v9.4c2.4-.2 4.2.2 5.6 1.2 1.4-1 3.2-1.4 5.6-1.2V3c-2.4-.2-4.2.2-5.6 1.2zM8 4.2v9.4"/><path class="jr-ic-lines" d="M4.3 6h1.9M4.3 8.4h1.9M9.8 6h1.9M9.8 8.4h1.9"/>',
  pre: '<circle class="jr-ic-tint" cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="3.2"/><circle class="jr-ic-hf" cx="8" cy="8" r="1.3"/>',
  post: '<circle class="jr-ic-tint" cx="8.2" cy="8.6" r="5.2"/><path d="M2.6 8.5a5.5 5.5 0 1 0 1.8-4.6"/><path d="M2.4 2.2v3h3"/><path class="jr-ic-hl" d="M8 5.6v2.8l1.9 1.3"/>',
  win: '<path class="jr-ic-tint" d="M5 2.5h6V6a3 3 0 0 1-6 0z"/><path d="M5 2.5h6V6a3 3 0 0 1-6 0z"/><path d="M5 3.8H2.8v.7A2.3 2.3 0 0 0 5 6.8M11 3.8h2.2v.7A2.3 2.3 0 0 1 11 6.8M8 9v3M5.5 13.5h5"/><path class="jr-ic-hf" d="M8 3.8 8.5 4.8 9.5 5.3 8.5 5.8 8 6.8 7.5 5.8 6.5 5.3 7.5 4.8z"/>',
  gratitude: '<path class="jr-ic-tint" d="M8 13.4S2.3 10.2 2.3 6.1A2.9 2.9 0 0 1 8 4.8a2.9 2.9 0 0 1 5.7 1.3c0 4.1-5.7 7.3-5.7 7.3z"/><path d="M8 13.4S2.3 10.2 2.3 6.1A2.9 2.9 0 0 1 8 4.8a2.9 2.9 0 0 1 5.7 1.3c0 4.1-5.7 7.3-5.7 7.3z"/><path class="jr-ic-hl" d="M4.6 6.5a1.7 1.7 0 0 1 1.3-1.4"/>',
  diary: '<rect class="jr-ic-tint" x="3.2" y="1.8" width="9.8" height="12.4" rx="1.6"/><rect x="3.2" y="1.8" width="9.8" height="12.4" rx="1.6"/><path d="M5.8 1.8v12.4"/><path class="jr-ic-hf" d="M9.4 1.8h2.2v5.4l-1.1-1-1.1 1z"/>',
  meeting: '<rect class="jr-ic-tint" x="2.4" y="3.2" width="11.2" height="10.6" rx="2"/><rect x="2.4" y="3.2" width="11.2" height="10.6" rx="2"/><path d="M2.4 6.6h11.2M5.4 1.8v2.6M10.6 1.8v2.6"/><rect class="jr-ic-hf" x="8.2" y="8.6" width="3" height="3" rx=".8"/>',
  todo: '<rect class="jr-ic-tint" x="2.5" y="2.5" width="11" height="11" rx="2.6"/><rect x="2.5" y="2.5" width="11" height="11" rx="2.6"/><path class="jr-ic-hl" d="M5.4 8.2 7.2 10l3.4-3.7"/>',
};
const jrIcon = t => `<svg class="jr-ic" viewBox="0 0 16 16" aria-hidden="true">${JR_ICON[t] || JR_ICON.quick}</svg>`;
// What the pills offer, in Tab order: Note is no pill picked; Intention and Reflection have no pill (sessions, parking and shutdown save them)
const JR_PICK = Object.keys(JR_KIND).filter(k => k !== 'pre' && k !== 'post');
const jrKind = e => JR_KIND[e.isTodo ? 'todo' : e.type] || [e.type, 'var(--muted)'];
const jrList = () => jrAll || journalEntries;
const jrOffset = date => Math.round((new Date(todayStr() + 'T12:00:00') - new Date(date + 'T12:00:00')) / 864e5);
const jrDateAt = off => { const d = new Date(); d.setDate(d.getDate() - off); return dateStr(d); };
const jrClock = ms => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
const jrIsWide = () => window.matchMedia('(min-width: 800px)').matches;
const jrTsMs = v => v == null ? null : typeof v === 'number' ? v : v.toMillis ? v.toMillis() : v.seconds != null ? v.seconds * 1000 : null;
let jrFlash = null;

function jrDayLabel(date) {
  const off = jrOffset(date);
  if (off === 0) return 'Today';
  if (off === 1) return 'Yesterday';
  const d = new Date(date + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
}

// Shows a note's plain text formatted: "- " / "1. " list lines, **bold**, *italic*, links, #tags, search matches
// mark: the first line with words gets the priority highlight
function jrRichText(text, q, mark) {
  const pen = s => mark && s ? (mark = false, `<span class="tp-mark">${s}</span>`) : s;
  const re = q ? new RegExp(escHtml(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') : null;
  const unesc = s => s.replace(/\\([\\`*_{}[\]()#+\-.!|>~=<])/g, '$1');   // the editor saves \* for a plain *
  const hl = s => { const safe = escHtml(unesc(s)); return re ? safe.replace(re, m => `<mark>${m}</mark>`) : safe; };
  const fmt = s => s.split(/(\*\*[^*\n]+\*\*|\*[^*\s](?:[^*\n]*[^*\s])?\*|~~[^~\n]+~~|`[^`\n]+`|#[a-zA-Z][a-zA-Z0-9_]*)/g).map(p => {
    if (/^\*\*[^*]/.test(p) && p.endsWith('**') && p.length > 4) return `<b>${hl(p.slice(2, -2))}</b>`;
    if (/^\*[^*\s]/.test(p) && p.endsWith('*') && p.length > 2) return `<i>${hl(p.slice(1, -1))}</i>`;
    if (/^~~.+~~$/.test(p)) return `<s>${hl(p.slice(2, -2))}</s>`;
    if (/^`.+`$/.test(p)) return `<code>${hl(p.slice(1, -1))}</code>`;
    if (/^#[a-zA-Z]/.test(p)) return `<span class="jr-tag">${hl(p)}</span>`;
    return hl(p);
  }).join('');
  const inline = s => {
    const linkRe = /<(https?:\/\/[^\s<>]+)>|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"]/g;
    let out = '', last = 0, m;
    while ((m = linkRe.exec(s))) {
      const url = m[1] || m[3] || m[0];
      const label = m[2] || url.replace(/^https?:\/\/(www\.)?/, '');
      out += fmt(s.slice(last, m.index)) + `<a href="${escHtml(url)}" target="_blank" rel="noopener noreferrer">${hl(label)}</a>`;
      last = linkRe.lastIndex;
    }
    return out + fmt(s.slice(last));
  };
  return (text || '').split('\n').map(line => {
    line = unBr(line);
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) return '<div class="jr-hr"></div>';
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) return `<div class="jr-h jr-h${Math.min(h[1].length, 3)}">${pen(inline(h[2]))}</div>`;
    const quote = line.match(/^>\s?(.*)$/);
    if (quote && !/^\s*([-*•]|\d+[.)])\s/.test(quote[1])) return `<div class="jr-q">${pen(inline(quote[1])) || '<br>'}</div>`;
    if (quote) line = quote[1];   // a list item or step written inside a quote shows as one
    const m = line.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)$/);
    if (!m) return `<div>${pen(inline(line)) || '<br>'}</div>`;
    const task = m[3].match(/^\[([ xX])\]\s+(.*)$/);
    const mark = task ? (task[1] === ' ' ? '☐' : '☑') : /^\d/.test(m[2]) ? escHtml(m[2]) : '•';
    const body = task ? task[2] : m[3];
    return `<div class="jr-li${task && task[1] !== ' ' ? ' jr-done' : ''}" style="--lv:${Math.floor(m[1].replace(/\t/g, '  ').length / 2)}"><span class="jr-mk">${mark}</span>${pen(inline(body))}</div>`;
  }).join('');
}

// compact: the panel beside the clock (no kind/time line; a to-do shows its name, its steps below, ▶ to start it)
function jrRowHtml(e, { q = '', link = false, compact = false } = {}) {
  const [label, color] = jrKind(e);
  const done = e.isTodo && e.todoCompleted;
  const when = (e.startedAt && e.endedAt) ? fmtTimeRange(e.startedAt, e.endedAt) : jrClock(e.ts || Date.now());
  const kind = `<span class="jr-kind">${jrIcon(e.isTodo ? 'todo' : e.type)}${escHtml(label)}</span>`;
  const meta = !compact ? `${kind}<span>${when}</span>`
    : e.isTodo ? (whMeta(e) ? `<span>${whMeta(e)}</span>` : '') + (!done && !e.later && (e.order != null || e.pri) && tpIsOld(e) ? `<span>${escHtml(jrDayLabel(e.date).replace(/^\w+, /, ''))}</span>` : '')   // ranked by hand or a priority: off its date line, so it says its day
      + (e.nextAction && !done ? `<span class="tp-plan">→ ${escHtml(e.nextAction)}</span>` : '')
    : `${kind}<span>${when}</span>`;
  const check = `<input type="checkbox" class="journal-entry-check" ${done ? 'checked' : ''} aria-label="${done ? 'Mark not done' : 'Mark done'}" />`;
  const left = e.isTodo ? check : `<span class="jr-bar"></span>`;
  const open = `<div class="jr-entry${link ? ' link jr-m' : ''}${e.id && !e.isTodo ? ' opens' : ''}${e.id && e.id === jrFlash ? ' flash' : ''}${compact && e.isTodo && e.pri && !done ? ' tp-pri' : ''}" data-id="${e.id || ''}" data-date="${e.date}" style="--tc:${color}"${link ? ' tabindex="0"' : ''}>`;
  if (link) {   // the library: time and type icon in a margin gutter, the question in italics above the answer
    const words = (e.text || '').trim().split(/\s+/).filter(Boolean).length;
    const foot = ((e.startedAt && e.endedAt) ? `<span>${fmtTimeRange(e.startedAt, e.endedAt)}</span>` : '')
      + (words >= 40 ? `<span>${words} words</span>` : '');
    const mark = e.isTodo ? check : `<span class="jr-gic" role="img" aria-label="${escHtml(label)}" title="${escHtml(label)}">${jrIcon(e.type)}</span>`;
    return `${open}
    <div class="jr-gut"><span class="jr-time">${jrClock(e.ts || Date.now())}</span>${mark}</div>
    <div class="jr-body">
      ${e.prompt ? `<div class="jr-prompt">${escHtml(e.prompt)}</div>` : ''}
      <div class="jr-text${done ? ' done' : ''}">${jrRichText(e.text, q)}</div>
      ${foot ? `<div class="jr-meta">${foot}</div>` : ''}
    </div>
    <button class="journal-entry-del jr-del" aria-label="Delete entry">×</button>
  </div>`;
  }
  const panelTodo = compact && e.isTodo;
  return `${open}
    ${panelTodo && !done ? TP_GRIP : ''}${left}
    <div class="jr-body">
      ${e.prompt ? `<div class="jr-prompt">${escHtml(e.prompt)}</div>` : ''}
      <div class="jr-text${done ? ' done' : ''}">${jrRichText(panelTodo ? todoName(e.text) : e.text, q, panelTodo && e.pri && !done)}</div>
      ${panelTodo ? tpStepsHtml(e) : ''}
      <div class="jr-meta">${meta}</div>
    </div>
    ${panelTodo && !done ? tpActsHtml(e) : ''}
    <button class="journal-entry-del jr-del" aria-label="Delete entry">×</button>
  </div>`;
}

async function jrSessionsFor(date) {
  if (date === todayStr()) return todaySessions;
  if (jrSessionCache[date]) return jrSessionCache[date];
  let list = [];
  if (uid && db) {
    try { list = (await getDocs(query(sessionsCol(), where('date', '==', date)))).docs.map(d => d.data()).filter(isFinished); }
    catch { return []; }
  }
  return (jrSessionCache[date] = list);
}

function renderJrDay() {
  const today = todayStr();
  if (jrSel > today) jrSel = today;
  const sel = jrOffset(jrSel), end = Math.max(0, sel - 3);   // the strip keeps the chosen day in view
  const has = new Set(jrList().map(e => e.date));
  let strip = '';
  for (let off = end + 6; off >= end; off--) {
    const date = jrDateAt(off), d = new Date(date + 'T12:00:00');
    strip += `<button class="jr-ds${off === sel ? ' on' : ''}" data-date="${date}" aria-label="${jrDayLabel(date)}"${off === sel ? ' aria-current="date"' : ''}>
      <small>${'SMTWTFS'[d.getDay()]}</small><b>${d.getDate()}</b><i class="${has.has(date) ? 'has' : ''}"></i><span class="fd-dots">${fdDots(date)}</span></button>`;
  }
  $('jrStrip').innerHTML = strip;
  $('jrFood').innerHTML = fdBlock(jrSel, 'journal');
  const full = new Date(jrSel + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  $('jrDayTitle').textContent = sel <= 1 ? `${jrDayLabel(jrSel)} · ${full}` : jrDayLabel(jrSel);

  const isToday = jrSel === today;
  $('jrComposer').hidden = !isToday;
  const open = isToday ? carryTodos.filter(e => e.isTodo && !e.todoCompleted) : [];
  $('jrCarry').hidden = !open.length;
  if (open.length) $('jrCarry').innerHTML = `<span>↩ ${open.length} open to-do${open.length > 1 ? 's' : ''} from earlier days</span><b>Show</b>`;

  jrAutoGrow($('jrText'));   // a restored draft can only be measured once the box is visible

  const want = jrSel;
  const cached = isToday ? todaySessions : jrSessionCache[want];
  drawJrTimeline(cached || []);
  if (!cached) jrSessionsFor(want).then(s => { if (jrSel === want) drawJrTimeline(s); });
}

function drawJrTimeline(sessions) {
  if ($('jrTimeline').querySelector('.jr-edit')) return;   // don't wipe an edit in progress
  const entries = jrList().filter(e => e.date === jrSel);
  const items = entries.map(e => ({ t: e.startedAt || e.ts || 0, html: jrRowHtml(e) }));
  sessions.forEach(s => {
    const start = jrTsMs(s.startedAt);
    if (!start) return;
    items.push({ t: start, html: `<div class="jr-session${s.voided ? ' void' : ''}">${s.type === 'pomodoro' ? '🍅' : '⏱'} ${fmtTimeRange(s.startedAt, s.endedAt)} · ${fmtHM(s.duration || 0)}${s.voided ? ' · parked' : ''}</div>` });
  });
  items.sort((a, b) => a.t - b.t);
  $('jrDayCount').textContent = `${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}`
    + (sessions.length ? ` · ${sessions.length} session${sessions.length === 1 ? '' : 's'}` : '');
  $('jrTimeline').innerHTML = items.length ? items.map(i => i.html).join('')
    : `<div class="journal-empty">${jrSel === todayStr() ? 'Nothing written yet today.' : 'Nothing written this day.'}</div>`;
}

const jrIsIdea = e => e.type === 'idea' || (e.tags || []).some(t => t === 'idea' || t === 'ideas');

function jrMatches(e) {
  const f = jrFilter;
  // All (unsearched) is for observations: to-dos and intentions ("what I'm working on") only show under their own chips
  if (f === 'all' && !jrQuery && (e.isTodo || e.type === 'pre')) return false;
  if (f === 'todo' && !(e.isTodo && !e.todoCompleted)) return false;
  if (f !== 'todo' && JR_KIND[f] && (e.isTodo || e.type !== f)) return false;
  if (f === 'ideas' && !jrIsIdea(e)) return false;
  if (f[0] === '#' && !(e.tags || []).includes(f.slice(1))) return false;
  if (jrQuery) {
    const q = jrQuery.toLowerCase(), tq = q.replace(/^#/, '');
    if (!(e.text || '').toLowerCase().includes(q) && !(e.prompt || '').toLowerCase().includes(q) && !(e.tags || []).some(t => t.includes(tq))) return false;
  }
  return true;
}

// Library weeks run Monday to Sunday, as in Stats: "THIS WEEK", "LAST WEEK · NOV 30 – DEC 6", "NOV 23 – 29"
function jrWeekStart(date) {
  const d = new Date(date + 'T12:00:00');
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return dateStr(d);
}
function jrWeekLabel(monday) {
  const thisWeek = jrWeekStart(todayStr());
  if (monday === thisWeek) return 'This week';
  const a = new Date(monday + 'T12:00:00'), b = new Date(a);
  b.setDate(b.getDate() + 6);
  const md = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const yA = a.getFullYear(), yB = b.getFullYear();
  const range = yA !== yB ? `${md(a)} ${yA} – ${md(b)} ${yB}`
    : (a.getMonth() === b.getMonth() ? `${md(a)} – ${b.getDate()}` : `${md(a)} – ${md(b)}`) + (yA !== new Date().getFullYear() ? ` ${yA}` : '');
  const last = new Date(thisWeek + 'T12:00:00');
  last.setDate(last.getDate() - 7);
  return monday === dateStr(last) ? `Last week · ${range}` : range;
}

// The chips sit on one row: More shows only when some don't fit, and the picked chip is scrolled into view
function jrChipsFit() {
  const row = $('jrChips'), open = row.classList.contains('open');
  $('jrMore').hidden = !open && row.scrollWidth <= row.clientWidth + 1;
  const a = !open && row.querySelector('.jr-chip.active');
  if (!a) return;
  const left = a.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
  if (left < row.scrollLeft || left + a.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = left - 8;
}

function renderJrList() {
  const all = jrList();
  const tagCount = {};
  all.forEach(e => (e.tags || []).forEach(t => { if (t !== 'idea' && t !== 'ideas') tagCount[t] = (tagCount[t] || 0) + 1; }));
  const topTags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t]) => t);
  if (jrFilter[0] === '#' && !topTags.includes(jrFilter.slice(1))) topTags.push(jrFilter.slice(1));
  const openTodos = all.filter(e => e.isTodo && !e.todoCompleted).length;
  const ideas = all.filter(jrIsIdea).length;
  const chips = [['all', 'All'], ['todo', 'Open to-dos', openTodos], ['ideas', 'Ideas', ideas], ['insight', 'Insights'], ['learning', 'Learnings'], ['question', 'Questions'],
    ['win', 'Wins'], ['gratitude', 'Gratitude'], ['diary', 'Diary'], ['pre', 'Intentions'], ['post', 'Reflections'], ['quick', 'Notes'],
    ...topTags.map(t => ['#' + t, '#' + t])];
  $('jrChips').innerHTML = chips.map(([k, l, n]) =>
    `<button class="jr-chip${jrFilter === k ? ' active' : ''}" data-filter="${escHtml(k)}" aria-pressed="${jrFilter === k}"${JR_KIND[k === 'ideas' ? 'idea' : k] ? ` style="--tc:${JR_KIND[k === 'ideas' ? 'idea' : k][1]}">${jrIcon(k === 'ideas' ? 'idea' : k)}` : '>'}${escHtml(l)}${n ? `<span class="n">${n}</span>` : ''}</button>`).join('');
  jrChipsFit();

  if (!jrAll) { $('jrResults').innerHTML = '<div class="journal-empty">Loading…</div>'; return; }
  const list = all.filter(jrMatches).sort((a, b) => a.date === b.date ? b.ts - a.ts : (a.date < b.date ? 1 : -1));
  const shown = list.slice(0, 300);
  const perDay = {};
  shown.forEach(e => { perDay[e.date] = (perDay[e.date] || 0) + 1; });
  let html = (jrQuery || jrFilter !== 'all') ? `<div class="jr-note">${list.length} result${list.length === 1 ? '' : 's'}</div>` : '';
  let cur = null, curWeek = null;
  shown.forEach(e => {
    if (e.date !== cur) {
      cur = e.date;
      const wk = jrWeekStart(e.date);
      if (wk !== curWeek) { curWeek = wk; html += `<div class="jr-week" role="heading" aria-level="3">${jrWeekLabel(wk)}</div>`; }
      html += `<button class="jr-day-h" data-date="${e.date}"><span>${jrDayLabel(e.date)}</span><span>${perDay[e.date]}</span></button>`;
    }
    html += jrRowHtml(e, { q: jrQuery, link: true });
  });
  if (!list.length) html += `<div class="journal-empty">${all.length ? 'No matching entries.' : 'No journal entries yet.'}</div>`;
  if (list.length > shown.length) html += `<div class="jr-note">Showing the newest ${shown.length}. Search or pick a filter to narrow it down.</div>`;
  $('jrResults').innerHTML = html;
}

function renderJournalTab() {
  if (!$('panel-journal').classList.contains('active')) return;
  renderJrDay(); renderJrList();
}

// Every entry, once per visit to the tab (refreshed if older than 5 min, so other devices' notes show up)
async function loadJournalAll() {
  let all;
  if (!uid || !db) return;
  try {
    all = (await getDocs(query(collection(db, 'users', uid, 'journal'), orderBy('timestamp', 'desc'))))
      .docs.map(journalFromDoc).filter(isNoteEntry);
  } catch (err) {
    console.error('loadJournalAll:', err);
    $('jrResults').innerHTML = `<div class="journal-empty">Couldn't load the journal. Check your connection, then open the tab again.</div>`;
    return;
  }
  // keep entries saved here whose Firestore write hasn't come back yet
  const pending = journalEntries.filter(p => !p.id && !all.some(a => a.ts === p.ts && a.text === p.text));
  jrAll = [...pending, ...all].filter(e => e.date <= todayStr()).sort((a, b) => b.ts - a.ts);   // later days wait in upTodos
  jrLoadedAt = Date.now();
  journalEntries = jrAll.filter(e => e.date === todayStr());
  renderJournalEntries(); renderJournalTab();
}

function openJournalTab() {
  renderJrDay(); renderJrList();
  jrWriter.enhance().then(ok => { if (ok) jrAutoGrow($('jrText')); });
  if (!jrAll || Date.now() - jrLoadedAt > 5 * 60 * 1000) loadJournalAll();
}

const jrPager = $('jrPager');
function jrGo(i, instant = false) {
  if (jrIsWide()) return;
  const smooth = !instant && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  jrPager.scrollTo({ left: i * jrPager.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  if (jrPager.getBoundingClientRect().top < 0) jrPager.scrollIntoView({ block: 'start' });
}

function jrOpenDay(date, flashId = null) {
  jrSel = date;
  jrFlash = flashId;
  renderJrDay();
  jrGo(0);
  if (!flashId) return;
  const row = $('jrTimeline').querySelector(`.jr-entry[data-id="${flashId}"]`);
  if (row) setTimeout(() => row.scrollIntoView({ block: 'center', behavior: 'smooth' }), jrIsWide() ? 0 : 350);
  setTimeout(() => {
    jrFlash = null;
    $('jrTimeline').querySelectorAll('.jr-entry.flash').forEach(r => r.classList.remove('flash'));
  }, 1600);
}

// Opens the Journal tab on a given day (Timer screen link, revisit card)
function showJournalDay(date) {
  if (isQuiet()) return;
  jrSel = date;
  document.querySelector('.tab[data-tab="journal"]').click();
  jrGo(0, true);
}

// Edit in place: the same keys and toolbar as the writing box, plus type pills to change what the entry is
function jrStartEdit(row, id, { addStep = false } = {}) {
  const entry = jrFind(id);
  const textEl = row.querySelector('.jr-text');
  if (!entry || !textEl) return;
  const origType = entry.isTodo ? 'todo' : entry.type;
  let type = origType;
  const box = document.createElement('div');
  box.className = 'jr-editbox';
  const useRich = !!crepeMod;
  if (!useRich) loadCrepe();   // next edit gets the rich editor
  box.innerHTML = `<textarea class="jr-edit" rows="2"></textarea>${useRich ? '<div class="jr-edit-rich"></div>' : wrToolsHtml()}
    <div class="jr-comp-row">${JR_PICK.filter(t => t !== 'quick' && t !== 'meeting').map(t => [t, JR_KIND[t]]).map(([t, [label, color]]) =>
      `<button type="button" class="jr-type${t === type ? ' active' : ''}" data-type="${t}" style="--tc:${color}">${jrIcon(t)}${label}</button>`).join('')}</div>
    <button type="button" class="wr-step-btn"${type === 'todo' ? '' : ' hidden'}>${WR_STEP_HTML}</button>`;
  const ta = box.querySelector('textarea');
  ta.value = entry.text; ta.maxLength = JR_MAX_CHARS;
  ta.setAttribute('aria-label', `Edit entry. ${JR_SAVE_KEYS} saves, Esc cancels`);
  textEl.replaceWith(box);
  const plainBox = () => { ta.hidden = false; wrBindTools(box, ta); hlAttach(ta); };
  if (!useRich) plainBox();
  box.querySelectorAll('.jr-type').forEach(b => b.addEventListener('click', () => {
    type = b.dataset.type === type ? 'quick' : b.dataset.type;
    box.querySelectorAll('.jr-type').forEach(x => x.classList.toggle('active', x.dataset.type === type));
    stepBtn.hidden = type !== 'todo';
  }));
  const stepBtn = box.querySelector('.wr-step-btn');
  stepBtn.addEventListener('mousedown', ev => ev.preventDefault());   // keeps the caret in the text
  stepBtn.addEventListener('click', () => (rich ? rich.addTask() : wrAddStep(ta)));
  let rich = null;
  if (useRich) {
    ta.hidden = true;
    makeRich(box.querySelector('.jr-edit-rich'), entry.text).then(r => {
      if (finished) { r?.destroy(); return; }
      rich = r;
      if (!r) { plainBox(); ta.focus(); if (addStep) wrAddStep(ta); return; }
      r.host.addEventListener('keydown', ev => {
        if (jrIsSaveKey(ev)) { ev.preventDefault(); ev.stopPropagation(); finish(true); }
        if (ev.key === 'Escape' && !r.menuOpen()) { ev.preventDefault(); finish(false); }
      }, true);
      if (addStep) r.addTask(); else r.focus();
    });
  }
  jrAutoGrow(ta);
  ta.addEventListener('input', () => jrAutoGrow(ta));
  if (!useRich) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); if (addStep) wrAddStep(ta); }
  let finished = false;
  const finish = save => {
    if (finished) return;
    finished = true;
    const text = (rich ? rich.get() : ta.value).trim().slice(0, JR_MAX_CHARS);
    rich?.destroy();
    box.replaceWith(textEl);
    if (save && text && (text !== entry.text || type !== origType)) editJournalEntry(id, text, type);
    else if (type !== origType || text !== entry.text) { renderJournalEntries(); renderJournalTab(); }
  };
  ta.addEventListener('keydown', ev => {
    if (jrIsSaveKey(ev)) { ev.preventDefault(); finish(true); return; }
    if (ev.key === 'Escape') { ev.preventDefault(); finish(false); return; }
    wrKeydown(ta, ev);
  });
  box.addEventListener('focusout', () => setTimeout(() => { if (!box.contains(document.activeElement)) finish(true); }, 0));
}

// ─── Live formatting in the box ──────────────────────────────────────────────
// The text box keeps the real text, drawn invisible; a layer behind it shows the same characters styled:
// **bold** looks bold, *italic* slanted, links and #tags blue, list markers blue, the ** / * / [](…) faded.
// Every character keeps its width (bold is drawn with a stroke; italic only slants when the font's italic
// is the same width) so the caret and selection stay on the right letters.
const HL_COPY = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing', 'textIndent', 'tabSize',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'];
const _hlSlant = {};
function hlSlantOk(font) {
  if (font in _hlSlant) return _hlSlant[font];
  const c = document.createElement('canvas').getContext('2d');
  const t = 'Writing a quick note: WWW mmm iii 0123';
  c.font = `16px ${font}`; const a = c.measureText(t).width;
  c.font = `italic 16px ${font}`; const b = c.measureText(t).width;
  const ok = Math.abs(a - b) < 0.5;
  if (document.fonts?.status === 'loaded') _hlSlant[font] = ok;   // the answer may change once web fonts arrive
  return ok;
}

function hlHtml(text) {
  const esc = escHtml;
  const mk = s => `<span class="hl-mk">${esc(s)}</span>`;
  const inline = s => {
    const re = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"]|\*\*[^*\n]+\*\*|\*[^*\s](?:[^*\n]*[^*\s])?\*|#[a-zA-Z][a-zA-Z0-9_]*/g;
    let out = '', last = 0, m;
    while ((m = re.exec(s))) {
      const t = m[0];
      out += esc(s.slice(last, m.index));
      if (m[1]) out += mk('[') + `<span class="hl-a">${esc(m[1])}</span>` + mk(`](${m[2]})`);
      else if (/^https?:/.test(t)) out += `<span class="hl-a">${esc(t)}</span>`;
      else if (t.startsWith('**')) out += mk('**') + `<span class="hl-b">${esc(t.slice(2, -2))}</span>` + mk('**');
      else if (t.startsWith('*')) out += mk('*') + `<span class="hl-i">${esc(t.slice(1, -1))}</span>` + mk('*');
      else out += `<span class="hl-tag">${esc(t)}</span>`;
      last = re.lastIndex;
    }
    return out + esc(s.slice(last));
  };
  return text.split('\n').map(line => {
    const m = line.match(/^(\s*)([-*•]|\d+[.)])(\s+)/);
    return m ? esc(m[1]) + `<span class="hl-li">${esc(m[2])}</span>` + esc(m[3]) + inline(line.slice(m[0].length)) : inline(line);
  }).join('\n') + '\n';   // the extra line break keeps a trailing empty line the same height as in the box
}

function hlAttach(ta) {
  const layer = document.createElement('div');
  layer.className = 'wr-hl';
  layer.setAttribute('aria-hidden', 'true');
  ta.before(layer);
  ta.classList.add('wr-hl-ta');
  const render = () => {
    if (!ta.offsetParent) return;
    const cs = getComputedStyle(ta);
    HL_COPY.forEach(k => { layer.style[k] = cs[k]; });
    const scrollbar = ta.offsetWidth - ta.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
    layer.style.paddingRight = `${parseFloat(cs.paddingRight) + scrollbar}px`;
    Object.assign(layer.style, { top: `${ta.offsetTop}px`, left: `${ta.offsetLeft}px`, width: `${ta.offsetWidth}px`, height: `${ta.offsetHeight}px` });
    layer.classList.toggle('slant', hlSlantOk(cs.fontFamily));
    layer.innerHTML = hlHtml(ta.value);
    layer.scrollTop = ta.scrollTop;
  };
  ta.addEventListener('input', render);
  ta.addEventListener('scroll', () => { layer.scrollTop = ta.scrollTop; });
  new ResizeObserver(render).observe(ta);
  document.fonts?.ready.then(render);
  ta._hl = render;
  render();
}

// ─── Undo toast (5 s) ────────────────────────────────────────────────────────
let _undo = null;
function showUndo(text, onUndo, onExpire) {
  finishUndo(false);                       // a new action settles the previous one
  const t = $('undoToast');
  $('undoText').textContent = text;
  const bar = $('clkBar').getBoundingClientRect();   // above the slim timer bar when that is down there too
  t.style.bottom = bar.height && bar.bottom > innerHeight - 90 ? `${innerHeight - bar.top + 10}px` : '';
  t.hidden = false;
  requestAnimationFrame(() => t.classList.add('show'));
  _undo = { onUndo, onExpire, timer: setTimeout(() => finishUndo(false), 5000) };
}
function finishUndo(undo) {
  const u = _undo;
  if (!u) return;
  _undo = null;
  clearTimeout(u.timer);
  $('undoToast').classList.remove('show');
  setTimeout(() => { if (!_undo) $('undoToast').hidden = true; }, 200);
  if (undo) u.onUndo(); else u.onExpire?.();
}
$('undoBtn').addEventListener('click', () => finishUndo(true));
window.addEventListener('pagehide', () => finishUndo(false));

// ─── Text editing: lists that continue, bold / italic / links ────────────────
// Notes stay plain text ("- item", "**bold**", "*italic*", "[text](url)"); saved entries show them formatted.
const WR_LIST_RE = /^(\s*)([-*•]|\d+[.)])\s+/;
const wrLineStart = (v, i) => v.lastIndexOf('\n', i - 1) + 1;
const wrLineEnd = (v, i) => { const n = v.indexOf('\n', i); return n === -1 ? v.length : n; };

// Replaces start..end with text through the browser's editing, so ⌘Z still works
function wrInsert(ta, text, start = ta.selectionStart, end = ta.selectionEnd) {
  ta.focus();
  ta.setSelectionRange(start, end);
  if (!document.execCommand(text ? 'insertText' : 'delete', false, text)) {
    ta.setRangeText(text, start, end, 'end');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

// Rewrites every line touched by the selection
function wrMapLines(ta, fn) {
  const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
  const from = wrLineStart(v, s), to = wrLineEnd(v, e > s && v[e - 1] === '\n' ? e - 1 : e);
  const lines = v.slice(from, to).split('\n');
  const out = fn(lines).join('\n');
  wrInsert(ta, out, from, to);
  ta.setSelectionRange(from === to ? from + out.length : from, from + out.length);
  if (lines.length === 1) ta.setSelectionRange(from + out.length, from + out.length);
}

function wrWrap(ta, mark) {
  const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd, n = mark.length;
  if (v.slice(s - n, s) === mark && v.slice(e, e + n) === mark) {          // already wrapped: unwrap
    wrInsert(ta, v.slice(s, e), s - n, e + n);
    ta.setSelectionRange(s - n, e - n);
    return;
  }
  wrInsert(ta, mark + v.slice(s, e) + mark, s, e);
  ta.setSelectionRange(s + n, e + n);
}

function wrLink(ta) {
  const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd, sel = v.slice(s, e);
  if (/^https?:\/\/\S+$/.test(sel)) {
    wrInsert(ta, `[link](${sel})`, s, e);
    ta.setSelectionRange(s + 1, s + 5);                    // select "link" to type the words
  } else {
    const label = sel || 'link';
    wrInsert(ta, `[${label}](https://)`, s, e);
    const at = s + label.length + 3;
    ta.setSelectionRange(at, at + 8);                      // select "https://" to paste over
  }
}

function wrList(ta, ordered) {
  wrMapLines(ta, lines => {
    const isIt = l => ordered ? /^\s*\d+[.)]\s/.test(l) : /^\s*[-*•]\s/.test(l);
    const all = lines.every(l => !l.trim() || isIt(l));
    let n = 0;
    return lines.map(l => {
      if (!l.trim()) return l;
      const [, ind, rest] = l.match(/^(\s*)(.*)$/);
      const bare = rest.replace(WR_LIST_RE, '');
      return all ? ind + bare : ind + (ordered ? `${++n}. ` : '- ') + bare;
    });
  });
}

const WR_FMT = { bold: ta => wrWrap(ta, '**'), italic: ta => wrWrap(ta, '*'), link: wrLink, ul: ta => wrList(ta, false), ol: ta => wrList(ta, true) };

// Keys shared by the writing box and the edit box. Returns true when it handled the key.
function wrKeydown(ta, e) {
  if (e.isComposing) return false;
  const mod = e.metaKey || e.ctrlKey;
  const k = e.key.toLowerCase();
  if (mod && !e.shiftKey && !e.altKey && (k === 'b' || k === 'i' || k === 'k')) {
    e.preventDefault();
    WR_FMT[{ b: 'bold', i: 'italic', k: 'link' }[k]](ta);
    return true;
  }
  const v = ta.value, s = ta.selectionStart;
  const ls = wrLineStart(v, s), line = v.slice(ls, wrLineEnd(v, s));
  const m = line.match(WR_LIST_RE);
  if (e.key === 'Enter' && !mod && !e.shiftKey && !e.altKey && m && s === ta.selectionEnd && s - ls >= m[0].length) {
    e.preventDefault();
    const task = line.slice(m[0].length).match(/^\[[ xX]\]\s*/)?.[0] || '';   // a step ("- [ ] ") continues as a step
    if (!line.slice(m[0].length + task.length).trim()) { wrInsert(ta, m[1], ls, ls + line.length); return true; }   // empty item ends the list
    const next = /^\d/.test(m[2]) ? `${parseInt(m[2], 10) + 1}${m[2].slice(-1)}` : m[2];
    wrInsert(ta, `\n${m[1]}${next} ${task ? '[ ] ' : ''}`);
    return true;
  }
  if (e.key === 'Tab' && !mod && !e.altKey && m) {
    e.preventDefault();
    wrMapLines(ta, lines => lines.map(l => e.shiftKey ? l.replace(/^ {1,2}/, '') : '  ' + l));
    return true;
  }
  return false;
}

// Pasting a link over selected words makes a [words](link)
function wrPaste(ta, e) {
  const url = (e.clipboardData?.getData('text/plain') || '').trim();
  const s = ta.selectionStart, e2 = ta.selectionEnd;
  if (s === e2 || !/^https?:\/\/\S+$/.test(url)) return;
  e.preventDefault();
  wrInsert(ta, `[${ta.value.slice(s, e2)}](${url})`, s, e2);
}

// "Add a step" in the plain box: a new "- [ ] " line at the end of the text
function wrAddStep(ta) {
  const v = ta.value.replace(/\s+$/, '');
  wrInsert(ta, (v ? '\n' : '') + '- [ ] ', v.length, ta.value.length);
}
const WR_STEP_HTML = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/></svg>Add a step';

function wrToolsHtml() {
  return `<div class="wr-tools">
    <button type="button" data-fmt="bold" title="Bold (${JR_MOD}+B)" aria-label="Bold"><b>B</b></button>
    <button type="button" data-fmt="italic" title="Italic (${JR_MOD}+I)" aria-label="Italic"><i>I</i></button>
    <button type="button" data-fmt="link" title="Link (${JR_MOD}+K)" aria-label="Link"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6.5 9.5a3 3 0 0 0 4.2 0l2.1-2.1a3 3 0 0 0-4.2-4.2l-.8.8"/><path d="M9.5 6.5a3 3 0 0 0-4.2 0L3.2 8.6a3 3 0 0 0 4.2 4.2l.8-.8"/></svg></button>
    <span class="wr-sep"></span>
    <button type="button" data-fmt="ul" title="Bulleted list (type - and a space)" aria-label="Bulleted list">•</button>
    <button type="button" data-fmt="ol" title="Numbered list (type 1. and a space)" aria-label="Numbered list">1.</button>
  </div>`;
}

// Toolbar buttons and type pills act on the text without taking focus from it
function wrBindTools(box, ta) {
  box.addEventListener('mousedown', e => { if (e.target.closest('.wr-tools button, .jr-type')) e.preventDefault(); });
  box.querySelectorAll('[data-fmt]').forEach(b => b.addEventListener('click', () => WR_FMT[b.dataset.fmt](ta)));
  ta.addEventListener('paste', e => wrPaste(ta, e));
}

// Writing box, the same in the panel beside the clock and in the Journal tab: grows with the text,
// Enter = new line, ⌘/Ctrl+Enter or SAVE saves, one draft shared by both boxes and kept on this device.
// While the timer runs it shows which session the note lands in; when idle it offers a time range.
const JR_MAX_CHARS = 5000;
const JR_DRAFT_KEY = 'dwt_journal_draft';
const JR_MOD = /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '⌘' : 'Ctrl';
const JR_SAVE_KEYS = `${JR_MOD}+Enter or ${JR_MOD}+S`;
// ⌘/Ctrl+Enter, or ⌘/Ctrl+S (which would otherwise save the web page to disk)
const jrIsSaveKey = ev => (ev.metaKey || ev.ctrlKey) && !ev.altKey && (ev.key === 'Enter' || (!ev.shiftKey && ev.key.toLowerCase() === 's'));

function jrAutoGrow(ta) {
  if (!ta.offsetParent) return;                 // hidden: measure when shown
  if (ta.closest('.wr.full')) { ta.style.height = ''; ta.style.overflowY = ''; return; }   // full screen: CSS fills the page
  const max = ta.closest('.wr-rest.open') && jrIsWide() ? Math.max(260, innerHeight * 0.5) : 260;   // about 12 lines
  ta.style.height = 'auto';
  const h = ta.scrollHeight;
  ta.style.height = Math.min(h, max) + 'px';
  ta.style.overflowY = h > max ? 'auto' : 'hidden';
}

// ─── Rich editor: Milkdown Crepe (vendor/crepe.js, built by vendor/build-crepe.sh) ──────────────────
// Loaded the first time a writing box opens; until then, or if it can't load, the plain box is used.
// Entries stay plain text, one line per row; toCrepe / fromCrepe convert to and from Crepe's paragraphs.
let _crepeLoad = null, crepeMod = null;
// Crepe closes its "/" menu and link box on Esc before our handlers run, so remember beforehand whether one
// was open: that Esc should only close the menu, not the writing box. (Registered before Crepe ever loads.)
let crepeMenuWasOpen = false;
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') crepeMenuWasOpen = !!document.querySelector('.milkdown-slash-menu[data-show="true"], .milkdown-link-edit[data-show="true"]');
}, true);
function loadCrepe() {
  if (!_crepeLoad) {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'vendor/crepe.css';
    document.head.append(css);
    _crepeLoad = import('../vendor/crepe.js').then(m => (crepeMod = m)).catch(err => {
      console.warn('Rich editor failed to load; using the plain box', err);
      css.remove(); _crepeLoad = null;
      return null;
    });
  }
  return _crepeLoad;
}

const CREPE_LIST = /^\s*([-*+]|\d+[.)])\s/;
// Plain lines in a row become one paragraph with line breaks; an empty line becomes an empty paragraph
function toCrepe(text) {
  const blocks = [];
  let cur = null;
  for (const line of (text || '').split('\n').map(unBr)) {
    const k = !line.trim() ? 'empty'
      : CREPE_LIST.test(line) || (cur?.k === 'list' && /^\s+\S/.test(line)) ? 'list'
      : /^>/.test(line) ? 'quote'
      : /^#{1,6}\s/.test(line) || /^(-{3,}|\*{3,}|_{3,})\s*$/.test(line) ? 'single'
      : 'para';
    if (k === 'empty') { blocks.push({ k, lines: [] }); cur = null; continue; }
    if (k !== 'single' && cur?.k === k) { cur.lines.push(line); continue; }
    cur = { k, lines: [line] };
    blocks.push(cur);
    if (k === 'single') cur = null;
  }
  while (blocks[0]?.k === 'empty') blocks.shift();
  while (blocks.at(-1)?.k === 'empty') blocks.pop();
  // A line that continues the one before it (inside a paragraph, a list item or a quote) needs a hard break
  const hard = l => l.replace(/\s+$/, '') + '\\';
  return blocks.map(b => b.k === 'empty' ? '<br />'
    : b.k === 'para' ? b.lines.map(l => l.replace(/\s+$/, '')).join('\\\n')
    : b.k === 'quote' ? b.lines.map((l, i) => i < b.lines.length - 1 && /^>\s*\S/.test(l) && /^>\s*\S/.test(b.lines[i + 1]) && !CREPE_LIST.test(b.lines[i + 1].replace(/^>\s?/, '')) ? hard(l) : l).join('\n')
    : b.lines.map((l, i) => i < b.lines.length - 1 && !CREPE_LIST.test(b.lines[i + 1]) ? hard(l) : l).join('\n')).join('\n\n');
}
function fromCrepe(md) {
  const lines = (md || '').replace(/\s+$/, '').split(/\n{2,}/)
    .map(b => b.trim() === '<br />' ? '' : b.replace(/\\\n/g, '\n').replace(/&#x20;/g, ' '))
    .join('\n').split('\n').map(unBr);
  const words = l => /^>\s*\S/.test(l || '');
  return lines.filter((l, i) => !/^>\s*$/.test(l) || (words(lines[i - 1]) && words(lines[i + 1]))).join('\n');
}

// Mounts Crepe in host with the journal set of features. Returns null if the editor couldn't load.
async function makeRich(host, text, { placeholder = '', onChange } = {}) {
  const M = await loadCrepe();
  if (!M) return null;
  const c = new M.CrepeBuilder({ root: host, defaultValue: toCrepe(text) });
  c.addFeature(M.blockEdit, { textGroup: { h4: null, h5: null, h6: null }, advancedGroup: null })
    .addFeature(M.toolbar).addFeature(M.linkTooltip).addFeature(M.listItem)
    // The browser's own caret: Crepe's drawn one ignores scrolling and lands lines above the text
    .addFeature(M.cursor, { virtual: false })
    .addFeature(M.placeholder, { text: placeholder, mode: 'doc' });
  c.editor.config(ctx => ctx.update(M.remarkStringifyOptionsCtx, o => ({ ...o, bullet: '-' })));
  if (onChange) c.on(l => l.markdownUpdated((_, md) => onChange(fromCrepe(md))));
  await c.create();
  const view = () => c.editor.action(ctx => ctx.get(M.editorViewCtx));
  return {
    host,
    get: () => fromCrepe(c.getMarkdown()),
    set: t => c.editor.action(M.replaceAll(toCrepe(t))),
    focus: () => { const v = view(); v.focus(); v.dispatch(v.state.tr.setSelection(M.Selection.atEnd(v.state.doc))); },
    // Dictation: words go in at the caret (replacing a selection); textBefore is the caret's block up to the caret
    insertText: s => { const v = view(); v.dispatch(v.state.tr.insertText(s).scrollIntoView()); },
    textBefore: () => { const $f = view().state.selection.$from; return $f.parent.textBetween(0, $f.parentOffset, undefined, ' '); },
    // An empty paragraph after the last block, with the caret in it (so writing starts under a heading, not in it)
    endPara: () => {
      const v = view(), s = v.state;
      const tr = s.tr.insert(s.doc.content.size, s.schema.nodes.paragraph.create());
      v.dispatch(tr.setSelection(M.Selection.atEnd(tr.doc)).scrollIntoView());
      v.focus();
    },
    // A new unticked step (task item) at the end, with the caret in it: added to the last list if the text ends in one
    addTask: () => {
      const v = view(), s = v.state, n = s.schema.nodes, end = s.doc.content.size, last = s.doc.lastChild;
      const item = n.list_item.create({ checked: false }, n.paragraph.create());
      const tr = last?.type === n.bullet_list ? s.tr.insert(end - 1, item)
        : last?.type === n.paragraph && !last.content.size && s.doc.childCount > 1 ? s.tr.replaceWith(end - last.nodeSize, end, n.bullet_list.create(null, item))
        : s.tr.insert(end, n.bullet_list.create(null, item));
      v.dispatch(tr.setSelection(M.Selection.atEnd(tr.doc)).scrollIntoView());
      v.focus();
    },
    menuOpen: () => crepeMenuWasOpen,
    destroy: () => c.destroy(),
  };
}
