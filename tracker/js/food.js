'use strict';
// Food marks: breakfast, lunch and dinner, each not filled / healthy ✓ / off ✕, with two optional reasons after ✕.

// ─── Data ─────────────────────────────────────────────────────────────────────
// One record, meta/food, followed live on every device:
//   days: { [date]: { breakfast|lunch|dinner: { v: 0 not filled | 1 healthy | 2 off, why: what it was, how: the cause } } }
//   plans: { [meal]: 'what I'll have next time' }, place: where the marks sit on the page (FD_PLACES)
// A tap writes only its own meal, so two devices marking different meals never undo each other.
const FD_MEALS = ['breakfast', 'lunch', 'dinner'];
const FD_NAMES = ['Breakfast', 'Lunch', 'Dinner'];
const FD_STATES = ['not filled', 'healthy', 'off'];
const FD_ASK = {
  why: { title: 'What was it?', list: ['Bread', 'Sweets', 'Fried', 'Takeaway', 'Too much'], hint: 'Pizza, late snack…' },
  how: { title: 'Why?', list: ['No time', 'Craving', 'Stressed', 'Bored', 'With friends', 'No options'], hint: 'Travelling, too tired…' },
};
const FD_WHEN = { 'No time': 'when there’s no time', Craving: 'from a craving', Stressed: 'when stressed', Bored: 'when bored', 'With friends': 'with friends', 'No options': 'when nothing healthy is around' };
const FD_PLACES = { menu: 'Menu bar', side: 'Beside clock', panel: 'Side panel', top: 'Top strip', under: 'Under START', todo: 'Like to-dos' };
const FD_PLACE_KEY = 'dwt_food_place';
const FD_NONE = { v: 0, why: null, how: null };

let fdDays = {}, fdPlans = {};
let fdLoaded = false, fdUnsub = null;
let fdAsk = null;                    // the open question: { date, where, i: meal, q: 'why' | 'how', own: typing an answer }
let fdView = 'week', fdBack = 0;     // the pop-up: week or month, and months back
let fdShownDay = todayStr();
let fdPlace = FD_PLACES[localStorage.getItem(FD_PLACE_KEY)] ? localStorage.getItem(FD_PLACE_KEY) : 'menu';

const fdMeal = (date, i) => fdDays[date]?.[FD_MEALS[i]] || FD_NONE;
const fdLast = (from, to) => Array.from({ length: to - from + 1 }, (_, k) => jrDateAt(to - k));   // days ago, oldest first
const fdFirstDay = () => Object.keys(fdDays).filter(d => FD_MEALS.some((_, i) => fdMeal(d, i).v)).sort()[0];
const fdTop = counts => Object.entries(counts).sort((a, b) => b[1] - a[1]);
const fdSaid = m => [m.why, m.how].filter(Boolean).join(', ').toLowerCase() || FD_STATES[m.v];

function loadFood() {
  fdUnsub?.();
  fdUnsub = onSnapshot(doc(db, 'users', uid, 'meta', 'food'), snap => {
    const d = snap.data() || {};
    fdDays = d.days || {};
    fdPlans = d.plans || {};
    fdLoaded = true;
    if (FD_PLACES[d.place] && d.place !== fdPlace) fdSetPlace(d.place, { sync: false });
    fdDraw(true);
  }, err => showError('Couldn’t load the food marks: ' + err.message));
}
function unloadFood() { fdUnsub?.(); fdUnsub = null; fdDays = {}; fdPlans = {}; fdLoaded = false; fdAsk = null; fdDraw(); }

function fdSave(patch) {
  if (!uid || !db) return;
  setDoc(doc(db, 'users', uid, 'meta', 'food'), patch, { merge: true }).catch(err => showError('Couldn’t save the food marks: ' + err.message));
}
function fdSetMeal(date, i, patch) {
  const meal = { ...fdMeal(date, i), ...patch };
  fdDays[date] = { ...fdDays[date], [FD_MEALS[i]]: meal };
  fdSave({ days: { [date]: { [FD_MEALS[i]]: meal } } });
}

// Counts over some days. Meals not filled never count.
function fdTally(dates) {
  const t = { ok: 0, n: 0, why: {}, how: {}, meal: FD_MEALS.map(() => ({ ok: 0, n: 0, why: {}, how: {} })) };
  dates.forEach(date => FD_MEALS.forEach((_, i) => {
    const m = fdMeal(date, i);
    if (!m.v) return;
    for (const x of [t, t.meal[i]]) {
      x.n++;
      if (m.v === 1) x.ok++;
      for (const q of ['why', 'how']) if (m[q]) x[q][m[q]] = (x[q][m[q]] || 0) + 1;
    }
  }));
  t.pct = t.n ? Math.round(t.ok / t.n * 100) : null;
  return t;
}

