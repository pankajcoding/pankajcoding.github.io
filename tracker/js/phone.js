'use strict';
// The phone widget (an Android home screen widget made in the Claude app). It can't sign in, so it reads a small copy of today at
// phone/{code}, where the code is a long secret made for it, and leaves ticks and new to-dos in phone/{code}/inbox for the tracker to pick up.
// Off until the code is pasted in Settings (kept in meta/phone). The copy holds today's open to-do names, focus time and the running
// task: no links, notes or history. Needs its own database rules: strangers with the code may read the copy and add to the inbox, no more.

const PH_GOAL = 3.5 * 3600;   // the day's goal, as in renderTodayList's daily bar
let phCode = null, phTodos = null, phSent = null, phUnsubs = [], phMeta = null, phInbox = null, phBusy = Promise.resolve();
const phDoc = (...p) => doc(db, 'phone', phCode, ...p);
const phStop = () => { phUnsubs.forEach(u => u()); phUnsubs = []; phTodos = phSent = phInbox = null; };

function loadPhone() {
  phMeta?.();
  phMeta = onSnapshot(doc(db, 'users', uid, 'meta', 'phone'), snap => {
    const code = snap.data()?.code || null;
    if (code === phCode) return;
    phStop();
    phCode = code;
    phDraw();
    if (code) phStart();
  }, err => console.error('loadPhone:', err));
}
function unloadPhone() { phMeta?.(); phMeta = null; phStop(); phCode = null; phDraw(); }

function phStart() {
  const failed = err => { console.error('phone widget:', err); $('phoneHint').textContent = 'Not syncing: ' + err.message; };
  // Every open tracker follows the to-dos live here, so they all make the same copy, however long ago their own lists were loaded
  phUnsubs = [
    onSnapshot(query(collection(db, 'users', uid, 'journal'), where('isTodo', '==', true), where('todoCompleted', '==', false)),
      snap => { phTodos = snap.docs.map(journalFromDoc); phSend(); }, failed),
    onSnapshot(phDoc(), { includeMetadataChanges: true }, snap => {
      phSent = snap.data()?.json ?? '';
      // The rules let only the copy's owner read its inbox, so the server must have the copy first
      if (phInbox || !snap.exists() || snap.metadata.hasPendingWrites) return;
      phInbox = onSnapshot(collection(db, 'phone', phCode, 'inbox'), s => phTake(s.docs), failed);
      phUnsubs.push(phInbox);
    }, failed),
  ];
}

function phCopy() {
  const today = todayStr(), tomorrow = whAdd(today, 1);
  const name = e => todoTitle(e.text).replace(/https?:\/\/\S+/g, '').trim().slice(0, 120) || 'A link';
  const list = tpTodayOrder(phTodos.filter(e => tpListOf(e) === 'today' && e.date <= today).sort((a, b) => a.ts - b.ts));
  const t = timerState === 'idle' ? null : timerRecord();
  return JSON.stringify({
    day: today, goal: PH_GOAL, secs: todaySessions.reduce((s, x) => s + (x.duration || 0), 0),
    left: list.length, todos: list.slice(0, 60).map(e => ({ id: e.id, name: name(e), ...(tpIsOld(e) ? { from: e.date } : {}) })),
    tomorrow: phTodos.filter(e => tpListOf(e) === 'today' && e.date === tomorrow).length,
    // since: when it would have started had it never been paused
    run: t && { task: (t.label || 'Focus session').replace(/https?:\/\/\S+/g, '').trim().slice(0, 120) || 'Focus session', paused: t.state === 'paused', secs: Math.round(t.elapsedBefore),
      since: t.state === 'paused' ? null : Math.round(t.runStartedAt - t.elapsedBefore * 1000), total: t.mode === 'pomodoro' ? t.pomoDuration : null },
  });
}
// Only a change is sent. phSent is null until the server's copy has been read once.
function phSend() {
  if (!phCode || !phTodos || phSent === null || !navigator.onLine) return;
  const json = phCopy();
  if (json === phSent) return;
  phSent = json;
  setDoc(phDoc(), { owner: uid, json, at: Date.now() }).catch(err => { phSent = ''; console.error('phone widget:', err); });
}
setInterval(phSend, 5000);

// The inbox: { do: 'done' | 'open', id } or { do: 'add', text }. Anyone with the code can write here, so nothing else is accepted.
// The transaction makes sure that one open tracker takes each of them; one that fails stays there for the next try.
const phTry = () => { if (phCode) getDocs(collection(db, 'phone', phCode, 'inbox')).then(s => phTake(s.docs)).catch(() => { }); };
addEventListener('online', phTry);
function phTake(docs) {
  const ops = docs.map(d => ({ key: d.id, ...d.data() })).sort((a, b) => a.at - b.at);
  ops.forEach(op => { phBusy = phBusy.then(() => phApply(op)).catch(err => console.error('phone inbox:', err)); });
}
async function phApply(op) {
  if (!phCode) return;
  const ref = phDoc('inbox', op.key), text = op.do === 'add' && typeof op.text === 'string' ? op.text.trim().slice(0, 500) : '';
  const mine = await runTransaction(db, async tx => {
    if (!(await tx.get(ref)).exists()) return false;
    if (text) tx.set(doc(db, 'users', uid, 'journal', op.key), { text, type: 'todo', sessionId: null, date: todayStr(), tags: parseTags(text), resolved: false,
      startedAt: null, endedAt: null, isTodo: true, todoCompleted: false, timestamp: Timestamp.fromMillis(Date.now()) });
    tx.delete(ref);
    return true;
  });
  if (!mine) return;
  if (text) return loadJournalEntries();
  if (!['done', 'open'].includes(op.do) || typeof op.id !== 'string' || !op.id || op.id.includes('/')) return;
  if (!jrFind(op.id)) await loadJournalEntries();   // added on another device since this one loaded its lists
  const e = jrFind(op.id), done = op.do === 'done';
  if (e?.isTodo && !!e.todoCompleted !== done) await toggleTodoComplete(op.id, done);
}

// ─── Settings row ─────────────────────────────────────────────────────────────
function phDraw() {
  $('phoneCode').hidden = !!phCode;
  $('phoneBtn').textContent = phCode ? 'Turn off' : 'Connect';
  $('phoneHint').textContent = phCode ? 'On. Anyone with its code can see and change today’s to-dos.' : 'Paste the code you got with the widget.';
}
$('phoneBtn').addEventListener('click', async () => {
  if (!uid || !db) return;
  const meta = doc(db, 'users', uid, 'meta', 'phone');
  try {
    if (phCode) { const copy = phDoc(); await deleteDoc(meta); await deleteDoc(copy); return; }   // the code first, so no open tracker sends a new copy
    const code = $('phoneCode').value.trim();
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(code)) { $('phoneHint').textContent = 'That doesn’t look like a widget code.'; return; }
    await setDoc(meta, { code });
    $('phoneCode').value = '';
  } catch (err) { showError('Couldn’t change the phone widget: ' + err.message); }
});
