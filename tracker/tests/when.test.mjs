// Day and repeat rules. Run: node --test tracker/tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dateStr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ctx = vm.createContext({ dateStr, todayStr: () => '2026-12-23' });   // a Wednesday
vm.runInContext(fs.readFileSync(new URL('../js/when.js', import.meta.url), 'utf8') + ';globalThis.w = { whFalls, whNext, whFirst, whFollow, whRepeat, whTime, whShort, whDateLabel };', ctx);
const { whFalls, whNext, whFirst, whFollow, whRepeat, whTime, whShort, whDateLabel } = ctx.w;
const days = (...d) => ({ kind: 'days', days: d }), every = n => ({ kind: 'every', n }), month = day => ({ kind: 'month', day });
const WEEK = days(1, 2, 3, 4, 5);

test('weekdays skip the weekend', () => {
  assert.equal(whNext(WEEK, '2026-12-25'), '2026-12-28');
  assert.equal(whNext(WEEK, '2026-12-23'), '2026-12-24');
  assert.equal(whFirst(WEEK, '2026-12-26'), '2026-12-28');
  assert.equal(whFirst(WEEK, '2026-12-23'), '2026-12-23');
  assert.equal(whNext(days(3), '2026-12-23'), '2026-12-30');
});
test('monthly: shorter months use their last day, then go back', () => {
  assert.equal(whNext(month(1), '2026-12-23'), '2027-01-01');
  assert.equal(whNext(month(31), '2027-01-31'), '2027-02-28');
  assert.equal(whNext(month(31), '2027-02-28'), '2027-03-31');
});
test('a repeating to-do done late: every 2 days counts from today, fixed days keep their days', () => {
  const e = { repId: 'r', repN: 3, text: 'x\n- [x] a\n> - [X] b', date: '2026-12-21', repeat: every(2), at: '09:00' };
  const n = whFollow(e, '2026-12-22');
  assert.equal(n.date, '2026-12-24');
  assert.equal(n.id, 'r-4');
  assert.equal(n.text, 'x\n- [ ] a\n> - [ ] b');
  assert.equal(n.at, '09:00');
  assert.equal(whFollow({ ...e, repeat: days(1, 3, 5) }, '2026-12-22').date, '2026-12-23');
});
test('one missed for a week comes back once, on the next day', () => {
  assert.equal(whFollow({ repId: 'r', text: '', date: '2026-12-14', repeat: WEEK }, '2026-12-23').date, '2026-12-24');
});
test('done early, a fixed day moves on to the one after', () => {
  assert.equal(whFollow({ repId: 'r', text: '', date: '2027-01-01', repeat: month(1) }, '2026-12-28').date, '2027-02-01');
});
test('meetings: every 14 days counts from the first, also over a clock change', () => {
  assert.ok(whFalls(every(14), '2026-04-06', '2026-03-09'));
  assert.ok(!whFalls(every(14), '2026-04-05', '2026-03-09'));
  assert.ok(whFalls(null, '2026-12-23', '2026-12-23') && !whFalls(null, '2026-12-24', '2026-12-23'));
  assert.ok(!whFalls(WEEK, '2026-12-22', '2026-12-23'), 'not before it starts');
});
test('words', () => {
  assert.equal(whRepeat(WEEK), 'Mon–Fri');
  assert.equal(whRepeat(days(4, 1, 2, 3)), 'Mon–Thu');
  assert.equal(whRepeat(days(5, 1, 3)), 'Mon, Wed, Fri');
  assert.equal(whRepeat(days(0, 6)), 'Sat, Sun');
  assert.equal(whRepeat(days(0, 1, 2, 3, 4, 5, 6)), 'Every day');
  assert.deepEqual([1, 2, 3, 11, 21, 31].map(n => whRepeat(month(n)).slice(15)), ['1st', '2nd', '3rd', '11th', '21st', '31st']);
  assert.equal(whTime('12:00', '12:30'), '12–12:30 PM');
  assert.equal(whTime('11:30', '12:15'), '11:30 AM–12:15 PM');
  assert.equal(whTime('00:05'), '12:05 AM');
  assert.equal(whShort({ date: '2026-12-23', repeat: days(1, 2, 3, 4), at: '12:00', until: '12:30' }), 'Mon–Thu, 12–12:30 PM');
  assert.deepEqual(['2026-12-23', '2026-12-24', '2027-01-04'].map(whDateLabel), ['Today', 'Tomorrow', 'Mon, Jan 4']);
});