// Answers typed before, newest first
function fdOwn(q) {
  const seen = new Set();
  Object.keys(fdDays).sort().reverse().forEach(d => FD_MEALS.forEach((_, i) => {
    const w = fdMeal(d, i)[q];
    if (w && !FD_ASK[q].list.includes(w)) seen.add(w);
  }));
  return [...seen];
}
// "pizza" and "Pizza" are one answer
function fdTyped(q, text) {
  const t = text.trim().replace(/\s+/g, ' ');
  if (!t) return null;
  return [...FD_ASK[q].list, ...fdOwn(q)].find(w => w.toLowerCase() === t.toLowerCase()) || t[0].toUpperCase() + t.slice(1);
}

// ─── The marks ────────────────────────────────────────────────────────────────
const FD_ICON = ['',
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.3 3.3L13 4.8"/></svg>',
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>'];

function fdOpenBtn() {
  const p = fdTally(fdLast(0, 6)).pct;
  return `<button class="fd-open" data-food-open aria-haspopup="dialog" aria-label="Food stats${p === null ? '' : `, ${p}% healthy in the last 7 days`}">
    <svg viewBox="0 0 14 12" width="13" height="11" fill="currentColor" aria-hidden="true"><rect y="8" width="2.8" height="4" rx=".6"/><rect x="3.7" y="5.5" width="2.8" height="6.5" rx=".6"/><rect x="7.4" y="3" width="2.8" height="9" rx=".6"/><rect x="11.1" y=".5" width="2.9" height="11.5" rx=".6"/></svg>${p === null ? 'Food stats' : `${p}% last 7 days`}</button>`;
}

// where: 'clock' (first page), 'journal' (the chosen day), 'shutdown' (step 1)
function fdHtml(date, where) {
  const meals = FD_MEALS.map((_, i) => fdMeal(date, i)), left = meals.filter(m => !m.v).length;
  const right = where === 'shutdown' ? (left ? `${left} to fill` : 'all filled') : fdOpenBtn();
  let ask = '';
  if (fdAsk && fdAsk.date === date && fdAsk.where === where) {
    const q = FD_ASK[fdAsk.q];
    ask = `<div class="fd-why"><span>${q.title}</span>${fdAsk.own
      ? `<form class="fd-own"><input maxlength="30" placeholder="${q.hint}" aria-label="Your own answer" autocomplete="off"><button type="submit">Add</button><button type="button" data-own-x aria-label="Cancel">×</button></form>`
      : [...q.list, ...fdOwn(fdAsk.q).slice(0, 3)].map(w => `<button data-w="${escHtml(w)}">${escHtml(w)}</button>`).join('')
        + '<button class="fd-plus" data-own>+ Other</button><button class="fd-skip" data-skip>Skip</button>'}</div>`;
  }
  return `<div class="tp-head"><span>FOOD</span><span class="tp-head-r">${right}</span></div>
    <div class="fd-row">${meals.map((m, i) => `<button class="fd-m" data-i="${i}" aria-label="${FD_NAMES[i]}: ${escHtml(fdSaid(m))}"><span class="fd-c fd-${m.v}">${FD_ICON[m.v]}</span>
      <span><b class="fd-n" data-l="${FD_NAMES[i][0]}">${FD_NAMES[i]}</b>${[m.why, m.how].filter(Boolean).map(t => `<small>${escHtml(t)}</small>`).join('')}</span></button>`).join('')}</div>${ask}`;
}
const fdBlock = (date, where) => `<div class="fd" data-date="${date}" data-where="${where}">${fdHtml(date, where)}</div>`;

// Three small dots: today in the tab row, and under each day of the Journal's week strip (from the first day ever marked)
const fdDots = date => { const first = fdFirstDay(); return first && date >= first ? FD_MEALS.map((_, i) => `<u class="fd-${fdMeal(date, i).v}"></u>`).join('') : ''; };

// Redraws every surface. synced: the change came from the account, so a box being typed in is left alone.
function fdDraw(synced = false) {
  const typing = el => synced && document.activeElement?.matches('input') && el.contains(document.activeElement);
  $('fdClock').dataset.date = todayStr();
  document.querySelectorAll('.fd').forEach(el => {
    const html = fdHtml(el.dataset.date, el.dataset.where);
    if (el.fdLast !== html && !typing(el)) { el.innerHTML = html; el.fdLast = html; }
  });
  $('fdTab').innerHTML = FD_MEALS.map((_, i) => `<u class="fd-${fdMeal(todayStr(), i).v}"></u>`).join('');
  $('fdTab').setAttribute('aria-label', 'Food today: ' + FD_NAMES.map((n, i) => `${n.toLowerCase()} ${FD_STATES[fdMeal(todayStr(), i).v]}`).join(', '));
  document.querySelectorAll('#jrStrip .jr-ds').forEach(b => { b.querySelector('.fd-dots').innerHTML = fdDots(b.dataset.date); });
  if ($('foodDlg').open && !typing($('foodDlg'))) fdRenderCard();
  if ($('panel-stats').classList.contains('active')) renderFoodStats();
}

function fdFocus(el, i) { (fdAsk ? el.querySelector('.fd-own input, .fd-why button') : el.querySelector(`[data-i="${i}"]`))?.focus(); }
function fdAnswer(el, w) {   // w null = skipped
  const { date, i, q } = fdAsk;
  fdAsk = q === 'why' ? { ...fdAsk, q: 'how', own: false } : null;
  if (w) fdSetMeal(date, i, { [q]: w });
  fdDraw();
  fdFocus(el, i);
}

document.addEventListener('click', e => {
  if (e.target.closest('[data-food-open]')) { fdView = 'week'; fdBack = 0; fdRenderCard(); $('foodDlg').showModal(); $('foodDlg').scrollTop = 0; return; }
  if (e.target.closest('#fdTab')) return fdOpenMenu(!$('fdClock').classList.contains('open'));
  const el = e.target.closest('.fd');
  if (!el) { if (!e.target.closest('dialog')) fdOpenMenu(false); return; }
  if (!fdLoaded) return;
  const mark = e.target.closest('.fd-m'), w = e.target.closest('[data-w]');
  if (mark) {
    const i = +mark.dataset.i, v = (fdMeal(el.dataset.date, i).v + 1) % 3;
    fdAsk = v === 2 ? { date: el.dataset.date, where: el.dataset.where, i, q: 'why' } : null;
    fdSetMeal(el.dataset.date, i, { v, why: null, how: null });
    fdDraw();
    el.querySelector(`[data-i="${i}"]`).focus();
  } else if (w) fdAnswer(el, w.dataset.w);
  else if (e.target.closest('[data-skip]')) fdAnswer(el, null);
  else if (e.target.closest('[data-own], [data-own-x]')) { fdAsk.own = !fdAsk.own; fdDraw(); fdFocus(el); }
});
document.addEventListener('submit', e => {
  const form = e.target.closest('.fd-own');
  if (!form) return;
  e.preventDefault();
  const w = fdTyped(fdAsk.q, form.querySelector('input').value);
  if (w) fdAnswer(form.closest('.fd'), w); else form.querySelector('input').focus();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const el = e.target.closest?.('.fd');
  if (e.target.closest?.('.fd-own')) { fdAsk.own = false; fdDraw(); fdFocus(el); }
  else if ($('fdClock').classList.contains('open')) { fdOpenMenu(false); $('fdTab').focus(); }
});

// ─── Where the marks sit on the first page ────────────────────────────────────
const FD_PUT = {
  menu: el => document.querySelector('.tabs').append(el),
  side: el => document.querySelector('.ring-container').after(el),
  panel: el => $('tpTodoBlock').before(el),
  top: el => document.querySelector('.tabs').after(el),
  under: el => $('btnRow').after(el),
  todo: el => $('tpTodoBlock').after(el),
};
function fdOpenMenu(on) {   // Menu bar only: the dots open a small card
  $('fdClock').classList.toggle('open', on && fdPlace === 'menu');
  $('fdTab').setAttribute('aria-expanded', on && fdPlace === 'menu');
}
function fdSetPlace(place, { sync = true } = {}) {
  fdPlace = place;
  localStorage.setItem(FD_PLACE_KEY, place);
  fdOpenMenu(false);
  $('fdClock').dataset.place = document.body.dataset.food = place;
  FD_PUT[place]($('fdClock'));
  $('foodPlaceOpts').innerHTML = Object.entries(FD_PLACES).map(([k, name]) =>
    `<button class="theme-acc-opt${k === place ? ' on' : ''}" data-place-pick="${k}" aria-pressed="${k === place}">${name}</button>`).join('');
  if (sync) fdSave({ place });
}
$('foodPlaceOpts').addEventListener('click', e => {
  const k = e.target.closest('[data-place-pick]')?.dataset.placePick;
  if (!k) return;
  fdSetPlace(k);
  $('foodPlaceOpts').querySelector(`[data-place-pick="${k}"]`).focus();
});

// ─── The pop-up: last 7 days, or a month ──────────────────────────────────────
const fdMonthStart = back => { const t = new Date(todayStr() + 'T12:00:00'); return new Date(t.getFullYear(), t.getMonth() - back, 1, 12); };
function fdMonthDays(back) {   // up to today
  const f = fdMonthStart(back), n = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => dateStr(new Date(f.getFullYear(), f.getMonth(), i + 1, 12))).filter(d => d <= todayStr());
}
const fdMonthName = back => fdMonthStart(back).toLocaleDateString('en-US', { month: 'long' });
const fdTimes = n => n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times';
const fdDayTip = date => escHtml(`${jrDayLabel(date)}: ` + FD_MEALS.map((m, i) => `${m} ${fdSaid(fdMeal(date, i))}`).join(', '));

