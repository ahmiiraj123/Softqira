(() => {
  "use strict";
  const standalone = matchMedia("(display-mode: standalone)");
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let pending = null, busy = false, installed = false, button;
  const installedNow = () => installed || standalone.matches || navigator.standalone === true;
  function render() {
    if (button) button.hidden = installedNow() || (!busy && !pending && !ios);
  }
  window.addEventListener("beforeinstallprompt", event => {
    if (installedNow() || typeof event.prompt !== "function") return;
    event.preventDefault();
    pending = event;
    render();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    pending = null;
    render();
  });
  standalone.addEventListener?.("change", render);

  function iosHelp() {
    let dialog = document.getElementById("bz-install-help");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "bz-install-help";
      dialog.setAttribute("aria-labelledby", "bz-install-title");
      dialog.innerHTML = '<h2 id="bz-install-title">Add Barberz to Home Screen</h2>' +
        '<ol><li>Tap <strong>Share</strong> in your browser.</li>' +
        '<li>Scroll to <strong>Add to Home Screen</strong>.</li>' +
        '<li>Tap <strong>Add</strong>, then open Barberz from your Home Screen.</li></ol>' +
        '<p>If you don’t see that option, open this page in Safari.</p>' +
        '<form method="dialog"><button type="submit" class="bz-update-app">Done</button></form>';
      document.body.append(dialog);
    }
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
  }

  document.addEventListener("DOMContentLoaded", () => {
    button = document.querySelector("[data-bz-install]");
    const status = document.querySelector("[data-bz-install-status]");
    if (!button) return;
    button.addEventListener("click", async () => {
      if (installedNow() || busy) return;
      if (!pending) {
        if (ios) iosHelp();
        return;
      }
      const event = pending;
      pending = null;
      busy = true;
      button.disabled = true;
      try {
        // Open while transient activation from the tap is still available.
        const result = await event.prompt();
        const choice = result?.outcome ? result : await event.userChoice;
        if (choice?.outcome === "accepted") {
          installed = true;
          pending = null;
          if (status) status.textContent = "Barberz was added.";
        }
      } catch {
        if (status) status.textContent = "Install isn’t available right now. Try your browser’s menu.";
      } finally {
        busy = false;
        button.disabled = false;
        if (document.activeElement === button && status && (installedNow() || (!pending && !ios))) status.focus({ preventScroll: true });
        render();
      }
    });
    render();
    // Reuse the existing push worker. Registering it does not subscribe to notifications.
    if (window.isSecureContext && window.top === window && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("./booking-push-sw.js", { scope: "./" }).catch(() => {});
    }
  }, { once: true });
})();
