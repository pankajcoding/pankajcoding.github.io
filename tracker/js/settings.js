'use strict';
// Theme picker: themes, watch face, gradient, writing paper.

// ─── Theme toggle ────────────────────────────────────────────────────────────
const themeToggle = $('themeToggle');
const themeColorMeta = document.getElementById('themeColorMeta');
const THEME_PREFS_KEY = 'dwt_theme_prefs';
const systemDark = matchMedia('(prefers-color-scheme: dark)');

// prefs: id = manual pick; dark/light = picks used when following the system; gradient = mesh background on/off;
// accent = timer button and ring style while the gradient is on (ACCENTS / ACCENT_PAIR, by THEMES);
// paper = pattern in the open writing box (PAPERS); paperColor = its paper colour (PAPER_COLORS: [light name, dark name]);
// typewriter = typewriter mode for full-screen writing (a typewriter face, the typing line held in place, a sheet on save)
const PAPERS = { plain: 'Plain', dots: 'Dots', lines: 'Lines', margin: 'Margin', grid: 'Grid' };
const PAPER_COLORS = { none: ['Page', 'Page'], cream: ['Cream', 'Charcoal'], ivory: ['Ivory', 'Graphite'], sky: ['Sky', 'Ink'], sage: ['Sage', 'Sage'] };
// The paper settings, valid ones only; the old single "Paper" choice reads as Dots on Cream
const paperPrefs = () => {
  const old = themePrefs.paper === 'paper';
  return {
    paper: old ? 'dots' : PAPERS[themePrefs.paper] ? themePrefs.paper : 'plain',
    paperColor: PAPER_COLORS[themePrefs.paperColor] && themePrefs.paperColor !== 'none' ? themePrefs.paperColor : old ? 'cream' : 'none',
  };
};
function loadThemePrefs() {
  const base = { id: 'current', follow: false, dark: 'current', light: 'arctic', gradient: false, accent: 'solid', paper: 'plain', paperColor: 'none', typewriter: false, face: 'classic', faceColor: 'theme', ink: 'theme', appFont: 'theme', writeFont: 'app' };
  try {
    const p = JSON.parse(localStorage.getItem(THEME_PREFS_KEY));
    if (p && THEMES[p.id]) return { ...base, ...p };
  } catch { }
  if (localStorage.getItem('dwt_theme') === 'light') base.id = 'arctic'; // old light/dark toggle
  return base;
}
let themePrefs = loadThemePrefs();
const resolvedThemeId = () => themePrefs.follow ? (systemDark.matches ? themePrefs.dark : themePrefs.light) : themePrefs.id;

// Adds a font stylesheet, or points the one already there at another address
function loadFonts(id, href, d = document) {
  let link = d.getElementById(id);
  if (!link) { link = d.createElement('link'); link.id = id; link.rel = 'stylesheet'; d.head.appendChild(link); }
  if (link.href !== href) link.href = href;
}

function applyTheme(id) {
  let t = THEMES[id] || THEMES.current;
  const root = document.documentElement;
  const appFont = APP_FONTS[themePrefs.appFont]?.[1] ? themePrefs.appFont : 'theme', af = APP_FONTS[appFont][1];
  if (af) t = { ...t, fontUrl: af.url, vars: { ...t.vars, '--f-head': af.head, '--f-body': af.body, '--f-mono': af.mono } };
  if (af) root.dataset.appFont = appFont; else root.removeAttribute('data-app-font');
  const wf = WRITE_FONTS[themePrefs.writeFont]?.[1];
  root.toggleAttribute('data-write-font', !!wf);
  if (wf) { root.style.setProperty('--f-write', wf.family); loadFonts('writeFont', wf.url); }
  const ink = inkOn(themePrefs.ink, THEMES[id] ? id : 'current');
  t = { ...t, vars: { ...t.vars, '--mark': ink || 'color-mix(in srgb, var(--text) 17%, var(--card))', '--mark-ink': ink ? '#1A1710' : 'var(--text)' } };
  for (const [k, v] of Object.entries(t.vars)) root.style.setProperty(k, v);
  if (t.kind === 'light') root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
  root.dataset.palette = id;
  const face = WATCH_FACES[themePrefs.face] ? themePrefs.face : 'classic';
  if (root.dataset.face !== face) { root.dataset.face = face; buildTicks(); setDialNumerals(); }
  faceTint = FACE_COLORS[themePrefs.faceColor]?.[1] || null;
  const gradient = themePrefs.gradient === true;
  if (gradient) root.setAttribute('data-gradient', ''); else root.removeAttribute('data-gradient');
  const accent = gradient && ACCENT_PAIR[themePrefs.accent] ? themePrefs.accent : 'solid';
  if (accent === 'solid') root.removeAttribute('data-accent'); else root.dataset.accent = accent;
  const { paper, paperColor } = paperPrefs();
  if (paper === 'plain') root.removeAttribute('data-paper'); else root.dataset.paper = paper;
  if (paperColor === 'none') root.removeAttribute('data-paper-color'); else root.dataset.paperColor = paperColor;
  root.toggleAttribute('data-sheet', paper !== 'plain' || paperColor !== 'none');
  const tw = themePrefs.typewriter === true;
  root.toggleAttribute('data-typewriter', tw);
  if (tw && !document.getElementById('twFont')) {   // Courier Prime, loaded only once typewriter mode is on
    document.head.append(Object.assign(document.createElement('link'), { id: 'twFont', rel: 'stylesheet',
      href: 'https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&display=swap' }));
  }
  if (t.fontUrl) loadFonts('themeFonts', t.fontUrl);
  themeColorMeta.content = t.meta;
  try { localStorage.setItem('dwt_theme_paint', JSON.stringify({ vars: t.vars, light: t.kind === 'light', meta: t.meta, fontUrl: t.fontUrl, gradient, accent, face, appFont })); } catch { }
  activeTheme = t;
  setRingColor(timerState);
  syncPipTheme();
}

