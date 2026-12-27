(() => {
  'use strict';
  const button = document.getElementById('schools-install');
  const hint = document.getElementById('schools-install-hint');
  if (!button || !hint) return;
  let promptEvent = null;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isiOS = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const refresh = () => { button.hidden = installed() || (!promptEvent && !isiOS); if (installed()) hint.hidden = true; };
  window.addEventListener('beforeinstallprompt', (event) => {
    if (installed()) return;
    event.preventDefault();
    promptEvent = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => { promptEvent = null; button.hidden = true; hint.hidden = true; });
  button.addEventListener('click', async () => {
    hint.hidden = true;
    if (promptEvent) {
      const pending = promptEvent;
      promptEvent = null;
      try { await pending.prompt(); await pending.userChoice; } catch (_) { /* Browser retains its own install controls. */ }
      refresh();
    } else if (isiOS) {
      hint.textContent = 'On iPhone or iPad: open this page in Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if offered, then tap Add.';
      hint.hidden = false;
    }
  });
  refresh();
  if (window.isSecureContext && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {});
  }
})();
