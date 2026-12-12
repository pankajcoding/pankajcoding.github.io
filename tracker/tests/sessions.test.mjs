// Session record tests. Run: node --test tracker/tests
// Loads js/sessions.js as the page does (a plain script) into a sandbox with an in-memory Firestore.
// Each case is one way a session got lost or doubled before (Nov–Dec 2026), or a rule the timer relies on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const SRC = fs.readFileSync(new URL('../js/sessions.js', import.meta.url), 'utf8');
const MIN = 60_000;

// A tiny Firestore: one map of path -> data, shared by every "device" made from it
function makeStore() {
  const docs = new Map();
  return { docs, online: true, failNextWrite: null };
}

function device(store, errors = []) {
  const Timestamp = {
    fromMillis: ms => ({ seconds: Math.floor(ms / 1000), ms, toMillis: () => ms }),
    fromDate: d => Timestamp.fromMillis(d.getTime()),
  };
  const notFound = () => Object.assign(new Error('No document to update'), { code: 'not-found' });
  const write = () => { if (store.failNextWrite) { const e = store.failNextWrite; store.failNextWrite = null; throw e; } };
  const ctx = {
    db: {}, uid: 'u1', STALE_MS: 3 * MIN, MIN_SESSION_SECS: 300, crypto: { randomUUID: () => 'new-' + store.docs.size },
    Timestamp, errors,
    showError: msg => errors.push(msg),
    dateStr: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    collection: (_db, ...p) => p.join('/'),
    doc: (col, id) => `${col}/${id}`,
    query: (col, w) => ({ col, w }), where: (f, op, v) => ({ f, op, v }),
    setDoc: async (path, data, opts) => { write(); store.docs.set(path, opts?.merge ? { ...(store.docs.get(path) || {}), ...data } : { ...data }); },
    updateDoc: async (path, data) => { write(); if (!store.docs.has(path)) throw notFound(); store.docs.set(path, { ...store.docs.get(path), ...data }); },
    deleteDoc: async path => { write(); store.docs.delete(path); },
    runTransaction: async (_db, fn) => {
      if (!store.online) throw Object.assign(new Error('offline'), { code: 'unavailable' });
      return fn({
        get: async path => ({ exists: () => store.docs.has(path), data: () => store.docs.get(path) }),
        set: (path, data) => store.docs.set(path, { ...data }),
      });
    },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC + '\n;Object.assign(globalThis, { isFinished, liveFields, createSession, updateSession, finishSession, discardSession, addReflection, repairSession, planLive, importOldBackup });', ctx);
  return ctx;
}

const path = sid => `users/u1/sessions/${sid}`;
const T0 = new Date(2026, 11, 12, 9, 0).getTime();
const timer = (o = {}) => ({ sid: 's1', state: 'running', mode: 'pomodoro', label: 'Write tests', pomoDuration: 1500,
  startedAt: T0, elapsedBefore: 0, runStartedAt: T0, ...o });
// records as the live listener hands them to planLive
const rec = (store, sid) => { const d = store.docs.get(path(sid)); return { id: sid, ...d, startedAt: d.startedAt.ms }; };
// claim: a Pomodoro reaching its end (checks the server); false: a stop pressed here
const finish = (d, t, secs, extra = {}, claim = true) => d.finishSession(t, { endedAt: new Date(t.startedAt + secs * 1000), duration: secs, ...extra }, claim);

test('START creates the record, so a crash or closed tab mid-session never loses it', async () => {
  const s = makeStore(), d = device(s);
  await d.createSession(timer());
  const r = s.docs.get(path('s1'));
  assert.equal(r.state, 'running');
  assert.equal(r.date, '2026-12-12');
  assert.equal(d.isFinished(r), false);
});

test('finishing writes the end into the same record: one session, dated by its start', async () => {
  const s = makeStore(), d = device(s);
  const late = timer({ startedAt: new Date(2026, 11, 12, 23, 50).getTime() });   // runs past midnight
  await d.createSession(late);
  assert.equal(await finish(d, late, 25 * 60), true);
  assert.equal(s.docs.size, 1);
  const r = s.docs.get(path('s1'));
  assert.equal(r.state, 'done');
  assert.equal(r.duration, 1500);
  assert.equal(r.date, '2026-12-12');
  assert.equal(d.isFinished(r), true);
});

test('a Pomodoro end seen by two tabs or devices is saved once', async () => {
  const s = makeStore(), a = device(s), b = device(s);
  await a.createSession(timer());
  assert.equal(await finish(a, timer(), 1500), true);
  assert.equal(await finish(b, timer(), 1500), false);
  assert.equal(s.docs.size, 1);
});

test('the session is recorded whether the reflection is saved, skipped or never answered', async () => {
  const s = makeStore(), d = device(s);
  await d.createSession(timer());
  await finish(d, timer(), 1500);
  assert.equal(d.isFinished(s.docs.get(path('s1'))), true);   // reflection still open, or the tab closed: already saved
  await d.addReflection('s1', { focusRating: 4, distractions: ['phone'] });
  const r = s.docs.get(path('s1'));
  assert.equal(r.focusRating, 4);
  assert.equal(r.duration, 1500);
  assert.equal(s.docs.size, 1);
});

test('under 5 minutes is not a session', async () => {
  const s = makeStore(), d = device(s);
  await d.createSession(timer());
  await d.discardSession('s1');
  assert.equal(s.docs.size, 0);
});

test('a parked Pomodoro is saved as void with its reason', async () => {
  const s = makeStore(), d = device(s);
  await d.createSession(timer());
  await finish(d, timer(), 600, { voided: true, parkReason: 'external' });
  const r = s.docs.get(path('s1'));
  assert.equal(r.voided, true);
  assert.equal(r.parkReason, 'external');
  assert.equal(r.duration, 600);
});

