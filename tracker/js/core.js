'use strict';
// Config, analytics, constants, DOM refs, themes registry, timer + Firebase state, sign-in, init, date helpers, session delete / rename, shared helpers.

const { initializeApp, getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, browserLocalPersistence, setPersistence, getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, addDoc, updateDoc, deleteDoc, doc, setDoc, getDoc, runTransaction, query, where, orderBy, onSnapshot, getDocs, Timestamp } = window.firebaseSdk;


// ─── Firebase Config ─────────────────────────────────────────────────────────
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBbncSssOO5CYfjSw8h1EW9M_-etbB2ouY",
  authDomain: "concise-slate-234717.firebaseapp.com",
  databaseURL: "https://concise-slate-234717.firebaseio.com",
  projectId: "concise-slate-234717",
  storageBucket: "concise-slate-234717.firebasestorage.app",
  messagingSenderId: "83776199556",
  appId: "1:83776199556:web:e8924f4c648368ef"
};

// ─── Analytics helper ────────────────────────────────────────────────────────
function gaEvent(name, params) {
  if (typeof gtag !== 'undefined') gtag('event', name, params || {});
}

// ─── Constants ───────────────────────────────────────────────────────────────
const HOUR_S = 3600;
const RING_R = 112;
const RING_CIRC = 2 * Math.PI * RING_R;
const CX = 130, CY = 130;

// ─── DOM refs ────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const isQuiet = () => document.documentElement.hasAttribute('data-quiet');   // the journal is hidden on this device

