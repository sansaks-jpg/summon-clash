/* =========================================================================
   TikTok Mini Games Native Runtime & Browser Dual Platform Adapter
   Sesuai dokumentasi resmi:
   - https://developers.tiktok.com/docs/en/develop-your-mini-game
   - https://developers.tiktok.com/docs/en/mini-games-integrate-your-web-game
   - https://developers.tiktok.com/docs/en/mini-games-revisit-rewards
   - https://developers.tiktok.com/docs/en/mini-games-optimize-startup
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;
  const TT = (g.TTMinis && g.TTMinis.game) || g.tt || null;
  const IS_TIKTOK = !!(TT && typeof TT.createCanvas === 'function');

  // Ganti dengan Rewarded Ad Placement ID asli dari TikTok Developer Portal
  const REWARDED_AD_UNIT_ID = 'REPLACE_WITH_REWARDED_AD_UNIT_ID';

  const Platform = {
    isTikTok: IS_TIKTOK,
    sdk: TT,
    _ttiReported: false,
    _revisitGrantedScenes: {},

    createScreenCanvas(logicalW, logicalH) {
      if (IS_TIKTOK) {
        const canvas = TT.createCanvas();
        const info = typeof TT.getSystemInfoSync === 'function'
          ? TT.getSystemInfoSync()
          : { windowWidth: logicalW, windowHeight: logicalH, pixelRatio: 2 };
        const dpr = Math.min(info.pixelRatio || 2, 2.5);
        canvas.width = Math.round(info.windowWidth * dpr);
        canvas.height = Math.round(info.windowHeight * dpr);
        const scale = Math.min(info.windowWidth / logicalW, info.windowHeight / logicalH);
        const ox = (info.windowWidth - logicalW * scale) / 2;
        const oy = (info.windowHeight - logicalH * scale) / 2;
        return {
          canvas, ctx: canvas.getContext('2d'),
          winW: info.windowWidth, winH: info.windowHeight,
          dpr, scale, ox, oy,
          resize() {}
        };
      }
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const state = { canvas, ctx, winW: logicalW, winH: logicalH, dpr: 1, scale: 1, ox: 0, oy: 0 };
      state.resize = function () {
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const scale = Math.min(window.innerWidth / logicalW, window.innerHeight / logicalH);
        canvas.style.width = Math.floor(logicalW * scale) + 'px';
        canvas.style.height = Math.floor(logicalH * scale) + 'px';
        canvas.width = Math.round(logicalW * scale * dpr);
        canvas.height = Math.round(logicalH * scale * dpr);
        state.dpr = dpr; state.scale = scale; state.ox = 0; state.oy = 0;
        state.winW = logicalW * scale; state.winH = logicalH * scale;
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
      if (IS_TIKTOK) {
        const mapPt = (touch) => ({
          x: (touch.clientX - view.ox) / view.scale,
          y: (touch.clientY - view.oy) / view.scale
        });
        if (typeof TT.onTouchStart === 'function') {
          TT.onTouchStart((e) => {
            if (e.touches && e.touches[0]) handlers.onDown(mapPt(e.touches[0]));
          });
        }
        if (typeof TT.onTouchEnd === 'function') {
          TT.onTouchEnd(() => handlers.onUp());
        }
        if (typeof TT.onTouchCancel === 'function') {
          TT.onTouchCancel(() => handlers.onUp());
        }
        return;
      }
      const cv = view.canvas;
      const mapPt = (e) => {
        const r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left) / view.scale, y: (e.clientY - r.top) / view.scale };
      };
      cv.addEventListener('pointerdown', (e) => handlers.onDown(mapPt(e)));
      cv.addEventListener('pointerup', () => handlers.onUp());
      cv.addEventListener('pointercancel', () => handlers.onUp());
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

    // Mandatory Rewarded Video Ads (creates a fresh ad instance each display,
    // checks canIUse, grants reward ONLY when res.isEnded === true)
    canUseRewardedAd() {
      return !!(TT && typeof TT.createRewardedVideoAd === 'function' &&
        (typeof TT.canIUse !== 'function' || TT.canIUse('createRewardedVideoAd')));
    },

    showRewardedAd(onReward, onCancel, onSimulate) {
      if (this.canUseRewardedAd()) {
        let ad;
        try {
          ad = TT.createRewardedVideoAd({ adUnitId: REWARDED_AD_UNIT_ID });
        } catch (e) {
          onCancel('Iklan belum tersedia');
          return;
        }
        const handleClose = (res) => {
          if (typeof ad.offClose === 'function') ad.offClose(handleClose);
          if (res && res.isEnded === true) onReward();
          else onCancel('Iklan ditutup sebelum selesai, hadiah tidak diberikan');
        };
        const handleErr = () => {
          if (typeof ad.offError === 'function') ad.offError(handleErr);
          onCancel('Iklan gagal dimuat, coba lagi nanti');
        };
        ad.onClose(handleClose);
        ad.onError(handleErr);
        ad.show().catch(() => onCancel('Iklan belum tersedia'));
        return;
      }
      // Browser preview fallback (simulated 3s ad)
      onSimulate(onReward, onCancel);
    },

    // Mandatory Revisit Rewards (required from Dec 14, 2026)
    // Deduplicated per rewardScene so returning to foreground never triggers duplicate grants/toasts
    checkRevisitReward(onGrant) {
      if (!TT || typeof TT.getRevisitMissionReward !== 'function') return;
      if (typeof TT.canIUse === 'function' && !TT.canIUse('getRevisitMissionReward')) return;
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
            onGrant(sceneKey);
            if (typeof TT.reportMissionRewardGranted === 'function' &&
              (typeof TT.canIUse !== 'function' || TT.canIUse('reportMissionRewardGranted'))) {
              TT.reportMissionRewardGranted();
            }
          }
        });
      } catch (e) {}
    },

    bindLifecycle(onHide, onShow) {
      if (IS_TIKTOK) {
        if (typeof TT.onHide === 'function') TT.onHide(onHide);
        if (typeof TT.onShow === 'function') TT.onShow(onShow);
      } else if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) onHide();
          else onShow();
        });
      }
    },

    vibrateShort() {
      try {
        if (IS_TIKTOK && typeof TT.vibrateShort === 'function') TT.vibrateShort();
        else if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(25);
      } catch (e) {}
    },

    // Lightweight audio synthesizer (safe no-op if native runtime has no AudioContext)
    _ac: null,
    _muted: false,
    initAudio() {
      if (this._ac) { if (this._ac.state === 'suspended' && !this._muted) this._ac.resume(); return; }
      try {
        const Ctor = g.AudioContext || g.webkitAudioContext;
        if (Ctor) this._ac = new Ctor();
      } catch (e) {}
    },
    setMuted(m) {
      this._muted = m;
      if (this._ac) { try { m ? this._ac.suspend() : this._ac.resume(); } catch (e) {} }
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

  g.SummonPlatform = Platform;
})(typeof globalThis !== 'undefined' ? globalThis : window);
