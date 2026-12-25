'use strict';
// Tabs, milestone toast, errors, close guard, PWA install.

// ─── Tabs ─────────────────────────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    $('panel-' + tab.dataset.tab).classList.add('active');
    if (tab.dataset.tab === 'stats') { gaEvent('stats_view'); $('panel-stats').classList.toggle('sd-resting', sdIsClosed() && !sdStatsPeek); renderStats(); }
    if (tab.dataset.tab === 'break') { gaEvent('break_tab_view'); renderBreakPanel(); }
    if (tab.dataset.tab === 'journal') { gaEvent('journal_tab_view'); openJournalTab(); }
  });
});

// ─── Milestone toast ─────────────────────────────────────────────────────────

// ─── Error helper ────────────────────────────────────────────────────────────

// ─── Prevent accidental close while timer running ─────────────────────────
window.addEventListener('beforeunload', e => {
  if (timerState !== 'idle') {
    e.preventDefault();
    e.returnValue = 'Timer is running. Leave anyway?';
  }
});

// ─── Shortcut guide ───────────────────────────────────────────────────────────
// I opens and closes it; not while typing, with a writing box open, over another sheet, or signed out.
// Captured on the window, so no page shortcut fires behind the open guide (Esc still closes it: that's the browser's own)
const keysDlg = $('keysDlg');
keysDlg.querySelectorAll('[data-mod]').forEach(k => { k.textContent = JR_MOD; });
window.addEventListener('keydown', e => {
  const isI = e.key.toLowerCase() === 'i' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing;
  if (keysDlg.open) {
    e.stopPropagation();
    if (isI && !e.repeat) { e.preventDefault(); keysDlg.close(); }
    return;
  }
  if (!isI || e.repeat || !uid) return;
  const a = document.activeElement;
  if (a && (['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) || a.isContentEditable)) return;
  if (!$('themeSheet').hidden || !$('plSheet').hidden || jrEditRoot.classList.contains('open')
    || document.querySelector('dialog[open], .wr.open, .tw-sheet:not([hidden]), [class*="overlay"].show')) return;
  e.preventDefault();
  keysDlg.showModal();
}, true);
$('keysClose').addEventListener('click', () => keysDlg.close());
keysDlg.addEventListener('click', e => { if (e.target === keysDlg) keysDlg.close(); });   // the backdrop
$('keysOpen').addEventListener('click', () => { closeThemeSheet(); keysDlg.showModal(); });

// ─── PWA ──────────────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/tracker/sw.js', { scope: '/tracker/' })
    .catch(() => {});
}

let _deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  _deferredInstallPrompt = e;
  if (!window.matchMedia('(display-mode: standalone)').matches &&
      !localStorage.getItem('dwt_pwa_installed') &&
      !localStorage.getItem('dwt_pwa_dismissed')) {
    showInstallBanner();
  }
});

window.addEventListener('appinstalled', () => {
  localStorage.setItem('dwt_pwa_installed', '1');
  $('pwaInstallBanner')?.remove();
});

function showInstallBanner() {
  if ($('pwaInstallBanner')) return;
  const b = document.createElement('div');
  b.id = 'pwaInstallBanner';
  b.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:var(--card);border:1px solid var(--border);border-radius:12px;padding:10px 14px;display:flex;align-items:center;gap:10px;font-size:13px;color:var(--text);box-shadow:0 4px 20px rgba(0,0,0,0.3);z-index:300;white-space:nowrap';
  b.innerHTML = `<span>Install Deep Work app</span>
    <button onclick="installPWA()" style="background:var(--blue);color:var(--on-accent);border:none;border-radius:7px;padding:5px 12px;font-family:var(--f-head);font-weight:700;font-size:11px;cursor:pointer;letter-spacing:0.5px">INSTALL</button>
    <button onclick="localStorage.setItem('dwt_pwa_dismissed','1');this.closest('#pwaInstallBanner').remove()" style="background:none;border:none;color:var(--muted);font-size:18px;cursor:pointer;line-height:1;padding:0 2px">×</button>`;
  document.body.appendChild(b);
}

async function installPWA() {
  if (!_deferredInstallPrompt) return;
  _deferredInstallPrompt.prompt();
  const { outcome } = await _deferredInstallPrompt.userChoice;
  _deferredInstallPrompt = null;
  $('pwaInstallBanner')?.remove();
  if (outcome === 'accepted') {
    localStorage.setItem('dwt_pwa_installed', '1');
    showToast('📲', 'App installed!', 'Find it in your apps');
  } else {
    localStorage.setItem('dwt_pwa_dismissed', '1');
  }
}

// ─── Boot ───────────────────────────────────────────────────────────────────
// Runs last, once every file has defined its functions (a plain script can only call functions from files loaded before it)
tpWait();
initFirebase(FIREBASE_CONFIG);
// init buttons — default to pomodoro
updateDisplay(0); // triggers pomodoro countdown display
renderButtons();
setRingColor('idle');
applyTheme(resolvedThemeId());