function fdWeekHtml(dates) {
  const four = fdTally(fdLast(0, 27)), off = x => x.n ? (x.n - x.ok) / x.n : 0;
  const hard = four.meal.reduce((b, x, i) => off(x) > off(four.meal[b]) ? i : b, 0), h = four.meal[hard];
  const [why] = fdTop(h.why), [how] = fdTop(h.how);
  const usually = (why?.[1] > 1 ? `, usually ${escHtml(why[0].toLowerCase())}` : '')
    + (how?.[1] > 1 ? (FD_WHEN[how[0]] ? ` ${why?.[1] > 1 ? '' : 'mostly '}${FD_WHEN[how[0]]}` : ` (${escHtml(how[0].toLowerCase())})`) : '');
  const blocks = Array.from({ length: 12 }, (_, i) => [i, fdTally(fdLast((11 - i) * 7, (11 - i) * 7 + 6)).pct]).filter(x => x[1] !== null);
  let trend = '';
  if (blocks.length > 1) {
    const avg = a => a.reduce((t, x) => t + x[1], 0) / a.length, rise = avg(blocks.slice(-4)) - avg(blocks.slice(0, 4));
    const title = blocks.length < 6 ? 'Your weeks so far' : rise > 4 ? 'You’re eating better than before' : rise < -4 ? 'A little lower than before' : 'Holding steady';
    const X = i => i / 11 * 100, Y = v => 96 - v * .92, first = blocks[0], end = blocks.at(-1);
    const line = blocks.map(([i, v], k) => {
      if (!k) return `M${X(i)} ${Y(v)}`;
      const [pi, pv] = blocks[k - 1], mx = (X(pi) + X(i)) / 2;
      return `C${mx} ${Y(pv)} ${mx} ${Y(v)} ${X(i)} ${Y(v)}`;
    }).join('');
    const ago = k => k === 0 ? 'last 7 days' : k === 1 ? '1 week ago' : `${k} weeks ago`;
    trend = `<div class="fw-trend"><h4>${title}</h4><div class="fw-line"><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Healthy meals by week, from ${first[1]}% to ${end[1]}%"><defs><linearGradient id="fwG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--green)" stop-opacity=".35"/><stop offset="1" stop-color="var(--green)" stop-opacity="0"/></linearGradient></defs>
      <path d="${line}L${X(end[0])} 100L${X(first[0])} 100Z" fill="url(#fwG)"/><path class="ln" d="${line}"/></svg><i style="left:${X(end[0])}%;top:${Y(end[1])}%"></i></div>
      <div class="fw-ends"><span><b>${first[1]}%</b> ${ago(11 - first[0])}</span><span><b>${end[1]}%</b> ${ago(11 - end[0])}</span></div></div>`;
  }
  return `<div class="fw-week"><div class="fw-lab"><small></small>${FD_NAMES.map(m => `<span>${m}</span>`).join('')}</div>${dates.map(date => {
    const today = date === todayStr();
    return `<button class="fw-col${today ? ' today' : ''}" data-day="${date}" title="${fdDayTip(date)}" aria-label="${fdDayTip(date)}. Open this day"><small>${today ? 'Today' : 'SMTWTFS'[new Date(date + 'T12:00:00').getDay()]}</small>${FD_MEALS.map((_, i) => { const { v } = fdMeal(date, i); return `<i class="m${v}">${FD_ICON[v]}</i>`; }).join('')}</button>`;
  }).join('')}</div>
    ${h.n - h.ok > 1 ? `<div class="fw-try"><p>${FD_NAMES[hard]} slips most${usually}.</p><label>Next ${FD_MEALS[hard]}, I’ll have <input data-plan="${FD_MEALS[hard]}" maxlength="60" placeholder="what instead?" value="${escHtml(fdPlans[FD_MEALS[hard]] || '')}"></label></div>` : ''}${trend}`;
}

