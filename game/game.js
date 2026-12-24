/* === src/platform.js === */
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


/* === src/data.js === */
/* =========================================================================
   SUMMON CLASH — Game Data
   Assets, Rarity, Allies, Enemies, Altar Luck, Draft Cards & Synergies,
   Stages/Biomes, Daily Rewards, and Gem Shop
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const ASSETS = {
    bg:            'assets/bg_battle.jpg',
    castle_player: 'assets/castle_player.png',
    castle_enemy:  'assets/castle_enemy.png',
    ally_cat:      'assets/ally_cat.png',
    ally_owl:      'assets/ally_owl.png',
    ally_fox:      'assets/ally_fox.png',
    ally_golem:    'assets/ally_golem.png',
    ally_dragon:   'assets/ally_dragon.png',
    ally_lion:     'assets/ally_lion.png',
    enemy_goblin:  'assets/enemy_goblin.png',
    enemy_skel:    'assets/enemy_skel.png',
    enemy_orc:     'assets/enemy_orc.png',
    enemy_boss:    'assets/enemy_boss.png'
  };

  // 4 Rarity tiers with vivid storybook colors
  const RARITY = [
    { id: 'common', name: 'UMUM',   col: '#3b9be8', dark: '#1d5fa8', light: '#87c9ff' },
    { id: 'rare',   name: 'LANGKA', col: '#43b85a', dark: '#257a36', light: '#86e89b' },
    { id: 'epic',   name: 'EPIK',   col: '#9654e8', dark: '#5e2ca3', light: '#caa1ff' },
    { id: 'mythic', name: 'MITOS',  col: '#f5b222', dark: '#b87606', light: '#ffe078' }
  ];

  // Star Evolution Multipliers (3-of-a-kind auto merge in battle)
  const STAR_MUL = { 1: 1.0, 2: 1.8, 3: 3.0 };
  const STAR_SCALE = { 1: 1.0, 2: 1.22, 3: 1.38 };

  // 6 Distinct Ally Units (all real illustrated PNG sprites!)
  const ALLIES = [
    {
      id: 'cat', img: 'ally_cat', name: 'Ksatria Kucing', role: 'Petarung Gesit',
      synergy: 'BAJA', flavor: 'Perisai jejak kaki yang tak kenal mundur di garis depan.',
      rarity: 0, hp: 46, dmg: 10, range: 26, spd: 52, cd: 0.85, size: 54, proj: null,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'owl', img: 'ally_owl', name: 'Pemanah Hantu', role: 'Penembak Cepat',
      synergy: 'HOKI', flavor: 'Matanya tajam menembus kabut, memburu celah paling berharga.',
      rarity: 0, hp: 32, dmg: 13, range: 132, spd: 44, cd: 1.0, size: 54, proj: 'arrow',
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'fox', img: 'ally_fox', name: 'Rubah Es', role: 'Penyihir Slow',
      synergy: 'ES', flavor: 'Tongkat kristalnya membekukan langkah musuh dalam sekejap.',
      rarity: 1, hp: 48, dmg: 17, range: 126, spd: 44, cd: 1.2, size: 56, proj: 'ice', splash: 42, slow: 1.8,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'golem', img: 'ally_golem', name: 'Golem Lumut', role: 'Tank Dorong',
      synergy: 'BAJA', flavor: 'Raksasa batu penjaga jembatan, mendorong balik gelombang musuh.',
      rarity: 1, hp: 145, dmg: 18, range: 28, spd: 34, cd: 1.25, size: 68, proj: null, knock: 14,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'dragon', img: 'ally_dragon', name: 'Naga Api', role: 'Semburan Area',
      synergy: 'API', flavor: 'Semburan bara hangatnya menyapu barisan goblin tanpa ampun.',
      rarity: 2, hp: 135, dmg: 38, range: 112, spd: 48, cd: 1.15, size: 70, proj: 'fire', splash: 54,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'lion', img: 'ally_lion', name: 'Raja Singa', role: 'Pahlawan Mitos',
      synergy: 'API', flavor: 'Penguasa pedang surya yang raungannya memicu semangat pasukan.',
      rarity: 3, hp: 310, dmg: 68, range: 36, spd: 46, cd: 0.92, size: 80, proj: null, splash: 62, knock: 18,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    }
  ];

  // 4 Distinct Enemy Types with Codex Lore & Boss Telegraph/Phase Info
  const ENEMIES = {
    goblin: {
      id: 'goblin', img: 'enemy_goblin', name: 'Goblin', role: 'Penyerbu Cepat',
      lore: 'Pencuri berkulit ungu yang senang menyerbu beramai-ramai membawa pentungan paku.',
      hp: 58, dmg: 12, range: 24, spd: 50, cd: 0.92, size: 50, gold: 5, proj: null
    },
    skel: {
      id: 'skel', img: 'enemy_skel', name: 'Pemanah Tulang', role: 'Penembak Jauh',
      lore: 'Pemanah bayangan yang menembakkan panah ungu dari balik barisan monster.',
      hp: 44, dmg: 16, range: 126, spd: 42, cd: 1.1, size: 54, gold: 8, proj: 'dark'
    },
    orc: {
      id: 'orc', img: 'enemy_orc', name: 'Orc Baja', role: 'Pendobrak Berat',
      lore: 'Petarung berzirah merah berduri dengan kapak kembar pemecah perisai.',
      hp: 195, dmg: 28, range: 28, spd: 36, cd: 1.1, size: 68, gold: 15, proj: null
    },
    boss: {
      id: 'boss', img: 'enemy_boss', name: 'Raja Iblis', role: 'Bos Akhir',
      lore: 'Penguasa Takhta Iblis bertanduk dengan pedang magma. Setiap tebasan ketiganya meledakkan area depan!',
      hp: 780, dmg: 52, range: 36, spd: 30, cd: 1.05, size: 88, gold: 60, proj: null, splash: 48, boss: true,
      telegraph: {
        every: 3,
        windup: 0.8,
        radius: 68,
        dmgMul: 1.65,
        label: 'Tebasan Magma!'
      },
      phases: [
        { hpPct: 0.66, burstGold: 25, label: 'Fase Murka' },
        { hpPct: 0.33, burstGold: 40, label: 'Amukan Iblis' }
      ]
    }
  };

  // Altar Level (in-run upgrade) -> [Common%, Rare%, Epic%, Mythic%] + upgrade cost
  const ALTAR_TIERS = [
    { lv: 1, cost: 8,  odds: [68, 25, 6,  1] },
    { lv: 2, cost: 13, odds: [48, 34, 14, 4] },
    { lv: 3, cost: 19, odds: [30, 36, 24, 10] },
    { lv: 4, cost: 26, odds: [16, 32, 33, 19] },
    { lv: 5, cost: 0,  odds: [6,  24, 40, 30] }
  ];

  // Synergy Table (2-of-a-kind bonuses activated by Draft Cards)
  const SYNERGIES = {
    API: {
      id: 'API', name: 'API', count: 2, col: '#e85a2a', bg: '#fce4d6', icon: 'fire',
      short: '+15% Crit & Bara Bakar',
      desc: '2+ kartu API: +15% Peluang Crit & serangan memicu percikan api ekstra.',
      apply: (b) => { b.buff.crit += 0.15; b.buff.burn = (b.buff.burn || 0) + 1; }
    },
    ES: {
      id: 'ES', name: 'ES', count: 2, col: '#3b9be8', bg: '#d9efff', icon: 'ice',
      short: '+20% Slow & +15% Mana',
      desc: '2+ kartu ES: musuh melambat lebih dalam & isi Mana lebih cepat.',
      apply: (b) => { b.buff.slow = Math.min(0.60, b.buff.slow + 0.20); b.buff.mana += 0.15; }
    },
    HOKI: {
      id: 'HOKI', name: 'HOKI', count: 2, col: '#f5b222', bg: '#fff2cc', icon: 'clover',
      short: '+1 Pity & +25% Emas',
      desc: '2+ kartu HOKI: Bintang Hoki terisi lebih cepat & bonus Emas berlimpah.',
      apply: (b) => { b.buff.luck += 8; b.buff.gold += 0.25; b.buff.pityBoost = (b.buff.pityBoost || 0) + 1; }
    },
    BAJA: {
      id: 'BAJA', name: 'BAJA', count: 2, col: '#43b85a', bg: '#dcf7e1', icon: 'shield',
      short: '+20% HP & Perbaikan Kastil',
      desc: '2+ kartu BAJA: pasukan lebih tebal & kastil pulih berkala.',
      apply: (b) => { b.buff.hp += 0.20; b.buff.regenCastle = (b.buff.regenCastle || 0) + 1; }
    }
  };

  // 12 Roguelike Wave Draft Cards (3 per synergy: API, ES, HOKI, BAJA)
  const DRAFT_CARDS = [
    // API (3)
    { id: 'atk',     synergy: 'API',  name: 'Tebasan Api',      desc: '+35% Serangan semua pasukan',    rarity: 1, apply: (b) => { b.buff.atk += 0.35; } },
    { id: 'crit',    synergy: 'API',  name: 'Pukulan Kritis',   desc: '+16% peluang Crit (Damage x2)',  rarity: 1, apply: (b) => { b.buff.crit += 0.16; } },
    { id: 'rage',    synergy: 'API',  name: 'Amukan Naga',      desc: '+22% Kec. Serang & +20% Rage',   rarity: 2, apply: (b) => { b.buff.atkSpd = (b.buff.atkSpd || 0) + 0.22; b.ult = Math.min(100, (b.ult || 0) + 20); } },
    // ES (3)
    { id: 'frost',   synergy: 'ES',   name: 'Aura Beku',        desc: 'Musuh 30% lebih lambat',         rarity: 0, apply: (b) => { b.buff.slow = Math.min(0.55, b.buff.slow + 0.30); } },
    { id: 'mana',    synergy: 'ES',   name: 'Mata Air Mana',    desc: '+30% kecepatan isi Mana',        rarity: 1, apply: (b) => { b.buff.mana += 0.30; } },
    { id: 'glacier', synergy: 'ES',   name: 'Badai Kristal',    desc: '+40% isi Rage & +15% Mana',      rarity: 2, apply: (b) => { b.ult = Math.min(100, (b.ult || 0) + 40); b.buff.mana += 0.15; } },
    // HOKI (3)
    { id: 'twin',    synergy: 'HOKI', name: 'Summon Kembar',    desc: '+25% peluang keluar 2 pasukan',  rarity: 2, apply: (b) => { b.buff.twin += 0.25; } },
    { id: 'luck',    synergy: 'HOKI', name: 'Hoki Dewa',        desc: '+12% peluang Epik & Mitos',      rarity: 2, apply: (b) => { b.buff.luck += 12; } },
    { id: 'greed',   synergy: 'HOKI', name: 'Hujan Emas',       desc: '+45% Emas dari semua musuh',     rarity: 0, apply: (b) => { b.buff.gold += 0.45; } },
    // BAJA (3)
    { id: 'hp',      synergy: 'BAJA', name: 'Baja Kristal',     desc: '+40% HP semua pasukan',          rarity: 1, apply: (b) => { b.buff.hp += 0.40; } },
    { id: 'heal',    synergy: 'BAJA', name: 'Perisai Kastil',   desc: 'Pulihkan 40% HP Kastil',         rarity: 0, apply: (b) => { b.pHp = Math.min(b.pMax, b.pHp + b.pMax * 0.40); } },
    { id: 'thorns',  synergy: 'BAJA', name: 'Benteng Kokoh',    desc: '+25% HP Kastil Maks & +20% HP',  rarity: 1, apply: (b) => { b.pMax = Math.round(b.pMax * 1.25); b.pHp = Math.min(b.pMax, b.pHp + Math.round(b.pMax * 0.25)); b.buff.hp += 0.20; } }
  ];

  // 5 Stages with distinct biome accent tint, recommended power & star reward gems
  const STAGES = [
    {
      name: 'Jembatan Zamrud', biome: 'Padang Pagi',
      eHp: 1400, mul: 1.32, reward: 85, gems: 15, starGems: [5, 5, 8], recPow: 1.0,
      tint: 'rgba(110, 220, 120, 0.08)', accent: '#43b85a', sky: '#7fd0f5'
    },
    {
      name: 'Lembah Goblin', biome: 'Senja Jingga',
      eHp: 2800, mul: 2.35, reward: 185, gems: 20, starGems: [6, 6, 10], recPow: 1.5,
      tint: 'rgba(245, 165, 50, 0.14)', accent: '#e88b26', sky: '#e8a85e'
    },
    {
      name: 'Benteng Tengkorak', biome: 'Kabut Ungu',
      eHp: 5600, mul: 4.1, reward: 390, gems: 25, starGems: [8, 8, 12], recPow: 2.3,
      tint: 'rgba(120, 75, 195, 0.18)', accent: '#8c52e8', sky: '#7a5fa8'
    },
    {
      name: 'Gerbang Orc', biome: 'Ngarai Bara',
      eHp: 11200, mul: 7.0, reward: 840, gems: 35, starGems: [10, 10, 15], recPow: 3.5,
      tint: 'rgba(215, 70, 50, 0.17)', accent: '#dc443a', sky: '#c45b4a'
    },
    {
      name: 'Takhta Iblis', biome: 'Gerhana Merah',
      eHp: 22000, mul: 11.5, reward: 1700, gems: 50, starGems: [12, 12, 20], recPow: 5.2,
      tint: 'rgba(140, 24, 38, 0.24)', accent: '#a31f24', sky: '#5c2330'
    }
  ];

  // 7-Day Daily Login Rewards
  const DAILY_REWARDS = [
    { day: 1, gold: 60,   gems: 5,  label: 'Hari 1' },
    { day: 2, gold: 100,  gems: 8,  label: 'Hari 2' },
    { day: 3, gold: 150,  gems: 10, label: 'Hari 3' },
    { day: 4, gold: 220,  gems: 12, label: 'Hari 4' },
    { day: 5, gold: 300,  gems: 15, label: 'Hari 5' },
    { day: 6, gold: 420,  gems: 20, label: 'Hari 6' },
    { day: 7, gold: 700,  gems: 35, label: 'HARI 7!' }
  ];

  // Gem Shop (rewarding sinks for S.gems)
  const GEM_SHOP = [
    {
      id: 'lucky_chest', name: 'Peti Hoki', cost: 30, icon: 'gift', color: 'gold',
      desc: 'Level pasukan acak +1 & +120 Emas',
      type: 'chest', goldMin: 100, goldMax: 180, unitLevels: 1
    },
    {
      id: 'gold_pouch', name: 'Kantong Emas', cost: 20, icon: 'coin', color: 'green',
      desc: 'Langsung dapat +260 Emas',
      type: 'gold', gold: 260
    },
    {
      id: 'mana_boost', name: 'Eliksir Mana', cost: 25, icon: 'mana', color: 'blue',
      desc: 'Upgrade Permanen Mata Air Mana +1',
      type: 'upgrade', upKey: 'mana'
    },
    {
      id: 'mythic_relic', name: 'Peti Mitos', cost: 65, icon: 'crown', color: 'purple',
      desc: 'Naga/Singa +1 Lv & +350 Emas',
      type: 'mythic_chest', gold: 350, pool: ['dragon', 'lion', 'golem', 'fox']
    }
  ];

  function getStageWaves(stageIdx) {
    const idx = Math.max(0, Math.min(STAGES.length - 1, stageIdx || 0));
    const m = STAGES[idx].mul;
    return [
      { id: 1, enemies: ['goblin', 'goblin', 'goblin', 'skel'], gap: 1.25, mul: m },
      { id: 2, enemies: ['goblin', 'skel', 'goblin', 'orc', 'skel', 'goblin'], gap: 1.05, mul: m },
      { id: 3, enemies: ['orc', 'goblin', 'skel', 'orc', 'skel', 'goblin', 'orc'], gap: 0.9, mul: m },
      { id: 4, enemies: ['orc', 'skel', 'orc', 'orc', 'skel', 'orc', 'skel', 'goblin'], gap: 0.8, mul: m },
      { id: 5, enemies: ['boss', 'orc', 'orc', 'skel', 'orc', 'skel', 'goblin', 'goblin'], gap: 0.72, mul: m, isBoss: true }
    ];
  }

  g.SummonData = {
    ASSETS,
    RARITY,
    STAR_MUL,
    STAR_SCALE,
    ALLIES,
    ENEMIES,
    ALTAR_TIERS,
    SYNERGIES,
    DRAFT_CARDS,
    ROGUE_CARDS: DRAFT_CARDS, // backwards-compatibility alias
    STAGES,
    DAILY_REWARDS,
    GEM_SHOP,
    getStageWaves
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* === src/state.js === */
/* =========================================================================
   SUMMON CLASH — State, Constants, Palette, Save/Migration & Economy Formulas
   Pure JS, Zero DOM Dependencies
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;
  const Plat = g.SummonPlatform || null;

  // Logical Viewport & Lane Geometry (fixed castle X to stop edge clipping!)
  const W = 405;
  const H = 740;
  const LANE_Y = 358;
  const P_CASTLE_X = 58;
  const E_CASTLE_X = 347;

  // Typography & Ink Outline Anchor
  const INK = '#241810';
  const FONT = '"Trebuchet MS","Nunito","Segoe UI",system-ui,-apple-system,sans-serif';

  // Hand-Illustrated Storybook Palette (matches assets/ — zero neon/glassmorphism)
  const PAL = {
    // Flat semantic tokens
    ink:      '#241810',
    parch:    '#F6E9C9',
    parchL:   '#FBF3DF',
    parchD:   '#E9D3A3',
    card:     '#FBF3DF',
    wood:     '#6B4426',
    woodD:    '#472B17',
    woodL:    '#8A5A36',
    text:     '#241810',
    mute:     '#786048',
    sunGold:  '#F5B222',
    manaBlue: '#3B9BE8',
    emerald:  '#43B85A',
    crimson:  '#DC443A',
    // 3D button ramp arrays: [face, darkLip/shadow, topHighlight]
    gold:     ['#F5B222', '#B87606', '#FFE078'],
    blue:     ['#3B9BE8', '#1D5FA8', '#87C9FF'],
    green:    ['#43B85A', '#257A36', '#86E89B'],
    red:      ['#DC443A', '#8F201A', '#FF8A80'],
    purple:   ['#9654E8', '#5E2CA3', '#CAA1FF'],
    gray:     ['#8C7E70', '#5E5348', '#B5A89A']
  };

  // ===================== Persistent Save (v2 + auto-migrate v1) =====================
  const SKEY = 'summonClash_save_v2';
  const SKEY_V1 = 'summonClash_save_v1';

  const DEFAULT_UPGRADES = { mana: 0, luck: 0, atk: 0, hp: 0 };
  const DEFAULT_UNITS = { cat: 1, owl: 1, fox: 1, golem: 1, dragon: 1, lion: 1 };
  const DEFAULT_STARS = { cat: 1, owl: 1, fox: 1, golem: 1, dragon: 1, lion: 1 };
  const DEFAULT_SETTINGS = { sfx: true, bgm: true, haptics: true };
  const DEFAULT_DAILY = { day: 0, lastClaim: '' };

  function freshSave() {
    return {
      gold: 0,
      gems: 10,
      stage: 0,
      bestStage: 0,
      stageStars: [0, 0, 0, 0, 0],
      upgrades: Object.assign({}, DEFAULT_UPGRADES),
      units: Object.assign({}, DEFAULT_UNITS),
      unitStars: Object.assign({}, DEFAULT_STARS),
      settings: Object.assign({}, DEFAULT_SETTINGS),
      ftueDone: false,
      daily: Object.assign({}, DEFAULT_DAILY),
      stats: {
        wins: 0,
        totalSummons: 0,
        bestCombo: 0,
        mythicPulled: 0,
        seenUnits: { cat: 1 },
        seenEnemies: { goblin: 1 }
      },
      last: Date.now()
    };
  }

  function sanitizeSave(raw) {
    const base = freshSave();
    if (!raw || typeof raw !== 'object') return base;
    const out = Object.assign({}, base, raw);

    // Ensure numeric safety
    out.gold = Math.max(0, Math.floor(Number(raw.gold) || 0));
    out.gems = Math.max(0, Math.floor(Number(raw.gems) || 0));
    out.stage = Math.max(0, Math.min(4, Math.floor(Number(raw.stage) || 0)));
    out.bestStage = Math.max(0, Math.min(4, Math.floor(Number(raw.bestStage != null ? raw.bestStage : (raw.maxStage || 0)))));
    out.ftueDone = Boolean(raw.ftueDone);

    // stageStars array of length 5
    const stars = Array.isArray(raw.stageStars) ? raw.stageStars.slice(0, 5) : [0, 0, 0, 0, 0];
    while (stars.length < 5) stars.push(0);
    out.stageStars = stars.map((v) => Math.max(0, Math.min(3, Math.floor(Number(v) || 0))));

    // upgrades (support v1 `up`)
    out.upgrades = Object.assign({}, DEFAULT_UPGRADES, raw.up || {}, raw.upgrades || {});
    // units (support v1 `unitLv`)
    out.units = Object.assign({}, DEFAULT_UNITS, raw.unitLv || {}, raw.units || {});
    out.unitStars = Object.assign({}, DEFAULT_STARS, raw.unitStars || {});
    out.settings = Object.assign({}, DEFAULT_SETTINGS, raw.settings || {});
    out.daily = Object.assign({}, DEFAULT_DAILY, raw.daily || {});

    const rawStats = raw.stats || {};
    out.stats = {
      wins: Math.max(0, Math.floor(Number(rawStats.wins != null ? rawStats.wins : (raw.wins || 0)))),
      totalSummons: Math.max(0, Math.floor(Number(rawStats.totalSummons) || 0)),
      bestCombo: Math.max(0, Math.floor(Number(rawStats.bestCombo) || 0)),
      mythicPulled: Math.max(0, Math.floor(Number(rawStats.mythicPulled) || 0)),
      seenUnits: Object.assign({ cat: 1 }, rawStats.seenUnits || {}),
      seenEnemies: Object.assign({ goblin: 1 }, rawStats.seenEnemies || {})
    };

    // Strip legacy keys after migration
    delete out.up;
    delete out.unitLv;
    delete out.maxStage;
    delete out.runs;
    delete out.wins;
    delete out.speedRuns;
    out.last = Number(raw.last) || Date.now();
    return out;
  }

  function readStorage(key) {
    try {
      if (Plat && typeof Plat.readStorage === 'function') return Plat.readStorage(key);
    } catch (_) {}
    return null;
  }

  function writeStorage(key, val) {
    try {
      if (Plat && typeof Plat.writeStorage === 'function') return Plat.writeStorage(key, val);
    } catch (_) {}
    return false;
  }

  function load() {
    const v2 = readStorage(SKEY);
    if (v2 && typeof v2 === 'object') {
      return sanitizeSave(v2);
    }
    const v1 = readStorage(SKEY_V1);
    if (v1 && typeof v1 === 'object') {
      const migrated = sanitizeSave(v1);
      // Returning v1 players already know basic combat
      if ((v1.runs || 0) > 0 || (v1.wins || 0) > 0) migrated.ftueDone = true;
      writeStorage(SKEY, migrated);
      return migrated;
    }
    return freshSave();
  }

  let S = load();

  function save() {
    S.last = Date.now();
    writeStorage(SKEY, S);
  }

  function resetSave() {
    S = freshSave();
    save();
    return S;
  }

  // ===================== Economy & Stat Formulas =====================
  function manaRateBase() {
    return 0.72 + (S.upgrades.mana || 0) * 0.15;
  }

  function luckBonus() {
    return (S.upgrades.luck || 0) * 3;
  }

  function globalPow() {
    return 1 + (S.upgrades.atk || 0) * 0.18;
  }

  function castleMaxHp(stageOverride) {
    const st = stageOverride != null ? stageOverride : S.stage;
    return Math.round(130 + (S.upgrades.hp || 0) * 60 + st * 90);
  }

  function upCost(k) {
    const base = { mana: 24, luck: 32, atk: 28, hp: 22 }[k] || 25;
    return Math.round(base * Math.pow(1.42, S.upgrades[k] || 0));
  }

  function unitUpCost(u) {
    const lv = (S.units && S.units[u.id]) || 1;
    const rarMul = [1, 1.5, 2.4, 4.0][u.rarity || 0] || 1;
    return Math.round(30 * rarMul * Math.pow(1.48, lv - 1));
  }

  function unitPow(u, starOverride) {
    const lv = (S.units && S.units[u.id]) || 1;
    const star = starOverride != null ? starOverride : 1;
    const starMul = (u.starMul && u.starMul[star]) || (star === 3 ? 3.0 : (star === 2 ? 1.8 : 1.0));
    return Math.pow(1.16, lv - 1) * globalPow() * starMul;
  }

  function fmt(n) {
    const num = Math.floor(Number(n) || 0);
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 10000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(num);
  }

  // ===================== Shared Mutable Runtime State =====================
  const RT = {
    view: null,
    ctx: null,
    IMG: {},
    screen: 'menu', // 'menu' | 'battle' | 'castle' | 'roster' | 'codex' | 'perks'
    T: 0,
    btns: [],
    toast: null,
    adSim: null,
    paused: false,
    hidden: false,
    welcome: null,
    holdSummon: false,
    settingsOpen: false,
    dailyOpen: false,
    codexTab: 'allies',
    B: null,
    diorama: null
  };

  g.SummonState = {
    W,
    H,
    LANE_Y,
    P_CASTLE_X,
    E_CASTLE_X,
    INK,
    FONT,
    PAL,
    SKEY,
    SKEY_V1,
    get S() { return S; },
    set S(v) { S = sanitizeSave(v); },
    freshSave,
    load,
    save,
    resetSave,
    manaRateBase,
    luckBonus,
    globalPow,
    castleMaxHp,
    upCost,
    unitUpCost,
    unitPow,
    fmt,
    RT
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* === src/audio.js === */
/* =========================================================================
   SUMMON CLASH — Real MP3 Audio Engine (Dual Runtime)
   - TikTok Mini Games Native Runtime: SummonPlatform.createInnerAudioContext
   - Browser / Cloudflare Pages: Pooled HTMLAudioElement (globalThis.Audio)
   Zero unguarded document./window. references. Zero autoplay errors.
   Global: SummonAudio
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const BGM_SRC = 'assets/audio/bgm_adventure.mp3';
  const BGM_VOL_WEB = 0.28;
  const BGM_VOL_TT = 0.30;

  // SFX catalog: src, base volume, pool size (overlap), throttle ms
  const SFX_DEF = {
    click:         { src: 'assets/audio/sfx_click.mp3',         vol: 0.55, pool: 2, throttle: 30 },
    card:          { src: 'assets/audio/sfx_card.mp3',          vol: 0.58, pool: 2, throttle: 40 },
    summon_common: { src: 'assets/audio/sfx_summon_common.mp3', vol: 0.65, pool: 2, throttle: 50 },
    summon_rare:   { src: 'assets/audio/sfx_summon_rare.mp3',   vol: 0.72, pool: 2, throttle: 60 },
    summon_epic:   { src: 'assets/audio/sfx_summon_epic.mp3',   vol: 0.78, pool: 2, throttle: 80 },
    summon_mythic: { src: 'assets/audio/sfx_summon_mythic.mp3', vol: 0.88, pool: 1, throttle: 150 },
    hit:           { src: 'assets/audio/sfx_hit.mp3',           vol: 0.38, pool: 3, throttle: 50 },
    crit:          { src: 'assets/audio/sfx_crit.mp3',          vol: 0.56, pool: 2, throttle: 60 },
    slash:         { src: 'assets/audio/sfx_slash.mp3',         vol: 0.42, pool: 3, throttle: 60 },
    arrow:         { src: 'assets/audio/sfx_arrow.mp3',         vol: 0.40, pool: 2, throttle: 70 },
    fire:          { src: 'assets/audio/sfx_fire.mp3',          vol: 0.48, pool: 2, throttle: 85 },
    ice:           { src: 'assets/audio/sfx_ice.mp3',           vol: 0.46, pool: 2, throttle: 85 },
    coin:          { src: 'assets/audio/sfx_coin.mp3',          vol: 0.42, pool: 3, throttle: 45 },
    gem:           { src: 'assets/audio/sfx_gem.mp3',           vol: 0.64, pool: 2, throttle: 60 },
    altar:         { src: 'assets/audio/sfx_altar.mp3',         vol: 0.72, pool: 1, throttle: 100 },
    evolve:        { src: 'assets/audio/sfx_evolve.mp3',        vol: 0.80, pool: 1, throttle: 120 },
    fever:         { src: 'assets/audio/sfx_fever.mp3',         vol: 0.82, pool: 1, throttle: 200 },
    boss:          { src: 'assets/audio/sfx_boss.mp3',          vol: 0.84, pool: 1, throttle: 300 },
    victory:       { src: 'assets/audio/sfx_victory.mp3',       vol: 0.82, pool: 1, throttle: 300 },
    defeat:        { src: 'assets/audio/sfx_defeat.mp3',        vol: 0.76, pool: 1, throttle: 300 }
  };

  function _clamp01(n) {
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function _hasWebAudioCtor() {
    return typeof g.Audio === 'function';
  }

  function _isTikTok() {
    return !!(g.SummonPlatform && g.SummonPlatform.isTikTok);
  }

  function _createCtx(src, loop, volume) {
    if (_isTikTok()) {
      const plat = g.SummonPlatform;
      if (!plat || typeof plat.createInnerAudioContext !== 'function') return null;
      const ctx = plat.createInnerAudioContext(src);
      if (!ctx) return null;
      try {
        ctx.loop = !!loop;
        ctx.volume = _clamp01(volume);
        if (typeof ctx.onError === 'function') {
          ctx.onError(() => {});
        }
      } catch (e) {}
      return { kind: 'tt', el: ctx };
    }
    if (_hasWebAudioCtor()) {
      try {
        const el = new g.Audio(src);
        el.loop = !!loop;
        el.volume = _clamp01(volume);
        el.preload = 'auto';
        return { kind: 'web', el };
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  const AudioEngine = {
    _bgm: null,
    _bgmWanted: false,
    _bgmPlaying: false,
    _pools: {},
    _poolIdx: {},
    _lastPlay: {},
    _hidden: false,
    _unlocked: false,

    _getSettings() {
      const st = g.SummonState && g.SummonState.S && g.SummonState.S.settings;
      return {
        sfx: st ? st.sfx !== false : true,
        bgm: st ? st.bgm !== false : true
      };
    },

    _bgmVol() {
      return _isTikTok() ? BGM_VOL_TT : BGM_VOL_WEB;
    },

    _ensureBgm() {
      if (this._bgm) return this._bgm;
      this._bgm = _createCtx(BGM_SRC, true, this._bgmVol());
      return this._bgm;
    },

    _ensurePool(name) {
      if (this._pools[name]) return this._pools[name];
      const def = SFX_DEF[name];
      if (!def) return null;
      const pool = [];
      for (let i = 0; i < def.pool; i++) {
        const item = _createCtx(def.src, false, def.vol);
        if (item) pool.push(item);
      }
      this._pools[name] = pool;
      this._poolIdx[name] = 0;
      return pool;
    },

    _playBgmEl() {
      if (!this._unlocked || this._hidden || !this._getSettings().bgm) return;
      const bgm = this._ensureBgm();
      if (!bgm || !bgm.el) return;
      try {
        bgm.el.volume = this._bgmVol();
        bgm.el.loop = true;
        const p = bgm.el.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            this._bgmPlaying = false;
          });
        }
        this._bgmPlaying = true;
      } catch (e) {
        this._bgmPlaying = false;
      }
    },

    _pauseBgmEl() {
      if (!this._bgm || !this._bgm.el) {
        this._bgmPlaying = false;
        return;
      }
      try {
        if (typeof this._bgm.el.pause === 'function') {
          this._bgm.el.pause();
        }
      } catch (e) {}
      this._bgmPlaying = false;
    },

    _throttle(name, minMs) {
      if (!minMs) return true;
      const now = Date.now();
      const prev = this._lastPlay[name] || 0;
      if (now - prev < minMs) return false;
      this._lastPlay[name] = now;
      return true;
    },

    // ===================== Public API =====================
    unlock() {
      if (this._unlocked) {
        if (!this._hidden && this._bgmWanted && !this._bgmPlaying && this._getSettings().bgm) {
          this._playBgmEl();
        }
        return;
      }
      this._unlocked = true;

      // Also wake legacy WebAudio context on platform if present
      try {
        if (g.SummonPlatform && typeof g.SummonPlatform.initAudio === 'function') {
          g.SummonPlatform.initAudio();
        }
      } catch (e) {}

      // Pre-warm BGM instance (only starts playing if enabled & wanted)
      this._ensureBgm();
      this.syncSettings();

      if (this._bgmWanted && !this._hidden && this._getSettings().bgm) {
        this._playBgmEl();
      }
    },

    setHidden(hidden) {
      this._hidden = !!hidden;
      if (this._hidden) {
        this._pauseBgmEl();
      } else {
        this.syncSettings();
      }
    },

    syncSettings() {
      const st = this._getSettings();
      if (this._hidden || !st.bgm || !this._bgmWanted) {
        this._pauseBgmEl();
      } else if (this._unlocked && !this._bgmPlaying) {
        this._playBgmEl();
      } else if (this._bgm && this._bgm.el) {
        try { this._bgm.el.volume = this._bgmVol(); } catch (e) {}
      }
    },

    startBgm() {
      this._bgmWanted = true;
      if (!this._unlocked || this._hidden || !this._getSettings().bgm) return;
      if (!this._bgmPlaying) {
        this._playBgmEl();
      }
    },

    stopBgm() {
      this._bgmWanted = false;
      this._pauseBgmEl();
    },

    play(name, opt) {
      if (!this._unlocked || this._hidden) return;
      if (!this._getSettings().sfx) return;

      const def = SFX_DEF[name];
      if (!def) return;
      if (!this._throttle(name, def.throttle)) return;

      const pool = this._ensurePool(name);
      if (!pool || pool.length === 0) return;

      const idx = this._poolIdx[name] % pool.length;
      this._poolIdx[name] = idx + 1;
      const item = pool[idx];
      if (!item || !item.el) return;

      const volScale = opt && typeof opt.vol === 'number' ? opt.vol : 1;
      const vol = _clamp01(def.vol * volScale);
      const pitch = opt && typeof opt.pitch === 'number' ? opt.pitch : 1;

      try {
        item.el.volume = vol;
        if (item.kind === 'tt') {
          if (typeof item.el.seek === 'function') {
            try { item.el.seek(0); } catch (e) {}
          }
          if (typeof item.el.stop === 'function' && item.el.paused === false) {
            try { item.el.stop(); } catch (e) {}
          }
          item.el.play();
        } else {
          try {
            if (item.el.currentTime > 0) item.el.currentTime = 0;
          } catch (e) {}
          if (pitch !== 1 && pitch >= 0.5 && pitch <= 2) {
            try { item.el.playbackRate = pitch; } catch (e) {}
          } else {
            try { item.el.playbackRate = 1; } catch (e) {}
          }
          const p = item.el.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (e) {}
    }
  };

  g.SummonAudio = AudioEngine;
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* === src/fx.js === */
/* =========================================================================
   SUMMON CLASH — Juice, Particles, Banners & HitStop FX Manager
   Pure Canvas 2D + JS (Zero DOM dependencies)
   Global: SummonFX
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const MAX_FX = 160;
  const MAX_FLOATS = 32;
  const MAX_CONFETTI = 110;
  const CONFETTI_COLORS = ['#F5B222', '#FF6B57', '#3B9BE8', '#43B85A', '#C27DFF', '#FFE078', '#FFF7E8'];

  function _W() { return (g.SummonState && g.SummonState.W) || 405; }
  function _H() { return (g.SummonState && g.SummonState.H) || 740; }
  function _INK() { return (g.SummonState && g.SummonState.INK) || '#241810'; }
  function _FONT() { return (g.SummonState && g.SummonState.FONT) || '"Trebuchet MS","Nunito","Segoe UI",system-ui,sans-serif'; }

  function _rrect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function _outlined(ctx, text, x, y, size, color, lw) {
    ctx.font = `900 ${size}px ${_FONT()}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw || 3.6;
    ctx.strokeStyle = _INK();
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(text, x, y);
  }

  function _drawCoin(ctx, x, y, r) {
    const ink = _INK();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#F5B222'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = ink; ctx.stroke();

    ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE078'; ctx.fill();

    // Small star/shine glint
    ctx.fillStyle = '#A86800';
    ctx.fillRect(x - r * 0.14, y - r * 0.36, r * 0.28, r * 0.72);
  }

  function _drawGem(ctx, x, y, r) {
    const ink = _INK();
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.1);
    ctx.lineTo(x + r * 0.85, y - r * 0.15);
    ctx.lineTo(x, y + r * 1.05);
    ctx.lineTo(x - r * 0.85, y - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#38C8FF'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = ink; ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.65);
    ctx.lineTo(x + r * 0.38, y - r * 0.15);
    ctx.lineTo(x, y + r * 0.45);
    ctx.lineTo(x - r * 0.38, y - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#C9F2FF'; ctx.fill();
  }

  const FX = {
    fx: [],
    floats: [],
    banners: [],
    coinsFx: [],
    confetti: [],
    _toast: null,
    shakeAmount: 0,
    hitStop: 0,

    reset() {
      this.fx = [];
      this.floats = [];
      this.banners = [];
      this.coinsFx = [];
      this.confetti = [];
      this._toast = null;
      this.shakeAmount = 0;
      this.hitStop = 0;
    },

    isFrozen() {
      return this.hitStop > 0;
    },

    getShakeOffset() {
      if (this.shakeAmount <= 0.1) return { x: 0, y: 0 };
      return {
        x: (Math.random() - 0.5) * this.shakeAmount,
        y: (Math.random() - 0.5) * this.shakeAmount
      };
    },

    shake(amount) {
      const a = Math.max(0, Number(amount) || 0);
      this.shakeAmount = Math.min(20, Math.max(this.shakeAmount, a));
    },

    freeze(sec) {
      const s = Math.max(0, Math.min(0.35, Number(sec) || 0));
      this.hitStop = Math.max(this.hitStop, s);
    },

    toast(msg, color) {
      if (!msg) return;
      this._toast = {
        txt: String(msg),
        color: color || '#FFE078',
        t: 2.3,
        max: 2.3
      };
    },

    floatTxt(x, y, text, color, size, isCrit) {
      if (this.floats.length >= MAX_FLOATS) {
        this.floats.shift();
      }
      const crit = !!isCrit;
      this.floats.push({
        x: x + (Math.random() - 0.5) * 8,
        y,
        vy: crit ? -46 : -30,
        t: String(text),
        col: color || (crit ? '#FFE078' : '#FFFFFF'),
        size: size || (crit ? 18 : 13.5),
        life: crit ? 0.95 : 0.78,
        max: crit ? 0.95 : 0.78,
        crit
      });
    },

    burst(x, y, color, count, speed) {
      const n = Math.max(1, Math.min(36, count || 8));
      const sp = speed || 95;
      const col = color || '#FFE078';
      for (let i = 0; i < n; i++) {
        if (this.fx.length >= MAX_FX) this.fx.shift();
        const a = Math.random() * Math.PI * 2;
        const s = 22 + Math.random() * sp;
        const dur = 0.34 + Math.random() * 0.24;
        this.fx.push({
          type: 'p',
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 30,
          g: 230,
          t: dur,
          max: dur,
          col,
          r: 2.4 + Math.random() * 2.6
        });
      }
    },

    ring(x, y, color, rMax, lw) {
      if (this.fx.length >= MAX_FX) this.fx.shift();
      this.fx.push({
        type: 'ring',
        x, y,
        r: 6,
        maxR: rMax || 42,
        lw: lw || 3.4,
        t: 0.32,
        max: 0.32,
        col: color || '#FFE078'
      });
    },

    slash(x, y, dir, color) {
      if (this.fx.length >= MAX_FX) this.fx.shift();
      this.fx.push({
        type: 'slash',
        x, y,
        dir: dir === -1 ? -1 : 1,
        r: 24,
        t: 0.2,
        max: 0.2,
        col: color || '#FFF4CC'
      });
    },

    pillar(x, y, color, label) {
      if (this.fx.length >= MAX_FX) this.fx.shift();
      this.fx.push({
        type: 'pillar',
        x, y,
        col: color || '#F5B222',
        label: label || '',
        t: 0.85,
        max: 0.85
      });
    },

    lightning(x, y) {
      if (this.fx.length >= MAX_FX) this.fx.shift();
      const segs = [];
      const topY = 30;
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        const jx = (i === 0 || i === steps) ? 0 : (Math.random() - 0.5) * 30;
        segs.push({ x: x + jx, y: topY + (y - topY) * k });
      }
      this.fx.push({
        type: 'bolt',
        x, y,
        segs,
        t: 0.28,
        max: 0.28
      });
      this.ring(x, y, '#FFE078', 36, 3);
      this.burst(x, y, '#FFE078', 8, 120);
    },

    confettiBurst(cx, cy, count) {
      const n = Math.max(4, Math.min(70, count || 28));
      const baseX = cx !== undefined ? cx : _W() / 2;
      const baseY = cy !== undefined ? cy : _H() * 0.32;
      for (let i = 0; i < n; i++) {
        if (this.confetti.length >= MAX_CONFETTI) this.confetti.shift();
        const side = (i % 2 === 0) ? -1 : 1;
        const spreadX = 48 + Math.random() * 68;
        const ang = -Math.PI / 2 + side * (0.42 + Math.random() * 0.72);
        const spd = 120 + Math.random() * 195;
        const dur = 1.6 + Math.random() * 1.1;
        this.confetti.push({
          x: baseX + side * spreadX,
          y: baseY + (Math.random() - 0.5) * 28,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 25,
          g: 260 + Math.random() * 80,
          w: 6 + Math.random() * 5,
          h: 3.5 + Math.random() * 3.5,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 12,
          col: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          t: dur,
          max: dur
        });
      }
    },

    spawnCoinArc(x, y, tx, ty, isGem, val) {
      this.coinsFx.push({
        x, y,
        sx: x, sy: y,
        tx: tx !== undefined ? tx : 48,
        ty: ty !== undefined ? ty : 36,
        isGem: !!isGem,
        val: val || 0,
        t: 0,
        dur: isGem ? 0.65 : 0.52,
        arcH: 38 + Math.random() * 26
      });
    },

    banner(title, sub, color, dur) {
      if (!title) return;
      const d = Math.max(0.6, dur || 1.6);
      // Keep max 2 queued banners so screen never stacks clutter
      if (this.banners.length >= 2) this.banners.shift();
      this.banners.push({
        title: String(title),
        sub: sub ? String(sub) : '',
        color: color || '#F5B222',
        t: d,
        max: d
      });
    },

    update(dt) {
      const d = Math.min(0.05, Math.max(0, dt || 0));

      // Shake decays continuously even during hitStop for snappy feel
      if (this.shakeAmount > 0) {
        this.shakeAmount = Math.max(0, this.shakeAmount - d * 28);
      }

      if (this._toast) {
        this._toast.t -= d;
        if (this._toast.t <= 0) this._toast = null;
      }

      for (const b of this.banners) {
        b.t -= d;
      }
      this.banners = this.banners.filter(b => b.t > 0);

      for (const c of this.confetti) {
        c.t -= d;
        c.x += c.vx * d;
        c.y += c.vy * d;
        c.vy += c.g * d;
        c.vx *= (1 - d * 0.8);
        c.rot += c.vr * d;
      }
      this.confetti = this.confetti.filter(c => c.t > 0);

      // HitStop pauses world-space particles/coins/combat feel briefly
      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - d);
        return true; // frozen
      }

      for (const f of this.fx) {
        f.t -= d;
        if (f.type === 'p') {
          f.x += f.vx * d;
          f.y += f.vy * d;
          f.vy += f.g * d;
        }
      }
      this.fx = this.fx.filter(f => f.t > 0);

      for (const fl of this.floats) {
        fl.life -= d;
        fl.y += fl.vy * d;
        fl.vy *= (1 - d * 2.2);
      }
      this.floats = this.floats.filter(fl => fl.life > 0);

      for (const c of this.coinsFx) {
        c.t += d;
        const k = Math.min(1, c.t / c.dur);
        const ease = k * k * (3 - 2 * k);
        c.x = c.sx + (c.tx - c.sx) * ease;
        c.y = c.sy + (c.ty - c.sy) * ease - Math.sin(k * Math.PI) * c.arcH;
      }
      this.coinsFx = this.coinsFx.filter(c => c.t < c.dur);

      return false;
    },

    drawWorld(ctx) {
      if (!ctx) return;

      for (const f of this.fx) {
        if (f.type === 'p') {
          const a = Math.max(0, Math.min(1, (f.t / f.max) * 1.4));
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * (0.5 + 0.5 * a), 0, Math.PI * 2);
          ctx.fillStyle = f.col;
          ctx.fill();
        } else if (f.type === 'ring') {
          const k = 1 - f.t / f.max;
          ctx.globalAlpha = Math.max(0, 1 - k);
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + (f.maxR - f.r) * k, 0, Math.PI * 2);
          ctx.lineWidth = Math.max(1, f.lw * (1 - k * 0.45));
          ctx.strokeStyle = f.col;
          ctx.stroke();
        } else if (f.type === 'slash') {
          const k = 1 - f.t / f.max;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(f.dir, 1);
          ctx.globalAlpha = Math.max(0, 1 - k);
          ctx.lineCap = 'round';
          // Outer ink edge for crisp storybook feel
          ctx.strokeStyle = _INK();
          ctx.lineWidth = 8.5 * (1 - k * 0.45);
          ctx.beginPath();
          ctx.arc(-6, 0, f.r + k * 4, -1.15 + k * 0.45, 0.95 + k * 0.25);
          ctx.stroke();
          // Bright inner crescent
          ctx.strokeStyle = f.col;
          ctx.lineWidth = 4.6 * (1 - k * 0.45);
          ctx.beginPath();
          ctx.arc(-6, 0, f.r + k * 4, -1.15 + k * 0.45, 0.95 + k * 0.25);
          ctx.stroke();
          ctx.restore();
        } else if (f.type === 'pillar') {
          const a = Math.max(0, f.t / f.max);
          const halfW = 28 * (0.4 + 0.6 * a);
          const topY = 40;
          const beamH = Math.max(20, f.y - topY);
          // Outer glow beam
          ctx.globalAlpha = a * 0.46;
          ctx.fillStyle = f.col;
          ctx.fillRect(f.x - halfW, topY, halfW * 2, beamH);
          // Bright inner core
          ctx.globalAlpha = a * 0.62;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(f.x - halfW * 0.35, topY, halfW * 0.7, beamH);
          // Ground ring base
          ctx.globalAlpha = a * 0.85;
          ctx.strokeStyle = f.col;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, 30 * (1.2 - a * 0.3), 10 * (1.2 - a * 0.3), 0, 0, Math.PI * 2);
          ctx.stroke();

          if (f.label) {
            ctx.globalAlpha = Math.min(1, a * 1.8);
            _outlined(ctx, f.label, f.x, f.y - 74 - (1 - a) * 26, 15, f.col, 4);
          }
        } else if (f.type === 'bolt') {
          const a = Math.max(0, f.t / f.max);
          ctx.globalAlpha = a;
          const segs = f.segs || [{ x: f.x, y: 30 }, { x: f.x, y: f.y }];
          // Outer gold glow
          ctx.beginPath();
          ctx.moveTo(segs[0].x, segs[0].y);
          for (let i = 1; i < segs.length; i++) ctx.lineTo(segs[i].x, segs[i].y);
          ctx.strokeStyle = '#FFE078';
          ctx.lineWidth = 6.5 * a + 1.5;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.stroke();
          // Inner white core
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.4 * a + 0.6;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Flying coins & gems
      for (const c of this.coinsFx) {
        if (c.isGem) _drawGem(ctx, c.x, c.y, 7.2);
        else _drawCoin(ctx, c.x, c.y, 6.8);
      }

      // Floating numbers & callouts
      for (const fl of this.floats) {
        const k = 1 - fl.life / fl.max;
        const pop = fl.crit ? (k < 0.16 ? 0.65 + (k / 0.16) * 0.72 : 1.37 - Math.min(0.37, (k - 0.16) * 1.1)) : 1;
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.scale(pop, pop);
        ctx.globalAlpha = Math.max(0, Math.min(1, fl.life * 2.4));
        _outlined(ctx, fl.t, 0, 0, fl.size, fl.col, fl.crit ? 4.2 : 3.2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },

    drawOverlay(ctx) {
      if (!ctx) return;
      const W = _W();
      const H = _H();
      const ink = _INK();

      // 1) Celebratory Confetti
      for (const c of this.confetti) {
        const a = Math.max(0, Math.min(1, (c.t / c.max) * 1.8));
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.scale(1, Math.cos(c.rot * 2.2) * 0.65 + 0.35);
        ctx.globalAlpha = a;
        ctx.fillStyle = c.col;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = ink;
        ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // 2) Dramatic Storybook Ribbon Banners (Boss warning, Mythic pull, Fever, Wave Clear)
      const isPaused = !!(g.SummonState && g.SummonState.RT && g.SummonState.RT.paused);
      if (!isPaused && this.banners.length > 0) {
        const b = this.banners[this.banners.length - 1];
        const age = b.max - b.t;
        const enter = Math.min(1, age / 0.18);
        const exit = Math.min(1, b.t / 0.25);
        const ease = 1 - Math.pow(1 - enter, 3);
        const alpha = Math.min(1, enter * 2, exit);
        const slideX = (1 - ease) * -W * 0.45 + (1 - exit) * W * 0.12;
        const bw = 304;
        const bh = b.sub ? 60 : 44;
        const bx = (W - bw) / 2 + slideX;
        const by = H * 0.23 - bh / 2;

        ctx.save();
        ctx.globalAlpha = alpha;
        // Drop shadow lip
        _rrect(ctx, bx, by + 5, bw, bh, 14);
        ctx.fillStyle = 'rgba(36,24,16,0.55)';
        ctx.fill();
        // Main inked ribbon plate
        _rrect(ctx, bx, by, bw, bh, 14);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Top highlight strip
        _rrect(ctx, bx + 10, by + 4, bw - 20, 6, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fill();
        // Corner gold rivets
        ctx.fillStyle = '#FFE078';
        for (const rx of [bx + 12, bx + bw - 12]) {
          ctx.beginPath(); ctx.arc(rx, by + bh / 2, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.lineWidth = 1.4; ctx.strokeStyle = ink; ctx.stroke();
        }
        if (b.sub) {
          _outlined(ctx, b.title, bx + bw / 2, by + 23, 21, '#FFFFFF', 4.2);
          _outlined(ctx, b.sub, bx + bw / 2, by + 45, 12.5, '#FFF5D6', 3);
        } else {
          _outlined(ctx, b.title, bx + bw / 2, by + bh / 2 + 1, 21, '#FFFFFF', 4.2);
        }
        ctx.restore();
      }

      // 3) Crisp Toast Notification
      if (this._toast) {
        const ts = this._toast;
        const alpha = Math.min(1, ts.t * 2.2, (ts.max - ts.t) * 6 + 0.25);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 12.5px ${_FONT()}`;
        const tw = Math.min(W - 44, Math.max(150, ctx.measureText(ts.txt).width + 32));
        const tx = (W - tw) / 2;
        const ty = H * 0.14;
        _rrect(ctx, tx, ty + 3, tw, 32, 16);
        ctx.fillStyle = 'rgba(20,12,8,0.45)';
        ctx.fill();
        _rrect(ctx, tx, ty, tw, 32, 16);
        ctx.fillStyle = '#472B17';
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = ink;
        ctx.stroke();

        ctx.fillStyle = ts.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ts.txt, W / 2, ty + 16.5);
        ctx.restore();
      }
    }
  };

  g.SummonFX = FX;
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* === src/gfx.js === */
(function (root) {
  'use strict';

  // Handcrafted Storybook-Fantasy Canvas 2D UI Kit for Summon Clash.
  // Matches assets/ thick-ink (#241810) illustrated art.
  // Zero DOM dependencies (pure Canvas 2D, TikTok Mini Game safe).

  const DEFAULT_INK = '#241810';
  const DEFAULT_FONT = '"Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif';

  const BTN_STYLES = {
    gold:      { top: '#FFD452', base: '#F5B222', bot: '#C47C08', hi: 'rgba(255,250,214,0.72)', fg: '#FFFDF5' },
    amber:     { top: '#FFBF47', base: '#E88E1A', bot: '#A85606', hi: 'rgba(255,244,200,0.65)', fg: '#FFFDF5' },
    blue:      { top: '#66C2FF', base: '#3B9BE8', bot: '#1D5FA8', hi: 'rgba(220,245,255,0.68)', fg: '#FFFDF5' },
    cyan:      { top: '#78E2FF', base: '#2EB8E6', bot: '#146B94', hi: 'rgba(225,252,255,0.72)', fg: '#FFFDF5' },
    green:     { top: '#6FE084', base: '#43B85A', bot: '#257A36', hi: 'rgba(220,255,226,0.66)', fg: '#FFFDF5' },
    red:       { top: '#FF7066', base: '#DC443A', bot: '#8F201A', hi: 'rgba(255,224,218,0.62)', fg: '#FFFDF5' },
    purple:    { top: '#BC84FF', base: '#9654E8', bot: '#5E2BA3', hi: 'rgba(242,226,255,0.65)', fg: '#FFFDF5' },
    wood:      { top: '#8A5B36', base: '#6B4426', bot: '#472B17', hi: 'rgba(255,226,184,0.34)', fg: '#FFF5DC' },
    parchment: { top: '#FBF3DE', base: '#F0DFB6', bot: '#C7A972', hi: 'rgba(255,252,240,0.75)', fg: '#3B2514' },
    gray:      { top: '#A8A095', base: '#877F74', bot: '#5A534B', hi: 'rgba(240,236,228,0.38)', fg: '#EFE9DE' }
  };

  function getInk() {
    const st = root.SummonState;
    if (st && st.PAL && st.PAL.ink) return st.PAL.ink;
    return DEFAULT_INK;
  }

  function getFont() {
    const st = root.SummonState;
    return (st && st.FONT) ? st.FONT : DEFAULT_FONT;
  }

  function getTime() {
    const st = root.SummonState;
    return (st && st.RT && typeof st.RT.T === 'number') ? st.RT.T : 0;
  }

  // Deterministic pseudo-random helper for wood grain & paper speckle
  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // ===================== Core Primitives =====================

  function rpath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function box(ctx, x, y, w, h, r, fill, lw, stroke) {
    const lineW = (lw === undefined) ? 2.4 : lw;
    ctx.beginPath();
    rpath(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (lineW > 0) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = lineW;
      ctx.strokeStyle = stroke || getInk();
      ctx.stroke();
    }
  }

  function circ(ctx, x, y, r, fill, lw, stroke) {
    const lineW = (lw === undefined) ? 2.2 : lw;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (lineW > 0) {
      ctx.lineWidth = lineW;
      ctx.strokeStyle = stroke || getInk();
      ctx.stroke();
    }
  }

  function poly(ctx, pts, fill, lw, stroke) {
    if (!pts || pts.length < 4) return;
    const lineW = (lw === undefined) ? 2.2 : lw;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) {
      ctx.lineTo(pts[i], pts[i + 1]);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (lineW > 0) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = lineW;
      ctx.strokeStyle = stroke || getInk();
      ctx.stroke();
    }
  }

  function txt(ctx, text, x, y, size, color, align, shadow, weight) {
    const sz = size || 14;
    const wt = weight || 800;
    ctx.font = wt + ' ' + sz + 'px ' + getFont();
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    const str = String(text === undefined || text === null ? '' : text);
    if (shadow) {
      ctx.fillStyle = typeof shadow === 'string' ? shadow : 'rgba(36,24,16,0.52)';
      ctx.fillText(str, x, y + Math.max(1.2, sz * 0.1));
    }
    ctx.fillStyle = color || '#FFF8E8';
    ctx.fillText(str, x, y);
  }

  function txtW(ctx, text, size, weight) {
    ctx.font = (weight || 800) + ' ' + (size || 14) + 'px ' + getFont();
    return ctx.measureText(String(text === undefined || text === null ? '' : text)).width;
  }

  function outlined(ctx, text, x, y, size, color, lw, stroke, align) {
    const sz = size || 16;
    const lineW = (lw === undefined) ? 4 : lw;
    const str = String(text === undefined || text === null ? '' : text);
    ctx.font = '900 ' + sz + 'px ' + getFont();
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = lineW;
    ctx.strokeStyle = stroke || getInk();
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color || '#FFFDF5';
    ctx.fillText(str, x, y);
  }

  // ===================== Tactile Storybook Surfaces =====================

  function drawRivet(ctx, cx, cy, r) {
    circ(ctx, cx, cy + 0.6, r + 0.4, 'rgba(20,12,6,0.45)', 0);
    circ(ctx, cx, cy, r, '#D8A23E', 1.3, getInk());
    circ(ctx, cx - r * 0.28, cy - r * 0.28, r * 0.36, '#FFE394', 0);
  }

  function drawWoodPanel(ctx, x, y, w, h, r, opts) {
    const o = opts || {};
    const rad = (r === undefined) ? 12 : r;
    const ink = o.stroke || getInk();
    const lw = (o.lw === undefined) ? 3 : o.lw;
    const darkBase = o.dark ? '#472B17' : '#57361D';
    const topCol = o.dark ? '#5E3B20' : '#7C5130';
    const botCol = o.dark ? '#382010' : '#472B17';

    ctx.save();
    // Optional grounded drop shadow
    if (o.shadow !== false) {
      box(ctx, x, y + (o.shadowY || 4), w, h, rad, 'rgba(22,13,7,0.42)', 0);
    }

    // Outer thick-inked wood body
    ctx.beginPath();
    rpath(ctx, x, y, w, h, rad);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, topCol);
    g.addColorStop(0.55, o.fill || (o.dark ? '#4C2E18' : '#6B4426'));
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fill();

    // Clipped subtle wood grain & inner carved bevels
    ctx.save();
    ctx.clip();

    // Plank seam lines if tall enough
    if (o.planks !== false && h >= 54) {
      const plankCount = Math.max(2, Math.min(6, Math.round(h / 46)));
      ctx.strokeStyle = 'rgba(30,17,8,0.28)';
      ctx.lineWidth = 1.4;
      for (let i = 1; i < plankCount; i++) {
        const py = y + (h * i) / plankCount;
        ctx.beginPath();
        ctx.moveTo(x, py);
        ctx.lineTo(x + w, py);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,170,0.1)';
        ctx.beginPath();
        ctx.moveTo(x, py + 1.4);
        ctx.lineTo(x + w, py + 1.4);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(30,17,8,0.28)';
      }
    }

    // Horizontal organic grain lines
    const grainLines = Math.max(3, Math.min(18, Math.floor(h / 9)));
    for (let i = 0; i < grainLines; i++) {
      const gy = y + 5 + (h - 10) * (i / Math.max(1, grainLines - 1));
      const amp = 1.2 + hash(i + x * 0.1) * 1.8;
      const phase = hash(i * 3.1 + y * 0.05) * Math.PI * 2;
      ctx.strokeStyle = (i % 2 === 0) ? 'rgba(32,18,8,0.18)' : 'rgba(255,214,158,0.09)';
      ctx.lineWidth = 1 + (hash(i + 7) * 0.9);
      ctx.beginPath();
      ctx.moveTo(x - 2, gy);
      for (let gx = x; gx <= x + w + 24; gx += 28) {
        const wave = Math.sin(gx * 0.045 + phase) * amp;
        ctx.lineTo(gx, gy + wave);
      }
      ctx.stroke();
    }

    // Warm top bevel highlight
    ctx.strokeStyle = 'rgba(255,224,174,0.34)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    rpath(ctx, x + 2.5, y + 2.5, w - 5, h - 5, Math.max(0, rad - 2));
    ctx.stroke();

    // Inner bottom recessed shadow
    ctx.fillStyle = 'rgba(26,14,6,0.32)';
    ctx.fillRect(x, y + h - 6, w, 6);

    // Optional inner recessed well
    if (o.inset) {
      const pad = typeof o.inset === 'number' ? o.inset : 7;
      box(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, Math.max(3, rad - 4), darkBase, 1.8, 'rgba(28,16,8,0.65)');
    }
    ctx.restore();

    // Thick ink border
    ctx.beginPath();
    rpath(ctx, x, y, w, h, rad);
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Brass rivets in corners
    if (o.rivets !== false && w >= 48 && h >= 32) {
      const off = Math.max(8, Math.min(13, rad * 0.8 + 4));
      const rr = o.rivetR || (Math.min(w, h) < 56 ? 2.6 : 3.2);
      drawRivet(ctx, x + off, y + off, rr);
      drawRivet(ctx, x + w - off, y + off, rr);
      drawRivet(ctx, x + off, y + h - off, rr);
      drawRivet(ctx, x + w - off, y + h - off, rr);
    }

    ctx.restore();
  }

  function drawParchmentCard(ctx, x, y, w, h, r, opts) {
    const o = opts || {};
    const rad = (r === undefined) ? 12 : r;
    const ink = o.stroke || getInk();
    const lw = (o.lw === undefined) ? 2.8 : o.lw;
    const topCol = o.light || '#F6E9C9';
    const botCol = o.base || '#E9D3A3';

    ctx.save();
    if (o.shadow !== false) {
      box(ctx, x, y + (o.shadowY || 3.5), w, h, rad, 'rgba(36,24,16,0.32)', 0);
    }

    ctx.beginPath();
    rpath(ctx, x, y, w, h, rad);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, topCol);
    g.addColorStop(0.65, '#F0DEB4');
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Subtle warm paper speckles & aged fiber dashes
    const dots = Math.min(28, Math.floor((w * h) / 1400));
    for (let i = 0; i < dots; i++) {
      const dx = x + hash(i * 1.7 + x * 0.03) * w;
      const dy = y + hash(i * 2.9 + y * 0.03) * h;
      const dr = 0.8 + hash(i * 5.3) * 1.6;
      ctx.fillStyle = (i % 3 === 0) ? 'rgba(255,250,235,0.45)' : 'rgba(138,104,58,0.12)';
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional accent tint band (e.g. rarity or synergy top wash)
    if (o.tint) {
      ctx.fillStyle = o.tint;
      ctx.fillRect(x, y, w, o.tintH || 8);
    }

    // Soft inner edge vignette for genuine paper thickness
    ctx.strokeStyle = 'rgba(128,88,40,0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    rpath(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(0, rad - 1));
    ctx.stroke();

    // Crisp inner cream highlight
    ctx.strokeStyle = 'rgba(255,251,240,0.68)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    rpath(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(0, rad - 2));
    ctx.stroke();

    // Optional corner decorative notches / stitched frame
    if (o.notches !== false && w >= 46 && h >= 46) {
      const n = 7;
      ctx.strokeStyle = 'rgba(120,82,38,0.38)';
      ctx.lineWidth = 1.4;
      const c = o.notchInset || 6;
      // Top-left
      ctx.beginPath(); ctx.moveTo(x + c, y + c + n); ctx.lineTo(x + c, y + c); ctx.lineTo(x + c + n, y + c); ctx.stroke();
      // Top-right
      ctx.beginPath(); ctx.moveTo(x + w - c - n, y + c); ctx.lineTo(x + w - c, y + c); ctx.lineTo(x + w - c, y + c + n); ctx.stroke();
      // Bottom-left
      ctx.beginPath(); ctx.moveTo(x + c, y + h - c - n); ctx.lineTo(x + c, y + h - c); ctx.lineTo(x + c + n, y + h - c); ctx.stroke();
      // Bottom-right
      ctx.beginPath(); ctx.moveTo(x + w - c - n, y + h - c); ctx.lineTo(x + w - c, y + h - c); ctx.lineTo(x + w - c, y + h - c - n); ctx.stroke();
    }

    // Optional diagonal mythic sheen
    if (o.sheen) {
      const T = getTime();
      const sx = x + ((T * 85) % (w + 90)) - 45;
      ctx.save();
      ctx.translate(sx, y + h / 2);
      ctx.rotate(0.32);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(-14, -h, 24, h * 2);
      ctx.restore();
    }

    ctx.restore();

    // Thick ink outline
    ctx.beginPath();
    rpath(ctx, x, y, w, h, rad);
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Optional colored inner rim (e.g. rarity frame)
    if (o.accent) {
      ctx.beginPath();
      rpath(ctx, x + 2.2, y + 2.2, w - 4.4, h - 4.4, Math.max(0, rad - 2));
      ctx.lineWidth = o.accentW || 2.2;
      ctx.strokeStyle = o.accent;
      ctx.stroke();
    }

    ctx.restore();
  }

  function resolveBtnStyle(opts) {
    if (opts.disabled || opts.off) {
      if (opts.mutedStyle) {
        if (typeof opts.mutedStyle === 'string' && BTN_STYLES[opts.mutedStyle]) return BTN_STYLES[opts.mutedStyle];
        if (typeof opts.mutedStyle === 'object' && opts.mutedStyle.base) return opts.mutedStyle;
      }
      return BTN_STYLES.gray;
    }
    const key = opts.style || opts.palette || opts.color || 'gold';
    if (typeof key === 'string' && BTN_STYLES[key]) return BTN_STYLES[key];
    if (typeof key === 'object' && key.base) return key;
    if (Array.isArray(key) && key.length >= 3) {
      return { top: key[2], base: key[0], bot: key[1], hi: 'rgba(255,255,255,0.45)', fg: '#FFFDF5' };
    }
    return { top: opts.top || '#FFD452', base: key || '#F5B222', bot: opts.bot || '#A86806', hi: 'rgba(255,250,220,0.62)', fg: opts.fg || '#FFFDF5' };
  }

  function drawTactileBtn(ctx, x, y, w, h, opts) {
    const o = opts || {};
    const st = resolveBtnStyle(o);
    const rad = (o.r === undefined) ? Math.min(13, h * 0.3) : o.r;
    const lip = (o.lip === undefined) ? 4.5 : o.lip;
    const pressed = !!o.pressed;
    const pressY = pressed ? Math.max(2, lip - 1.5) : 0;
    const T = getTime();
    const scale = (o.pulse && !o.disabled) ? 1 + Math.sin(T * 5.2) * 0.032 : 1;
    const ink = o.stroke || getInk();
    const lw = (o.lw === undefined) ? 2.6 : o.lw;

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(x + w / 2), -(y + h / 2));

    // Optional soft warm outer glow (NOT neon glassmorphism)
    if (o.glow && !o.disabled) {
      const gCol = typeof o.glow === 'string' ? o.glow : 'rgba(245,178,34,0.42)';
      const p = 0.72 + Math.sin(T * 6) * 0.28;
      ctx.save();
      ctx.globalAlpha = p;
      box(ctx, x - 3.5, y - 3.5, w + 7, h + lip + 7, rad + 3, gCol, 0);
      ctx.restore();
    }

    // Bottom 3D lip
    if (lip > 0) {
      box(ctx, x, y + lip, w, h, rad, st.bot, lw, ink);
    }

    // Main push face
    const fy = y + pressY;
    ctx.beginPath();
    rpath(ctx, x, fy, w, h, rad);
    const fgGrad = ctx.createLinearGradient(x, fy, x, fy + h);
    fgGrad.addColorStop(0, st.top);
    fgGrad.addColorStop(0.52, st.base);
    fgGrad.addColorStop(1, st.base);
    ctx.fillStyle = fgGrad;
    ctx.fill();

    // Specular curved top highlight bar
    ctx.save();
    ctx.clip();
    box(ctx, x + 5, fy + 3, w - 10, Math.max(4, h * 0.16), Math.max(2, rad * 0.35), st.hi, 0);
    // Subtle dark bottom edge inside face
    ctx.fillStyle = 'rgba(36,24,16,0.16)';
    ctx.fillRect(x, fy + h - 4, w, 4);
    ctx.restore();

    // Thick ink stroke
    ctx.beginPath();
    rpath(ctx, x, fy, w, h, rad);
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Optional label + icon + sub text
    const fgCol = o.fg || st.fg || '#FFFDF5';
    const hasSub = o.sub !== undefined && o.sub !== null && o.sub !== '';
    const hasLabel = o.label !== undefined && o.label !== null && o.label !== '';
    const hasIcon = !!o.icon;
    const labelSize = o.size || Math.max(11, Math.min(18, Math.round(h * 0.34)));
    const iconSize = o.iconSize || Math.max(14, Math.min(24, Math.round(h * 0.42)));
    const contentY = fy + h / 2 + (hasSub ? -Math.max(5.5, h * 0.12) : 0);

    if (hasIcon && hasLabel) {
      const gap = o.iconGap || 6;
      const lwPx = txtW(ctx, o.label, labelSize, o.weight || 900);
      const total = iconSize + gap + lwPx;
      const startX = x + (w - total) / 2;
      drawIcon(ctx, o.icon, startX + iconSize / 2, contentY, iconSize, o.iconColor);
      if (o.outlined !== false && st !== BTN_STYLES.parchment) {
        outlined(ctx, o.label, startX + iconSize + gap + lwPx / 2, contentY + 0.5, labelSize, fgCol, 3.2, ink);
      } else {
        txt(ctx, o.label, startX + iconSize + gap, contentY + 0.5, labelSize, fgCol, 'left', st !== BTN_STYLES.parchment, o.weight || 900);
      }
    } else if (hasIcon) {
      drawIcon(ctx, o.icon, x + w / 2, contentY, iconSize, o.iconColor);
    } else if (hasLabel) {
      if (o.outlined !== false && st !== BTN_STYLES.parchment) {
        outlined(ctx, o.label, x + w / 2, contentY + 0.5, labelSize, fgCol, 3.2, ink);
      } else {
        txt(ctx, o.label, x + w / 2, contentY + 0.5, labelSize, fgCol, 'center', st !== BTN_STYLES.parchment, o.weight || 900);
      }
    }

    if (hasSub) {
      const subSize = o.subSize || Math.max(9, Math.min(12, Math.round(h * 0.21)));
      const subY = fy + h - Math.max(9, subSize * 0.92);
      const isGoldLight = !o.disabled && !o.off && (st === BTN_STYLES.gold || o.style === 'gold');
      const isLightFace = st === BTN_STYLES.parchment || isGoldLight;
      const subCol = o.subColor || (st === BTN_STYLES.parchment ? '#5E3D1E' : (isGoldLight ? '#3A2108' : 'rgba(255,252,240,0.95)'));
      if (o.subIcon) {
        const sw = txtW(ctx, o.sub, subSize, 800);
        const si = subSize + 3;
        const sx = x + (w - (si + 4 + sw)) / 2;
        drawIcon(ctx, o.subIcon, sx + si / 2, subY, si, o.subIconColor);
        txt(ctx, o.sub, sx + si + 4, subY + 0.4, subSize, subCol, 'left', !isLightFace, 800);
      } else {
        txt(ctx, o.sub, x + w / 2, subY + 0.4, subSize, subCol, 'center', !isLightFace, 800);
      }
    }

    ctx.restore();

    if (typeof o.cb === 'function' && !o.disabled) {
      registerBtn(x, y, w, h + lip, o.cb, o.id);
    }
  }

  function drawRibbon(ctx, cx, y, w, h, label, bg, fg) {
    const ink = getInk();
    const fill = bg || '#DC443A';
    const textCol = fg || '#FFFDF5';
    const tailW = Math.max(12, h * 0.48);
    const tailDrop = Math.max(4, h * 0.16);
    const half = w / 2;

    ctx.save();
    // Left notched swallow-tail
    poly(ctx, [
      cx - half + 4, y + tailDrop,
      cx - half - tailW, y + tailDrop,
      cx - half - tailW + 8, y + tailDrop + h / 2,
      cx - half - tailW, y + tailDrop + h,
      cx - half + 4, y + tailDrop + h
    ], shadeHex(fill, -26), 2.3, ink);

    // Right notched swallow-tail
    poly(ctx, [
      cx + half - 4, y + tailDrop,
      cx + half + tailW, y + tailDrop,
      cx + half + tailW - 8, y + tailDrop + h / 2,
      cx + half + tailW, y + tailDrop + h,
      cx + half - 4, y + tailDrop + h
    ], shadeHex(fill, -26), 2.3, ink);

    // Main center banner drop shadow
    box(ctx, cx - half, y + 3, w, h, 6, 'rgba(36,24,16,0.34)', 0);

    // Main center banner face
    box(ctx, cx - half, y, w, h, 6, fill, 2.6, ink);
    // Subtle top sheen
    box(ctx, cx - half + 5, y + 3, w - 10, Math.max(3.5, h * 0.18), 2, 'rgba(255,255,255,0.28)', 0);

    // Corner gold pins
    circ(ctx, cx - half + 7, y + h / 2, 2.2, '#FFE078', 1.1, ink);
    circ(ctx, cx + half - 7, y + h / 2, 2.2, '#FFE078', 1.1, ink);

    if (label) {
      outlined(ctx, label, cx, y + h / 2 + 0.5, Math.max(11, Math.min(18, Math.round(h * 0.46))), textCol, 3.4, ink);
    }
    ctx.restore();
  }

  function shadeHex(hex, amt) {
    if (typeof hex !== 'string' || hex[0] !== '#' || (hex.length !== 7 && hex.length !== 4)) {
      return '#6B201A';
    }
    let h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const num = parseInt(h, 16);
    const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (num & 255) + amt));
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  function drawProgressBar(ctx, x, y, w, h, ratio, fill, bg, opts) {
    const o = opts || {};
    const ink = o.stroke || getInk();
    const lw = (o.lw === undefined) ? 2.2 : o.lw;
    const rad = (o.r === undefined) ? Math.min(h / 2, 9) : o.r;
    const r = Math.max(0, Math.min(1, isNaN(ratio) ? 0 : ratio));

    ctx.save();
    // Recessed track
    box(ctx, x, y, w, h, rad, bg || '#362214', lw, ink);

    // Fill
    if (r > 0.005) {
      const innerPad = Math.min(2, lw * 0.7);
      const fw = Math.max(h * 0.45, (w - innerPad * 2) * r);
      const clampedW = Math.min(w - innerPad * 2, fw);
      ctx.save();
      ctx.beginPath();
      rpath(ctx, x + innerPad, y + innerPad, w - innerPad * 2, h - innerPad * 2, Math.max(0, rad - 1.5));
      ctx.clip();

      ctx.fillStyle = fill || '#3B9BE8';
      ctx.fillRect(x + innerPad, y + innerPad, clampedW, h - innerPad * 2);

      // Gloss highlight strip
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(x + innerPad + 1, y + innerPad + 1, Math.max(0, clampedW - 2), Math.max(2, (h - innerPad * 2) * 0.34));

      // Subtle darker bottom lip inside bar
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + innerPad, y + h - innerPad - Math.max(2, h * 0.16), clampedW, Math.max(2, h * 0.16));

      ctx.restore();
    }

    // Optional tick marks (e.g. mana cost thresholds or boss 66%/33% notches)
    if (Array.isArray(o.ticks)) {
      ctx.strokeStyle = o.tickColor || 'rgba(36,24,16,0.72)';
      ctx.lineWidth = o.tickW || 1.8;
      for (let i = 0; i < o.ticks.length; i++) {
        const t = o.ticks[i];
        if (t <= 0 || t >= 1) continue;
        const tx = x + w * t;
        ctx.beginPath();
        ctx.moveTo(tx, y + 1);
        ctx.lineTo(tx, y + h - 1);
        ctx.stroke();
      }
    } else if (o.segments && o.segments > 1) {
      ctx.strokeStyle = o.tickColor || 'rgba(36,24,16,0.58)';
      ctx.lineWidth = o.tickW || 1.5;
      for (let i = 1; i < o.segments; i++) {
        const tx = x + (w * i) / o.segments;
        ctx.beginPath();
        ctx.moveTo(tx, y + 1.5);
        ctx.lineTo(tx, y + h - 1.5);
        ctx.stroke();
      }
    }

    // Crisp outer border pass on top of ticks
    if (lw > 0) {
      ctx.beginPath();
      rpath(ctx, x, y, w, h, rad);
      ctx.lineWidth = lw;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }

    if (o.label) {
      outlined(ctx, o.label, x + w / 2, y + h / 2 + 0.5, o.labelSize || Math.max(9.5, Math.min(13, h * 0.68)), o.labelColor || '#FFFDF5', 2.8, ink);
    }

    ctx.restore();
  }

  // ===================== Crisp Vector Icon Bank (27 icons) =====================

  function drawStarShape(ctx, cx, cy, outerR, innerR, pts) {
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / pts;
      const rad = (i % 2 === 0) ? outerR : innerR;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawIcon(ctx, name, x, y, s, color) {
    const size = s || 18;
    const sc = size / 20;
    const ink = getInk();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (name) {
      case 'coin':
        circ(ctx, 0, 0, 8.8, color || '#FFBE26', 2, ink);
        circ(ctx, 0, 0, 5.8, '#FFE27D', 0);
        poly(ctx, [-3.6, 2.4, -4, -1.8, -1.6, 0, 0, -3.1, 1.6, 0, 4, -1.8, 3.6, 2.4], '#A86800', 0);
        break;

      case 'gem':
        poly(ctx, [-5, -7.5, 5, -7.5, 9, -2, 0, 9, -9, -2], color || '#E052B8', 2, ink);
        poly(ctx, [-3.5, -5.5, 3.5, -5.5, 5.8, -2, 0, 5.8, -5.8, -2], 'rgba(255,220,255,0.45)', 0);
        poly(ctx, [-2, -5.5, 2, -5.5, 0, -1], '#FFFFFF', 0);
        break;

      case 'mana':
        poly(ctx, [0, -9.2, 6.8, -1.2, 0, 9.2, -6.8, -1.2], color || '#2EB8FF', 2, ink);
        poly(ctx, [0, -5.6, 3.3, -1.2, 0, 4.4, -3.3, -1.2], '#B0E8FF', 0);
        break;

      case 'sword':
        ctx.strokeStyle = ink; ctx.lineWidth = 6.2;
        ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(7, -7); ctx.stroke();
        ctx.strokeStyle = color || '#E6ECF2'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(7, -7); ctx.stroke();
        // Guard
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(1, 6); ctx.stroke();
        ctx.strokeStyle = '#F5B222'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(1, 6); ctx.stroke();
        // Pommel
        circ(ctx, -7, 7, 2.1, '#F5B222', 1.3, ink);
        break;

      case 'shield':
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(8, -5.5);
        ctx.lineTo(7.2, 1.5);
        ctx.quadraticCurveTo(5.2, 6.8, 0, 9.2);
        ctx.quadraticCurveTo(-5.2, 6.8, -7.2, 1.5);
        ctx.lineTo(-8, -5.5);
        ctx.closePath();
        ctx.fillStyle = color || '#3B9BE8';
        ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.stroke();
        // Inner emblem line
        ctx.beginPath();
        ctx.moveTo(0, -5.5); ctx.lineTo(0, 6);
        ctx.strokeStyle = 'rgba(255,250,220,0.65)'; ctx.lineWidth = 2; ctx.stroke();
        break;

      case 'crown':
        poly(ctx, [-8.5, 5.5, -9.5, -4, -4, 0.5, 0, -7, 4, 0.5, 9.5, -4, 8.5, 5.5], color || '#FFBE26', 2, ink);
        circ(ctx, 0, 2.2, 1.5, '#DC443A', 1, ink);
        circ(ctx, -5, 2.5, 1.2, '#3B9BE8', 0.9, ink);
        circ(ctx, 5, 2.5, 1.2, '#3B9BE8', 0.9, ink);
        break;

      case 'star':
        drawStarShape(ctx, 0, 0.3, 9, 4.2, 5);
        ctx.fillStyle = color || '#FFD447';
        ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.stroke();
        drawStarShape(ctx, -0.8, -0.8, 4.2, 2, 5);
        ctx.fillStyle = 'rgba(255,255,235,0.6)';
        ctx.fill();
        break;

      case 'starEmpty':
        drawStarShape(ctx, 0, 0.3, 9, 4.2, 5);
        ctx.fillStyle = color || '#5A432E';
        ctx.fill();
        ctx.lineWidth = 1.9; ctx.strokeStyle = ink; ctx.stroke();
        break;

      case 'clover':
        circ(ctx, -4, -3.5, 4.4, color || '#43B85A', 1.8, ink);
        circ(ctx, 4, -3.5, 4.4, color || '#43B85A', 1.8, ink);
        circ(ctx, -4, 3.5, 4.4, color || '#43B85A', 1.8, ink);
        circ(ctx, 4, 3.5, 4.4, color || '#43B85A', 1.8, ink);
        circ(ctx, 0, 0, 2.3, '#A8F5B6', 0);
        break;

      case 'gear': {
        ctx.beginPath();
        const teeth = 8;
        for (let i = 0; i < teeth * 2; i++) {
          const a = (i * Math.PI) / teeth;
          const r = (i % 2 === 0) ? 9 : 6.4;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = color || '#E2D4B8';
        ctx.fill();
        ctx.lineWidth = 1.9; ctx.strokeStyle = ink; ctx.stroke();
        circ(ctx, 0, 0, 3.2, '#6B4426', 1.7, ink);
        break;
      }

      case 'soundOn':
        poly(ctx, [-8.5, -3.5, -4, -3.5, 1, -8, 1, 8, -4, 3.5, -8.5, 3.5], color || '#FFF4D8', 1.9, ink);
        ctx.strokeStyle = color || '#FFE078'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(1.5, 0, 4.2, -0.8, 0.8); ctx.stroke();
        ctx.beginPath(); ctx.arc(1.5, 0, 7.2, -0.85, 0.85); ctx.stroke();
        break;

      case 'soundOff':
        poly(ctx, [-8.5, -3.5, -4, -3.5, 1, -8, 1, 8, -4, 3.5, -8.5, 3.5], color || '#C7BBAE', 1.9, ink);
        ctx.strokeStyle = '#DC443A'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(4, -3.5); ctx.lineTo(9, 3.5); ctx.moveTo(9, -3.5); ctx.lineTo(4, 3.5); ctx.stroke();
        break;

      case 'play':
        poly(ctx, [-5.5, -8, 8.5, 0, -5.5, 8], color || '#FFFDF5', 2, ink);
        break;

      case 'pause':
        box(ctx, -6.5, -7.5, 4.6, 15, 1.5, color || '#FFFDF5', 1.8, ink);
        box(ctx, 1.9, -7.5, 4.6, 15, 1.5, color || '#FFFDF5', 1.8, ink);
        break;

      case 'video':
        box(ctx, -9, -5.8, 12.6, 11.6, 2.2, color || '#FFFDF5', 1.8, ink);
        poly(ctx, [3.8, -2.5, 9.5, -5.5, 9.5, 5.5, 3.8, 2.5], color || '#FFFDF5', 1.8, ink);
        poly(ctx, [-4.5, -3, -4.5, 3, 1.2, 0], '#2694E8', 0);
        break;

      case 'castle':
        box(ctx, -7.5, -4.2, 15, 12.2, 1.8, color || '#D6C8B0', 1.9, ink);
        box(ctx, -8.5, -8.2, 4.8, 4.8, 1, '#EAE0CB', 1.6, ink);
        box(ctx, -2.4, -8.2, 4.8, 4.8, 1, '#EAE0CB', 1.6, ink);
        box(ctx, 3.7, -8.2, 4.8, 4.8, 1, '#EAE0CB', 1.6, ink);
        box(ctx, -2.8, 1.2, 5.6, 6.8, 2, '#5C3C24', 1.5, ink);
        break;

      case 'book':
        box(ctx, -8.2, -7.2, 16.4, 14.4, 2, color || '#F6E9C9', 2, ink);
        box(ctx, -8.2, -7.2, 3.6, 14.4, 1, '#8F201A', 1.6, ink);
        ctx.strokeStyle = '#6B4426'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-2, -3); ctx.lineTo(5.5, -3); ctx.moveTo(-2, 0.5); ctx.lineTo(5.5, 0.5); ctx.moveTo(-2, 4); ctx.lineTo(3.5, 4); ctx.stroke();
        break;

      case 'share':
        ctx.strokeStyle = ink; ctx.lineWidth = 3.8;
        ctx.beginPath(); ctx.moveTo(-5.5, 0); ctx.lineTo(5.2, -5.8); ctx.moveTo(-5.5, 0); ctx.lineTo(5.2, 5.8); ctx.stroke();
        ctx.strokeStyle = color || '#FFFDF5'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-5.5, 0); ctx.lineTo(5.2, -5.8); ctx.moveTo(-5.5, 0); ctx.lineTo(5.2, 5.8); ctx.stroke();
        circ(ctx, -5.5, 0, 2.8, color || '#FFFDF5', 1.6, ink);
        circ(ctx, 5.2, -5.8, 2.8, color || '#FFFDF5', 1.6, ink);
        circ(ctx, 5.2, 5.8, 2.8, color || '#FFFDF5', 1.6, ink);
        break;

      case 'bolt':
        poly(ctx, [2.2, -9.2, -5.2, 1.4, -0.4, 1.4, -2.2, 9.2, 5.2, -1.4, 0.4, -1.4], color || '#FFE066', 1.9, ink);
        break;

      case 'fire':
        ctx.beginPath();
        ctx.moveTo(0, -9.2);
        ctx.bezierCurveTo(6.8, -3.6, 8.8, 2.5, 5.2, 7);
        ctx.quadraticCurveTo(0, 10, -5.2, 7);
        ctx.bezierCurveTo(-8.8, 2.5, -6.8, -2.5, -2.5, -5.5);
        ctx.quadraticCurveTo(-2.5, -2.2, -0.2, -2);
        ctx.quadraticCurveTo(-0.5, -6.2, 0, -9.2);
        ctx.closePath();
        ctx.fillStyle = color || '#F26419';
        ctx.fill();
        ctx.lineWidth = 1.9; ctx.strokeStyle = ink; ctx.stroke();
        poly(ctx, [0, -1.8, 3.2, 3.5, 0, 6.8, -3.2, 3.5], '#FFE066', 0);
        break;

      case 'ice': {
        ctx.strokeStyle = ink; ctx.lineWidth = 4.4;
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -8, Math.sin(a) * -8);
          ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
          ctx.stroke();
        }
        ctx.strokeStyle = color || '#7CE8FF'; ctx.lineWidth = 2.1;
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -8, Math.sin(a) * -8);
          ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
          ctx.stroke();
        }
        circ(ctx, 0, 0, 2.4, '#FFFFFF', 1.2, ink);
        break;
      }

      case 'arrowL':
        poly(ctx, [-6.5, 0, 4.5, -7.8, 4.5, 7.8], color || '#FFF4D8', 2, ink);
        break;

      case 'arrowR':
        poly(ctx, [6.5, 0, -4.5, -7.8, -4.5, 7.8], color || '#FFF4D8', 2, ink);
        break;

      case 'lock':
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.arc(0, -3.2, 4.4, Math.PI, 0); ctx.stroke();
        ctx.strokeStyle = '#E0D6C5'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -3.2, 4.4, Math.PI, 0); ctx.stroke();
        box(ctx, -6.5, -2.5, 13, 10.5, 2.2, color || '#D9A74A', 1.9, ink);
        circ(ctx, 0, 2.2, 1.8, ink, 0);
        break;

      case 'check':
        ctx.strokeStyle = ink; ctx.lineWidth = 6.2;
        ctx.beginPath(); ctx.moveTo(-7, 0.5); ctx.lineTo(-2, 5.8); ctx.lineTo(7.5, -5.5); ctx.stroke();
        ctx.strokeStyle = color || '#6FE084'; ctx.lineWidth = 3.1;
        ctx.beginPath(); ctx.moveTo(-7, 0.5); ctx.lineTo(-2, 5.8); ctx.lineTo(7.5, -5.5); ctx.stroke();
        break;

      case 'gift':
        box(ctx, -7.8, -1.8, 15.6, 9.8, 1.8, color || '#DC443A', 1.9, ink);
        box(ctx, -8.8, -5.2, 17.6, 4.2, 1.4, shadeHex(color || '#DC443A', 22), 1.9, ink);
        ctx.fillStyle = '#FFE066';
        ctx.fillRect(-1.8, -5, 3.6, 12.8);
        circ(ctx, -3, -6.8, 2.2, '#FFE066', 1.4, ink);
        circ(ctx, 3, -6.8, 2.2, '#FFE066', 1.4, ink);
        break;

      case 'music': {
        // Crisp beamed eighth-notes icon in warm storybook style
        const noteCol = color || '#FFE078';
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-2.5, 4.2); ctx.lineTo(-2.5, -6.5);
        ctx.lineTo(6.2, -8.2); ctx.lineTo(6.2, 2.6);
        ctx.stroke();
        ctx.strokeStyle = noteCol; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-2.5, 4.2); ctx.lineTo(-2.5, -6.5);
        ctx.lineTo(6.2, -8.2); ctx.lineTo(6.2, 2.6);
        ctx.stroke();
        // Thick beam bar
        ctx.strokeStyle = ink; ctx.lineWidth = 5.4;
        ctx.beginPath(); ctx.moveTo(-2.5, -6.5); ctx.lineTo(6.2, -8.2); ctx.stroke();
        ctx.strokeStyle = noteCol; ctx.lineWidth = 3.0;
        ctx.beginPath(); ctx.moveTo(-2.5, -6.5); ctx.lineTo(6.2, -8.2); ctx.stroke();
        // Note heads
        ctx.save();
        ctx.translate(-5.2, 4.6); ctx.rotate(-0.35);
        ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = noteCol; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = ink; ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(3.5, 3.0); ctx.rotate(-0.35);
        ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = noteCol; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = ink; ctx.stroke();
        ctx.restore();
        break;
      }

      case 'tiktok':
        // Crisp stylized musical note emblem in storybook ink frame
        circ(ctx, -2.8, 4.8, 3.8, color || '#FFFDF5', 1.9, ink);
        ctx.strokeStyle = ink; ctx.lineWidth = 5.4;
        ctx.beginPath(); ctx.moveTo(0.8, 4.8); ctx.lineTo(0.8, -7.5); ctx.quadraticCurveTo(2.5, -4, 7.2, -3.5); ctx.stroke();
        ctx.strokeStyle = '#38D9D6'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-0.2, 4.4); ctx.lineTo(-0.2, -7.8); ctx.stroke();
        ctx.strokeStyle = '#FF3B6B'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(1.8, 4.8); ctx.lineTo(1.8, -7.2); ctx.quadraticCurveTo(3.5, -4.2, 7.4, -3.6); ctx.stroke();
        ctx.strokeStyle = '#FFFDF5'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(0.8, 4.8); ctx.lineTo(0.8, -7.5); ctx.quadraticCurveTo(2.5, -4, 7.2, -3.5); ctx.stroke();
        break;

      default:
        circ(ctx, 0, 0, 6.5, color || '#F5B222', 2, ink);
        break;
    }

    ctx.restore();
  }

  // ===================== Sprite Renderer (Shadow + Aura + Flash + Orc Crop) =====================

  function drawSprite(ctx, img, x, y, h, flip, alpha, opts) {
    const o = opts || {};
    const targetH = h || 48;
    const star = o.star || 1;
    const T = getTime();

    if (!img || !img.width || !img.height) {
      ctx.save();
      if (alpha !== undefined) ctx.globalAlpha = alpha;
      circ(ctx, x, y - targetH * 0.5, targetH * 0.34, '#D9C8A6', 2, getInk());
      ctx.restore();
      return;
    }

    // Trim 3px off right edge of enemy_orc to hide stray orange sliver
    const trimR = (o.key === 'enemy_orc') ? 3 : 0;
    const sw = Math.max(1, img.width - trimR);
    const sh = img.height;
    const sc = targetH / sh;
    const dw = sw * sc;
    const dh = sh * sc;

    ctx.save();
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Grounded elliptical shadow
    if (o.shadow !== false) {
      ctx.save();
      ctx.fillStyle = o.shadowColor || 'rgba(36,24,16,0.34)';
      ctx.beginPath();
      ctx.ellipse(x, y + (o.shadowOffsetY || 0), dw * 0.36 * (o.shadowScale || 1), Math.max(4, dh * 0.11), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Golden evolution aura for 2★ / 3★ units (or custom auraColor)
    if (star >= 2 || o.auraColor) {
      const auraCol = o.auraColor || (star >= 3 ? '#FFB81C' : '#FFE066');
      const pulse = 0.85 + Math.sin(T * (star >= 3 ? 7.5 : 5)) * 0.15;
      const rx = dw * (star >= 3 ? 0.58 : 0.48) * pulse;
      const ry = dh * (star >= 3 ? 0.2 : 0.16) * pulse;

      ctx.save();
      ctx.translate(x, y);
      // Soft radial glow behind body
      const rg = ctx.createRadialGradient(0, -dh * 0.46, dh * 0.08, 0, -dh * 0.46, dh * (star >= 3 ? 0.72 : 0.56));
      rg.addColorStop(0, star >= 3 ? 'rgba(255,214,70,0.52)' : 'rgba(255,228,112,0.36)');
      rg.addColorStop(1, 'rgba(255,214,70,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, -dh * 0.46, dh * (star >= 3 ? 0.72 : 0.56), 0, Math.PI * 2);
      ctx.fill();

      // Ground halo ring
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = star >= 3 ? 2.6 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (star >= 3) {
        ctx.strokeStyle = 'rgba(255,250,210,0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 1, rx * 1.18, ry * 1.15, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw the sprite
    ctx.save();
    ctx.translate(x, y);
    if (o.tilt) ctx.rotate(o.tilt);
    ctx.scale((o.sx || 1) * (flip ? -1 : 1), o.sy || 1);
    ctx.drawImage(img, 0, 0, sw, sh, -dw / 2, -dh, dw, dh);

    // Hit flash highlight (pure Canvas 2D, no DOM canvas allocation)
    if (o.hitFlash) {
      const fi = typeof o.hitFlash === 'number' ? Math.min(1, o.hitFlash) : 0.72;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= fi * 0.75;
      ctx.drawImage(img, 0, 0, sw, sh, -dw / 2, -dh, dw, dh);
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();
  }

  // ===================== Button Hit-Region Registry =====================

  function registerBtn(x, y, w, h, fn, id) {
    const st = root.SummonState;
    if (!st || !st.RT) return;
    if (!Array.isArray(st.RT.btns)) st.RT.btns = [];
    if (typeof fn !== 'function') return;
    st.RT.btns.push({ x: x, y: y, w: w, h: h, cb: fn, fn: fn, id: id || '' });
  }

  // ===================== Public API =====================

  const SummonGFX = {
    BTN_STYLES: BTN_STYLES,
    rpath: rpath,
    box: box,
    circ: circ,
    poly: poly,
    txt: txt,
    txtW: txtW,
    outlined: outlined,
    drawWoodPanel: drawWoodPanel,
    drawParchmentCard: drawParchmentCard,
    drawTactileBtn: drawTactileBtn,
    drawRibbon: drawRibbon,
    drawProgressBar: drawProgressBar,
    drawIcon: drawIcon,
    drawSprite: drawSprite,
    registerBtn: registerBtn
  };

  root.SummonGFX = SummonGFX;
})(typeof globalThis !== 'undefined' ? globalThis : this);


/* === src/combat.js === */
/* =========================================================================
   SUMMON CLASH — Combat, FTUE, Synergy Draft & Diorama Engine
   Pure JS (zero DOM dependencies). Uses SummonData, SummonState,
   SummonAudio, SummonFX, and SummonPlatform.
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  // Lazy getters so load order / parallel edits never capture undefined refs
  const Plat  = () => g.SummonPlatform || {};
  const Data  = () => g.SummonData || {};
  const State = () => g.SummonState || {};
  const Audio = () => g.SummonAudio || {};
  const FX    = () => g.SummonFX || {};

  // Fixed spawn positions cleanly in front of castles (zero edge clipping)
  const PLAYER_SPAWN_X = 88;
  const ENEMY_SPAWN_X  = 300;

  const STAR_STAT_MULT = [1.0, 1.0, 1.8, 3.0];
  const STAR_SIZE_MULT = [1.0, 1.0, 1.22, 1.38];

  const PITY_MAX = 6;
  const FEVER_DURATION = 6.0;
  const COMBO_WINDOW = 2.6;
  const COMBO_MAX = 20;
  const BOSS_TELEGRAPH_DUR = 0.8;
  const FTUE_AD_SUPPRESS_SEC = 15.0;

  let holdTimer = 0;

  // ===================== Safe Helpers =====================
  function rt() {
    const St = State();
    if (!St.RT) St.RT = { screen: 'menu', T: 0, paused: false, hidden: false, B: null, diorama: null, holdSummon: false };
    return St.RT;
  }

  function saveObj() {
    return State().S || {};
  }

  function persist() {
    const St = State();
    if (typeof St.save === 'function') St.save();
  }

  function laneY() {
    return typeof State().LANE_Y === 'number' ? State().LANE_Y : 358;
  }

  function screenW() {
    return typeof State().W === 'number' ? State().W : 405;
  }

  function pCastleX() {
    return typeof State().P_CASTLE_X === 'number' ? State().P_CASTLE_X : 58;
  }

  function eCastleX() {
    return typeof State().E_CASTLE_X === 'number' ? State().E_CASTLE_X : 347;
  }

  function manaRateBase() {
    const St = State();
    if (typeof St.manaRateBase === 'function') return St.manaRateBase();
    const S = saveObj();
    const lv = (S.upgrades && S.upgrades.mana) || (S.up && S.up.mana) || 0;
    return 0.72 + lv * 0.15;
  }

  function luckBonus() {
    const St = State();
    if (typeof St.luckBonus === 'function') return St.luckBonus();
    const S = saveObj();
    const lv = (S.upgrades && S.upgrades.luck) || (S.up && S.up.luck) || 0;
    return lv * 3;
  }

  function globalPow() {
    const St = State();
    if (typeof St.globalPow === 'function') return St.globalPow();
    const S = saveObj();
    const lv = (S.upgrades && S.upgrades.atk) || (S.up && S.up.atk) || 0;
    return 1 + lv * 0.18;
  }

  function castleMaxHp() {
    const St = State();
    if (typeof St.castleMaxHp === 'function') return St.castleMaxHp();
    const S = saveObj();
    const hpLv = (S.upgrades && S.upgrades.hp) || (S.up && S.up.hp) || 0;
    return Math.round(130 + hpLv * 60 + (S.stage || 0) * 90);
  }

  function unitPow(def) {
    const St = State();
    if (typeof St.unitPow === 'function') return St.unitPow(def);
    const S = saveObj();
    const lv = (S.units && S.units[def.id]) || (S.unitLv && S.unitLv[def.id]) || 1;
    return Math.pow(1.16, lv - 1) * globalPow();
  }

  function sfx(name, opt) {
    const A = Audio();
    if (typeof A.play === 'function') A.play(name, opt);
  }

  function vib(type) {
    const P = Plat();
    if (typeof P.vibrateShort === 'function') {
      try { P.vibrateShort(type || 'medium'); } catch (_) { try { P.vibrateShort(); } catch (__) {} }
    }
  }

  function fxBurst(x, y, col, count, speed) {
    const F = FX();
    if (typeof F.burst === 'function') F.burst(x, y, col, count, speed);
  }

  function fxRing(x, y, col, rMax, lw) {
    const F = FX();
    if (typeof F.ring === 'function') F.ring(x, y, col, rMax, lw);
  }

  function fxFloat(x, y, text, col, size, isCrit) {
    const F = FX();
    if (typeof F.floatTxt === 'function') F.floatTxt(x, y, text, col, size, isCrit);
  }

  function fxSlash(x, y, dir, col) {
    const F = FX();
    if (typeof F.slash === 'function') F.slash(x, y, dir, col);
  }

  function fxPillar(x, y, col, label) {
    const F = FX();
    if (typeof F.pillar === 'function') F.pillar(x, y, col, label);
  }

  function fxLightning(x, y) {
    const F = FX();
    if (typeof F.lightning === 'function') F.lightning(x, y);
  }

  function fxShake(amount) {
    const F = FX();
    if (typeof F.shake === 'function') F.shake(amount);
  }

  function fxFreeze(sec) {
    const F = FX();
    if (typeof F.freeze === 'function') F.freeze(sec);
  }

  function fxToast(msg, col) {
    const F = FX();
    if (typeof F.toast === 'function') F.toast(msg, col);
    else rt().toast = { msg, col: col || '#ffe078', t: 1.6 };
  }

  function fxBanner(title, sub, col, dur) {
    const F = FX();
    if (typeof F.banner === 'function') F.banner(title, sub, col, dur);
    const B = rt().B;
    if (B) B.popBanner = { txt: title, sub: sub || '', col: col || '#ffe078', t: dur || 1.5 };
  }

  function fxCoinArc(x, y, tx, ty, isGem, val) {
    const F = FX();
    if (typeof F.spawnCoinArc === 'function') F.spawnCoinArc(x, y, tx, ty, isGem, val);
    const B = rt().B;
    if (B && Array.isArray(B.coinsFx)) {
      B.coinsFx.push({ x, y, sx: x, sy: y, tx, ty, t: 0, dur: 0.55, isGem: !!isGem, val: val || 0 });
    }
  }

  function fxConfetti(cx, cy, count) {
    const F = FX();
    if (typeof F.confettiBurst === 'function') F.confettiBurst(cx, cy, count);
  }

  function recordStat(key, delta) {
    const S = saveObj();
    if (!S.stats) S.stats = { wins: 0, totalSummons: 0, bestCombo: 0, mythicPulled: 0, seenUnits: {}, seenEnemies: {} };
    S.stats[key] = (S.stats[key] || 0) + delta;
  }

  function markSeen(bucket, id) {
    const S = saveObj();
    if (!S.stats) S.stats = { wins: 0, totalSummons: 0, bestCombo: 0, mythicPulled: 0, seenUnits: {}, seenEnemies: {} };
    if (!S.stats[bucket]) S.stats[bucket] = {};
    S.stats[bucket][id] = (S.stats[bucket][id] || 0) + 1;
  }

  function getCardPool() {
    const D = Data();
    return D.DRAFT_CARDS || D.ROGUE_CARDS || [];
  }

  function getSynergyTable() {
    const D = Data();
    return D.SYNERGIES || {
      API:  { name: 'Sinergi API',  desc: '+20% ATK & efek bakar',   apply: (b) => { b.buff.atk += 0.20; b.buff.burn = (b.buff.burn || 0) + 1; } },
      ES:   { name: 'Sinergi ES',   desc: '+20% Slow & +15% Mana',   apply: (b) => { b.buff.slow = Math.min(0.65, b.buff.slow + 0.20); b.buff.mana += 0.15; } },
      HOKI: { name: 'Sinergi HOKI', desc: '+10% Luck & +20% Emas',   apply: (b) => { b.buff.luck += 10; b.buff.gold += 0.20; } },
      BAJA: { name: 'Sinergi BAJA', desc: '+25% HP & pulih kastil',  apply: (b) => { b.buff.hp += 0.25; b.pHp = Math.min(b.pMax, b.pHp + b.pMax * 0.15); } }
    };
  }

  // ===================== Public Helpers =====================
  function getSpawnPositions() {
    return {
      playerX: PLAYER_SPAWN_X,
      enemyX: ENEMY_SPAWN_X,
      laneY: laneY()
    };
  }

  function adsSuppressed() {
    const B = rt().B;
    if (!B) return false;
    return !!(B.isFtue && B.waveIdx === 1 && B.t < FTUE_AD_SUPPRESS_SEC);
  }

  function getActiveSynergies() {
    const B = rt().B;
    if (!B || !B.synergies) return [];
    return Object.keys(B.synergies).filter(k => B.synergies[k]);
  }

  // ===================== Odds & Summoning =====================
  function currentOdds(isPityBoost) {
    const D = Data();
    const B = rt().B;
    const tiers = D.ALTAR_TIERS || [{ lv: 1, cost: 8, odds: [68, 25, 6, 1] }];
    const lv = B ? B.altarLv : 1;
    const tier = tiers[Math.min(tiers.length - 1, Math.max(0, lv - 1))];
    const bonus = luckBonus() + (B ? B.buff.luck : 0);
    const o = tier.odds.slice();
    const shift = Math.min(o[0] - 4, bonus);
    if (shift > 0) {
      o[0] -= shift;
      o[1] += Math.round(shift * 0.35);
      o[2] += Math.round(shift * 0.40);
      o[3] += Math.max(1, shift - Math.round(shift * 0.35) - Math.round(shift * 0.40));
    }
    if (isPityBoost) {
      // Guarantee Rare+ (common=0) and double Epic/Mythic odds
      o[0] = 0;
      o[2] = Math.max(12, Math.round(o[2] * 2));
      o[3] = Math.max(6, Math.round(o[3] * 2));
    }
    return o;
  }

  function rollAllyUnit(opts) {
    const D = Data();
    const allies = D.ALLIES || [];
    if (!allies.length) return null;

    const options = (typeof opts === 'boolean') ? { forceMythic: opts } : (opts || {});
    if (options.forceId) {
      const found = allies.find(u => u.id === options.forceId);
      if (found) return found;
    }
    if (options.forceMythic) {
      return allies.find(u => u.rarity === 3) || allies[allies.length - 1];
    }
    if (options.forceLuckySpark) {
      const high = allies.filter(u => u.id === 'dragon' || u.id === 'lion');
      if (high.length) return high[Math.floor(Math.random() * high.length)];
    }

    const o = currentOdds(!!options.pityBoost);
    const total = o[0] + o[1] + o[2] + o[3];
    const r = Math.random() * total;
    let rar = 0, acc = o[0];
    if (r >= acc) { acc += o[1]; rar = 1; }
    if (r >= acc) { acc += o[2]; rar = 2; }
    if (r >= acc) { rar = 3; }

    if (options.pityBoost && rar < 1) rar = 1;
    let pool = allies.filter(u => u.rarity === rar);
    if (!pool.length) pool = allies;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function spawnAlly(def, star, customX, customY) {
    const B = rt().B;
    const D = Data();
    if (!B || !def) return null;
    const st = Math.max(1, Math.min(3, star || 1));
    const statM = STAR_STAT_MULT[st] || 1.0;
    const sizeM = STAR_SIZE_MULT[st] || 1.0;
    const hp = def.hp * unitPow(def) * (1 + B.buff.hp) * statM;
    const x = (typeof customX === 'number') ? customX : PLAYER_SPAWN_X + (Math.random() - 0.5) * 10;
    const y = (typeof customY === 'number') ? customY : laneY() + (Math.random() - 0.5) * 62;

    const unit = {
      side: 1, def, star: st, sizeMult: sizeM,
      x, y,
      hp, max: hp, cd: 0.22, walk: Math.random() * 6,
      atkT: 0, hitT: 0, slowT: 0, burnT: 0,
      spawnT: 0.30, stepPrev: 0, dying: 0,
      evolveGlow: st >= 2 ? 1 : 0
    };
    B.units.push(unit);
    markSeen('seenUnits', def.id);
    recordStat('totalSummons', 1);

    const rc = (D.RARITY && D.RARITY[def.rarity]) || { col: '#ffe078', light: '#fff7cc' };
    fxRing(x, y, rc.col, def.rarity >= 2 ? 56 : 28, def.rarity >= 2 ? 4 : 2.5);
    fxBurst(x, y - 12, rc.light, def.rarity >= 2 ? 16 : 6, def.rarity >= 2 ? 110 : 80);

    if (def.rarity >= 3) {
      fxPillar(x, y, rc.col, 'MITOS!');
      fxBanner('MITOS! ' + def.name.toUpperCase(), 'Kekuatan Legenda!', rc.col, 1.75);
      fxShake(9);
      fxFreeze(0.08);
      fxConfetti(x, y - 30, 18);
      vib('heavy');
      sfx('summon_mythic');
      recordStat('mythicPulled', 1);
    } else if (def.rarity === 2) {
      fxPillar(x, y, rc.col, 'EPIK!');
      fxBanner('EPIK! ' + def.name.toUpperCase(), '', rc.col, 1.45);
      fxShake(5);
      fxFreeze(0.045);
      vib('medium');
      sfx('summon_epic');
    } else if (def.rarity === 1) {
      sfx('summon_rare');
    } else {
      sfx('summon_common');
    }

    return unit;
  }

  // ===================== Auto Star Evolution (3-of-a-kind) =====================
  function checkAutoEvolution() {
    const B = rt().B;
    if (!B) return false;
    let evolvedAny = false;

    for (let star = 1; star < 3; star++) {
      const buckets = {};
      for (const u of B.units) {
        if (u.side === 1 && u.hp > 0 && u.dying === 0 && !u.dead && (u.star || 1) === star) {
          const k = u.def.id;
          if (!buckets[k]) buckets[k] = [];
          buckets[k].push(u);
        }
      }
      for (const k of Object.keys(buckets)) {
        const list = buckets[k];
        if (list.length >= 3) {
          // Consume 3 matching units, spawn 1 evolved unit at centroid
          const chosen = list.slice(0, 3);
          const avgX = (chosen[0].x + chosen[1].x + chosen[2].x) / 3;
          const avgY = (chosen[0].y + chosen[1].y + chosen[2].y) / 3;
          const def = chosen[0].def;
          const nextStar = star + 1;

          for (const c of chosen) {
            c.dead = true;
            c.hp = 0;
            c.dying = 0;
            fxBurst(c.x, c.y - 16, '#ffe078', 10, 95);
          }

          B.units = B.units.filter(u => !chosen.includes(u));
          const merged = spawnAlly(def, nextStar, avgX, avgY);
          if (merged) {
            merged.spawnT = 0.42;
            merged.evolveGlow = 1;
            fxRing(avgX, avgY, '#ffe078', 74, 5);
            fxPillar(avgX, avgY, '#ffe078', `★${nextStar}`);
            fxBurst(avgX, avgY - 22, '#fff2b0', 22, 130);
            fxFloat(avgX, avgY - 56, `EVOLUSI ★${nextStar}!`, '#ffe078', 18, true);
            fxShake(nextStar === 3 ? 10 : 7);
            fxFreeze(nextStar === 3 ? 0.09 : 0.06);
            vib('heavy');
            sfx('evolve');
            evolvedAny = true;
          }
        }
      }
    }
    return evolvedAny;
  }

  function doSummon() {
    const B = rt().B;
    if (!B || B.state !== 'battle' || B.mana < 4) return false;

    B.mana -= 4;
    B.summonBump = 0.18;
    B.summonCount = (B.summonCount || 0) + 1;
    B.ult = Math.min(100, B.ult + 4);

    // Check Lucky Star Pity Gauge (0..6)
    const isPityReady = B.pity >= PITY_MAX;
    let def = null;

    if (B.isFtue && B.ftueStep === 0) {
      // FTUE Step 0 -> First tap spawns Twin Summon (Cat + Owl)
      const allies = Data().ALLIES || [];
      const cat = allies.find(u => u.id === 'cat') || rollAllyUnit();
      const owl = allies.find(u => u.id === 'owl') || rollAllyUnit();
      spawnAlly(cat, 1, PLAYER_SPAWN_X + 6, laneY() - 12);
      spawnAlly(owl, 1, PLAYER_SPAWN_X - 4, laneY() + 14);
      fxFloat(PLAYER_SPAWN_X + 12, laneY() - 48, 'KEMBAR x2!', '#ffe078', 16, true);
      B.ftueStep = 1;
      B.pity = Math.min(PITY_MAX, B.pity + 1);
      checkAutoEvolution();
      return true;
    }

    if (B.isFtue && B.ftueStep === 1) {
      // 2nd summon advances toward Lucky Spark
      def = rollAllyUnit({ pityBoost: isPityReady });
      spawnAlly(def, 1);
      B.ftueStep = 2;
    } else if (B.isFtue && B.ftueStep === 2) {
      // By 3rd summon guarantee Lucky Spark Epic/Mythic Dragon or Lion!
      def = rollAllyUnit({ forceLuckySpark: true });
      spawnAlly(def, 1);
      fxPillar(PLAYER_SPAWN_X, laneY(), '#f5b222', 'HOKI!');
      fxFloat(PLAYER_SPAWN_X + 16, laneY() - 62, 'LUCKY SPARK!', '#ffe078', 17, true);
      fxFreeze(0.08);
      fxShake(9);
      B.ftueStep = 3; // Next cue: pulse ALTAR upgrade once mana >= 8
    } else {
      if (isPityReady) {
        def = rollAllyUnit({ pityBoost: true });
        spawnAlly(def, 1);
        B.pity = 0;
        fxRing(PLAYER_SPAWN_X, laneY(), '#ffe078', 68, 4.5);
        fxBurst(PLAYER_SPAWN_X, laneY() - 20, '#ffe078', 20, 120);
        fxFloat(PLAYER_SPAWN_X + 12, laneY() - 56, 'HOKI PENUH!', '#ffe078', 18, true);
        fxFreeze(0.05);
        fxShake(6);
      } else {
        def = rollAllyUnit();
        spawnAlly(def, 1);
      }
    }

    if (!isPityReady) {
      const pityGain = B.buff.hokiPity ? 2 : 1;
      B.pity = Math.min(PITY_MAX, (B.pity || 0) + pityGain);
    }

    // Twin summon chance from draft buffs
    if (B.buff.twin > 0 && Math.random() < B.buff.twin) {
      spawnAlly(rollAllyUnit(), 1);
      fxFloat(PLAYER_SPAWN_X + 14, laneY() - 48, 'KEMBAR x2!', '#ffe078', 15, true);
    }

    checkAutoEvolution();
    return true;
  }

  function upgradeAltar() {
    const B = rt().B;
    const D = Data();
    const tiers = D.ALTAR_TIERS || [];
    if (!B || B.state !== 'battle' || B.altarLv >= tiers.length) return false;
    const cost = tiers[B.altarLv - 1].cost;
    if (B.mana < cost) {
      fxToast(`Butuh ${cost} Mana untuk naik Altar!`, '#ffe078');
      return false;
    }
    B.mana -= cost;
    B.altarLv++;
    if (B.isFtue && B.ftueStep === 3) {
      B.ftueStep = 4; // Done prompting altar
    }
    fxRing(pCastleX() + 18, laneY() - 10, '#ffe078', 72, 4);
    fxBurst(pCastleX() + 18, laneY() - 24, '#ffe078', 16, 100);
    fxFloat(pCastleX() + 36, laneY() - 68, `ALTAR Lv.${B.altarLv}!`, '#ffe078', 18, true);
    sfx('altar');
    vib('light');
    return true;
  }

  function fireUltimate() {
    const B = rt().B;
    const D = Data();
    if (!B || B.state !== 'battle' || B.ult < 100) return false;

    B.ult = 0;
    B.feverT = FEVER_DURATION;
    fxShake(11);
    fxFreeze(0.08);
    vib('heavy');
    sfx('fever');

    const stages = D.STAGES || [{ mul: 1 }];
    const st = stages[Math.min(stages.length - 1, saveObj().stage || 0)] || { mul: 1 };
    const dmg = 64 * globalPow() * (1 + B.buff.atk) * st.mul;

    for (const u of B.units) {
      if (u.side === -1 && u.hp > 0 && !u.dead) {
        fxLightning(u.x, u.y);
        u.hp -= dmg;
        u.hitT = 0.22;
        u.slowT = Math.max(u.slowT, 2.2);
        // Heavy knockback push!
        u.x = Math.min(ENEMY_SPAWN_X + 12, u.x + 56);
        fxBurst(u.x, u.y - 14, '#ffe078', 10, 110);
      }
    }
    fxRing(PLAYER_SPAWN_X, laneY() - 10, '#6ec4ff', 220, 6);
    fxBanner('FEVER OVERDRIVE!', '+45% Serang · +30% Mana (6d)', '#ffe078', 1.8);
    return true;
  }

  // ===================== Synergy-Tagged Roguelike Draft =====================
  function openRoguelikeDraft() {
    const B = rt().B;
    if (!B) return;
    const pool = getCardPool().slice().sort(() => Math.random() - 0.5);
    B.draft = pool.slice(0, 3);
    B.draftT = 0;
    B.state = 'draft';
    sfx('card');
  }

  function applyDraftCardObj(B, card) {
    if (!card) return;
    if (typeof card.apply === 'function') card.apply(B);
    const tag = card.tag || card.synergy;
    if (tag) {
      if (!B.tags) B.tags = {};
      if (!B.synergies) B.synergies = {};
      B.tags[tag] = (B.tags[tag] || 0) + 1;
      if (B.tags[tag] >= 2 && !B.synergies[tag]) {
        const synTable = getSynergyTable();
        const syn = synTable[tag];
        if (syn) {
          B.synergies[tag] = true;
          if (typeof syn.apply === 'function') syn.apply(B);
          fxBanner(`${syn.name} AKTIF!`, syn.desc || '', '#ffe078', 1.9);
          sfx('evolve');
          fxConfetti(screenW() / 2, laneY() - 40, 20);
        }
      }
    }
  }

  function pickDraftCard(idx) {
    const B = rt().B;
    if (!B || !B.draft) return;
    if (idx === -1) {
      B.draft.forEach(c => applyDraftCardObj(B, c));
      fxToast('Semua 3 Kartu & Buff Aktif!', '#ffe078');
    } else {
      const c = B.draft[idx];
      applyDraftCardObj(B, c);
      if (c) fxToast((c.name || 'Buff') + ' aktif!', '#7ae8a4');
    }
    B.draft = null;
    B.state = 'battle';
    startNextWave();
  }

  // ===================== Waves & Boss =====================
  function startNextWave() {
    const B = rt().B;
    if (!B || B.waveIdx >= B.waves.length) return;
    const w = B.waves[B.waveIdx];
    B.waveIdx++;
    B.waveQueue = w.enemies.map(k => ({ key: k, mul: w.mul, gap: w.gap }));
    B.nextSpawn = 0.6;
    if (w.isBoss) {
      fxBanner('BOSS DATANG!', 'Waspadai Tebasan Merah!', '#ff5947', 2.4);
      fxShake(8);
      sfx('boss');
      vib('heavy');
    } else {
      fxBanner(`GELOMBANG ${B.waveIdx} / ${B.waves.length}`, '', '#ffe078', 1.5);
    }
  }

  function spawnEnemy(key, mul) {
    const B = rt().B;
    const D = Data();
    if (!B) return null;
    const enemies = D.ENEMIES || {};
    const def = enemies[key] || enemies.goblin;
    if (!def) return null;

    const hp = def.hp * mul;
    const x = ENEMY_SPAWN_X + (Math.random() - 0.5) * 10;
    const y = laneY() + (Math.random() - 0.5) * 58;
    const unit = {
      side: -1, def, mul, x, y,
      hp, max: hp, cd: 0.4, walk: Math.random() * 6,
      atkT: 0, hitT: 0, slowT: 0, burnT: 0,
      spawnT: 0.25, stepPrev: 0, dying: 0,
      // Boss telegraph & phase burst state
      atkCount: 0, bossWindup: 0, bossRingR: 0,
      phase66: false, phase33: false
    };
    B.units.push(unit);
    markSeen('seenEnemies', key);
    fxRing(x, y, def.boss ? '#dc443a' : '#c27dff', def.boss ? 62 : 24, 3);
    if (def.boss) {
      B.bossRef = unit;
      fxShake(7);
      sfx('boss');
    }
    return unit;
  }

  // ===================== Battle Lifecycle =====================
  function startBattle(stageIdx) {
    const St = rt();
    const S = saveObj();
    const D = Data();
    const stages = D.STAGES || [];
    if (typeof stageIdx === 'number' && stageIdx >= 0 && stageIdx < stages.length) {
      S.stage = stageIdx;
      persist();
    }
    const idx = Math.max(0, Math.min(stages.length - 1, S.stage || 0));
    const st = stages[idx] || { eHp: 1400, mul: 1.32, reward: 85, gems: 15 };

    St.screen = 'battle';
    St.paused = false;
    St.holdSummon = false;
    holdTimer = 0;

    const amb = [];
    for (let i = 0; i < 12; i++) {
      amb.push({
        x: Math.random() * screenW(),
        y: 60 + Math.random() * 480,
        vx: 10 + Math.random() * 14,
        ph: Math.random() * 6.28,
        r: 2 + Math.random() * 2.2,
        col: i % 3 ? '#fff7cc' : '#b8ff9e'
      });
    }

    const isFtue = (idx === 0 && !S.ftueDone);
    const maxHp = castleMaxHp();

    St.B = {
      t: 0,
      stageIdx: idx,
      mana: isFtue ? 12.0 : 5.0,
      manaMax: 30,
      altarLv: 1,
      pHp: maxHp, pMax: maxHp,
      eHp: st.eHp, eMax: st.eHp,
      pFlash: 0, eFlash: 0, goldBump: 0,
      units: [], projs: [], coinsFx: [], amb,
      waves: typeof D.getStageWaves === 'function' ? D.getStageWaves(idx) : [],
      waveIdx: 0, waveQueue: [], nextSpawn: 1.2,
      endlessT: 0, wavePauseT: 0,
      buff: { atk: 0, hp: 0, mana: 0, luck: 0, twin: 0, slow: 0, crit: 0.08, gold: 0, burn: 0, hokiPity: false },
      tags: {}, synergies: {},
      draft: null, draftT: 0,
      ult: 0, feverT: 0,
      pity: 0, pityMax: PITY_MAX,
      combo: 0, comboT: 0,
      goldRun: 0, kills: 0, summonCount: 0,
      speedOn: (S.speedRuns || 0) > 0,
      manaAdUsed: false, mythicAdUsed: false, revived: false,
      isFtue, ftueStep: 0,
      bossRef: null,
      enemyHpPctLeft: 100,
      starsEarned: 0,
      summonBump: 0, popBanner: null,
      state: 'battle',
      rewardGold: 0, rewardGems: 0
    };

    if ((S.speedRuns || 0) > 0) {
      S.speedRuns--;
      persist();
    }
    if (typeof FX().reset === 'function') FX().reset();
    startNextWave();
    return St.B;
  }

  function finishBattle(win) {
    const B = rt().B;
    const S = saveObj();
    const D = Data();
    if (!B) return;

    B.state = win ? 'win' : 'lose';
    const fxObj = FX();
    if (fxObj && Array.isArray(fxObj.banners)) fxObj.banners.length = 0;
    S.runs = (S.runs || 0) + 1;
    B.enemyHpPctLeft = win ? 0 : Math.max(1, Math.min(100, Math.round((B.eHp / Math.max(1, B.eMax)) * 100)));

    const stages = D.STAGES || [];
    const st = stages[Math.min(stages.length - 1, B.stageIdx || S.stage || 0)] || { reward: 85, gems: 15 };
    B.rewardGold = Math.round((B.goldRun + (win ? st.reward : 12)) * (1 + B.buff.gold));

    let stars = 0;
    if (win) {
      stars = 1;
      if (B.pHp >= B.pMax * 0.5) stars = 2;
      if (B.pHp >= B.pMax * 0.8 || B.t <= 115) stars = 3;
      B.starsEarned = stars;
      B.rewardGems = st.gems || 15;

      S.wins = (S.wins || 0) + 1;
      recordStat('wins', 1);
      if (Array.isArray(S.stageStars)) {
        const sIdx = B.stageIdx || S.stage || 0;
        S.stageStars[sIdx] = Math.max(S.stageStars[sIdx] || 0, stars);
      }
      const best = typeof S.bestStage === 'number' ? S.bestStage : (S.maxStage || 0);
      const sIdx = B.stageIdx || S.stage || 0;
      if (sIdx === best && best < stages.length - 1) {
        if (typeof S.bestStage === 'number') S.bestStage = best + 1;
        S.maxStage = best + 1;
      }
      fxConfetti(screenW() / 2, 220, 36);
      sfx('victory');
    } else {
      B.starsEarned = 0;
      B.rewardGems = 0;
      sfx('defeat');
    }
    persist();
    vib(win ? 'heavy' : 'medium');
  }

  function reviveBattle() {
    const B = rt().B;
    if (!B || B.revived) return false;
    B.revived = true;
    B.state = 'battle';
    B.pHp = Math.min(B.pMax, Math.round(B.pMax * 0.55));
    B.pFlash = 0.25;

    // Clear / heavily push back nearby enemies threatening the castle
    const clearLine = PLAYER_SPAWN_X + 125;
    for (const u of B.units) {
      if (u.side === -1 && u.hp > 0 && !u.dead) {
        if (u.x <= clearLine && !u.def.boss) {
          u.hp = 0;
          fxBurst(u.x, u.y - 16, '#6ec4ff', 10, 110);
        } else {
          u.x = Math.min(ENEMY_SPAWN_X + 12, u.x + 85);
          u.slowT = Math.max(u.slowT, 2.0);
          fxBurst(u.x, u.y - 16, '#ffe078', 8, 90);
        }
      }
    }
    fxRing(PLAYER_SPAWN_X, laneY(), '#6ec4ff', 160, 6);
    fxBanner('BANGKIT!', '55% HP Kastil Pulih!', '#6ec4ff', 1.8);
    fxShake(8);
    sfx('fever');
    vib('heavy');
    return true;
  }

  function claimEnd(doubleGold) {
    const B = rt().B;
    const S = saveObj();
    if (!B) return { gold: 0, gems: 0 };
    const goldGain = doubleGold ? B.rewardGold * 2 : B.rewardGold;
    const gemGain = B.rewardGems || 0;
    S.gold = (S.gold || 0) + goldGain;
    S.gems = (S.gems || 0) + gemGain;
    persist();
    sfx(gemGain > 0 ? 'gem' : 'coin');
    return { gold: goldGain, gems: gemGain };
  }

  // ===================== Boss Phase Bursts =====================
  function checkBossPhaseBursts(u) {
    if (!u.def || !u.def.boss || u.max <= 0) return;
    const pct = u.hp / u.max;
    const B = rt().B;
    if (!B) return;

    if (!u.phase66 && pct <= 0.66) {
      u.phase66 = true;
      const gVal = Math.round((u.def.gold || 60) * 0.45 * u.mul);
      B.goldRun += gVal;
      fxCoinArc(u.x, u.y - 24, 52, 82, false, gVal);
      fxBurst(u.x, u.y - 20, '#ffe078', 18, 125);
      fxFloat(u.x, u.y - 52, `PHASE! +${gVal}`, '#ffe078', 16, true);
      fxShake(6);
      sfx('coin');
    }
    if (!u.phase33 && pct <= 0.33) {
      u.phase33 = true;
      const gVal = Math.round((u.def.gold || 60) * 0.6 * u.mul);
      B.goldRun += gVal;
      fxCoinArc(u.x, u.y - 24, 52, 82, false, gVal);
      fxBurst(u.x, u.y - 20, '#ff8778', 22, 135);
      fxFloat(u.x, u.y - 52, `MURKA! +${gVal}`, '#ff8778', 16, true);
      fxShake(8);
      sfx('boss');
    }
  }

  // ===================== Hit Application =====================
  function applyHit(u, tgt, dmg, isCrit) {
    const B = rt().B;
    if (!B) return;
    if (u.def.splash) {
      fxRing(tgt.x, tgt.y - 12, u.side === 1 ? '#ffe078' : '#ff5947', u.def.splash, 3);
      for (const o of B.units) {
        if (o.side !== u.side && o.hp > 0 && o.dying === 0 && Math.hypot(o.x - tgt.x, o.y - tgt.y) <= u.def.splash) {
          o.hp -= dmg;
          o.hitT = 0.12;
          if (u.def.knock) o.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, o.x + u.side * u.def.knock));
          if (u.side === 1 && B.buff.burn > 0) o.burnT = Math.max(o.burnT || 0, 2.5);
          checkBossPhaseBursts(o);
        }
      }
    } else {
      tgt.hp -= dmg;
      tgt.hitT = 0.12;
      if (u.def.knock) tgt.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, tgt.x + u.side * u.def.knock));
      if (u.side === 1 && B.buff.burn > 0) tgt.burnT = Math.max(tgt.burnT || 0, 2.5);
      checkBossPhaseBursts(tgt);
    }
    fxBurst(tgt.x - u.side * 8, tgt.y - 16, isCrit ? '#ffe078' : '#fff0cc', isCrit ? 7 : 4, isCrit ? 85 : 60);
    if (isCrit) {
      fxFloat(tgt.x, tgt.y - 38, Math.round(dmg) + '!', '#ffe078', 15, true);
      sfx('crit');
      fxFreeze(0.02);
    } else {
      sfx(u.def.id === 'dragon' ? 'fire' : (u.def.id === 'fox' ? 'ice' : 'hit'));
    }
  }

  // ===================== Main Battle Simulation =====================
  function simBattle(dt) {
    const St = rt();
    const B = St.B;
    const S = saveObj();
    const D = Data();
    if (!B) return;

    B.t += dt;

    // Fever Overdrive countdown
    if (B.feverT > 0) B.feverT = Math.max(0, B.feverT - dt);
    const feverManaMult = B.feverT > 0 ? 1.30 : 1.0;
    const feverAtkMult  = B.feverT > 0 ? 1.45 : 1.0;

    // Combo window decay
    if (B.comboT > 0) {
      B.comboT -= dt;
      if (B.comboT <= 0) {
        B.combo = 0;
        B.comboT = 0;
      }
    }

    // Mana regeneration (with Fever overdrive boost)
    const mRate = manaRateBase() * (1 + B.buff.mana) * feverManaMult;
    if (B.mana < B.manaMax) B.mana = Math.min(B.manaMax, B.mana + mRate * dt);

    B.pFlash = Math.max(0, B.pFlash - dt);
    B.eFlash = Math.max(0, B.eFlash - dt);
    B.goldBump = Math.max(0, B.goldBump - dt);
    B.summonBump = Math.max(0, B.summonBump - dt);
    if (B.popBanner) {
      B.popBanner.t -= dt;
      if (B.popBanner.t <= 0) B.popBanner = null;
    }

    // Ambient sunlit sparkles
    for (const a of B.amb) {
      a.x += a.vx * dt;
      a.y += Math.sin(St.T * 2 + a.ph) * 8 * dt;
      if (a.x > screenW() + 10) {
        a.x = -10;
        a.y = 60 + Math.random() * 480;
      }
    }

    // Flying coin arcs
    for (const c of B.coinsFx) {
      c.t += dt;
      const k = Math.min(1, c.t / c.dur);
      const e = 1 - Math.pow(1 - k, 2);
      c.x = c.sx + (c.tx - c.sx) * e;
      c.y = c.sy + (c.ty - c.sy) * e - Math.sin(k * Math.PI) * 65;
      if (k >= 1) {
        c.done = true;
        B.goldBump = 0.16;
      }
    }
    B.coinsFx = B.coinsFx.filter(c => !c.done);

    // Hold-to-summon
    if (St.holdSummon) {
      holdTimer -= dt;
      if (holdTimer <= 0) {
        if (doSummon()) holdTimer = 0.24;
        else holdTimer = 0.08;
      }
    }

    // Wave spawning
    if (B.waveQueue.length > 0) {
      B.nextSpawn -= dt;
      if (B.nextSpawn <= 0) {
        const q = B.waveQueue.shift();
        spawnEnemy(q.key, q.mul);
        B.nextSpawn = q.gap;
      }
    } else {
      const enemiesAlive = B.units.some(u => u.side === -1 && u.hp > 0 && !u.dead);
      if (!enemiesAlive) {
        // Mark FTUE done once Wave 1 is cleared
        if (B.isFtue && B.waveIdx === 1 && !S.ftueDone) {
          S.ftueDone = true;
          B.isFtue = false;
          persist();
        }
        if (B.waveIdx < B.waves.length) {
          B.wavePauseT += dt;
          if (B.wavePauseT >= 0.7) {
            B.wavePauseT = 0;
            openRoguelikeDraft();
            return;
          }
        } else {
          B.endlessT += dt;
          if (B.endlessT >= 5.5) {
            B.endlessT = 0;
            const stages = D.STAGES || [{ mul: 1 }];
            const m = (stages[Math.min(stages.length - 1, B.stageIdx || 0)] || { mul: 1 }).mul;
            B.waveQueue.push(
              { key: 'orc', mul: m, gap: 0.9 },
              { key: 'skel', mul: m, gap: 0.9 },
              { key: 'goblin', mul: m, gap: 0.9 }
            );
          }
        }
      }
    }

    // Combat AI
    const ly = laneY();
    const pbx = pCastleX() + 30;
    const ebx = eCastleX() - 30;

    for (const u of B.units) {
      if (u.dying > 0) {
        u.dying -= dt;
        u.x -= u.side * 55 * dt;
        u.y -= 20 * dt;
        continue;
      }
      if (u.hp <= 0) continue;

      u.spawnT = Math.max(0, u.spawnT - dt);
      u.hitT = Math.max(0, u.hitT - dt);
      u.atkT = Math.max(0, u.atkT - dt);
      u.slowT = Math.max(0, u.slowT - dt);

      // Burn DoT from API synergy
      if (u.side === -1 && u.burnT > 0) {
        u.burnT -= dt;
        u.hp -= 12 * globalPow() * dt;
        if (Math.random() < 0.14) fxBurst(u.x, u.y - 18, '#ff8a2b', 1, 35);
      }

      // Boss AoE Slam Telegraph countdown (0.8s crimson charge ring)
      if (u.def.boss && u.bossWindup > 0) {
        u.bossWindup -= dt;
        u.bossRingR = (1 - Math.max(0, u.bossWindup / BOSS_TELEGRAPH_DUR)) * 78;
        if (u.bossWindup <= 0) {
          u.bossWindup = 0;
          u.bossRingR = 0;
          const slamDmg = u.def.dmg * u.mul * 1.45;
          fxRing(u.x - 18, u.y - 6, '#dc443a', 82, 5.5);
          fxBurst(u.x - 18, u.y - 12, '#ff5947', 16, 120);
          fxShake(9);
          sfx('boss');
          for (const o of B.units) {
            if (o.side === 1 && o.hp > 0 && o.dying === 0 && Math.hypot(o.x - (u.x - 18), o.y - u.y) <= 84) {
              o.hp -= slamDmg;
              o.hitT = 0.2;
              o.x = Math.max(PLAYER_SPAWN_X - 18, o.x - 26);
            }
          }
          u.atkT = 0.32;
          u.cd = u.def.cd;
        }
        continue;
      }

      // Dragon trailing embers
      if (u.def.id === 'dragon' && Math.random() < 0.22) {
        fxBurst(u.x - 16, u.y - 26, '#ff8a2b', 1, 25);
      }

      const slowFactor = (u.side === -1)
        ? Math.max(0.38, 1 - B.buff.slow - (u.slowT > 0 ? 0.35 : 0))
        : 1;
      const hasteFactor = u.side === 1 ? feverAtkMult : 1;

      let tgt = null, best = 1e9;
      for (const o of B.units) {
        if (o.side === u.side || o.hp <= 0 || o.dying > 0) continue;
        const d = (o.x - u.x) * u.side;
        if (d > -12 && d < best) { best = d; tgt = o; }
      }
      const bx = u.side === 1 ? ebx : pbx;
      const dB = (bx - u.x) * u.side;
      u.cd -= dt * slowFactor * hasteFactor;

      if (tgt && best <= u.def.range) {
        if (u.cd <= 0) {
          // Boss telegraphs AoE slam on every 3rd attack!
          if (u.def.boss) {
            u.atkCount = (u.atkCount || 0) + 1;
            if (u.atkCount % 3 === 0) {
              u.bossWindup = BOSS_TELEGRAPH_DUR;
              u.bossRingR = 8;
              sfx('boss');
              continue;
            }
          }
          u.cd = u.def.cd;
          u.atkT = 0.26;
          const starM = u.side === 1 ? (STAR_STAT_MULT[u.star || 1] || 1.0) : 1.0;
          const baseDmg = u.side === 1
            ? u.def.dmg * unitPow(u.def) * (1 + B.buff.atk) * starM
            : u.def.dmg * u.mul;
          const isCrit = u.side === 1 && Math.random() < B.buff.crit;
          const dmg = isCrit ? baseDmg * 2 : baseDmg;

          if (u.def.proj) {
            B.projs.push({
              side: u.side, kind: u.def.proj,
              x: u.x + u.side * 12, y: u.y - 24, tx: tgt.x, ty: tgt.y - 18,
              t: 0, dur: 0.24, dmg, crit: isCrit, splash: u.def.splash || 0, slow: u.def.slow || 0
            });
            sfx(u.def.proj === 'ice' ? 'ice' : (u.def.proj === 'fire' ? 'fire' : 'arrow'));
          } else {
            fxSlash(tgt.x - u.side * 6, tgt.y - 22, u.side, u.def.rarity === 3 ? '#ffe078' : (u.def.boss ? '#ff5947' : '#ffffff'));
            sfx('slash');
            applyHit(u, tgt, dmg, isCrit);
          }
        }
      } else if (dB <= u.def.range) {
        if (u.cd <= 0) {
          u.cd = u.def.cd;
          u.atkT = 0.26;
          const starM = u.side === 1 ? (STAR_STAT_MULT[u.star || 1] || 1.0) : 1.0;
          const dmg = u.side === 1
            ? u.def.dmg * unitPow(u.def) * (1 + B.buff.atk) * starM
            : u.def.dmg * u.mul;
          if (u.side === 1) {
            B.eHp -= dmg;
            B.eFlash = 0.12;
            fxSlash(ebx + 6, ly - 12, 1, '#ffe078');
            fxBurst(ebx + 6, ly - 12, '#c29cff', 5, 70);
          } else {
            B.pHp -= dmg;
            B.pFlash = 0.12;
            fxShake(4);
            fxSlash(pbx - 6, ly - 12, -1, '#ff6b57');
            fxBurst(pbx - 6, ly - 12, '#87c9ff', 5, 70);
          }
          sfx('hit');
        }
      } else {
        u.x += u.side * u.def.spd * slowFactor * dt;
        const prevSin = Math.sin(u.walk * 9.5);
        u.walk += dt * slowFactor;
        const curSin = Math.sin(u.walk * 9.5);
        if (u.def.id !== 'dragon' && prevSin > 0 && curSin <= 0) {
          fxBurst(u.x - u.side * 8, u.y, '#d9c29c', 1, 20);
        }
      }
    }

    // Projectiles
    for (const p of B.projs) {
      p.t += dt;
      const k = Math.min(1, p.t / p.dur);
      const px = p.x + (p.tx - p.x) * k;
      const py = p.y + (p.ty - p.y) * k - Math.sin(k * Math.PI) * 28;
      if ((p.kind === 'fire' || p.kind === 'ice') && Math.random() < 0.55) {
        fxBurst(px, py, p.kind === 'ice' ? '#a6f0ff' : '#ff9f38', 1, 18);
      }
      if (p.t >= p.dur) {
        p.dead = true;
        if (p.splash > 0) {
          fxRing(p.tx, p.ty, p.kind === 'ice' ? '#70e0ff' : '#ff7b29', p.splash, 3);
          fxBurst(p.tx, p.ty, p.kind === 'ice' ? '#70e0ff' : '#ff7b29', 9, 85);
          for (const o of B.units) {
            if (o.side !== p.side && o.hp > 0 && o.dying === 0 && Math.hypot(o.x - p.tx, o.y - p.ty) <= p.splash + 16) {
              o.hp -= p.dmg;
              o.hitT = 0.12;
              if (p.slow > 0) o.slowT = Math.max(o.slowT, p.slow);
              if (p.side === 1 && B.buff.burn > 0) o.burnT = Math.max(o.burnT || 0, 2.5);
              checkBossPhaseBursts(o);
            }
          }
        } else {
          let hit = null, bd = 48;
          for (const o of B.units) {
            if (o.side !== p.side && o.hp > 0 && o.dying === 0) {
              const d = Math.hypot(o.x - p.tx, o.y - p.ty);
              if (d < bd) { bd = d; hit = o; }
            }
          }
          if (hit) {
            hit.hp -= p.dmg;
            hit.hitT = 0.12;
            fxBurst(hit.x, hit.y - 16, p.kind === 'arrow' ? '#92ff73' : '#c27dff', 4, 55);
            if (p.crit) fxFloat(hit.x, hit.y - 34, Math.round(p.dmg) + '!', '#ffe078', 15, true);
            checkBossPhaseBursts(hit);
          }
        }
      }
    }
    B.projs = B.projs.filter(p => !p.dead);

    // Deaths + Combo Counter (x2..x20) + bonus gold
    for (const u of B.units) {
      if (u.hp <= 0 && !u.dead) {
        u.dead = true;
        u.dying = 0.28;
        fxBurst(u.x, u.y - 16, u.side === 1 ? '#87c9ff' : '#c29cff', u.def.boss ? 26 : 9, u.def.boss ? 155 : 85);
        if (u.side === -1) {
          // Combo escalation
          B.combo = Math.min(COMBO_MAX, (B.combo || 0) + 1);
          B.comboT = COMBO_WINDOW;
          if (!S.stats) S.stats = { wins: 0, totalSummons: 0, bestCombo: 0, mythicPulled: 0, seenUnits: {}, seenEnemies: {} };
          if (B.combo > (S.stats.bestCombo || 0)) S.stats.bestCombo = B.combo;

          const comboBonus = B.combo >= 2 ? 1 + Math.min(0.6, (B.combo - 1) * 0.04) : 1;
          const gVal = Math.round(u.def.gold * u.mul * comboBonus);
          B.goldRun += gVal;
          B.kills++;
          B.ult = Math.min(100, B.ult + (u.def.boss ? 40 : 12));
          fxCoinArc(u.x, u.y - 20, 46, 84, false, gVal);
          fxFloat(u.x, u.y - 32, '+' + gVal, '#ffe078', 14, false);
          if (B.combo >= 2) {
            fxFloat(u.x, u.y - 50, `COMBO x${B.combo}!`, '#ffe078', B.combo >= 10 ? 17 : 14, true);
          }
          sfx('coin');
          if (u.def.boss) {
            fxFreeze(0.1);
            fxShake(12);
            fxConfetti(u.x, u.y - 20, 26);
          }
        }
      }
    }
    B.units = B.units.filter(u => !u.dead || u.dying > 0);

    if (B.eHp <= 0) {
      B.eHp = 0;
      finishBattle(true);
    } else if (B.pHp <= 0) {
      B.pHp = 0;
      finishBattle(false);
    }
  }

  // ===================== Live Menu Diorama (Background Skirmish) =====================
  function initMenuDiorama() {
    const D = Data();
    const ly = laneY();
    const allies = D.ALLIES || [];
    const enemies = D.ENEMIES || {};
    const cat = allies.find(u => u.id === 'cat') || { id: 'cat', img: 'ally_cat', size: 54, spd: 32 };
    const fox = allies.find(u => u.id === 'fox') || { id: 'fox', img: 'ally_fox', size: 56, spd: 28 };
    const gob = enemies.goblin || { id: 'goblin', img: 'enemy_goblin', size: 50, spd: 30 };

    const d = {
      t: 0,
      units: [
        { side: 1, def: cat, x: 112, y: ly - 6,  baseX: 112, walk: 0.4, atkT: 0, cd: 1.1 },
        { side: 1, def: fox, x: 146, y: ly + 14, baseX: 146, walk: 1.8, atkT: 0, cd: 1.6 },
        { side: -1, def: gob, x: 266, y: ly - 4, baseX: 266, walk: 0.9, atkT: 0, cd: 1.3 },
        { side: -1, def: gob, x: 294, y: ly + 12, baseX: 294, walk: 2.2, atkT: 0, cd: 1.7 }
      ],
      sparks: []
    };
    for (let i = 0; i < 14; i++) {
      d.sparks.push({
        x: Math.random() * screenW(),
        y: 60 + Math.random() * 520,
        vx: 8 + Math.random() * 12,
        ph: Math.random() * 6.28,
        r: 1.8 + Math.random() * 2.2,
        col: i % 2 ? '#fff7cc' : '#b8ff9e'
      });
    }
    rt().diorama = d;
    return d;
  }

  function updateMenuDiorama(dt) {
    const St = rt();
    if (!St.diorama) initMenuDiorama();
    const d = St.diorama;
    d.t += dt;

    for (const s of d.sparks) {
      s.x += s.vx * dt;
      s.y += Math.sin(d.t * 1.8 + s.ph) * 7 * dt;
      if (s.x > screenW() + 10) {
        s.x = -10;
        s.y = 60 + Math.random() * 520;
      }
    }

    for (const u of d.units) {
      u.walk += dt;
      u.atkT = Math.max(0, u.atkT - dt);
      u.cd -= dt;
      // Gentle looping skirmish patrol around the center bridge
      u.x = u.baseX + Math.sin(d.t * 0.9 + (u.side === 1 ? 0 : 1.5)) * 18;
      if (u.cd <= 0) {
        u.cd = 1.2 + Math.random() * 0.9;
        u.atkT = 0.24;
      }
    }
  }

  // ===================== Frame Update Entry =====================
  function update(dt) {
    const St = rt();
    St.T = (St.T || 0) + dt;

    if (typeof FX().update === 'function') {
      FX().update(dt);
    }

    if (St.adSim) {
      St.adSim.t -= dt;
      if (St.adSim.t <= 0) {
        const ok = St.adSim.onOk;
        St.adSim = null;
        if (typeof ok === 'function') ok();
      }
      return;
    }

    if (St.hidden || St.welcome || St.paused) return;

    if (St.screen === 'menu') {
      updateMenuDiorama(dt);
      return;
    }

    if (St.screen === 'battle' && St.B) {
      if (St.B.state === 'draft') {
        St.B.draftT += dt;
      } else if (St.B.state === 'battle') {
        const P = Plat();
        if (typeof P.reportTTIOnce === 'function') P.reportTTIOnce();
        // Respect hitStop freeze frames from FX if active
        const hitStop = FX().hitStop || 0;
        if (hitStop > 0) return;
        simBattle(dt * (St.B.speedOn ? 1.5 : 1));
      }
    }
  }

  g.SummonCombat = {
    PLAYER_SPAWN_X,
    ENEMY_SPAWN_X,
    PITY_MAX,
    FEVER_DURATION,
    getSpawnPositions,
    adsSuppressed,
    getActiveSynergies,
    currentOdds,
    rollAllyUnit,
    spawnAlly,
    checkAutoEvolution,
    doSummon,
    upgradeAltar,
    fireUltimate,
    openRoguelikeDraft,
    pickDraftCard,
    startNextWave,
    spawnEnemy,
    startBattle,
    finishBattle,
    reviveBattle,
    claimEnd,
    simBattle,
    initMenuDiorama,
    updateMenuDiorama,
    update
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* === src/screens/menu.js === */
/* =========================================================================
   SUMMON CLASH — First-Impression Main Menu & Modals
   Pure Canvas 2D (Zero DOM Dependencies, TikTok Mini Game Safe)
   Global: SummonMenuScreen
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  // Lazy getters so load order never captures undefined globals
  const Plat   = () => g.SummonPlatform || {};
  const Data   = () => g.SummonData || {};
  const State  = () => g.SummonState || {};
  const Audio  = () => g.SummonAudio || {};
  const FX     = () => g.SummonFX || {};
  const GFX    = () => g.SummonGFX || {};
  const Combat = () => g.SummonCombat || {};
  const Hub    = () => g.SummonHubScreen || {};

  // Local UI state for chapter browsing & 2-tap reset confirm
  let _browseStage = null;
  let _resetConfirmT = 0;

  function _W() { return State().W || 405; }
  function _H() { return State().H || 740; }
  function _LANE_Y() { return State().LANE_Y || 358; }
  function _P_CASTLE_X() { return State().P_CASTLE_X || 58; }
  function _E_CASTLE_X() { return State().E_CASTLE_X || 347; }
  function _INK() { return State().INK || '#241810'; }
  function _RT() { return State().RT || {}; }
  function _S() { return State().S || {}; }
  function _fmt(n) {
    return typeof State().fmt === 'function' ? State().fmt(n) : String(Math.floor(n || 0));
  }
  function _safeTop() {
    const rt = _RT();
    return Math.max(0, (rt.view && Number(rt.view.safeTop)) || 0);
  }

  function _todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function isDailyClaimable() {
    const S = _S();
    const daily = S.daily || { day: 0, lastClaim: '' };
    return daily.lastClaim !== _todayKey();
  }

  function _currentDailyIdx() {
    const S = _S();
    const daily = S.daily || { day: 0, lastClaim: '' };
    const rewards = Data().DAILY_REWARDS || [];
    const len = rewards.length || 7;
    return Math.max(0, Math.min(len - 1, Number(daily.day) || 0));
  }

  function _syncBrowseStage() {
    const stages = Data().STAGES || [];
    const S = _S();
    if (_browseStage === null || _browseStage < 0 || _browseStage >= stages.length) {
      _browseStage = Math.max(0, Math.min(Math.max(0, stages.length - 1), S.stage || 0));
    }
    return _browseStage;
  }

  function _sfxClick() {
    const A = Audio();
    if (typeof A.unlock === 'function') A.unlock();
    if (typeof A.play === 'function') A.play('click');
  }

  function _drawBgCover(ctx, img, W, H) {
    if (!img || !img.width || !img.height) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#78C7F0');
      grad.addColorStop(0.55, '#86C96E');
      grad.addColorStop(1, '#5A7B47');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const iw = img.width;
    const ih = img.height;
    const scale = Math.max(W / iw, H / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (W - dw) / 2;
    const dy = (H - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  // ===================== 1) Live Animated Diorama =====================
  function _drawDiorama(ctx, stage) {
    const G = GFX();
    const rt = _RT();
    const IMG = rt.IMG || {};
    const W = _W();
    const H = _H();
    const laneY = _LANE_Y();
    const T = rt.T || 0;

    _drawBgCover(ctx, IMG.bg, W, H);

    // Subtle biome mood tint matching selected chapter
    if (stage && stage.tint) {
      ctx.fillStyle = stage.tint;
      ctx.fillRect(0, 0, W, H);
    }

    // Warm storybook vignettes at top and bottom for crisp UI readability
    const topV = ctx.createLinearGradient(0, 0, 0, 175);
    topV.addColorStop(0, 'rgba(32, 18, 9, 0.52)');
    topV.addColorStop(0.65, 'rgba(32, 18, 9, 0.16)');
    topV.addColorStop(1, 'rgba(32, 18, 9, 0)');
    ctx.fillStyle = topV;
    ctx.fillRect(0, 0, W, 175);

    const botV = ctx.createLinearGradient(0, 405, 0, H);
    botV.addColorStop(0, 'rgba(32, 18, 9, 0)');
    botV.addColorStop(0.28, 'rgba(32, 18, 9, 0.24)');
    botV.addColorStop(1, 'rgba(28, 15, 7, 0.62)');
    ctx.fillStyle = botV;
    ctx.fillRect(0, 405, W, H - 405);

    // Castles cleanly framed at P_CASTLE_X=58 and E_CASTLE_X=347
    const pCastX = _P_CASTLE_X();
    const eCastX = _E_CASTLE_X();
    G.drawSprite(ctx, IMG.castle_player, pCastX, laneY + 12, 108, false, 1, {
      key: 'castle_player',
      shadowScale: 1.15
    });
    G.drawSprite(ctx, IMG.castle_enemy, eCastX, laneY + 12, 108, false, 1, {
      key: 'castle_enemy',
      shadowScale: 1.15
    });

    // Live skirmish units from RT.diorama
    const d = rt.diorama;
    if (d && Array.isArray(d.units)) {
      const sorted = d.units.slice().sort((a, b) => a.y - b.y);
      for (let i = 0; i < sorted.length; i++) {
        const u = sorted[i];
        const def = u.def || {};
        const spr = IMG[def.img];
        const isAtk = (u.atkT || 0) > 0;
        const bob = Math.abs(Math.sin((u.walk || 0) * 6.5)) * 4.5;
        const lunge = isAtk ? (u.side === 1 ? 6 : -6) * Math.sin((u.atkT / 0.24) * Math.PI) : 0;
        const tilt = isAtk ? (u.side === 1 ? 0.14 : -0.14) : Math.sin((u.walk || 0) * 6.5) * 0.04;
        const h = (def.size || 52) * 0.96;

        G.drawSprite(ctx, spr, u.x + lunge, u.y - bob, h, u.side === -1, 1, {
          key: def.img,
          tilt,
          shadowOffsetY: bob
        });

        // Subtle tiny clash spark on attack apex
        if (isAtk && u.atkT > 0.16 && u.atkT < 0.23) {
          ctx.save();
          ctx.globalAlpha = 0.78;
          G.circ(ctx, u.x + (u.side === 1 ? 20 : -20), u.y - h * 0.48, 4.5, '#FFE88A', 1.4, _INK());
          ctx.restore();
        }
      }
    }

    // Floating ambient meadow sparkles
    const sparks = (d && Array.isArray(d.sparks)) ? d.sparks : [];
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const pulse = 0.45 + 0.55 * Math.sin(T * 2.8 + (sp.ph || 0));
      ctx.save();
      ctx.globalAlpha = pulse * 0.75;
      ctx.fillStyle = sp.col || '#FFF7CC';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r || 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ===================== 2) Top Bar (Respecting safeTop) =====================
  function _drawTopBar(ctx, safeTop) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const W = _W();
    const y = safeTop + 10;
    const h = 32;

    // Gold pill
    G.drawWoodPanel(ctx, 10, y, 102, h, 14, { rivets: false, shadowY: 2.5, lw: 2.4 });
    G.drawIcon(ctx, 'coin', 26, y + h / 2, 18);
    G.txt(ctx, _fmt(S.gold || 0), 40, y + h / 2 + 0.5, 13.5, '#FFE89B', 'left', true, 900);

    // Gem pill
    G.drawWoodPanel(ctx, 118, y, 78, h, 14, { rivets: false, shadowY: 2.5, lw: 2.4 });
    G.drawIcon(ctx, 'gem', 134, y + h / 2, 17, '#E052B8');
    G.txt(ctx, _fmt(S.gems || 0), 148, y + h / 2 + 0.5, 13.5, '#FFD6F2', 'left', true, 900);

    // Sound quick toggle (toggles sfx + bgm together)
    const set = S.settings || { sfx: true, bgm: true };
    const anyAudio = (set.sfx !== false) || (set.bgm !== false);
    G.drawTactileBtn(ctx, W - 92, y - 1, 36, 30, {
      style: anyAudio ? 'wood' : 'gray',
      icon: anyAudio ? 'soundOn' : 'soundOff',
      iconSize: 18,
      r: 10,
      lip: 3.5,
      id: 'menu_sound_btn',
      cb: () => {
        const A = Audio();
        if (typeof A.unlock === 'function') A.unlock();
        if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
        const next = !anyAudio;
        S.settings.sfx = next;
        S.settings.bgm = next;
        if (typeof State().save === 'function') State().save();
        if (typeof A.syncSettings === 'function') A.syncSettings();
        if (next && typeof A.play === 'function') A.play('click');
        if (typeof FX().toast === 'function') {
          FX().toast(next ? 'Suara & Musik Aktif' : 'Suara Dimatikan', '#FFE078');
        }
      }
    });

    // Settings gear button
    G.drawTactileBtn(ctx, W - 48, y - 1, 36, 30, {
      style: 'wood',
      icon: 'gear',
      iconSize: 18,
      r: 10,
      lip: 3.5,
      id: 'menu_settings_btn',
      cb: () => {
        _sfxClick();
        rt.settingsOpen = true;
        rt.dailyOpen = false;
        _resetConfirmT = 0;
      }
    });
  }

  // ===================== 3) Handcrafted Medieval Title Crest =====================
  function _drawTitleCrest(ctx, safeTop) {
    const G = GFX();
    const W = _W();
    const T = _RT().T || 0;
    const cx = W / 2;
    const bob = Math.sin(T * 2.15) * 3.2;
    const cy = Math.max(108, safeTop + 102) + bob;

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle warm golden sunburst glow behind crest (storybook, NOT neon)
    const rg = ctx.createRadialGradient(0, 0, 12, 0, 0, 108);
    rg.addColorStop(0, 'rgba(255, 226, 120, 0.34)');
    rg.addColorStop(0.6, 'rgba(245, 178, 34, 0.12)');
    rg.addColorStop(1, 'rgba(245, 178, 34, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.fill();

    // Small decorative crown perched atop crest
    G.drawIcon(ctx, 'crown', 0, -44, 30, '#FFD447');

    // Warm carved emblem backing behind 'SUMMON'
    G.poly(ctx, [
      -128, -28,
      128, -28,
      138, -2,
      122, 18,
      -122, 18,
      -138, -2
    ], '#5C371C', 3, _INK());
    // Gold inner trim
    G.poly(ctx, [
      -122, -23,
      122, -23,
      131, -2,
      117, 13,
      -117, 13,
      -131, -2
    ], '#7D4E2A', 1.6, '#E8B84A');

    // 'SUMMON' chunky gold/ink title
    G.outlined(ctx, 'SUMMON', 0, -5, 36, '#FFE169', 6.2, _INK());
    // Warm top specular tint pass
    G.txt(ctx, 'SUMMON', 0, -7, 36, 'rgba(255,253,235,0.45)', 'center', false, 900);

    ctx.restore();

    // 'CLASH' crimson medieval ribbon banner right below
    G.drawRibbon(ctx, cx, cy + 12, 178, 34, 'CLASH', '#C9382E', '#FFF8E0');
  }

  // ===================== 4) Warm Parchment Chapter Selector Card =====================
  function _drawChapterSelector(ctx, stageIdx) {
    const G = GFX();
    const DataObj = Data();
    const stages = DataObj.STAGES || [];
    if (!stages.length) return;

    const S = _S();
    const IMG = _RT().IMG || {};
    const W = _W();
    const idx = Math.max(0, Math.min(stages.length - 1, stageIdx));
    const st = stages[idx];
    const bestStage = typeof S.bestStage === 'number' ? S.bestStage : 0;
    const locked = idx > bestStage;
    const stars = Array.isArray(S.stageStars) ? (S.stageStars[idx] || 0) : 0;

    // Deliberate 6px gap outside the card on both sides so arrows never overlap the border
    const arrowW = 30;
    const arrowGap = 6;
    const arrowPadX = 8;
    const cardX = arrowPadX + arrowW + arrowGap; // 44
    const cardY = 422;
    const cardW = W - cardX * 2; // 317
    const cardH = 110;

    // Warm parchment card
    G.drawParchmentCard(ctx, cardX, cardY, cardW, cardH, 14, {
      tint: st.accent || '#43b85a',
      tintH: 7,
      accent: locked ? 'rgba(120,96,72,0.4)' : (st.accent || '#C79B44'),
      accentW: 2,
      sheen: idx === 4 && !locked
    });

    // Biome badge pill
    const badgeTxt = `BABAK ${idx + 1} · ${(st.biome || '').toUpperCase()}`;
    const badgeW = Math.min(204, Math.max(120, G.txtW(ctx, badgeTxt, 9.5, 900) + 18));
    G.box(ctx, cardX + 12, cardY + 14, badgeW, 20, 10, locked ? '#786655' : (st.accent || '#43b85a'), 1.8, _INK());
    G.txt(ctx, badgeTxt, cardX + 12 + badgeW / 2, cardY + 24.5, 9.5, '#FFFDF5', 'center', true, 900);

    // Stage name
    G.txt(ctx, st.name || `Babak ${idx + 1}`, cardX + 13, cardY + 50, 16, locked ? '#6B5A48' : _INK(), 'left', false, 900);

    // 3-star progress row
    for (let s = 0; s < 3; s++) {
      const earned = s < stars;
      G.drawIcon(ctx, earned ? 'star' : 'starEmpty', cardX + 23 + s * 22, cardY + 76, 19, earned ? '#FFD447' : '#A89474');
    }

    // Target power or locked requirement
    if (locked) {
      G.txt(ctx, `Selesaikan Babak ${idx}`, cardX + 94, cardY + 76.5, 10, '#9A3A30', 'left', false, 800);
    } else {
      G.txt(ctx, `Target Daya: ${st.recPow || 1.0}x`, cardX + 94, cardY + 76.5, 10, '#6B4C2A', 'left', false, 800);
    }

    // Chapter sprite preview inside inked medallion
    const bossKeys = ['enemy_goblin', 'enemy_skel', 'enemy_skel', 'enemy_orc', 'enemy_boss'];
    const previewKey = idx === 4 ? 'enemy_boss' : (bossKeys[idx] || 'enemy_boss');
    const medX = cardX + cardW - 46;
    const medY = cardY + cardH / 2 + 2;
    G.circ(ctx, medX, medY, 32, locked ? '#B8A68C' : '#E3CE9E', 2.4, _INK());
    G.circ(ctx, medX, medY, 27, locked ? '#9E8D74' : 'rgba(255,248,224,0.45)', 0);

    G.drawSprite(ctx, IMG[previewKey], medX, medY + 25, previewKey === 'enemy_boss' ? 52 : 46, false, locked ? 0.45 : 1, {
      key: previewKey,
      shadow: false
    });

    if (locked) {
      G.circ(ctx, medX, medY, 15, '#472B17', 2, _INK());
      G.drawIcon(ctx, 'lock', medX, medY, 17, '#FFD452');
    }

    // Mini chapter dots along bottom edge of card
    const dotGap = 13;
    const dotsW = (stages.length - 1) * dotGap;
    const dotStartX = W / 2 - dotsW / 2;
    const dotY = cardY + cardH - 12;
    for (let i = 0; i < stages.length; i++) {
      const active = i === idx;
      const isLk = i > bestStage;
      G.circ(ctx, dotStartX + i * dotGap, dotY, active ? 4.2 : 2.8, active ? '#F5B222' : (isLk ? '#A39278' : '#785A3A'), active ? 1.5 : 1, _INK());
    }

    // Crisp '<' and '>' arrows flanking the card with a clean 6px gap outside the border
    const canPrev = idx > 0;
    const canNext = idx < stages.length - 1;
    G.drawTactileBtn(ctx, arrowPadX, cardY + cardH / 2 - 21, arrowW, 40, {
      style: canPrev ? 'wood' : 'gray',
      disabled: !canPrev,
      icon: 'arrowL',
      iconSize: 15,
      r: 10,
      lip: 3.5,
      id: 'menu_stage_prev',
      cb: () => {
        if (!canPrev) return;
        _sfxClick();
        _browseStage = idx - 1;
      }
    });
    G.drawTactileBtn(ctx, W - arrowPadX - arrowW, cardY + cardH / 2 - 21, arrowW, 40, {
      style: canNext ? 'wood' : 'gray',
      disabled: !canNext,
      icon: 'arrowR',
      iconSize: 15,
      r: 10,
      lip: 3.5,
      id: 'menu_stage_next',
      cb: () => {
        if (!canNext) return;
        _sfxClick();
        _browseStage = idx + 1;
      }
    });
  }

  // ===================== 5) Big Pulsing Sun-Gold 'MAINKAN!' Button =====================
  function _drawPlayAndPills(ctx, stageIdx) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const stages = Data().STAGES || [];
    const idx = Math.max(0, Math.min(Math.max(0, stages.length - 1), stageIdx));
    const bestStage = typeof S.bestStage === 'number' ? S.bestStage : 0;
    const locked = idx > bestStage;
    const W = _W();

    // Main hero CTA in thumb zone
    const btnW = 296;
    const btnH = 54;
    const btnX = (W - btnW) / 2;
    const btnY = 545;

    if (locked) {
      G.drawTactileBtn(ctx, btnX, btnY, btnW, btnH, {
        style: 'gray',
        icon: 'lock',
        iconSize: 22,
        label: 'TERKUNCI',
        sub: `Selesaikan Babak ${idx} dulu`,
        size: 19,
        subSize: 10.5,
        r: 16,
        lip: 5,
        id: 'menu_play_btn',
        cb: () => {
          _sfxClick();
          if (typeof FX().toast === 'function') {
            FX().toast(`Selesaikan Babak ${idx} dulu!`, '#FFE078');
          }
        }
      });
    } else {
      G.drawTactileBtn(ctx, btnX, btnY, btnW, btnH, {
        style: 'gold',
        pulse: true,
        glow: 'rgba(255, 206, 68, 0.45)',
        icon: 'play',
        iconSize: 23,
        label: 'MAINKAN!',
        sub: 'GRATIS • 5 GELOMBANG',
        size: 21,
        subSize: 10.5,
        subColor: '#3A2108',
        r: 16,
        lip: 5.5,
        id: 'menu_play_btn',
        cb: () => {
          const A = Audio();
          if (typeof A.unlock === 'function') A.unlock();
          if (typeof A.play === 'function') A.play('click');
          S.stage = idx;
          if (typeof State().save === 'function') State().save();
          if (typeof Combat().startBattle === 'function') {
            Combat().startBattle(S.stage);
          }
        }
      });
    }

    // Two compact tactile pills right above the bottom nav: HARIAN & BAGIKAN
    const pillY = 615;
    const pillW = 142;
    const pillH = 38;
    const gap = 12;
    const leftX = (W - (pillW * 2 + gap)) / 2;
    const rightX = leftX + pillW + gap;
    const claimable = isDailyClaimable();

    G.drawTactileBtn(ctx, leftX, pillY, pillW, pillH, {
      style: claimable ? 'amber' : 'parchment',
      icon: 'gift',
      iconSize: 18,
      label: 'HARIAN',
      size: 13.5,
      r: 12,
      lip: 4,
      id: 'menu_daily_btn',
      cb: () => {
        _sfxClick();
        rt.dailyOpen = true;
        rt.settingsOpen = false;
      }
    });

    // Red notification dot if daily login reward is claimable today
    if (claimable) {
      const T = rt.T || 0;
      const dotR = 6.5 + Math.sin(T * 7) * 0.8;
      G.circ(ctx, leftX + pillW - 5, pillY + 3, dotR, '#E63930', 2, _INK());
      G.circ(ctx, leftX + pillW - 6.5, pillY + 1.5, 1.8, '#FFD2CC', 0);
    }

    G.drawTactileBtn(ctx, rightX, pillY, pillW, pillH, {
      style: 'blue',
      icon: 'share',
      iconSize: 17,
      label: 'BAGIKAN',
      size: 13.5,
      r: 12,
      lip: 4,
      id: 'menu_share_btn',
      cb: () => {
        _sfxClick();
        const P = Plat();
        if (typeof P.shareAppMessage === 'function') {
          P.shareAppMessage({
            title: 'Summon Clash — Kumpulkan Pasukan Fantasi & Kalahkan Raja Iblis!',
            query: `stage=${S.stage || 0}`,
            success: () => {
              if (typeof FX().toast === 'function') FX().toast('Berhasil dibagikan!', '#86E89B');
            },
            fail: () => {
              if (typeof FX().toast === 'function') FX().toast('Tautan siap dibagikan!', '#FFE078');
            }
          });
        } else if (typeof FX().toast === 'function') {
          FX().toast('Berbagi belum tersedia di perangkat ini', '#FFE078');
        }
      }
    });
  }

  // ===================== Settings Modal =====================
  function _drawSettingsModal(ctx) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const W = _W();
    const H = _H();
    const T = rt.T || 0;

    // Reset 2-tap confirm after 4 seconds
    if (_resetConfirmT > 0 && T > _resetConfirmT) {
      _resetConfirmT = 0;
    }

    // Dim backdrop (absorbs taps and closes on outside tap)
    ctx.fillStyle = 'rgba(24, 16, 8, 0.72)';
    ctx.fillRect(0, 0, W, H);
    G.registerBtn(0, 0, W, H, () => {
      _sfxClick();
      rt.settingsOpen = false;
      _resetConfirmT = 0;
    }, 'settings_backdrop');

    const pw = 336;
    const ph = 424;
    const px = (W - pw) / 2;
    const py = Math.round((H - ph) / 2);

    // Outer carved oak frame + warm parchment interior
    G.drawWoodPanel(ctx, px, py, pw, ph, 18, { rivets: true, lw: 3.2 });
    G.drawParchmentCard(ctx, px + 14, py + 24, pw - 28, ph - 38, 12, { shadow: false, lw: 2.4 });
    // Swallow clicks inside modal so backdrop doesn't close it
    G.registerBtn(px, py, pw, ph, () => {}, 'settings_card_block');

    // Title ribbon
    G.drawRibbon(ctx, W / 2, py - 14, 196, 36, 'PENGATURAN', '#6B4426', '#FFE89B');

    if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
    const rows = [
      { key: 'sfx',     label: 'Efek Suara (SFX)', icon: S.settings.sfx !== false ? 'soundOn' : 'soundOff' },
      { key: 'bgm',     label: 'Musik Latar (BGM)', icon: 'music' },
      { key: 'haptics', label: 'Getar (Haptics)',  icon: 'bolt' }
    ];

    let ry = py + 52;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const on = S.settings[r.key] !== false;
      const rx = px + 26;
      const rw = pw - 52;
      const rh = 56;

      // Subtle parchment row tile
      G.box(ctx, rx, ry, rw, rh, 11, '#EED9AA', 2, 'rgba(36,24,16,0.45)');
      G.drawIcon(ctx, r.icon, rx + 26, ry + rh / 2, 22, on ? '#6B4426' : '#8C7E70');
      G.txt(ctx, r.label, rx + 48, ry + rh / 2 + 0.5, 14, _INK(), 'left', false, 800);

      G.drawTactileBtn(ctx, rx + rw - 92, ry + 11, 80, 32, {
        style: on ? 'green' : 'gray',
        label: on ? 'AKTIF' : 'MATI',
        size: 12,
        r: 9,
        lip: 3,
        id: `settings_toggle_${r.key}`,
        cb: () => {
          S.settings[r.key] = !on;
          if (typeof State().save === 'function') State().save();
          const A = Audio();
          if (typeof A.unlock === 'function') A.unlock();
          if (typeof A.syncSettings === 'function') A.syncSettings();
          if (r.key === 'haptics' && !on && typeof Plat().vibrateShort === 'function') {
            Plat().vibrateShort('light');
          }
          if (typeof A.play === 'function') A.play('click');
        }
      });

      ry += 68;
    }

    // Subtle divider
    ctx.strokeStyle = 'rgba(107, 68, 38, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 34, ry + 4);
    ctx.lineTo(px + pw - 34, ry + 4);
    ctx.stroke();

    // Compact crimson-outlined warning pill for Reset Progress (2-tap confirm)
    const confirming = _resetConfirmT > 0 && T <= _resetConfirmT;
    const resetW = confirming ? 216 : 148;
    const resetH = 30;
    const resetX = px + (pw - resetW) / 2;
    const resetY = ry + 20;
    const onResetTap = () => {
      if (!confirming) {
        _sfxClick();
        _resetConfirmT = (rt.T || 0) + 4.0;
        if (typeof FX().toast === 'function') {
          FX().toast('Ketuk sekali lagi untuk reset progres!', '#FF9E94');
        }
        return;
      }
      _resetConfirmT = 0;
      if (typeof State().resetSave === 'function') State().resetSave();
      _browseStage = 0;
      const A = Audio();
      if (typeof A.syncSettings === 'function') A.syncSettings();
      if (typeof A.play === 'function') A.play('click');
      if (typeof FX().toast === 'function') {
        FX().toast('Progres permainan direset', '#FFE078');
      }
    };
    if (confirming) {
      G.drawTactileBtn(ctx, resetX, resetY, resetW, resetH, {
        style: 'red',
        label: 'YAKIN RESET? (KETUK LAGI)',
        size: 11,
        r: 15,
        lip: 2.5,
        id: 'settings_reset_btn',
        cb: onResetTap
      });
    } else {
      G.box(ctx, resetX, resetY, resetW, resetH, 15, 'rgba(186, 48, 40, 0.10)', 1.8, '#B8342C');
      G.txt(ctx, 'Reset Progres', resetX + resetW / 2, resetY + resetH / 2 + 0.5, 12, '#9E261E', 'center', false, 800);
      G.registerBtn(resetX, resetY, resetW, resetH, onResetTap, 'settings_reset_btn');
    }

    // Close button
    G.drawTactileBtn(ctx, px + 68, py + ph - 72, pw - 136, 44, {
      style: 'gold',
      label: 'TUTUP',
      size: 15.5,
      r: 12,
      lip: 4,
      id: 'settings_close_btn',
      cb: () => {
        _sfxClick();
        rt.settingsOpen = false;
        _resetConfirmT = 0;
      }
    });
  }

  // ===================== 7-Day Daily Login Modal =====================
  function _drawDailyModal(ctx) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const W = _W();
    const H = _H();
    const rewards = Data().DAILY_REWARDS || [];
    const claimable = isDailyClaimable();
    const curIdx = _currentDailyIdx();

    // Dim backdrop (absorbs taps and closes on outside tap)
    ctx.fillStyle = 'rgba(24, 16, 8, 0.74)';
    ctx.fillRect(0, 0, W, H);
    G.registerBtn(0, 0, W, H, () => {
      _sfxClick();
      rt.dailyOpen = false;
    }, 'daily_backdrop');

    const pw = 362;
    const ph = 422;
    const px = (W - pw) / 2;
    const py = Math.round((H - ph) / 2);

    G.drawWoodPanel(ctx, px, py, pw, ph, 18, { rivets: true, lw: 3.2 });
    G.drawParchmentCard(ctx, px + 13, py + 22, pw - 26, ph - 35, 12, { shadow: false, lw: 2.4 });
    G.registerBtn(px, py, pw, ph, () => {}, 'daily_card_block');

    G.drawRibbon(ctx, W / 2, py - 14, 214, 36, 'HADIAH HARIAN', '#D97B18', '#FFFDF5');

    // Subtitle
    const displayDay = claimable ? (curIdx + 1) : Math.max(1, curIdx === 0 ? 7 : curIdx);
    G.txt(ctx, `Login Beruntun · Hari ke-${displayDay} / 7`, W / 2, py + 46, 12.5, '#6B4426', 'center', false, 800);

    // 7 Parchment Day Tiles
    // Row 1: Days 1-4 (4 tiles)
    const startX = px + 24;
    const tileW = 73;
    const tileH = 104;
    const gap = 8;
    const row1Y = py + 64;
    const row2Y = row1Y + tileH + 10;

    for (let i = 0; i < Math.min(7, rewards.length); i++) {
      const rw = rewards[i];
      const isRow2 = i >= 4;
      const isDay7 = i === 6;
      const tx = isRow2 ? startX + (i - 4) * (tileW + gap) : startX + i * (tileW + gap);
      const ty = isRow2 ? row2Y : row1Y;
      const tw = isDay7 ? tileW * 2 + gap : tileW;
      const th = tileH;

      const claimed = claimable ? (i < curIdx) : (i < curIdx || (curIdx === 0 && !claimable && i === 6));
      const isToday = claimable && i === curIdx;

      G.drawParchmentCard(ctx, tx, ty, tw, th, 11, {
        light: isToday ? '#FFF4C8' : (claimed ? '#DFCFA9' : '#F6E9C9'),
        base: isToday ? '#F5D374' : (claimed ? '#C9B58C' : '#E5CFA0'),
        accent: isToday ? '#E88E1A' : (isDay7 ? '#F5B222' : null),
        accentW: isToday ? 3 : 2,
        sheen: isToday || (isDay7 && !claimed),
        notches: false,
        shadowY: 2.5
      });

      // Header strip
      G.box(ctx, tx + 2, ty + 2, tw - 4, 22, 8, isToday ? '#E88E1A' : (claimed ? '#6E8F64' : '#785A3A'), 0);
      G.txt(ctx, rw.label || `Hari ${i + 1}`, tx + tw / 2, ty + 13.5, 10, '#FFFDF5', 'center', true, 900);

      if (isDay7) {
        const d7Cx = tx + tw / 2;
        // Centered warm sunburst halo + larger crown emblem
        const rg = ctx.createRadialGradient(d7Cx, ty + 47, 4, d7Cx, ty + 47, 26);
        rg.addColorStop(0, 'rgba(255, 220, 96, 0.58)');
        rg.addColorStop(1, 'rgba(255, 220, 96, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(d7Cx, ty + 47, 26, 0, Math.PI * 2);
        ctx.fill();
        G.drawIcon(ctx, 'crown', d7Cx, ty + 46, 26, '#FFD447');

        // Two symmetric reward chips evenly centered below the crown
        const chipW = 66;
        const chipH = 24;
        const chipGap = 8;
        const chipY = ty + 70;
        const leftChipX = d7Cx - chipW - chipGap / 2;
        const rightChipX = d7Cx + chipGap / 2;

        G.box(ctx, leftChipX, chipY, chipW, chipH, 8, '#FFF3CC', 1.6, '#A87624');
        G.drawIcon(ctx, 'coin', leftChipX + 14, chipY + chipH / 2, 14);
        G.txt(ctx, `+${rw.gold}`, leftChipX + 25, chipY + chipH / 2 + 0.5, 11.5, _INK(), 'left', false, 900);

        G.box(ctx, rightChipX, chipY, chipW, chipH, 8, '#FCE8F7', 1.6, '#9B4D88');
        G.drawIcon(ctx, 'gem', rightChipX + 14, chipY + chipH / 2, 13.5, '#E052B8');
        G.txt(ctx, `+${rw.gems}`, rightChipX + 25, chipY + chipH / 2 + 0.5, 11.5, _INK(), 'left', false, 900);
      } else {
        G.drawIcon(ctx, 'coin', tx + 22, ty + 49, 17);
        G.txt(ctx, `+${rw.gold}`, tx + 35, ty + 49.5, 11.5, _INK(), 'left', false, 900);
        G.drawIcon(ctx, 'gem', tx + 22, ty + 75, 16, '#E052B8');
        G.txt(ctx, `+${rw.gems}`, tx + 35, ty + 75.5, 11.5, _INK(), 'left', false, 900);
      }

      if (claimed) {
        G.circ(ctx, tx + tw - 12, ty + th - 12, 11, '#43B85A', 1.8, _INK());
        G.drawIcon(ctx, 'check', tx + tw - 12, ty + th - 12, 13, '#FFFDF5');
      } else if (isToday) {
        const pulse = 0.7 + 0.3 * Math.sin((rt.T || 0) * 6);
        ctx.save();
        ctx.globalAlpha = pulse;
        G.box(ctx, tx - 2, ty - 2, tw + 4, th + 4, 12, null, 2.6, '#FFE066');
        ctx.restore();
      }
    }

    // Tightly spaced Claim & Close buttons (zero dead parchment gap!)
    const claimY = row2Y + tileH + 16;
    if (claimable) {
      G.drawTactileBtn(ctx, px + 36, claimY, pw - 72, 46, {
        style: 'gold',
        pulse: true,
        glow: 'rgba(255, 206, 68, 0.45)',
        icon: 'gift',
        iconSize: 20,
        label: 'KLAIM HADIAH!',
        size: 16,
        r: 13,
        lip: 4.5,
        id: 'daily_claim_btn',
        cb: () => {
          const rw = rewards[curIdx] || { gold: 60, gems: 5 };
          S.gold = (S.gold || 0) + (rw.gold || 0);
          S.gems = (S.gems || 0) + (rw.gems || 0);
          if (!S.daily) S.daily = { day: 0, lastClaim: '' };
          S.daily.lastClaim = _todayKey();
          S.daily.day = (curIdx + 1) % (rewards.length || 7);
          if (typeof State().save === 'function') State().save();

          const A = Audio();
          if (typeof A.unlock === 'function') A.unlock();
          if (typeof A.play === 'function') A.play('gem');

          const F = FX();
          if (typeof F.confettiBurst === 'function') F.confettiBurst(W / 2, py + 180, 32);
          if (typeof F.spawnCoinArc === 'function') {
            for (let k = 0; k < 5; k++) {
              F.spawnCoinArc(W / 2 + (k - 2) * 14, py + 240, 56, 28 + _safeTop(), false, rw.gold);
            }
            for (let k = 0; k < 3; k++) {
              F.spawnCoinArc(W / 2 + (k - 1) * 16, py + 240, 150, 28 + _safeTop(), true, rw.gems);
            }
          }
          if (typeof F.toast === 'function') {
            F.toast(`+${rw.gold} Emas & +${rw.gems} Permata!`, '#FFE078');
          }
          if (typeof Plat().vibrateShort === 'function') Plat().vibrateShort('medium');
        }
      });
    } else {
      G.drawTactileBtn(ctx, px + 36, claimY, pw - 72, 44, {
        style: 'gray',
        disabled: true,
        icon: 'check',
        iconSize: 18,
        label: 'SUDAH DIKLAIM HARI INI',
        size: 13,
        r: 12,
        lip: 3.5
      });
    }

    G.drawTactileBtn(ctx, px + 92, claimY + 56, pw - 184, 36, {
      style: 'wood',
      label: 'TUTUP',
      size: 13.5,
      r: 11,
      lip: 3.5,
      id: 'daily_close_btn',
      cb: () => {
        _sfxClick();
        rt.dailyOpen = false;
      }
    });
  }

  // ===================== Public Screen API =====================
  function draw(ctx) {
    if (!ctx) return;
    const stages = Data().STAGES || [];
    const idx = _syncBrowseStage();
    const stage = stages[idx] || null;
    const safeTop = _safeTop();

    _drawDiorama(ctx, stage);
    _drawTopBar(ctx, safeTop);
    _drawTitleCrest(ctx, safeTop);
    _drawChapterSelector(ctx, idx);
    _drawPlayAndPills(ctx, idx);

    // Bottom navigation bar owned by SummonHubScreen
    const hub = Hub();
    if (hub && typeof hub.drawBottomNav === 'function') {
      hub.drawBottomNav(ctx);
    }
  }

  function drawModals(ctx) {
    if (!ctx) return;
    const rt = _RT();
    if (rt.settingsOpen) {
      _drawSettingsModal(ctx);
    } else if (rt.dailyOpen) {
      _drawDailyModal(ctx);
    }
  }

  g.SummonMenuScreen = {
    draw,
    drawModals,
    isDailyClaimable
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* === src/screens/battle.js === */
/* =========================================================================
   SUMMON CLASH — Battle Screen (Pure Canvas 2D, Zero DOM)
   Handcrafted Storybook-Fantasy Battleground, HUD, Carved Oak Command Dock,
   and Crisp Draft / Pause / Victory / Defeat Modals.
   Exports: globalThis.SummonBattleScreen
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  // Lazy module getters so load order never captures undefined references
  const Data   = () => g.SummonData || {};
  const State  = () => g.SummonState || {};
  const GFX    = () => g.SummonGFX || {};
  const FX     = () => g.SummonFX || {};
  const Audio  = () => g.SummonAudio || {};
  const Combat = () => g.SummonCombat || {};
  const Plat   = () => g.SummonPlatform || {};
  const Engine = () => g.SummonEngine || {};

  function safeTop() {
    const RT = State().RT;
    return Math.max(0, (RT && RT.view && Number(RT.view.safeTop)) || 0);
  }

  function safeBottom() {
    const RT = State().RT;
    return Math.max(0, (RT && RT.view && Number(RT.view.safeBottom)) || 0);
  }

  function fmt(n) {
    return typeof State().fmt === 'function' ? State().fmt(n) : String(Math.floor(Number(n) || 0));
  }

  function playSfx(name, opt) {
    const A = Audio();
    if (typeof A.play === 'function') A.play(name, opt);
  }

  function requestAd(label, onReward) {
    const Eng = Engine();
    if (typeof Eng.requestAd === 'function') {
      Eng.requestAd(label, onReward);
      return;
    }
    const P = Plat();
    if (typeof P.showRewardedAd === 'function') {
      P.showRewardedAd(
        onReward,
        (msg) => { if (FX().toast) FX().toast(msg || 'Iklan dibatalkan', '#ffe078'); },
        (rewardFn) => { rewardFn(); }
      );
    } else if (typeof onReward === 'function') {
      onReward();
    }
  }

  function isModalOpen(B) {
    const RT = State().RT || {};
    if (RT.paused) return true;
    if (!B) return false;
    return B.state === 'draft' || B.state === 'win' || B.state === 'lose';
  }

  // ===================== Castle Cracks & Smoke Helper =====================
  function drawCastleCracks(ctx, cx, baseY, h, dmgRatio, T) {
    if (dmgRatio <= 0.08) return;
    const ink = State().INK || '#241810';
    ctx.save();
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Primary fracture line
    ctx.lineWidth = dmgRatio > 0.45 ? 2.4 : 1.7;
    ctx.globalAlpha = Math.min(0.88, 0.35 + dmgRatio * 0.65);
    ctx.beginPath();
    ctx.moveTo(cx - 10, baseY - h * 0.62);
    ctx.lineTo(cx - 2, baseY - h * 0.48);
    ctx.lineTo(cx - 7, baseY - h * 0.34);
    ctx.lineTo(cx + 3, baseY - h * 0.22);
    ctx.stroke();

    // Heavy damage secondary cracks
    if (dmgRatio > 0.45) {
      ctx.beginPath();
      ctx.moveTo(cx + 12, baseY - h * 0.56);
      ctx.lineTo(cx + 4, baseY - h * 0.42);
      ctx.lineTo(cx + 11, baseY - h * 0.29);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - 2, baseY - h * 0.48);
      ctx.lineTo(cx + 8, baseY - h * 0.46);
      ctx.stroke();
    }

    // Rising dark smoke puffs when severely damaged (<50% HP)
    if (dmgRatio >= 0.5) {
      for (let i = 0; i < 4; i++) {
        const ph = (T * 0.85 + i * 0.25) % 1;
        const sx = cx - 12 + i * 9 + Math.sin(T * 2.4 + i * 1.9) * 6;
        const sy = baseY - h * 0.72 - ph * 44;
        const sr = 5 + ph * 9;
        ctx.globalAlpha = (1 - ph) * 0.42;
        ctx.fillStyle = i % 2 === 0 ? '#4A3B32' : '#6E5A4E';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ===================== Golden Star Crown (2★ / 3★ Evolved Allies) =====================
  function drawStarCrown(ctx, x, y, star, T) {
    const G = GFX();
    const ink = State().INK || '#241810';
    const bob = Math.sin(T * 5 + x * 0.08) * 1.8;
    const cy = y + bob;

    ctx.save();
    if (star >= 3) {
      // Soft golden halo pill + 3 crisp stars
      G.box(ctx, x - 20, cy - 8, 40, 14, 7, 'rgba(62,36,12,0.82)', 1.5, '#FFE078');
      G.drawIcon(ctx, 'star', x - 11, cy - 1, 10.5, '#FFD447');
      G.drawIcon(ctx, 'star', x, cy - 2.5, 13, '#FFF099');
      G.drawIcon(ctx, 'star', x + 11, cy - 1, 10.5, '#FFD447');
    } else if (star === 2) {
      G.box(ctx, x - 14, cy - 7, 28, 13, 6.5, 'rgba(62,36,12,0.78)', 1.4, ink);
      G.drawIcon(ctx, 'star', x - 6.5, cy - 0.5, 10.5, '#FFD447');
      G.drawIcon(ctx, 'star', x + 6.5, cy - 0.5, 10.5, '#FFD447');
    }
    ctx.restore();
  }

  // ===================== Projectiles =====================
  function drawProjectiles(ctx, B) {
    const ink = State().INK || '#241810';
    for (const p of (B.projs || [])) {
      const k = Math.min(1, p.t / Math.max(0.01, p.dur));
      const x = p.x + (p.tx - p.x) * k;
      const y = p.y + (p.ty - p.y) * k - Math.sin(k * Math.PI) * 28;
      const ang = Math.atan2(p.ty - p.y - Math.cos(k * Math.PI) * 28 * 0.55, p.tx - p.x);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (p.kind === 'fire') {
        ctx.fillStyle = '#FF6A1A';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(2, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ice') {
        ctx.fillStyle = '#7CE8FF';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(0, -5);
        ctx.lineTo(-8, 0);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'dark') {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, 0); ctx.stroke();
        ctx.strokeStyle = '#C27DFF';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, 0); ctx.stroke();
      } else {
        // Arrow
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.strokeStyle = '#F5E6C4';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = '#8FE87A';
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(4, -3.5); ctx.lineTo(4, 3.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ===================== Boss Wind-Up Telegraph Ring =====================
  function drawBossTelegraph(ctx, u, T) {
    if (!u || !u.def || !u.def.boss || !(u.bossWindup > 0)) return;
    const G = GFX();
    const cx = u.x - 18;
    const cy = u.y - 4;
    const r = Math.max(10, u.bossRingR || 24);
    const pulse = 0.72 + Math.sin(T * 24) * 0.28;

    ctx.save();
    // Filled danger zone
    ctx.globalAlpha = 0.24 * pulse;
    ctx.fillStyle = '#DC443A';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 80, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expanding charge ring
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = '#FF5947';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Outer dashed boundary ring
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = '#FFE078';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 80, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Warning exclamation pill above boss
    const wy = u.y - (u.def.size || 88) - 22 + Math.sin(T * 20) * 3;
    G.outlined(ctx, '! AWAS !', u.x, wy, 13, '#FF6B57', 3.4, State().INK || '#241810');
    ctx.restore();
  }

  // ===================== Battleground Layer =====================
  function drawBattleground(ctx, B, st) {
    const St = State();
    const G = GFX();
    const W = St.W || 405;
    const H = St.H || 740;
    const LY = St.LANE_Y || 358;
    const PX = St.P_CASTLE_X || 58;
    const EX = St.E_CASTLE_X || 347;
    const RT = St.RT || {};
    const IMG = RT.IMG || {};
    const T = RT.T || 0;

    // 1) Background art + subtle biome tint
    if (IMG.bg) {
      ctx.drawImage(IMG.bg, 0, 0, W, H);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, st.sky || '#7fd0f5');
      grad.addColorStop(0.55, '#89b86c');
      grad.addColorStop(1, '#58412d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    if (st && st.tint) {
      ctx.fillStyle = st.tint;
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle FEVER OVERDRIVE warm golden atmospheric glow
    if (B.feverT > 0) {
      const a = Math.min(1, B.feverT * 0.5) * (0.14 + Math.sin(T * 10) * 0.05);
      ctx.save();
      ctx.fillStyle = `rgba(245, 178, 34, ${a.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Ambient sunlit sparkles
    for (const a of (B.amb || [])) {
      ctx.save();
      ctx.globalAlpha = 0.45 + Math.sin(T * 3 + a.ph) * 0.35;
      ctx.fillStyle = a.col || '#fff7cc';
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2) Castles (cleanly inside viewport at P_CASTLE_X=58 & E_CASTLE_X=347)
    const castleH = 108;
    const castleY = LY + 8;
    const pRatio = Math.max(0, Math.min(1, B.pHp / Math.max(1, B.pMax)));
    const eRatio = Math.max(0, Math.min(1, B.eHp / Math.max(1, B.eMax)));

    // Player castle
    G.drawSprite(ctx, IMG.castle_player, PX, castleY, castleH, false, 1, {
      hitFlash: B.pFlash > 0 ? Math.min(1, B.pFlash * 7) : 0,
      shadowScale: 1.05
    });
    if (pRatio < 0.5) {
      drawCastleCracks(ctx, PX, castleY, castleH, 1 - pRatio, T);
    }

    // Enemy castle
    G.drawSprite(ctx, IMG.castle_enemy, EX, castleY, castleH, false, 1, {
      hitFlash: B.eFlash > 0 ? Math.min(1, B.eFlash * 7) : 0,
      shadowScale: 1.05
    });
    if (eRatio < 0.85) {
      drawCastleCracks(ctx, EX, castleY, castleH, 1 - eRatio, T);
    }

    // Clean HP bars above both castles
    const barW = 86;
    const barH = 12;
    const barY = castleY - castleH - 22;
    const isBossWave = B.waveIdx >= (B.waves ? B.waves.length : 5) ||
      (B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead);

    // Player Castle HP bar
    G.drawProgressBar(ctx, PX - barW / 2 + 6, barY, barW, barH, pRatio,
      pRatio < 0.35 ? '#DC443A' : '#43B85A', '#2B1B11', { lw: 2 });
    G.outlined(ctx, fmt(B.pHp), PX + 6, barY - 9, 10.5, pRatio < 0.35 ? '#FF9A91' : '#D9FFE0', 2.8);

    // Enemy Castle HP bar (with 66%/33% gold notch markers on Boss wave)
    G.drawProgressBar(ctx, EX - barW / 2 - 6, barY, barW, barH, eRatio, '#DC443A', '#2B1B11', {
      lw: 2,
      ticks: isBossWave ? [0.33, 0.66] : null,
      tickColor: '#FFE078',
      tickW: 2
    });
    G.outlined(ctx, fmt(B.eHp), EX - 6, barY - 9, 10.5, '#FFD6CF', 2.8);

    // 3) Boss Telegraph Rings (drawn underneath units for ground readability)
    const sorted = (B.units || []).slice().sort((a, b) => a.y - b.y);
    for (const u of sorted) {
      if (u.def && u.def.boss && u.bossWindup > 0) {
        drawBossTelegraph(ctx, u, T);
      }
    }

    // 4) Depth-sorted Allies & Enemies
    for (const u of sorted) {
      const def = u.def;
      if (!def) continue;
      const img = IMG[def.img];
      const baseSize = (def.size || 54) * (u.sizeMult || 1);
      const isDragon = def.id === 'dragon';
      const star = u.star || 1;

      // Elastic spawn pop
      let sx = 1, sy = 1;
      if (u.spawnT > 0) {
        const k = 1 - Math.min(1, u.spawnT / 0.30);
        const pop = k < 0.65 ? (0.45 + (k / 0.65) * 0.72) : (1.17 - ((k - 0.65) / 0.35) * 0.17);
        sx = pop;
        sy = pop;
      }

      // Bouncy walk & attack lunge
      const walkBob = u.dying > 0 ? 0 : Math.abs(Math.sin((u.walk || 0) * 9.5)) * (isDragon ? 4 : 5.5);
      const hover = isDragon ? 10 + Math.sin(T * 5 + u.x * 0.05) * 3.5 : 0;
      const lunge = u.atkT > 0 ? Math.sin((u.atkT / 0.26) * Math.PI) * 9 * u.side : 0;
      const tilt = u.dying > 0
        ? (1 - u.dying / 0.28) * 1.45 * -u.side
        : (u.atkT > 0 ? 0.14 * u.side : Math.sin((u.walk || 0) * 9.5) * 0.05);
      const alpha = u.dying > 0 ? Math.max(0, u.dying / 0.28) : 1;

      const drawX = u.x + lunge;
      const drawY = u.y - walkBob - hover;

      G.drawSprite(ctx, img, drawX, drawY, baseSize, u.side === -1, alpha, {
        key: def.img,
        star: u.side === 1 ? star : 1,
        hitFlash: u.hitT > 0 ? 0.85 : 0,
        auraColor: (u.side === 1 && B.feverT > 0 && star < 2) ? 'rgba(255,214,70,0.65)' : undefined,
        tilt,
        sx,
        sy
      });

      // Frost tint indicator when slowed
      if (u.side === -1 && u.slowT > 0 && u.dying === 0) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        G.circ(ctx, drawX, drawY - baseSize * 0.72, 4.5, '#7CE8FF', 1.2, '#1D5FA8');
        ctx.restore();
      }

      // Golden Star Crowns above evolved allies (2★ / 3★)
      if (u.side === 1 && star >= 2 && u.dying === 0) {
        drawStarCrown(ctx, drawX, drawY - baseSize - 10, star, T);
      }

      // Unit HP bar (compact, only when injured or boss)
      if (u.dying === 0 && (u.hp < u.max || def.boss)) {
        const uhw = def.boss ? 54 : 28;
        const uhh = def.boss ? 7 : 4.5;
        const uhy = drawY - baseSize - (u.side === 1 && star >= 2 ? 22 : 8);
        G.drawProgressBar(ctx, drawX - uhw / 2, uhy, uhw, uhh, u.hp / Math.max(1, u.max),
          u.side === 1 ? '#43B85A' : (def.boss ? '#FF5947' : '#DC443A'), '#241810', {
            lw: 1.4,
            ticks: def.boss ? [0.33, 0.66] : null,
            tickColor: '#FFE078',
            tickW: 1.5
          });
      }
    }

    // 5) Projectiles
    drawProjectiles(ctx, B);

    // 6) World FX (particles, rings, slashes, rarity pillars, lightning, flying coins, floats)
    if (typeof FX().drawWorld === 'function') {
      FX().drawWorld(ctx);
    }
  }

  // ===================== Top HUD & Smart Ad Pills =====================
  function drawTopHUD(ctx, B, modalOpen) {
    const St = State();
    const S = St.S || {};
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const ink = St.INK || '#241810';
    const topY = 10 + safeTop();

    // 1) Gold Pill (Total + Round indicator)
    const totalGold = (S.gold || 0) + (B.goldRun || 0);
    const bump = B.goldBump > 0 ? 1 + Math.sin((B.goldBump / 0.16) * Math.PI) * 0.1 : 1;
    ctx.save();
    ctx.translate(64, topY + 16);
    ctx.scale(bump, bump);
    ctx.translate(-64, -(topY + 16));
    G.drawWoodPanel(ctx, 10, topY, 108, 32, 16, { dark: true, rivets: false, planks: false, lw: 2.4, shadowY: 2 });
    G.drawIcon(ctx, 'coin', 26, topY + 16, 17);
    G.txt(ctx, fmt(totalGold), 40, topY + 15.5, 13.5, '#FFE078', 'left', true, 900);
    if (B.goldRun > 0) {
      G.txt(ctx, '+' + fmt(B.goldRun), 111, topY + 16, 9.5, '#86E89B', 'right', true, 800);
    }
    ctx.restore();

    // 2) Wave Ribbon ('Gelombang X/5' or crimson 'BOS!')
    const totalWaves = (B.waves && B.waves.length) || 5;
    const curWave = B.waves && B.waves[Math.max(0, B.waveIdx - 1)];
    const isBoss = !!(curWave && curWave.isBoss);
    const waveLabel = isBoss ? 'BOS!' : `Gelombang ${Math.max(1, B.waveIdx)}/${totalWaves}`;
    G.drawRibbon(ctx, W / 2 + 2, topY + 2, 126, 28, waveLabel, isBoss ? '#DC443A' : '#6B4426', '#FFFDF5');

    // 3) Pause Button
    G.drawTactileBtn(ctx, W - 44, topY, 34, 32, {
      style: 'wood',
      icon: 'pause',
      iconSize: 16,
      r: 10,
      lip: 3,
      cb: modalOpen ? null : () => {
        playSfx('click');
        St.RT.paused = true;
      }
    });

    // 4) Sub-HUD Row: Active Synergy Badges (left) + Combo Pill (right)
    const subY = topY + 42;
    const activeSyns = typeof Combat().getActiveSynergies === 'function' ? Combat().getActiveSynergies() : [];
    const synTable = D.SYNERGIES || {};
    let sx = 10;
    for (const key of activeSyns) {
      const sInfo = synTable[key] || { name: key, col: '#F5B222', icon: 'star' };
      const pw = 58;
      G.box(ctx, sx, subY, pw, 22, 11, sInfo.col || '#F5B222', 2, ink);
      G.drawIcon(ctx, sInfo.icon || 'star', sx + 12, subY + 11, 13, '#FFFDF5');
      G.outlined(ctx, key, sx + 37, subY + 11.5, 10, '#FFFDF5', 2.4, ink);
      sx += pw + 5;
    }

    // Combo Callout Pill (when combo >= 2)
    if (B.combo >= 2) {
      const pulse = 1 + Math.sin((St.RT.T || 0) * 14) * 0.05;
      const cw = 98;
      const cx = W - 10 - cw;
      ctx.save();
      ctx.translate(cx + cw / 2, subY + 11);
      ctx.scale(pulse, pulse);
      ctx.translate(-(cx + cw / 2), -(subY + 11));
      G.box(ctx, cx, subY, cw, 22, 11, B.combo >= 10 ? '#DC443A' : '#F5B222', 2.2, ink);
      G.outlined(ctx, `x${B.combo} COMBO!`, cx + cw / 2, subY + 11.5, 11, '#FFFDF5', 2.8, ink);
      ctx.restore();
    }

    // 5) Boss Phase HP Bar (on Boss wave while boss is alive)
    if (B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead) {
      const bw = 200;
      const bx = (W - bw) / 2;
      const by = subY + 26;
      const bRatio = Math.max(0, Math.min(1, B.bossRef.hp / Math.max(1, B.bossRef.max)));
      G.drawProgressBar(ctx, bx, by, bw, 13, bRatio, '#DC443A', '#2B1512', {
        lw: 2.2,
        ticks: [0.33, 0.66],
        tickColor: '#FFE078',
        tickW: 2.2,
        label: 'RAJA IBLIS',
        labelSize: 9.5
      });
    }

    // 6) Smart Ad Pills: ONLY when !adsSuppressed() and NEVER behind/overlapping modals
    const suppressed = typeof Combat().adsSuppressed === 'function' ? Combat().adsSuppressed() : false;
    if (!modalOpen && !suppressed) {
      const adY = subY + (B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead ? 46 : 30);

      // Left: x1.5 Speed Pill
      G.drawTactileBtn(ctx, 10, adY, 82, 26, {
        style: B.speedOn ? 'green' : 'blue',
        label: B.speedOn ? 'x1.5 ON' : 'x1.5',
        icon: B.speedOn ? 'play' : 'video',
        iconSize: 13,
        size: 11,
        r: 13,
        lip: 3,
        cb: () => {
          playSfx('click');
          if (B.speedOn) {
            B.speedOn = false;
            return;
          }
          requestAd('Kecepatan x1.5', () => {
            B.speedOn = true;
            if (FX().toast) FX().toast('Kecepatan x1.5 Aktif!', '#86E89B');
          });
        }
      });

      // Right: +12 Mana Pill (one-time per battle)
      if (!B.manaAdUsed) {
        G.drawTactileBtn(ctx, W - 102, adY, 92, 26, {
          style: 'cyan',
          label: '+12 Mana',
          icon: 'video',
          iconSize: 13,
          size: 10.5,
          r: 13,
          lip: 3,
          cb: () => {
            playSfx('click');
            requestAd('+12 Mana Instan', () => {
              B.manaAdUsed = true;
              B.mana = Math.min(B.manaMax || 30, (B.mana || 0) + 12);
              if (FX().floatTxt) FX().floatTxt(W / 2, (St.LANE_Y || 358) - 20, '+12 MANA!', '#87C9FF', 18, true);
              playSfx('altar');
            });
          }
        });
      }
    }
  }

  // ===================== Carved Oak Command Dock =====================
  function drawCommandDock(ctx, B, modalOpen) {
    const St = State();
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const T = (St.RT && St.RT.T) || 0;
    const ink = St.INK || '#241810';
    const dockH = 172;
    const dockY = H - safeBottom() - dockH - 6;

    // Carved Oak Panel (NO flat brown box!)
    G.drawWoodPanel(ctx, 8, dockY, W - 16, dockH, 16, {
      rivets: true,
      planks: true,
      lw: 3.2,
      shadowY: 4
    });

    // ---- TOP ROW: Visual Rarity Odds + Lucky Star Pity Gauge ----
    const row1Y = dockY + 11;
    const pity = B.pity || 0;
    const pityMax = B.pityMax || Combat().PITY_MAX || 6;
    const pityFull = pity >= pityMax;
    const odds = typeof Combat().currentOdds === 'function' ? Combat().currentOdds(pityFull) : [68, 25, 6, 1];
    const rarList = D.RARITY || [
      { name: 'U', col: '#3B9BE8' },
      { name: 'L', col: '#43B85A' },
      { name: 'E', col: '#9654E8' },
      { name: 'M', col: '#F5B222' }
    ];

    // Left: 4 crisp rarity odds pills
    const oddsX = 18;
    const oddsW = 240;
    G.box(ctx, oddsX, row1Y, oddsW, 24, 8, '#3B2313', 2, ink);
    const chipW = (oddsW - 8) / 4;
    const letters = ['U', 'L', 'E', 'M'];
    for (let i = 0; i < 4; i++) {
      const cx = oddsX + 4 + i * chipW;
      G.circ(ctx, cx + 9, row1Y + 12, 4.5, (rarList[i] && rarList[i].col) || '#fff', 1.2, ink);
      G.txt(ctx, `${letters[i]} ${odds[i]}%`, cx + 17, row1Y + 12.5, 10.5,
        i === 3 ? '#FFE078' : '#FFF4DC', 'left', true, 900);
    }

    // Right: Lucky Star Pity Gauge ('HOKI ★ 3/6', glows gold at 6/6)
    const pX = 266;
    const pW = W - 18 - pX;
    if (pityFull) {
      const gp = 0.55 + Math.sin(T * 10) * 0.35;
      ctx.save();
      ctx.globalAlpha = gp;
      G.box(ctx, pX - 3, row1Y - 3, pW + 6, 30, 11, '#FFE078', 0);
      ctx.restore();
    }
    G.box(ctx, pX, row1Y, pW, 24, 8, pityFull ? '#F5B222' : '#3B2313', 2, pityFull ? '#FFF6CC' : ink);
    G.drawIcon(ctx, 'star', pX + 14, row1Y + 12, 13, pityFull ? '#FFFDF5' : '#FFD447');
    G.outlined(ctx, pityFull ? 'HOKI PENUH!' : `HOKI ${pity}/${pityMax}`,
      pX + pW / 2 + 7, row1Y + 12.5, pityFull ? 10 : 10.5, pityFull ? '#FFFDF5' : '#FFE078', 2.4, ink);

    // ---- MIDDLE ROW: Inked Crystal Mana Bar with Tick Marks + Fever Glow ----
    const manaY = dockY + 44;
    const manaMax = Math.max(1, B.manaMax || 30);
    const manaRatio = Math.max(0, Math.min(1, (B.mana || 0) / manaMax));
    const manaX = 18;
    const manaW = W - 36;
    const manaTicks = [4 / 30, 8 / 30, 12 / 30, 16 / 30, 20 / 30, 24 / 30, 28 / 30];

    if (B.feverT > 0) {
      // Golden FEVER OVERDRIVE aura behind mana bar
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(T * 12) * 0.3;
      G.box(ctx, manaX - 4, manaY - 4, manaW + 8, 30, 14, '#FFE078', 0);
      ctx.restore();
    }

    G.drawProgressBar(ctx, manaX, manaY, manaW, 22, manaRatio,
      B.feverT > 0 ? '#F5B222' : '#3B9BE8', '#29180D', {
        lw: 2.4,
        ticks: manaTicks,
        tickColor: 'rgba(36,24,16,0.55)',
        tickW: 1.5
      });
    // Subtle dark translucent pill behind mana label so text never collides with tick lines
    const manaLabel = B.feverT > 0
      ? `FEVER OVERDRIVE! ${B.feverT.toFixed(1)}d`
      : `MANA ${Math.floor(B.mana || 0)} / ${manaMax}`;
    const manaPillW = Math.min(manaW - 44, Math.max(96, G.txtW(ctx, manaLabel, 11.5, 900) + 18));
    G.box(ctx, manaX + (manaW - manaPillW) / 2, manaY + 3, manaPillW, 16, 8, 'rgba(28, 16, 8, 0.72)', 0);
    G.outlined(ctx, manaLabel, manaX + manaW / 2, manaY + 11.5, 11.5,
      B.feverT > 0 ? '#FFE88A' : '#FFFDF5', 2.4, ink);
    // Crystal mana emblem on left end
    G.drawIcon(ctx, B.feverT > 0 ? 'bolt' : 'mana', manaX + 14, manaY + 11, 16, B.feverT > 0 ? '#FFE066' : '#87C9FF');

    // ---- BOTTOM THUMB-ZONE: 3 Chunky Tactile Buttons ----
    const btnY = dockY + 78;
    const btnH = 74;

    // Distinct muted signature palettes when not ready (never identical flat grey!)
    const MUTED_ALTAR = { top: '#5D7D5C', base: '#466146', bot: '#2E402E', hi: 'rgba(210,240,210,0.22)', fg: '#DCE8DA' };
    const MUTED_SUMMON = { top: '#947439', base: '#735728', bot: '#4F3A18', hi: 'rgba(255,236,184,0.24)', fg: '#F5E5C4' };
    const MUTED_FEVER = { top: '#5B678E', base: '#444E6E', bot: '#2D344A', hi: 'rgba(205,218,255,0.22)', fg: '#DCE3F5' };

    // 1) Left: ALTAR Lv.X (pulsing cue on ftueStep === 3)
    const tiers = D.ALTAR_TIERS || [{ lv: 1, cost: 8 }];
    const isMaxAltar = B.altarLv >= tiers.length;
    const altarCost = isMaxAltar ? 0 : (tiers[Math.max(0, B.altarLv - 1)].cost || 8);
    const canAltar = !isMaxAltar && (B.mana || 0) >= altarCost;
    const pulseAltar = B.isFtue && B.ftueStep === 3 && canAltar;

    G.drawTactileBtn(ctx, 18, btnY, 102, btnH, {
      style: isMaxAltar ? 'purple' : (canAltar ? 'green' : MUTED_ALTAR),
      label: `ALTAR Lv.${B.altarLv}`,
      sub: isMaxAltar ? 'MAKS!' : `${altarCost} Mana`,
      subIcon: isMaxAltar ? 'crown' : 'mana',
      subColor: (!isMaxAltar && !canAltar) ? '#C1DAC0' : undefined,
      size: 12.5,
      subSize: 10.5,
      r: 14,
      lip: 5,
      pulse: pulseAltar,
      glow: pulseAltar ? 'rgba(255,224,120,0.65)' : false,
      cb: (modalOpen || (!isMaxAltar && !canAltar)) ? null : () => {
        if (typeof Combat().upgradeAltar === 'function') Combat().upgradeAltar();
      }
    });

    // 2) Center Hero: SUMMON! (pulsing pointer/glow on ftueStep <= 2, id:'summon_btn' for hold-to-summon)
    const canSummon = (B.mana || 0) >= 4;
    const summonCharge = Math.max(0, Math.min(1, (B.mana || 0) / 4));
    const pulseSummon = B.isFtue && B.ftueStep <= 2 && canSummon;
    const sBump = B.summonBump > 0 ? 1 + Math.sin((B.summonBump / 0.18) * Math.PI) * 0.06 : 1;
    const sX = 128;
    const sW = 149;

    ctx.save();
    ctx.translate(sX + sW / 2, btnY + btnH / 2);
    ctx.scale(sBump, sBump);
    ctx.translate(-(sX + sW / 2), -(btnY + btnH / 2));

    G.drawTactileBtn(ctx, sX, btnY - 2, sW, btnH + 2, {
      style: canSummon ? 'gold' : MUTED_SUMMON,
      label: canSummon ? 'SUMMON!' : '',
      sub: canSummon ? '4 Mana · Tahan' : '',
      subIcon: canSummon ? 'mana' : null,
      subColor: canSummon ? '#3A2108' : undefined,
      size: 17,
      subSize: 10.5,
      r: 16,
      lip: 6,
      pulse: pulseSummon,
      glow: (pulseSummon || (pityFull && canSummon)) ? 'rgba(255,224,120,0.72)' : false,
      id: modalOpen ? '' : 'summon_btn',
      cb: modalOpen ? null : () => {
        if (typeof Combat().doSummon === 'function') Combat().doSummon();
      }
    });

    // Live subtle mana-fill charge bar inside SUMMON! while recharging toward 4 mana
    if (!canSummon) {
      const fy = btnY - 2;
      const fh = btnH + 2;
      ctx.save();
      ctx.beginPath();
      G.rpath(ctx, sX + 2, fy + 2, sW - 4, fh - 4, 14);
      ctx.clip();
      const fillW = (sW - 4) * summonCharge;
      const cg = ctx.createLinearGradient(sX, fy, sX, fy + fh);
      cg.addColorStop(0, 'rgba(255,212,82,0.52)');
      cg.addColorStop(1, 'rgba(245,178,34,0.38)');
      ctx.fillStyle = cg;
      ctx.fillRect(sX + 2, fy + 2, fillW, fh - 4);
      if (summonCharge > 0.04 && summonCharge < 0.99) {
        ctx.fillStyle = 'rgba(255,244,196,0.55)';
        ctx.fillRect(sX + 2 + fillW - 2, fy + 2, 2.5, fh - 4);
      }
      ctx.restore();

      G.outlined(ctx, 'SUMMON!', sX + sW / 2, fy + fh / 2 - 8, 17, '#F5E5C4', 3.2, ink);
      const subText = `${Math.min(3.9, B.mana || 0).toFixed(1)} / 4 Mana`;
      const sw = G.txtW(ctx, subText, 10.5, 800);
      const sxSub = sX + (sW - (13 + 4 + sw)) / 2;
      G.drawIcon(ctx, 'mana', sxSub + 6.5, fy + fh - 12, 13, '#87C9FF');
      G.txt(ctx, subText, sxSub + 17, fy + fh - 11.6, 10.5, '#FFE09E', 'left', true, 800);
    }
    ctx.restore();

    // Animated bouncing FTUE pointer arrow cleanly ABOVE the entire command dock
    // (zero overlap on rarity odds or MANA gauge text)
    if (!modalOpen && B.isFtue) {
      const bounce = Math.sin(T * 8.5) * 5;
      const cueY = dockY - 12 + bounce;
      if (B.ftueStep <= 2 && canSummon) {
        drawPointerCue(ctx, sX + sW / 2, cueY, 'TAP!');
      } else if (B.ftueStep === 3 && canAltar) {
        drawPointerCue(ctx, 18 + 51, cueY, 'ALTAR!');
      }
    }

    // 3) Right: FEVER / PETIR button (glows electric gold at 100%, muted indigo w/ charge strip otherwise)
    const ultPct = Math.floor(Math.max(0, Math.min(100, B.ult || 0)));
    const ultReady = ultPct >= 100;
    const fX = 285;
    const fW = 102;
    G.drawTactileBtn(ctx, fX, btnY, fW, btnH, {
      style: ultReady ? 'amber' : MUTED_FEVER,
      icon: 'bolt',
      iconSize: ultReady ? 20 : 16,
      iconColor: ultReady ? undefined : '#A8B9EC',
      label: ultReady ? 'PETIR!' : 'FEVER',
      sub: ultReady ? 'SIAP 100%!' : `${ultPct}%`,
      subColor: ultReady ? '#3A2108' : '#C3D0F0',
      size: 13,
      subSize: 10.5,
      r: 14,
      lip: 5,
      pulse: ultReady,
      glow: ultReady ? 'rgba(255,230,90,0.78)' : false,
      cb: (modalOpen || !ultReady) ? null : () => {
        if (typeof Combat().fireUltimate === 'function') Combat().fireUltimate();
      }
    });
    if (!ultReady && ultPct > 0) {
      ctx.save();
      ctx.beginPath();
      G.rpath(ctx, fX + 6, btnY + btnH - 9, fW - 12, 5, 2.5);
      ctx.fillStyle = 'rgba(20, 24, 38, 0.55)';
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#6AA3F8';
      ctx.fillRect(fX + 6, btnY + btnH - 9, (fW - 12) * (ultPct / 100), 5);
      ctx.restore();
    }
  }

  function drawPointerCue(ctx, cx, tipY, label) {
    const G = GFX();
    const ink = State().INK || '#241810';
    ctx.save();
    // Crisp pill badge
    G.box(ctx, cx - 28, tipY - 29, 56, 20, 10, '#FFE078', 2, ink);
    G.txt(ctx, label, cx, tipY - 18.5, 10.5, ink, 'center', false, 900);
    // Downward triangle pointer
    G.poly(ctx, [cx - 8, tipY - 9, cx + 8, tipY - 9, cx, tipY + 1], '#FFE078', 2, ink);
    ctx.restore();
  }

  // ===================== Modals (#181008 0.72 dim overlay) =====================
  function drawDimOverlay(ctx) {
    const St = State();
    ctx.save();
    ctx.fillStyle = 'rgba(24, 16, 8, 0.72)';
    ctx.fillRect(0, 0, St.W || 405, St.H || 740);
    ctx.restore();
  }

  function wrapText(ctx, text, maxW) {
    const words = String(text || '').split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // (a) Roguelike Draft Modal
  function drawDraftModal(ctx, B) {
    const St = State();
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const ink = St.INK || '#241810';
    const synTable = D.SYNERGIES || {};
    const rarTable = D.RARITY || [];

    drawDimOverlay(ctx);

    const top = Math.max(58, 48 + safeTop());
    G.drawRibbon(ctx, W / 2, top, 250, 38, 'GELOMBANG BERES!', '#F5B222', '#FFFDF5');
    G.outlined(ctx, 'Pilih 1 Buff · 2 Kartu sama = Sinergi!', W / 2, top + 54, 12.5, '#F6E9C9', 2.8, ink);

    const cards = B.draft || [];
    const draftSynCounts = {};
    for (const card of cards) {
      const k = (card && (card.synergy || card.tag)) || 'API';
      draftSynCounts[k] = (draftSynCounts[k] || 0) + 1;
    }

    const cardX = 24;
    const cardW = W - 48;
    const cardH = 112;
    const gap = 14;
    const startY = top + 76;

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const cy = startY + i * (cardH + gap);
      const synKey = c.synergy || c.tag || 'API';
      const syn = synTable[synKey] || { name: synKey, col: '#F5B222', icon: 'star' };
      const rar = rarTable[c.rarity || 0] || { col: '#3B9BE8' };
      const owned = (B.tags && B.tags[synKey]) || 0;
      const completesOwned = owned >= 1 && !(B.synergies && B.synergies[synKey]);
      const pairedInDraft = (draftSynCounts[synKey] || 0) >= 2;
      const hasComboHook = completesOwned || pairedInDraft;

      G.drawParchmentCard(ctx, cardX, cy, cardW, cardH, 14, {
        accent: hasComboHook ? '#F5B222' : rar.col,
        accentW: hasComboHook ? 2.8 : 2.2,
        sheen: (c.rarity || 0) >= 2 || completesOwned,
        shadowY: 4
      });

      // Synergy icon medallion on left
      G.circ(ctx, cardX + 38, cy + cardH / 2, 24, syn.col || '#F5B222', 2.4, ink);
      G.drawIcon(ctx, syn.icon || 'star', cardX + 38, cy + cardH / 2, 24, '#FFFDF5');

      // Synergy tag pill
      G.box(ctx, cardX + 72, cy + 16, 62, 19, 9.5, syn.col || '#F5B222', 1.8, ink);
      G.outlined(ctx, synKey, cardX + 103, cy + 26, 9.5, '#FFFDF5', 2.2, ink);

      // Crisp gold 'SINERGI!' / 'PASANGAN!' corner badge when card triggers or pairs synergy
      if (hasComboHook) {
        const badgeTxt = completesOwned ? 'SINERGI!' : 'PASANGAN!';
        const bw = completesOwned ? 74 : 84;
        const bx = cardX + cardW - bw - 10;
        G.box(ctx, bx, cy - 8, bw, 19, 9.5, '#FFD447', 1.9, ink);
        G.drawIcon(ctx, 'star', bx + 11, cy + 1.5, 10, '#FFFDF5');
        G.txt(ctx, badgeTxt, bx + bw / 2 + 5, cy + 2, 8.8, '#3A2108', 'center', false, 900);
      }

      // Title + wrapped Indonesian description
      G.txt(ctx, c.name || 'Buff', cardX + 72, cy + 49, 15.5, ink, 'left', false, 900);
      ctx.font = `700 11.5px ${St.FONT || 'sans-serif'}`;
      const lines = wrapText(ctx, c.desc || '', cardW - 168);
      for (let li = 0; li < Math.min(2, lines.length); li++) {
        G.txt(ctx, lines[li], cardX + 72, cy + 70 + li * 15, 11.5, '#5E4229', 'left', false, 700);
      }

      // Tactile PILIH button
      G.drawTactileBtn(ctx, cardX + cardW - 86, cy + cardH / 2 - 21, 74, 42, {
        style: 'green',
        label: 'PILIH',
        size: 12.5,
        r: 11,
        lip: 4,
        cb: () => {
          playSfx('card');
          if (typeof Combat().pickDraftCard === 'function') Combat().pickDraftCard(i);
        }
      });
    }

    // Bottom cleanly spaced 'AMBIL SEMUA (IKLAN)' button
    const allBtnY = Math.min(H - safeBottom() - 78, startY + cards.length * (cardH + gap) + 12);
    G.drawTactileBtn(ctx, 40, allBtnY, W - 80, 50, {
      style: 'gold',
      icon: 'video',
      iconSize: 18,
      label: 'AMBIL SEMUA (IKLAN)',
      sub: 'Aktifkan 3 Kartu Sekaligus!',
      subColor: '#3A2108',
      size: 14,
      subSize: 10.5,
      r: 14,
      lip: 5,
      pulse: true,
      glow: 'rgba(255,224,120,0.45)',
      cb: () => {
        playSfx('click');
        requestAd('Ambil Semua 3 Kartu Buff', () => {
          if (typeof Combat().pickDraftCard === 'function') Combat().pickDraftCard(-1);
        });
      }
    });
  }

  // (b) Pause Modal
  function drawPauseModal(ctx) {
    const St = State();
    const S = St.S || {};
    const settings = S.settings || { sfx: true, bgm: true };
    const G = GFX();
    const W = St.W || 405;
    const H = St.H || 740;

    drawDimOverlay(ctx);

    const pw = 310;
    const ph = 326;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2 - 10;

    G.drawParchmentCard(ctx, px, py, pw, ph, 18, { shadowY: 6 });
    G.drawRibbon(ctx, W / 2, py - 18, 186, 36, 'JEDA', '#6B4426', '#FFFDF5');

    // Resume
    G.drawTactileBtn(ctx, px + 28, py + 42, pw - 56, 48, {
      style: 'green',
      icon: 'play',
      label: 'LANJUT',
      size: 15.5,
      r: 13,
      lip: 4.5,
      cb: () => {
        playSfx('click');
        St.RT.paused = false;
      }
    });

    // Restart
    G.drawTactileBtn(ctx, px + 28, py + 102, pw - 56, 46, {
      style: 'gold',
      label: 'ULANGI BABAK',
      size: 14,
      r: 13,
      lip: 4.5,
      cb: () => {
        playSfx('click');
        St.RT.paused = false;
        if (typeof Combat().startBattle === 'function') Combat().startBattle(S.stage || 0);
      }
    });

    // SFX & BGM toggles side-by-side
    const togW = (pw - 68) / 2;
    G.drawTactileBtn(ctx, px + 28, py + 162, togW, 48, {
      style: settings.sfx !== false ? 'blue' : 'gray',
      icon: settings.sfx !== false ? 'soundOn' : 'soundOff',
      label: 'SFX',
      sub: settings.sfx !== false ? 'NYALA' : 'MATI',
      size: 12.5,
      subSize: 9.5,
      r: 12,
      lip: 4,
      cb: () => {
        if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
        S.settings.sfx = !(S.settings.sfx !== false);
        if (typeof St.save === 'function') St.save();
        if (typeof Audio().syncSettings === 'function') Audio().syncSettings();
        if (S.settings.sfx) playSfx('click');
      }
    });
    G.drawTactileBtn(ctx, px + 40 + togW, py + 162, togW, 48, {
      style: settings.bgm !== false ? 'blue' : 'gray',
      icon: settings.bgm !== false ? 'soundOn' : 'soundOff',
      label: 'BGM',
      sub: settings.bgm !== false ? 'NYALA' : 'MATI',
      size: 12.5,
      subSize: 9.5,
      r: 12,
      lip: 4,
      cb: () => {
        if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
        S.settings.bgm = !(S.settings.bgm !== false);
        if (typeof St.save === 'function') St.save();
        if (typeof Audio().syncSettings === 'function') Audio().syncSettings();
        playSfx('click');
      }
    });

    // Main Menu
    G.drawTactileBtn(ctx, px + 28, py + 232, pw - 56, 46, {
      style: 'wood',
      icon: 'castle',
      label: 'MENU UTAMA',
      size: 14,
      r: 13,
      lip: 4.5,
      cb: () => {
        playSfx('click');
        St.RT.paused = false;
        St.RT.screen = 'menu';
        if (typeof Combat().initMenuDiorama === 'function') Combat().initMenuDiorama();
      }
    });
  }

  // (c) Victory / Defeat End Modal
  function drawEndModal(ctx, B) {
    const St = State();
    const S = St.S || {};
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const ink = St.INK || '#241810';
    const win = B.state === 'win';
    const stages = D.STAGES || [];
    const curIdx = B.stageIdx != null ? B.stageIdx : (S.stage || 0);
    const hasNext = curIdx < stages.length - 1;

    drawDimOverlay(ctx);

    const pw = 332;
    const ph = win ? 404 : 396;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2 - 4;

    G.drawParchmentCard(ctx, px, py, pw, ph, 18, {
      accent: win ? '#F5B222' : '#DC443A',
      accentW: 2.8,
      sheen: win,
      shadowY: 6
    });

    G.drawRibbon(ctx, W / 2, py - 20, 232, 42,
      win ? 'MENANG!' : 'KALAH...', win ? '#F5B222' : '#DC443A', '#FFFDF5');

    if (win) {
      // 3 Stars Celebration Row
      const starsEarned = Math.max(1, Math.min(3, B.starsEarned || 1));
      const starY = py + 58;
      for (let i = 0; i < 3; i++) {
        const sx = W / 2 + (i - 1) * 56;
        const sy = starY + (i === 1 ? -10 : 0);
        const lit = i < starsEarned;
        G.drawIcon(ctx, lit ? 'star' : 'starEmpty', sx, sy, i === 1 ? 46 : 38, lit ? '#FFD447' : '#8C7A66');
      }

      // Stage Name
      const stName = (stages[curIdx] && stages[curIdx].name) || `Babak ${curIdx + 1}`;
      G.txt(ctx, stName, W / 2, py + 98, 13.5, '#5E4229', 'center', false, 800);

      // BOTH Gold AND Gems Rewards Panel
      G.box(ctx, px + 24, py + 116, pw - 48, 66, 12, '#EFE0B8', 2.2, ink);
      const rMid = W / 2;

      // Gold side
      G.drawIcon(ctx, 'coin', rMid - 72, py + 149, 26);
      G.outlined(ctx, '+' + fmt(B.rewardGold || 0), rMid - 28, py + 149, 18, '#FFE078', 3.4, ink);

      // Divider
      ctx.strokeStyle = 'rgba(94,66,41,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(rMid + 14, py + 128); ctx.lineTo(rMid + 14, py + 170); ctx.stroke();

      // Gems side
      G.drawIcon(ctx, 'gem', rMid + 42, py + 149, 24);
      G.outlined(ctx, '+' + fmt(B.rewardGems || 0), rMid + 84, py + 149, 18, '#FF9CE3', 3.4, ink);

      // KLAIM x2 (IKLAN)
      G.drawTactileBtn(ctx, px + 24, py + 200, pw - 48, 52, {
        style: 'gold',
        icon: 'video',
        label: 'KLAIM x2 EMAS (IKLAN)',
        sub: `+${fmt((B.rewardGold || 0) * 2)} Emas & +${fmt(B.rewardGems || 0)} Permata`,
        subColor: '#3A2108',
        size: 13.5,
        subSize: 10,
        r: 13,
        lip: 5,
        pulse: true,
        cb: () => {
          playSfx('click');
          requestAd('Klaim x2 Emas', () => {
            if (typeof Combat().claimEnd === 'function') Combat().claimEnd(true);
            if (hasNext) S.stage = curIdx + 1;
            if (typeof St.save === 'function') St.save();
            St.RT.screen = 'castle';
          });
        }
      });

      // LANJUT BABAK
      G.drawTactileBtn(ctx, px + 24, py + 266, pw - 48, 50, {
        style: 'green',
        icon: 'play',
        label: hasNext ? `LANJUT BABAK ${curIdx + 2}` : 'KLAIM & UPGRADE',
        size: 14.5,
        r: 13,
        lip: 5,
        cb: () => {
          playSfx('click');
          if (typeof Combat().claimEnd === 'function') Combat().claimEnd(false);
          if (hasNext) {
            S.stage = curIdx + 1;
            if (typeof St.save === 'function') St.save();
            if (typeof Combat().startBattle === 'function') Combat().startBattle(S.stage);
          } else {
            St.RT.screen = 'castle';
          }
        }
      });

      // BAGIKAN button
      G.drawTactileBtn(ctx, px + 56, py + 330, pw - 112, 44, {
        style: 'blue',
        icon: 'share',
        label: 'BAGIKAN',
        size: 13,
        r: 12,
        lip: 4,
        cb: () => {
          playSfx('click');
          const P = Plat();
          if (typeof P.shareAppMessage === 'function') {
            P.shareAppMessage({
              title: `Aku baru menaklukkan ${stName} di Summon Clash!`
            });
          }
          if (FX().toast) FX().toast('Terima kasih sudah berbagi!', '#FFE078');
        }
      });
    } else {
      // DEFEAT: Loss recovery screen
      const pctLeft = Math.max(1, Math.min(100, B.enemyHpPctLeft || Math.round((B.eHp / Math.max(1, B.eMax)) * 100)));
      G.txt(ctx, `Kastil Musuh Sisa ${pctLeft}% HP!`, W / 2, py + 52, 16, '#8F201A', 'center', false, 900);

      G.drawProgressBar(ctx, px + 26, py + 72, pw - 52, 22, pctLeft / 100, '#DC443A', '#3B2313', {
        lw: 2.4,
        label: `${pctLeft}% TERSISA`,
        labelSize: 11
      });

      // Consolation gold pill
      G.box(ctx, px + 76, py + 106, pw - 152, 32, 16, '#EFE0B8', 2, ink);
      G.drawIcon(ctx, 'coin', W / 2 - 36, py + 122, 18);
      G.outlined(ctx, '+' + fmt(B.rewardGold || 0), W / 2 + 12, py + 122.5, 14, '#FFE078', 3, ink);

      let by = py + 154;

      // BANGKIT +55% HP (IKLAN) if not yet revived
      if (!B.revived) {
        G.drawTactileBtn(ctx, px + 24, by, pw - 48, 54, {
          style: 'blue',
          icon: 'video',
          label: 'BANGKIT +55% HP (IKLAN)',
          sub: 'Sapu Musuh Dekat & Lanjut Tarung!',
          size: 13.5,
          subSize: 10,
          r: 13,
          lip: 5,
          pulse: true,
          glow: 'rgba(135,201,255,0.55)',
          cb: () => {
            playSfx('click');
            requestAd('Bangkit +55% HP', () => {
              if (typeof Combat().reviveBattle === 'function') Combat().reviveBattle();
            });
          }
        });
        by += 68;
      }

      // UPGRADE & COBA LAGI (goes to castle hub)
      G.drawTactileBtn(ctx, px + 24, by, pw - 48, 52, {
        style: 'gold',
        icon: 'castle',
        label: 'UPGRADE & COBA LAGI',
        size: 14,
        r: 13,
        lip: 5,
        cb: () => {
          playSfx('click');
          if (typeof Combat().claimEnd === 'function') Combat().claimEnd(false);
          St.RT.screen = 'castle';
        }
      });
      by += 66;

      // ULANG CEPAT
      G.drawTactileBtn(ctx, px + 24, by, pw - 48, 48, {
        style: 'green',
        icon: 'play',
        label: 'ULANG CEPAT',
        size: 14,
        r: 13,
        lip: 4.5,
        cb: () => {
          playSfx('click');
          if (typeof Combat().claimEnd === 'function') Combat().claimEnd(false);
          if (typeof Combat().startBattle === 'function') Combat().startBattle(curIdx);
        }
      });
    }
  }

  // ===================== Main Entry =====================
  function draw(ctx) {
    const St = State();
    const RT = St.RT || {};
    const B = RT.B;
    if (!ctx || !B) return;

    const D = Data();
    const stages = D.STAGES || [];
    const st = stages[Math.min(stages.length - 1, Math.max(0, B.stageIdx || 0))] || {};
    const modalOpen = isModalOpen(B);

    // Subtle screen shake offset from SummonFX
    const sh = (typeof FX().getShakeOffset === 'function') ? FX().getShakeOffset() : { x: 0, y: 0 };
    ctx.save();
    if (sh.x || sh.y) ctx.translate(sh.x, sh.y);
    drawBattleground(ctx, B, st);
    ctx.restore();

    // HUD & Command Dock
    drawTopHUD(ctx, B, modalOpen);
    drawCommandDock(ctx, B, modalOpen);

    // Active Modal Overlay (mutually exclusive)
    if (RT.paused) {
      drawPauseModal(ctx);
    } else if (B.state === 'draft') {
      drawDraftModal(ctx, B);
    } else if (B.state === 'win' || B.state === 'lose') {
      drawEndModal(ctx, B);
    }
  }

  g.SummonBattleScreen = {
    draw,
    drawBattleground,
    drawTopHUD,
    drawCommandDock,
    drawDraftModal,
    drawPauseModal,
    drawEndModal,
    drawCastleCracks,
    drawStarCrown,
    drawBossTelegraph
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* === src/screens/hub.js === */
/* =========================================================================
   SUMMON CLASH — Hub Screens & Shared Chrome
   Exports: SummonHubScreen = { drawBottomNav, drawCastle, drawRoster, drawCodex, drawShop }
   Pure Canvas 2D, Zero DOM Dependencies (TikTok Mini Game Safe)
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  function D() { return g.SummonData; }
  function ST() { return g.SummonState; }
  function G() { return g.SummonGFX; }
  function FX() { return g.SummonFX; }
  function AU() { return g.SummonAudio; }
  function PL() { return g.SummonPlatform; }
  function CB() { return g.SummonCombat; }
  function EN() { return g.SummonEngine; }

  function playSfx(name, opt) {
    const a = AU();
    if (a && typeof a.play === 'function') a.play(name, opt);
  }

  function unlockAudio() {
    const a = AU();
    if (a && typeof a.unlock === 'function') a.unlock();
  }

  function getSafeTop() {
    const st = ST();
    const v = st && st.RT && st.RT.view;
    return Math.min(44, Math.max(0, (v && Number(v.safeTop)) || 0));
  }

  function getSafeBottom() {
    const st = ST();
    const v = st && st.RT && st.RT.view;
    return Math.min(28, Math.max(0, (v && Number(v.safeBottom)) || 0));
  }

  function getNavMetrics() {
    const H = ST().H;
    const sb = getSafeBottom();
    const navH = 66 + sb;
    const navY = H - navH;
    const activeLipY = navY - 8;
    return { navH, navY, activeLipY, safeBottom: sb };
  }

  function getTopMetrics() {
    const st = getSafeTop();
    const barH = 50 + st;
    return { safeTop: st, barH, contentTop: barH + 10 };
  }

  function canAffordAnyUpgrade() {
    const st = ST();
    const keys = ['mana', 'luck', 'atk', 'hp'];
    return keys.some((k) => st.S.gold >= st.upCost(k));
  }

  function canAffordAnyUnit() {
    const st = ST();
    const allies = D().ALLIES || [];
    return allies.some((u) => st.S.gold >= st.unitUpCost(u));
  }

  function isDailyClaimable() {
    const st = ST();
    const today = new Date().toISOString().slice(0, 10);
    return !st.S.daily || st.S.daily.lastClaim !== today;
  }

  function canAffordAnyGemItem() {
    const st = ST();
    const items = D().GEM_SHOP || [];
    return items.some((it) => st.S.gems >= it.cost);
  }

  function drawRedDot(ctx, x, y, r) {
    const gfx = G();
    gfx.circ(ctx, x, y + 1, r + 0.5, 'rgba(36,24,16,0.42)', 0);
    gfx.circ(ctx, x, y, r, '#DC443A', 1.8, '#241810');
    gfx.circ(ctx, x - r * 0.28, y - r * 0.28, r * 0.3, '#FFB0A8', 0);
  }

  // Soft line wrapper for concise Indonesian Codex lore
  function drawWrappedText(ctx, text, x, y, maxW, lineH, maxLines, size, color, align, weight) {
    const gfx = G();
    const words = String(text || '').split(' ');
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? (cur + ' ' + words[i]) : words[i];
      if (gfx.txtW(ctx, test, size, weight || 700) <= maxW) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        cur = words[i];
        if (lines.length >= maxLines - 1) break;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    for (let i = 0; i < lines.length; i++) {
      gfx.txt(ctx, lines[i], x, y + i * lineH, size, color, align || 'left', false, weight || 700);
    }
  }

  // Warm handcrafted parchment background (replaces flat cream SaaS bg)
  function drawParchmentBackdrop(ctx) {
    const st = ST();
    const gfx = G();
    const W = st.W;
    const H = st.H;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#F1DEB4');
    bg.addColorStop(0.5, '#E7CCA0');
    bg.addColorStop(1, '#D6B176');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle diagonal parchment weave lines (deterministic, anti-polka-dot)
    ctx.save();
    ctx.strokeStyle = 'rgba(116,80,38,0.055)';
    ctx.lineWidth = 1;
    const step = 18;
    ctx.beginPath();
    for (let d = -H; d < W + H; d += step) {
      ctx.moveTo(d, 0);
      ctx.lineTo(d + H * 0.45, H);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,235,0.09)';
    ctx.beginPath();
    for (let d = -H; d < W + H; d += step * 2) {
      ctx.moveTo(d + 2, 0);
      ctx.lineTo(d + 2 + H * 0.45, H);
    }
    ctx.stroke();

    // Soft side edge vignette
    const vg = ctx.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(92,58,26,0.16)');
    vg.addColorStop(0.08, 'rgba(92,58,26,0)');
    vg.addColorStop(0.92, 'rgba(92,58,26,0)');
    vg.addColorStop(1, 'rgba(92,58,26,0.16)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // Decorative corner inner frame line
    ctx.strokeStyle = 'rgba(107,68,38,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    gfx.rpath(ctx, 7, 56 + getSafeTop(), W - 14, H - 56 - getSafeTop() - getNavMetrics().navH - 12, 12);
    ctx.stroke();
    ctx.restore();
  }

  // ===================== Shared Top Resource Bar =====================
  function drawTopBar(ctx, title) {
    const st = ST();
    const gfx = G();
    const W = st.W;
    const { safeTop, barH } = getTopMetrics();
    const cy = safeTop + 25;

    // Carved oak header strip
    gfx.drawWoodPanel(ctx, -4, -4, W + 8, barH + 6, 0, {
      rivets: false,
      planks: false,
      shadow: true,
      shadowY: 3,
      lw: 2.8,
      dark: false
    });

    // Gold pill
    gfx.box(ctx, 10, cy - 13, 84, 26, 13, '#3E2513', 2, st.INK);
    gfx.drawIcon(ctx, 'coin', 24, cy, 16);
    gfx.txt(ctx, st.fmt(st.S.gold), 36, cy + 0.5, 13, '#FFE078', 'left', true, 900);

    // Gem pill
    gfx.box(ctx, 99, cy - 13, 64, 26, 13, '#3E2513', 2, st.INK);
    gfx.drawIcon(ctx, 'gem', 112, cy, 15);
    gfx.txt(ctx, st.fmt(st.S.gems), 124, cy + 0.5, 13, '#FFB8EC', 'left', true, 900);

    // Center-right title (compact so it never collides with pills or gear)
    gfx.outlined(ctx, title, 262, cy + 0.5, 14.5, '#FFF7E0', 3.4, st.INK, 'center');

    // Settings gear button (top-right safe corner)
    gfx.drawTactileBtn(ctx, W - 44, cy - 16, 34, 30, {
      style: 'wood',
      icon: 'gear',
      iconSize: 18,
      r: 9,
      lip: 3,
      id: 'hub_settings_btn',
      cb: () => {
        unlockAudio();
        playSfx('click');
        st.RT.settingsOpen = true;
      }
    });
  }

  // ===================== Shared Carved Oak Bottom Nav =====================
  function drawBottomNav(ctx) {
    const st = ST();
    const gfx = G();
    const W = st.W;
    const { navH, navY } = getNavMetrics();
    const curScreen = st.RT.screen;

    // Base carved oak plank anchored to bottom
    gfx.drawWoodPanel(ctx, -4, navY, W + 8, navH + 8, 0, {
      rivets: false,
      planks: false,
      shadow: false,
      lw: 3,
      dark: true
    });

    // Top brass trim line
    ctx.fillStyle = '#C9963A';
    ctx.fillRect(0, navY + 1, W, 2.2);

    const tabs = [
      { id: 'menu',   label: 'Main',    icon: 'castle', active: curScreen === 'menu',   badge: false },
      { id: 'castle', label: 'Upgrade', icon: 'crown',  active: curScreen === 'castle', badge: canAffordAnyUpgrade() },
      { id: 'roster', label: 'Pasukan', icon: 'sword',  active: curScreen === 'roster', badge: canAffordAnyUnit() },
      { id: 'codex',  label: 'Kodeks',  icon: 'book',   active: curScreen === 'codex',  badge: false },
      { id: 'shop',   label: 'Toko',    icon: 'gift',   active: curScreen === 'shop' || curScreen === 'perks', badge: isDailyClaimable() || canAffordAnyGemItem() }
    ];

    const slotW = W / tabs.length;
    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      const tx = i * slotW;
      const cx = tx + slotW / 2;

      if (tab.active) {
        // Raised carved oak + gold arch active tab
        gfx.box(ctx, tx + 4, navY - 8, slotW - 8, 66, 12, '#8F5B31', 2.8, st.INK);
        gfx.box(ctx, tx + 8, navY - 4, slotW - 16, 4, 2, '#FFD452', 0);
        gfx.drawIcon(ctx, tab.icon, cx, navY + 18, 25);
        gfx.outlined(ctx, tab.label, cx, navY + 42, 10.8, '#FFE27D', 2.8, st.INK);
      } else {
        gfx.drawIcon(ctx, tab.icon, cx, navY + 23, 22, '#DFCFAF');
        gfx.txt(ctx, tab.label, cx, navY + 45, 10.2, '#EEDEC0', 'center', true, 800);
      }

      if (tab.badge) {
        drawRedDot(ctx, tab.active ? cx + 14 : cx + 15, navY + (tab.active ? 4 : 12), 5.5);
      }

      gfx.registerBtn(tx + 1, navY - 8, slotW - 2, navH + 8, () => {
        unlockAudio();
        playSfx('click');
        const fx = FX();
        if (fx && Array.isArray(fx.banners)) fx.banners.length = 0;
        st.RT.screen = tab.id;
      }, 'nav_' + tab.id);
    }
  }

  // ===================== Synergy Pill Helper =====================
  function drawSynergyBadge(ctx, synKey, x, y, w, h) {
    const gfx = G();
    const syn = (D().SYNERGIES && D().SYNERGIES[synKey]) || null;
    if (!syn) return;
    gfx.box(ctx, x, y, w, h, h / 2, syn.bg || '#FFF2CC', 1.6, syn.col || '#6B4426');
    gfx.drawIcon(ctx, syn.icon || 'star', x + 9, y + h / 2, Math.max(9, h - 5), syn.col);
    gfx.txt(ctx, syn.name, x + 17 + (w - 19) / 2, y + h / 2 + 0.4, 8.2, '#241810', 'center', false, 900);
  }

  // ===================== 1. Castle Upgrade Screen =====================
  function drawCastle(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const padX = 14;
    const innerW = W - padX * 2;
    const S = st.S;
    const stageInfo = data.STAGES[S.stage] || data.STAGES[0];
    const totalStars = (S.stageStars || []).reduce((a, b) => a + (b || 0), 0);

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'UPGRADE KASTIL');

    // Illustrated Castle Header Card
    const hdrY = contentTop;
    const hdrH = 122;
    gfx.drawWoodPanel(ctx, padX, hdrY, innerW, hdrH, 14, { rivets: true, shadowY: 4 });
    // Recessed parchment stage info pane on right
    gfx.drawParchmentCard(ctx, padX + 98, hdrY + 12, innerW - 110, hdrH - 24, 10, {
      notches: false,
      shadow: false,
      lw: 2.2
    });

    // Player castle sprite (cleanly framed, zero clipping)
    const castleImg = st.RT.IMG && st.RT.IMG.castle_player;
    gfx.drawSprite(ctx, castleImg, padX + 54, hdrY + hdrH - 12, 90, false, 1, { shadowScale: 0.9 });

    // Stats inside header card
    const rx = padX + 109;
    gfx.outlined(ctx, 'KASTIL BABAK ' + (S.stage + 1), rx, hdrY + 26, 12.5, '#F5B222', 3, st.INK, 'left');
    gfx.txt(ctx, stageInfo.name, rx, hdrY + 42, 10.5, '#6B4426', 'left', false, 800);

    // Compact stat chips: Power, HP, Stars
    gfx.drawIcon(ctx, 'sword', rx + 8, hdrY + 60, 14);
    gfx.txt(ctx, 'x' + st.globalPow().toFixed(2), rx + 20, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    gfx.drawIcon(ctx, 'shield', rx + 80, hdrY + 60, 14);
    gfx.txt(ctx, st.fmt(st.castleMaxHp()) + ' HP', rx + 92, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    gfx.drawIcon(ctx, 'star', rx + 184, hdrY + 60, 14);
    gfx.txt(ctx, totalStars + '/15', rx + 195, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    // Quick battle button
    gfx.drawTactileBtn(ctx, rx, hdrY + 74, innerW - 130, 30, {
      style: 'green',
      icon: 'play',
      iconSize: 14,
      label: 'PERANG BABAK ' + (S.stage + 1),
      size: 11.5,
      r: 9,
      lip: 3,
      id: 'castle_quick_play',
      cb: () => {
        unlockAudio();
        playSfx('click');
        const cb = CB();
        if (cb && typeof cb.startBattle === 'function') cb.startBattle(S.stage);
      }
    });

    // 4 Tactile Parchment Upgrade Cards
    const items = [
      {
        key: 'mana',
        title: 'Aliran Mana',
        icon: 'mana',
        accent: '#3B9BE8',
        cur: st.manaRateBase().toFixed(2) + '/d',
        nxt: (st.manaRateBase() + 0.15).toFixed(2) + '/d'
      },
      {
        key: 'luck',
        title: 'Keberuntungan Hoki',
        icon: 'clover',
        accent: '#43B85A',
        cur: '+' + st.luckBonus() + '%',
        nxt: '+' + (st.luckBonus() + 3) + '%'
      },
      {
        key: 'atk',
        title: 'Kekuatan Pasukan',
        icon: 'sword',
        accent: '#DC443A',
        cur: 'x' + st.globalPow().toFixed(2),
        nxt: 'x' + (st.globalPow() + 0.18).toFixed(2)
      },
      {
        key: 'hp',
        title: 'Pertahanan Kastil',
        icon: 'shield',
        accent: '#F5B222',
        cur: st.fmt(st.castleMaxHp()),
        nxt: st.fmt(st.castleMaxHp() + 60)
      }
    ];

    const listTop = hdrY + hdrH + 14;
    const adBtnH = 44;
    const adBtnGap = 14;
    const bottomSafeEdge = activeLipY - 16; // >=16px gap above raised bottom nav lip
    const adBtnY = bottomSafeEdge - adBtnH;
    const availH = adBtnY - adBtnGap - listTop;
    const gap = 10;
    const cardH = Math.max(72, Math.min(108, Math.floor((availH - gap * 3) / 4)));

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const cy = listTop + i * (cardH + gap);
      const lv = S.upgrades[it.key] || 0;
      const cost = st.upCost(it.key);
      const canBuy = S.gold >= cost;

      gfx.drawParchmentCard(ctx, padX, cy, innerW, cardH, 12, {
        accent: it.accent,
        accentW: 1.8,
        notches: false,
        shadowY: 3
      });

      // Left icon medallion
      gfx.circ(ctx, padX + 34, cy + cardH / 2, 23, '#3E2513', 2.2, st.INK);
      gfx.circ(ctx, padX + 34, cy + cardH / 2, 18.5, '#F6E9C9', 1.6, it.accent);
      gfx.drawIcon(ctx, it.icon, padX + 34, cy + cardH / 2, 23);

      // Title & Level pill
      const tx = padX + 66;
      const rowTop = cy + Math.max(17, Math.floor(cardH * 0.24));
      const rowMid = cy + Math.floor(cardH * 0.51);
      gfx.txt(ctx, it.title, tx, rowTop, 13.5, st.INK, 'left', false, 900);
      gfx.box(ctx, tx, rowMid - 8, 44, 16, 8, it.accent, 1.5, st.INK);
      gfx.txt(ctx, 'Lv.' + lv, tx + 22, rowMid + 0.3, 9.5, '#FFFDF5', 'center', false, 900);

      // Delta text (current [bold chevron] emerald next)
      const curX = tx + 52;
      gfx.txt(ctx, it.cur, curX, rowMid + 0.3, 11, '#5C3A1E', 'left', false, 800);
      const curW = gfx.txtW(ctx, it.cur, 11, 800);
      const chevX = curX + curW + 8;
      gfx.poly(ctx, [chevX, rowMid - 4.2, chevX + 5.5, rowMid, chevX, rowMid + 4.2], '#257A36', 0);
      gfx.txt(ctx, it.nxt, chevX + 10, rowMid + 0.3, 11.4, '#257A36', 'left', false, 900);

      // Sleek beveled brass-socket progress bar (10 levels per tier)
      const tierCount = 10;
      const filled = lv % tierCount === 0 && lv > 0 ? tierCount : (lv % tierCount);
      const barW = Math.min(182, innerW - 182);
      const barY = cy + cardH - 20;
      // Brass outer bezel socket
      gfx.box(ctx, tx - 1.5, barY - 1.5, barW + 3, 13, 6.5, '#B8872F', 1.5, st.INK);
      gfx.drawProgressBar(ctx, tx, barY, barW, 10, filled / tierCount, it.accent, '#362214', {
        r: 5,
        lw: 1.3,
        segments: tierCount,
        tickColor: 'rgba(24,14,6,0.55)',
        tickW: 1.2
      });

      // Chunky Buy button on right
      const bw = 96;
      const bh = 42;
      gfx.drawTactileBtn(ctx, padX + innerW - bw - 10, cy + (cardH - bh) / 2 - 2, bw, bh, {
        style: canBuy ? 'gold' : 'gray',
        label: 'UPGRADE',
        size: 10.5,
        sub: st.fmt(cost),
        subIcon: 'coin',
        subSize: 11,
        r: 10,
        lip: 4,
        pulse: canBuy && i === 0,
        disabled: !canBuy,
        id: 'up_' + it.key,
        cb: () => {
          if (S.gold < cost) return;
          unlockAudio();
          S.gold -= cost;
          S.upgrades[it.key] = (S.upgrades[it.key] || 0) + 1;
          st.save();
          playSfx('altar');
          if (PL() && PL().vibrateShort) PL().vibrateShort('light');
          const fx = FX();
          if (fx) {
            fx.burst(padX + 32, cy + cardH / 2, it.accent, 14, 110);
            fx.floatTxt(padX + innerW - 58, cy + 12, '+1 Lv!', '#FFE066', 14, true);
          }
        }
      });
    }

    // Free Gold Chest Ad Button (neatly spaced above bottom nav)
    const adReward = Math.round(90 + (S.bestStage || 0) * 85);
    gfx.drawTactileBtn(ctx, padX, adBtnY, innerW, adBtnH, {
      style: 'blue',
      icon: 'video',
      iconSize: 20,
      label: 'PETI EMAS GRATIS +' + st.fmt(adReward),
      sub: 'Tonton Iklan Singkat',
      size: 12.5,
      r: 12,
      lip: 4,
      id: 'castle_free_gold_ad',
      cb: () => {
        unlockAudio();
        playSfx('click');
        const en = EN();
        const grant = () => {
          S.gold += adReward;
          st.save();
          playSfx('coin');
          const fx = FX();
          if (fx) {
            fx.confettiBurst(W / 2, adBtnY, 26);
            fx.spawnCoinArc(W / 2, adBtnY, 50, getSafeTop() + 25, false, 10);
            fx.toast('+' + st.fmt(adReward) + ' Emas dari Peti Gratis!', '#FFE078');
          }
        };
        if (en && typeof en.requestAd === 'function') {
          en.requestAd('Peti Emas +' + st.fmt(adReward), grant);
        } else {
          grant();
        }
      }
    });

    drawBottomNav(ctx);
  }

  // ===================== 2. Roster Screen (2x3 Grid) =====================
  function drawRoster(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const S = st.S;

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'PASUKAN');

    const padX = 14;
    const colGap = 11;
    const rowGap = 11;
    const cardW = (W - padX * 2 - colGap) / 2;
    const bottomLimit = activeLipY - 16; // >=16px clear margin above nav lip!
    const availH = bottomLimit - contentTop;
    const cardH = Math.min(182, Math.floor((availH - rowGap * 2) / 3));

    const allies = data.ALLIES || [];
    for (let i = 0; i < allies.length; i++) {
      const u = allies[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = padX + col * (cardW + colGap);
      const y = contentTop + row * (cardH + rowGap);
      const rar = data.RARITY[u.rarity] || data.RARITY[0];
      const lv = (S.units && S.units[u.id]) || 1;
      const star = (S.unitStars && S.unitStars[u.id]) || 1;
      const cost = st.unitUpCost(u);
      const canBuy = S.gold >= cost;
      const pow = st.unitPow(u, star);
      const hpVal = Math.round(u.hp * pow);
      const atkVal = Math.round(u.dmg * pow);

      gfx.drawParchmentCard(ctx, x, y, cardW, cardH, 12, {
        accent: rar.col,
        accentW: 2.2,
        tint: rar.col,
        tintH: 5,
        sheen: u.rarity >= 3,
        notches: false,
        shadowY: 3
      });

      // Top rarity pill + Synergy badge
      gfx.box(ctx, x + 7, y + 9, 54, 15, 7, rar.col, 1.4, st.INK);
      gfx.txt(ctx, rar.name, x + 34, y + 16.8, 8.2, '#FFFDF5', 'center', false, 900);
      drawSynergyBadge(ctx, u.synergy, x + cardW - 58, y + 9, 51, 15);

      // Sprite platform + rarity pedestal glow halo for Epic/Mythic + sprite
      const spriteBaseY = y + cardH - 72;
      const sx = x + cardW / 2;
      if (u.rarity >= 2) {
        const glowCol = u.rarity >= 3 ? 'rgba(245,178,34,0.42)' : 'rgba(150,84,232,0.34)';
        const haloR = Math.min(44, cardW * 0.31);
        const rg = ctx.createRadialGradient(sx, spriteBaseY - 26, 4, sx, spriteBaseY - 26, haloR);
        rg.addColorStop(0, glowCol);
        rg.addColorStop(1, 'rgba(245,178,34,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(sx, spriteBaseY - 26, haloR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = u.rarity >= 3 ? 'rgba(245,178,34,0.65)' : 'rgba(150,84,232,0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, spriteBaseY - 2, 26, 7.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        gfx.circ(ctx, sx, spriteBaseY - 2, 22, 'rgba(107,68,38,0.12)', 0);
      }
      const img = st.RT.IMG && st.RT.IMG[u.img];
      gfx.drawSprite(ctx, img, sx, spriteBaseY, Math.min(68, cardH * 0.40), false, 1, {
        key: u.img,
        star: star
      });

      // Name + Level
      gfx.txt(ctx, u.name, x + cardW / 2, y + cardH - 59, 11.8, st.INK, 'center', false, 900);

      // Compact stats line (Lv / HP / ATK)
      const statY = y + cardH - 44;
      gfx.box(ctx, x + 8, statY - 8, cardW - 16, 16, 6, 'rgba(107,68,38,0.14)', 1, 'rgba(107,68,38,0.28)');
      gfx.txt(ctx, 'Lv.' + lv + '  •  HP ' + st.fmt(hpVal) + '  •  ATK ' + st.fmt(atkVal), x + cardW / 2, statY + 0.5, 9, '#472B17', 'center', false, 800);

      // Tactile Upgrade Button
      const bw = cardW - 18;
      const bh = 28;
      gfx.drawTactileBtn(ctx, x + 9, y + cardH - bh - 7, bw, bh, {
        style: canBuy ? 'gold' : 'gray',
        icon: 'coin',
        iconSize: 14,
        label: st.fmt(cost),
        size: 11.5,
        r: 8,
        lip: 3,
        disabled: !canBuy,
        id: 'roster_up_' + u.id,
        cb: () => {
          if (S.gold < cost) return;
          unlockAudio();
          S.gold -= cost;
          S.units[u.id] = (S.units[u.id] || 1) + 1;
          st.save();
          playSfx('evolve');
          if (PL() && PL().vibrateShort) PL().vibrateShort('light');
          const fx = FX();
          if (fx) {
            fx.burst(x + cardW / 2, spriteBaseY - 22, rar.col, 14, 95);
            fx.floatTxt(x + cardW / 2, spriteBaseY - 40, 'Lv.' + S.units[u.id] + '!', '#FFE066', 14, true);
          }
        }
      });
    }

    drawBottomNav(ctx);
  }

  // ===================== 3. Codex Screen (Pasukan vs Musuh) =====================
  function drawCodex(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const S = st.S;
    const tab = st.RT.codexTab === 'enemies' ? 'enemies' : 'allies';

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'KODEKS');

    const padX = 14;
    const innerW = W - padX * 2;
    const tabH = 34;
    const tabW = (innerW - 8) / 2;

    const allies = data.ALLIES || [];
    const enemies = Object.keys(data.ENEMIES || {}).map((k) => data.ENEMIES[k]);
    const seenU = (S.stats && S.stats.seenUnits) || {};
    const seenE = (S.stats && S.stats.seenEnemies) || {};
    const seenUCount = allies.filter((u) => seenU[u.id]).length;
    const seenECount = enemies.filter((e) => seenE[e.id]).length;

    // Toggle tabs: Pasukan vs Musuh
    gfx.drawTactileBtn(ctx, padX, contentTop, tabW, tabH, {
      style: tab === 'allies' ? 'gold' : 'parchment',
      icon: 'sword',
      iconSize: 15,
      label: 'Pasukan (' + seenUCount + '/' + allies.length + ')',
      size: 11.5,
      r: 10,
      lip: 3,
      id: 'codex_tab_allies',
      cb: () => { unlockAudio(); playSfx('click'); st.RT.codexTab = 'allies'; }
    });
    gfx.drawTactileBtn(ctx, padX + tabW + 8, contentTop, tabW, tabH, {
      style: tab === 'enemies' ? 'red' : 'parchment',
      icon: 'fire',
      iconSize: 15,
      label: 'Musuh (' + seenECount + '/' + enemies.length + ')',
      size: 11.5,
      r: 10,
      lip: 3,
      id: 'codex_tab_enemies',
      cb: () => { unlockAudio(); playSfx('click'); st.RT.codexTab = 'enemies'; }
    });

    const list = tab === 'allies' ? allies : enemies;
    const rows = Math.ceil(list.length / 2);
    const gridTop = contentTop + tabH + 14;
    const bottomLimit = activeLipY - 16;
    const showMilestone = rows <= 2;
    const milestoneH = showMilestone ? 64 : 0;
    const milestoneGap = showMilestone ? 14 : 0;
    const colGap = 11;
    const rowGap = 11;
    const cardW = (innerW - colGap) / 2;
    const cardH = Math.min(showMilestone ? 212 : 162, Math.floor((bottomLimit - milestoneH - milestoneGap - gridTop - rowGap * (rows - 1)) / Math.max(1, rows)));

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const isAlly = tab === 'allies';
      const seen = isAlly ? !!seenU[item.id] : !!seenE[item.id];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = padX + col * (cardW + colGap);
      const y = gridTop + row * (cardH + rowGap);
      const rar = isAlly ? (data.RARITY[item.rarity] || data.RARITY[0]) : null;
      const accent = isAlly ? rar.col : (item.boss ? '#DC443A' : '#6B4426');

      gfx.drawParchmentCard(ctx, x, y, cardW, cardH, 12, {
        accent: seen ? accent : '#8A7B68',
        accentW: 2,
        tint: seen ? accent : '#7A6C5C',
        tintH: 5,
        notches: false,
        shadowY: 3
      });

      const spriteBaseY = y + Math.min(82, cardH * 0.44);
      const img = st.RT.IMG && st.RT.IMG[item.img];
      if (seen) {
        if (isAlly) {
          gfx.box(ctx, x + 7, y + 9, 50, 14, 7, rar.col, 1.3, st.INK);
          gfx.txt(ctx, rar.name, x + 32, y + 16.4, 7.8, '#FFFDF5', 'center', false, 900);
          drawSynergyBadge(ctx, item.synergy, x + cardW - 57, y + 9, 50, 14);
        } else {
          const tag = item.boss ? 'BOS' : ('+' + item.gold + 'g');
          gfx.box(ctx, x + 7, y + 9, 52, 14, 7, item.boss ? '#DC443A' : '#6B4426', 1.3, st.INK);
          gfx.txt(ctx, tag, x + 33, y + 16.4, 8, '#FFE078', 'center', false, 900);
        }

        gfx.drawSprite(ctx, img, x + cardW / 2, spriteBaseY, Math.min(58, cardH * 0.32), !isAlly, 1, {
          key: item.img
        });

        gfx.txt(ctx, item.name, x + cardW / 2, spriteBaseY + 11, 11.4, st.INK, 'center', false, 900);
        gfx.txt(ctx, item.role || '', x + cardW / 2, spriteBaseY + 24, 9, accent, 'center', false, 800);

        drawWrappedText(
          ctx,
          isAlly ? item.flavor : item.lore,
          x + cardW / 2,
          spriteBaseY + 37,
          cardW - 18,
          10.5,
          showMilestone ? 3 : 2,
          8.4,
          '#543A22',
          'center',
          700
        );

        // Compact HP / ATK stat strip anchoring the card bottom
        const stripH = 19;
        const stripY = y + cardH - stripH - 7;
        gfx.box(ctx, x + 8, stripY, cardW - 16, stripH, 6, 'rgba(107,68,38,0.14)', 1.2, 'rgba(107,68,38,0.34)');
        const extra = isAlly ? (item.proj ? 'JAUH' : 'DEKAT') : ('SPD ' + item.spd);
        gfx.txt(ctx, 'HP ' + st.fmt(item.hp) + ' • ATK ' + st.fmt(item.dmg) + ' • ' + extra, x + cardW / 2, stripY + stripH / 2 + 0.5, 8.2, '#472B17', 'center', false, 800);
      } else {
        // Real dark-ink silhouette preview (pure Canvas filter, zero DOM createElement)
        gfx.circ(ctx, x + cardW / 2, spriteBaseY - 24, 28, 'rgba(36,24,16,0.10)', 0);
        if (img && img.width && img.height) {
          ctx.save();
          if ('filter' in ctx) ctx.filter = 'brightness(0.06) sepia(0.35)';
          gfx.drawSprite(ctx, img, x + cardW / 2, spriteBaseY, Math.min(58, cardH * 0.32), !isAlly, 0.88, {
            key: item.img,
            shadow: false
          });
          ctx.restore();
        } else {
          gfx.circ(ctx, x + cardW / 2, spriteBaseY - 24, 24, 'rgba(36,24,16,0.28)', 2, '#5C4A38');
        }
        // Subtle corner lock badge
        gfx.circ(ctx, x + cardW - 16, y + 17, 9, '#5C4A38', 1.4, st.INK);
        gfx.drawIcon(ctx, 'lock', x + cardW - 16, y + 17, 10, '#F6E9C9');

        gfx.outlined(ctx, '???', x + cardW / 2, spriteBaseY + 13, 15, '#E9D3A3', 3.2, st.INK);
        gfx.txt(ctx, 'Belum Ditemukan', x + cardW / 2, spriteBaseY + 30, 9.5, '#786048', 'center', false, 800);
        gfx.txt(ctx, isAlly ? 'Summon di medan' : 'Hadapi di babak baru', x + cardW / 2, spriteBaseY + 44, 8.6, '#8F775C', 'center', false, 700);
      }
    }

    // Collection Milestone Bar on 2x2 Enemies view to eliminate dead bottom void
    if (showMilestone) {
      const totalSeen = seenUCount + seenECount;
      const totalAll = allies.length + enemies.length;
      const my = gridTop + rows * (cardH + rowGap) + 4;
      const mh = Math.min(milestoneH, bottomLimit - my);
      if (mh >= 48) {
        gfx.drawWoodPanel(ctx, padX, my, innerW, mh, 12, { rivets: true, shadowY: 3 });
        gfx.drawParchmentCard(ctx, padX + 8, my + 8, innerW - 16, mh - 16, 8, { notches: false, shadow: false, lw: 1.8 });
        gfx.drawIcon(ctx, 'book', padX + 26, my + mh / 2, 20);
        const mx = padX + 44;
        const mw = innerW - 64;
        gfx.txt(ctx, 'Koleksi Kodeks: ' + totalSeen + ' / ' + totalAll, mx, my + 20, 11.5, st.INK, 'left', false, 900);
        gfx.txt(ctx, Math.round((totalSeen / Math.max(1, totalAll)) * 100) + '%', mx + mw, my + 20, 11, '#257A36', 'right', false, 900);
        gfx.drawProgressBar(ctx, mx, my + 31, mw, 13, totalSeen / Math.max(1, totalAll), '#43B85A', '#362214', {
          r: 6.5,
          lw: 1.8,
          segments: Math.max(2, totalAll)
        });
      }
    }

    drawBottomNav(ctx);
  }

  // ===================== 4. Shop & TikTok Perks Screen =====================
  function purchaseGemItem(item, cx, cy) {
    const st = ST();
    const data = D();
    const fx = FX();
    const S = st.S;

    if (S.gems < item.cost) {
      playSfx('click');
      if (fx) fx.toast('Permata tidak cukup!', '#FF8A80');
      return;
    }

    unlockAudio();
    S.gems -= item.cost;
    let msg = item.name + ' dibeli!';

    if (item.type === 'gold') {
      S.gold += item.gold || 0;
      msg = '+' + st.fmt(item.gold) + ' Emas!';
      if (fx) fx.spawnCoinArc(cx, cy, 48, getSafeTop() + 25, false, 12);
    } else if (item.type === 'upgrade') {
      const k = item.upKey || 'mana';
      S.upgrades[k] = (S.upgrades[k] || 0) + 1;
      msg = 'Mata Air Mana Lv.' + S.upgrades[k] + '!';
    } else if (item.type === 'chest') {
      const gMin = item.goldMin || 100;
      const gMax = item.goldMax || 180;
      const gainGold = Math.round(gMin + Math.random() * (gMax - gMin));
      const pool = data.ALLIES || [];
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked) {
        S.units[picked.id] = (S.units[picked.id] || 1) + (item.unitLevels || 1);
        S.stats.seenUnits[picked.id] = 1;
        msg = picked.name + ' +1 Lv & +' + gainGold + 'g!';
      } else {
        msg = '+' + gainGold + ' Emas!';
      }
      S.gold += gainGold;
      if (fx) fx.spawnCoinArc(cx, cy, 48, getSafeTop() + 25, false, 10);
    } else if (item.type === 'mythic_chest') {
      const poolIds = item.pool || ['dragon', 'lion'];
      const pid = poolIds[Math.floor(Math.random() * poolIds.length)];
      const picked = (data.ALLIES || []).find((u) => u.id === pid) || data.ALLIES[0];
      if (picked) {
        S.units[picked.id] = (S.units[picked.id] || 1) + 1;
        S.stats.seenUnits[picked.id] = 1;
        msg = picked.name + ' +1 Lv & +' + item.gold + 'g!';
      }
      S.gold += item.gold || 350;
      if (fx) fx.spawnCoinArc(cx, cy, 48, getSafeTop() + 25, true, 12);
    }

    st.save();
    playSfx('gem');
    if (PL() && PL().vibrateShort) PL().vibrateShort('medium');
    if (fx) {
      fx.confettiBurst(cx, cy, 24);
      fx.burst(cx, cy, '#FFE066', 14, 120);
      fx.banner('BERHASIL!', msg, '#F5B222', 1.8);
      fx.toast(msg, '#FFE078');
    }
  }

  function drawShop(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const plat = PL();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const S = st.S;
    const padX = 14;
    const innerW = W - padX * 2;

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'TOKO & PERKS');

    // Compact header ribbon
    gfx.drawRibbon(ctx, W / 2, contentTop + 2, 224, 28, 'TOKO PERMATA', '#9654E8', '#FFFDF5');

    // 2x2 Gem Shop Grid
    const items = data.GEM_SHOP || [];
    const gridTop = contentTop + 42;
    const colGap = 11;
    const rowGap = 12;
    const cardW = (innerW - colGap) / 2;
    const perkPanelH = 152;
    const bottomLimit = activeLipY - 16;
    const perkY = bottomLimit - perkPanelH;
    const cardH = Math.min(184, Math.floor((perkY - 14 - gridTop - rowGap) / 2));

    for (let i = 0; i < Math.min(4, items.length); i++) {
      const it = items[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = padX + col * (cardW + colGap);
      const y = gridTop + row * (cardH + rowGap);
      const canBuy = S.gems >= it.cost;
      const accentMap = { gold: '#F5B222', green: '#43B85A', blue: '#3B9BE8', purple: '#9654E8' };
      const acc = accentMap[it.color] || '#F5B222';
      const isPopular = it.id === 'mythic_relic';

      gfx.drawParchmentCard(ctx, x, y, cardW, cardH, 12, {
        accent: acc,
        accentW: isPopular ? 2.6 : 2.1,
        tint: acc,
        tintH: 6,
        sheen: isPopular,
        notches: false,
        shadowY: 3
      });

      // Subtle radial sparkle rays behind medallion
      const medX = x + cardW / 2;
      const medY = y + Math.max(36, Math.floor(cardH * 0.27));
      ctx.save();
      ctx.translate(medX, medY);
      ctx.strokeStyle = isPopular ? 'rgba(245,178,34,0.42)' : 'rgba(107,68,38,0.16)';
      ctx.lineWidth = isPopular ? 2.4 : 1.6;
      const rays = 8;
      for (let r = 0; r < rays; r++) {
        const a = (r * Math.PI * 2) / rays + (st.RT.T || 0) * (isPopular ? 0.45 : 0);
        const r0 = 26;
        const r1 = (r % 2 === 0) ? 38 : 32;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();

      // Icon medallion (r: 24 presence)
      gfx.circ(ctx, medX, medY, 24, '#3E2513', 2.2, st.INK);
      gfx.circ(ctx, medX, medY, 19.5, '#FBF3DF', 1.6, acc);
      gfx.drawIcon(ctx, it.icon || 'gift', medX, medY, 25);

      // 'TERPOPULER' mini ribbon badge on Peti Mitos
      if (isPopular) {
        gfx.box(ctx, x + cardW / 2 - 42, y - 7, 84, 16, 8, '#DC443A', 1.8, st.INK);
        gfx.txt(ctx, 'TERPOPULER', x + cardW / 2, y + 1.3, 8.2, '#FFE078', 'center', false, 900);
      }

      gfx.txt(ctx, it.name, medX, y + Math.floor(cardH * 0.52), 12.6, st.INK, 'center', false, 900);
      drawWrappedText(ctx, it.desc, medX, y + Math.floor(cardH * 0.63), cardW - 18, 12, 2, 9.2, '#5E4124', 'center', 700);

      gfx.drawTactileBtn(ctx, x + 12, y + cardH - 39, cardW - 24, 30, {
        style: canBuy ? (it.color || 'gold') : 'gray',
        icon: 'gem',
        iconSize: 14,
        label: String(it.cost),
        size: 12,
        r: 9,
        lip: 3,
        disabled: !canBuy,
        id: 'shop_buy_' + it.id,
        cb: () => purchaseGemItem(it, medX, y + cardH / 2)
      });
    }

    // Bonus TikTok Panel
    gfx.drawWoodPanel(ctx, padX, perkY, innerW, perkPanelH, 14, { rivets: true, shadowY: 4 });
    gfx.drawParchmentCard(ctx, padX + 10, perkY + 10, innerW - 20, perkPanelH - 20, 10, {
      notches: false,
      shadow: false,
      lw: 2
    });

    const px = padX + 20;
    const pw = innerW - 40;
    gfx.drawIcon(ctx, 'tiktok', px + 11, perkY + 29, 20);
    gfx.outlined(ctx, 'BONUS TIKTOK', px + 28, perkY + 29.5, 13.5, '#F5B222', 3, st.INK, 'left');

    // Revisit Status Badge
    const revisitActive = !!(plat && plat._revisitGrantedScenes && Object.keys(plat._revisitGrantedScenes).length > 0);
    const badgeW = 114;
    gfx.box(ctx, px + pw - badgeW, perkY + 19, badgeW, 20, 10, revisitActive ? '#43B85A' : '#6B4426', 1.6, st.INK);
    gfx.drawIcon(ctx, revisitActive ? 'check' : 'star', px + pw - badgeW + 11, perkY + 29, 11, '#FFE078');
    gfx.txt(ctx, revisitActive ? 'Revisit Aktif!' : 'Bonus Kunjungan', px + pw - badgeW + 22, perkY + 29.5, 8.8, '#FFFDF5', 'left', false, 800);

    gfx.txt(ctx, 'Ajak teman main & buka lewat profil untuk hadiah harian!', px + pw / 2, perkY + 55, 9.5, '#5E4124', 'center', false, 700);

    // Share buttons row
    const sBtnW = (pw - 10) / 2;
    gfx.drawTactileBtn(ctx, px, perkY + 72, sBtnW, 44, {
      style: 'cyan',
      icon: 'share',
      iconSize: 17,
      label: 'Bagikan',
      sub: 'Ke Teman',
      size: 12,
      subSize: 9.5,
      r: 10,
      lip: 4,
      id: 'tiktok_share_friend',
      cb: () => {
        unlockAudio();
        playSfx('click');
        if (plat && typeof plat.shareAppMessage === 'function') {
          plat.shareAppMessage({ title: 'Ayo adu pasukan di Summon Clash!' });
        }
        const fx = FX();
        if (fx) fx.toast('Membagikan ke teman...', '#87E8FF');
      }
    });

    gfx.drawTactileBtn(ctx, px + sBtnW + 10, perkY + 72, sBtnW, 44, {
      style: 'purple',
      icon: 'tiktok',
      iconSize: 17,
      label: 'Story',
      sub: 'Bagikan Klip',
      size: 12,
      subSize: 9.5,
      r: 10,
      lip: 4,
      id: 'tiktok_share_story',
      cb: () => {
        unlockAudio();
        playSfx('click');
        if (plat && typeof plat.shareToStory === 'function') {
          plat.shareToStory({ title: 'Pasukanku siap di Summon Clash!' });
        }
        const fx = FX();
        if (fx) fx.toast('Membuka TikTok Story...', '#E6C2FF');
      }
    });

    drawBottomNav(ctx);
  }

  g.SummonHubScreen = {
    drawBottomNav,
    drawCastle,
    drawRoster,
    drawCodex,
    drawShop
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);


/* === src/engine.js === */
/* =========================================================================
   SUMMON CLASH — Thin Orchestrator & Game Loop
   Exports: globalThis.SummonEngine = { startGame, requestAd }
   Debug:   globalThis._debug
   Zero DOM dependencies (pure Canvas 2D + TikTok Mini Game runtime safe)
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const Plat   = () => g.SummonPlatform || {};
  const Data   = () => g.SummonData || {};
  const State  = () => g.SummonState || {};
  const Audio  = () => g.SummonAudio || {};
  const FX     = () => g.SummonFX || {};
  const GFX    = () => g.SummonGFX || {};
  const Combat = () => g.SummonCombat || {};
  const Menu   = () => g.SummonMenuScreen || {};
  const Battle = () => g.SummonBattleScreen || {};
  const Hub    = () => g.SummonHubScreen || {};

  const HOLD_CADENCE = 0.22;
  const AUTOSAVE_SEC = 15.0;
  const AD_SIM_DUR   = 1.2;

  let _started = false;
  let _lastTs = 0;
  let _saveTimer = 0;
  let _holdTimer = 0;
  let _loadingPct = 0;

  function rt() { return State().RT; }
  function W()  { return State().W || 405; }
  function H()  { return State().H || 740; }

  // ===================== Rewarded Ad Wrapper =====================
  function requestAd(label, onReward) {
    const P = Plat();
    const rewardCb = typeof onReward === 'function' ? onReward : function () {};
    const onCancel = (msg) => {
      if (FX().toast) FX().toast(msg || 'Iklan dibatalkan', '#DC443A');
    };
    const onSimulate = (ok) => {
      const r = rt();
      if (!r || r.adSim) return;
      r.adSim = { label: label || 'Iklan Hadiah', t: AD_SIM_DUR, dur: AD_SIM_DUR, onOk: ok };
    };
    if (typeof P.showRewardedAd === 'function') {
      P.showRewardedAd(rewardCb, onCancel, onSimulate);
    } else {
      onSimulate(rewardCb);
    }
  }

  // ===================== Loading Screen =====================
  function drawLoading(ctx, pct) {
    const w = W(), h = H(), G = GFX(), PAL = State().PAL || {};
    ctx.fillStyle = PAL.parch || '#F6E9C9';
    ctx.fillRect(0, 0, w, h);
    if (G.drawWoodPanel) {
      G.drawWoodPanel(ctx, 36, h * 0.36, w - 72, 168, 18, { rivets: true });
    }
    if (G.drawParchmentCard) {
      G.drawParchmentCard(ctx, 50, h * 0.36 + 14, w - 100, 140, 12);
    }
    if (G.outlined) {
      G.outlined(ctx, 'SUMMON CLASH', w / 2, h * 0.36 + 52, 26, '#F5B222', 5, '#241810', 'center');
    }
    if (G.drawProgressBar) {
      G.drawProgressBar(ctx, 74, h * 0.36 + 88, w - 148, 22, pct, '#3B9BE8', '#3A281A', { ticks: 4 });
    }
    if (G.txt) {
      G.txt(ctx, `Memuat arena... ${Math.round(pct * 100)}%`, w / 2, h * 0.36 + 128, 12, '#786048', 'center');
    }
  }

  // ===================== Overlays: Welcome & AdSim =====================
  function drawWelcomeModal(ctx) {
    const r = rt(), G = GFX(), w = W(), h = H();
    if (!r.welcome) return;
    ctx.fillStyle = 'rgba(24,16,8,0.72)';
    ctx.fillRect(0, 0, w, h);
    const mw = 310, mh = 224, mx = (w - mw) / 2, my = (h - mh) / 2;
    G.drawWoodPanel(ctx, mx, my, mw, mh, 18, { rivets: true });
    G.drawParchmentCard(ctx, mx + 12, my + 12, mw - 24, mh - 24, 12);
    G.drawRibbon(ctx, w / 2, my - 10, 220, 34, 'HADIAH KUNJUNGAN', '#F5B222', '#241810');
    G.txt(ctx, r.welcome.title || 'Selamat Datang Kembali!', w / 2, my + 58, 15, '#241810', 'center', false, '900');
    G.txt(ctx, `+${r.welcome.gold} Emas   +${r.welcome.gems} Permata`, w / 2, my + 98, 18, '#B87606', 'center', false, '900');
    G.drawTactileBtn(ctx, w / 2 - 80, my + 136, 160, 48, {
      style: 'green',
      label: 'KLAIM!',
      id: 'welcome_claim',
      cb: () => {
        const S = State().S;
        S.gold = (S.gold || 0) + (r.welcome.gold || 0);
        S.gems = (S.gems || 0) + (r.welcome.gems || 0);
        r.welcome = null;
        if (Audio().play) Audio().play('gem');
        if (FX().confettiBurst) FX().confettiBurst(w / 2, h / 2, 42);
        if (State().save) State().save();
      }
    });
  }

  function drawAdSimModal(ctx) {
    const r = rt(), G = GFX(), w = W(), h = H();
    if (!r.adSim) return;
    const sim = r.adSim;
    const ratio = 1 - Math.max(0, sim.t / (sim.dur || AD_SIM_DUR));
    ctx.fillStyle = 'rgba(24,16,8,0.82)';
    ctx.fillRect(0, 0, w, h);
    const mw = 300, mh = 186, mx = (w - mw) / 2, my = (h - mh) / 2;
    G.drawWoodPanel(ctx, mx, my, mw, mh, 16, { rivets: true });
    G.drawParchmentCard(ctx, mx + 10, my + 10, mw - 20, mh - 20, 10);
    G.txt(ctx, 'IKLAN HADIAH (SIMULASI)', w / 2, my + 44, 13, '#786048', 'center', false, '900');
    G.txt(ctx, sim.label || 'Memuat hadiah...', w / 2, my + 74, 16, '#241810', 'center', false, '900');
    G.drawProgressBar(ctx, mx + 30, my + 100, mw - 60, 20, ratio, '#43B85A', '#3A281A');
    G.drawTactileBtn(ctx, w / 2 - 70, my + 132, 140, 34, {
      style: 'gold',
      label: 'SELESAIKAN',
      fontSize: 12,
      id: 'adsim_skip',
      cb: () => {
        const ok = sim.onOk;
        r.adSim = null;
        if (typeof ok === 'function') ok();
      }
    });
  }

  // ===================== Input Dispatch =====================
  function handleDown(pt) {
    if (Audio().unlock) Audio().unlock();
    const r = rt();
    if (!pt || !r) return;
    if (r.adSim) {
      for (let i = r.btns.length - 1; i >= 0; i--) {
        const b = r.btns[i];
        if (b && b.id === 'adsim_skip' && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          (b.cb || b.fn)();
          return;
        }
      }
      return;
    }
    for (let i = r.btns.length - 1; i >= 0; i--) {
      const b = r.btns[i];
      if (!b || pt.x < b.x || pt.x > b.x + b.w || pt.y < b.y || pt.y > b.y + b.h) continue;
      if (b.id === 'summon_btn') {
        r.holdSummon = true;
        _holdTimer = HOLD_CADENCE;
      }
      const fn = b.cb || b.fn;
      if (typeof fn === 'function') fn();
      return;
    }
  }

  function handleMove(pt) {
    const r = rt();
    if (!r || !r.holdSummon || !pt) return;
    const sb = r.btns.find((b) => b && b.id === 'summon_btn');
    if (sb && (pt.x < sb.x || pt.x > sb.x + sb.w || pt.y < sb.y || pt.y > sb.y + sb.h)) {
      r.holdSummon = false;
    }
  }

  function handleUp() {
    const r = rt();
    if (r) r.holdSummon = false;
    _holdTimer = 0;
  }

  // ===================== Lifecycle =====================
  function bindLifecycle() {
    Plat().bindLifecycle(
      () => {
        const r = rt();
        r.hidden = true;
        r.holdSummon = false;
        if (Audio().setHidden) Audio().setHidden(true);
        if (State().save) State().save();
      },
      () => {
        const r = rt();
        r.hidden = false;
        if (Audio().setHidden) Audio().setHidden(false);
        if (typeof Plat().checkRevisitReward === 'function') {
          Plat().checkRevisitReward((sceneKey) => {
            const isDesk = sceneKey === 'ADD_TO_DESKTOP';
            r.welcome = {
              title: isDesk ? 'Bonus Pintasan Layar Utama!' : 'Bonus Kembali Bermain!',
              gold: isDesk ? 150 : 100,
              gems: isDesk ? 15 : 10
            };
          });
        }
      }
    );
  }

  // ===================== Main Loop =====================
  function renderFrame(ctx, view) {
    const r = rt(), w = W(), h = H();
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#241810';
    ctx.fillRect(0, 0, view.winW, view.winH);
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    r.btns = [];
    const sc = r.screen;
    if (r._prevScreen === 'battle' && sc !== 'battle') {
      const fx = FX();
      if (fx && Array.isArray(fx.banners)) fx.banners.length = 0;
    }
    r._prevScreen = sc;
    if (sc === 'menu' && Menu().draw) Menu().draw(ctx);
    else if (sc === 'battle' && Battle().draw) Battle().draw(ctx);
    else if (sc === 'castle' && Hub().drawCastle) Hub().drawCastle(ctx);
    else if (sc === 'roster' && Hub().drawRoster) Hub().drawRoster(ctx);
    else if (sc === 'codex' && Hub().drawCodex) Hub().drawCodex(ctx);
    else if ((sc === 'shop' || sc === 'perks') && Hub().drawShop) Hub().drawShop(ctx);
    else if (Menu().draw) Menu().draw(ctx);

    if (Menu().drawModals) Menu().drawModals(ctx);
    if (r.welcome) drawWelcomeModal(ctx);
    if (r.adSim) drawAdSimModal(ctx);
    if (FX().drawOverlay) FX().drawOverlay(ctx);
    ctx.restore();
  }

  function tick(ts) {
    const r = rt();
    const dt = _lastTs ? Math.min(0.05, Math.max(0, (ts - _lastTs) / 1000)) : 0.016;
    _lastTs = ts;
    r.T = (r.T || 0) + dt;

    if (r.adSim) {
      r.adSim.t -= dt;
      if (r.adSim.t <= 0) {
        const ok = r.adSim.onOk;
        r.adSim = null;
        if (typeof ok === 'function') ok();
      }
    }

    const frozen = FX().update ? FX().update(dt) : false;

    if (!r.hidden && !r.welcome && !r.paused && !r.adSim) {
      if (r.screen === 'menu' && Combat().updateMenuDiorama) {
        Combat().updateMenuDiorama(dt);
      } else if (r.screen === 'battle' && r.B) {
        if (r.B.state === 'draft') {
          r.B.draftT = (r.B.draftT || 0) + dt;
        } else if (r.B.state === 'battle') {
          if (r.holdSummon && Combat().doSummon) {
            _holdTimer -= dt;
            if (_holdTimer <= 0) {
              _holdTimer = HOLD_CADENCE;
              Combat().doSummon();
            }
          }
          if (!frozen && Combat().simBattle) {
            Combat().simBattle(dt * (r.B.speedOn ? 1.5 : 1));
          }
        }
      }
    }

    _saveTimer += dt;
    if (_saveTimer >= AUTOSAVE_SEC) {
      _saveTimer = 0;
      if (State().save) State().save();
    }

    renderFrame(r.ctx, r.view);
    if (Plat().reportTTIOnce) Plat().reportTTIOnce();

    const raf = g.requestAnimationFrame || ((fn) => setTimeout(() => fn(Date.now()), 16));
    raf(tick);
  }

  // ===================== Asset Preload & Boot =====================
  function startGame() {
    if (_started) return;
    _started = true;

    const r = rt();
    const view = Plat().createScreenCanvas(W(), H());
    r.view = view;
    r.ctx = view.ctx;
    State().S = State().load();

    Plat().bindTouch(view, W(), H(), { onDown: handleDown, onMove: handleMove, onUp: handleUp });
    bindLifecycle();

    const assets = Data().ASSETS || {};
    const keys = Object.keys(assets);
    let loaded = 0;
    const drawLoad = () => {
      const c = r.ctx;
      c.save();
      c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      c.translate(view.ox, view.oy);
      c.scale(view.scale, view.scale);
      drawLoading(c, _loadingPct);
      c.restore();
    };
    drawLoad();

    Promise.all(
      keys.map((k) =>
        Plat().loadImage(k, assets[k]).then((img) => {
          r.IMG[k] = img;
          loaded++;
          _loadingPct = keys.length ? loaded / keys.length : 1;
          drawLoad();
        })
      )
    ).then(() => {
      if (Combat().initMenuDiorama) Combat().initMenuDiorama();
      r.screen = 'menu';
      _lastTs = 0;
      const raf = g.requestAnimationFrame || ((fn) => setTimeout(() => fn(Date.now()), 16));
      raf(tick);
    });
  }

  // ===================== Debug Hook for Automated Verification =====================
  g._debug = {
    getState() { return { S: State().S, RT: rt() }; },
    setScreen(sc) {
      const r = rt();
      const fx = FX();
      if (fx && Array.isArray(fx.banners)) fx.banners.length = 0;
      r.screen = sc;
      r.settingsOpen = false;
      r.dailyOpen = false;
      r.paused = false;
    },
    startBattle(idx) { if (Combat().startBattle) Combat().startBattle(idx != null ? idx : (State().S.stage || 0)); },
    doSummon() { if (Combat().doSummon) Combat().doSummon(); },
    upgradeAltar() { if (Combat().upgradeAltar) Combat().upgradeAltar(); },
    fireUltimate() { if (rt().B) rt().B.ult = 100; if (Combat().fireUltimate) Combat().fireUltimate(); },
    openDraft() { if (Combat().openRoguelikeDraft) Combat().openRoguelikeDraft(); },
    forceWin() { if (Combat().finishBattle) Combat().finishBattle(true); },
    forceLose() { if (Combat().finishBattle) Combat().finishBattle(false); },
    openSettings(v) { rt().settingsOpen = v !== false; },
    openDaily(v) { rt().dailyOpen = v !== false; },
    triggerEvo() {
      const r = rt();
      if (!r.B || !Combat().spawnAlly || !Combat().checkAutoEvolution) return;
      const cat = (Data().ALLIES || []).find((a) => a.id === 'cat');
      if (cat) {
        Combat().spawnAlly(cat, 1, 1);
        Combat().spawnAlly(cat, 1, 1);
        Combat().spawnAlly(cat, 1, 1);
        Combat().checkAutoEvolution();
      }
    }
  };

  g.SummonEngine = { startGame, requestAd };
})(typeof globalThis !== 'undefined' ? globalThis : window);


// TikTok Mini Games Native Runtime Startup
globalThis.SummonEngine.startGame();
