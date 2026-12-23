'use strict';
// Stats tab and charts.

// ─── Stats ────────────────────────────────────────────────────────────────────
let chartRangeDays = 30;
let _lastAllSessions = null;

document.querySelectorAll('#panel-stats .chart-range-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    chartRangeDays = parseInt(btn.dataset.days);
    document.querySelectorAll('#panel-stats .chart-range-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    $('chartRangeLabel').textContent = chartRangeDays === 7 ? 'Last 7 days' : `Last ${chartRangeDays} days`;
    if (_lastAllSessions) renderStatsFromSessions(_lastAllSessions);
  });
});

// ─── Column chart ─────────────────────────────────────────────────────────────
// One SVG renderer for the stats chart and the timer-screen 30-day card. Colours come from
// --chart-* CSS variables, so theme switches need no redraw.
const GOAL_SECS = 3.5 * 3600;
let statsChartModel = null, monthChartModel = null;
let monthRangeDays = (() => { try { return localStorage.getItem('dwt_month_range') === '15' ? 15 : 30; } catch { return 30; } })();

function buildDayModel(allSessions, n) {
  const model = [], idx = {};
  const base = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base); d.setDate(base.getDate() - i);
    const key = dateStr(d);
    idx[key] = model.length;
    model.push({ date: key, secs: 0, count: 0, focus: [] });
  }
  allSessions.forEach(s => {
    const m = model[idx[s.date]];
    if (!m) return;
    m.secs += s.duration || 0;
    m.count++;
    if (s.focusRating != null) m.focus.push(s.focusRating);
  });
  return model;
}

function chartSummary(model) {
  const total = model.reduce((s, m) => s + m.secs, 0);
  const best = model.reduce((a, m) => (m.secs > a.secs ? m : a), model[0]);
  const goalDays = model.filter(m => m.secs >= GOAL_SECS).length;
  return { avg: Math.round(total / model.length), best, goalDays };
}

function renderMonthCard() {
  if (!monthChartModel) return;
  const { avg, goalDays } = chartSummary(monthChartModel);
  $('monthCard').style.display = '';
  $('monthCardTitle').textContent = `Last ${monthChartModel.length} days`;
  $('monthCardSum').textContent = `avg ${avg ? fmtHM(avg) : '0m'} · ${goalDays} goal day${goalDays === 1 ? '' : 's'}`;
  $('monthCardRange').querySelectorAll('button').forEach(b => b.classList.toggle('active', +b.dataset.days === monthChartModel.length));
  drawColumns($('monthChart'), monthChartModel, { mini: true });
}

