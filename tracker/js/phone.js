'use strict';
// The phone widget (an Android home screen widget made in the Claude app). It can't sign in, so it reads a small copy of today at
// phone/{code}, where the code is a long secret made for it, and leaves ticks and new to-dos in phone/{code}/inbox for the tracker to pick up.
// Off until the code is pasted in Settings (kept in meta/phone). The copy holds the open to-dos of Today, Learn & Free and Someday
// with their open steps and links, the names of Ideas, focus time and the running task: no other notes, no history. Needs its own database rules: strangers with the code may read the copy and add to the inbox, no more.

const PH_GOAL = 3.5 * 3600;   // the day's goal, as in renderTodayList's daily bar
let phCode = null, phTodos = null, phIdeas = null, phSent = null, phInk = null, phUnsubs = [], phMeta = null, phInbox = null, phBusy = Promise.resolve();
const phDoc = (...p) => doc(db, 'phone', phCode, ...p);
const phStop = () => { phUnsubs.forEach(u => u()); phUnsubs = []; phTodos = phIdeas = phSent = phInk = phInbox = null; };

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
    onSnapshot(query(collection(db, 'users', uid, 'journal'), where('type', '==', 'idea')),
      snap => { phIdeas = snap.docs.map(journalFromDoc).filter(e => !e.isTodo && !e.letGo); phSend(); }, failed),
    // The highlight's colour goes by the account's saved theme, not this device's: every open tracker must make the same copy
    onSnapshot(doc(db, 'users', uid, 'meta', 'prefs'), snap => {
      const p = snap.data()?.theme || {};
      phInk = inkOn(p.ink, p.follow ? p.dark : p.id) || 'none';
      phSend();
    }, failed),
    onSnapshot(phDoc(), { includeMetadataChanges: true }, snap => {
      phSent = snap.data()?.json ?? '';
      // The rules let only the copy's owner read its inbox, so the server must have the copy first
      if (phInbox || !snap.exists() || snap.metadata.hasPendingWrites) return;
      phInbox = onSnapshot(collection(db, 'phone', phCode, 'inbox'), s => phTake(s.docs), failed);
      phUnsubs.push(phInbox);
    }, failed),
  ];
}

// A step has no id of its own, so it goes by its words (and its place among steps with the same words): an edited step is a new one
const phSteps = e => {
  const seen = {};
  return tpSteps(e).map(x => {
    const h = [...x.text].reduce((n, c) => (Math.imul(n, 31) + c.codePointAt(0)) >>> 0, 7).toString(36), n = seen[h] = (seen[h] || 0) + 1;
    return { ...x, id: n > 1 ? `${h}-${n}` : h };
  });
};
const phPlain = s => s.replace(/https?:\/\/(www\.)?/g, '').trim();   // an address without its https://
const PH_STEPS = 40;   // open steps from Today, and as many from the other lists
const PH_LIST = 30;   // items of each other list
const PH_MAX = 45000;   // bytes of a copy: the widget can keep 64 KB, with its own ticks and new items in it
const phBytes = s => new TextEncoder().encode(s).length;
// Also the ideas on a device that hides the journal: every open tracker must make the same copy
const phList = (tab, steps) => tpPriFirst((tab === 'ideas' ? [...phIdeas] : phTodos.filter(e => tpListOf(e) === tab)).sort((a, b) => tpKey(a) - tpKey(b))).slice(0, PH_LIST)
  .map(e => ({ id: e.id, name: phPlain(todoTitle(e.text)).slice(0, 120) || TP_TABS[tab], ...(e.pri && e.isTodo ? { pri: 1 } : {}), ...(e.isTodo ? steps(e) : {}) }));   // an idea has nothing to tick