// ─── Theme registry ──────────────────────────────────────────────────────────
// Each theme is a set of CSS variables plus ring colours and (optionally) its own fonts.
const FONT = {
  syne: "'Syne', sans-serif", dmSans: "'DM Sans', sans-serif", jb: "'JetBrains Mono', monospace",
  fraunces: "'Fraunces', serif", manrope: "'Manrope', sans-serif", plexMono: "'IBM Plex Mono', monospace",
  outfit: "'Outfit', sans-serif", dmMono: "'DM Mono', monospace", sora: "'Sora', sans-serif",
  grotesk: "'Space Grotesk', sans-serif", spaceMono: "'Space Mono', monospace", jakarta: "'Plus Jakarta Sans', sans-serif",
  fira: "'Fira Code', monospace", unbounded: "'Unbounded', sans-serif", inter: "'Inter', sans-serif",
  playfair: "'Playfair Display', serif", lora: "'Lora', serif", work: "'Work Sans', sans-serif", nunito: "'Nunito', sans-serif",
  montserrat: "'Montserrat', sans-serif", newsreader: "'Newsreader', serif", kalam: "'Kalam', cursive",
};
const fontUrl = (...fams) => 'https://fonts.googleapis.com/css2?' + fams.map(f => 'family=' + f).join('&') + '&display=swap';
function makeTheme(name, kind, c, f) {
  return {
    name, kind, meta: c.meta || c.bg, gradient: c.gradient || null,
    ring: c.ring || { idle: c.accent, running: c.accent, paused: c.muted },
    fontUrl: f.url || null,
    vars: {
      '--bg': c.bg, '--card': c.card, '--border': c.border, '--text': c.text, '--muted': c.muted,
      '--blue': c.accent, '--green': c.goal, '--on-accent': c.onAccent, '--on-goal': c.onGoal,
      '--dial-inner': c.dialInner, '--dial-outer': c.bg, '--tick-major': c.tickMajor, '--tick-minor': c.tickMinor,
      '--ring-track': c.track, '--ring-grad-a': (c.gradient || [c.accent])[0], '--ring-grad-b': (c.gradient || [c.accent, c.accent])[1],
      '--chart-hit': c.hit, '--chart-below': c.below, '--chart-zero': c.zero, '--chart-grid': c.grid,
      '--chart-goal': c.chartGoal || c.goal, '--chart-tip': c.tip, '--grad-c': (c.gradient || [])[1] || c.hit,
      '--f-head': f.head, '--f-body': f.body, '--f-mono': f.mono,
    },
  };
}
const GOOGLE_RING = { idle: '#4285F4', running: '#34A853', paused: '#FBBC05' };
const THEMES = {
  // ── dark ──
  current: makeTheme('Current', 'dark', { bg: '#0f1117', card: '#1a1b23', border: '#2a2b35', text: '#ffffff', muted: '#9fa6b6', accent: '#4285F4', goal: '#34A853', onAccent: '#ffffff', onGoal: '#ffffff',
    dialInner: '#1e2030', tickMajor: '#3a3d55', tickMinor: '#252736', track: '#1e2030', hit: '#a6c8ff', below: '#3a6fd0', zero: '#3a3d50', grid: '#262833', tip: '#252733', meta: '#181b26', ring: GOOGLE_RING },
    { head: FONT.syne, body: FONT.dmSans, mono: FONT.jb }),
  ember: makeTheme('Ember', 'dark', { bg: '#12100e', card: '#1c1916', border: '#2c2722', text: '#fffaf4', muted: '#aea49a', accent: '#ff7a3d', goal: '#ffd27a', onAccent: '#1a0f08', onGoal: '#1a0f08',
    dialInner: '#1f1b17', tickMajor: '#3d352d', tickMinor: '#26211c', track: '#26211c', hit: '#ffb37a', below: '#a8501f', zero: '#3a332c', grid: '#26211c', tip: '#26211c' },
    { head: FONT.fraunces, body: FONT.manrope, mono: FONT.plexMono, url: fontUrl('Fraunces:opsz,wght@9..144,400..800', 'Manrope:wght@400..800', 'IBM+Plex+Mono:wght@400;500;600') }),
  forest: makeTheme('Forest', 'dark', { bg: '#0c1210', card: '#131c18', border: '#22302a', text: '#f6fffa', muted: '#99aba1', accent: '#4fd28b', goal: '#f2d16b', onAccent: '#06140d', onGoal: '#06140d',
    dialInner: '#16211c', tickMajor: '#2e4037', tickMinor: '#1a2621', track: '#1a2621', hit: '#8ff0bb', below: '#2f7a55', zero: '#2a3a33', grid: '#1a2621', tip: '#1a2621' },
    { head: FONT.outfit, body: FONT.outfit, mono: FONT.dmMono, url: fontUrl('Outfit:wght@400..800', 'DM+Mono:wght@400;500') }),
  nocturne: makeTheme('Nocturne', 'dark', { bg: '#0e0d18', card: '#171527', border: '#272440', text: '#faf9ff', muted: '#a39fc0', accent: '#9b8cff', goal: '#6ee7b7', onAccent: '#100c2a', onGoal: '#100c2a',
    dialInner: '#1a1830', tickMajor: '#363257', tickMinor: '#1e1b33', track: '#1e1b33', hit: '#c9c1ff', below: '#5b4fc4', zero: '#2c2946', grid: '#1e1b33', tip: '#1e1b33' },
    { head: FONT.sora, body: FONT.sora, mono: FONT.jb, url: fontUrl('Sora:wght@400..800') }),
  lime: makeTheme('Mono + Lime', 'dark', { bg: '#0b0b0b', card: '#151515', border: '#262626', text: '#ffffff', muted: '#a1a1a1', accent: '#c6f432', goal: '#ffffff', onAccent: '#0b0b0b', onGoal: '#0b0b0b',
    dialInner: '#181818', tickMajor: '#333333', tickMinor: '#1f1f1f', track: '#1f1f1f', hit: '#c6f432', below: '#4a4a4a', zero: '#2a2a2a', grid: '#1f1f1f', tip: '#1f1f1f' },
    { head: FONT.grotesk, body: FONT.grotesk, mono: FONT.spaceMono, url: fontUrl('Space+Grotesk:wght@400..700', 'Space+Mono:wght@400;700') }),
  ocean: makeTheme('Ocean', 'dark', { bg: '#071417', card: '#0e1f24', border: '#1a3238', text: '#f5feff', muted: '#90adb2', accent: '#2ec4c4', goal: '#ff8f7a', onAccent: '#04191a', onGoal: '#04191a',
    dialInner: '#10242a', tickMajor: '#24434a', tickMinor: '#12292e', track: '#12292e', hit: '#8eeae6', below: '#1f7f86', zero: '#1f363b', grid: '#12292e', tip: '#12292e' },
    { head: FONT.jakarta, body: FONT.jakarta, mono: FONT.fira, url: fontUrl('Plus+Jakarta+Sans:wght@400..800', 'Fira+Code:wght@400..600') }),
  aurora: makeTheme('Aurora', 'dark', { bg: '#0a0f1a', card: '#111827', border: '#1f2a3d', text: '#f8faff', muted: '#97a4bd', accent: '#5eead4', goal: '#fbbf77', onAccent: '#04201c', onGoal: '#04201c',
    dialInner: '#131c2e', tickMajor: '#2a3854', tickMinor: '#172235', track: '#172235', hit: '#99f6e4', below: '#2a8f86', zero: '#22304a', grid: '#172235', tip: '#172235', gradient: ['#5eead4', '#a78bfa'] },
    { head: FONT.jakarta, body: FONT.jakarta, mono: FONT.jb, url: fontUrl('Plus+Jakarta+Sans:wght@400..800') }),
  neon: makeTheme('Neon', 'dark', { bg: '#0d0716', card: '#160d24', border: '#2a1a40', text: '#fdf9ff', muted: '#aa98c3', accent: '#ff3ea5', goal: '#2de2e6', onAccent: '#1a0010', onGoal: '#1a0010',
    dialInner: '#1a0f2b', tickMajor: '#3a2558', tickMinor: '#1f1233', track: '#1f1233', hit: '#ff8ac9', below: '#a0307a', zero: '#2c1d42', grid: '#1f1233', tip: '#1f1233' },
    { head: FONT.unbounded, body: FONT.grotesk, mono: FONT.spaceMono, url: fontUrl('Unbounded:wght@400..800', 'Space+Grotesk:wght@400..700', 'Space+Mono:wght@400;700') }),
  graphite: makeTheme('Graphite', 'dark', { bg: '#111214', card: '#18191c', border: '#2a2c30', text: '#fafafa', muted: '#a1a4a9', accent: '#e8e8e8', goal: '#7dd3a7', onAccent: '#111214', onGoal: '#111214',
    dialInner: '#1b1c1f', tickMajor: '#34363b', tickMinor: '#222428', track: '#222428', hit: '#e8e8e8', below: '#575757', zero: '#2c2e33', grid: '#222428', tip: '#222428' },
    { head: FONT.inter, body: FONT.inter, mono: FONT.jb, url: fontUrl('Inter:wght@400..800') }),
  // ── light ──
  arctic: makeTheme('Arctic', 'light', { bg: '#f0f2f8', card: '#ffffff', border: '#dde1ee', text: '#1a1b2e', muted: '#8892a4', accent: '#4285F4', goal: '#34A853', onAccent: '#ffffff', onGoal: '#ffffff',
    dialInner: '#e8eaf5', tickMajor: '#c0c5d8', tickMinor: '#dde1ee', track: '#e2e6f5', hit: '#1748a3', below: '#5e93f2', zero: '#cfd4e2', grid: '#e8ebf3', tip: '#ffffff', chartGoal: '#1e8e3e', meta: '#e4e7f0', ring: GOOGLE_RING },
    { head: FONT.syne, body: FONT.dmSans, mono: FONT.jb }),
  dawn: makeTheme('Dawn', 'light', { bg: '#fdf6ec', card: '#fffdf9', border: '#f1e4cf', text: '#2b2116', muted: '#8f7e69', accent: '#c27c00', goal: '#357199', onAccent: '#2b1a00', onGoal: '#ffffff',
    dialInner: '#fbf0de', tickMajor: '#e0cdb0', tickMinor: '#f1e4cf', track: '#f5ead8', hit: '#9a5f00', below: '#e3a23a', zero: '#efe3cf', grid: '#f3ead9', tip: '#fffdf9' },
    { head: FONT.playfair, body: FONT.dmSans, mono: FONT.dmMono, url: fontUrl('Playfair+Display:wght@400..800', 'DM+Mono:wght@400;500') }),
  matcha: makeTheme('Matcha', 'light', { bg: '#eef2e8', card: '#fbfcf8', border: '#d9e2cf', text: '#1d2618', muted: '#73806a', accent: '#4c7a2e', goal: '#a95c18', onAccent: '#ffffff', onGoal: '#ffffff',
    dialInner: '#e5ecdc', tickMajor: '#c3cfb6', tickMinor: '#d9e2cf', track: '#e1e8d8', hit: '#3f6a26', below: '#8fb56f', zero: '#dde5d4', grid: '#e4eadc', tip: '#fbfcf8' },
    { head: FONT.lora, body: FONT.work, mono: FONT.plexMono, url: fontUrl('Lora:wght@400..700', 'Work+Sans:wght@400..800', 'IBM+Plex+Mono:wght@400;500;600') }),
  sakura: makeTheme('Sakura', 'light', { bg: '#fbf3f4', card: '#fffafa', border: '#f0dde1', text: '#2a1a1f', muted: '#93797f', accent: '#c43f60', goal: '#477e61', onAccent: '#ffffff', onGoal: '#ffffff',
    dialInner: '#f8e9ec', tickMajor: '#e5c6cd', tickMinor: '#f0dde1', track: '#f4e3e7', hit: '#b8344f', below: '#e8889e', zero: '#efdfe3', grid: '#f4e7ea', tip: '#fffafa' },
    { head: FONT.nunito, body: FONT.nunito, mono: FONT.fira, url: fontUrl('Nunito:wght@400..900', 'Fira+Code:wght@400..600') }),
};
let activeTheme = null;
// Font choices in Settings. App font (themePrefs.appFont): a matched set over any theme's own fonts, null = the theme's.
// Writing font (themePrefs.writeFont): the open writing box and saved journal entries, null = same as the app
const NEWSREADER = 'Newsreader:ital,opsz,wght@0,6..72,400..800;1,6..72,400..800';
const APP_FONTS = {
  theme: ['Theme', null],
  clean: ['Clean', { head: FONT.jakarta, body: FONT.jakarta, mono: FONT.jb, url: fontUrl('Plus+Jakarta+Sans:wght@400..800') }],
  rounded: ['Rounded', { head: FONT.outfit, body: FONT.outfit, mono: FONT.dmMono, url: fontUrl('Outfit:wght@400..800', 'DM+Mono:wght@400;500') }],
  montserrat: ['Montserrat', { head: FONT.montserrat, body: FONT.montserrat, mono: FONT.dmMono, url: fontUrl('Montserrat:wght@400..800', 'DM+Mono:wght@400;500') }],
  bookish: ['Bookish', { head: FONT.newsreader, body: FONT.newsreader, mono: FONT.dmMono, url: fontUrl(NEWSREADER, 'DM+Mono:wght@400;500') }],
  technical: ['Technical', { head: FONT.grotesk, body: FONT.grotesk, mono: FONT.spaceMono, url: fontUrl('Space+Grotesk:wght@400..700', 'Space+Mono:wght@400;700') }],
};
const WRITE_FONTS = {
  app: ['Match app', null],
  newsreader: ['Newsreader', { family: FONT.newsreader, url: fontUrl(NEWSREADER) }],
  kalam: ['Kalam', { family: FONT.kalam, url: fontUrl('Kalam:wght@400;700') }],
};
// Accent styles for the theme picker's Gradient option: the main timer button and the timer ring.
const ACCENTS = { solid: 'Solid', sheen: 'Sheen', analogous: 'Analogous', goal: 'Goal' };
// Watch face: its shape (themePrefs.face) and one colour override for every face (themePrefs.faceColor; 'theme' keeps the theme's ring colour)
const WATCH_FACES = { classic: 'Classic', dots: 'Dots', minimal: 'Minimal' };
const FACE_COLORS = { theme: ['Theme', null], ember: ['Ember', '#ff7a3d'], violet: ['Violet', '#9b8cff'], pink: ['Pink', '#ff3ea5'], teal: ['Teal', '#2ec4c4'] };
// Priority to-dos are marked like a highlighter pen (themePrefs.ink): 'theme' takes the theme's own ink, 'none' a plain grey stroke.
// [name, ink on dark themes, ink on light ones]; dark letters read on all of them
const INKS = { theme: ['Theme'], none: ['No colour'], yellow: ['Yellow', '#F6CF4F', '#FFE27A'], apricot: ['Apricot', '#FFB870', '#FFD0A0'], coral: ['Coral', '#FF9F92', '#FFC0B7'], pink: ['Pink', '#FF9ECB', '#FFC3E0'],
  lilac: ['Lilac', '#C5B2FF', '#DACDFF'], sky: ['Sky', '#8FD2FF', '#B5E1FF'], mint: ['Mint', '#7FE0B3', '#A9EFCF'], lime: ['Lime', '#CDEB5A', '#DDF38C'] };
