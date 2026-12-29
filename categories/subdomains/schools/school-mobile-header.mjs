// Move the existing controls rather than duplicating handlers, IDs or permissions.
const header = document.querySelector('.content > .top');
const drawer = document.getElementById('mobile-workspace-controls');
const destination = document.getElementById('mobile-workspace-actions');
const toggle = document.getElementById('open-nav');
const sidebar = document.getElementById('sidebar');
const mobile = window.matchMedia('(max-width: 720px)');
if (header && drawer && destination && toggle && sidebar) {
  const controls = ['#choose-school', '#choose-branch', '#schools-install', '#set-authenticator', '.school-signout-slot']
    .map(selector => header.querySelector(selector))
    .filter(Boolean)
    .map(control => {
      const anchor = document.createComment('desktop control');
      control.before(anchor);
      return {control, anchor};
    });
  function syncHeader() {
    for (const {control, anchor} of controls) {
      if (mobile.matches && !toggle.hidden) destination.append(control);
      else anchor.after(control);
    }
    if (!mobile.matches || toggle.hidden) {
      drawer.open = false;
      sidebar.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  }
  const closeButton = document.getElementById('close-nav');
  const dismiss = () => {
    if (!mobile.matches || !sidebar.classList.contains('open')) return false;
    closeButton?.click();
    return true;
  };
  document.getElementById('school-menu-scrim')?.addEventListener('click', dismiss);
  document.getElementById('schools-install')?.addEventListener('click', () => {
    if (!dismiss()) return;
    // The existing PWA handler keeps the trusted click for the native prompt.
    // On iOS, bring its instructions into view even from a scrolled panel.
    requestAnimationFrame(() => {
      const hint = document.getElementById('schools-install-hint');
      if (hint && !hint.hidden) {
        hint.focus({preventScroll: true});
        hint.scrollIntoView({block: 'center', behavior: 'instant'});
      }
    });
  });
  mobile.addEventListener('change', syncHeader);
  new MutationObserver(syncHeader).observe(toggle, {attributes: true, attributeFilter: ['hidden']});
  syncHeader();
}
