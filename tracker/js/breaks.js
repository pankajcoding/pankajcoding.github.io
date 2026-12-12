'use strict';
// Break system: suggestions, countdown, Break tab, library editor.

// ─── Break System ─────────────────────────────────────────────────────────────

const BREAK_RECENTS_KEY = 'dwt_break_recents';

const DEFAULT_BREAK_LIBRARY = { categories: [
  { id: 'active',  name: 'Active Reset',   activities: [
    { id: 'walk',     name: 'Walking',              defaultDuration: 5, links: [] },
    { id: 'squats',   name: 'Squats',               defaultDuration: 3, links: [] },
    { id: 'pushups',  name: 'Push-ups',             defaultDuration: 3, links: [] },
    { id: 'jjacks',   name: 'Jumping jacks',        defaultDuration: 3, links: [] },
    { id: 'wwall',    name: 'Wall sit',             defaultDuration: 2, links: [] },
  ]},
  { id: 'stretch', name: 'Stretching',     activities: [
    { id: 'neck',     name: 'Neck stretch',         defaultDuration: 3, links: [] },
    { id: 'back',     name: 'Back stretch',         defaultDuration: 3, links: [] },
    { id: 'shoulder', name: 'Shoulder rolls',       defaultDuration: 2, links: [] },
    { id: 'wrist',    name: 'Hand & wrist stretch', defaultDuration: 2, links: [] },
  ]},
  { id: 'breath',  name: 'Breathing',      activities: [
    { id: 'box',      name: 'Box breathing',        defaultDuration: 4, links: [] },
    { id: 'deep',     name: 'Deep breathing',       defaultDuration: 3, links: [] },
    { id: 'body',     name: 'Body scan',            defaultDuration: 5, links: [] },
  ]},
  { id: 'still',   name: 'Stillness',      activities: [
    { id: 'nothing',  name: 'Do nothing',           defaultDuration: 5, links: [] },
    { id: 'wall',     name: 'Stare at wall',        defaultDuration: 3, links: [] },
  ]},
  { id: 'eyes',    name: 'Eye Reset',      activities: [
    { id: 'distant',  name: 'Look at distant object', defaultDuration: 2, links: [] },
    { id: 'eyestr',   name: 'Eye stretching',       defaultDuration: 2, links: [] },
  ]},
  { id: 'mind',    name: 'Mind Unload',    activities: [
    { id: 'braindump', name: 'Brain dump',          defaultDuration: 5, links: [], openJournal: true },
  ]},
  { id: 'flow',    name: 'Movement Flow',  activities: [
    { id: 'qigong',   name: 'Qigong',               defaultDuration: 5, links: ['https://www.youtube.com/results?search_query=5+minute+qigong'] },
  ]},
  { id: 'fun',     name: 'Fun Reset',      activities: [
    { id: 'sing',     name: 'Sing a song',          defaultDuration: 3, links: [] },
  ]},
]};

let _breakLibraryCache = null;

async function loadBreakLibrary() {
  if (_breakLibraryCache) return _breakLibraryCache;
  if (!uid || !db) return DEFAULT_BREAK_LIBRARY;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'break_library'));
    if (!snap.empty) {
      _breakLibraryCache = snap.docs[0].data();
    } else {
      _breakLibraryCache = DEFAULT_BREAK_LIBRARY;
    }
  } catch { _breakLibraryCache = DEFAULT_BREAK_LIBRARY; }
  return _breakLibraryCache;
}

async function saveBreakLibraryData(lib) {
  _breakLibraryCache = lib;
  if (!uid || !db) return;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'break_library'));
    const fsLib = { ...lib, updatedAt: Timestamp.fromDate(new Date()) };
    if (!snap.empty) {
      await updateDoc(doc(db, 'users', uid, 'break_library', snap.docs[0].id), fsLib);
    } else {
      await addDoc(collection(db, 'users', uid, 'break_library'), fsLib);
    }
  } catch { /* non-critical */ }
}

async function logBreak(activityId, name, category, durationSecs) {
  const entry = { activityId, name, category, durationSecs, date: todayStr(), ts: Date.now() };
  if (!uid || !db) return;
  try {
    await addDoc(collection(db, 'users', uid, 'break_log'), { ...entry, timestamp: Timestamp.fromDate(new Date()) });
  } catch { /* non-critical */ }
}

async function loadBreakLog() {
  if (!uid || !db) return [];
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'break_log'), orderBy('timestamp', 'desc')));
    return snap.docs.map(d => ({ ...d.data(), ts: d.data().timestamp?.toMillis?.() ?? 0 })).slice(0, 50);
  } catch { return []; }
}