function setThemePrefs(p, { sync = true } = {}) {
  themePrefs = p;
  try { localStorage.setItem(THEME_PREFS_KEY, JSON.stringify(p)); } catch { }
  applyTheme(resolvedThemeId());
  renderThemePicker();
  if (sync && uid && db) setDoc(doc(db, 'users', uid, 'meta', 'prefs'), { theme: p }, { merge: true }).catch(() => { });
}

// On sign-in: adopt the theme saved to the account, or save this device's choice there
async function pullThemePrefs() {
  if (!uid || !db) return;
  try {
    const remote = (await getDoc(doc(db, 'users', uid, 'meta', 'prefs'))).data()?.theme;
    if (!remote || !THEMES[remote.id]) setThemePrefs(themePrefs);
    else if (JSON.stringify(remote) !== JSON.stringify(themePrefs)) setThemePrefs({ ...themePrefs, ...remote }, { sync: false });
  } catch { }
  sendSettingsSnapshot();
}

// Once a day: which look is in use, so unused themes, faces and papers can be found and removed
function sendSettingsSnapshot() {
  const KEY = 'dwt_settings_sent', today = todayStr();
  if (localStorage.getItem(KEY) === today) return;
  localStorage.setItem(KEY, today);
  const p = themePrefs;
  gaEvent('settings_snapshot', { theme: resolvedThemeId(), follow_system: !!p.follow, gradient: !!p.gradient, accent: p.accent || 'solid',
    face: p.face || 'classic', face_color: p.faceColor || 'theme', ink: p.ink || 'theme', paper: p.paper || 'plain', paper_color: p.paperColor || 'none', typewriter: p.typewriter === true, app_font: p.appFont || 'theme', write_font: p.writeFont || 'app', food_place: fdPlace,
    focus_full_screen: !!fmPrefs.fullScreen, focus_auto: !!fmPrefs.autoEnter });
}

function syncPipTheme(win = window.documentPictureInPicture?.window) {
  if (!win || win.closed) return;
  const v = (activeTheme || THEMES.current).vars, r = win.document.documentElement;
  r.style.setProperty('--pip-bg', v['--bg']);
  r.style.setProperty('--pip-text', v['--text']);
  r.style.setProperty('--pip-muted', v['--muted']);
  r.style.setProperty('--pip-btn-bg', v['--border']);
  r.style.setProperty('--pip-btn-border', v['--tick-major']);
  r.style.setProperty('--pip-bar-bg', v['--border']);
  r.style.setProperty('--pip-accent', v['--blue']);
  r.style.setProperty('--pip-on-accent', v['--on-accent']);
  r.style.setProperty('--pip-head', v['--f-head']);
  r.style.setProperty('--pip-mono', v['--f-mono']);
  const t = activeTheme || THEMES.current, [ga, gb] = t.gradient || [v['--blue'], v['--blue']];
  win.document.getElementById('pipGradA')?.setAttribute('stop-color', ga);
  win.document.getElementById('pipGradB')?.setAttribute('stop-color', gb);
  if (t.fontUrl) loadFonts('pipThemeFonts', t.fontUrl, win.document);
  syncPip();
}

