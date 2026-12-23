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
    <span class="mac-time" id="macTime"></span>
    <button id="macGo"></button>
    <button id="macStop" title="Stop" aria-label="Stop">${icon('<rect x="4" y="4" width="8" height="8" rx="1.5"/>')}</button>
    <button id="macSize"></button>
    <button id="macFull" title="Full tracker" aria-label="Full tracker">${icon('<path d="M9.5 2.5h4v4M13.5 2.5l-4.5 4.5M6.5 13.5h-4v-4M2.5 13.5l4.5-4.5"/>')}</button>
    <button id="macTop" aria-label="Keep on top">${icon('<path d="M5.5 2.5h5M6.5 2.5v4l-2 2.5h7l-2-2.5v-4M8 9v4.5"/>')}</button>
    <button id="macHide" title="Hide (⌃⌥T brings it back)" aria-label="Hide">${icon('<path d="M4 8h8"/>')}</button>`;
  document.body.prepend(bar);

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
    $('macTask').textContent = (idle ? e && todoTitle(e.text) : labelInput.value.trim() || 'Focus session') || 'No to-dos for today';
    $('macTask').title = $('macTask').textContent;
    $('macCheck').hidden = !e;
    $('macCheck').checked = false;
    $('macCheck').dataset.id = e?.id || '';
    $('macStop').hidden = idle;
    $('macTime').textContent = idle ? '' : timerDisplay.textContent;
    const go = timerState === 'running' ? 'Pause' : idle ? 'Start' : 'Resume';
    if ($('macGo').title !== go) {
      $('macGo').title = go;
      $('macGo').setAttribute('aria-label', go);
      $('macGo').innerHTML = icon(go === 'Pause' ? '<path d="M5.5 3.5v9M10.5 3.5v9"/>' : '<path d="M5 3l8 5-8 5z" fill="currentColor"/>');
    }
    bar.classList.toggle('running', timerState === 'running');
  }

  // Called by the app after every change to the window
  window.macState = ({ size: s, top }) => {
    macRoot.dataset.mac = s;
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
    macRender();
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

  // Anything that needs an answer (sign-in, Park, the reflection, a break) doesn't fit in Slim: open List for it
  const roomForSheets = () => { if (size() === 'slim' && sheetOpen()) macAsk('size', { size: 'list' }); };
  new MutationObserver(roomForSheets).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'open', 'style'] });

  const watch = new MutationObserver(macRender);
  watch.observe($('tpTodos'), { childList: true });
  watch.observe(timerDisplay, { childList: true });
  watch.observe(btnRow, { childList: true });
  macAsk('ready');
}