function getBreakRecents() {
  try { return JSON.parse(localStorage.getItem(BREAK_RECENTS_KEY) || '[]'); } catch { return []; }
}
function pushBreakRecent(activityId, name, category) {
  const r = getBreakRecents().filter(x => x.activityId !== activityId);
  r.unshift({ activityId, name, category, ts: Date.now() });
  localStorage.setItem(BREAK_RECENTS_KEY, JSON.stringify(r.slice(0, 5)));
}

// ─── Suggestion engine ────────────────────────────────────────────────────────
function getSuggestedBreaks(allActivities, sessionSecs) {
  const hour = new Date().getHours();
  const recents = getBreakRecents().map(r => r.activityId);
  const scored = allActivities.map(act => {
    let score = 10;
    if (hour < 12 && ['breath', 'stretch'].includes(act.categoryId)) score += 5;
    if (hour >= 18 && ['still', 'eyes'].includes(act.categoryId)) score += 5;
    if (sessionSecs !== null) {
      if (sessionSecs > 45 * 60 && act.categoryId === 'active') score += 6;
      if (sessionSecs > 45 * 60 && act.categoryId === 'stretch') score += 4;
      if (sessionSecs < 20 * 60 && ['eyes', 'breath'].includes(act.categoryId)) score += 6;
    }
    const ri = recents.indexOf(act.id);
    if (ri !== -1) score -= (5 - ri) * 2;
    score += Math.random() * 2;
    return { ...act, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const picked = [], usedCats = new Set();
  for (const act of scored) {
    if (picked.length >= 6) break;
    if (!usedCats.has(act.categoryId)) { picked.push(act); usedCats.add(act.categoryId); }
  }
  for (const act of scored) {
    if (picked.length >= 6) break;
    if (!picked.find(p => p.id === act.id)) picked.push(act);
  }
  return picked;
}

function flattenLibrary(lib) {
  const all = [];
  (lib.categories || []).forEach(cat => {
    (cat.activities || []).forEach(act => all.push({ ...act, categoryId: cat.id, categoryName: cat.name }));
  });
  return all;
}

// ─── Break helpers ────────────────────────────────────────────────────────────
function ytSearchUrl(activity) {
  const q = encodeURIComponent(activity.defaultDuration + ' minute ' + activity.name + ' guided');
  return 'https://www.youtube.com/results?search_query=' + q;
}
function breakLinkUrl(activity) {
  return activity.links?.length ? activity.links[0] : ytSearchUrl(activity);
}
function breakLinkLabel(activity) {
  return activity.links?.length ? 'Open link' : 'Search YouTube';
}

// ─── Break card renderer ──────────────────────────────────────────────────────
function renderBreakCards(activities, containerEl, onDirectStart, selHolder) {
  containerEl.innerHTML = '';
  activities.forEach((act, i) => {
    const isRec = i === 0;
    const isSel = selHolder && (selHolder.idx ?? 0) === i;
    const card = document.createElement('div');
    card.className = 'break-card' + (isRec ? ' recommended' : '') + (isSel ? ' selected-card' : '');
    const isYt = !act.links?.length;
    const linkHref = breakLinkUrl(act);
    const linkTitle = isYt ? 'Search YouTube' : 'Open link';
    const linkIcon = isYt
      ? `<svg viewBox="0 0 14 10" width="13" height="10" fill="none"><rect x="1" y="1" width="12" height="8" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M6 3.5l3 1.5-3 1.5V3.5z" fill="currentColor"/></svg>`
      : `<svg viewBox="0 0 14 14" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 3H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V9"/><path d="M8 2h4v4M12 2 7 7"/></svg>`;
    const linkBtn = `<button class="break-card-link-icon${isYt ? ' yt' : ''}" data-href="${escHtml(linkHref)}" title="${linkTitle}">${linkIcon}</button>`;
    card.innerHTML = `
      ${isRec ? '<div class="break-rec-badge">pick</div>' : ''}
      <div class="break-card-tag">${escHtml(act.categoryName)}</div>
      <div class="break-card-name">${escHtml(act.name)}</div>
      <div class="break-card-duration">${act.defaultDuration} min</div>
      ${linkBtn}`;
    card.addEventListener('click', e => {
      if (e.target.closest('.break-card-link-icon')) {
        window.open(e.target.closest('.break-card-link-icon').dataset.href, '_blank', 'noopener');
        return;
      }
      if (onDirectStart) { onDirectStart(act); return; }
      if (selHolder) {
        selHolder.idx = i;
        containerEl.querySelectorAll('.break-card').forEach((c, j) => c.classList.toggle('selected-card', j === i));
      }
    });
    containerEl.appendChild(card);
  });
}

// ─── Break suggestion sheet ───────────────────────────────────────────────────
const breakSuggestionOverlay = $('breakSuggestionOverlay');
let _breakSheetActivities = [];
let _breakSheetSel = { idx: 0 };

async function showBreakSuggestionSheet(sessionSecs) {
  const lib = await loadBreakLibrary();
  _breakSheetActivities = getSuggestedBreaks(flattenLibrary(lib), sessionSecs);
  _breakSheetSel = { idx: 0 };
  const sub = $('breakSheetSub');
  if (sessionSecs > 45 * 60) sub.textContent = 'Long session — your body needs a real break.';
  else if (sessionSecs < 20 * 60) sub.textContent = 'Quick check-in — try a micro-reset.';
  else sub.textContent = 'You\'ve been focused — rest your mind.';
  renderBreakCards(_breakSheetActivities, $('breakSheetCards'), null, _breakSheetSel);
  breakSuggestionOverlay.classList.add('show');
}

function hideBreakSuggestionSheet() { breakSuggestionOverlay.classList.remove('show'); }

$('breakStartBtn').addEventListener('click', () => {
  const act = _breakSheetActivities[_breakSheetSel.idx ?? 0];
  hideBreakSuggestionSheet();
  if (act) startBreakCountdown(act);
});
$('breakSkipBtn').addEventListener('click', () => { gaEvent('break_skipped'); hideBreakSuggestionSheet(); });
breakSuggestionOverlay.addEventListener('click', e => {
  if (e.target === breakSuggestionOverlay) { gaEvent('break_skipped'); hideBreakSuggestionSheet(); }
});

// ─── Break countdown ──────────────────────────────────────────────────────────
const breakCountdownOverlay = $('breakCountdownOverlay');
let _breakInterval = null;
let _breakRemaining = 0;
let _breakActivity = null;

function startBreakCountdown(activity) {
  _breakActivity = activity;
  _breakRemaining = activity.defaultDuration * 60;
  $('breakCountdownActivity').textContent = activity.name;
  $('breakCountdownCategory').textContent = activity.categoryName;
  const linkEl = $('breakCountdownLink');
  const hasCustomLink = !!activity.links?.length;
  linkEl.href = breakLinkUrl(activity);
  linkEl.innerHTML = hasCustomLink
    ? `<svg viewBox="0 0 14 14" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 3H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V9"/><path d="M8 2h4v4M12 2 7 7"/></svg> Open link`
    : `<svg viewBox="0 0 14 10" width="14" height="10" fill="none"><rect x="1" y="1" width="12" height="8" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M6 3.5l3 1.5-3 1.5V3.5z" fill="currentColor"/></svg> Search YouTube`;
  linkEl.style.display = 'flex';
  if (hasCustomLink) setTimeout(() => window.open(activity.links[0], '_blank', 'noopener'), 600);
  _updateBreakDisplay();
  breakCountdownOverlay.classList.add('show');
  pushBreakRecent(activity.id, activity.name, activity.categoryName);
  gaEvent('break_started', { activity: activity.id });
  clearInterval(_breakInterval);
  _breakInterval = setInterval(() => {
    _breakRemaining--;
    _updateBreakDisplay();
    if (_breakRemaining <= 0) { clearInterval(_breakInterval); setTimeout(_endBreak, 800); }
  }, 1000);
}

function _updateBreakDisplay() {
  const mm = String(Math.floor(_breakRemaining / 60)).padStart(2, '0');
  const ss = String(_breakRemaining % 60).padStart(2, '0');
  const el = $('breakCountdownDisplay');
  el.textContent = `${mm}:${ss}`;
  el.classList.toggle('urgent', _breakRemaining <= 30 && _breakRemaining > 0);
}

function _endBreak() {
  clearInterval(_breakInterval);
  if (_breakActivity) {
    const elapsed = _breakActivity.defaultDuration * 60 - _breakRemaining;
    logBreak(_breakActivity.id, _breakActivity.name, _breakActivity.categoryName, Math.max(0, elapsed));
    gaEvent('break_completed', { activity: _breakActivity.id });
  }
  _breakActivity = null;
  breakCountdownOverlay.classList.remove('show');
  if ($('panel-break').classList.contains('active')) renderBreakPanel();
}

$('breakCountdownDone').addEventListener('click', _endBreak);
$('breakCountdownEnd').addEventListener('click', () => { gaEvent('break_ended_early'); _endBreak(); });

// ─── Break tab panel ──────────────────────────────────────────────────────────
async function renderBreakPanel() {
  const lib = await loadBreakLibrary();
  const activities = getSuggestedBreaks(flattenLibrary(lib), null);
  renderBreakCards(activities, $('breakSuggestions'), act => startBreakCountdown(act), null);
  const log = await loadBreakLog();
  const recentsEl = $('breakRecentsList');
  if (!log.length) { recentsEl.innerHTML = '<div class="empty-state">No breaks logged yet.</div>'; return; }
  recentsEl.innerHTML = log.slice(0, 5).map(b =>
    `<div class="break-recent-item">
      <span>${escHtml(b.name)}</span>
      <span class="break-recent-ts">${_timeAgo(b.ts)}</span>
    </div>`
  ).join('');

  // Break impact — avg session focus rating within 30 min after each break type
  const impactSection = $('breakImpactSection');
  if (!_lastAllSessions && log.length >= 3) {
    try { _lastAllSessions = await loadAllSessions(); } catch { }
  }
  const sessions = _lastAllSessions;
  if (sessions && log.length >= 3) {
    const window30 = 30 * 60 * 1000;
    const actRatings = {};
    log.forEach(b => {
      const following = sessions.filter(s => {
        const t = tsMs(s.startedAt);
        return t && t >= b.ts && t <= b.ts + window30 && s.focusRating != null;
      });
      if (!following.length) return;
      if (!actRatings[b.name]) actRatings[b.name] = { sum: 0, count: 0 };
      following.forEach(s => { actRatings[b.name].sum += s.focusRating; actRatings[b.name].count++; });
    });
    const ranked = Object.entries(actRatings)
      .filter(([, v]) => v.count >= 2)
      .map(([name, v]) => ({ name, avg: v.sum / v.count, count: v.count }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 4);
    if (ranked.length > 0) {
      impactSection.style.display = 'block';
      const listEl = $('breakImpactList');
      listEl.innerHTML = '';
      ranked.forEach(({ name, avg }) => {
        const row = document.createElement('div');
        row.className = 'dist-row';
        row.innerHTML = `
          <span class="dist-name">${escHtml(name)}</span>
          <div class="dist-track"><div class="dist-fill" style="width:${(avg/5)*100}%"></div></div>
          <span class="dist-count">${avg.toFixed(1)}★</span>
        `;
        listEl.appendChild(row);
      });
    } else {
      impactSection.style.display = 'none';
    }
  } else {
    impactSection.style.display = 'none';
  }
}

function _timeAgo(ts) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

$('breakRefreshBtn').addEventListener('click', () => { _breakLibraryCache = null; renderBreakPanel(); });

// ─── Break library editor ──────────────────────────────────────────────────────
let _breakEditorOpen = false;

$('breakEditorToggle').addEventListener('click', async () => {
  _breakEditorOpen = !_breakEditorOpen;
  $('breakEditorBody').classList.toggle('open', _breakEditorOpen);
  $('breakEditorChevron').style.transform = _breakEditorOpen ? 'rotate(180deg)' : '';
  if (_breakEditorOpen) renderBreakLibraryEditor(await loadBreakLibrary());
});

function renderBreakLibraryEditor(lib) {
  const container = $('breakEditorCategories');
  container.innerHTML = '';
  lib.categories.forEach((cat, ci) => {
    const catDiv = document.createElement('div');
    catDiv.innerHTML = `<div class="break-editor-cat-name">${escHtml(cat.name)}</div>`;
    cat.activities.forEach((act, ai) => {
      const row = document.createElement('div');
      row.className = 'break-editor-row';
      row.innerHTML = `
        <input class="break-editor-input" type="text" value="${escHtml(act.name)}" maxlength="40"
          placeholder="Activity" data-ci="${ci}" data-ai="${ai}" data-f="name" />
        <input class="break-editor-input break-editor-dur" type="number" value="${act.defaultDuration}" min="1" max="60"
          data-ci="${ci}" data-ai="${ai}" data-f="dur" title="minutes" />
        <input class="break-editor-input" type="text" value="${escHtml(act.links?.[0] || '')}" maxlength="200"
          placeholder="Link (optional)" style="flex:1.2" data-ci="${ci}" data-ai="${ai}" data-f="link" />
        <button class="break-editor-del" data-ci="${ci}" data-ai="${ai}" title="Remove">×</button>`;
      catDiv.appendChild(row);
    });
    // Add row
    const addRow = document.createElement('div');
    addRow.className = 'break-editor-row';
    addRow.innerHTML = `
      <input class="break-editor-input" type="text" placeholder="New activity…" maxlength="40" data-ci="${ci}" data-add-name />
      <input class="break-editor-input break-editor-dur" type="number" value="3" min="1" max="60" data-ci="${ci}" data-add-dur />
      <button class="break-refresh-btn" data-ci="${ci}" data-add-btn>+ add</button>`;
    catDiv.appendChild(addRow);
    container.appendChild(catDiv);
  });
}

$('breakEditorCategories').addEventListener('click', async e => {
  const lib = await loadBreakLibrary();
  const delBtn = e.target.closest('[data-ai][data-ci].break-editor-del');
  if (delBtn) {
    const ci = +delBtn.dataset.ci, ai = +delBtn.dataset.ai;
    lib.categories[ci].activities.splice(ai, 1);
    await saveBreakLibraryData(lib);
    renderBreakLibraryEditor(lib);
    return;
  }
  const addBtn = e.target.closest('[data-add-btn]');
  if (addBtn) {
    const ci = +addBtn.dataset.ci;
    const nameEl = $('breakEditorCategories').querySelector(`[data-ci="${ci}"][data-add-name]`);
    const durEl  = $('breakEditorCategories').querySelector(`[data-ci="${ci}"][data-add-dur]`);
    const name = nameEl?.value.trim();
    if (!name) return;
    lib.categories[ci].activities.push({ id: 'u_' + Date.now(), name, defaultDuration: parseInt(durEl?.value) || 3, links: [] });
    await saveBreakLibraryData(lib);
    renderBreakLibraryEditor(lib);
  }
});

$('breakEditorSaveBtn').addEventListener('click', async () => {
  const lib = await loadBreakLibrary();
  $('breakEditorCategories').querySelectorAll('[data-f]').forEach(inp => {
    const ci = +inp.dataset.ci, ai = +inp.dataset.ai, f = inp.dataset.f;
    const act = lib.categories[ci]?.activities[ai];
    if (!act) return;
    if (f === 'name') act.name = inp.value.trim() || act.name;
    if (f === 'dur')  act.defaultDuration = parseInt(inp.value) || 3;
    if (f === 'link') act.links = inp.value.trim() ? [inp.value.trim()] : [];
  });
  await saveBreakLibraryData(lib);
  renderBreakPanel();
  showToast('✓', 'Break library saved', null);
});

function buildReflection() {
  const distractions = [...selectedDistractions];
  const otherText = $('otherDistractionInput').value.trim();
  if (distractions.includes('other') && otherText)
    distractions[distractions.indexOf('other')] = 'other: ' + otherText;
  return {
    done: $('reflDone').value.trim() || null,
    focusRating: selectedRating || null,
    distractions,
    brainDump: $('reflBrainDump').value.trim() || null,
    nextUp: $('reflNextUp').value.trim() || null,
  };
}

// Step 1: DONE — save what's filled, close
$('reflDoneBtn').addEventListener('click', async () => {
  const done = $('reflDone').value.trim() || null;
  const reflection = { done, focusRating: selectedRating || null, distractions: [], brainDump: null, nextUp: null };
  gaEvent('reflection_submitted', { focus_rating: selectedRating || null, distraction_count: 0 });
  const date = closeReflection(reflection);
  if (done) saveJournalEntry({ text: done, type: 'post', date });
});

// Step 1: MORE → advance to step 2
$('reflMoreBtn').addEventListener('click', () => {
  $('reflStep1').style.display = 'none';
  $('reflStep2').style.display = 'block';
});

// Step 2: ← BACK
$('reflBack').addEventListener('click', () => {
  $('reflStep2').style.display = 'none';
  $('reflStep1').style.display = 'block';
});

// Step 2: SAVE — save everything, close
document.getElementById('reflSave').addEventListener('click', async () => {
  const reflection = buildReflection();
  gaEvent('reflection_submitted', { focus_rating: reflection.focusRating, distraction_count: reflection.distractions.length });
  const date = closeReflection(reflection);
  if (reflection.done) saveJournalEntry({ text: reflection.done, type: 'post', date });
  if (reflection.brainDump) saveJournalEntry({ text: reflection.brainDump, type: 'post', date });
});

// Tap backdrop = skip (no reflection data saved, same as if user never opened step 2)
reflectionOverlay.addEventListener('click', e => {
  if (e.target === reflectionOverlay) closeReflection();
});