// The paper buttons, in the theme picker and in the writing box's paper menu: a Pattern row and a Colour row (colour
// names follow the theme: Cream in light themes is Charcoal in dark ones). after() runs once a pick is saved.
function fillPaperOpts(wrap, after) {
  const cur = paperPrefs();
  const dark = (activeTheme || THEMES.current).kind !== 'light';
  const row = (label, entries, key, swatch) => {
    const sub = Object.assign(document.createElement('div'), { className: 'paper-sub', textContent: label });
    const grid = Object.assign(document.createElement('div'), { className: 'paper-opts' });
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', label);
    entries.forEach(([v, name]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'paper-opt' + (v === cur[key] ? ' on' : '');
      b.setAttribute('aria-pressed', v === cur[key]);
      const sw = Object.assign(document.createElement('span'), { className: 'paper-sw' });
      swatch(sw, v);
      b.append(sw, name);
      b.addEventListener('click', () => { setThemePrefs({ ...themePrefs, ...cur, [key]: v }); after?.(); });
      grid.appendChild(b);
    });
    return [sub, grid];
  };
  const tw = Object.assign(document.createElement('label'), { className: 'theme-follow paper-tw' });
  tw.innerHTML = `<span>Typewriter mode<small>Full screen: a typewriter face, the line you type stays put, and a sheet when you save.</small></span>
    <input type="checkbox"${themePrefs.typewriter === true ? ' checked' : ''}>`;
  tw.querySelector('input').addEventListener('change', e => { setThemePrefs({ ...themePrefs, ...cur, typewriter: e.target.checked }); after?.(); });
  wrap.replaceChildren(
    ...row('Pattern', Object.entries(PAPERS), 'paper', (sw, v) => { sw.dataset.p = v; }),
    ...row('Colour', Object.entries(PAPER_COLORS).map(([v, names]) => [v, names[dark ? 1 : 0]]), 'paperColor',
      (sw, v) => { if (v !== 'none') sw.dataset.paperColor = v; }),
    tw,
  );
}

function renderThemePicker() {
  const activeId = resolvedThemeId();
  [['dark', 'themeChipsDark'], ['light', 'themeChipsLight']].forEach(([kind, elId]) => {
    const wrap = $(elId);
    wrap.replaceChildren();
    Object.entries(THEMES).filter(([, t]) => t.kind === kind).forEach(([id, t]) => {
      const chip = document.createElement('button');
      chip.className = 'theme-chip' + (id === activeId ? ' on' : '');
      chip.setAttribute('aria-pressed', id === activeId);
      const sw = document.createElement('span');
      sw.className = 'theme-chip-sw';
      sw.style.setProperty('--sw-bg', t.vars['--bg']);
      sw.style.setProperty('--sw-accent', t.gradient ? `linear-gradient(135deg, ${t.gradient[0]}, ${t.gradient[1]})` : t.vars['--blue']);
      const name = document.createElement('span');
      name.className = 'theme-chip-name';
      name.textContent = t.name;
      chip.append(sw, name);
      if (themePrefs.follow && themePrefs[kind] === id) {
        const tag = document.createElement('span');
        tag.className = 'theme-chip-tag';
        tag.textContent = kind === 'dark' ? 'night' : 'day';
        chip.appendChild(tag);
      }
      chip.addEventListener('click', () => setThemePrefs({ ...themePrefs, id, [kind]: id }));
      wrap.appendChild(chip);
    });
  });
  fillPaperOpts($('paperOpts'));
  $('themeGradient').checked = themePrefs.gradient === true;
  $('themeAccent').hidden = themePrefs.gradient !== true;
  const accOpts = $('themeAccentOpts');
  accOpts.replaceChildren();
  Object.entries(ACCENTS).forEach(([v, label]) => {
    const on = (ACCENT_PAIR[themePrefs.accent] ? themePrefs.accent : 'solid') === v;
    const b = document.createElement('button');
    b.className = 'theme-acc-opt' + (on ? ' on' : '');
    b.setAttribute('aria-pressed', on);
    const sw = document.createElement('span');
    sw.className = 'theme-acc-sw';
    const [a, z] = ACCENT_PAIR[v]?.('var(--blue)') || ['var(--blue)', 'var(--blue)'];
    sw.style.background = `linear-gradient(135deg, ${a}, ${z})`;
    b.append(sw, label);
    b.addEventListener('click', () => setThemePrefs({ ...themePrefs, accent: v }));
    accOpts.appendChild(b);
  });
  const faceOpts = $('faceOpts'), colourOpts = $('faceColourOpts');
  const faceOpt = (label, on, onPick, colour) => {
    const b = document.createElement('button');
    b.className = 'theme-acc-opt' + (on ? ' on' : '');
    b.setAttribute('aria-pressed', on);
    if (colour !== undefined) {
      const sw = document.createElement('span');
      sw.className = 'theme-acc-sw';
      sw.style.background = colour || 'var(--blue)';
      b.append(sw);
    }
    b.append(label);
    b.addEventListener('click', onPick);
    return b;
  };
  faceOpts.replaceChildren(...Object.entries(WATCH_FACES).map(([v, label]) =>
    faceOpt(label, (WATCH_FACES[themePrefs.face] ? themePrefs.face : 'classic') === v, () => setThemePrefs({ ...themePrefs, face: v }))));
  colourOpts.replaceChildren(...Object.entries(FACE_COLORS).map(([v, [label, colour]]) =>
    faceOpt(label, (themePrefs.faceColor || 'theme') === v, () => setThemePrefs({ ...themePrefs, faceColor: v }), colour)));
  $('inkOpts').replaceChildren(...Object.entries(INKS).map(([v, [label]]) =>
    faceOpt(label, (INKS[themePrefs.ink] ? themePrefs.ink : 'theme') === v, () => setThemePrefs({ ...themePrefs, ink: v }), inkOn(v, activeId) || 'color-mix(in srgb, var(--text) 30%, var(--card))')));
  const themeHead = (THEMES[activeId] || THEMES.current).vars['--f-head'];
  const fontOpts = (el, list, key, base, family) => el.replaceChildren(...Object.entries(list).map(([v, [label, f]]) => {
    const b = faceOpt(label, (list[themePrefs[key]] ? themePrefs[key] : base) === v, () => setThemePrefs({ ...themePrefs, [key]: v }));
    b.classList.add('font-opt');
    const s = Object.assign(document.createElement('span'), { className: 'font-ag', textContent: 'Ag' });
    s.setAttribute('aria-hidden', 'true');
    s.style.fontFamily = family(f);
    b.prepend(s);
    return b;
  }));
  fontOpts($('appFontOpts'), APP_FONTS, 'appFont', 'theme', f => f ? f.head : themeHead);
  fontOpts($('writeFontOpts'), WRITE_FONTS, 'writeFont', 'app', f => f ? f.family : 'var(--f-body)');
  $('themeFollow').checked = themePrefs.follow;
  $('themeFollowHint').textContent = themePrefs.follow
    ? `Night: ${THEMES[themePrefs.dark].name} · Day: ${THEMES[themePrefs.light].name}. Tap a theme to set it for night or day.`
    : 'Switch between a dark and a light theme with your device appearance.';
}

