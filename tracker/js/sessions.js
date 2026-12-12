'use strict';
// Sessions: the one record of a focus session, users/{uid}/sessions/{sid}.
// START creates it, pause / resume / a 30 s heartbeat update it, and the end finishes it in place. The reflection only
// adds fields to it. Nothing else holds a session, so there is nothing to back up, recover or merge: Firestore's offline
// cache keeps every write on disk at once (even with the tab closed right after) and sends it when back online.
//
// A record is either
//   live      { state: 'running' | 'paused', date, label, type, pomoDuration, startedAt, elapsedBefore, runStartedAt, lastSeen }
//   finished  { state: 'done', endedAt, duration, …the live fields, …reflection fields, voided?, parkReason? }
// Finished means it has endedAt. Records from before Dec 2026 have no state but do have endedAt. A record with endedAt
// is finished whatever its state says (a tab waking from sleep could write a pause onto a session that already ended).
// The time run so far is elapsedBefore + (now - runStartedAt) while running, elapsedBefore while paused.
// No DOM here: timer.js does the screen, and tests/sessions.test.mjs runs this file in Node.

const isFinished = s => !!s.endedAt;
const LIVE_STATES = ['running', 'paused'];

function sessionsCol() { return collection(db, 'users', uid, 'sessions'); }
function sessionRef(sid) { return doc(sessionsCol(), sid); }
function liveSessionsQuery() { return query(sessionsCol(), where('state', 'in', LIVE_STATES)); }

// The sign-in screen covers the app when signed out, so this only stops a stray shortcut from throwing
const signedIn = () => !!(uid && db);

function reportSaveError(err) {
  showError('Couldn’t save the session: ' + err.message);
}

// t: the timer as this tab holds it { sid, state, mode, label, pomoDuration, startedAt (ms), elapsedBefore (secs), runStartedAt (ms | null) }
function liveFields(t, now = Date.now()) {
  return {
    state: t.state, date: dateStr(new Date(t.startedAt)), label: t.label || '', type: t.mode, pomoDuration: t.pomoDuration,
    startedAt: Timestamp.fromMillis(t.startedAt), elapsedBefore: t.elapsedBefore, runStartedAt: t.runStartedAt, lastSeen: now,
  };
}

// START: the session exists from its first second
function createSession(t) {
  if (!signedIn()) return Promise.resolve();
  return setDoc(sessionRef(t.sid), liveFields(t)).catch(reportSaveError);
}

// Pause, resume and the heartbeat. An update, never a create: a session deleted elsewhere (stopped under 5 min)
// must not come back. Resolves false if the record is gone.
function updateSession(t) {
  if (!signedIn()) return Promise.resolve(true);
  return updateDoc(sessionRef(t.sid), liveFields(t)).then(() => true, err => {
    if (err.code === 'not-found') return false;
    reportSaveError(err);
    return true;
  });
}

// The end. fin = { endedAt (Date), duration (secs), …extra such as voided / parkReason }.
// It writes every field, so the record is complete even if the START write never landed.
// claim: for a Pomodoro reaching its end, which every open tab and device sees. It checks with the server and
// resolves false if another one already finished it. Without claim (a stop pressed here) it writes at once.
async function finishSession(t, fin, claim = false) {
  if (!signedIn()) return false;
  const data = { ...liveFields(t), ...fin, state: 'done', endedAt: Timestamp.fromDate(fin.endedAt) };
  const write = () => { setDoc(sessionRef(t.sid), data, { merge: true }).catch(reportSaveError); return true; };
  if (!claim) return write();
  try {
    return await runTransaction(db, async tx => {
      const snap = await tx.get(sessionRef(t.sid));
      if (snap.exists() && isFinished(snap.data())) return false;
      tx.set(sessionRef(t.sid), data);
      return true;
    });
  } catch {
    return write();   // offline (a transaction needs the server): it is on disk now and syncs later
  }
}

// Under 5 minutes: not a session
function discardSession(sid) {
  if (!signedIn()) return Promise.resolve();
  return deleteDoc(sessionRef(sid)).catch(reportSaveError);
}

function addReflection(sid, fields) {
  if (!signedIn()) return Promise.resolve();
  return setDoc(sessionRef(sid), fields, { merge: true }).catch(reportSaveError);
}

// A record that is finished but still says running / paused goes back to done
function repairSession(sid) {
  return updateDoc(sessionRef(sid), { state: 'done' }).catch(() => { });
}

// How long a live record has run, in seconds, at `now`
function liveElapsed(r, now) {
  return r.elapsedBefore + (r.state === 'running' ? Math.max(0, (now - r.runStartedAt) / 1000) : 0);
}

// Nobody has kept a running record alive (tab closed, laptop asleep, phone locked): it is paused where it was lost
function asLost(r) {
  return { ...r, state: 'paused', runStartedAt: null, elapsedBefore: liveElapsed(r, r.lastSeen) };
}

// What this tab should do about the live records Firestore reports.
// local: this tab's running / paused timer { sid, state, elapsedBefore, runStartedAt }, or null when idle.
// recs: live records as { id, ...data }, startedAt in ms.
// Returns one of
//   { kind: 'none' }
//   { kind: 'adopt', rec, lostAt }  follow a session started or changed elsewhere. lostAt > 0: nobody tracked it since
//                                   then, so rec is already paused there and the tab should ask (Keep going / Stop at)
//   { kind: 'ended' }               ours was finished or deleted elsewhere
//   { kind: 'yield', rec, lostAt }  two sessions ran at once (both started offline): the earlier one wins.
//                                   Ours gets finished as it is, then the tab follows rec
function planLive(local, recs, now) {
  const live = recs.filter(r => !isFinished(r))
    .sort((a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : 1));
  const follow = (kind, r) => r.state === 'running' && now - r.lastSeen > STALE_MS
    ? { kind, rec: asLost(r), lostAt: r.lastSeen }
    : { kind, rec: r, lostAt: 0 };
  if (!local) return live.length ? follow('adopt', live[0]) : { kind: 'none' };
  const mine = live.find(r => r.id === local.sid);
  if (!mine) return { kind: 'ended' };
  if (live[0].id !== local.sid) return follow('yield', live[0]);
  const inStep = mine.state === local.state && mine.elapsedBefore === local.elapsedBefore && mine.runStartedAt === local.runStartedAt;
  return inStep ? { kind: 'none' } : { kind: 'adopt', rec: mine, lostAt: 0 };
}

// One-time, until 2027-02-01: builds before Dec 2026 kept a session in localStorage (dwt_crash_recovery) until saved.
// A finished one is saved; a running one becomes a paused session to keep going or stop. Then the key is removed.
function importOldBackup(raw, now = Date.now()) {
  if (!raw || !(raw.elapsed >= MIN_SESSION_SECS)) return null;
  const t = { sid: raw.sid || crypto.randomUUID(), state: 'paused', mode: raw.mode, label: raw.label || '',
    pomoDuration: raw.pomoDuration, startedAt: raw.startedAt, elapsedBefore: raw.elapsed, runStartedAt: null };
  if (raw.endedAt) {
    return setDoc(sessionRef(t.sid), { ...liveFields(t, now), ...(raw.extra || {}), state: 'done',
      endedAt: Timestamp.fromMillis(raw.endedAt), duration: raw.elapsed }, { merge: true }).catch(reportSaveError);
  }
  return setDoc(sessionRef(t.sid), liveFields(t, now)).catch(reportSaveError);
}