const THEME_INK = { current: '#F6CF4F', ember: '#FFD27A', forest: '#F2D16B', nocturne: '#7FE8C0', lime: '#C6F432', ocean: '#FF9F8C', aurora: '#FBBF77', neon: '#2DE2E6', graphite: '#E8E8E8',
  arctic: '#FFE27A', dawn: '#FFCF94', matcha: '#CFE68A', sakura: '#FFC0D0' };
// The ink's colour on a theme; null: no colour
const inkOn = (ink, id) => ink === 'none' ? null : INKS[ink]?.[THEMES[id]?.kind === 'light' ? 2 : 1] || THEME_INK[id] || THEME_INK.current;
let faceTint = null;   // the colour in use from FACE_COLORS, set by applyTheme (setRingColor also runs before themePrefs exists)
const RELATIVE_COLOR = CSS.supports('color', 'oklch(from red l c h)');
// [from, to] for a base colour (a hex or var(); the result goes into CSS); keep in step with the [data-accent] CSS
const ACCENT_PAIR = {
  sheen: c => [`color-mix(in oklab, ${c} 80%, white)`, `color-mix(in oklab, ${c} 86%, black)`],
  analogous: c => [c, RELATIVE_COLOR ? `oklch(from ${c} l c calc(h + 35))` : c],
  // a ring that's already the goal colour (the Google ring while running) blends into the accent instead
  goal: (c, t) => [c, t && c.toLowerCase() === t.vars['--green'].toLowerCase() ? t.vars['--blue'] : 'var(--green)'],
};
const statusDot    = $('statusDot');
const authStatus   = $('authStatus');
const errorBanner  = $('errorBanner');
const timerDisplay = $('timerDisplay');
const timerLabel   = $('timerStateLabel');
const ringProgress = $('ringProgress');
const ringArc = $('ringArc');
const ringGlow     = $('ringGlow');
const ringTip      = $('ringTip');
const labelInput   = $('labelInput');
const btnRow       = $('btnRow');
const sessionsList = $('sessionsList');
const todayTotal   = $('todayTotal');
const bulkBar      = $('bulkBar');
const bulkInfo     = $('bulkInfo');
const loginOverlay = $('loginOverlay');