function fmtDayMonth(ds) {
  const d = new Date(ds + 'T12:00:00');
  return d.getDate() + ' ' + d.toLocaleDateString('en-US', { month: 'short' });
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function svgText(parent, x, y, str, attrs = {}) {
  const t = svgEl('text', { x, y, ...attrs }, parent);
  t.textContent = str;
  return t;
}
// Column with a 4px rounded top and a square base
function colPath(x, y, w, h, r) {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function drawColumns(el, model, { mini = false } = {}) {
  if (!el || !model) return;
  const W = el.clientWidth;
  if (!W) return; // hidden panel — the ResizeObserver redraws once it's visible
  el.replaceChildren();
  const n = model.length, todayKey = todayStr();
  const padL = mini ? 0 : 28, padT = mini ? 8 : 18, plotH = mini ? 84 : 150;
  const rowH = 13, axisH = 8 + rowH * 2;       // two label rows: day initial, then date
  const base = padT + plotH, H = base + axisH;
  const plotW = W - padL;
  const maxSecs = Math.max(...model.map(m => m.secs));
  const yMaxH = Math.max(5, Math.ceil(maxSecs / 3600 / 2) * 2);
  const y = secs => base - (secs / 3600) / yMaxH * plotH;
  const svg = svgEl('svg', { width: W, height: H, role: 'img', 'aria-label': `Focus per day, last ${n} days` }, el);
  const slot = plotW / n;
  const x0 = i => padL + slot * i;
  const days = model.map(m => new Date(m.date + 'T12:00:00'));

  // Weeks (Monday start); alternate weeks get a faint band, counted back from the current week
  const weeks = [];
  model.forEach((m, i) => { if (i === 0 || days[i].getDay() === 1) weeks.push({ start: i, end: i }); weeks[weeks.length - 1].end = i; });
  weeks.forEach((w, k) => {
    if ((weeks.length - 1 - k) % 2 === 1)
      svgEl('rect', { class: 'cc-band', x: x0(w.start), y: padT - 6, width: slot * (w.end - w.start + 1), height: plotH + axisH + 4, rx: 5 }, svg);
  });

  if (!mini) for (let t = 0; t <= yMaxH; t += 2) {
    svgEl('line', { class: 'cc-grid', x1: padL, x2: W, y1: y(t * 3600), y2: y(t * 3600) }, svg);
    svgText(svg, 0, y(t * 3600) + 3, t + 'h');
  }
  svgEl('line', { class: 'cc-goal', x1: padL, x2: W, y1: y(GOAL_SECS), y2: y(GOAL_SECS), opacity: mini ? 0.55 : 0.9 }, svg);

  const bw = Math.max(2, Math.min(mini ? (n <= 15 ? 16 : 10) : 24, slot - 2));
  const best = model.reduce((a, m) => (m.secs > a.secs ? m : a), model[0]);
  const row1 = base + 8 + 9, row2 = row1 + rowH;
  const bars = model.map((m, i) => {
    const cx = x0(i) + slot / 2;
    const isToday = m.date === todayKey;
    let bar;
    if (m.secs > 0) {
      const h = Math.max(2, base - y(m.secs));
      bar = svgEl('path', { class: 'cc-bar' + (m.secs >= GOAL_SECS ? ' hit' : ''), d: colPath(cx - bw / 2, base - h, bw, h, mini ? 2 : 4) }, svg);
    } else {
      bar = svgEl('rect', { class: 'cc-bar zero', x: cx - bw / 2, y: base - 2, width: bw, height: 2, rx: 1 }, svg);
    }
    if (!mini && m === best && m.secs > 0) svgText(svg, cx, y(m.secs) - 5, fmtHM(m.secs), { 'text-anchor': 'middle', class: 'cc-strong' });
    // Row 1: day initial under every bar (today in bold text colour)
    if (slot >= 8) svgText(svg, cx, row1, days[i].toLocaleDateString('en-US', { weekday: 'narrow' }), { 'text-anchor': 'middle', class: isToday ? 'cc-strong' : '' });
    // Row 2: date at the start of each week (every day in the 7-day view)
    const nextMon = model.findIndex((_, j) => j > i && days[j].getDay() === 1);
    // 90 days: the 1st of each month only, since week starts would overlap
    const showDate = n > 31 ? days[i].getDate() === 1 : n <= 7 || days[i].getDay() === 1 || (i === 0 && (nextMon === -1 || nextMon >= 3));
    if (showDate) {
      const txt = fmtDayMonth(m.date);
      if (n <= 7) svgText(svg, cx, row2, txt, { 'text-anchor': 'middle' });
      else if (x0(i) + 1 + txt.length * 6.1 <= W) svgText(svg, x0(i) + 1, row2, txt);
      else svgText(svg, W, row2, txt, { 'text-anchor': 'end' });
    }
    return bar;
  });

  if (!mini) { // goal label on top of the bars
    const g = svgEl('g', {}, svg);
    svgEl('rect', { class: 'cc-goal-chip', x: W - 62, y: y(GOAL_SECS) - 8, width: 62, height: 16, rx: 8 }, g);
    svgText(g, W - 31, y(GOAL_SECS) + 3.5, 'goal 3.5h', { 'text-anchor': 'middle', class: 'cc-goal-txt' });
  }

  // Hover / tap: date pill on the axis under the bar, plus the tooltip
  const pill = svgEl('g', { class: 'cc-pill', opacity: 0 }, svg);
  const pillRect = svgEl('rect', { rx: 6, height: 15, y: row1 - 11 }, pill);
  const pillText = svgText(pill, 0, row1, '', { 'text-anchor': 'middle' });
  model.forEach((m, i) => {
    const hit = svgEl('rect', { class: 'cc-hit', x: x0(i), y: 0, width: slot, height: H }, svg);
    hit.addEventListener('pointerenter', () => {
      const label = days[i].toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + fmtDayMonth(m.date);
      const tw = label.length * 6.1 + 12;
      const px = Math.min(Math.max(x0(i) + slot / 2, tw / 2), W - tw / 2);
      pillText.textContent = label;
      pillText.setAttribute('x', px);
      pillRect.setAttribute('x', px - tw / 2);
      pillRect.setAttribute('width', tw);
      pill.setAttribute('opacity', 1);
    });
    hit.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') pill.setAttribute('opacity', 0); });
    bindChartTip(hit, m, bars[i]);
  });
  svg.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') pill.setAttribute('opacity', 0); });
}

// Shared hover/tap tooltip
const chartTip = document.createElement('div');
chartTip.className = 'chart-tip';
document.body.appendChild(chartTip);
function moveChartTip(e) {
  const r = chartTip.getBoundingClientRect();
  let x = e.clientX + 14, yy = e.clientY + 14;
  if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
  if (yy + r.height > innerHeight - 8) yy = e.clientY - r.height - 14;
  chartTip.style.left = x + 'px';
  chartTip.style.top = yy + 'px';
}
function showChartTip(e, m) {
  const line = (cls, txt) => { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = txt; chartTip.appendChild(d); };
  chartTip.replaceChildren();
  const d = new Date(m.date + 'T12:00:00');
  const dateLbl = d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + fmtDayMonth(m.date);
  line('tv', m.secs ? fmtHM(m.secs) : 'No focus');
  line('td', m.date === todayStr() ? 'Today · ' + dateLbl : dateLbl);
  if (m.count) {
    const f = m.focus.length ? ` · focus ${(m.focus.reduce((a, b) => a + b, 0) / m.focus.length).toFixed(1)}` : '';
    line('', `${m.count} session${m.count === 1 ? '' : 's'}${f}`);
  }
  const diff = m.secs - GOAL_SECS;
  line('', diff >= 0 ? `Goal hit${diff >= 60 ? ' (+' + fmtHM(diff) + ')' : ''}` : `${fmtHM(-diff)} short of goal`);
  chartTip.classList.add('show');
  moveChartTip(e);
}
function hideChartTip() { chartTip.classList.remove('show'); }
function bindChartTip(hit, m, bar) {
  hit.addEventListener('pointerenter', e => { bar.classList.add('dim'); showChartTip(e, m); });
  hit.addEventListener('pointermove', moveChartTip);
  hit.addEventListener('pointerleave', e => { bar.classList.remove('dim'); if (e.pointerType !== 'touch') hideChartTip(); });
}
// Touch: the tip stays up after a tap until the next tap elsewhere
document.addEventListener('pointerdown', e => { if (!e.target.classList?.contains('cc-hit')) hideChartTip(); });
addEventListener('scroll', hideChartTip, { passive: true });

// Redraw when a chart's width changes (resize, or its panel becoming visible)
const chartResize = new ResizeObserver(entries => entries.forEach(({ target }) => {
  if (target.id === 'barChart') drawColumns(target, statsChartModel);
  else if (stMinis[target.id]) drawMini(target, ...stMinis[target.id]);
  else drawColumns(target, monthChartModel, { mini: true });
}));
chartResize.observe($('barChart'));
chartResize.observe($('monthChart'));

$('monthCardRange').addEventListener('click', e => {
  e.stopPropagation(); // the card itself opens Stats
  const btn = e.target.closest('button');
  if (!btn || !_lastAllSessions) return;
  monthRangeDays = +btn.dataset.days;
  try { localStorage.setItem('dwt_month_range', String(monthRangeDays)); } catch { }
  monthChartModel = buildDayModel(_lastAllSessions, monthRangeDays);
  renderMonthCard();
});

const openStatsTab = () => document.querySelector('.tab[data-tab="stats"]').click();
$('monthCard').addEventListener('click', openStatsTab);
$('monthCard').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openStatsTab(); } });

