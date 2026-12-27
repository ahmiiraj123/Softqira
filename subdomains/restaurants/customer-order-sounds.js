/* Remember enabled customer sound in this browser; manual mute is only for the current page. */
(() => {
  const button = document.getElementById('customerSoundToggle');
  if (!button || new URLSearchParams(location.search).get('receipt') === '1') return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) { button.hidden = true; return; }
  const preferenceKey = 'tt-customer-sound-enabled';
  let audio, muted = false, wanted = false, pendingUntil = 0, primedAudio = null;
  const recentAlertMs = 12000;
  function storedPreference() {
    try { if (window.localStorage.getItem(preferenceKey) === '1') return true; } catch {}
    try { return window.sessionStorage.getItem(preferenceKey) === '1'; } catch { return false; }
  }
  wanted = storedPreference();
  const available = () => !document.body.classList.contains('receipt-only');
  function rememberEnabled() {
    wanted = true;
    try { window.localStorage.setItem(preferenceKey, '1'); } catch {}
    try { window.sessionStorage.setItem(preferenceKey, '1'); } catch {}
  }
  function updateButton() {
    const on = !muted && wanted;
    const playingAllowed = audio?.state === 'running';
    button.textContent = on ? '♪ Sound on' : '♪ Sound off';
    button.setAttribute('aria-pressed', String(on));
    button.dataset.soundState = muted ? 'muted' : on ? playingAllowed ? 'enabled' : 'armed' : 'waiting';
    button.title = on && !playingAllowed ? 'Sound is on. Your browser may need a tap anywhere on this page before it can play.' : '';
  }
  function onAudioState() {
    if (!muted && audio?.state === 'running') {
      if (!wanted) rememberEnabled();
      flushPending();
    }
    updateButton();
  }
  function unlock(fromGesture = false) {
    if (muted || !available()) return;
    if (audio?.state === 'running') { onAudioState(); return; }
    try {
      if (!audio || audio.state === 'closed') {
        audio = new Audio();
        audio.addEventListener('statechange', onAudioState);
      }
      const resume = audio.resume();
      if (fromGesture && primedAudio !== audio) {
        try {
          const silent = audio.createBufferSource();
          silent.buffer = audio.createBuffer(1, 128, audio.sampleRate);
          silent.connect(audio.destination);
          silent.onended = () => silent.disconnect();
          silent.start();
          primedAudio = audio;
        } catch {}
      }
      resume.then(onAudioState, updateButton);
      onAudioState();
    } catch { updateButton(); }
  }
  function setMuted(value) {
    muted = value;
    if (muted) pendingUntil = 0;
    if (muted && audio?.state === 'running') audio.suspend().catch(() => {});
    updateButton();
  }
  button.addEventListener('click', () => {
    if (!muted && wanted) setMuted(true);
    else { setMuted(false); rememberEnabled(); unlock(true); updateButton(); }
  });
  for (const event of ['click', 'pointerup', 'touchend', 'keydown', 'wheel', 'scroll']) {
    document.addEventListener(event, e => {
      if (!e.isTrusted || button.contains(e.target) || document.getElementById('customerMusicToggle')?.contains(e.target) || e.key === 'Escape') return;
      if ((event === 'wheel' || event === 'scroll') && !navigator.userActivation?.hasBeenActive) return;
      unlock(event !== 'wheel' && event !== 'scroll');
    }, { passive: true, capture: true });
  }
  function onReturn() {
    if (muted || document.hidden) return;
    if (wanted || storedPreference()) { rememberEnabled(); unlock(); }
  }
  window.addEventListener('pageshow', onReturn);
  window.addEventListener('storage', e => { if (e.key === preferenceKey && e.newValue === '1') onReturn(); });
  document.addEventListener('visibilitychange', onReturn);
  function flushPending() {
    if (!pendingUntil || muted || !available() || document.hidden || audio?.state !== 'running') return;
    const fresh = Date.now() <= pendingUntil;
    pendingUntil = 0;
    if (fresh) playChime();
  }
  function playChime() {
    const now = audio.currentTime;
    [0, 0.22].forEach((offset, i) => {
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = i ? 1046 : 784;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + 0.2);
    });
  }
  window.playCustomerOrderSound = () => {
    if (muted || !wanted || !available()) return;
    if (!document.hidden && audio?.state === 'running') {
      pendingUntil = 0;
      playChime();
    } else {
      pendingUntil = Date.now() + recentAlertMs;
      if (!document.hidden) unlock();
    }
  };
  updateButton();
  if (wanted) { rememberEnabled(); unlock(); }
})();