// A small ring per day, filled by its share of healthy meals; a fully healthy day is solid
function fdDayPart(date) {
  const t = fdTally([date]);
  return t.n ? t.ok / (date === todayStr() ? 3 : t.n) : null;
}
function fdMonthHtml(dates, t) {
  const R = 2 * Math.PI * 17, causes = fdTop(t.how).slice(0, 3), foods = fdTop(t.why).slice(0, 2);
  const cells = dates.map(date => {
    const f = fdDayPart(date);
    return `<button class="fm-day${f === 1 ? ' full' : ''}${date === todayStr() ? ' today' : ''}" data-day="${date}" title="${fdDayTip(date)}" aria-label="${fdDayTip(date)}. Open this day">${f === null || f === 1 ? '' : `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/>${f ? `<circle class="on" cx="20" cy="20" r="17" stroke-dasharray="${R * f} ${R}"/>` : ''}</svg>`}<b>${+date.slice(-2)}</b></button>`;
  }).join('');
  const more = dateStr(fdMonthStart(fdBack)) > (fdFirstDay() || todayStr());
  const bold = w => `<b>${escHtml(w.toLowerCase())}</b>`;
  const said = [causes.length ? `Why meals slipped: ${causes.map(([w, n]) => `${bold(w)} ${fdTimes(n)}`).join(', ')}.` : '', foods.length ? `Mostly ${foods.map(([w]) => bold(w)).join(' and ')}.` : ''].filter(Boolean).join(' ');
  return `<div class="ff-pad"><div class="ff-page"><div class="fm-nav"><button data-back="1" aria-label="Month before"${more ? '' : ' disabled'}>‹</button><b>${fdMonthName(fdBack)}</b><button data-back="-1" aria-label="Month after"${fdBack ? '' : ' disabled'}>›</button></div>
      <div class="fm-grid">${[...'MTWTFSS'].map(L => `<small>${L}</small>`).join('')}${'<span></span>'.repeat((fdMonthStart(fdBack).getDay() + 6) % 7)}${cells}</div></div></div>
    <div class="fm-meals">${t.meal.map((x, i) => `<div><span>${FD_NAMES[i]}</span><b>${x.n ? `${x.ok} of ${x.n}` : '—'}</b><u><i style="width:${x.n ? x.ok / x.n * 100 : 0}%"></i></u></div>`).join('')}</div>
    ${said ? `<p class="fm-got">${said}</p>` : ''}`;
}