// ─── Ring setup ──────────────────────────────────────────────────────────────
ringProgress.style.strokeDasharray = `${RING_CIRC}`;
ringProgress.style.strokeDashoffset = `${RING_CIRC}`;
ringGlow.style.strokeDasharray = `${RING_CIRC}`;
ringGlow.style.strokeDashoffset = `${RING_CIRC}`;

// Generate tick marks — 12 short lines INSIDE the ring arc, plus 15/30/45/60 numerals
// Rebuilt when the watch face changes (applyTheme). Classic: 12 short lines. Dots: 60 dots, every 5th larger.
function buildTicks() {
  const g = $('ticks');
  g.replaceChildren();
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const dots = document.documentElement.dataset.face === 'dots';
  const minimal = document.documentElement.dataset.face === 'minimal';   // no tick marks at all (numerals stay)
  for (let i = 0; i < 60; i += dots ? 1 : 5) {
    const angle = (i / 60) * 2 * Math.PI;   // the svg is rotated -90°, so angle 0 is the top
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const outerR = RING_R - 5.5;            // just clear of the arc stroke
    const innerR = outerR - 5.5;
    if (dots) {
      // centred on a tick 0.9× the classic length, anchored at the outer end
      const r = outerR - 5.5 * 0.9 / 2;
      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('cx', CX + r * cos); dot.setAttribute('cy', CY + r * sin);
      dot.setAttribute('r', i % 5 === 0 ? 1.8 : 1.1);
      // halfway from the tick colour toward the muted text colour; CSS vars so it follows theme switches
      dot.style.fill = 'color-mix(in srgb, var(--tick-major) 50%, var(--muted))';
      g.appendChild(dot);
    } else if (!minimal) {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', CX + outerR * cos); line.setAttribute('y1', CY + outerR * sin);
      line.setAttribute('x2', CX + innerR * cos); line.setAttribute('y2', CY + innerR * sin);
      // CSS vars (not computed values) so the ticks follow theme switches; faded slightly toward the page
      line.style.stroke = 'color-mix(in srgb, var(--tick-major) 80%, var(--bg))';
      line.setAttribute('stroke-width', '2');
      line.setAttribute('stroke-linecap', 'round');
      g.appendChild(line);
    }
    if (i % 15 === 0) {
      const r = innerR - 10, x = CX + r * cos, y = CY + r * sin;
      const num = document.createElementNS(SVG_NS, 'text');
      num.setAttribute('x', x); num.setAttribute('y', y);
      num.setAttribute('transform', `rotate(90 ${x} ${y})`);   // undo the svg's -90° so the numeral stands upright
      num.setAttribute('text-anchor', 'middle');
      num.setAttribute('dominant-baseline', 'central');
      num.setAttribute('font-size', '11');
      num.style.fontFamily = "Georgia, 'Times New Roman', serif";
      num.style.fill = 'var(--muted)';
      num.dataset.q = i;
      num.textContent = i === 0 ? 60 : i;
      g.appendChild(num);
    }
  }
}
buildTicks();