// Stats reads as a review of one period (7 / 30 / 90 days, picked at the top): a headline with the
// period before it for comparison, then one card per question. Each card writes its answer as a sentence
// first, with the chart under it as the evidence.
const DLABELS = {
  phone:'Phone', messages:'Messages', noise:'Noise', fatigue:'Fatigue',
  mind_drift:'Mind drift', interruption:'Interruption', hunger:'Hunger',
  x_com:'X.com', instagram:'Instagram', youtube:'YouTube', reddit:'Reddit',
  linkedin:'LinkedIn', email:'Email', other:'Other',
};
let stRange = null;       // { from, to, n } of the period on screen, for the journal card once entries load
const stMinis = {};       // element id -> [items, opts], so the small charts redraw on resize
const stMean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const stPlural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const stClock = h => new Date(2000, 0, 1, h % 24).toLocaleTimeString('en-US', { hour: 'numeric' });
const stShort = h => h % 24 === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p';
// Markdown off, one line, for quoting an entry
const stPlain = t => unAngle(t).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/^\s*(#{1,3}\s|[-*]\s(\[[ x]\]\s)?|\d+\.\s|>\s?)/gm, '').replace(/\*\*|\*|~~|`/g, '').replace(/\s+/g, ' ').trim();
const stDayAt = (to, back) => { const d = new Date(to + 'T12:00:00'); d.setDate(d.getDate() - back); return dateStr(d); };

function showTipLines(e, lines) {
  chartTip.replaceChildren(...lines.map(([cls, txt]) => { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = txt; return d; }));
  chartTip.classList.add('show');
  moveChartTip(e);
}

// Small column chart: one bar per item ({ v, tip }), a label under some, the highlighted bar brighter
function drawMini(el, items, opts = {}) {
  if (!stMinis[el.id]) chartResize.observe(el);
  stMinis[el.id] = [items, opts];
  const W = el.clientWidth;
  if (!W) return;
  el.replaceChildren();
  const { label = () => '', hi = -1, max = Math.max(...items.map(i => i.v), 0) || 1 } = opts;
  const plotH = 64, base = plotH + 2, H = base + 16;
  const slot = W / items.length, bw = Math.max(3, Math.min(22, slot - 3));
  const svg = svgEl('svg', { width: W, height: H, role: 'img', 'aria-label': opts.aria || '' }, el);
  items.forEach((it, i) => {
    const cx = slot * i + slot / 2, h = Math.max(2, it.v / max * plotH);
    const bar = it.v > 0
      ? svgEl('path', { class: 'cc-bar' + (i === hi ? ' hit' : ''), d: colPath(cx - bw / 2, base - h, bw, h, 3) }, svg)
      : svgEl('rect', { class: 'cc-bar zero', x: cx - bw / 2, y: base - 2, width: bw, height: 2, rx: 1 }, svg);
    const l = label(it, i);
    if (l) svgText(svg, cx, H - 2, l, { 'text-anchor': 'middle', class: i === hi ? 'cc-strong' : '' });
    if (!it.tip) return;
    const hit = svgEl('rect', { class: 'cc-hit', x: slot * i, y: 0, width: slot, height: H }, svg);
    hit.addEventListener('pointerenter', e => { bar.classList.add('dim'); showTipLines(e, it.tip); });
    hit.addEventListener('pointermove', moveChartTip);
    hit.addEventListener('pointerleave', e => { bar.classList.remove('dim'); if (e.pointerType !== 'touch') hideChartTip(); });
  });
}

// Ranked list: name and value on one line, a thin bar under them
function stRows(el, rows) {
  el.replaceChildren(...rows.map(r => {
    const row = document.createElement('div');
    row.className = 'st-row';
    row.innerHTML = '<span class="st-row-name"></span><span class="st-row-val"></span><div class="st-row-track"><div class="st-row-fill"></div></div>';
    row.children[0].textContent = row.children[0].title = r.name;
    row.children[1].textContent = r.value;
    row.querySelector('.st-row-fill').style.width = Math.max(2, r.frac * 100) + '%';
    return row;
  }));
}

function renderStatsFromSessions(allSessions) {
  _lastAllSessions = allSessions;
  try {
    const n = chartRangeDays, to = todayStr(), from = stDayAt(to, n - 1);
    const prevFrom = stDayAt(to, 2 * n - 1), prevTo = stDayAt(to, n);
    stRange = { from, to, n };
    const cur = allSessions.filter(s => s.date >= from && s.date <= to);
    const prev = allSessions.filter(s => s.date >= prevFrom && s.date <= prevTo);
    const sum = list => list.reduce((a, s) => a + (s.duration || 0), 0);
    const total = sum(cur), prevTotal = sum(prev);
    const periodWord = n === 7 ? 'week' : `${n} days`;

    // Target streak (3.5h days in a row) feeds the timer screen's goal bar and the milestone toasts
    const today = new Date();
    const byDay = {};
    for (let i = n - 1; i >= 0; i--) { const d = new Date(today); d.setDate(today.getDate() - i); byDay[dateStr(d)] = 0; }
    cur.forEach(s => { if (byDay[s.date] !== undefined) byDay[s.date] += (s.duration || 0); });
    const targetDays = new Set(Object.entries(byDay).filter(([, v]) => v >= GOAL_SECS).map(([k]) => k));
    let targetStreak = 0;
    const tchk = new Date(today);
    if (!targetDays.has(todayStr())) tchk.setDate(tchk.getDate() - 1);
    while (targetDays.has(dateStr(tchk))) { targetStreak++; tchk.setDate(tchk.getDate() - 1); }
    localStorage.setItem('dwt_target_streak', targetStreak);

    // ── Milestone celebrations ──────────────────────────────────────────────
    const TARGET_STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];
    const HOURS_MILESTONES = [10, 25, 50, 100, 200, 500];
    let celebrated;
    try { celebrated = JSON.parse(localStorage.getItem('dwt_celebrated') || '{}'); } catch { celebrated = {}; }
    const totalHours = Math.floor(sum(allSessions) / 3600);
    const targetStreakHit = [...TARGET_STREAK_MILESTONES].reverse().find(m => targetStreak >= m && !celebrated['ts' + m]);
    const hoursHit = [...HOURS_MILESTONES].reverse().find(m => totalHours >= m && !celebrated['h' + m]);
    if (targetStreakHit) {
      celebrated['ts' + targetStreakHit] = 1;
      localStorage.setItem('dwt_celebrated', JSON.stringify(celebrated));
      setTimeout(() => {
        showToast('🔥', `${targetStreakHit}-day target streak!`, 'You hit 3.5h for ' + targetStreakHit + ' days straight');
        ringProgress.classList.remove('ring-celebrate');
        void ringProgress.offsetWidth;
        ringProgress.classList.add('ring-celebrate');
        ringProgress.addEventListener('animationend', () => ringProgress.classList.remove('ring-celebrate'), { once: true });
      }, 400);
    }
    if (hoursHit) {
      celebrated['h' + hoursHit] = 1;
      localStorage.setItem('dwt_celebrated', JSON.stringify(celebrated));
      setTimeout(() => showToast('💯', `${hoursHit} hours of deep work!`, "That's serious focus"), targetStreakHit ? 2200 : 400);
    }

    // ── Headline: total, against the period before, then the daily chart ────
    statsChartModel = buildDayModel(allSessions, n);
    monthChartModel = n === monthRangeDays ? statsChartModel : buildDayModel(allSessions, monthRangeDays);
    const { avg, best, goalDays } = chartSummary(statsChartModel);
    $('stTotal').textContent = total ? fmtHM(total) : '0m';
    const pct = prevTotal ? Math.round((total - prevTotal) / prevTotal * 100) : null;
    $('stDelta').innerHTML = pct == null
      ? (total ? 'Nothing logged in the period before to compare with' : '')
      : pct === 0 ? `Same as the previous ${periodWord}`
      : `<b>${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%</b> on the previous ${periodWord} (${fmtHM(prevTotal)})`;
    $('stRead').innerHTML = !total
      ? 'No focus sessions in this period yet. Start one from the Timer tab and it shows up here.'
      : `Averaging <b>${fmtHM(avg)}</b> a day. ` + (goalDays
        ? `<b>${goalDays}</b> of ${n} days reached the 3.5h goal${best.secs ? `, the best was ${fmtHM(best.secs)} on ${fmtDayMonth(best.date)}` : ''}.`
        : `No day reached the 3.5h goal yet; the best was ${fmtHM(best.secs)} on ${fmtDayMonth(best.date)}.`);

    const rated = cur.filter(s => s.focusRating != null), prevRated = prev.filter(s => s.focusRating != null);
    const avgFocus = stMean(rated.map(s => s.focusRating)), prevFocus = stMean(prevRated.map(s => s.focusRating));
    const closedDays = Object.entries(sdDays).filter(([d, r]) => d >= from && d <= to && r?.closedAt).length;
    const figs = [];
    if (cur.length) figs.push([cur.length, `sessions, ${fmtHM(Math.round(total / cur.length))} each on average`]);
    if (avgFocus != null) figs.push([avgFocus.toFixed(1), 'average focus out of 5']);
    if (Object.keys(sdDays).length) figs.push([`${closedDays}/${n}`, 'days closed with the shutdown']);
    $('stFigs').replaceChildren(...figs.map(([v, l]) => {
      const d = document.createElement('div');
      d.innerHTML = '<b></b><span></span>';
      d.children[0].textContent = v; d.children[1].textContent = l;
      return d;
    }));
    drawColumns($('barChart'), statsChartModel);
    renderMonthCard();

    // ── When do you focus best? Minutes in each clock hour, split across the hours a session spans ──
    const hourSecs = Array(24).fill(0), hourRatings = Array.from({ length: 24 }, () => []);
    cur.forEach(s => {
      let t = tsMs(s.startedAt), rem = s.duration || 0;
      if (!t) return;
      if (s.focusRating != null) hourRatings[new Date(t).getHours()].push(s.focusRating);
      while (rem > 0) {
        const d = new Date(t), next = new Date(d); next.setHours(d.getHours() + 1, 0, 0, 0);
        const chunk = Math.min(rem, (next - d) / 1000);
        hourSecs[d.getHours()] += chunk; t += chunk * 1000; rem -= chunk;
      }
    });
    const used = hourSecs.map((v, h) => v ? h : null).filter(h => h != null);
    $('stRhythm').hidden = !used.length;
    if (used.length) {
      const h0 = Math.min(7, ...used), h1 = Math.max(21, ...used);
      const hours = []; for (let h = h0; h <= h1; h++) hours.push(h);
      let win = h0, winSecs = -1;
      for (let h = h0; h < h1; h++) if (hourSecs[h] + hourSecs[h + 1] > winSecs) { winSecs = hourSecs[h] + hourSecs[h + 1]; win = h; }
      const peak = hours.reduce((a, h) => hourSecs[h] > hourSecs[a] ? h : a, h0);
      let txt = `<b>${stClock(win)}–${stClock(win + 2)}</b> holds ${Math.round(winSecs / total * 100)}% of your focus.`;
      const overall = stMean(rated.map(s => s.focusRating));
      const bestRated = hours.filter(h => hourRatings[h].length >= 3)
        .reduce((a, h) => !a || stMean(hourRatings[h]) > stMean(hourRatings[a]) ? h : a, null);
      if (bestRated != null && stMean(hourRatings[bestRated]) >= overall + 0.2)
        txt += ` Sessions starting around <b>${stClock(bestRated)}</b> rate best (${stMean(hourRatings[bestRated]).toFixed(1)} vs ${overall.toFixed(1)}).`;
      drawMini($('stHours'), hours.map(h => ({ v: hourSecs[h], tip: [['tv', hourSecs[h] ? fmtHM(Math.round(hourSecs[h])) : 'No focus'],
        ['td', `${stClock(h)} – ${stClock(h + 1)}`], ...(hourRatings[h].length ? [['', `Started here: ${stPlural(hourRatings[h].length, 'rated session')}, focus ${stMean(hourRatings[h]).toFixed(1)}`]] : [])] })),
        { label: (_, i) => hours[i] % 3 === 0 ? stShort(hours[i]) : '', hi: hours.indexOf(peak), aria: 'Focus by hour of day' });

      // Weekdays only mean something over more than one week
      $('stDowWrap').hidden = n < 30;
      if (n >= 30) {
        const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        const occ = Array(7).fill(0), secs = Array(7).fill(0);
        statsChartModel.forEach(m => { const w = (new Date(m.date + 'T12:00:00').getDay() + 6) % 7; occ[w]++; secs[w] += m.secs; });
        const avgW = secs.map((s, i) => occ[i] ? s / occ[i] : 0);
        const top = avgW.indexOf(Math.max(...avgW));
        txt += ` ${NAMES[top]}s are your strongest day, ${fmtHM(Math.round(avgW[top]))} on average.`;
        drawMini($('stDow'), avgW.map((v, i) => ({ v, tip: [['tv', v ? fmtHM(Math.round(v)) : 'No focus'], ['td', `${NAMES[i]}s, on average`], ['', stPlural(occ[i], NAMES[i]) + ' in this period']] })),
          { label: (_, i) => NAMES[i][0], hi: top, aria: 'Average focus per weekday' });
      }
      $('stRhythmA').innerHTML = txt;
    }

    // ── Where did the time go? Labels grouped case-insensitively ────────────
    const tasks = {};
    cur.forEach(s => {
      const name = (s.label || '').trim();
      if (!name) return;
      const k = name.toLowerCase();
      (tasks[k] ||= { name, secs: 0 }).secs += s.duration || 0;
    });
    const ranked = Object.values(tasks).sort((a, b) => b.secs - a.secs);
    const unlabeled = total - ranked.reduce((a, t) => a + t.secs, 0);
    $('stTasks').hidden = !total;
    if (!ranked.length) {
      $('stTasksA').textContent = 'Name your sessions in “What are you working on?” and the time is split by task here.';
      $('stTasksList').replaceChildren();
    } else {
      const top = ranked.slice(0, 5), rest = ranked.slice(5).reduce((a, t) => a + t.secs, 0);
      const rows = top.map(t => ({ name: t.name, secs: t.secs }));
      if (rest) rows.push({ name: `${ranked.length - 5} other tasks`, secs: rest });
      if (unlabeled >= 60) rows.push({ name: 'No name', secs: unlabeled });
      $('stTasksA').innerHTML = `<b>${escHtml(ranked[0].name)}</b> took ${Math.round(ranked[0].secs / total * 100)}% of your focus, across ${stPlural(ranked.length, 'task')}.`;
      stRows($('stTasksList'), rows.map(r => ({ name: r.name, value: `${fmtHM(r.secs)}  ${Math.round(r.secs / total * 100)}%`, frac: r.secs / ranked[0].secs })));
    }

    // ── How good was the focus? Rating by session length ──────────────────
    $('stQuality').hidden = !cur.length;
    if (!rated.length) {
      $('stQualityA').textContent = 'Rate your sessions when they end, and this shows which lengths and times give you your best focus.';
      $('stLenWrap').hidden = true;
    } else {
      const B = [[0, 20, 'under 20 min', '<20'], [20, 45, '20–45 min', '20–45'], [45, 60, '45–60 min', '45–60'], [60, 90, '60–90 min', '60–90'], [90, Infinity, 'over 90 min', '90+']];
      const buckets = B.map(([lo, hi, long, short]) => ({ long, short, r: rated.filter(s => (s.duration || 0) / 60 >= lo && (s.duration || 0) / 60 < hi).map(s => s.focusRating) }));
      const ok = buckets.filter(b => b.r.length >= 2);
      const bestB = ok.reduce((a, b) => !a || stMean(b.r) > stMean(a.r) ? b : a, null);
      let txt = `<b>${avgFocus.toFixed(1)} / 5</b> across ${stPlural(rated.length, 'rated session')}`;
      txt += prevFocus != null && Math.abs(avgFocus - prevFocus) >= 0.1 ? `, ${avgFocus > prevFocus ? 'up' : 'down'} from ${prevFocus.toFixed(1)}.` : '.';
      if (bestB && ok.length >= 2) txt += ` Sessions of <b>${bestB.long}</b> rate highest.`;
      $('stQualityA').innerHTML = txt;
      $('stLenWrap').hidden = false;
      drawMini($('stLen'), buckets.map(b => ({ v: stMean(b.r) || 0, tip: [['tv', b.r.length ? `${stMean(b.r).toFixed(1)} / 5` : 'Not rated'], ['td', `Sessions ${b.long}`], ['', stPlural(b.r.length, 'rated session')]] })),
        { label: b => b.short, hi: bestB && ok.length >= 2 ? buckets.indexOf(bestB) : -1, max: 5, aria: 'Average focus rating by session length' });
    }

    // ── What pulled you away? How often, and what it cost the rating ──────
    const dist = {};
    cur.forEach(s => (s.distractions || []).forEach(d => {
      const key = typeof d === 'string' && d.startsWith('other: ') ? d.slice(7) : d;
      (dist[key] ||= { name: DLABELS[key] || key, n: 0, r: [] }).n++;
      if (s.focusRating != null) dist[key].r.push(s.focusRating);
    }));
    const dlist = Object.values(dist).sort((a, b) => b.n - a.n);
    const clean = rated.filter(s => !(s.distractions || []).length).length;
    $('stDistr').hidden = !dlist.length && !rated.length;
    if (!dlist.length) {
      $('stDistrA').textContent = rated.length ? 'No distractions logged in this period.' : '';
      $('stDistrList').replaceChildren();
    } else {
      const cost = d => d.r.length >= 2 ? stMean(d.r) - avgFocus : null;
      const worst = dlist.filter(d => cost(d) != null && cost(d) <= -0.2).sort((a, b) => cost(a) - cost(b))[0];
      let txt = `<b>${escHtml(dlist[0].name)}</b> came up most, in ${dlist[0].n} of ${stPlural(cur.length, 'session')}.`;
      if (worst) txt += ` Sessions with <b>${escHtml(worst.name)}</b> rated ${Math.abs(cost(worst)).toFixed(1)} lower.`;
      if (rated.length) txt += ` ${clean} of ${rated.length} rated sessions had none.`;
      $('stDistrA').innerHTML = txt;
      stRows($('stDistrList'), dlist.slice(0, 6).map(d => {
        const c = cost(d);
        return { name: d.name, value: `${d.n}×` + (c != null && Math.abs(c) >= 0.1 ? `  ${c > 0 ? '+' : '−'}${Math.abs(c).toFixed(1)} focus` : ''), frac: d.n / dlist[0].n };
      }));
    }

    renderStJournal();
  } catch (err) {
    showError('Stats error: ' + err.message);
  }
}