test('offline, the end is still written (it syncs later)', async () => {
  const s = makeStore(), d = device(s);
  await d.createSession(timer());
  s.online = false;
  assert.equal(await finish(d, timer(), 1500), true);
  await new Promise(r => setImmediate(r));
  assert.equal(d.isFinished(s.docs.get(path('s1'))), true);
});

test('a stop pressed here saves at once, without waiting for the server', async () => {
  const s = makeStore(), d = device(s);
  await d.createSession(timer({ mode: 'stopwatch' }));
  s.online = false;
  let asked = false;
  d.runTransaction = async () => { asked = true; throw new Error('should not be called'); };
  assert.equal(await finish(d, timer({ mode: 'stopwatch' }), 2400, {}, false), true);
  await new Promise(r => setImmediate(r));
  assert.equal(asked, false);
  assert.equal(s.docs.get(path('s1')).duration, 2400);
});

test('a finish whose START write never landed still makes a complete record', async () => {
  const s = makeStore(), d = device(s);
  await finish(d, timer(), 1500);
  const r = s.docs.get(path('s1'));
  assert.equal(r.label, 'Write tests');
  assert.equal(r.date, '2026-12-12');
  assert.equal(r.type, 'pomodoro');
});

test('a sleeping tab cannot bring back a session deleted elsewhere', async () => {
  const s = makeStore(), a = device(s), b = device(s);
  await a.createSession(timer());
  await a.discardSession('s1');
  assert.equal(await b.updateSession(timer({ state: 'paused' })), false);
  assert.equal(s.docs.size, 0);
});

test('a pause written onto a finished session leaves it counted, and the live plan ignores it', async () => {
  const s = makeStore(), a = device(s), b = device(s);
  await a.createSession(timer());
  await finish(a, timer(), 1500);
  await b.updateSession(timer({ state: 'paused' }));          // stale tab, woke up and paused
  const r = rec(s, 's1');
  assert.equal(a.isFinished(r), true);
  assert.equal(a.planLive(null, [r], T0 + 30 * MIN).kind, 'none');
});

test('a failed write is shown, not swallowed', async () => {
  const s = makeStore(), errors = [], d = device(s, errors);
  s.failNextWrite = new Error('permission-denied');
  await d.createSession(timer());
  assert.equal(errors.length, 1);
  assert.match(errors[0], /permission-denied/);
});

test('live plan: an idle tab follows a session running elsewhere', async () => {
  const s = makeStore(), d = device(s);
  await d.createSession(timer());
  const plan = d.planLive(null, [rec(s, 's1')], T0 + 1000);
  assert.equal(plan.kind, 'adopt');
  assert.equal(plan.lostAt, 0);
});

test('live plan: a running session nobody kept alive is paused where it was lost', async () => {
  const s = makeStore(), d = device(s);
  await d.createSession(timer());
  const r = { ...rec(s, 's1'), lastSeen: T0 + 10 * MIN };     // last heartbeat 10 min in
  const plan = d.planLive(null, [r], T0 + 60 * MIN);
  assert.equal(plan.kind, 'adopt');
  assert.equal(plan.lostAt, T0 + 10 * MIN);
  assert.equal(plan.rec.state, 'paused');
  assert.equal(plan.rec.elapsedBefore, 600);
});

test('live plan: our session disappearing means it ended elsewhere', () => {
  const d = device(makeStore());
  assert.equal(d.planLive(timer(), [], T0).kind, 'ended');
});

test('live plan: already in step does nothing; a pause from another device is followed', async () => {
  const s = makeStore(), d = device(s);
  const t = timer();
  await d.createSession(t);
  assert.equal(d.planLive(t, [rec(s, 's1')], T0 + 1000).kind, 'none');
  await d.updateSession({ ...t, state: 'paused', elapsedBefore: 120, runStartedAt: null });
  assert.equal(d.planLive(t, [rec(s, 's1')], T0 + 1000).kind, 'adopt');
});

test('live plan: two sessions started offline on two devices: the earlier wins', async () => {
  const s = makeStore(), d = device(s);
  const early = timer({ sid: 'a' }), late = timer({ sid: 'b', startedAt: T0 + MIN, runStartedAt: T0 + MIN });
  await d.createSession(early);
  await d.createSession(late);
  const recs = [rec(s, 'a'), rec(s, 'b')];
  assert.equal(d.planLive(early, recs, T0 + 2 * MIN).kind, 'none');
  const plan = d.planLive(late, recs, T0 + 2 * MIN);
  assert.equal(plan.kind, 'yield');
  assert.equal(plan.rec.id, 'a');
});

test('old builds: a finished session left in localStorage is saved once; a running one comes back paused', async () => {
  const s = makeStore(), d = device(s);
  await d.importOldBackup({ sid: 'old1', startedAt: T0, endedAt: T0 + 1500_000, elapsed: 1500, mode: 'pomodoro', label: 'x', pomoDuration: 1500 });
  await d.importOldBackup({ sid: 'old2', startedAt: T0, elapsed: 900, mode: 'stopwatch', label: '', ts: T0 + 900_000 });
  assert.equal(d.importOldBackup({ sid: 'old3', startedAt: T0, elapsed: 60 }), null);   // under 5 min
  assert.equal(s.docs.get(path('old1')).state, 'done');
  assert.equal(s.docs.get(path('old1')).duration, 1500);
  assert.equal(s.docs.get(path('old2')).state, 'paused');
  assert.equal(s.docs.get(path('old2')).elapsedBefore, 900);
  assert.equal(s.docs.size, 2);
});