// The numerals read as minutes at each quarter of the ring: a 25 min pomodoro gets 6 / 13 / 19 / 25, the stopwatch 15 / 30 / 45 / 60
function setDialNumerals() {
  const span = timerMode === 'pomodoro' ? pomodoroDuration : HOUR_S;
  document.querySelectorAll('#ticks text').forEach(t => {
    t.textContent = Math.round((Number(t.dataset.q) || 60) * span / 3600);
  });
}

// ─── Timer state ─────────────────────────────────────────────────────────────
let timerState = 'idle'; // idle | running | paused
let pipTimeEl = null, pipStateEl = null, pipModeEl = null, pipCountEl = null, pipTaskEl = null, pipArcEl = null;
let timerMode = 'pomodoro';      // 'stopwatch' | 'pomodoro'
let pomodoroDuration = 25 * 60;  // seconds
let pomodoroComplete = false;
let elapsed = 0;         // total seconds elapsed
let intervalId = null;
const MIN_SESSION_SECS = 5 * 60; // 5 minutes
let startTs = null;      // performance.now() snapshot when last started/resumed
let timerStartedAt = null; // Date for Firestore
let activeSid = null;      // id of the running/paused session, shared across devices
setDialNumerals();
const endedSids = new Set(); // sessions this tab ended: ignored if the live listener still reports them before the end lands
let runStartedWall = 0;    // Date.now() when the current run started (elapsed = time before it)
let lastTickAt = 0;        // Date.now() of the last tick — a big gap means the device slept
let lastPingAt = 0;        // last heartbeat (lastSeen on the session record)
let lostAt = 0;            // when tracking was lost, while the lost-session card is open
let checkingGap = false;
const STALE_MS = 3 * 60 * 1000; // no heartbeat for this long = nobody was tracking

