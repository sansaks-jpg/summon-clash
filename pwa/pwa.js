/* =========================================================================
   SUMMON CLASH — PWA Service Worker Registration & Compact Mobile Install Popup
   Web-only module (untouched by TikTok Mini Game build).
   ========================================================================= */
(function () {
  'use strict';

  // Skip inside TikTok Mini Game native runtime
  if (typeof globalThis !== 'undefined' && typeof globalThis.tt !== 'undefined') return;

  const DISMISS_KEY = 'sc_pwa_install_dismissed_at';
  const COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
  let deferredPrompt = null;
  let overlayEl = null;
  let hasAutoShown = false;

  // 1) Register Service Worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.navigator.standalone === true
    );
  }

  function isIOS() {
    const ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function isMobileDevice() {
    const ua = navigator.userAgent || '';
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (coarse && window.innerWidth <= 820);
  }

  function isDismissedRecently() {
    try {
      const ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
      return ts > 0 && (Date.now() - ts) < COOLDOWN_MS;
    } catch {
      return false;
    }
  }

  function markDismissed() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  }

  function getPreviewMode() {
    try {
      const params = new URLSearchParams(location.search);
      return params.get('preview-pwa'); // 'android' | 'ios' | 'manual'
    } catch {
      return null;
    }
  }

  function buildModal() {
    if (overlayEl) return overlayEl;

    const el = document.createElement('div');
    el.id = 'sc-pwa-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'sc-pwa-title');

    el.innerHTML = `
      <div class="sc-pwa-frame">
        <span class="sc-pwa-rivet tl"></span>
        <span class="sc-pwa-rivet tr"></span>
        <span class="sc-pwa-rivet bl"></span>
        <span class="sc-pwa-rivet br"></span>
        <button type="button" class="sc-pwa-close" aria-label="Tutup">&times;</button>

        <div class="sc-pwa-card">
          <img class="sc-pwa-appicon" src="pwa/icon-192.png" alt="Summon Clash" width="84" height="84">
          <h2 class="sc-pwa-title" id="sc-pwa-title">Summon Clash</h2>
          <p class="sc-pwa-lead">Install di HP biar mainnya lebih enak &amp; fullscreen.</p>

          <div class="sc-pwa-steps" id="sc-pwa-steps"></div>

          <button type="button" class="sc-pwa-cta" id="sc-pwa-cta">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3v12"></path>
              <path d="M7 10l5 5 5-5"></path>
              <path d="M5 19h14"></path>
            </svg>
            <span id="sc-pwa-cta-label">INSTALL</span>
          </button>

          <button type="button" class="sc-pwa-later" id="sc-pwa-later">Nanti</button>
        </div>
      </div>
    `;

    el.addEventListener('click', (e) => {
      if (e.target === el) closeModal(true);
    });
    el.querySelector('.sc-pwa-close').addEventListener('click', () => closeModal(true));
    el.querySelector('#sc-pwa-later').addEventListener('click', () => closeModal(true));

    document.body.appendChild(el);
    overlayEl = el;
    return el;
  }

  function renderMode(mode) {
    const el = buildModal();
    const stepsEl = el.querySelector('#sc-pwa-steps');
    const ctaBtn = el.querySelector('#sc-pwa-cta');
    const laterBtn = el.querySelector('#sc-pwa-later');

    const freshCta = ctaBtn.cloneNode(true);
    ctaBtn.parentNode.replaceChild(freshCta, ctaBtn);
    const labelSpan = freshCta.querySelector('#sc-pwa-cta-label');
    const ctaSvg = freshCta.querySelector('svg');

    if (mode === 'ios') {
      stepsEl.classList.add('is-visible');
      stepsEl.innerHTML = `
        Ketuk
        <span class="sc-pwa-inline-ico" aria-hidden="true">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#241810" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>
        </span>
        lalu pilih <strong>Tambah ke Layar Utama</strong>
      `;
      if (ctaSvg) ctaSvg.style.display = 'none';
      if (laterBtn) laterBtn.style.display = 'none';
      labelSpan.textContent = 'OKE';
      freshCta.addEventListener('click', () => closeModal(true));
    } else if (mode === 'manual') {
      stepsEl.classList.add('is-visible');
      stepsEl.innerHTML = `Ketuk menu <strong>&#8942;</strong> browser &rarr; <strong>Instal aplikasi</strong>`;
      if (ctaSvg) ctaSvg.style.display = 'none';
      if (laterBtn) laterBtn.style.display = 'none';
      labelSpan.textContent = 'OKE';
      freshCta.addEventListener('click', () => closeModal(true));
    } else {
      stepsEl.classList.remove('is-visible');
      stepsEl.innerHTML = '';
      if (ctaSvg) ctaSvg.style.display = '';
      if (laterBtn) laterBtn.style.display = '';
      labelSpan.textContent = 'INSTALL';
      freshCta.addEventListener('click', async () => {
        if (deferredPrompt) {
          try {
            deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            deferredPrompt = null;
            if (choice && choice.outcome === 'accepted') {
              closeModal(false);
              return;
            }
          } catch {}
        } else {
          renderMode(isIOS() ? 'ios' : 'manual');
          return;
        }
        closeModal(true);
      });
    }
  }

  function openModal(forcedMode) {
    if (!forcedMode && (isStandalone() || !isMobileDevice())) return;
    const mode = forcedMode || (deferredPrompt ? 'android' : (isIOS() ? 'ios' : 'manual'));
    renderMode(mode);
    requestAnimationFrame(() => {
      if (overlayEl) overlayEl.classList.add('is-open');
    });
  }

  function closeModal(saveCooldown) {
    if (saveCooldown) markDismissed();
    if (overlayEl) overlayEl.classList.remove('is-open');
  }

  // 2) Listen for Chrome/Android native install prompt (mobile only)
  window.addEventListener('beforeinstallprompt', (e) => {
    if (!isMobileDevice()) return;
    e.preventDefault();
    deferredPrompt = e;
    if (!hasAutoShown && !isStandalone() && !isDismissedRecently()) {
      hasAutoShown = true;
      setTimeout(() => openModal('android'), 1400);
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    closeModal(false);
  });

  // 3) Auto-trigger on mobile Safari (or mobile browsers where beforeinstallprompt doesn't fire)
  window.addEventListener('load', () => {
    const preview = getPreviewMode();
    if (preview) {
      setTimeout(() => openModal(preview), 700);
      return;
    }

    if (isStandalone() || isDismissedRecently()) return;

    if (isMobileDevice()) {
      setTimeout(() => {
        if (!hasAutoShown && !isStandalone()) {
          hasAutoShown = true;
          openModal(deferredPrompt ? 'android' : (isIOS() ? 'ios' : 'manual'));
        }
      }, 1800);
    }
  });

  window.SummonPWA = {
    openInstallModal: openModal,
    closeInstallModal: closeModal,
    isStandalone
  };
})();