function openThemeSheet() {
  // each font choice is shown in its own font, so those load the first time Settings opens
  [...Object.entries(APP_FONTS), ...Object.entries(WRITE_FONTS)].forEach(([k, [, f]]) => { if (f) loadFonts('sample-' + k, f.url); });
  renderThemePicker(); $('themeSheet').hidden = false; $('themeSheetClose').focus();
}
function closeThemeSheet() { $('themeSheet').hidden = true; themeToggle.focus(); }
// Hides the journal on this device: its tab, links and quoted entries. Writing box, to-dos and food stay, and
// everything still saves. Nothing on screen says so; holding the palette icon for 2 seconds brings it back.
function setQuiet(on) {
  document.documentElement.toggleAttribute('data-quiet', on);
  if (on) localStorage.setItem('dwt_quiet', '1'); else localStorage.removeItem('dwt_quiet');
  if (on && $('panel-journal').classList.contains('active')) document.querySelector('.tab[data-tab="timer"]').click();
  tpAll = false;
  renderJournalEntries();
}
$('quietBtn').addEventListener('click', () => { closeThemeSheet(); setQuiet(true); });
let quietHold = 0, quietHeld = false;
themeToggle.addEventListener('pointerdown', () => {
  quietHeld = false;
  if (isQuiet()) quietHold = setTimeout(() => { quietHeld = true; setQuiet(false); }, 2000);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(k => themeToggle.addEventListener(k, () => clearTimeout(quietHold)));
themeToggle.addEventListener('contextmenu', e => { if (isQuiet() || quietHeld) e.preventDefault(); });   // a long press on phones
themeToggle.addEventListener('click', () => { if (quietHeld) quietHeld = false; else openThemeSheet(); });
$('themeSheetClose').addEventListener('click', closeThemeSheet);
$('themeSheet').addEventListener('click', e => { if (e.target.id === 'themeSheet') closeThemeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('themeSheet').hidden) closeThemeSheet(); });
$('themeGradient').addEventListener('change', e => setThemePrefs({ ...themePrefs, gradient: e.target.checked }));
$('themeFollow').addEventListener('change', e => {
  const follow = e.target.checked;
  const cur = THEMES[themePrefs.id];
  // Seed the matching slot with the current pick so turning this on doesn't change the look
  setThemePrefs({ ...themePrefs, follow, ...(follow ? { [cur.kind]: themePrefs.id } : { id: resolvedThemeId() }) });
});
systemDark.addEventListener('change', () => { if (themePrefs.follow) { applyTheme(resolvedThemeId()); renderThemePicker(); } });