// ── What did you capture? The journal over the same period ──────────────────
function renderStJournal() {
  if (!stRange) return;
  const { from, to, n } = stRange;
  const body = $('stJournalBody');
  if (!jrAll) { $('stJournalA').textContent = 'Loading the journal…'; body.replaceChildren(); return; }
  // Intentions are saved from the session name at START, so they'd only repeat the sessions
  const list = jrAll.filter(e => e.date >= from && e.date <= to && e.type !== 'pre');
  if (!list.length) {
    $('stJournalA').textContent = 'Nothing written in this period. Notes, ideas and wins from the Journal show up here.';
    body.replaceChildren();
    return;
  }
  const days = new Set(list.map(e => e.date)).size;
  const asked = list.filter(e => e.prompt).length;
  const todos = list.filter(e => e.isTodo);
  const done = todos.filter(e => e.todoCompleted && !e.letGo).length, letGo = todos.filter(e => e.letGo).length;
  const open = todos.length - done - letGo;
  let txt = `<b>${list.length} ${list.length === 1 ? 'entry' : 'entries'}</b> on ${days} of ${n} days.`;
  if (asked) txt += ` ${asked} answered a question.`;
  if (todos.length) txt += ` <b>${Math.round(done / todos.length * 100)}%</b> of the to-dos written are done.`;
  $('stJournalA').innerHTML = txt;

  const seg = parts => `<div class="st-seg">${parts.filter(p => p.n).map(p =>
    `<i style="flex:${p.n};background:${p.c}" title="${escHtml(p.l)}: ${p.n}"></i>`).join('')}</div>`;
  const legend = parts => `<div class="st-legend">${parts.filter(p => p.n).map(p =>
    `<span>${p.icon ? `<span style="color:${p.c};display:inline-flex">${jrIcon(p.icon)}</span>` : `<i class="st-sw" style="background:${p.c}"></i>`}${escHtml(p.l)}<em>${p.n}</em></span>`).join('')}</div>`;

  const kinds = Object.keys(JR_KIND).filter(k => k !== 'pre')
    .map(k => ({ icon: k, l: JR_KIND[k][0], c: JR_KIND[k][1], n: list.filter(e => (e.isTodo ? 'todo' : e.type) === k).length }));
  let html = `<div class="st-jcols"><div><div class="st-sub">What kind of entries</div>${seg(kinds)}${legend(kinds)}</div>`;
  if (todos.length) {
    const tp = [{ l: 'Done', c: 'var(--blue)', n: done }, { l: 'Let go', c: 'color-mix(in srgb, var(--muted) 55%, transparent)', n: letGo }, { l: 'Still open', c: 'var(--chart-zero)', n: open }];
    html += `<div><div class="st-sub">${stPlural(todos.length, 'to-do')}</div>${seg(tp)}${legend(tp)}</div>`;
  }
  const tags = {};
  list.forEach(e => (e.tags || []).forEach(t => { if (t !== 'idea' && t !== 'ideas') tags[t] = (tags[t] || 0) + 1; }));
  const topTags = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (topTags.length) html += `<div><div class="st-sub">Tags you used most</div><div class="st-tags">${topTags.map(([t, c]) =>
    `<button class="st-tag" data-tag="${escHtml(t)}">#${escHtml(t)}<em>${c}</em></button>`).join('')}</div></div>`;
  html += '</div>';

  // Newest win, and the newest insight (or idea), as something to read again
  const pick = types => list.find(e => !e.isTodo && types.includes(e.type) && stPlain(e.text));
  const quotes = [pick(['win']), pick(['insight']) || pick(['idea'])].filter(Boolean);
  if (quotes.length) html += `<div class="st-sub st-quotes-h">Worth reading again</div><div class="st-quotes">${quotes.map(e => {
    const [lbl, c] = jrKind(e), t = stPlain(e.text);
    return `<button class="st-quote" data-id="${escHtml(e.id || '')}" data-date="${e.date}">
      <span class="st-quote-text">${escHtml(t.length > 220 ? t.slice(0, 219) + '…' : t)}</span>
      <span class="st-quote-meta"><span style="color:${c};display:inline-flex">${jrIcon(e.isTodo ? 'todo' : e.type)}</span>${lbl}, ${jrDayLabel(e.date)}</span></button>`;
  }).join('')}</div>`;
  body.innerHTML = html;
}

$('stJournalBody').addEventListener('click', e => {
  const tag = e.target.closest('.st-tag');
  if (tag) {
    jrFilter = '#' + tag.dataset.tag; jrQuery = ''; $('jrSearch').value = '';
    showJournalDay(todayStr()); jrGo(1, true);
    return;
  }
  const q = e.target.closest('.st-quote');
  if (q) { showJournalDay(q.dataset.date); jrOpenDay(q.dataset.date, q.dataset.id || null); }
});

async function loadAllSessions() {
  if (!uid || !db) return null;
  const snap = await getDocs(sessionsCol());
  return snap.docs.map(d => d.data()).filter(isFinished);
}

async function renderStats() {
  if (!uid || !db) return;
  renderFoodStats();
  try {
    renderStatsFromSessions(await loadAllSessions());
  } catch (err) { showError('Stats: ' + err.message); }
  // The journal card needs every entry; the Journal tab's copy is reused while it's fresh
  if (!jrAll || Date.now() - jrLoadedAt > 5 * 60 * 1000) { await loadJournalAll(); renderStJournal(); }
}
