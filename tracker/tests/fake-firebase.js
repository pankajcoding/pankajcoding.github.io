// A stand-in for the Firebase SDK, for tests/e2e.html only: an always signed-in user and a Firestore kept in
// localStorage (so a reload keeps it, like Firestore's disk cache). Also a clock you can move: __shift(ms).
// Only what the tracker calls is here. Not loaded by the real page.
(() => {
  const KEY = 'fakefs';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let docs = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(docs));
  const listeners = new Set();
  const notify = () => queueMicrotask(() => listeners.forEach(l => l()));

  // Clock: Date.now / new Date() / performance.now all move together
  let shift = +sessionStorage.getItem('shift') || 0;   // kept across reloads, like real time
  const RealDate = Date, realPerf = performance.now.bind(performance);
  window.__shift = ms => { shift += ms; sessionStorage.setItem('shift', shift); };
  window.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); }
    static now() { return RealDate.now() + shift; }
  };
  performance.now = () => realPerf() + shift;

  class Timestamp {
    constructor(ms) { this.ms = ms; this.seconds = Math.floor(ms / 1000); this.nanoseconds = 0; }
    static fromMillis(ms) { return new Timestamp(ms); }
    static fromDate(d) { return new Timestamp(d.getTime()); }
    toMillis() { return this.ms; }
    toDate() { return new Date(this.ms); }
  }
  // Stored as { __ts: ms }, read back as Timestamps
  const enc = v => v instanceof Timestamp ? { __ts: v.ms } : Array.isArray(v) ? v.map(enc)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) : v;
  const dec = v => v && typeof v === 'object' && '__ts' in v ? new Timestamp(v.__ts) : Array.isArray(v) ? v.map(dec)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)])) : v;

  const ref = path => ({ path, id: path.split('/').pop(), kind: 'doc' });
  const col = path => ({ path, kind: 'col' });
  const collection = (_db, ...p) => col(p.join('/'));
  const doc = (base, ...p) => base.kind === 'col' ? ref([base.path, ...(p.length ? p : [crypto.randomUUID()])].join('/')) : ref(p.join('/'));
  const snapOf = (path) => ({ id: path.split('/').pop(), exists: () => path in docs, data: () => path in docs ? dec(docs[path]) : undefined,
    metadata: { hasPendingWrites: false } });
  const ms = v => v && typeof v === 'object' && '__ts' in v ? v.__ts : v;
  const match = (d, w) => {
    const v = ms(d[w.f]), x = ms(w.v);
    return w.op === '==' ? v === x : w.op === 'in' ? x.includes(v) : w.op === '<' ? v < x : true;
  };
  const run = q => {
    const c = q.kind === 'col' ? q : q.col;
    const prefix = c.path + '/';
    let ids = Object.keys(docs).filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'));
    for (const w of q.wheres || []) ids = ids.filter(p => match(docs[p], w));
    if (q.order) ids.sort((a, b) => (ms(docs[a][q.order.f]) < ms(docs[b][q.order.f]) ? -1 : 1) * (q.order.dir === 'desc' ? -1 : 1));
    const list = ids.map(snapOf);
    return { docs: list, empty: !list.length, size: list.length };
  };
  const query = (c, ...parts) => ({ col: c, wheres: parts.filter(p => p.op), order: parts.find(p => p.dir) });
  const where = (f, op, v) => ({ f, op, v });
  const orderBy = (f, dir = 'asc') => ({ f, dir });

  const put = (r, data, merge) => { docs[r.path] = enc(merge && docs[r.path] ? { ...dec(docs[r.path]), ...data } : data); save(); notify(); };
  // As in Firestore, setDoc with merge goes into nested maps; updateDoc replaces them
  const isMap = v => v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Timestamp);
  const deep = (a, b) => ({ ...a, ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, isMap(v) && isMap(a[k]) ? deep(a[k], v) : v])) });
  const setDoc = async (r, data, opts) => put(r, opts?.merge && docs[r.path] ? deep(dec(docs[r.path]), data) : data);
  const updateDoc = async (r, data) => {
    if (!(r.path in docs)) throw Object.assign(new Error('No document to update: ' + r.path), { code: 'not-found' });
    put(r, data, true);
  };
  const addDoc = async (c, data) => { const r = doc(c); put(r, data); return r; };
  const deleteDoc = async r => { delete docs[r.path]; save(); notify(); };
  const getDoc = async r => snapOf(r.path);
  // A slow or failing journal: sessionStorage fakefs_gate = milliseconds, or 'fail' (kept over a reload)
  const getDocs = async q => {
    const gate = (q.path || q.col.path).endsWith('/journal') && sessionStorage.getItem('fakefs_gate');
    if (gate === 'fail') throw new Error('gate');
    if (gate) await new Promise(r => setTimeout(r, +gate));
    return run(q);
  };
  const runTransaction = async (_db, fn) => fn({ get: async r => snapOf(r.path), set: (r, d) => put(r, d), update: (r, d) => put(r, d, true), delete: r => deleteDoc(r) });
  const onSnapshot = (target, ...rest) => {
    const cb = rest.find(x => typeof x === 'function');
    const fire = () => cb(target.kind === 'doc' ? snapOf(target.path) : run(target));
    listeners.add(fire);
    // Another tab of the test page writing (the storage event) counts as a change here
    const onStorage = e => { if (e.key === KEY) { docs = load(); fire(); } };
    addEventListener('storage', onStorage);
    queueMicrotask(fire);
    return () => { listeners.delete(fire); removeEventListener('storage', onStorage); };
  };

  const user = { uid: 'e2e', email: 'e2e@test.local' };
  window.firebaseSdk = {
    initializeApp: () => ({}), getAuth: () => ({}), setPersistence: async () => { }, browserLocalPersistence: {},
    onAuthStateChanged: (_a, cb) => setTimeout(() => cb(user), 0),
    signInWithEmailAndPassword: async () => { }, createUserWithEmailAndPassword: async () => { },
    signInWithPopup: async () => { }, GoogleAuthProvider: class { },
    getFirestore: () => ({}), initializeFirestore: () => ({}), persistentLocalCache: () => ({}), persistentMultipleTabManager: () => ({}),
    collection, doc, addDoc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, runTransaction, query, where, orderBy, onSnapshot, Timestamp,
  };
  window.__fs = { all: () => Object.fromEntries(Object.entries(docs).map(([k, v]) => [k, dec(v)])), reset: () => { docs = {}; save(); shift = 0; sessionStorage.removeItem('shift'); } };
})();
