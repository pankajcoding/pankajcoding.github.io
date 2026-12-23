// Click-through test of the real tracker page on the fake backend. Open tests/e2e.html#run (after node tracker/tests/make-e2e.mjs).
// Each step uses the screen as a person would (buttons, the Park sheet, the reflection, reloads standing in for a closed tab).
// Steps that reload carry on after the reload (the step number is kept in sessionStorage). Results: window.__e2e and the box top-left.
(() => {
  if (location.hash !== '#run') return;
  const STEP = 'e2e_step', LOG = 'e2e_log';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = id => document.getElementById(id);
  const btn = t => [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim() === t);
  const click = t => { const b = btn(t); if (!b) throw new Error(`no visible "${t}" button`); b.click(); };
  const recs = () => Object.entries(__fs.all()).filter(([k]) => k.includes('/sessions/')).map(([k, v]) => ({ id: k.split('/').pop(), ...v }));
  const rec = label => recs().filter(r => r.label === label);
  const pass = async mins => { for (let i = 0; i < mins; i++) { __shift(60000); await sleep(550); } };   // time passing with the tab open
  const cards = () => [...document.querySelectorAll('.session-card .session-label-input')].map(i => i.value);
  const state = () => document.querySelector('.timer-state-label').textContent;
  const reflOpen = () => $('reflectionOverlay').classList.contains('show');
  const skipReflection = () => $('reflectionOverlay').dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const closeBreak = () => { const b = $('breakSuggestionOverlay'); if (b?.classList.contains('show')) btn('SKIP')?.click(); };
  const setLabel = v => { $('labelInput').value = v; };
  const errors = JSON.parse(sessionStorage.getItem('e2e_errors') || '[]');
  addEventListener('error', e => { errors.push(e.message); sessionStorage.setItem('e2e_errors', JSON.stringify(errors)); });
  const log = JSON.parse(sessionStorage.getItem(LOG) || '[]');
  const check = (name, ok, detail = '') => log.push({ name, ok: !!ok, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  const reload = () => { sessionStorage.setItem(LOG, JSON.stringify(log)); setTimeout(() => location.reload(), 50); };

  const steps = [
    async () => { __fs.reset(); localStorage.removeItem('dwt_crash_recovery'); localStorage.removeItem('dwt_focus_on'); localStorage.removeItem('dwt_food_place'); localStorage.removeItem('dwt_quiet'); sessionStorage.removeItem('e2e_errors'); reload(); },

    async () => {   // a finished session is recorded before the reflection, and stays when the tab closes with it open
      click('STOPWATCH'); setLabel('stopwatch'); click('START'); await sleep(200);
      check('START creates a running record', rec('stopwatch')[0]?.state === 'running', rec('stopwatch')[0]?.state);
      await pass(12); click('FINISH'); await sleep(400);
      const r = rec('stopwatch');
      check('FINISH saves it in place (one record, 12 min)', r.length === 1 && r[0].state === 'done' && Math.round(r[0].duration / 60) === 12, r.map(x => [x.state, x.duration]));
      check('reflection open, session already listed', reflOpen() && cards().includes('stopwatch'));
      reload();
    },
    async () => {
      check('closing the tab with the reflection open keeps the session', cards().filter(c => c === 'stopwatch').length === 1 && rec('stopwatch').length === 1 && !reflOpen());
      click('POMODORO'); click('15m'); setLabel('pomodoro skipped'); click('START'); await sleep(200);
      await pass(16); await sleep(400);
      check('a Pomodoro reaching its end is saved (900 s) and asks for the reflection', rec('pomodoro skipped')[0]?.duration === 900 && reflOpen());
      skipReflection(); await sleep(600);
      check('skipping the reflection keeps the session and offers a break', rec('pomodoro skipped').length === 1 && $('breakSuggestionOverlay').classList.contains('show'));
      closeBreak(); await sleep(300);
      setLabel('pomodoro rated'); click('START'); await sleep(200); await pass(16); await sleep(400);
      document.querySelector('.star-btn[data-r="4"]').click(); click('MORE →'); document.querySelector('.distraction-chip[data-d="phone"]').click();
      $('reflSave').click(); await sleep(500); closeBreak();
      const r = rec('pomodoro rated')[0];
      check('the reflection is added to the same record', r?.focusRating === 4 && r.distractions?.includes('phone') && rec('pomodoro rated').length === 1, r && [r.focusRating, r.distractions]);
      check('🍅 count is 2', $('pomoCount').textContent === '2', $('pomoCount').textContent);

      setLabel('short park'); click('START'); await sleep(200); await pass(2); click('STOP'); await sleep(400);
      check('STOP opens the Park sheet', $('parkOverlay').classList.contains('show'));
      $('parkSaveBtn').click(); await sleep(500);
      check('under 5 min leaves no record and keeps the task name', rec('short park').length === 0 && $('labelInput').value === 'short park');
      setLabel('long park'); click('START'); await sleep(200); await pass(10); click('STOP'); await sleep(400);
      document.querySelector('.park-chip[data-r="external"]').click(); $('parkNext').value = 'next step'; $('parkSaveBtn').click(); await sleep(600);
      const p = rec('long park')[0];
      check('a parked Pomodoro is saved void with its reason', p?.voided === true && p.parkReason === 'external' && Math.round(p.duration / 60) === 10, p && [p.voided, p.parkReason, p.duration]);
      check('…and its note goes to the Journal', Object.values(__fs.all()).some(v => typeof v.text === 'string' && v.text.startsWith('Parked “long park” · 10 min · interrupted')));
      check('…and it is not a 🍅', $('pomoCount').textContent === '2');

      setLabel(''); click('STOPWATCH'); document.querySelector('.btn-focus').click(); await sleep(300);
      setLabel('focus mode'); $('labelInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await sleep(300);
      check('Enter in the task starts it and stays in focus mode', state() === 'running' && document.body.classList.contains('focus-mode'));
      await pass(8); click('FINISH'); await sleep(400); $('reflDoneBtn').click(); await sleep(400); closeBreak(); fmSet(false);
      check('a session in focus mode is recorded', rec('focus mode')[0]?.state === 'done');

      setLabel('crash'); click('START'); await sleep(200); await pass(4);
      reload();
    },
    async () => {   // the tab was reloaded mid-session
      await sleep(400);
      check('after a reload mid-session the timer carries on', state() === 'running' && $('labelInput').value === 'crash' && /00:04/.test(document.querySelector('.timer-display').textContent), document.querySelector('.timer-display').textContent);
      check('…with a "Timer picked up" note', [...document.querySelectorAll('.milestone-toast')].some(t => t.textContent.includes('Timer picked up')));
      clearInterval(intervalId); clearTimeout(endTimeoutId);   // the tab "closes": nothing ticks or writes any more
      __shift(10 * 60000);
      reload();
    },
    async () => {
      await sleep(400);
      check('a session nobody kept alive comes back paused with the lost card', state() === 'paused' && getComputedStyle($('lostCard')).display !== 'none', $('lostCardText').textContent);
      $('lostCardKeep').click(); await sleep(800); click('FINISH'); await sleep(500);
      const r = rec('crash');
      check('Keep going counts the gap: one record of 14 min', r.length === 1 && Math.round(r[0].duration / 60) === 14, r.map(x => x.duration));
      skipReflection(); await sleep(300); closeBreak();
      const now = Date.now();
      localStorage.setItem('dwt_crash_recovery', JSON.stringify({ startedAt: now - 40 * 60000, endedAt: now - 10 * 60000, mode: 'pomodoro', pomoDuration: 1800, label: 'old build', elapsed: 1800, ts: now, sid: 'old-build', extra: null }));
      reload();
    },
    async () => {   // food marks: a tap saves its own meal only, answers and the place come back after a reload
      const F = s => document.querySelector('#fdClock ' + s), food = () => __fs.all()['users/e2e/meta/food'];
      const today = new Date().toLocaleDateString('en-CA');
      check('food marks start in the menu bar, not filled', $('fdClock').dataset.place === 'menu' && document.querySelectorAll('#fdTab .fd-0').length === 3);
      $('fdTab').click(); F('[data-i="0"]').click(); await sleep(100);
      check('one tap saves a healthy breakfast', food().days[today].breakfast.v === 1 && !food().days[today].lunch);
      const { doc, setDoc } = firebaseSdk;   // another device marks dinner and picks a place
      await setDoc(doc({}, 'users', 'e2e', 'meta', 'food'), { days: { [today]: { dinner: { v: 1, why: null, how: null } } }, place: 'side' }, { merge: true }); await sleep(100);
      check('another device’s mark and place show up here', F('[data-i="2"] .fd-1') && $('fdClock').dataset.place === 'side' && food().days[today].breakfast.v === 1);
      F('[data-i="1"]').click(); F('[data-i="1"]').click(); F('[data-own]').click(); F('.fd-own input').value = 'pizza <b>'; F('.fd-own [type=submit]').click(); F('[data-w="No time"]').click(); await sleep(100);
      const m = food().days[today].lunch;
      check('✕ keeps a typed answer and the cause', m.v === 2 && m.why === 'Pizza <b>' && m.how === 'No time' && !F('.fd-n b'), m);
      $('themeToggle').click(); document.querySelector('[data-place-pick="todo"]').click(); $('themeSheetClose').click(); await sleep(100);
      check('the place picked in Settings is saved', food().place === 'todo' && $('fdClock').dataset.place === 'todo');
      reload();
    },
    async () => {
      const F = s => document.querySelector('#fdClock ' + s);
      check('food marks and place are back after a reload', $('fdClock').dataset.place === 'todo' && F('[data-i="0"] .fd-1') && F('[data-i="1"] .fd-2') && F('[data-i="2"] .fd-1'));
      F('[data-i="1"]').click(); await sleep(100);
      const m = __fs.all()['users/e2e/meta/food'].days[new Date().toLocaleDateString('en-CA')].lunch;
      check('clearing a mark clears its reasons', m.v === 0 && !m.why && !m.how, m);
      const { doc, setDoc } = firebaseSdk, lastMonth = dateStr(fdMonthStart(1)), title = () => document.querySelector('.fm-nav b').textContent;
      const lands = async back => { for (let i = 0; i < 80 && title() !== fdMonthName(back); i++) await sleep(100); await sleep(1100); };   // a tab in the background draws few frames
      await setDoc(doc({}, 'users', 'e2e', 'meta', 'food'), { days: { [lastMonth]: { lunch: { v: 1, why: null, how: null } } } }, { merge: true }); await sleep(100);
      document.querySelector('[data-food-open]').click(); document.querySelector('[data-view=month]').click();
      document.querySelector('[data-back="1"]').click(); await lands(1);
      check('the food month turns back a page and stops at the first month', title() === fdMonthName(1) && document.querySelector('[data-back="1"]').disabled, title());
      document.querySelector('[data-back="-1"]').click(); await lands(0);
      check('and forward again to this month', title() === fdMonthName(0) && document.querySelector('[data-back="-1"]').disabled, title());
      $('foodDlg').close();
      // The journal can be hidden: nothing shows or opens it, the writing box and to-dos stay, a long hold brings it back
      const seen = s => !!document.querySelector(s)?.getClientRects().length;
      $('themeToggle').click(); $('quietBtn').click();
      showJournalDay(lastMonth);
      check('hiding the journal removes its tab and link', !seen('.tab[data-tab=journal]') && !seen('#journalOpenLink') && !seen('#panel-journal'));
      check('the writing box, to-dos and food stay', seen('#tpWriter') && seen('#tpTodoBlock') && seen('#fdClock'));
      $('themeToggle').click(); check('Settings says nothing about it', !seen('#quietBtn') && !$('themeSheet').hidden); $('themeSheetClose').click();
      reload();
    },
    async () => {
      const seen = s => !!document.querySelector(s)?.getClientRects().length, hold = async ms => {
        $('themeToggle').dispatchEvent(new PointerEvent('pointerdown')); await sleep(ms);
        $('themeToggle').dispatchEvent(new PointerEvent('pointerup')); $('themeToggle').click(); };
      check('it is still hidden after a reload', !seen('.tab[data-tab=journal]'));
      await hold(300); check('a short press just opens Settings', !$('themeSheet').hidden && !seen('.tab[data-tab=journal]')); $('themeSheetClose').click();
      await hold(2300); check('a 2-second hold brings the journal back', $('themeSheet').hidden && seen('.tab[data-tab=journal]') && seen('#journalOpenLink'));
    },
    async () => {
      await sleep(400);
      check('a session an older build left in localStorage is saved once', rec('old build').length === 1 && rec('old build')[0].state === 'done' && !localStorage.getItem('dwt_crash_recovery'));
      // Obvious checks: every finished record is a card, nothing is left live, and the total adds up
      const done = recs().filter(r => r.endedAt);
      check('every finished session is listed once', done.length === cards().length && new Set(cards()).size === cards().length, [done.length, cards()]);
      check('nothing is left running or paused', recs().every(r => r.state === 'done'), recs().map(r => r.state));
      const sum = done.reduce((s, r) => s + r.duration, 0);
      const shown = $('todayTotal').textContent;
      const want = `${Math.floor(sum / 3600) ? Math.floor(sum / 3600) + 'h ' : ''}${Math.floor(sum % 3600 / 60)}m ${sum % 60}s`;
      check('Today total = sum of the sessions', shown === want, [shown, want]);
      check('no script errors on any page load', errors.length === 0, errors);
    },
  ];

  const done = () => {
    sessionStorage.removeItem(STEP); sessionStorage.removeItem(LOG);
    window.__e2e = log;
    const fails = log.filter(l => !l.ok);
    console.table(log);
    const box = document.createElement('pre');
    box.style.cssText = 'position:fixed;top:8px;left:8px;z-index:99999;max-width:620px;max-height:90vh;overflow:auto;background:#111;color:#eee;font:12px/1.5 monospace;padding:12px;border-radius:8px';
    box.textContent = `${log.length - fails.length}/${log.length} passed\n\n` + log.map(l => `${l.ok ? '✓' : '✗'} ${l.name}${l.ok ? '' : '  → ' + l.detail}`).join('\n');
    document.body.appendChild(box);
  };

  addEventListener('load', async () => {
    await sleep(700);   // sign-in and the first snapshots
    let i = +(sessionStorage.getItem(STEP) || 0);
    while (i < steps.length) {
      sessionStorage.setItem(STEP, i + 1);
      const willReload = steps[i].toString().includes('reload()');
      try { await steps[i](); } catch (e) { check(`step ${i} threw`, false, e.message); if (willReload) reload(); }
      if (willReload) { sessionStorage.setItem(LOG, JSON.stringify(log)); return; }
      i++;
    }
    done();
  });
})();