// ─── Firebase state ──────────────────────────────────────────────────────────
let db = null;
let auth = null;
let uid = null;
let todayUnsubscribe = null;
let todaySessions = [];

// ─── Journal state ───────────────────────────────────────────────────────────
// Today's entries, newest first (Timer screen). Once the Journal tab has loaded everything, these are
// the same objects as in jrAll, so an edit or tick on one shows on both.
let journalEntries = [];
// Old builds logged every finished session ("25m · label") as a journal entry; those stay in storage
// but are no longer shown — the journal is for notes, intentions and reflections.
const isNoteEntry = e => e.type !== 'pomodoro' && e.type !== 'stopwatch';
// Open to-dos from earlier days, loaded with today's entries for the panel beside the clock.
// Ticking one off keeps it listed (struck through) until the next load.
let carryTodos = [];
let upTodos = [];     // To-dos for a later day: not in any other list until that day comes
let ideaNotes = [];   // Ideas from earlier days, for the panel's Ideas tab
const jrLists = () => [journalEntries, jrAll || [], carryTodos, ideaNotes, upTodos];
const jrFind = id => jrLists().map(l => l.find(e => e.id === id)).find(Boolean);

// Journal tab
let jrAll = null;          // every note entry, newest first; loaded when the Journal tab opens
let jrLoadedAt = 0;
let jrSel = todayStr();    // day shown in the Day pane
let jrQuery = '';
let jrFilter = 'all';      // 'all' | 'todo' | 'ideas' | an entry type (quick, insight, pre, …) | '#tag'
const jrSessionCache = {}; // date -> sessions, for the 🍅 dividers on past days

// Shutdown ritual (see "Shutdown ritual" section below)
const SD_PREFS_KEY = 'dwt_shutdown_prefs';
let sdPrefs = (() => { try { return { at: '18:00', ...JSON.parse(localStorage.getItem(SD_PREFS_KEY) || '{}') }; } catch { return { at: '18:00' }; } })();
let sdDays = {};          // date -> shutdown record { closedAt, decisions, plans, … }
let sdFlow = null;        // the ritual's working state while its sheet is open
let sdStatsPeek = false;  // "Show them anyway" on the Stats tab after closing

// ─── Email/Password Auth ─────────────────────────────────────────────────────
const loginEmail    = $('loginEmail');
const loginPassword = $('loginPassword');
const loginMsg      = $('loginMsg');
const btnLogin      = $('btnLogin');
const btnRegister   = $('btnRegister');

$('loginForm').addEventListener('submit', () => btnLogin.click());
btnLogin.addEventListener('click', async () => {
  const email = loginEmail.value.trim();
  const pass  = loginPassword.value;
  if (!email || !pass) return;
  btnLogin.textContent = 'Signing in…';
  btnLogin.disabled = true;
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    gaEvent('login', { method: 'email' });
  } catch (err) {
    loginMsg.textContent = friendlyAuthError(err.code);
    loginMsg.style.color = 'var(--red)';
    btnLogin.textContent = 'SIGN IN';
    btnLogin.disabled = false;
  }
});

