'use strict';
// When: the day, time and repeat of a to-do or a meeting: the rules, the words for them, and the picker.
// A value is { date: 'YYYY-MM-DD', at: 'HH:MM' | null, until: 'HH:MM' | null, repeat: null | { kind: 'days', days: [0–6, Sunday 0] }
// | { kind: 'every', n } | { kind: 'month', day } }. The rules and words use no DOM: tests/when.test.mjs runs this file in Node.

const whDay = date => new Date(date + 'T12:00:00');
const whAdd = (date, n) => { const d = whDay(date); d.setDate(d.getDate() + n); return dateStr(d); };
const whNow = () => ({ date: todayStr(), at: null, until: null, repeat: null });

// Whether something that starts on `start` falls on `date`. The 31st means the last day in shorter months.
function whFalls(r, date, start) {
  if (date < start) return false;
  if (!r) return date === start;
  const d = whDay(date);
  if (r.kind === 'days') return r.days.includes(d.getDay());
  if (r.kind === 'month') return d.getDate() === Math.min(r.day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate());
  return Math.round((d - whDay(start)) / 864e5) % r.n === 0;
}
// The next time after `from`; "every n days" counts from it
function whNext(r, from) {
  if (r.kind === 'every') return whAdd(from, r.n);
  let d = whAdd(from, 1);
  while (!whFalls(r, d, d)) d = whAdd(d, 1);
  return d;
}
const whFirst = (r, from) => whFalls(r, from, from) ? from : whNext(r, from);

// The to-do that follows a repeating one done today. Its id comes from the one before it, so two devices ticking the same one make one.
function whFollow(e, today) {
  const fixed = e.repeat.kind !== 'every', n = (e.repN || 0) + 1;
  return { id: `${e.repId}-${n}`, repId: e.repId, repN: n, repeat: e.repeat, at: e.at || null, until: e.until || null,
    date: whNext(e.repeat, fixed && e.date > today ? e.date : today),
    text: e.text.replace(/^((?:>\s?)*\s*[-*•]\s+)\[[xX]\]/gm, '$1[ ]') };
}

// ─── Words ───
const WH_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const whMins = t => +t.slice(0, 2) * 60 + +t.slice(3);
const whHHMM = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function whTime(at, until) {
  if (!at) return '';
  const part = t => { const m = whMins(t), h = Math.floor(m / 60); return [`${h % 12 || 12}${m % 60 ? ':' + t.slice(3) : ''}`, h < 12 ? 'AM' : 'PM']; };
  const [a, ap] = part(at);
  if (!until) return `${a} ${ap}`;
  const [b, bp] = part(until);
  return ap === bp ? `${a}–${b} ${bp}` : `${a} ${ap}–${b} ${bp}`;
}
function whRepeat(r) {
  if (r.kind === 'every') return r.n === 1 ? 'Every day' : `Every ${r.n} days`;
  if (r.kind === 'month') { const n = r.day; return `Monthly on the ${n}${n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`; }
  const on = [1, 2, 3, 4, 5, 6, 0].filter(d => r.days.includes(d)), pos = on.map(d => (d + 6) % 7);
  if (on.length === 7) return 'Every day';
  return on.length > 2 && pos.at(-1) - pos[0] === on.length - 1 ? `${WH_DAYS[on[0]]}–${WH_DAYS[on.at(-1)]}` : on.map(d => WH_DAYS[d]).join(', ');
}
function whDateLabel(date) {
  const today = todayStr();
  return date === today ? 'Today' : date === whAdd(today, 1) ? 'Tomorrow'
    : whDay(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: date.slice(0, 4) !== today.slice(0, 4) && date > whAdd(today, 300) ? 'numeric' : undefined });
}
const whShort = v => [v.repeat ? whRepeat(v.repeat) : whDateLabel(v.date), whTime(v.at, v.until)].filter(Boolean).join(', ');
// Under a to-do's name: its time and how it repeats
const whMeta = e => [whTime(e.at, e.until), e.repeat && whRepeat(e.repeat)].filter(Boolean).join(' · ');