function phCopy() {
  const today = todayStr(), tomorrow = whAdd(today, 1);
  let room = PH_STEPS;
  const steps = e => {
    const list = phSteps(e).filter(x => !x.done).slice(0, room).map(x => {
      const link = unAngle(x.text).match(/https:\/\/[^\s<>)]+/)?.[0];
      return { id: x.id, name: phPlain(mdPlain(x.text)).slice(0, 200) || 'Step', ...(link && link.length <= 300 ? { link } : {}) };
    });
    room -= list.length;
    return list.length ? { steps: list } : {};
  };
  const list = tpTodayOrder(phTodos.filter(e => tpListOf(e) === 'today' && e.date <= today).sort((a, b) => a.ts - b.ts));
  const t = timerState === 'idle' ? null : timerRecord();
  const copy = {
    day: today, ink: phInk, goal: PH_GOAL,   // ink: the priority highlight, '#rrggbb' or 'none'
    secs: todaySessions.reduce((s, x) => s + (x.duration || 0), 0),
    left: list.length, todos: list.slice(0, 60).map(e => ({ id: e.id, name: phPlain(todoTitle(e.text)).slice(0, 200) || 'To-do', ...(e.pri ? { pri: 1 } : {}), ...(tpIsOld(e) ? { from: e.date } : {}), ...steps(e) })),
    tomorrow: phTodos.filter(e => tpListOf(e) === 'today' && e.date === tomorrow).length,
    lists: {},
    // since: when it would have started had it never been paused
    run: t && { task: (t.label || 'Focus session').replace(/https?:\/\/\S+/g, '').trim().slice(0, 120) || 'Focus session', paused: t.state === 'paused', secs: Math.round(t.elapsedBefore),
      since: t.state === 'paused' ? null : Math.round(t.runStartedAt - t.elapsedBefore * 1000), total: t.mode === 'pomodoro' ? t.pomoDuration : null },
  };
  room = PH_STEPS;
  const lists = copy.lists = { learn: phList('learn', steps), ideas: phList('ideas', steps), someday: phList('someday', steps) };
  // Too large: the longest of the other lists loses its last item, until it fits. Today is never cut
  let json = JSON.stringify(copy);
  while (phBytes(json) > PH_MAX) {
    const longest = Object.values(lists).sort((a, b) => b.length - a.length)[0];
    if (!longest.length) break;
    longest.pop();
    json = JSON.stringify(copy);
  }
  return json;
}
// Only a change is sent. phSent is null until the server's copy has been read once.
function phSend() {
  if (!phCode || !phTodos || !phIdeas || !phInk || phSent === null || !navigator.onLine) return;
  const json = phCopy();
  if (json === phSent) return;
  phSent = json;
  setDoc(phDoc(), { owner: uid, json, at: Date.now() }).catch(err => { phSent = ''; console.error('phone widget:', err); });
}
setInterval(phSend, 5000);

// The inbox: { do: 'done' | 'open', id, step? } (with a step: only that step) or { do: 'add', text, id? } (id: the list it goes to, Today without one). Anyone with the code can write here, so nothing else is accepted.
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
  const list = ['learn', 'ideas', 'someday'].includes(op.id) ? op.id : 'today', idea = list === 'ideas';
  const mine = await runTransaction(db, async tx => {
    if (!(await tx.get(ref)).exists()) return false;
    if (text) tx.set(doc(db, 'users', uid, 'journal', op.key), { text, type: idea ? 'idea' : 'todo', sessionId: null, date: todayStr(), tags: parseTags(text), resolved: false,
      startedAt: null, endedAt: null, isTodo: !idea, todoCompleted: false, ...(idea || list === 'today' ? {} : { later: true, learn: list === 'learn' }), timestamp: Timestamp.fromMillis(Date.now()) });
    tx.delete(ref);
    return true;
  });
  if (!mine) return;
  if (text) return loadJournalEntries();
  if (!['done', 'open'].includes(op.do) || typeof op.id !== 'string' || !op.id || op.id.includes('/')) return;
  if (!jrFind(op.id)) await loadJournalEntries();   // added on another device since this one loaded its lists
  if (!jrFind(op.id)) {   // ticked before, so in no list of open to-dos: unticking still has to find it
    const d = await getDoc(doc(db, 'users', uid, 'journal', op.id));
    if (d.exists() && d.data().isTodo) carryTodos = [...carryTodos, journalFromDoc(d)];
  }
  const e = jrFind(op.id), done = op.do === 'done';
  if ('step' in op) return e?.isTodo ? phTickStep(op.id, op.step, done) : undefined;
  if (e?.isTodo && !!e.todoCompleted !== done) await toggleTodoComplete(op.id, done);
}

// A step is saved as the to-do's whole text, so take the text as it is now, not as this tracker last loaded it
async function phTickStep(id, step, done) {
  const text = (await getDoc(doc(db, 'users', uid, 'journal', id))).data()?.text;
  const x = text && phSteps({ text }).find(s => s.id === step);
  if (!x || x.done === done) return;
  jrLists().forEach(list => list.forEach(e => { if (e.id === id) e.text = text; }));
  if (!done && jrFind(id).todoCompleted) await toggleTodoComplete(id, false);   // its last step had ticked it
  await setTodoStep(id, x.i, done);
}

// ─── Settings row ─────────────────────────────────────────────────────────────
function phDraw() {
  $('phoneCode').hidden = !!phCode;
  $('phoneBtn').textContent = phCode ? 'Turn off' : 'Connect';
  $('phoneHint').textContent = phCode ? 'On. Anyone with its code can see your to-do lists and ideas, and tick or add to them.' : 'Paste the code you got with the widget.';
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
