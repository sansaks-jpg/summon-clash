/* =========================================================================
   TikTok Mini Games Native Runtime & Browser Dual Platform Adapter
   Sesuai dokumentasi resmi:
   - https://developers.tiktok.com/docs/en/develop-your-mini-game
   - https://developers.tiktok.com/docs/en/mini-games-integrate-your-web-game
   - https://developers.tiktok.com/docs/en/mini-games-revisit-rewards
   - https://developers.tiktok.com/docs/en/mini-games-optimize-startup
   - https://developers.tiktok.com/docs/en/mini-games-sdk-system
   - https://developers.tiktok.com/docs/en/mini-games-sdk-sharing
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;
  const TT = (g.TTMinis && g.TTMinis.game) || g.tt || null;
  const IS_TIKTOK = !!(TT && typeof TT.createCanvas === 'function');

  // Ganti dengan Ad Placement ID asli dari TikTok Developer Portal sebelum rilis
  const DEFAULT_REWARDED_AD_UNIT_ID = 'REPLACE_WITH_REWARDED_AD_UNIT_ID';
  const DEFAULT_INTERSTITIAL_AD_UNIT_ID = 'REPLACE_WITH_INTERSTITIAL_AD_UNIT_ID';

  function hasApi(name) {
    if (!TT || typeof TT[name] !== 'function') return false;
    if (typeof TT.canIUse === 'function') {
      try {
        return !!TT.canIUse(name);
      } catch (e) {
        return true;
      }
    }
    return true;
  }

  function readSystemMetrics(logicalW, logicalH) {
    let winInfo = null;
    let sysInfo = null;
    try {
      if (TT && typeof TT.getWindowInfo === 'function') winInfo = TT.getWindowInfo();
    } catch (e) {}
    try {
      if (TT && typeof TT.getSystemInfoSync === 'function') sysInfo = TT.getSystemInfoSync();
    } catch (e) {}
    const merged = Object.assign(
      { windowWidth: logicalW, windowHeight: logicalH, pixelRatio: 2, statusBarHeight: 0 },
      sysInfo || {},
      winInfo || {}
    );
    const winW = merged.windowWidth || merged.screenWidth || logicalW;
    const winH = merged.windowHeight || merged.screenHeight || logicalH;
    const dpr = Math.min(merged.pixelRatio || merged.devicePixelRatio || 2, 2.5);
    const statusBarHeight = Math.max(0, merged.statusBarHeight || 0);
    const safeArea = merged.safeArea && typeof merged.safeArea === 'object'
      ? {
          top: Number(merged.safeArea.top) || 0,
          bottom: Number(merged.safeArea.bottom) || winH,
          left: Number(merged.safeArea.left) || 0,
          right: Number(merged.safeArea.right) || winW,
          width: Number(merged.safeArea.width) || winW,
          height: Number(merged.safeArea.height) || winH
        }
      : { top: statusBarHeight, bottom: winH, left: 0, right: winW, width: winW, height: winH };
    return { winW, winH, dpr, statusBarHeight, safeArea, sysInfo: merged };
  }

  const Platform = {
    isTikTok: IS_TIKTOK,
    sdk: TT,
    _ttiReported: false,
    _revisitGrantedScenes: {},
    _rewardedAdUnitId: DEFAULT_REWARDED_AD_UNIT_ID,
    _interstitialAdUnitId: DEFAULT_INTERSTITIAL_AD_UNIT_ID,
    _onHideCb: null,
    _onShowCb: null,
    _ac: null,
    _muted: false,
    _interacted: false,

    canIUse(apiName) {
      return hasApi(apiName);
    },

    setAdUnitIds(ids) {
      if (!ids || typeof ids !== 'object') return;
      if (ids.rewarded) this._rewardedAdUnitId = String(ids.rewarded);
      if (ids.interstitial) this._interstitialAdUnitId = String(ids.interstitial);
    },

    getSystemInfo() {
      if (!IS_TIKTOK) return null;
      return readSystemMetrics(405, 740).sysInfo;
    },

    createScreenCanvas(logicalW, logicalH) {
      if (IS_TIKTOK) {
        const canvas = TT.createCanvas();
        const m = readSystemMetrics(logicalW, logicalH);
        canvas.width = Math.round(m.winW * m.dpr);
        canvas.height = Math.round(m.winH * m.dpr);
        const scale = Math.min(m.winW / logicalW, m.winH / logicalH);
        const ox = (m.winW - logicalW * scale) / 2;
        const oy = (m.winH - logicalH * scale) / 2;
        const safeTopPx = Math.max(m.safeArea.top, m.statusBarHeight);
        const safeBottomPx = Math.max(0, m.winH - m.safeArea.bottom);
        const safeLeftPx = Math.max(0, m.safeArea.left);
        const safeRightPx = Math.max(0, m.winW - m.safeArea.right);
        return {
          canvas,
          ctx: canvas.getContext('2d'),
          winW: m.winW,
          winH: m.winH,
          dpr: m.dpr,
          scale,
          ox,
          oy,
          statusBarHeight: m.statusBarHeight,
          safeArea: m.safeArea,
          safeTop: Math.max(0, (safeTopPx - oy) / scale),
          safeBottom: Math.max(0, (safeBottomPx - oy) / scale),
          safeLeft: Math.max(0, (safeLeftPx - ox) / scale),
          safeRight: Math.max(0, (safeRightPx - ox) / scale),
          resize() {}
        };
      }
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const state = {
        canvas,
        ctx,
        winW: logicalW,
        winH: logicalH,
        dpr: 1,
        scale: 1,
        ox: 0,
        oy: 0,
        statusBarHeight: 0,
        safeArea: { top: 0, bottom: logicalH, left: 0, right: logicalW, width: logicalW, height: logicalH },
        safeTop: 0,
        safeBottom: 0,
        safeLeft: 0,
        safeRight: 0
      };
      state.resize = function () {
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const scale = Math.min(vw / logicalW, vh / logicalH);
        canvas.style.width = Math.floor(logicalW * scale) + 'px';
        canvas.style.height = Math.floor(logicalH * scale) + 'px';
        canvas.width = Math.round(logicalW * scale * dpr);
        canvas.height = Math.round(logicalH * scale * dpr);
        state.dpr = dpr;
        state.scale = scale;
        state.ox = 0;
        state.oy = 0;
        state.winW = logicalW * scale;
        state.winH = logicalH * scale;
        state.safeArea.bottom = state.winH;
        state.safeArea.right = state.winW;
        state.safeArea.width = state.winW;
        state.safeArea.height = state.winH;
      };
      state.resize();
      window.addEventListener('resize', state.resize);
      return state;
    },

    loadImage(key, src) {
      return new Promise((resolve) => {
        const embedded = g.__EMBEDDED_ASSETS__ && g.__EMBEDDED_ASSETS__[key];
        const img = IS_TIKTOK && typeof TT.createImage === 'function'
          ? TT.createImage()
          : new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = embedded || src;
      });
    },

    bindTouch(view, logicalW, logicalH, handlers) {
      const h = handlers || {};
      if (IS_TIKTOK) {
        const mapPt = (touch) => ({
          x: (touch.clientX - view.ox) / view.scale,
          y: (touch.clientY - view.oy) / view.scale
        });
        if (typeof TT.onTouchStart === 'function' && typeof h.onDown === 'function') {
          TT.onTouchStart((e) => {
            if (e && e.touches && e.touches[0]) h.onDown(mapPt(e.touches[0]));
          });
        }
        if (typeof TT.onTouchMove === 'function' && typeof h.onMove === 'function') {
          TT.onTouchMove((e) => {
            if (e && e.touches && e.touches[0]) h.onMove(mapPt(e.touches[0]));
          });
        }
        if (typeof TT.onTouchEnd === 'function' && typeof h.onUp === 'function') {
          TT.onTouchEnd((e) => {
            const pt = e && e.changedTouches && e.changedTouches[0] ? mapPt(e.changedTouches[0]) : undefined;
            h.onUp(pt);
          });
        }
        if (typeof TT.onTouchCancel === 'function' && typeof h.onUp === 'function') {
          TT.onTouchCancel(() => h.onUp());
        }
        return;
      }
      const cv = view.canvas;
      const mapPt = (e) => {
        const r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left) / view.scale, y: (e.clientY - r.top) / view.scale };
      };
      if (typeof h.onDown === 'function') {
        cv.addEventListener('pointerdown', (e) => h.onDown(mapPt(e)));
      }
      if (typeof h.onMove === 'function') {
        cv.addEventListener('pointermove', (e) => h.onMove(mapPt(e)));
      }
      if (typeof h.onUp === 'function') {
        cv.addEventListener('pointerup', (e) => h.onUp(mapPt(e)));
        cv.addEventListener('pointercancel', () => h.onUp());
      }
      const triggerGestureUnlock = () => {
        if (typeof h.onGestureUnlock === 'function') {
          try { h.onGestureUnlock(); } catch (e) {}
        } else if (g.SummonAudio && typeof g.SummonAudio.unlock === 'function') {
          try { g.SummonAudio.unlock(); } catch (e) {}
        }
      };
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('click', triggerGestureUnlock, { once: true, passive: true });
        document.addEventListener('touchend', triggerGestureUnlock, { once: true, passive: true });
      } else {
        cv.addEventListener('click', triggerGestureUnlock, { once: true, passive: true });
        cv.addEventListener('touchend', triggerGestureUnlock, { once: true, passive: true });
      }
    },

    readStorage(key) {
      try {
        if (IS_TIKTOK && typeof TT.getStorageSync === 'function') {
          const v = TT.getStorageSync(key);
          return v ? (typeof v === 'string' ? JSON.parse(v) : v) : null;
        }
        if (typeof localStorage !== 'undefined') {
          const v = localStorage.getItem(key);
          return v ? JSON.parse(v) : null;
        }
      } catch (e) {}
      return null;
    },

    writeStorage(key, obj) {
      try {
        const s = JSON.stringify(obj);
        if (IS_TIKTOK && typeof TT.setStorageSync === 'function') {
          TT.setStorageSync(key, s);
        } else if (typeof localStorage !== 'undefined') {
          localStorage.setItem(key, s);
        }
      } catch (e) {}
    },

    // Report Time-To-Interactive (TTI) once when first playable scene accepts input
    reportTTIOnce() {
      if (this._ttiReported) return;
      this._ttiReported = true;
      try {
        if (TT && typeof TT.reportScene === 'function') {
          TT.reportScene({ sceneId: 9999 });
        }
      } catch (e) {}
    },

    // Launch & re-entry parameters
    getLaunchOptionsSync() {
      try {
        if (IS_TIKTOK && typeof TT.getLaunchOptionsSync === 'function') {
          return TT.getLaunchOptionsSync() || {};
        }
        if (typeof location !== 'undefined' && location.search) {
          const query = {};
          const params = new URLSearchParams(location.search);
          params.forEach((v, k) => { query[k] = v; });
          return { query };
        }
      } catch (e) {}
      return {};
    },

    getEnterOptionsSync() {
      try {
        if (IS_TIKTOK && typeof TT.getEnterOptionsSync === 'function') {
          return TT.getEnterOptionsSync() || {};
        }
        return this.getLaunchOptionsSync();
      } catch (e) {}
      return {};
    },

    // Social sharing APIs
    shareAppMessage(opts) {
      const o = opts || {};
      try {
        if (IS_TIKTOK && hasApi('shareAppMessage')) {
          TT.shareAppMessage({
            title: o.title || 'Summon Clash',
            query: o.query || '',
            imageUrl: o.imageUrl,
            success: o.success,
            fail: o.fail,
            complete: o.complete
          });
          return true;
        }
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          const shareData = { title: o.title || 'Summon Clash', text: o.text || o.title || 'Summon Clash' };
          if (o.url) shareData.url = o.url;
          navigator.share(shareData)
            .then(() => { if (o.success) o.success(); if (o.complete) o.complete(); })
            .catch((err) => { if (o.fail) o.fail(err); if (o.complete) o.complete(); });
          return true;
        }
      } catch (e) {
        if (o.fail) o.fail(e);
        if (o.complete) o.complete();
        return false;
      }
      if (o.fail) o.fail(new Error('share_unavailable'));
      if (o.complete) o.complete();
      return false;
    },

    shareToStory(opts) {
      const o = opts || {};
      try {
        if (IS_TIKTOK && hasApi('shareToStory')) {
          TT.shareToStory(o);
          return true;
        }
      } catch (e) {
        if (o.fail) o.fail(e);
        if (o.complete) o.complete();
        return false;
      }
      if (o.fail) o.fail(new Error('share_to_story_unavailable'));
      if (o.complete) o.complete();
      return false;
    },

    // Mandatory Rewarded Video Ads (fresh instance per display, checks canIUse,
    // grants reward ONLY when res.isEnded === true, cross-detaches close/error)
    canUseRewardedAd() {
      return hasApi('createRewardedVideoAd');
    },

    showRewardedAd(onReward, onCancel, onSimulate) {
      const rewardFn = typeof onReward === 'function' ? onReward : function () {};
      const cancelFn = typeof onCancel === 'function' ? onCancel : function () {};
      if (this.canUseRewardedAd()) {
        let ad;
        try {
          ad = TT.createRewardedVideoAd({ adUnitId: this._rewardedAdUnitId });
        } catch (e) {
          cancelFn('Iklan belum tersedia');
          return;
        }
        let settled = false;
        const cleanup = () => {
          if (typeof ad.offClose === 'function') ad.offClose(handleClose);
          if (typeof ad.offError === 'function') ad.offError(handleErr);
        };
        const handleClose = (res) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (res && res.isEnded === true) rewardFn();
          else cancelFn('Iklan ditutup sebelum selesai, hadiah tidak diberikan');
        };
        const handleErr = () => {
          if (settled) return;
          settled = true;
          cleanup();
          cancelFn('Iklan gagal dimuat, coba lagi nanti');
        };
        ad.onClose(handleClose);
        ad.onError(handleErr);
        const showPromise = ad.show();
        if (showPromise && typeof showPromise.catch === 'function') {
          showPromise.catch(() => {
            if (settled) return;
            settled = true;
            cleanup();
            cancelFn('Iklan belum tersedia');
          });
        }
        return;
      }
      // Browser preview fallback (simulated ad)
      if (typeof onSimulate === 'function') onSimulate(rewardFn, cancelFn);
      else cancelFn('Iklan belum tersedia');
    },

    // Optional Interstitial Ads (TikTok 42.9+ / base library 0.3.0+)
    canUseInterstitialAd() {
      return hasApi('createInterstitialAd');
    },

    createInterstitialAd(adUnitId) {
      if (!this.canUseInterstitialAd()) return null;
      try {
        return TT.createInterstitialAd({ adUnitId: adUnitId || this._interstitialAdUnitId });
      } catch (e) {
        return null;
      }
    },

    showInterstitialAd(onClose, onError) {
      const ad = this.createInterstitialAd();
      if (!ad) {
        if (typeof onError === 'function') onError(new Error('interstitial_unavailable'));
        return false;
      }
      let settled = false;
      const cleanup = () => {
        if (typeof ad.offClose === 'function') ad.offClose(handleClose);
        if (typeof ad.offError === 'function') ad.offError(handleErr);
      };
      const handleClose = () => {
        if (settled) return;
        settled = true;
        cleanup();
        if (typeof onClose === 'function') onClose();
      };
      const handleErr = (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (typeof onError === 'function') onError(err);
      };
      if (typeof ad.onClose === 'function') ad.onClose(handleClose);
      if (typeof ad.onError === 'function') ad.onError(handleErr);
      try {
        const p = ad.show();
        if (p && typeof p.catch === 'function') {
          p.catch((err) => handleErr(err));
        }
        return true;
      } catch (e) {
        handleErr(e);
        return false;
      }
    },

    // Mandatory Revisit Rewards (required from Dec 14, 2026)
    // Deduplicated per rewardScene so returning to foreground never triggers duplicate grants/toasts
    // DO NOT regress to legacy addShortcut / startEntranceMission APIs.
    checkRevisitReward(onGrant) {
      if (!hasApi('getRevisitMissionReward')) return;
      try {
        TT.getRevisitMissionReward({
          success: (res) => {
            if (!res || !res.canReceiveReward) return;
            const sceneKey = res.rewardScene || 'DEFAULT';
            const persisted = this.readStorage('summonClash_revisit') || {};
            const now = Date.now();
            // Cooldown 14 hari untuk REVISIT_EDUCATION, sekali untuk ADD_TO_DESKTOP
            const cooldownMs = sceneKey === 'ADD_TO_DESKTOP' ? 3650 * 86400e3 : 14 * 86400e3;
            if (this._revisitGrantedScenes[sceneKey] || (persisted[sceneKey] && now - persisted[sceneKey] < cooldownMs)) {
              return;
            }
            this._revisitGrantedScenes[sceneKey] = true;
            persisted[sceneKey] = now;
            this.writeStorage('summonClash_revisit', persisted);
            if (typeof onGrant === 'function') onGrant(sceneKey);
            if (hasApi('reportMissionRewardGranted')) {
              TT.reportMissionRewardGranted();
            }
          }
        });
      } catch (e) {}
    },

    bindLifecycle(onHide, onShow) {
      this._onHideCb = typeof onHide === 'function' ? onHide : null;
      this._onShowCb = typeof onShow === 'function' ? (res) => onShow(res) : null;
      if (IS_TIKTOK) {
        if (typeof TT.onHide === 'function' && this._onHideCb) TT.onHide(this._onHideCb);
        if (typeof TT.onShow === 'function' && this._onShowCb) TT.onShow(this._onShowCb);
      } else if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            if (this._onHideCb) this._onHideCb();
          } else {
            if (this._onShowCb) this._onShowCb(this.getEnterOptionsSync());
          }
        });
      }
    },

    _canVibrate() {
      if (this._interacted) return true;
      try {
        return !!(typeof navigator !== 'undefined' && navigator.userActivation && navigator.userActivation.hasBeenActive);
      } catch (e) {
        return false;
      }
    },

    vibrateShort(type) {
      try {
        if (IS_TIKTOK && typeof TT.vibrateShort === 'function') {
          const validType = type === 'heavy' || type === 'medium' || type === 'light' ? type : 'light';
          TT.vibrateShort({ type: validType });
        } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && this._canVibrate()) {
          navigator.vibrate(type === 'heavy' ? 35 : type === 'medium' ? 22 : 15);
        }
      } catch (e) {}
    },

    vibrateLong() {
      try {
        if (IS_TIKTOK && typeof TT.vibrateLong === 'function') {
          TT.vibrateLong();
        } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && this._canVibrate()) {
          navigator.vibrate(120);
        }
      } catch (e) {}
    },

    // WebAudio context factory supporting TikTok native runtime (TT.createWebAudioContext)
    getAudioContext() {
      if (this._ac) return this._ac;
      try {
        if (IS_TIKTOK && typeof TT.createWebAudioContext === 'function') {
          this._ac = TT.createWebAudioContext();
          return this._ac;
        }
        const Ctor = g.AudioContext || g.webkitAudioContext;
        if (Ctor) {
          this._ac = new Ctor();
          return this._ac;
        }
      } catch (e) {}
      return null;
    },

    createInnerAudioContext(src) {
      if (!IS_TIKTOK || typeof TT.createInnerAudioContext !== 'function') return null;
      try {
        const audio = TT.createInnerAudioContext();
        if (src) audio.src = src;
        return audio;
      } catch (e) {
        return null;
      }
    },

    initAudio() {
      const ac = this.getAudioContext();
      if (ac && ac.state === 'suspended' && !this._muted) {
        try { ac.resume(); } catch (e) {}
      }
      return ac;
    },

    setMuted(m) {
      this._muted = !!m;
      if (this._ac) {
        try { this._muted ? this._ac.suspend() : this._ac.resume(); } catch (e) {}
      }
    },

    beep(freq, dur, type, vol, delay) {
      if (!this._ac || this._muted) return;
      try {
        const t0 = this._ac.currentTime + (delay || 0);
        const o = this._ac.createOscillator(), gn = this._ac.createGain();
        o.type = type || 'triangle';
        o.frequency.setValueAtTime(freq, t0);
        gn.gain.setValueAtTime(vol || 0.045, t0);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.08));
        o.connect(gn); gn.connect(this._ac.destination);
        o.start(t0); o.stop(t0 + (dur || 0.08) + 0.02);
      } catch (e) {}
    }
  };

  if (!IS_TIKTOK && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    const markInteracted = () => { Platform._interacted = true; };
    for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'keydown']) {
      document.addEventListener(ev, markInteracted, { once: true, passive: true });
    }
  }

  g.SummonPlatform = Platform;
})(typeof globalThis !== 'undefined' ? globalThis : window);