// ─── Picker ───
// Draws itself into host; onChange(value) after each change. A meeting always has a start and an end.
const WH_CAL = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h10v9H3zM3 7.2h10M5.6 2.3v3M10.4 2.3v3"/></svg>';
function whMeetingNow() {   // the next full hour, for half an hour
  const h = Math.min(23, new Date().getHours() + 1);
  return { ...whNow(), at: whHHMM(h * 60), until: whHHMM(h * 60 + 30) };
}
function whPicker(host, onChange = () => { }) {
  let v = whNow(), meeting = false, mode = 'today';
  const pill = (attr, val, label, on) => `<button type="button" data-${attr}="${val}" aria-pressed="${!!on}">${label}</button>`;
  const words = () => {
    const first = whDateLabel(v.date), t = whTime(v.at, v.until);
    if (v.repeat) return [`${whRepeat(v.repeat)}${t ? ', ' + t : ''}`,
      !meeting && v.repeat.kind === 'every' ? `First: ${first}. Then counted from the day you did it.` : `Next: ${first}`];
    return [`${first}${t ? ', ' + t : ''}`, meeting ? 'Passes by itself, never carried over.' : v.date > todayStr() ? 'Until then it waits under Coming up.' : ''];
  };
  const sum = () => { const [a, b] = words(); host.querySelector('.wh-sum').innerHTML = `${a}${b ? `<small>${b}</small>` : ''}`; };
  const draw = () => {
    const r = v.repeat;
    host.innerHTML = `<div class="wh-pills" role="group" aria-label="When">${[['today', 'Today'], ['tomorrow', 'Tomorrow'], ['day', 'Pick a day'], ['repeat', 'Repeat']].map(([k, l]) => pill('mode', k, l, mode === k)).join('')}</div>
      ${mode === 'day' ? `<label class="wh-row"><span>Day</span><input type="date" data-f="date" min="${todayStr()}" value="${v.date}" /></label>` : ''}
      ${mode === 'repeat' ? `<div class="wh-pills" role="group" aria-label="How it repeats">${[['days', 'Certain days'], ['every', 'Every few days'], ['month', 'Monthly']].map(([k, l]) => pill('kind', k, l, r.kind === k)).join('')}</div>` : ''}
      ${r?.kind === 'days' ? `<div class="wh-days" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-day="${d}" aria-pressed="${r.days.includes(d)}" aria-label="${WH_DAYS[d]}">${WH_DAYS[d][0]}</button>`).join('')}</div>
      <div class="wh-pills">${pill('set', '1,2,3,4,5', 'Mon–Fri', r.days.length === 5 && !r.days.includes(0) && !r.days.includes(6))}${pill('set', '0,1,2,3,4,5,6', 'Every day', r.days.length === 7)}</div>` : ''}
      ${r?.kind === 'every' ? `<label class="wh-row"><span>Every</span><input type="number" data-f="n" min="1" max="365" value="${r.n}" /><span>days</span></label>` : ''}
      ${r?.kind === 'month' ? `<label class="wh-row"><span>On day</span><input type="number" data-f="month" min="1" max="31" value="${r.day}" /><span>of the month</span></label>` : ''}
      <div class="wh-row"><span>Time</span><input type="time" data-f="at" aria-label="Starts at" value="${v.at || ''}" /><span>to</span><input type="time" data-f="until" aria-label="Ends at" value="${v.until || ''}"${v.at ? '' : ' disabled'} />
        ${v.at && !meeting ? '<button type="button" class="wh-x" data-clear>No time</button>' : ''}</div>
      <div class="wh-sum" aria-live="polite"></div>`;
    sum();
  };
  const repeat = r => { v = { ...v, repeat: r, date: r ? whFirst(r, todayStr()) : v.date }; };
  host.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const today = todayStr(), wd = whDay(today).getDay(), d = b.dataset;
    if (d.mode) {
      mode = d.mode;
      if (mode === 'repeat') { if (!v.repeat) repeat({ kind: 'days', days: [1, 2, 3, 4, 5] }); }
      else v = { ...v, repeat: null, date: mode === 'today' ? today : mode === 'tomorrow' ? whAdd(today, 1) : v.date };
    } else if (d.kind) repeat(d.kind === 'days' ? { kind: 'days', days: [wd] } : d.kind === 'every' ? { kind: 'every', n: 2 } : { kind: 'month', day: +today.slice(8) });
    else if (d.set) repeat({ kind: 'days', days: d.set.split(',').map(Number) });
    else if (d.day) {
      const x = +d.day, days = v.repeat.days.includes(x) ? v.repeat.days.filter(y => y !== x) : [...v.repeat.days, x];
      if (!days.length) return;   // at least one day stays on
      repeat({ kind: 'days', days });
    } else if ('clear' in d) v = { ...v, at: null, until: null };
    const again = Object.entries(d)[0];
    draw();
    host.querySelector(`[data-${again[0]}="${again[1]}"]`)?.focus();   // redrawn: keep the keyboard where it was
    onChange(v);
  });
  host.addEventListener('change', e => {
    const f = e.target.dataset.f, x = e.target.value;
    if (!f) return;
    const num = (max) => Math.min(max, Math.max(1, Math.round(+x) || 1));
    if (f === 'date') v = { ...v, date: x > todayStr() ? x : todayStr() };
    if (f === 'n') repeat({ kind: 'every', n: num(365) });
    if (f === 'month') repeat({ kind: 'month', day: num(31) });
    if (f === 'at') {   // moving the start keeps the length
      const long = v.at && v.until ? whMins(v.until) - whMins(v.at) : 30;
      if (x || !meeting) v = { ...v, at: x || null, until: x && (v.until || meeting) ? whHHMM(Math.min(1439, whMins(x) + long)) : null };
    }
    if (f === 'until' && (x || !meeting)) v = { ...v, until: x ? (x > v.at ? x : whHHMM(Math.min(1439, whMins(v.at) + 30))) : null };
    if (f === 'at' || f === 'until') {   // written in place: a redraw would take the caret out of the time field
      const at = host.querySelector('[data-f=at]'), until = host.querySelector('[data-f=until]');
      if (at.value !== (v.at || '')) at.value = v.at || '';
      if (until.value !== (v.until || '')) until.value = v.until || '';
      until.disabled = !v.at;
    } else if (e.target.value !== String({ date: v.date, n: v.repeat?.n, month: v.repeat?.day }[f])) e.target.value = { date: v.date, n: v.repeat?.n, month: v.repeat?.day }[f];
    sum();
    onChange(v);
  });
  return {
    get: () => v,
    set(nv, isMeeting = false) {
      const today = todayStr();
      meeting = isMeeting;
      v = nv ? { date: nv.date > today ? nv.date : nv.repeat ? whFirst(nv.repeat, today) : today, at: nv.at || null, until: nv.until || null, repeat: nv.repeat || null } : meeting ? whMeetingNow() : whNow();
      mode = v.repeat ? 'repeat' : v.date === today ? 'today' : v.date === whAdd(today, 1) ? 'tomorrow' : 'day';
      draw();
    },
  };
}

// The same picker in a dialog, for a to-do or meeting that exists already. name: a meeting's name, which can be changed there.
let whDlgPick = null, whDlgSave = null;
function openWhen({ title, name = null, value, meeting = false, onSave }) {
  const dlg = $('whDlg');
  if (!whDlgPick) {
    whDlgPick = whPicker($('whDlgBody'));
    dlg.addEventListener('keydown', e => e.stopPropagation());   // no page shortcuts from in here
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    $('whDlgForm').addEventListener('submit', () => whDlgSave?.(whDlgPick.get(), $('whDlgName').value.trim()));   // method=dialog closes it
  }
  $('whDlgTitle').textContent = title;
  $('whDlgName').hidden = name == null;
  $('whDlgName').value = name || '';
  whDlgSave = onSave;
  whDlgPick.set(value, meeting);
  dlg.showModal();
  (name == null ? dlg.querySelector('[data-mode][aria-pressed=true]') : $('whDlgName')).focus();
}
