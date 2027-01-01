// Click-through test of the real tracker page on the fake backend. Open tests/e2e.html#run (after node tracker/tests/make-e2e.mjs).
// Each step uses the screen as a person would (buttons, the Park sheet, the reflection, reloads standing in for a closed tab).
// #run=10-11 runs only those steps (in a fresh browser profile), so parts can run side by side.
// Steps that reload carry on after the reload (the step number is kept in sessionStorage). Results: window.__e2e and the box top-left.
(() => {
  const range = location.hash.match(/^#run(?:=(\d+)-(\d+))?$/);   // #run=10-11 runs only those steps, on an empty account
  if (!range) return;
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
    async () => { __fs.reset(); localStorage.removeItem('dwt_crash_recovery'); localStorage.removeItem('dwt_focus_on'); localStorage.removeItem('dwt_food_place'); localStorage.removeItem('dwt_quiet'); localStorage.removeItem('dwt_clock_off'); localStorage.removeItem('dwt_last_list'); sessionStorage.removeItem('fakefs_gate'); sessionStorage.removeItem('e2e_errors'); reload(); },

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
      const press = (k, el = document.activeElement || document.body) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
      const goTab = t => document.querySelector(`.tab[data-tab="${t}"]`).click();
      setLabel('keys'); goTab('stats'); press('s'); goTab('timer'); $('labelInput').focus(); press('s'); $('labelInput').blur(); press(' ');
      check('S does nothing on another tab or while typing, Space nothing when idle', timerState === 'idle');
      btn('20m').focus(); press('s'); await sleep(200);
      check('S starts the timer, also right after a button was used', state() === 'focus' && rec('keys')[0]?.state === 'running', state());
      document.activeElement.blur(); press(' '); check('Space pauses', timerState === 'paused');
      btn('RESUME').focus(); press(' '); check('Space on a button is left to the button', timerState === 'paused');
      document.activeElement.blur(); press('s'); check('S does not restart a paused session', timerState === 'paused' && rec('keys').length === 1);
      press(' '); check('Space resumes', timerState === 'running');
      click('STOP'); await sleep(400); $('parkSaveBtn').click(); await sleep(500);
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
      $('themeToggle').click(); document.querySelector('[data-place-pick="todo"]').click();
      const fam = el => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, ''), pick = (id, t) => [...$(id).children].find(b => b.textContent.endsWith(t)).click();
      const start = fam(document.body);
      pick('appFontOpts', 'Montserrat');
      check('App font changes the whole app', fam(document.body) === 'Montserrat' && fam($('btnRow').querySelector('button')) === 'Montserrat' && $('appFontOpts').querySelector('.on').textContent.endsWith('Montserrat'), fam(document.body));
      document.querySelectorAll('#themeChipsDark .theme-chip')[1].click();
      check('App font stays when the theme changes', fam(document.body) === 'Montserrat' && document.documentElement.dataset.palette === 'ember');
      document.querySelectorAll('#themeChipsDark .theme-chip')[0].click(); pick('appFontOpts', 'Theme');
      check('Theme brings the theme’s own font back', fam(document.body) === start, fam(document.body));
      pick('writeFontOpts', 'Kalam');
      $('jrTimeline').insertAdjacentHTML('beforeend', '<div class="jr-entry opens" id="fontT1"><div class="jr-text"><div class="jr-h">a</div></div></div><div class="jr-entry" id="fontT2"><div class="jr-text">b</div></div>');
      check('Writing font: journal notes, not to-dos or the app', fam($('fontT1').firstChild) === 'Kalam' && fam($('fontT1').querySelector('.jr-h')) === 'Kalam' && fam($('fontT2').firstChild) === start && fam(document.body) === start);
      $('fontT1').remove(); $('fontT2').remove();
      pick('appFontOpts', 'Technical');
      $('themeSheetClose').click(); await sleep(100);
      check('the place picked in Settings is saved', food().place === 'todo' && $('fdClock').dataset.place === 'todo');
      const key = (k, el = document.body, o = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o }));
      document.activeElement.blur();
      key('i'); check('I opens the shortcut guide', keysDlg.open);
      key('z'); key('n'); check('other shortcuts wait while the guide is open', keysDlg.open && !document.body.classList.contains('focus-mode') && !document.querySelector('.wr.open'));
      key('i'); check('I closes it again', !keysDlg.open);
      labelInput.focus(); key('i', labelInput); labelInput.blur(); key('i', document.body, { metaKey: true });
      openShutdown(); key('i'); closeShutdownSheet();
      check('I does nothing while typing, with ⌘, or over a sheet', !keysDlg.open);
      $('themeToggle').click(); $('keysOpen').click(); check('Settings opens the guide too', keysDlg.open && $('themeSheet').hidden); $('keysClose').click();
      reload();
    },
    async () => {
      const F = s => document.querySelector('#fdClock ' + s);
      check('font choices are back after a reload', document.documentElement.dataset.appFont === 'technical' && themePrefs.writeFont === 'kalam' && getComputedStyle(document.body).fontFamily.includes('Space Grotesk'));
      setThemePrefs({ ...themePrefs, appFont: 'theme', writeFont: 'app' });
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
    async () => {   // to-do tabs: an entry is in one list at a time, moves can be undone, the weekly look offers what waits
      const { doc, setDoc, Timestamp } = firebaseSdk, day = n => dateStr(new Date(Date.now() - n * 864e5));
      const put = (id, n, x) => setDoc(doc({}, 'users', 'e2e', 'journal', id), { text: id, date: day(n), tags: [], timestamp: Timestamp.fromMillis(Date.now() - n * 864e5), todoCompleted: false, ...x });
      await put('old idea', 20, { type: 'idea', isTodo: false }); await put('old later', 10, { type: 'todo', isTodo: true, later: true }); await put('old todo', 3, { type: 'todo', isTodo: true });
      await loadJournalEntries();
      const tab = t => document.querySelector(`#tpTabs [data-tp=${t}]`).click(), E = id => __fs.all()['users/e2e/journal/' + id];
      const row = id => document.querySelector(`#tpTodos [data-id="${id}"]`);
      const move = async (id, to) => { row(id).querySelector('[data-mv]').click(); row(id).querySelector(`[data-move=${to}]`).click(); await sleep(50); };
      const names2 = () => [...document.querySelectorAll('#tpTodos .jr-entry')].map(r => r.dataset.id);
      const move2 = async (id, to) => { tpMove(id, to); await sleep(50); };
      check('Today shows open to-dos only', row('old todo') && !row('old later') && !row('old idea'));
      tab('someday'); check('Later to-dos are in Someday', row('old later') && !row('old todo'));
      tab('ideas'); check('an old Idea is in Ideas, without a checkbox', row('old idea') && !row('old idea').querySelector('[type=checkbox]'));
      await move('old idea', 'today');
      check('an idea moved to Today leaves Ideas and becomes a to-do', !row('old idea') && E('old idea').isTodo && E('old idea').type === 'todo');
      tab('today'); check('…listed in Today with a checkbox', row('old idea')?.querySelector('[type=checkbox]'));
      $('undoBtn').click(); await sleep(50); check('Undo makes it an idea again', !row('old idea') && E('old idea').type === 'idea' && !E('old idea').isTodo);
      await move('old todo', 'ideas'); tab('ideas'); check('a to-do can move to Ideas', row('old todo') && E('old todo').type === 'idea');
      await move('old todo', 'letgo'); check('Let go hides an idea but keeps the entry', !row('old todo') && E('old todo').letGo === true);
      tab('someday'); $('tpAddTodo').click(); await sleep(600); tpWriter.ta.value = 'new someday'; tpWriter.rich?.set?.('new someday'); if (tpWriter.rich) tpWriter.rich.get = () => 'new someday'; tpWriter.save(); await sleep(200);
      check('Add to Someday saves there', [...document.querySelectorAll('#tpTodos .jr-text')].some(t => t.textContent === 'new someday'));
      await put('read', 4, { type: 'todo', isTodo: true, text: 'read\n- [x] one\n- [ ] two' }); await loadJournalEntries();
      tab('today'); await move('read', 'learn'); check('a to-do moved to Learn leaves Today', !row('read'));
      tab('someday'); check('…and is not in Someday', !row('read'));
      tab('learn'); check('…it is in Learn with its steps', row('read')?.querySelector('.tp-bar') && names2().length === 1);
      row('read').querySelector('.tp-step [data-go]').click(); check('▶ on a step fills the task field', $('labelInput').value === 'read · two', $('labelInput').value); setLabel('');
      $('tpAddTodo').click(); await sleep(300); tpWriter.rich = null; tpWriter.ta.value = 'new learn'; tpWriter.save(); await sleep(200);
      check('Add saves to Learn', names2().length === 2 && Object.values(__fs.all()).some(v => v.text === 'new learn' && v.learn === true));
      await move('read', 'today'); check('moving out of Learn clears it', E('read').learn === false && E('read').later === false); await move2('read', 'letgo');
      await put('apply', 0, { type: 'todo', isTodo: true, text: 'Apply\n- [ ] <https://example.com/a_b/25698>' }); await loadJournalEntries(); tab('today');
      const link = row('apply').querySelector('.tp-step-t');
      check('a pasted link shows without < >', link.textContent === 'example.com/a_b/25698' && link.querySelector('a')?.href === 'https://example.com/a_b/25698', link.innerHTML);
      await firebaseSdk.deleteDoc(doc({}, 'users', 'e2e', 'journal', 'apply')); await loadJournalEntries();
      openShutdown(); sdFlow.step = 1; renderShutdownSheet();
      const cards = l => [...document.querySelectorAll(`#sdBody [data-list=${l}] .sd-item-top span:first-of-type`)].map(x => x.textContent);
      check('shutdown asks only about Today; the weekly look has the longest-waiting first', !cards('items').includes('old later') && cards('review').join() === 'old idea,old later,new someday,new learn', [cards('items'), cards('review')]);
      sdFlow.items.forEach(x => { x.choice = 'tomorrow'; });
      document.querySelector('.sd-later summary').click(); await sleep(100);
      document.querySelector('#sdBody [data-list=review][data-i="0"] [data-v=tomorrow]').click(); await sleep(50);
      check('the weekly look stays open after a choice', document.querySelector('.sd-later').open);
      await sdClose(); await sleep(100);
      check('an idea sent to Tomorrow is a to-do for tomorrow; Keep only notes the look', E('old idea').isTodo && E('old idea').plannedFor === sdDate(1) && E('old later').later === true && E('old later').reviewedAt > 0);
      openShutdown(); check('the weekly look is not offered again this week', sdFlow.review.length === 0); closeShutdownSheet(); sdReopen();
      // Reorder: drag by the grip, or arrow keys on it; kept after a reload of the lists
      const names = () => [...document.querySelectorAll('#tpTodos .jr-entry:has(.tp-grip)')].map(r => r.dataset.id);
      const drag = async (id, over, below) => {
        const r = row(id), g = r.querySelector('.tp-grip'), o = row(over).getBoundingClientRect(), y0 = r.getBoundingClientRect().top + 5, y = below ? o.bottom - 2 : o.top + 2;
        const fire = (el, t, clientY) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, clientX: 5, clientY }));
        fire(g, 'pointerdown', y0); fire(window, 'pointermove', (y0 + y) / 2); fire(window, 'pointermove', y); fire(window, 'pointerup', y); await sleep(50);
      };
      for (const [i, n] of [['a', 3], ['b', 2], ['c', 1]]) { await put('idea ' + i, n, { type: 'idea', isTodo: false }); await put('todo ' + i, n, { type: 'todo', isTodo: true }); await put('some ' + i, n, { type: 'todo', isTodo: true, later: true }); }
      await loadJournalEntries();
      const sub = p => names().filter(x => x.startsWith(p)).map(x => x.slice(-1)).join('');
      tab('ideas'); check('ideas start newest first', sub('idea') === 'cba', names());
      await drag('idea a', 'idea c', false); check('an idea can be dragged to the top', sub('idea') === 'acb', names());
      await put('idea d', 0.5, { type: 'idea', isTodo: false }); await loadJournalEntries();
      check('the order is kept', sub('idea').replace('d', '') === 'acb', names());
      tab('someday'); await drag('some c', 'some a', true); check('Someday can be reordered', sub('some') === 'bac', names());
      tab('today'); check('Today starts with older ones by day', sub('todo ') === 'cba', names());
      await drag('todo a', 'todo c', false); await loadJournalEntries();
      check('an old to-do dragged up stays up and says its day', sub('todo ') === 'acb' && /\d/.test(row('todo a').querySelector('.jr-meta').textContent), names());
      row('todo c').querySelector('.tp-grip').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); await sleep(50);
      check('arrow keys on the grip move it too', sub('todo ') === 'cab', names());
      row('todo a').querySelector('[data-mv]').click(); check('the move menu opens', !!document.querySelector('.tp-move'));
      document.body.click(); check('a click elsewhere closes it', !document.querySelector('.tp-move'));
      $('themeToggle').click(); $('quietBtn').click(); tab('ideas');
      check('Ideas hides with the journal', !document.querySelector('#tpTabs [data-tp=ideas]').getClientRects().length && !row('old todo'));
      setQuiet(false); tab('today');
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
    async () => {   // days, repeats and meetings: tomorrow at 11:30
      const { doc, setDoc, deleteDoc, Timestamp } = firebaseSdk, J = 'users/e2e/journal/';
      const goTo = (days, h, m) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); __shift(d - Date.now()); };
      Object.keys(__fs.all()).filter(k => k.startsWith(J)).forEach(k => deleteDoc(doc({}, ...k.split('/'))));
      goTo(1, 11, 30); subscribeToday(); await sleep(300);
      const today = todayStr(), all = () => Object.entries(__fs.all()).filter(([k]) => k.startsWith(J)).map(([k, v]) => ({ id: k.slice(J.length), ...v }));
      const named = n => all().filter(e => e.text === n), one = (n, open = true) => named(n).find(e => e.todoCompleted === !open);
      const rows = () => [...document.querySelectorAll('#tpTodos .jr-entry:not(.tp-up)')].map(r => r.querySelector('.jr-text').textContent);
      const ups = () => [...document.querySelectorAll('#tpTodos .tp-up')].map(r => r.textContent.replace(/[×\s]+/g, ' ').trim());
      const rowOf = n => [...document.querySelectorAll('#tpTodos .jr-entry')].find(r => r.querySelector('.jr-text').textContent === n);
      const box = $('tpWriter'), put = (sel, v) => { const i = box.querySelector(sel); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); };
      const write = async (text, type, set) => {
        document.querySelector('#tpTabs [data-tp=today]').click(); $('tpAddTodo').click(); await sleep(100);
        if (type !== 'todo') box.querySelector(`.jr-type[data-type=${type}]`).click(); else box.querySelector('.wr-when-btn').click();
        set(); if (tpWriter.rich) tpWriter.rich.get = () => text; tpWriter.ta.value = text; await tpWriter.save(); await sleep(150);
      };
      const tap = sel => box.querySelector('.wh ' + sel).click();
      const act = (n, sel) => { const r = () => [...document.querySelectorAll('#tpTodos .jr-entry:has([data-mv])')].find(x => x.querySelector('.jr-text').textContent === n); r().querySelector('[data-mv]').click(); r().querySelector(sel).click(); };

      await write('plain', 'todo', () => { });
      check('a to-do left on Today has no day or time saved', one('plain').date === today && !('at' in one('plain')), one('plain'));
      await write('passport', 'todo', () => { tap('[data-mode=day]'); put('[data-f=date]', whAdd(today, 12)); });
      check('a to-do for a later day is not in Today, and waits under Coming up', !rows().includes('passport') && document.querySelector('.tp-upfold').textContent === '1 coming up', rows());
      check('the Today count leaves it out', document.querySelector('#tpTabs [data-tp=today] span').textContent === '1');
      await write('plants', 'todo', () => { tap('[data-mode=repeat]'); tap('[data-kind=every]'); });
      check('alternate days: shows today, with its repeat', rows().includes('plants') && rowOf('plants').querySelector('.jr-meta').textContent === 'Every 2 days');
      rowOf('plants').querySelector('.journal-entry-check').click(); await sleep(150);
      check('ticking it makes the next one, 2 days on', named('plants').length === 2 && one('plants').date === whAdd(today, 2) && one('plants', false).date === today, named('plants').map(e => [e.id, e.date]));
      document.querySelector('.tp-upfold').click(); check('Coming up lists it before the passport', ups().length === 2 && /plants/.test(ups()[0]), ups());
      $('undoBtn').click(); await sleep(150); check('Undo takes the next one back', named('plants').length === 1 && !one('plants', false) && ups().length === 1, named('plants'));
      rowOf('plants').querySelector('.journal-entry-check').click(); await sleep(150);
      act('plants', '[data-skip]'); await sleep(100); check('an upcoming one can be skipped too', one('plants')?.date === whAdd(today, 4), one('plants')?.date);
      act('passport', '[data-move=today]'); await sleep(100); check('Move to Today brings an upcoming one here', rows().includes('passport') && one('passport').date === today);
      act('passport', '[data-when]'); await sleep(100);
      const dlg = $('whDlg'); check('When… opens for a to-do that exists', dlg.open && dlg.querySelector('[data-mode=today]').getAttribute('aria-pressed') === 'true');
      dlg.querySelector('[data-mode=repeat]').click(); dlg.querySelector('[data-set="1,2,3,4,5"]').click(); const at = dlg.querySelector('[data-f=at]'); at.value = '15:00'; at.dispatchEvent(new Event('change', { bubbles: true }));
      dlg.querySelector('.btn-primary').click(); await sleep(150);
      check('…and saves Mon–Fri at 3 PM', !dlg.open && whMeta(one('passport')) === '3 PM · Mon–Fri' && one('passport').date === whFirst({ kind: 'days', days: [1, 2, 3, 4, 5] }, today), one('passport'));
      act('passport', '[data-move=someday]'); await sleep(100); check('moved to Someday it loses its day and repeat', one('passport').later && !one('passport').repeat && !one('passport').at && one('passport').date === today);

      await setDoc(doc({}, 'users', 'e2e', 'journal', 'gym'), { text: 'gym', type: 'todo', isTodo: true, todoCompleted: false, tags: [], date: whAdd(today, -3), timestamp: Timestamp.fromMillis(Date.now() - 3 * 864e5), repeat: { kind: 'every', n: 1 }, repId: 'g', repN: 0 });
      await loadJournalEntries(); check('a repeat missed for 3 days is there once, with today’s', rows().filter(r => r === 'gym').length === 1 && !document.querySelector('.tp-day'), rows());
      openShutdown(); sdFlow.step = 1; renderShutdownSheet();
      const items = sdFlow.items.map(x => x.e.text); check('shutdown asks about it, not about what is coming up', items.includes('gym') && !items.includes('plants'), items);
      sdFlow.items.forEach(x => { x.choice = x.e.text === 'gym' ? 'letgo' : 'tomorrow'; }); renderShutdownSheet();
      check('Let go of a repeat says it skips one', /Skips this one\. Next: Tomorrow/.test($('sdBody').textContent));
      await sdClose(); await sleep(150); check('…and it comes back on its next day', one('gym').date === whAdd(today, 1) && !one('gym').letGo); sdReopen();

      await write('Standup', 'meeting', () => { tap('[data-mode=repeat]'); tap('[data-set="0,1,2,3,4,5,6"]'); put('[data-f=at]', '12:00'); put('[data-f=until]', '12:30'); });
      const strip = () => $('tpMeets').hidden ? '' : $('tpMeets').textContent;
      check('a meeting is in the strip, not among the to-dos or in the journal', /12–12:30 PM.*Standup.*in 30 min/.test(strip()) && !rows().includes('Standup') && !named('Standup').length, strip());
      await write('Review', 'meeting', () => { put('[data-f=at]', '09:30'); put('[data-f=until]', '10:00'); });
      check('meetings are in time order and a past one is faded', strip().indexOf('Review') < strip().indexOf('Standup') && document.querySelector('#tpMeets .mt.past')?.textContent.includes('Review'));
      click('POMODORO'); click('50m'); check('a Pomodoro that would run into it says so', /Standup at 12 PM, in 30 min/.test($('mtLine').textContent) && !$('mtLine').hidden, $('mtLine').textContent);
      $('mtLine').querySelector('button').click(); check('…and offers one that fits', pomodoroDuration === 25 * 60 && $('mtLine').hidden, pomodoroDuration);
      click('START'); await sleep(100); check('no line during the session', $('mtLine').hidden); for (let i = 0; i < 24; i++) { __shift(60000); await sleep(20); } renderMeetLine(); check('nothing until the last 5 minutes', $('mtLine').hidden);
      __shift(120000); renderMeetLine(); check('then one line', /Standup in \d min/.test($('mtLine').textContent) && !$('mtLine').hidden, $('mtLine').textContent);
      await sleep(700); skipReflection(); closeBreak(); await sleep(300); if (timerState !== 'idle') resetTimer();
      document.querySelector('#tpMeets [data-mt]:last-child .mt-row').click(); document.querySelector('[data-mact=skip]').click(); await sleep(50);
      if (!tpUpOpen) document.querySelector('.tp-upfold').click();
      check('Skip today moves it to Coming up, tomorrow', !strip().includes('Standup') && ups().some(u => /Standup.*Tomorrow/.test(u)), ups());
      $('undoBtn').click(); await sleep(50); check('Undo puts it back', strip().includes('Standup'));
      reload();
    },
    async () => {
      await sleep(300);
      check('meetings and repeats are still there after a reload', $('tpMeets').textContent.includes('Standup') && upTodos.some(e => e.text === 'gym'), $('tpMeets').textContent);
      $('panel-journal') && document.querySelector('.tab[data-tab=journal]').click(); await sleep(300);
      check('the journal leaves later days out', jrAll && jrAll.every(e => e.date <= todayStr()));
      document.querySelector('.tab[data-tab=timer]').click();
      const day = todayStr(); __shift(864e5); subscribeToday(); await sleep(300);
      check('the next day the repeat is in Today by itself', todayStr() !== day && tpOpenList('today').some(e => e.text === 'gym') && !upTodos.some(e => e.text === 'gym'));
      check('yesterday’s one-time meeting is gone, the repeating one is on', !$('tpMeets').textContent.includes('Review') && $('tpMeets').textContent.includes('Standup'));
      check('still no script errors', errors.length === 0, errors);
      reload();
    },
    async () => {   // the phone widget: a copy of today at phone/{code}, ticks and new to-dos back through its inbox
      const code = 'test-code-'.padEnd(40, 'x'), path = `phone/${code}`, J = () => __fs.all(), copy = () => JSON.parse(J()[path].json), wait = () => sleep(500);
      const add = (id, f) => setDoc(doc({}, 'users', 'e2e', 'journal', id), { text: id, type: 'todo', isTodo: true, todoCompleted: false, tags: [], date: todayStr(), timestamp: Timestamp.fromMillis(Date.now()), ...f });
      const op = (id, f) => setDoc(doc({}, 'phone', code, 'inbox', id), { at: Date.now(), ...f });
      check('no copy for the phone until it is turned on', !Object.keys(J()).some(k => k.startsWith('phone/')));
      $('phoneCode').value = 'short'; $('phoneBtn').click(); await wait(); check('a wrong code is refused', !J()['users/e2e/meta/phone']);
      $('phoneCode').value = code; $('phoneBtn').click(); await wait(); phSend(); await wait();
      check('the code turns it on and today is copied', copy().day === todayStr() && copy().goal === 12600 && $('phoneBtn').textContent === 'Turn off', J()[path]);
      await add('ph1', { text: 'Read [the brief](https://secret.example/x)\n- [ ] a step' }); await add('ph2', { text: 'https://secret.example/y' }); await add('ph3', { date: whAdd(todayStr(), 1) }); await add('ph4', { later: true }); await wait();
      const names = () => copy().todos.map(t => t.name);
      check('names and addresses, no later days or other lists', names().includes('Read the brief') && names().includes('secret.example/y') && !names().includes('ph3') && !names().includes('ph4') && copy().tomorrow >= 1, copy());
      await add('ph6', { later: true, learn: true }); await add('ph7', { type: 'idea', isTodo: false }); await add('ph8', { type: 'idea', isTodo: false, letGo: true }); await wait();
      const inList = l => copy().lists[l].map(t => t.id);
      check('the other lists are copied, each item in its own', inList('someday').includes('ph4') && inList('learn').includes('ph6') && !inList('someday').includes('ph6') && inList('ideas').includes('ph7') && !inList('ideas').includes('ph8'), copy().lists);
      const T = () => J()['users/e2e/journal/ph5'], steps = () => copy().todos.find(t => t.id === 'ph5')?.steps;
      await add('ph5', { text: 'Apply\n- [ ] <https://www.jobs.example/a/1>\n- [x] Old step\n- [ ] Call\n- [ ] Call' }); await wait();
      const [s1, c1, c2] = steps() || [];
      check('open steps are copied with their link', steps()?.length === 3 && s1.name === 'jobs.example/a/1' && s1.link === 'https://www.jobs.example/a/1' && c1.name === 'Call' && !('link' in c1) && c1.id !== c2.id, steps());
      await op('s0', { do: 'done', id: 'ph5', step: 'nope' }); await op('s00', { do: 'done', id: 'ph5', step: 5 }); await wait(); await wait();
      check('an unknown step ticks nothing', !T().todoCompleted && steps().length === 3);
      await updateDoc(doc({}, 'users', 'e2e', 'journal', 'ph5'), { text: 'Apply now\n' + T().text.split('\n').slice(1).join('\n') });   // edited on another device
      await op('s1', { do: 'done', id: 'ph5', step: c2.id }); await wait(); await wait();
      check('a step ticked on the phone ticks only that step and keeps the newest text', T().text.startsWith('Apply now\n') && T().text.endsWith('- [ ] Call\n- [x] Call') && !T().todoCompleted && steps()[1].id === c1.id, T().text);
      await op('s2', { do: 'done', id: 'ph5', step: s1.id }); await wait(); await op('s3', { do: 'done', id: 'ph5', step: c1.id }); await wait(); await wait();
      check('the last step ticks the to-do', T().todoCompleted && !steps(), T());
      await op('s4', { do: 'open', id: 'ph5', step: c1.id }); await wait(); await wait();
      check('unticking a step brings the to-do back', !T().todoCompleted && steps()?.length === 1 && steps()[0].id === c1.id, T());
      await op('o1', { do: 'done', id: 'ph1' }); await wait(); await wait();
      check('a tick on the phone ticks it here and leaves the copy', J()['users/e2e/journal/ph1'].todoCompleted === true && !names().includes('Read the brief') && !J()[`${path}/inbox/o1`]);
      await op('o2', { do: 'open', id: 'ph1' }); await wait(); await wait(); check('unticking brings it back', J()['users/e2e/journal/ph1'].todoCompleted === false && names().includes('Read the brief'));
      await op('o3', { do: 'add', text: ' From the <b>phone</b> ' }); await wait(); await wait();
      check('a to-do added on the phone is in Today, under its own id', J()['users/e2e/journal/o3']?.text === 'From the <b>phone</b>' && copy().todos.some(t => t.id === 'o3') && !$('tpTodos').querySelector('b') && tpOpenList('today').some(e => e.id === 'o3'));
      await op('l1', { do: 'add', text: 'A course', id: 'learn' }); await op('l2', { do: 'add', text: 'A thought', id: 'ideas' }); await op('l3', { do: 'add', text: 'One day', id: 'someday' }); await wait(); await wait(); await wait();
      check('something added to another list on the phone goes there', inList('learn').includes('l1') && inList('ideas').includes('l2') && inList('someday').includes('l3') && ['learn', 'ideas', 'someday'].every((l, i) => tpOpenList(l).some(e => e.id === `l${i + 1}`)), copy().lists);
      const E = id => J()[`users/e2e/journal/${id}`], old = whAdd(todayStr(), -5), both = async () => { await wait(); await wait(); };
      for (const [l, f] of [['today', {}], ['learn', { later: true, learn: true }], ['someday', { later: true }]]) {
        const id = `t-${l}`, here = () => (l === 'today' ? copy().todos : copy().lists[l]).find(t => t.id === id);
        await add(id, { ...f, date: old, text: `Old ${l}\n- [ ] One\n- [ ] Two` }); await wait();
        check(`${l}: steps are copied`, here()?.steps?.length === 2, copy());
        const [one] = here().steps;
        await op(`${id}1`, { do: 'done', id, step: one.id }); await both();
        check(`${l}: one step ticks`, E(id).text.endsWith('- [x] One\n- [ ] Two') && !E(id).todoCompleted && here().steps.length === 1, E(id));
        await op(`${id}2`, { do: 'open', id, step: one.id }); await both();
        check(`${l}: and unticks`, E(id).text.endsWith('- [ ] One\n- [ ] Two') && here().steps.length === 2, E(id));
        await op(`${id}3`, { do: 'done', id }); await both();
        check(`${l}: a tick ticks it here and takes it out of the copy`, E(id).todoCompleted === true && !here(), E(id));
        await loadJournalEntries();   // now it is in no list of open to-dos
        await op(`${id}4`, { do: 'open', id }); await both();
        check(`${l}: unticking brings it back, also after the lists were loaded again`, E(id).todoCompleted === false && !!here(), E(id));
      }
      await op('l4', { do: 'done', id: 'ph7' }); await both();
      check('a tick on an idea does nothing: ideas are never done', !E('ph7').todoCompleted && inList('ideas').includes('ph7'));
      const was0 = [phTodos, phIdeas], big = (l, f) => Array.from({ length: 60 }, (_, i) => ({ id: `${l}-${i}`.padEnd(20, 'x'), isTodo: true, date: old, ts: i, text: 'क'.repeat(300) + '\n- [ ] ' + 'क'.repeat(300), ...f }));
      phTodos = [...big('l', { later: true, learn: true }), ...big('s', { later: true })]; phIdeas = big('i', { isTodo: false, type: 'idea' });
      const full = phCopy(), fl = JSON.parse(full).lists; check('a very large copy stays under 45 KB and keeps its three lists', phBytes(full) <= 45000 && fl.learn.length > 5 && fl.ideas.length > 5 && fl.someday.length > 5, [phBytes(full), fl.learn.length, fl.ideas.length, fl.someday.length]);
      phTodos = []; phIdeas = []; check('empty lists are still sent', JSON.stringify(JSON.parse(phCopy()).lists) === '{"learn":[],"ideas":[],"someday":[]}');
      [phTodos, phIdeas] = was0;
      await setDoc(doc({}, 'users', 'e2e', 'journal', 'note1'), { text: 'a note', type: 'quick', isTodo: false, date: todayStr(), tags: [], timestamp: Timestamp.fromMillis(Date.now()) });
      await op('o4', { do: 'done', id: 'note1' }); await op('o5', { do: 'done', id: '../x' }); await op('o6', { do: 'wipe', id: 'ph2' }); await op('o7', { do: 'add', text: 5 }); await wait(); await wait();
      check('anything else in the inbox is dropped', !J()['users/e2e/journal/note1'].todoCompleted && !J()['users/e2e/journal/ph2'].todoCompleted && !Object.keys(J()).some(k => k.includes('/inbox/')));
      if (timerState !== 'idle') resetTimer();
      click('POMODORO'); click('25m'); setLabel('widget'); click('START'); await wait(); phSend(); await wait();
      const run = copy().run; check('the running task and its clock are copied', run?.task === 'widget' && run.total === 1500 && !run.paused && Math.abs(run.since - Date.now()) < 5000, run);
      const was = J()[path].json; __shift(60000); phSend(); check('nothing is sent while nothing changes', J()[path].json === was);
      click('PAUSE'); await wait(); phSend(); await wait(); check('a pause too', copy().run.paused && copy().run.since === null && copy().run.secs >= 60, copy().run);
      $('phoneBtn').click(); await wait(); phSend(); await wait(); check('Turn off deletes the copy', !J()[path] && !J()['users/e2e/meta/phone'] && $('phoneBtn').textContent === 'Connect');
      check('no script errors with the phone widget', errors.length === 0, errors);
    },
    async () => {   // hide the clock: the slim bar drives the same timer
      const press = k => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
      const seen = s => !!document.querySelector(s).offsetParent;
      document.querySelector('.tab[data-tab="timer"]').click(); document.activeElement?.blur();
      if (timerState !== 'idle') resetTimer();
      setClock(0); check('the clock shows, the bar does not', seen('.ring-container') && !seen('#clkBar'));
      $('clkHide').click(); check('the button hides the clock and Today', !seen('.ring-container') && !seen('.timer-day') && seen('#clkBar') && seen('#tpTodos'));
      check('the bar sits under the to-dos, in view', $('clkBar').getBoundingClientRect().top > $('tpTodos').getBoundingClientRect().top && $('clkBar').getBoundingClientRect().bottom <= innerHeight);
      document.activeElement.blur(); press('h'); check('H then hides the bar too', !seen('.ring-container') && !seen('#clkBar') && seen('#tpTodos') && seen('#clkBack'));
      press('h'); check('and then brings the clock back', seen('.ring-container') && !seen('#clkBar') && !seen('#clkBack') && !localStorage.getItem('dwt_clock_off'));
      setClock(1); $('clkGone').click(); check('the bar’s ✕ hides it', clkNow() === 2 && localStorage.getItem('dwt_clock_off') === '2' && !seen('#clkBar'));
      $('clkBack').click(); check('Show clock brings it back', clkNow() === 0 && seen('.ring-container')); setClock(1);
      $('clkTask').value = 'from the bar'; $('clkTask').dispatchEvent(new Event('input')); $('clkGo').click(); await sleep(300);
      check('the bar starts the timer with its task', rec('from the bar')[0]?.state === 'running' && $('clkGo').title === 'Pause', rec('from the bar'));
      $('clkGo').click(); await sleep(300); check('and pauses it', timerState === 'paused' && $('clkGo').title === 'Resume');
      fmSet(true); check('focus mode still shows the clock', seen('.ring-container') && !seen('#clkBar')); fmSet(false); setClock(2); fmSet(true); check('also with the bar hidden', seen('.ring-container') && !seen('#clkBack')); fmSet(false); setClock(1);
      $('clkStop').click(); await sleep(300); check('Stop opens the Park sheet', $('parkOverlay').classList.contains('show')); $('parkSaveBtn').click(); await sleep(400);
      check('parked: the bar is idle again', timerState === 'idle' && $('clkStop').hidden);
      setLabel(''); setClock(2); await saveJournalEntry({ text: 'bar todo', type: 'todo', isTodo: true, list: 'today' }); await sleep(400);
      const row = [...document.querySelectorAll('#tpTodos .jr-entry')].find(r => r.textContent.includes('bar todo'));
      row.querySelector('[data-go]').click(); await sleep(300); check('▶ on a to-do starts it at once', timerState === 'running' && $('clkTask').value === 'bar todo', $('clkTask').value);
      resetTimer(); setClock(0); check('no script errors with the clock hidden', errors.length === 0, errors);
    },
    async () => {   // the on-screen keyboard (380px of a 412x915 phone): sheets sit on top of it, in a frame of that size
      const H = 915, KB = 380, f = document.createElement('iframe');
      f.style.cssText = `position:fixed;top:0;left:0;width:412px;height:${H}px;border:0;z-index:99998`;
      f.src = location.pathname; document.body.append(f);
      await new Promise(r => { f.onload = r; }); await sleep(1500);
      const W = f.contentWindow, D = f.contentDocument, run = c => W.eval(c), q = x => D.querySelector(x), box = x => q(x).getBoundingClientRect();
      const page = D.scrollingElement, S = '#tpWriter', near = (a, b) => Math.abs(a - b) <= 1;
      // iOS: only the visual viewport shrinks. The stand-in counts its listeners.
      const vv = new W.EventTarget(); let on = 0;
      const add = vv.addEventListener.bind(vv), del = vv.removeEventListener.bind(vv);
      Object.assign(vv, { width: 412, height: H, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener: (...x) => { on++; add(...x); }, removeEventListener: (...x) => { on--; del(...x); } });
      const real = W.visualViewport; Object.defineProperty(W, 'visualViewport', { configurable: true, get: () => vv });
      const ios = async up => { vv.height = up ? H - KB : H; vv.dispatchEvent(new Event('resize')); await sleep(80); };
      const android = async up => { f.style.height = `${up ? H - KB : H}px`; await sleep(150); };
      const lines = n => run(`tpWriter.rich.set(${JSON.stringify(Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n\n'))}); tpWriter.rich.focus(); tpWriter.rich.insertText(' end')`);
      const caret = () => { const g = W.getSelection().getRangeAt(0); const r = g.getBoundingClientRect(); return r.height ? r : g.startContainer.parentElement.getBoundingClientRect(); };
      // all of it between the top of the screen and the keyboard, header and Save showing, resting right on the keyboard
      const fits = bottom => { const s = box(S), h = box(`${S} .wr-head`), t = box(`${S} .wr-crepe`), b = box(`${S} .jr-save`);
        return { ok: near(s.bottom, bottom) && s.top >= 0 && near(h.top, s.top) && t.top >= h.bottom && t.bottom <= box(`${S} .wr-foot`).top + 1 && b.bottom <= bottom && b.height > 20, at: [s.top, s.bottom, h.top, t.top, t.bottom, b.bottom].map(Math.round) }; };
      const seen = (name, bottom) => { const r = fits(bottom); check(name, r.ok, r.at); };

      D.head.insertAdjacentHTML('beforeend', '<style>*, *::before { animation: none !important; transition: none !important }</style>');   // they stand still in a background tab
      page.scrollTop = 120; const y = page.scrollTop;
      for (const [os, key, bottom] of [['iOS', ios, H - KB], ['Android', android, H - KB]]) {
        if (os === 'Android') Object.defineProperty(W, 'visualViewport', { configurable: true, get: () => real });
        run('tpWriter.open()'); await sleep(900); seen(`${os}: without the keyboard the sheet is at the bottom`, H);
        await key(true); seen(`${os}: with it, the sheet sits right on top`, bottom);
        check(`${os}: the text box has the focus`, q(`${S} .ProseMirror`).contains(D.activeElement));
        lines(4); await sleep(150); seen(`${os}: 4 lines`, bottom);
        lines(30); await sleep(250); seen(`${os}: 30 lines, header and Save still there`, bottom);
        check(`${os}: the line being typed is in view`, caret().bottom <= box(`${S} .wr-foot`).top + 1 && caret().top >= box(`${S} .wr-types`).bottom - 1, [caret().top, caret().bottom, box(`${S} .wr-foot`).top]);
        run(`tpWriter.setType('meeting')`); await sleep(100); q(S).scrollTop = 1e4; await sleep(50);
        const s = box(S), h = box(`${S} .wr-head`), b = box(`${S} .jr-save`);
        check(`${os}: too tall for the space (a meeting's times): it scrolls between the header and Save`, near(s.bottom, bottom) && s.top >= 0 && near(h.top, s.top) && b.bottom <= bottom && box(`${S} .wh`).bottom <= box(`${S} .wr-foot`).top + 1, [s.top, s.bottom, h.top, b.bottom]);
        run(`tpWriter.setType('quick'); tpWriter.rich.set(''); tpWriter.rich.focus(); tpWriter.rich.insertText('/')`); await sleep(500);
        const m = q(`${S} .milkdown-slash-menu`), mb = m.getBoundingClientRect();
        check(`${os}: the "/" menu is all in view`, m.dataset.show === 'true' && mb.top >= 0 && mb.bottom <= bottom, [m.dataset.show, mb.top, mb.bottom]);
        run(`tpWriter.rich.set('')`); await sleep(200);
        q(`${S} .wr-full-btn`).click(); await sleep(150);
        check(`${os}: full screen ends at the keyboard too`, near(box(S).bottom, bottom) && box(`${S} .jr-save`).bottom <= bottom, [box(S).bottom, box(`${S} .jr-save`).bottom]);
        run('tpWriter.setFull(false)'); await key(false); seen(`${os}: the keyboard closes, the sheet goes back down`, H);
        await key(true); run(`tpWriter.rich.set('kb ${os}')`); q(`${S} .jr-save`).click(); await key(false); await sleep(200);
        check(`${os}: it saves and closes`, run(`journalEntries.some(e => e.text === 'kb ${os}')`) && !q(S).classList.contains('open'));
        run('tpWriter.open()'); await key(true); await sleep(100); seen(`${os}: opened again`, bottom);
        run('tpWriter.close()'); await key(false);
        check(`${os}: the page behind did not move`, near(page.scrollTop, y), [y, page.scrollTop]);
      }
      Object.defineProperty(W, 'visualViewport', { configurable: true, get: () => vv });
      for (const [name, open, close, sheet, field] of [
        ['the reflection', `openReflection({ sid: 'x', label: '' })`, 'hideReflection()', '#reflectionOverlay .reflection-sheet', '#reflDone'],
        ['the Park sheet', `$('parkOverlay').classList.add('show'); kbTrack($('parkOverlay'), true); $('parkQuestion').focus()`, 'closePark()', '#parkOverlay .reflection-sheet', '#parkQuestion'],
        ['the shutdown', 'openShutdown()', 'closeShutdownSheet()', '#sdOverlay .reflection-sheet', null],
        ['the prompts', 'plOpen(tpWriter)', 'plClose()', '.pl-sheet', '#plSearch']]) {
        run(open); await sleep(500); await ios(true); await sleep(100);
        const s = box(sheet), i = field && box(field);
        check(`${name} sits on the keyboard, its field in view`, near(s.bottom, H - KB) && s.top >= 0 && (!i || i.top >= 0 && i.bottom <= H - KB), [s.top, s.bottom, i?.bottom]);
        run(close); await ios(false);
      }
      check('the listeners are gone once every sheet is closed', on === 0 && !D.documentElement.style.getPropertyValue('--kb') && !D.documentElement.classList.contains('kb-sheet'), on);
      f.remove(); check('no script errors with the keyboard', errors.length === 0, errors);
    },
    async () => { __fs.reset(); reload(); },   // the next step counts on an empty list and no running timer
    async () => {   // staying current: other devices' to-dos on return, a new version while nobody is looking
      const S = firebaseSdk, put = text => S.addDoc(S.collection({}, 'users', uid, 'journal'), { text, type: 'todo', isTodo: true, todoCompleted: false, date: todayStr(), tags: [], timestamp: S.Timestamp.fromMillis(Date.now()) });
      const list = () => $('tpTodos').textContent, back = async (ms = 61000) => { __shift(ms); window.dispatchEvent(new Event('focus')); await sleep(400); };
      document.querySelector('.tab[data-tab="timer"]').click(); document.activeElement?.blur();
      if (timerState !== 'idle') resetTimer(); setLabel('');
      await put('from the phone'); await sleep(200); check('a to-do from another device is not there yet', !list().includes('from the phone'));
      await back(); check('coming back brings it', list().includes('from the phone'));
      await put('too soon'); await back(5000); check('at most once a minute', !list().includes('too soon')); await back(); check('then it comes', list().includes('too soon'));
      const row = $('tpTodos').firstElementChild; await back(); check('nothing new: the list is not redrawn', $('tpTodos').firstElementChild === row);
      let undone = false; showUndo('test', () => { undone = true; }); await put('during undo'); await back(); check('waits while an undo is showing', !list().includes('during undo'));
      finishUndo(true); await back(); check('and comes after it', undone && list().includes('during undo'));
      $('tpAddTodo').click(); await sleep(300); await put('while writing'); await back(); check('waits while the writing box is open', !!document.querySelector('.wr.open') && !list().includes('while writing'));
      tpWriter.close?.(); document.querySelector('.wr.open')?.classList.remove('open'); document.activeElement?.blur();
      await back(); check('and comes once it is closed', list().includes('while writing'));
      await saveJournalEntry({ text: 'tick me', type: 'todo', isTodo: true }); await sleep(300); toggleTodoComplete(journalEntries.find(e => e.text === 'tick me').id, true); await sleep(300);
      if (_undo) finishUndo(false); await back(); check('one ticked here stays ticked', journalEntries.find(e => e.text === 'tick me')?.todoCompleted === true);

      const real = window.fetch, reloadReal = rfReload; let date = rfVersion, n = 0, hidden = false;
      window.fetch = (u, o) => o?.method === 'HEAD' ? Promise.resolve(new Response(null, { headers: { 'last-modified': new Date(date).toUTCString() } })) : real(u, o);
      rfReload = () => { n++; }; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      const upd = async () => { await rfUpdate(); return n; };
      check('the version is known', rfVersion > 0, rfVersion); rfTouched = Date.now();
      hidden = true; check('same version: no reload', await upd() === 0);
      date += 60000; hidden = false; check('new version, page in use: no reload', await upd() === 0);
      hidden = true; setLabel('half typed'); check('nor with a task typed in', await upd() === 0); setLabel('');
      click('START'); await sleep(300); check('nor while the timer runs', timerState === 'running' && await upd() === 0); click('STOP'); await sleep(300); $('parkSaveBtn').click(); await sleep(400); setLabel('');
      click('35m'); document.querySelector('[data-tp="ideas"]').click(); check('hidden and idle: it reloads', await upd() === 1);
      check('once per version', await upd() === 1);
      hidden = false; date += 60000; __shift(31 * 60000); check('in view but untouched for 30 min: it reloads', await upd() === 2);
      delete document.hidden; window.fetch = real; rfReload = reloadReal;
      check('no script errors while refreshing', errors.length === 0, errors);
      reload();
    },
    async () => {
      check('the length and the open list are kept over that reload', pomodoroDuration === 35 * 60 && tpTabNow() === 'ideas' && document.querySelector('.pill.selected').dataset.mins === '35', [pomodoroDuration, tpTabNow()]);
      check('and only once', !sessionStorage.getItem('dwt_rf_keep'));
    },
    async () => {   // while the to-dos load: a new device, slowly
      __fs.reset(); localStorage.removeItem('dwt_last_list');
      const put = (id, f) => firebaseSdk.setDoc(firebaseSdk.doc({}, 'users', 'e2e', 'journal', id), { text: id, type: 'todo', isTodo: true, todoCompleted: false, tags: [], date: todayStr(), timestamp: Timestamp.fromMillis(Date.now() - 60000), ...f });
      await put('alpha'); await put('beta', { date: whAdd(todayStr(), -2) }); await put('gamma', { later: true, learn: true }); await put('delta', { type: 'idea', isTodo: false }); await put('later', { date: whAdd(todayStr(), 3) });
      sessionStorage.setItem('fakefs_gate', '3000'); reload();
    },
    async () => {
      const box = $('tpTodos'), G = () => box.querySelectorAll('.tp-ghost'), text = () => box.textContent;
      check('new device: ghost rows, and never “Nothing to do yet”', G().length === 4 && getComputedStyle(G()[0]).visibility === 'visible' && !text().includes('Nothing') && box.inert, text());
      check('…without the dot or a number', !$('tpUpd').offsetParent && !$('tpTabs').textContent.match(/\d/));
      document.querySelector('[data-tp=learn]').click(); check('…and the tabs still switch', document.querySelector('[data-tp=learn]').getAttribute('aria-pressed') === 'true' && G().length === 4); document.querySelector('[data-tp=today]').click();
      const h = G()[0].offsetHeight; await sleep(3000);
      check('then the to-dos take their place, at the same height', !G().length && text().includes('alpha') && text().includes('beta') && !box.inert && box.querySelector('.jr-entry').offsetHeight === h, [h, box.querySelector('.jr-entry')?.offsetHeight]);
      check('what is shown is kept for next time', JSON.parse(localStorage.getItem('dwt_last_list')).items.map(e => e.id).sort().join() === 'alpha,beta,delta,gamma,later');
      await updateDoc(doc({}, 'users', 'e2e', 'journal', 'alpha'), { todoCompleted: true, date: whAdd(todayStr(), -1) });
      await setDoc(doc({}, 'users', 'e2e', 'journal', 'epsilon'), { text: 'epsilon', type: 'todo', isTodo: true, todoCompleted: false, tags: [], date: todayStr(), timestamp: Timestamp.fromMillis(Date.now()) });
      reload();
    },
    async () => {
      const box = $('tpTodos'), text = () => box.textContent, names = () => [...box.querySelectorAll('.jr-entry[data-id] .jr-text')].map(x => x.textContent.trim());
      check('next time: last time’s list at once, dimmed, with the dot', names().join() === 'alpha,beta' && box.classList.contains('tp-stale') && !!$('tpUpd').offsetParent, names());
      const at = () => [...$('tpTabs').querySelectorAll('button')].map(b => Math.round(b.getBoundingClientRect().left)).join(), was = at();
      check('…it can’t be ticked, and is not taken for the real one', box.inert && !journalEntries.some(e => e.isTodo) && !carryTodos.length);
      document.querySelector('[data-tp=learn]').click(); check('…the other tabs have theirs', names().join() === 'gamma', names()); document.querySelector('[data-tp=today]').click();
      saveJournalEntry({ text: 'written meanwhile', type: 'todo', isTodo: true });
      await sleep(3000);
      check('then it is current: one gone, one new, and what was written meanwhile', names().includes('epsilon') && names().includes('beta') && names().filter(n => n === 'written meanwhile').length === 1 && !text().includes('alpha'), names());
      check('…the tabs never moved', at() === was, [was, at()]);
      check('…and works again', !box.inert && !box.classList.contains('tp-stale') && !$('tpUpd').offsetParent);
      box.querySelector('[data-id=epsilon] .journal-entry-check').click(); await sleep(100); check('…a tick is saved', __fs.all()['users/e2e/journal/epsilon'].todoCompleted === true);
      sessionStorage.setItem('fakefs_gate', 'fail'); reload();
    },
    async () => {
      const box = $('tpTodos');
      check('it fails: the old list stays readable, with Try again', box.textContent.includes('beta') && box.inert && !!$('tpAgain').offsetParent && !$('tpUpd').offsetParent);
      check('…and the kept list is not overwritten', localStorage.getItem('dwt_last_list').includes('beta'));
      sessionStorage.removeItem('fakefs_gate'); $('tpAgain').click(); await sleep(500);
      check('Try again loads it', !box.inert && box.textContent.includes('beta') && !$('tpAgain').offsetParent);
      localStorage.setItem('dwt_last_list', JSON.stringify({ uid: 'someone else', items: [{ id: 'x', text: 'not yours', type: 'todo', isTodo: true, date: todayStr(), ts: 1 }] }));
      sessionStorage.setItem('fakefs_gate', 'fail'); reload();
    },
    async () => {
      const box = $('tpTodos');
      check('another account’s list is dropped; failing without one shows only the message', !box.textContent.trim() && !!$('tpAgain').offsetParent, box.textContent);
      sessionStorage.removeItem('fakefs_gate'); $('tpAgain').click(); await sleep(500); check('…until it works', box.textContent.includes('beta'));
      tpForget(); check('signing out clears the list and the copy', !localStorage.getItem('dwt_last_list') && !box.textContent.includes('beta') && box.querySelectorAll('.tp-ghost').length === 4);
      check('no script errors while loading', errors.length === 0, errors);
    },
    async () => {   // priority to-dos: first in their list, marked with the ink, on the phone widget's copy too
      __fs.reset(); localStorage.removeItem('dwt_last_list'); localStorage.removeItem('dwt_journal_draft');
      const put = (id, f, ago = 0) => firebaseSdk.setDoc(firebaseSdk.doc({}, 'users', 'e2e', 'journal', id), { text: id, type: 'todo', isTodo: true, todoCompleted: false, tags: [], date: todayStr(), timestamp: Timestamp.fromMillis(Date.now() - 600000 + ago), ...f });
      await put('p1', {}, 1); await put('p2', { text: 'p2\n- [ ] a step' }, 2); await put('p3', { date: whAdd(todayStr(), -2) }, 3); await put('p4', { repeat: { kind: 'every', n: 1 }, repId: 'rp', repN: 0 }, 4);
      reload();
    },
    async () => {
      const box = $('tpTodos'), ids = () => [...box.querySelectorAll('.jr-entry[data-id]')].map(r => r.dataset.id).join(), row = id => box.querySelector(`[data-id="${id}"]`), D = id => __fs.all()[`users/e2e/journal/${id}`];
      const pen = async id => { row(id).querySelector('[data-pri]').click(); await sleep(60); };
      check('no priorities: nothing is marked', ids() === 'p1,p2,p4,p3' && !box.querySelector('.tp-mark'), ids());
      await pen('p3');
      check('the pen marks an older to-do, which goes on top and says its day', ids() === 'p3,p1,p2,p4' && D('p3').pri === true && row('p3').querySelector('.tp-mark').textContent === 'p3' && !!row('p3').querySelector('.jr-meta').textContent && !box.querySelector('.tp-day'), ids());
      await pen('p2'); check('only the name is marked, not its steps', row('p2').querySelectorAll('.tp-mark').length === 1 && !row('p2').querySelector('.tp-steps .tp-mark') && ids() === 'p2,p3,p1,p4', ids());
      tpReorder('p2', 'p1'); await sleep(60); check('dragged below the others, it stays last of the priorities', ids() === 'p3,p2,p1,p4', ids());
      tpReorder('p4', null); await sleep(60); check('another one dragged to the top stays under them', ids() === 'p3,p2,p4,p1', ids());
      await pen('p4'); check('three are fine without a word', $('undoToast').hidden);
      await pen('p1'); check('a fourth one asks', !$('undoToast').hidden && $('undoText').textContent.includes('already had 3') && D('p1').pri === true, $('undoText').textContent);
      $('undoToast').querySelector('button').click(); await sleep(60); check('…and Undo takes its mark off', D('p1').pri === false && !row('p1').querySelector('.tp-mark'));
      row('p4').querySelector('.journal-entry-check').click(); await sleep(200);
      check('ticked: no highlight, and its next one is a priority too', !row('p4')?.querySelector('.tp-mark') && D('rp-1')?.pri === true, D('rp-1'));
      tpMove('p2', 'someday'); await sleep(60); check('it keeps the mark in Someday', D('p2').pri === true); tpMove('p2', 'ideas'); await sleep(60); check('an idea has none', D('p2').pri === false);
      const root = document.documentElement, mark = () => root.style.getPropertyValue('--mark'), opt = t => [...$('inkOpts').children].find(b => b.textContent === t);
      check('the ink follows the theme', mark() === THEME_INK[resolvedThemeId()], mark());
      renderThemePicker(); opt('Mint').click(); check('an ink from Settings', mark() === INKS.mint[THEMES[resolvedThemeId()].kind === 'light' ? 2 : 1] && opt('Mint').classList.contains('on'), mark());
      opt('No colour').click(); check('no colour: still marked, in grey', mark().includes('--text') && !!row('p3').querySelector('.tp-mark') && root.style.getPropertyValue('--mark-ink') === 'var(--text)');
      const code = 'test-code-'.padEnd(40, 'y'), copy = () => JSON.parse(__fs.all()[`phone/${code}`].json);
      $('phoneCode').value = code; $('phoneBtn').click(); await sleep(500); phSend(); await sleep(300);
      check('the phone gets the mark and the ink', copy().ink === 'none' && copy().todos[0].id === 'p3' && copy().todos[0].pri === 1 && !('pri' in copy().todos.find(t => t.id === 'p1')), copy());
      opt('Theme').click(); await sleep(300); phSend(); await sleep(300); check('…and a new ink', copy().ink === THEME_INK[themePrefs.id], copy().ink); $('phoneBtn').click(); await sleep(200);
      $('tpAddTodo').click(); await sleep(900);
      const wr = document.querySelector('.wr-rest.open'), b = wr.querySelector('.wr-pri-btn'); check('the writing box offers Priority for a to-do', !b.hidden && b.getAttribute('aria-pressed') === 'false');
      const w = writers.find(x => x.ta.closest('.wr-rest') === wr); w.ta.value = 'p5'; w.sync(); b.click();
      check('…kept with the draft', wr.classList.contains('is-pri') && JSON.parse(localStorage.getItem('dwt_journal_draft')).whens.pri === true);
      await w.save(); await sleep(300);
      check('…and saved', Object.values(__fs.all()).some(x => x.text === 'p5' && x.pri === true) && ids().startsWith('p3,') && !document.querySelector('.is-pri'), ids());
      check('no script errors with priorities', errors.length === 0, errors);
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
    let i = +(sessionStorage.getItem(STEP) || range[1] || 0);
    while (i < Math.min(steps.length, +(range[2] ?? steps.length) + 1)) {
      sessionStorage.setItem(STEP, i + 1);
      const willReload = steps[i].toString().includes('reload()');
      try { await steps[i](); } catch (e) { check(`step ${i} threw`, false, `${e.message} ${(e.stack.match(/e2e-run\.js[^)\n]*/) || [''])[0]}`); if (willReload) reload(); }
      if (willReload) { sessionStorage.setItem(LOG, JSON.stringify(log)); return; }
      i++;
    }
    done();
  });
})();
