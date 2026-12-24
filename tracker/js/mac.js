'use strict';
// The Mac app (tracker/mac/): its top bar and the Slim / List / Full sizes. Does nothing in a browser.
// The app sets <html data-mac="slim|list|full"> before the page loads and owns the window (size, on top, hidden);
// the page asks with macAsk(…), the app answers by calling macState(…).

const macRoot = document.documentElement;
const macAsk = (what, more = {}) => window.webkit?.messageHandlers?.tracker?.postMessage({ do: what, ...more });

if (macRoot.dataset.mac) {
  const icon = d => `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const bar = document.createElement('div');
  bar.className = 'mac-bar';
  bar.innerHTML = `
    <input type="checkbox" class="mac-check" id="macCheck" aria-label="Done" />
    <span class="mac-task" id="macTask"></span>
    <span class="mac-sum" id="macSum"></span>
    <button id="macSize"></button>
    <button id="macFull" title="Full tracker" aria-label="Full tracker">${icon('<path d="M9.5 2.5h4v4M13.5 2.5l-4.5 4.5M6.5 13.5h-4v-4M2.5 13.5l4.5-4.5"/>')}</button>
    <button id="macTop" aria-label="Keep on top">${icon('<path d="M5.5 2.5h5M6.5 2.5v4l-2 2.5h7l-2-2.5v-4M8 9v4.5"/>')}</button>
    <button id="macHide" title="Hide (⌃⌥T brings it back)" aria-label="Hide">${icon('<path d="M4 8h8"/>')}</button>
    <span class="mac-time" id="macTime"></span>
    <button id="macGo"></button>
    <button id="macStop" title="Stop" aria-label="Stop">${icon('<rect x="4" y="4" width="8" height="8" rx="1.5"/>')}</button>
    <span class="mac-line" id="macLine"></span>`;
  document.body.prepend(bar);

  // List: one line under the to-dos, saved to the open tab with Return (in place of "+ Add a to-do" and its big box)
  const add = document.createElement('input');
  add.className = 'mac-add';
  add.maxLength = 500;
  $('tpAddTodo').after(add);
  add.addEventListener('keydown', e => {
    if (e.key === 'Escape') add.blur();
    if (e.key !== 'Enter' || e.isComposing || !add.value.trim()) return;
    const list = tpTabNow(), idea = list === 'ideas';
    if (!saveJournalEntry({ text: add.value.trim(), type: idea ? 'idea' : 'todo', isTodo: !idea, list: idea ? 'today' : list })) return;
    add.value = '';
  });

  // List: a bare link shows as site/…/last part, so it fits one line; hovering shows all of it
  function macShortLinks() {
    if (size() !== 'list') return;
    $('tpTodos').querySelectorAll('a[href^="http"]').forEach(a => {
      const u = new URL(a.href), bare = s => s.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
      if (bare(a.textContent.trim()) !== bare(a.getAttribute('href'))) return;   // a link with a name of its own keeps it
      const host = bare(u.host), parts = u.pathname.split('/').filter(Boolean), last = parts.at(-1) || '';
      const short = host + (parts.length > 1 ? '/…/' : last && '/') + (last.length > 24 ? last.slice(0, 23) + '…' : last);
      a.title = a.href;
      if (short.length < a.textContent.length) a.textContent = short;
    });
  }

  // List: the window is as tall as the to-dos (up to about ten, then it scrolls), or tall enough for an open sheet
  let macTall = 0;
  function macFit() {
    if (size() !== 'list') return;
    const sec = $('journalSection'), top = sec.getBoundingClientRect().top + window.scrollY;
    const tall = sheetOpen() ? 620 : Math.min(560, Math.ceil(top + Math.max(sec.offsetHeight, sec.scrollHeight) + 12));
    if (tall !== macTall) macAsk('height', { height: macTall = tall });
  }

  const GOAL_SECS = 3.5 * 3600;   // the day's goal, as in renderTodayList's daily bar
  const size = () => macRoot.dataset.mac;
  const sheetOpen = () => !!document.querySelector('[class*="overlay"].show, .wr.open, dialog[open]') || loginOverlay.style.display === 'flex';
  // The to-do the bar is about: the running session's, else the first open one in Today
  const cur = () => {
    const open = tpOpenList('today'), label = labelInput.value.trim();
    if (timerState === 'idle') return open[0];
    return open.find(e => { const t = todoTitle(e.text); return t && (label === t || label.startsWith(t + ' · ')); });
  };

  function macRender() {
    const idle = timerState === 'idle', e = cur();
    const sum = idle && size() !== 'slim';   // with the to-dos in view, the bar sums up the day instead of repeating the first one
    if (sum) {
      const left = tpOpenList('today').length, secs = todaySessions.reduce((s, x) => s + (x.duration || 0), 0);
      $('macTask').textContent = left ? `${left} left` : 'Nothing left';
      $('macSum').textContent = `${secs < 60 ? '0m' : fmtHM(secs)} of ${fmtHM(GOAL_SECS)}`;
    } else $('macTask').textContent = (idle ? e && todoTitle(e.text) : labelInput.value.trim() || 'Focus session') || 'No to-dos for today';
    $('macTask').title = sum ? '' : $('macTask').textContent;
    $('macSum').hidden = !sum;
    $('macCheck').hidden = !e || sum;
    $('macCheck').checked = false;
    $('macCheck').dataset.id = e?.id || '';
    $('macStop').hidden = idle;
    $('macTime').textContent = idle ? '' : timerDisplay.textContent;
    const go = timerState === 'running' ? 'Pause' : idle ? 'Start' : 'Resume';
    if ($('macGo').getAttribute('aria-label') !== go) {
      $('macGo').title = go;
      $('macGo').setAttribute('aria-label', go);
      $('macGo').innerHTML = icon(go === 'Pause' ? '<path d="M5.5 3.5v9M10.5 3.5v9"/>' : '<path d="M5 3l8 5-8 5z" fill="currentColor"/>');
    }
    if (idle) $('macGo').title = e ? `Start “${todoTitle(e.text)}”` : 'Start';
    bar.classList.toggle('running', timerState === 'running');
    const secs = currentElapsed();   // a stopwatch fills once an hour, like the ring
    $('macLine').style.width = idle ? 0 : `${100 * Math.min(1, timerMode === 'pomodoro' ? secs / pomodoroDuration : (secs % 3600) / 3600)}%`;
    const label = TP_ADD[tpTabNow()].slice(2);
    add.placeholder = label;
    add.setAttribute('aria-label', label);
  }
  // The app says when the mouse is over the window: the page can't tell while another app is active
  window.macHover = on => { bar.classList.toggle('hover', on); if (on) rfBack(); };   // a pinned window is looked at without a click

  // Called by the app after every change to the window
  window.macState = ({ size: s, top }) => {
    const changed = s !== size();
    macRoot.dataset.mac = s;
    macTall = 0;
    if (s !== 'full') {   // the small sizes show the Timer tab's to-dos
      fmSet(false);
      if (!$('panel-timer').classList.contains('active')) document.querySelector('.tab[data-tab="timer"]').click();
      window.scrollTo(0, 0);
    }
    const grow = s === 'slim';
    $('macSize').title = grow ? 'Show to-dos' : s === 'full' ? 'Back to to-dos' : 'Slim bar';
    $('macSize').setAttribute('aria-label', $('macSize').title);
    $('macSize').innerHTML = icon(grow ? '<path d="M4 6l4 4 4-4"/>' : '<path d="M4 10l4-4 4 4"/>');
    $('macTop').setAttribute('aria-pressed', top);
    $('macTop').title = top ? 'On top of other windows. Click for a normal window' : 'Normal window. Click to keep it on top';
    if (changed) renderJournalEntries();   // links are short in List only
    macRender();
    macFit();
  };

  $('macCheck').addEventListener('change', e => { if (e.target.dataset.id) toggleTodoComplete(e.target.dataset.id, true); macRender(); });
  $('macGo').addEventListener('click', () => {
    if (timerState === 'running') return pauseTimer();
    if (timerState === 'paused') return resumeTimer();
    const e = cur();
    if (e) labelInput.value = todoTitle(e.text);
    startTimer();
  });
  $('macStop').addEventListener('click', () => requestStop());
  $('macSize').addEventListener('click', () => macAsk('size', { size: size() === 'list' ? 'slim' : 'list' }));
  $('macFull').addEventListener('click', () => macAsk('size', { size: 'full' }));
  $('macTop').addEventListener('click', () => macAsk('top'));
  $('macHide').addEventListener('click', () => macAsk('hide'));
  bar.addEventListener('mousedown', e => { if (e.button === 0 && !e.target.closest('button, input')) macAsk('drag'); });

  // In List the task field is hidden, so ▶ on a to-do (and "Start this" on Next up) starts it straight away
  ['tpTodos', 'tpNow'].forEach(id => $(id).addEventListener('click', e => {
    if (size() === 'list' && timerState === 'idle' && e.target.closest('[data-go], .tp-now-start')) startTimer();
  }));

  // "Show all" for Today is the Journal tab's list, which needs the full window
  $('tpTodos').addEventListener('click', e => {
    if (size() === 'list' && !isQuiet() && tpTabNow() === 'today' && e.target.closest('[data-more]')) macAsk('size', { size: 'full' });
  });

  // Anything that needs an answer (sign-in, Park, the reflection, a break) doesn't fit in Slim: open List for it
  const roomForSheets = () => { if (size() === 'slim' && sheetOpen()) macAsk('size', { size: 'list' }); macFit(); };
  new MutationObserver(roomForSheets).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'open', 'style'] });

  const watch = new MutationObserver(macRender);
  watch.observe($('tpTodos'), { childList: true });
  watch.observe($('dailyTargetDone'), { childList: true });
  new MutationObserver(macShortLinks).observe($('tpTodos'), { childList: true });
  new ResizeObserver(macFit).observe($('journalSection'));
  watch.observe(timerDisplay, { childList: true });
  watch.observe(btnRow, { childList: true });
  macAsk('ready');
}