btnRegister.addEventListener('click', async () => {
  const email = loginEmail.value.trim();
  const pass  = loginPassword.value;
  if (!email || !pass) return;
  btnRegister.textContent = 'Creating…';
  btnRegister.disabled = true;
  try {
    await createUserWithEmailAndPassword(auth, email, pass);
    gaEvent('sign_up', { method: 'email' });
  } catch (err) {
    loginMsg.textContent = friendlyAuthError(err.code);
    loginMsg.style.color = 'var(--red)';
    btnRegister.textContent = 'Create account';
    btnRegister.disabled = false;
  }
});

loginPassword.addEventListener('keydown', e => { if (e.key === 'Enter') btnLogin.click(); });

$('btnGoogle').addEventListener('click', async () => {
  const btn = $('btnGoogle');
  btn.textContent = 'Signing in…';
  btn.disabled = true;
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    loginMsg.textContent = friendlyAuthError(err.code);
    loginMsg.style.color = 'var(--red)';
    btn.disabled = false;
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>Continue with Google`;
  }
});

function friendlyAuthError(code) {
  const map = {
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/user-not-found': 'No account with that email.',
    'auth/wrong-password': 'Wrong password.',
    'auth/email-already-in-use': 'Account already exists. Sign in instead.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/invalid-email': 'Invalid email address.',
    'auth/operation-not-allowed': 'Google sign-in not enabled. Enable it in Firebase Console.',
    'auth/unauthorized-domain': 'This domain is not authorised in Firebase Console.',
    'auth/popup-closed-by-user': '',
    'auth/cancelled-popup-request': '',
  };
  return map[code] ?? 'Auth error: ' + code;
}

// ─── Init ─────────────────────────────────────────────────────────────────────

async function initFirebase(cfg) {
  try {
    const app = initializeApp(cfg);
    auth = getAuth(app);
    // Offline cache: a session finished offline is kept on disk and sent once back online
    try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
    catch { db = getFirestore(app); }

    await setPersistence(auth, browserLocalPersistence);

    onAuthStateChanged(auth, user => {
      if (user) {
        uid = user.uid;
        authStatus.textContent = user.email;
        statusDot.style.background = 'var(--green)';
        loginOverlay.style.display = 'none';
        subscribeToday();
        renderStats();
        runJournalV2Migration();
        checkRevisitTrigger();
        importOldLocalBackup();
        subscribeLive();
        pullThemePrefs();
        pullFocusPrefs();
        loadFood();
        loadPhone();
      } else {
        uid = null;
        tpForget();
        unloadFood();
        unloadPhone();
        statusDot.style.background = 'var(--muted)';
        authStatus.textContent = 'signed out';
        loginOverlay.style.display = 'flex';
      }
    });
  } catch (err) {
    showError('Firebase error: ' + err.message);
    statusDot.style.background = 'var(--red)';
    authStatus.textContent = 'offline';
  }
}

// ─── Date helpers ─────────────────────────────────────────────────────────────
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function dateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function fmtHMS(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function fmtHM(secs) {
  if (secs < 60) return secs + 's';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h === 0) return m + 'm';
  return h + 'h ' + (m > 0 ? m + 'm' : '');
}

function fmtHMfull(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return h + 'h ' + m + 'm';
}

function dayLabel(dateString) {
  const d = new Date(dateString + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

// Normalise timestamp → milliseconds (a Firestore Timestamp, or plain ms)
function tsMs(ts) {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts.seconds) return ts.seconds * 1000;
  return Number(ts);
}

// ─── Firestore subscriptions ───────────────────────────────────────────────
// The list follows today's date: an open tab re-subscribes once the date changes (checked every 30 s)
let todaySubDate = null;
setInterval(() => { if (todaySubDate && todaySubDate !== todayStr()) subscribeToday(); }, 30000);

function subscribeToday() {
  todaySubDate = todayStr();
  if (!uid || !db) return;
  if (todayUnsubscribe) todayUnsubscribe();

  loadJournalEntries();

  const col = collection(db, 'users', uid, 'sessions');
  const q = query(col, where('date', '==', todayStr()));

  // Metadata changes too, so a card's "not synced yet" mark clears the moment the server has it
  todayUnsubscribe = onSnapshot(q, { includeMetadataChanges: true }, snap => {
    todaySessions = snap.docs
      .map(d => ({ id: d.id, ...d.data(), unsynced: d.metadata.hasPendingWrites }))
      .filter(isFinished)   // the running session is shown by the timer, and counted once it ends
      .sort((a, b) => (b.startedAt?.seconds || 0) - (a.startedAt?.seconds || 0));
    renderSessions();
  }, err => {
    showError('Firestore: ' + err.message);
  });
}

// ─── Session delete / rename ──────────────────────────────────────────────────
async function deleteSession(sessionId) {
  if (!uid || !db) return;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (err) {
    showError('Delete failed: ' + err.message);
  }
}

async function updateLabel(sessionId, label) {
  if (!uid || !db) return;
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', sessionId), { label });
  } catch (err) {
    showError('Update failed: ' + err.message);
  }
}

// ─── Multi-select ────────────────────────────────────────────────────────────
let selectMode = false;
const selectedIds = new Set();

function enterSelectMode() {
  selectMode = true;
  sessionsList.classList.add('select-mode');
  bulkBar.classList.add('visible');
}

function exitSelectMode() {
  selectMode = false;
  selectedIds.clear();
  sessionsList.classList.remove('select-mode');
  bulkBar.classList.remove('visible');
  sessionsList.querySelectorAll('.session-card.selected').forEach(c => c.classList.remove('selected'));
}

function updateBulkBar() {
  bulkInfo.textContent = `${selectedIds.size} selected`;
}

$('bulkCancel').addEventListener('click', exitSelectMode);

$('bulkDelete').addEventListener('click', async () => {
  if (!selectedIds.size) return;
  const count = selectedIds.size;
  if (!confirm(`Delete ${count} session${count > 1 ? 's' : ''}?`)) return;
  const ids = [...selectedIds];
  exitSelectMode();
  await Promise.all(ids.map(id => deleteSession(id)));
});

// ─── Shared helpers (used by every file, so they load first) ─────────────────
function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtTimeRange(startTs, endTs) {
  const fmt = ts => {
    if (!ts) return '?';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };
  return `${fmt(startTs)} – ${fmt(endTs)}`;
}

function timeInputToMs(val) {
  if (!val) return null;
  const [h, m] = val.split(':').map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0);
  return d.getTime();
}

// The on-screen keyboard and anything fixed to the bottom. While a sheet with a text field is open, --kb on <html> is how
// much of the page's bottom the keyboard covers; app.css lifts the sheets by it. Android resizes the page itself
// (interactive-widget in index.html), so there it measures 0 and nothing is lifted twice; iOS needs it.
const kbSheets = new Set();
let kbProbe = null;
function kbUpdate() {
  const vv = window.visualViewport, page = kbProbe.getBoundingClientRect().height;   // what position: fixed is laid out in
  const typing = page - vv.height * vv.scale > 80;   // not just pinch-zoomed, or a browser bar sliding
  document.documentElement.style.setProperty('--kb', `${typing ? Math.max(0, Math.round(page - vv.offsetTop - vv.height)) : 0}px`);
  const a = document.activeElement;
  if ([...kbSheets].some(el => el.contains(a))) a.scrollIntoView({ block: 'nearest' });
}
// Call with true when a sheet opens and false when it closes; it listens only while one is open
function kbTrack(el, on) {
  const vv = window.visualViewport, was = kbSheets.size;
  if (on) kbSheets.add(el); else kbSheets.delete(el);
  if (!vv || !was === !kbSheets.size) return;
  document.documentElement.classList.toggle('kb-sheet', on);
  if (on) {
    if (!kbProbe) {
      kbProbe = document.createElement('div');
      kbProbe.style.cssText = 'position:fixed;top:0;bottom:0;width:0;visibility:hidden;pointer-events:none';
      document.body.append(kbProbe);
    }
    vv.addEventListener('resize', kbUpdate);
    vv.addEventListener('scroll', kbUpdate);
    kbUpdate();
  } else {
    vv.removeEventListener('resize', kbUpdate);
    vv.removeEventListener('scroll', kbUpdate);
    document.documentElement.style.removeProperty('--kb');
  }
}

function showToast(emoji, title, sub) {
  document.querySelector('.milestone-toast')?.remove();
  const t = document.createElement('div');
  t.className = 'milestone-toast';
  t.innerHTML = `<div class="milestone-toast-emoji">${emoji}</div><div><div class="milestone-toast-title">${title}</div>${sub ? `<div class="milestone-toast-sub">${sub}</div>` : ''}</div>`;
  document.body.appendChild(t);
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('show')));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 4000);
}

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.classList.add('show');
  setTimeout(() => errorBanner.classList.remove('show'), 6000);
}