function fdRenderCard() {
  const week = fdView === 'week', dates = week ? fdLast(0, 6) : fdMonthDays(fdBack);
  const t = fdTally(dates), was = fdTally(week ? fdLast(7, 13) : fdMonthDays(fdBack + 1)).pct, d = t.pct === null || was === null ? null : t.pct - was;
  const kind = t.pct >= 80 ? 'good' : t.pct >= 60 ? 'steady' : 'mixed', full = dates.filter(x => fdDayPart(x) === 1).length;
  const title = !t.n ? 'Nothing marked yet' : t.n < 5 ? 'Just getting started' : week ? `A ${kind} week` : fdBack ? `A ${kind} ${fdMonthName(fdBack)}` : `A ${kind} month so far`;
  const text = !t.n ? 'Tap a meal to mark it.' : `${t.ok} of ${t.n} ${t.n === 1 ? 'meal was' : 'meals were'} healthy${d === null ? '' : `, ${Math.abs(d) < 3 ? 'about the same as' : d > 0 ? 'better than' : 'below'} ${week ? 'the 7 days before' : fdMonthName(fdBack + 1)}`}.${!week && full ? ` ${full} ${full === 1 ? 'day was' : 'days were'} fully healthy.` : ''}`;
  const C = 2 * Math.PI * 52;
  $('foodCard').innerHTML = `<div class="fm-sw" role="group" aria-label="Period"><button data-view="week" aria-pressed="${week}">Week</button><button data-view="month" aria-pressed="${!week}">Month</button></div>
    <div class="fw-top"><div class="fw-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/>${t.pct ? `<circle class="on" cx="60" cy="60" r="52" stroke-dasharray="${C * t.pct / 100} ${C}"/>` : ''}</svg><b>${t.pct === null ? '—' : t.pct + '<sup>%</sup>'}</b></div>
      <div><h3>${title}</h3><p>${text}</p></div></div>
    ${week ? fdWeekHtml(dates) : fdMonthHtml(dates, t)}`;
  if (!week) flipPad.attach();
}
$('foodDlg').addEventListener('click', e => {
  if (e.target === $('foodDlg') || e.target.closest('[data-food-close]')) return $('foodDlg').close();
  const v = e.target.closest('[data-view]'), g = e.target.closest('[data-back]'), d = e.target.closest('[data-day]');
  if (v) { fdView = v.dataset.view; fdBack = 0; fdRenderCard(); $('foodCard').querySelector(`[data-view="${fdView}"]`).focus(); }
  else if (g) { if (flipPad.turn(-g.dataset.back)) return; fdBack += +g.dataset.back; fdRenderCard(); ($('foodCard').querySelector(`[data-back="${g.dataset.back}"]:not(:disabled)`) || $('foodCard').querySelector('[data-back]:not(:disabled)'))?.focus(); }
  else if (d && isQuiet()) $('foodCard').querySelector('.fw-top p').textContent = d.title;   // no Journal to open: say the day's meals here
  else if (d) { $('foodDlg').close(); fdOpenMenu(false); showJournalDay(d.dataset.day); }
});
$('foodDlg').addEventListener('change', e => {
  const meal = e.target.dataset.plan;
  if (meal) { fdPlans[meal] = e.target.value.trim(); fdSave({ plans: { [meal]: fdPlans[meal] } }); }
});
$('foodDlg').addEventListener('keydown', e => e.stopPropagation());   // the page's one-key shortcuts stay quiet while it's open

