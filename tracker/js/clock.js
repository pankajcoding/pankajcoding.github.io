'use strict';
// Clock, bar or neither: the clock column folds into one line under the to-dos (.clk-bar), or goes away altogether, and the to-dos take the page.
// Remembered on this device only. <html data-clock-off="1"> (bar) or "2" (nothing) does the hiding (app.css); index.html sets it before first paint.

const CLK_KEY = 'dwt_clock_off';
const clkNow = () => +(document.documentElement.dataset.clockOff || 0);   // 0 clock, 1 bar, 2 neither
const clkIcon = d => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

function setClock(n) {
  if (n) { document.documentElement.dataset.clockOff = n; localStorage.setItem(CLK_KEY, n); }
  else { delete document.documentElement.dataset.clockOff; localStorage.removeItem(CLK_KEY); }
  clkRender();
}

function clkRender() {
  const idle = timerState === 'idle', running = timerState === 'running';
  const go = running ? 'Pause' : idle ? 'Start' : 'Resume';
  if ($('clkGo').title !== go) {
    $('clkGo').title = go;
    $('clkGo').setAttribute('aria-label', go);
    $('clkGo').innerHTML = clkIcon(running ? '<path d="M5.5 3.5v9M10.5 3.5v9"/>' : '<path d="M5 3l8 5-8 5z" fill="currentColor"/>');
  }
  $('clkGo').hidden = idle && sdIsClosed();   // the day-closed card has its own way to reopen
  $('clkTime').textContent = timerDisplay.textContent;
  if (document.activeElement !== $('clkTask')) $('clkTask').value = labelInput.value;
  $('clkSum').textContent = `${$('dailyTargetDone').textContent} of 3h 30m`;
  $('clkStop').hidden = idle;
  $('clkStop').title = stopLabel() === 'STOP' ? 'Stop' : 'Finish';
  $('clkStop').setAttribute('aria-label', $('clkStop').title);
  const secs = currentElapsed();   // a stopwatch fills once an hour, like the ring
  $('clkLine').style.width = idle ? 0 : `${100 * Math.min(1, timerMode === 'pomodoro' ? secs / pomodoroDuration : (secs % 3600) / 3600)}%`;
  $('clkBar').classList.toggle('running', running);
}

$('clkHide').addEventListener('click', () => { setClock(1); $('clkShow').focus(); });
['clkShow', 'clkBack'].forEach(id => $(id).addEventListener('click', () => { setClock(0); $('clkHide').focus(); }));
$('clkGone').addEventListener('click', () => { setClock(2); $('clkBack').focus({ preventScroll: true }); });
$('clkGo').addEventListener('click', () => timerState === 'running' ? pauseTimer() : timerState === 'paused' ? resumeTimer() : startTimer());
$('clkStop').addEventListener('click', () => requestStop());

// The bar's task field stands in for the one under the clock; Enter starts
$('clkTask').addEventListener('input', e => { labelInput.value = e.target.value; labelInput.dispatchEvent(new Event('input', { bubbles: true })); });
$('clkTask').addEventListener('blur', () => { labelInput.dispatchEvent(new Event('change', { bubbles: true })); clkRender(); });
$('clkTask').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  e.target.blur();
  if (timerState === 'idle' && !sdIsClosed()) startTimer();
});

// With the clock's task field out of sight, ▶ on a to-do (and "Start this" on Next up) starts it straight away. The Mac app's List does this itself
['tpTodos', 'tpNow'].forEach(id => $(id).addEventListener('click', e => {
  if (clkNow() && document.documentElement.dataset.mac !== 'list' && timerState === 'idle' && !sdIsClosed() && e.target.closest('[data-go], .tp-now-start')) startTimer();
}));

// H goes clock → bar → neither → clock, on the Timer tab
document.addEventListener('keydown', e => {
  if (e.key.toLowerCase() !== 'h' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing || e.defaultPrevented) return;
  const a = document.activeElement;
  if (a && (['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) || a.isContentEditable)) return;
  if (fmOn() || !document.querySelector('.timer-main').offsetParent || !$('themeSheet').hidden || !$('plSheet').hidden || jrEditRoot.classList.contains('open')
    || document.querySelector('dialog[open], .wr.open, .tw-sheet:not([hidden]), [class*="overlay"].show')) return;
  e.preventDefault();
  setClock((clkNow() + 1) % 3);
});

const clkWatch = new MutationObserver(clkRender);
[timerDisplay, btnRow, $('dailyTargetDone')].forEach(n => clkWatch.observe(n, { childList: true, characterData: true, subtree: true }));