// ─── Stats tab card (hidden until something is marked) ────────────────────────
function renderFoodStats() {
  const now = fdTally(fdLast(0, 27)), old = fdTally(fdLast(28, 55)), top = fdTop(now.how);
  $('stFood').hidden = !fdFirstDay();
  if ($('stFood').hidden) return;
  const d = old.n && now.n ? now.pct - old.pct : null;
  $('stFoodA').innerHTML = !now.n ? 'Nothing marked in the last 4 weeks.'
    : `<b>${now.pct}%</b> of the meals you marked in the last 4 weeks were healthy${d === null ? '' : `, ${Math.abs(d) < 3 ? 'about the same as' : `${d > 0 ? 'up' : 'down'} from <b>${old.pct}%</b> in`} the 4 weeks before`}.${top[0] ? ` The usual reason: <b>${escHtml(top[0][0].toLowerCase())}</b>.` : ''}`;
  const weeks = Array.from({ length: 12 }, (_, i) => { const k = 11 - i; return { ...fdTally(fdLast(k * 7, k * 7 + 6)), start: jrDateAt(k * 7 + 6), k }; });
  drawMini($('stFoodWeeks'), weeks.map(w => ({ v: w.pct || 0, tip: [['tv', w.n ? `${w.pct}% healthy` : 'Nothing marked'], ['td', w.k ? `7 days from ${fmtDayMonth(w.start)}` : 'Last 7 days'], ['', `${w.ok} of ${w.n} marked meals`]] })),
    { max: 100, hi: 11, label: (_, i) => i === 11 ? 'now' : i % 3 === 0 ? fmtDayMonth(weeks[i].start) : '', aria: 'Healthy share by week: ' + weeks.map(w => w.n ? w.pct + '%' : 'nothing marked').join(', ') });
  $('stFoodWhyWrap').hidden = !top.length;
  stRows($('stFoodWhy'), top.map(([name, n]) => ({ name, value: `${n}×  (${old.how[name] || 0}×)`, frac: n / top[0][1] })));
}

fdSetPlace(fdPlace, { sync: false });
fdDraw();
setInterval(() => { if (fdShownDay !== todayStr()) { fdShownDay = todayStr(); fdAsk = null; fdDraw(); } }, 30000);   // a new day starts empty
