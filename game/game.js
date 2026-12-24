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
    enemy_boss:    'assets/enemy_boss.png',
    // Open-source CC0 HUD & UI icons (zero Unicode emojis)
    icon_elixir:    'assets/icons/icon_elixir.png',
    icon_coin:      'assets/icons/icon_coin.png',
    icon_gem:       'assets/icons/icon_gem.png',
    icon_sword:     'assets/icons/icon_sword.png',
    icon_shield:    'assets/icons/icon_shield.png',
    icon_crown:     'assets/icons/icon_crown.png',
    icon_star:       'assets/icons/icon_star.png',
    icon_star_empty: 'assets/icons/icon_star_empty.png',
    icon_fire:       'assets/icons/icon_fire.png',
    icon_ice:        'assets/icons/icon_ice.png',
    icon_clover:     'assets/icons/icon_clover.png',
    icon_bolt:       'assets/icons/icon_bolt.png',
    icon_castle:     'assets/icons/icon_castle.png',
    icon_book:       'assets/icons/icon_book.png',
    icon_gift:       'assets/icons/icon_gift.png',
    icon_play:       'assets/icons/icon_play.png',
    icon_pause:      'assets/icons/icon_pause.png',
    icon_gear:       'assets/icons/icon_gear.png',
    icon_sound_on:   'assets/icons/icon_sound_on.png',
    icon_sound_off:  'assets/icons/icon_sound_off.png',
    icon_music:      'assets/icons/icon_music.png',
    icon_video:      'assets/icons/icon_video.png',
    icon_share:      'assets/icons/icon_share.png',
    icon_lock:       'assets/icons/icon_lock.png',
    icon_check:      'assets/icons/icon_check.png',
    icon_swap:       'assets/icons/icon_swap.png',
    icon_skull:      'assets/icons/icon_skull.png',
    icon_heart:      'assets/icons/icon_heart.png',
    // Animated 4x2 sprite sheets (row 0 = walk/idle, row 1 = attack)
    sheet_ally_cat:     'assets/sheets/ally_cat_sheet.png',
    sheet_ally_owl:     'assets/sheets/ally_owl_sheet.png',
    sheet_ally_fox:     'assets/sheets/ally_fox_sheet.png',
    sheet_ally_golem:   'assets/sheets/ally_golem_sheet.png',
    sheet_ally_dragon:  'assets/sheets/ally_dragon_sheet.png',
    sheet_ally_lion:    'assets/sheets/ally_lion_sheet.png',
    sheet_enemy_goblin: 'assets/sheets/enemy_goblin_sheet.png',
    sheet_enemy_skel:   'assets/sheets/enemy_skel_sheet.png',
    sheet_enemy_orc:    'assets/sheets/enemy_orc_sheet.png',
    sheet_enemy_boss:   'assets/sheets/enemy_boss_sheet.png'
  };

  // Calibrated Castle Display Heights (from sprite_audit.md)
  const CASTLE_SIZES = { player: 112, enemy: 108 };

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

  // 6 Distinct Ally Units — Clash Royale Elixir costs, nativeDir='right', calibrated sizes
  const ALLIES = [
    {
      id: 'cat', img: 'ally_cat', sheet: 'sheet_ally_cat', cols: 4, rows: 2, name: 'Ksatria Kucing', role: 'Petarung Gesit',
      synergy: 'BAJA', flavor: 'Perisai berani penjaga benteng.',
      nativeDir: 'right', cost: 2,
      rarity: 0, hp: 46, dmg: 10, range: 26, spd: 26, cd: 0.85, size: 48, proj: null,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'owl', img: 'ally_owl', sheet: 'sheet_ally_owl', cols: 4, rows: 2, name: 'Pemanah Hantu', role: 'Penembak Cepat',
      synergy: 'HOKI', flavor: 'Matanya tajam menembus kabut, memburu celah paling berharga.',
      nativeDir: 'right', cost: 3,
      rarity: 0, hp: 32, dmg: 13, range: 132, spd: 23, cd: 1.0, size: 50, proj: 'arrow',
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'fox', img: 'ally_fox', sheet: 'sheet_ally_fox', cols: 4, rows: 2, name: 'Rubah Es', role: 'Penyihir Slow',
      synergy: 'ES', flavor: 'Tongkat kristalnya membekukan langkah musuh dalam sekejap.',
      nativeDir: 'right', cost: 3,
      rarity: 1, hp: 48, dmg: 17, range: 126, spd: 22, cd: 1.2, size: 58, proj: 'ice', splash: 42, slow: 1.8,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'golem', img: 'ally_golem', sheet: 'sheet_ally_golem', cols: 4, rows: 2, name: 'Golem Lumut', role: 'Tank Dorong',
      synergy: 'BAJA', flavor: 'Raksasa batu penjaga jembatan, mendorong balik gelombang musuh.',
      nativeDir: 'right', cost: 4,
      rarity: 1, hp: 145, dmg: 18, range: 28, spd: 15, cd: 1.25, size: 70, proj: null, knock: 14,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'dragon', img: 'ally_dragon', sheet: 'sheet_ally_dragon', cols: 4, rows: 2, name: 'Naga Api', role: 'Semburan Area',
      synergy: 'API', flavor: 'Semburan bara hangatnya menyapu barisan goblin tanpa ampun.',
      nativeDir: 'right', cost: 5,
      rarity: 2, hp: 135, dmg: 38, range: 112, spd: 24, cd: 1.15, size: 66, proj: 'fire', splash: 54,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    },
    {
      id: 'lion', img: 'ally_lion', sheet: 'sheet_ally_lion', cols: 4, rows: 2, name: 'Raja Singa', role: 'Pahlawan Mitos',
      synergy: 'API', flavor: 'Penguasa pedang surya yang raungannya memicu semangat pasukan.',
      nativeDir: 'right', cost: 6,
      rarity: 3, hp: 310, dmg: 68, range: 36, spd: 20, cd: 0.92, size: 72, proj: null, splash: 62, knock: 18,
      starMul: { 1: 1.0, 2: 1.8, 3: 3.0 }
    }
  ];

  // Quick lookup by unit ID
  const ALLIES_BY_ID = {};
  for (let i = 0; i < ALLIES.length; i++) ALLIES_BY_ID[ALLIES[i].id] = ALLIES[i];

  // 4 Distinct Enemy Types — nativeDir='left', calibrated sizes
  const ENEMIES = {
    goblin: {
      id: 'goblin', img: 'enemy_goblin', sheet: 'sheet_enemy_goblin', cols: 4, rows: 2, name: 'Goblin', role: 'Penyerbu Cepat',
      lore: 'Pencuri berkulit ungu yang senang menyerbu beramai-ramai membawa pentungan paku.',
      nativeDir: 'left',
      hp: 58, dmg: 12, range: 24, spd: 27, cd: 0.92, size: 46, gold: 5, proj: null
    },
    skel: {
      id: 'skel', img: 'enemy_skel', sheet: 'sheet_enemy_skel', cols: 4, rows: 2, name: 'Pemanah Tulang', role: 'Penembak Jauh',
      lore: 'Pemanah bayangan yang menembakkan panah ungu dari balik barisan monster.',
      nativeDir: 'left',
      hp: 44, dmg: 16, range: 126, spd: 21, cd: 1.1, size: 56, gold: 8, proj: 'dark'
    },
    orc: {
      id: 'orc', img: 'enemy_orc', sheet: 'sheet_enemy_orc', cols: 4, rows: 2, name: 'Orc Baja', role: 'Pendobrak Berat',
      lore: 'Petarung berzirah merah berduri dengan kapak kembar pemecah perisai.',
      nativeDir: 'left',
      hp: 195, dmg: 28, range: 28, spd: 17, cd: 1.1, size: 66, gold: 15, proj: null
    },
    boss: {
      id: 'boss', img: 'enemy_boss', sheet: 'sheet_enemy_boss', cols: 4, rows: 2, name: 'Raja Iblis', role: 'Bos Akhir',
      lore: 'Penguasa Takhta Iblis bertanduk dengan pedang magma. Setiap tebasan ketiganya meledakkan area depan!',
      nativeDir: 'left',
      hp: 780, dmg: 52, range: 36, spd: 13, cd: 1.05, size: 88, gold: 60, proj: null, splash: 48, boss: true,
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
      short: '+20% Slow & +15% Eliksir',
      desc: '2+ kartu ES: musuh melambat lebih dalam & isi Eliksir lebih cepat.',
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
    { id: 'rage',    synergy: 'API',  name: 'Amukan Naga',      desc: '+22% Kec. Serang & +20% Petir',  rarity: 2, apply: (b) => { b.buff.atkSpd = (b.buff.atkSpd || 0) + 0.22; b.ult = Math.min(100, (b.ult || 0) + 20); } },
    // ES (3)
    { id: 'frost',   synergy: 'ES',   name: 'Aura Beku',        desc: 'Musuh 30% lebih lambat',         rarity: 0, apply: (b) => { b.buff.slow = Math.min(0.55, b.buff.slow + 0.30); } },
    { id: 'mana',    synergy: 'ES',   name: 'Mata Air Eliksir', desc: '+30% kecepatan isi Eliksir',     rarity: 1, apply: (b) => { b.buff.mana += 0.30; } },
    { id: 'glacier', synergy: 'ES',   name: 'Badai Kristal',    desc: '+40% isi Petir & +15% Eliksir',  rarity: 2, apply: (b) => { b.ult = Math.min(100, (b.ult || 0) + 40); b.buff.mana += 0.15; } },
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
      eHp: 1890, mul: 1.32, reward: 85, gems: 15, starGems: [5, 5, 8], recPow: 1.0,
      tint: 'rgba(110, 220, 120, 0.08)', accent: '#43b85a', sky: '#7fd0f5'
    },
    {
      name: 'Lembah Goblin', biome: 'Senja Jingga',
      eHp: 3780, mul: 2.35, reward: 185, gems: 20, starGems: [6, 6, 10], recPow: 1.5,
      tint: 'rgba(245, 165, 50, 0.14)', accent: '#e88b26', sky: '#e8a85e'
    },
    {
      name: 'Benteng Tengkorak', biome: 'Kabut Ungu',
      eHp: 7560, mul: 4.1, reward: 390, gems: 25, starGems: [8, 8, 12], recPow: 2.3,
      tint: 'rgba(120, 75, 195, 0.18)', accent: '#8c52e8', sky: '#7a5fa8'
    },
    {
      name: 'Gerbang Orc', biome: 'Ngarai Bara',
      eHp: 15120, mul: 7.0, reward: 840, gems: 35, starGems: [10, 10, 15], recPow: 3.5,
      tint: 'rgba(215, 70, 50, 0.17)', accent: '#dc443a', sky: '#c45b4a'
    },
    {
      name: 'Takhta Iblis', biome: 'Gerhana Merah',
      eHp: 29700, mul: 11.5, reward: 1700, gems: 50, starGems: [12, 12, 20], recPow: 5.2,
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
      desc: 'Upgrade Permanen Regen Eliksir +1',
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
      { id: 1, enemies: ['goblin', 'goblin', 'goblin', 'skel'], gap: 1.56, mul: m },
      { id: 2, enemies: ['goblin', 'skel', 'goblin', 'orc', 'skel', 'goblin'], gap: 1.31, mul: m },
      { id: 3, enemies: ['orc', 'goblin', 'skel', 'orc', 'skel', 'goblin', 'orc'], gap: 1.13, mul: m },
      { id: 4, enemies: ['orc', 'skel', 'orc', 'orc', 'skel', 'orc', 'skel', 'goblin'], gap: 1.00, mul: m },
      { id: 5, enemies: ['boss', 'orc', 'orc', 'skel', 'orc', 'skel', 'goblin', 'goblin'], gap: 0.90, mul: m, isBoss: true }
    ];
  }

  g.SummonData = {
    ASSETS,
    CASTLE_SIZES,
    RARITY,
    STAR_MUL,
    STAR_SCALE,
    ALLIES,
    ALLIES_BY_ID,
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

  // ===================== Persistent Save (v3 + auto-migrate v2 & v1) =====================
  const SKEY = 'summonClash_save_v3';
  const SKEY_V2 = 'summonClash_save_v2';
  const SKEY_V1 = 'summonClash_save_v1';

  const ELIXIR_MAX = 10;
  const DEFAULT_DECK = ['cat', 'owl', 'fox', 'golem', 'dragon', 'lion'];
  const DEFAULT_UPGRADES = { mana: 0, luck: 0, atk: 0, hp: 0 };
  const DEFAULT_UNITS = { cat: 1, owl: 1, fox: 1, golem: 1, dragon: 1, lion: 1 };
  const DEFAULT_STARS = { cat: 1, owl: 1, fox: 1, golem: 1, dragon: 1, lion: 1 };
  const DEFAULT_SETTINGS = { sfx: true, bgm: true, haptics: true };
  const DEFAULT_DAILY = { day: 0, lastClaim: '' };

  function sanitizeDeck(rawDeck) {
    const valid = DEFAULT_DECK;
    if (!Array.isArray(rawDeck)) return DEFAULT_DECK.slice();
    const seen = {};
    const out = [];
    for (let i = 0; i < rawDeck.length; i++) {
      const id = String(rawDeck[i] || '');
      if (valid.indexOf(id) !== -1 && !seen[id]) {
        seen[id] = true;
        out.push(id);
      }
    }
    if (out.length < 4) {
      for (let i = 0; i < valid.length && out.length < 4; i++) {
        if (!seen[valid[i]]) {
          seen[valid[i]] = true;
          out.push(valid[i]);
        }
      }
    }
    return out.slice(0, 6);
  }

  function freshSave() {
    return {
      gold: 0,
      gems: 10,
      stage: 0,
      bestStage: 0,
      stageStars: [0, 0, 0, 0, 0],
      deck: DEFAULT_DECK.slice(),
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

    // Customizable 4-6 card Battle Deck
    out.deck = sanitizeDeck(raw.deck);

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
    const v3 = readStorage(SKEY);
    if (v3 && typeof v3 === 'object') {
      return sanitizeSave(v3);
    }
    const v2 = readStorage(SKEY_V2);
    if (v2 && typeof v2 === 'object') {
      const migrated = sanitizeSave(v2);
      writeStorage(SKEY, migrated);
      return migrated;
    }
    const v1 = readStorage(SKEY_V1);
    if (v1 && typeof v1 === 'object') {
      const migrated = sanitizeSave(v1);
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

  function elixirRateBase() {
    return 0.85 + (S.upgrades.mana || 0) * 0.14;
  }

  function avgElixir(deckOverride) {
    const D = g.SummonData || {};
    const byId = D.ALLIES_BY_ID || {};
    const allies = Array.isArray(D.ALLIES) ? D.ALLIES : [];
    const deck = Array.isArray(deckOverride) ? deckOverride : sanitizeDeck(S.deck);
    if (!deck.length) return 0;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < deck.length; i++) {
      const id = deck[i];
      const def = byId[id] || allies.find((u) => u.id === id);
      if (def) {
        sum += Number(def.cost) || 3;
        count++;
      }
    }
    return count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
  }

  function toggleDeckUnit(id) {
    if (DEFAULT_DECK.indexOf(id) === -1) return false;
    S.deck = sanitizeDeck(S.deck);
    const idx = S.deck.indexOf(id);
    if (idx !== -1) {
      if (S.deck.length <= 4) return false; // Min 4 cards required
      S.deck.splice(idx, 1);
    } else {
      if (S.deck.length >= 6) return false; // Max 6 cards allowed
      S.deck.push(id);
    }
    save();
    return true;
  }

  function moveDeckUnit(id, delta) {
    S.deck = sanitizeDeck(S.deck);
    const idx = S.deck.indexOf(id);
    if (idx === -1) return false;
    const target = idx + (Number(delta) || 0);
    if (target < 0 || target >= S.deck.length) return false;
    const tmp = S.deck[idx];
    S.deck[idx] = S.deck[target];
    S.deck[target] = tmp;
    save();
    return true;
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
    ELIXIR_MAX,
    DEFAULT_DECK,
    INK,
    FONT,
    PAL,
    SKEY,
    SKEY_V2,
    SKEY_V1,
    get S() { return S; },
    set S(v) { S = sanitizeSave(v); },
    freshSave,
    load,
    save,
    resetSave,
    sanitizeDeck,
    avgElixir,
    toggleDeckUnit,
    moveDeckUnit,
    elixirRateBase,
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
   SUMMON CLASH — Triple-Backend Dynamic Music & MP3 Audio Engine
   1) TikTok Mini Games Native Runtime: SummonPlatform.createInnerAudioContext
   2) HTTP/HTTPS Web (Cloudflare Pages): WebAudio fetch() + decodeAudioData()
      with synchronous AudioContext.resume() inside first user gesture
   3) file:// / Fallback: Pooled HTMLAudioElement (globalThis.Audio)
   Zero unguarded document./window. references.
   Global: SummonAudio
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const DEFAULT_BGM_TRACK = 'menu';
  const BGM_CROSSFADE_SEC = 0.30; // 300ms linear crossfade on WebAudio

  const BGM_TRACKS = {
    menu:    { src: 'assets/audio/bgm_menu.mp3',    loop: true,  vol: 0.36 },
    battle:  { src: 'assets/audio/bgm_battle.mp3',  loop: true,  vol: 0.34 },
    boss:    { src: 'assets/audio/bgm_boss.mp3',    loop: true,  vol: 0.38 },
    victory: { src: 'assets/audio/bgm_victory.mp3', loop: false, vol: 0.50 },
    defeat:  { src: 'assets/audio/bgm_defeat.mp3',  loop: false, vol: 0.48 }
  };

  // Combat SFX that get subtle organic playbackRate jitter (0.94..1.06)
  const PITCH_JITTER_SFX = {
    hit: true,
    slash: true,
    arrow: true,
    fire: true,
    ice: true,
    coin: true,
    crit: true
  };

  // SFX catalog: src, gain (0.65-0.95), fallback HTMLAudio pool size, throttle ms
  const SFX_DEF = {
    click:         { src: 'assets/audio/sfx_click.mp3',         vol: 0.72, pool: 2, throttle: 30 },
    card:          { src: 'assets/audio/sfx_card.mp3',          vol: 0.76, pool: 2, throttle: 40 },
    summon_common: { src: 'assets/audio/sfx_summon_common.mp3', vol: 0.80, pool: 2, throttle: 50 },
    summon_rare:   { src: 'assets/audio/sfx_summon_rare.mp3',   vol: 0.84, pool: 2, throttle: 60 },
    summon_epic:   { src: 'assets/audio/sfx_summon_epic.mp3',   vol: 0.88, pool: 2, throttle: 80 },
    summon_mythic: { src: 'assets/audio/sfx_summon_mythic.mp3', vol: 0.95, pool: 1, throttle: 150 },
    hit:           { src: 'assets/audio/sfx_hit.mp3',           vol: 0.65, pool: 3, throttle: 48 },
    crit:          { src: 'assets/audio/sfx_crit.mp3',          vol: 0.78, pool: 2, throttle: 55 },
    slash:         { src: 'assets/audio/sfx_slash.mp3',         vol: 0.68, pool: 3, throttle: 55 },
    arrow:         { src: 'assets/audio/sfx_arrow.mp3',         vol: 0.65, pool: 2, throttle: 65 },
    fire:          { src: 'assets/audio/sfx_fire.mp3',          vol: 0.74, pool: 2, throttle: 80 },
    ice:           { src: 'assets/audio/sfx_ice.mp3',           vol: 0.72, pool: 2, throttle: 80 },
    coin:          { src: 'assets/audio/sfx_coin.mp3',          vol: 0.70, pool: 3, throttle: 42 },
    gem:           { src: 'assets/audio/sfx_gem.mp3',           vol: 0.82, pool: 2, throttle: 55 },
    altar:         { src: 'assets/audio/sfx_altar.mp3',         vol: 0.84, pool: 1, throttle: 95 },
    evolve:        { src: 'assets/audio/sfx_evolve.mp3',        vol: 0.90, pool: 1, throttle: 120 },
    fever:         { src: 'assets/audio/sfx_fever.mp3',         vol: 0.90, pool: 1, throttle: 200 },
    boss:          { src: 'assets/audio/sfx_boss.mp3',          vol: 0.92, pool: 1, throttle: 280 },
    victory:       { src: 'assets/audio/sfx_victory.mp3',       vol: 0.92, pool: 1, throttle: 280 },
    defeat:        { src: 'assets/audio/sfx_defeat.mp3',        vol: 0.86, pool: 1, throttle: 280 }
  };

  function _clamp01(n) {
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function _normalizeTrackKey(trackKey) {
    if (typeof trackKey === 'string' && BGM_TRACKS[trackKey]) return trackKey;
    return DEFAULT_BGM_TRACK;
  }

  function _bgmBufKey(trackKey) {
    return '__bgm_' + trackKey + '__';
  }

  function _isTikTok() {
    return !!(g.SummonPlatform && g.SummonPlatform.isTikTok);
  }

  function _isFileProtocol() {
    try {
      return !!(g.location && g.location.protocol === 'file:');
    } catch (e) {
      return false;
    }
  }

  function _hasWebAudioApi() {
    return !!(g.AudioContext || g.webkitAudioContext);
  }

  function _canUseFetchDecode() {
    return !_isTikTok() && !_isFileProtocol() && typeof g.fetch === 'function' && _hasWebAudioApi();
  }

  function _hasHtmlAudio() {
    return typeof g.Audio === 'function';
  }

  const AudioEngine = {
    _backend: 'uninit', // 'tiktok' | 'webaudio' | 'htmlaudio' | 'none'
    _ac: null,
    _masterGain: null,
    _bgmGain: null,
    _sfxGain: null,
    _buffers: {},
    _loading: {},
    _decodeFailed: false,
    _bgmSrcNode: null,
    _bgmTrackGain: null,

    _bgmEl: null,
    _bgmEls: {},
    _pools: {},
    _poolIdx: {},

    _bgmWanted: true, // Default ON so first tap immediately starts BGM when settings.bgm is true
    _bgmPlaying: false,
    _currentBgmTrack: null,
    _desiredTrack: DEFAULT_BGM_TRACK,
    _desiredLoop: BGM_TRACKS[DEFAULT_BGM_TRACK].loop,

    _lastPlay: {},
    _hidden: false,
    _unlocked: false,
    _lastError: null,
    _preloadStarted: false,
    _primed: false,

    _recordError(tag, err) {
      const msg = err && err.message ? err.message : String(err || 'unknown error');
      this._lastError = `${tag}: ${msg}`;
    },

    _getSettings() {
      const st = g.SummonState && g.SummonState.S && g.SummonState.S.settings;
      return {
        sfx: st ? st.sfx !== false : true,
        bgm: st ? st.bgm !== false : true
      };
    },

    _trackVol(trackKey) {
      const def = BGM_TRACKS[_normalizeTrackKey(trackKey)];
      return def ? def.vol : 0.36;
    },

    _selectBackend() {
      if (this._backend !== 'uninit') return this._backend;
      if (_isTikTok()) {
        this._backend = 'tiktok';
      } else if (_canUseFetchDecode() && !this._decodeFailed) {
        this._backend = 'webaudio';
      } else if (_hasHtmlAudio()) {
        this._backend = 'htmlaudio';
      } else {
        this._backend = 'none';
      }
      return this._backend;
    },

    // ===================== WebAudio Backend (HTTP/HTTPS) =====================
    _ensureWebAudioGraph() {
      if (this._ac) return this._ac;
      try {
        const Ctor = g.AudioContext || g.webkitAudioContext;
        if (!Ctor) return null;
        const ac = new Ctor();
        const master = ac.createGain();
        master.gain.value = 1.0;

        // Per-track volume & crossfade ramps live on _bgmTrackGain; _bgmGain acts as bus mute/unmute
        const bgmGain = ac.createGain();
        bgmGain.gain.value = 1.0;
        bgmGain.connect(master);

        const sfxGain = ac.createGain();
        sfxGain.gain.value = 1.0;
        sfxGain.connect(master);

        if (typeof ac.createDynamicsCompressor === 'function') {
          const comp = ac.createDynamicsCompressor();
          comp.threshold.value = -8;
          comp.knee.value = 16;
          comp.ratio.value = 4;
          comp.attack.value = 0.004;
          comp.release.value = 0.1;
          master.connect(comp);
          comp.connect(ac.destination);
        } else {
          master.connect(ac.destination);
        }

        this._ac = ac;
        this._masterGain = master;
        this._bgmGain = bgmGain;
        this._sfxGain = sfxGain;
        return ac;
      } catch (e) {
        this._recordError('webaudio_init', e);
        this._decodeFailed = true;
        this._backend = _hasHtmlAudio() ? 'htmlaudio' : 'none';
        return null;
      }
    },

    _resumeWebAudioSync() {
      const ac = this._ac;
      if (!ac || this._hidden) return;
      try {
        if (ac.state === 'suspended' && typeof ac.resume === 'function') {
          const p = ac.resume();
          if (p && typeof p.catch === 'function') {
            p.catch((e) => this._recordError('ac_resume', e));
          }
        }
        // iOS Safari tiny silent buffer prime on first unlock
        if (!this._primed && typeof ac.createBuffer === 'function') {
          this._primed = true;
          const buf = ac.createBuffer(1, 1, ac.sampleRate || 22050);
          const src = ac.createBufferSource();
          src.buffer = buf;
          src.connect(ac.destination);
          if (typeof src.start === 'function') src.start(0);
        }
      } catch (e) {
        this._recordError('ac_resume_sync', e);
      }
    },

    _decodeUrl(key, src, bgmTrackKey) {
      if (this._buffers[key]) return Promise.resolve(this._buffers[key]);
      if (this._loading[key]) return this._loading[key];
      const ac = this._ensureWebAudioGraph();
      if (!ac || typeof g.fetch !== 'function') return Promise.resolve(null);

      const prom = g.fetch(src)
        .then((res) => {
          if (!res || !res.ok) throw new Error(`HTTP ${res ? res.status : 'err'} for ${src}`);
          return res.arrayBuffer();
        })
        .then((arr) => new Promise((resolve, reject) => {
          // Support both promise and callback forms of decodeAudioData
          let settled = false;
          const ok = (buf) => { if (!settled) { settled = true; resolve(buf); } };
          const fail = (err) => { if (!settled) { settled = true; reject(err); } };
          try {
            const p = ac.decodeAudioData(arr, ok, fail);
            if (p && typeof p.then === 'function') p.then(ok, fail);
          } catch (e) {
            fail(e);
          }
        }))
        .then((buf) => {
          this._buffers[key] = buf;
          delete this._loading[key];
          if (
            bgmTrackKey &&
            bgmTrackKey === this._desiredTrack &&
            this._unlocked &&
            this._bgmWanted &&
            !this._hidden &&
            this._getSettings().bgm &&
            !(this._bgmPlaying && this._currentBgmTrack === bgmTrackKey)
          ) {
            this._startBgmWebAudio(this._desiredTrack, this._desiredLoop);
          }
          return buf;
        })
        .catch((e) => {
          delete this._loading[key];
          this._recordError(`decode_${key}`, e);
          // On active desired BGM fetch failure (e.g. CORS / file://), gracefully fall back to HTMLAudioElement
          if (bgmTrackKey && bgmTrackKey === this._desiredTrack && _hasHtmlAudio()) {
            this._decodeFailed = true;
            this._backend = 'htmlaudio';
            if (this._unlocked && this._bgmWanted && !this._hidden && this._getSettings().bgm) {
              this._playBgmFallbackEl(this._desiredTrack, this._desiredLoop);
            }
          }
          return null;
        });

      this._loading[key] = prom;
      return prom;
    },

    _preloadAllWebAudio() {
      if (this._preloadStarted) return;
      this._preloadStarted = true;

      // Prioritize currently desired BGM track first
      const desired = _normalizeTrackKey(this._desiredTrack);
      this._decodeUrl(_bgmBufKey(desired), BGM_TRACKS[desired].src, desired);

      // Decode remaining BGM tracks non-blockingly
      const bgmKeys = Object.keys(BGM_TRACKS);
      for (let i = 0; i < bgmKeys.length; i++) {
        const tk = bgmKeys[i];
        if (tk !== desired) {
          this._decodeUrl(_bgmBufKey(tk), BGM_TRACKS[tk].src, tk);
        }
      }

      // Decode all 20 SFX non-blockingly
      const sfxKeys = Object.keys(SFX_DEF);
      for (let i = 0; i < sfxKeys.length; i++) {
        const k = sfxKeys[i];
        this._decodeUrl(k, SFX_DEF[k].src);
      }
    },

    _fadeOutAndStopNode(srcNode, gainNode, fadeSec) {
      if (!srcNode) return;
      const ac = this._ac;
      const canRamp = !!(
        ac &&
        gainNode &&
        gainNode.gain &&
        typeof ac.currentTime === 'number' &&
        typeof gainNode.gain.setValueAtTime === 'function' &&
        typeof gainNode.gain.linearRampToValueAtTime === 'function' &&
        fadeSec > 0
      );

      if (canRamp) {
        try {
          const now = ac.currentTime;
          const cur = typeof gainNode.gain.value === 'number' ? gainNode.gain.value : 0;
          if (typeof gainNode.gain.cancelScheduledValues === 'function') {
            gainNode.gain.cancelScheduledValues(now);
          }
          gainNode.gain.setValueAtTime(cur, now);
          gainNode.gain.linearRampToValueAtTime(0, now + fadeSec);
          if (typeof srcNode.stop === 'function') {
            srcNode.stop(now + fadeSec + 0.02);
          }
        } catch (e) {
          try { srcNode.stop(0); } catch (err) {}
        }
        const cleanup = () => {
          try { srcNode.disconnect(); } catch (e) {}
          try { gainNode.disconnect(); } catch (e) {}
        };
        if (typeof g.setTimeout === 'function') {
          g.setTimeout(cleanup, Math.ceil((fadeSec + 0.06) * 1000));
        } else {
          cleanup();
        }
      } else {
        try { srcNode.stop(0); } catch (e) {}
        try { srcNode.disconnect(); } catch (e) {}
        if (gainNode) {
          try { gainNode.disconnect(); } catch (e) {}
        }
      }
    },

    _startBgmWebAudio(trackKey, loop) {
      const ac = this._ac;
      const key = _normalizeTrackKey(trackKey);
      const buf = this._buffers[_bgmBufKey(key)];
      if (!ac || !buf || !this._bgmGain) return;

      const prevSrc = this._bgmSrcNode;
      const prevGain = this._bgmTrackGain;
      const shouldCrossfade = !!prevSrc;

      if (prevSrc) {
        this._fadeOutAndStopNode(prevSrc, prevGain, BGM_CROSSFADE_SEC);
        this._bgmSrcNode = null;
        this._bgmTrackGain = null;
      }

      try {
        const src = ac.createBufferSource();
        const trackGain = ac.createGain();
        const targetVol = this._trackVol(key);
        const busOn = this._getSettings().bgm && !this._hidden && this._bgmWanted;

        src.buffer = buf;
        src.loop = !!loop;
        this._bgmGain.gain.value = busOn ? 1.0 : 0;

        const canRamp = !!(
          shouldCrossfade &&
          trackGain.gain &&
          typeof ac.currentTime === 'number' &&
          typeof trackGain.gain.setValueAtTime === 'function' &&
          typeof trackGain.gain.linearRampToValueAtTime === 'function'
        );

        if (canRamp) {
          const now = ac.currentTime;
          trackGain.gain.setValueAtTime(0, now);
          trackGain.gain.linearRampToValueAtTime(targetVol, now + BGM_CROSSFADE_SEC);
        } else {
          trackGain.gain.value = targetVol;
        }

        src.onended = () => {
          if (this._bgmSrcNode === src && !src.loop) {
            this._bgmPlaying = false;
            this._bgmSrcNode = null;
            this._bgmTrackGain = null;
          }
        };

        src.connect(trackGain);
        trackGain.connect(this._bgmGain);
        src.start(0);

        this._bgmSrcNode = src;
        this._bgmTrackGain = trackGain;
        this._currentBgmTrack = key;
        this._bgmPlaying = true;
      } catch (e) {
        this._bgmPlaying = false;
        this._recordError('bgm_webaudio_start', e);
      }
    },

    _stopBgmWebAudio(fade) {
      if (this._bgmSrcNode) {
        const prevSrc = this._bgmSrcNode;
        const prevGain = this._bgmTrackGain;
        this._bgmSrcNode = null;
        this._bgmTrackGain = null;
        if (fade) {
          this._fadeOutAndStopNode(prevSrc, prevGain, BGM_CROSSFADE_SEC);
        } else {
          try { prevSrc.stop(0); } catch (e) {}
          try { prevSrc.disconnect(); } catch (e) {}
          if (prevGain) {
            try { prevGain.disconnect(); } catch (e) {}
          }
        }
      }
      this._bgmPlaying = false;
      this._currentBgmTrack = null;
    },

    _playSfxWebAudio(name, def, vol, pitch) {
      const ac = this._ac;
      if (!ac || !this._sfxGain) return false;
      this._resumeWebAudioSync();
      const buf = this._buffers[name];
      if (!buf) {
        this._decodeUrl(name, def.src);
        return false;
      }
      try {
        const src = ac.createBufferSource();
        const gn = ac.createGain();
        src.buffer = buf;
        if (pitch && pitch !== 1 && pitch >= 0.5 && pitch <= 2.0) {
          src.playbackRate.value = pitch;
        }
        gn.gain.value = _clamp01(vol);
        src.connect(gn);
        gn.connect(this._sfxGain);
        src.start(0);
        return true;
      } catch (e) {
        this._recordError(`sfx_${name}`, e);
        return false;
      }
    },

    // ===================== HTMLAudioElement & TikTok Backend =====================
    _createFallbackCtx(src, loop, volume) {
      if (_isTikTok()) {
        const plat = g.SummonPlatform;
        if (!plat || typeof plat.createInnerAudioContext !== 'function') return null;
        const ctx = plat.createInnerAudioContext(src);
        if (!ctx) return null;
        try {
          ctx.loop = !!loop;
          ctx.volume = _clamp01(volume);
          if (typeof ctx.onError === 'function') {
            ctx.onError((err) => this._recordError('tt_audio', err));
          }
        } catch (e) {
          this._recordError('tt_cfg', e);
        }
        return { kind: 'tt', el: ctx };
      }
      if (_hasHtmlAudio()) {
        try {
          const el = new g.Audio(src);
          el.loop = !!loop;
          el.volume = _clamp01(volume);
          el.preload = 'auto';
          return { kind: 'web', el };
        } catch (e) {
          this._recordError('html_audio_init', e);
          return null;
        }
      }
      return null;
    },

    _ensureFallbackBgm(trackKey) {
      const key = _normalizeTrackKey(trackKey || this._desiredTrack);
      if (this._bgmEls[key]) return this._bgmEls[key];
      const def = BGM_TRACKS[key];
      const ctx = this._createFallbackCtx(def.src, def.loop, def.vol);
      if (ctx) {
        if (ctx.kind === 'tt' && typeof ctx.el.onEnded === 'function') {
          try {
            ctx.el.onEnded(() => {
              if (this._bgmEl === ctx && !ctx.el.loop) {
                this._bgmPlaying = false;
              }
            });
          } catch (e) {}
        } else if (ctx.kind === 'web') {
          try {
            ctx.el.onended = () => {
              if (this._bgmEl === ctx && !ctx.el.loop) {
                this._bgmPlaying = false;
              }
            };
          } catch (e) {}
        }
        this._bgmEls[key] = ctx;
      }
      return ctx;
    },

    _ensurePool(name) {
      if (this._pools[name]) return this._pools[name];
      const def = SFX_DEF[name];
      if (!def) return null;
      const pool = [];
      for (let i = 0; i < def.pool; i++) {
        const item = this._createFallbackCtx(def.src, false, def.vol);
        if (item) pool.push(item);
      }
      this._pools[name] = pool;
      this._poolIdx[name] = 0;
      return pool;
    },

    _playBgmFallbackEl(trackKey, loop, restart) {
      if (!this._unlocked || this._hidden || !this._getSettings().bgm) return;
      const key = _normalizeTrackKey(trackKey || this._desiredTrack);
      const def = BGM_TRACKS[key];
      const useLoop = typeof loop === 'boolean' ? loop : def.loop;

      // Cleanly stop previous fallback BGM if switching tracks or restarting
      if (this._bgmEl && this._bgmEl.el && (this._currentBgmTrack !== key || restart)) {
        try {
          if (this._bgmEl.kind === 'tt' && typeof this._bgmEl.el.stop === 'function') {
            this._bgmEl.el.stop();
          } else if (typeof this._bgmEl.el.pause === 'function') {
            this._bgmEl.el.pause();
          }
          if (this._bgmEl.kind === 'tt' && typeof this._bgmEl.el.seek === 'function') {
            try { this._bgmEl.el.seek(0); } catch (e) {}
          } else {
            try { if (this._bgmEl.el.currentTime > 0) this._bgmEl.el.currentTime = 0; } catch (e) {}
          }
        } catch (e) {
          this._recordError('bgm_fb_stop', e);
        }
      }

      const bgm = this._ensureFallbackBgm(key);
      if (!bgm || !bgm.el) {
        this._bgmPlaying = false;
        return;
      }

      this._bgmEl = bgm;
      try {
        bgm.el.volume = _clamp01(def.vol);
        bgm.el.loop = !!useLoop;
        if (restart) {
          if (bgm.kind === 'tt' && typeof bgm.el.seek === 'function') {
            try { bgm.el.seek(0); } catch (e) {}
          } else {
            try { bgm.el.currentTime = 0; } catch (e) {}
          }
        }
        const p = bgm.el.play();
        this._currentBgmTrack = key;
        this._bgmPlaying = true;
        if (p && typeof p.catch === 'function') {
          p.catch((e) => {
            this._bgmPlaying = false;
            this._recordError('bgm_html_play', e);
          });
        }
      } catch (e) {
        this._bgmPlaying = false;
        this._recordError('bgm_html_play', e);
      }
    },

    _pauseBgmFallbackEl(clearTrack) {
      if (!this._bgmEl || !this._bgmEl.el) {
        this._bgmPlaying = false;
        if (clearTrack) this._currentBgmTrack = null;
        return;
      }
      try {
        if (typeof this._bgmEl.el.pause === 'function') this._bgmEl.el.pause();
      } catch (e) {
        this._recordError('bgm_html_pause', e);
      }
      this._bgmPlaying = false;
      if (clearTrack) this._currentBgmTrack = null;
    },

    _playSfxFallback(name, def, vol, pitch) {
      const pool = this._ensurePool(name);
      if (!pool || pool.length === 0) return;
      const idx = this._poolIdx[name] % pool.length;
      this._poolIdx[name] = idx + 1;
      const item = pool[idx];
      if (!item || !item.el) return;

      try {
        item.el.volume = _clamp01(vol);
        if (item.kind === 'tt') {
          if (typeof item.el.seek === 'function') {
            try { item.el.seek(0); } catch (e) {}
          }
          if (typeof item.el.stop === 'function' && item.el.paused === false) {
            try { item.el.stop(); } catch (e) {}
          }
          item.el.play();
        } else {
          try { if (item.el.currentTime > 0) item.el.currentTime = 0; } catch (e) {}
          try { item.el.playbackRate = (pitch >= 0.5 && pitch <= 2) ? pitch : 1; } catch (e) {}
          const p = item.el.play();
          if (p && typeof p.catch === 'function') {
            p.catch((e) => this._recordError(`sfx_html_${name}`, e));
          }
        }
      } catch (e) {
        this._recordError(`sfx_fb_${name}`, e);
      }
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
      const backend = this._selectBackend();
      this._unlocked = true;

      if (backend === 'webaudio') {
        const ac = this._ensureWebAudioGraph();
        if (ac) {
          this._resumeWebAudioSync();
          this._preloadAllWebAudio();
          this.syncSettings();
          if (this._bgmWanted && !this._hidden && this._getSettings().bgm && !this._bgmPlaying) {
            const desired = _normalizeTrackKey(this._desiredTrack);
            if (this._buffers[_bgmBufKey(desired)]) {
              this._startBgmWebAudio(desired, this._desiredLoop);
            }
          }
          return;
        }
      }

      // TikTok or HTMLAudioElement fallback
      this._ensureFallbackBgm(this._desiredTrack);
      this.syncSettings();
      if (this._bgmWanted && !this._hidden && this._getSettings().bgm && !this._bgmPlaying) {
        this._playBgmFallbackEl(this._desiredTrack, this._desiredLoop, false);
      }
    },

    setHidden(hidden) {
      this._hidden = !!hidden;
      const backend = this._selectBackend();
      if (backend === 'webaudio' && this._ac) {
        if (this._hidden) {
          try {
            if (this._ac.state === 'running' && typeof this._ac.suspend === 'function') {
              this._ac.suspend();
            }
          } catch (e) {
            this._recordError('ac_suspend', e);
          }
        } else {
          this._resumeWebAudioSync();
          this.syncSettings();
        }
        return;
      }

      if (this._hidden) {
        this._pauseBgmFallbackEl(false);
      } else {
        this.syncSettings();
      }
    },

    syncSettings() {
      const st = this._getSettings();
      const backend = this._selectBackend();

      if (backend === 'webaudio') {
        if (this._bgmGain) {
          this._bgmGain.gain.value = (st.bgm && !this._hidden && this._bgmWanted) ? 1.0 : 0;
        }
        if (this._sfxGain) {
          this._sfxGain.gain.value = (st.sfx && !this._hidden) ? 1.0 : 0;
        }
        if (!st.bgm || !this._bgmWanted || this._hidden) {
          this._stopBgmWebAudio(false);
        } else if (this._unlocked && !this._bgmPlaying) {
          const desired = _normalizeTrackKey(this._desiredTrack);
          if (this._buffers[_bgmBufKey(desired)]) {
            this._startBgmWebAudio(desired, this._desiredLoop);
          }
        }
        return;
      }

      if (this._hidden || !st.bgm || !this._bgmWanted) {
        this._pauseBgmFallbackEl(false);
      } else if (this._unlocked && !this._bgmPlaying) {
        this._playBgmFallbackEl(this._desiredTrack, this._desiredLoop, false);
      } else if (this._bgmEl && this._bgmEl.el && this._currentBgmTrack) {
        try { this._bgmEl.el.volume = _clamp01(this._trackVol(this._currentBgmTrack)); } catch (e) {}
      }
    },

    playBgm(trackKey, opts) {
      const key = _normalizeTrackKey(trackKey);
      const def = BGM_TRACKS[key];
      const restart = !!(opts && opts.restart);
      const loop = (opts && typeof opts.loop === 'boolean') ? opts.loop : def.loop;

      this._bgmWanted = true;

      // Seamless continuity when the same track is already active and playing
      if (this._currentBgmTrack === key && this._bgmPlaying && !restart) {
        this._desiredTrack = key;
        this._desiredLoop = loop;
        return;
      }

      this._desiredTrack = key;
      this._desiredLoop = loop;

      if (!this._unlocked || this._hidden || !this._getSettings().bgm) return;

      const backend = this._selectBackend();
      if (backend === 'webaudio') {
        this._resumeWebAudioSync();
        const bufKey = _bgmBufKey(key);
        if (!this._buffers[bufKey]) {
          this._decodeUrl(bufKey, def.src, key);
        } else {
          this._startBgmWebAudio(key, loop);
        }
        return;
      }

      this._playBgmFallbackEl(key, loop, restart);
    },

    startBgm(trackKey) {
      this.playBgm(trackKey || this._desiredTrack || DEFAULT_BGM_TRACK);
    },

    stopBgm() {
      this._bgmWanted = false;
      if (this._selectBackend() === 'webaudio') this._stopBgmWebAudio(false);
      else this._pauseBgmFallbackEl(true);
    },

    play(name, opt) {
      if (!this._unlocked || this._hidden) return;
      if (!this._getSettings().sfx) return;

      const def = SFX_DEF[name];
      if (!def) return;
      if (!this._throttle(name, def.throttle)) return;

      const volScale = opt && typeof opt.vol === 'number' ? opt.vol : 1;
      const vol = _clamp01(def.vol * volScale);

      let pitch = 1;
      if (opt && typeof opt.pitch === 'number') {
        pitch = opt.pitch;
      } else if (PITCH_JITTER_SFX[name]) {
        pitch = 0.94 + Math.random() * 0.12;
      }

      const backend = this._selectBackend();
      if (backend === 'webaudio') {
        if (this._playSfxWebAudio(name, def, vol, pitch)) return;
        // Fallback to HTMLAudioElement if buffer is still decoding or failed
        if (_hasHtmlAudio()) this._playSfxFallback(name, def, vol, pitch);
        return;
      }

      this._playSfxFallback(name, def, vol, pitch);
    },

    getStatus() {
      return {
        backend: this._backend,
        unlocked: this._unlocked,
        hidden: this._hidden,
        bgmWanted: this._bgmWanted,
        bgmPlaying: this._bgmPlaying,
        currentBgmTrack: this._currentBgmTrack,
        desiredBgmTrack: this._desiredTrack,
        acState: this._ac ? this._ac.state : null,
        decodedCount: Object.keys(this._buffers).length,
        settings: this._getSettings(),
        lastError: this._lastError
      };
    }
  };

  g.SummonAudio = AudioEngine;
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* === src/fx.js === */
/* =========================================================================
   SUMMON CLASH — Handcrafted Storybook Comic VFX Manager
   Pure Canvas 2D + JS (Zero DOM dependencies, crisp #241810 ink outlines)
   Global: SummonFX
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const MAX_FX = 180;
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
    ctx.fillStyle = color || '#FFFFFF';
    ctx.fillText(text, x, y);
  }

  function _drawCoin(ctx, x, y, r) {
    const ink = _INK();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#F5B222';
    ctx.fill();
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE078';
    ctx.fill();

    ctx.fillStyle = '#A86800';
    ctx.fillRect(x - r * 0.14, y - r * 0.36, r * 0.28, r * 0.72);
  }

  function _drawGem(ctx, x, y, r) {
    const ink = _INK();
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.12);
    ctx.lineTo(x + r * 0.85, y - r * 0.15);
    ctx.lineTo(x, y + r * 1.06);
    ctx.lineTo(x - r * 0.85, y - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#38C8FF';
    ctx.fill();
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.68);
    ctx.lineTo(x + r * 0.38, y - r * 0.15);
    ctx.lineTo(x, y + r * 0.45);
    ctx.lineTo(x - r * 0.38, y - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#C9F2FF';
    ctx.fill();
  }

  // Hand-inked 4-point comic spark diamond
  function _drawSpark(ctx, x, y, r, rot, fill, ink) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.35);
    ctx.lineTo(r * 0.38, -r * 0.38);
    ctx.lineTo(r * 1.35, 0);
    ctx.lineTo(r * 0.38, r * 0.38);
    ctx.lineTo(0, r * 1.35);
    ctx.lineTo(-r * 0.38, r * 0.38);
    ctx.lineTo(-r * 1.35, 0);
    ctx.lineTo(-r * 0.38, -r * 0.38);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (r > 2.4) {
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Spiky comic starburst flash with crisp #241810 ink outline
  function _drawStarburst(ctx, x, y, outerR, innerR, spikes, rot, fill, coreFill, ink) {
    const n = spikes || 9;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const rr = (i % 2 === 0) ? outerR : innerR;
      const a = (i * Math.PI) / n;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Inner bright core star
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const rr = ((i % 2 === 0) ? outerR : innerR) * 0.52;
      const a = (i * Math.PI) / n;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = coreFill;
    ctx.fill();
    ctx.restore();
  }

  // Billowing multi-circle storybook smoke/soul cloud with clean outer ink rim
  function _drawCloudPuff(ctx, puffs, x, y, k, fill, ink) {
    ctx.save();
    ctx.translate(x, y);
    // Pass 1: thick ink silhouette
    ctx.fillStyle = ink;
    for (const pf of puffs) {
      const r = pf.r * (0.72 + 0.55 * k);
      const px = pf.ox * (0.55 + 0.9 * k);
      const py = pf.oy * (0.55 + 0.9 * k) - k * 14;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.5, r + 2.2), 0, Math.PI * 2);
      ctx.fill();
    }
    // Pass 2: crisp warm cloud interior (merges circles cleanly!)
    ctx.fillStyle = fill;
    for (const pf of puffs) {
      const r = pf.r * (0.72 + 0.55 * k);
      const px = pf.ox * (0.55 + 0.9 * k);
      const py = pf.oy * (0.55 + 0.9 * k) - k * 14;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.5, r), 0, Math.PI * 2);
      ctx.fill();
    }
    // Pass 3: top-left highlight arcs
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha *= 0.55;
    for (let i = 0; i < Math.min(3, puffs.length); i++) {
      const pf = puffs[i];
      const r = pf.r * (0.72 + 0.55 * k) * 0.42;
      const px = pf.ox * (0.55 + 0.9 * k) - r * 0.45;
      const py = pf.oy * (0.55 + 0.9 * k) - k * 14 - r * 0.45;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.4, r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Faceted jagged comic bolt polygon
  function _buildBoltPolygon(segs, baseHalfW) {
    const left = [];
    const right = [];
    const last = segs.length - 1;
    for (let i = 0; i < segs.length; i++) {
      const p = segs[i];
      const t = i / Math.max(1, last);
      const hw = Math.max(1.2, baseHalfW * (1 - t * 0.72));
      left.push({ x: p.x - hw, y: p.y });
      right.push({ x: p.x + hw, y: p.y });
    }
    return left.concat(right.reverse());
  }

  function _drawBoltShape(ctx, poly) {
    if (!poly || poly.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
    ctx.closePath();
  }

  // Shared helper to push safely within MAX_FX
  function _push(arr, item) {
    if (arr.length >= MAX_FX) arr.shift();
    arr.push(item);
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

    // Spiky comic starburst flash (gold/white for crit, warm ivory for normal)
    starburst(x, y, isCrit, dir) {
      const crit = !!isCrit;
      _push(this.fx, {
        type: 'starburst',
        x, y,
        dir: dir === -1 ? -1 : 1,
        crit,
        rot: Math.random() * Math.PI,
        outerR: crit ? 23 : 14,
        innerR: crit ? 10 : 6.5,
        spikes: crit ? 10 : 7,
        t: crit ? 0.24 : 0.17,
        max: crit ? 0.24 : 0.17
      });
    },

    // Handcrafted billowing death smoke/soul puff + rising golden sparkle
    deathPuff(x, y, tintColor) {
      const puffs = [];
      const count = 6;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const dist = 5 + Math.random() * 9;
        puffs.push({
          ox: Math.cos(a) * dist,
          oy: Math.sin(a) * dist * 0.65 - 6,
          r: 7 + Math.random() * 5.5
        });
      }
      puffs.push({ ox: 0, oy: -10, r: 10.5 });
      _push(this.fx, {
        type: 'deathpuff',
        x, y,
        puffs,
        fill: tintColor || '#F6E9C9',
        t: 0.52,
        max: 0.52
      });
      // Rising golden coin sparkle
      _push(this.fx, {
        type: 'p',
        shape: 'spark',
        x, y: y - 14,
        vx: (Math.random() - 0.5) * 26,
        vy: -78,
        g: 45,
        t: 0.55,
        max: 0.55,
        col: '#FFE078',
        r: 4.4,
        rot: 0,
        vr: 5.2
      });
    },

    // Faceted cyan crystal splinters for ice/frost impacts
    iceBurst(x, y, count) {
      const n = Math.max(3, Math.min(14, count || 7));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 45 + Math.random() * 95;
        const dur = 0.34 + Math.random() * 0.18;
        _push(this.fx, {
          type: 'p',
          shape: 'shard',
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 28,
          g: 210,
          t: dur,
          max: dur,
          col: i % 2 === 0 ? '#7CE8FF' : '#D9F8FF',
          r: 4.2 + Math.random() * 2.8,
          rot: a,
          vr: (Math.random() - 0.5) * 10
        });
      }
    },

    // Layered flame embers for fireball/dragon impacts
    fireBurst(x, y, count) {
      const n = Math.max(3, Math.min(14, count || 7));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 38 + Math.random() * 88;
        const dur = 0.32 + Math.random() * 0.22;
        _push(this.fx, {
          type: 'p',
          shape: 'spark',
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 52,
          g: 130,
          t: dur,
          max: dur,
          col: i % 3 === 0 ? '#FFE066' : (i % 3 === 1 ? '#FF6A1A' : '#DC443A'),
          r: 3.4 + Math.random() * 2.6,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 8
        });
      }
    },

    burst(x, y, color, count, speed) {
      const n = Math.max(1, Math.min(36, count || 8));
      const sp = speed || 95;
      const col = color || '#FFE078';
      const lowCol = String(col).toLowerCase();

      // Context-aware comic impact flair while staying 100% backward-compatible
      if (lowCol === '#ffdd66' || lowCol === '#ffe078' || lowCol === '#ffe066') {
        if (n >= 7) this.starburst(x, y, true, 1);
      } else if (lowCol === '#ffffff' || lowCol === '#fff4cc' || lowCol === '#ffd8a6') {
        if (n >= 4) this.starburst(x, y, false, 1);
      } else if (lowCol === '#7ce8ff' || lowCol === '#38c8ff' || lowCol === '#8fe8ff') {
        this.iceBurst(x, y, Math.min(8, Math.max(4, Math.round(n * 0.7))));
        return;
      } else if (lowCol === '#ff6a1a' || lowCol === '#ff7733' || lowCol === '#ff5a1a') {
        this.fireBurst(x, y, Math.min(8, Math.max(4, Math.round(n * 0.7))));
        return;
      } else if (lowCol === '#c7a98b' || lowCol === '#d8c5aa' || lowCol === '#e8dcc4') {
        // Enemy/ally defeat dust cloud feel
        if (n >= 6) {
          this.deathPuff(x, y, '#F6E9C9');
          return;
        }
      }

      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 26 + Math.random() * sp;
        const dur = 0.30 + Math.random() * 0.22;
        _push(this.fx, {
          type: 'p',
          shape: (i % 3 === 0) ? 'spark' : 'puff',
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 32,
          g: 235,
          t: dur,
          max: dur,
          col,
          r: 2.6 + Math.random() * 2.4,
          rot: a,
          vr: (Math.random() - 0.5) * 9
        });
      }
    },

    ring(x, y, color, rMax, lw) {
      _push(this.fx, {
        type: 'ring',
        x, y,
        r: 7,
        maxR: rMax || 42,
        lw: lw || 3.8,
        t: 0.32,
        max: 0.32,
        col: color || '#FFE078'
      });
    },

    // Sharp tapered crescent blade slash + 3 steel sparks
    slash(x, y, dir, color) {
      const d = dir === -1 ? -1 : 1;
      _push(this.fx, {
        type: 'slash',
        x, y,
        dir: d,
        r: 25,
        t: 0.21,
        max: 0.21,
        col: color || '#FFF8E1'
      });
      // 3 crisp steel sparks shooting toward target
      for (let i = 0; i < 3; i++) {
        const ang = (i - 1) * 0.42 + (Math.random() - 0.5) * 0.16;
        const sp = 75 + Math.random() * 55;
        _push(this.fx, {
          type: 'p',
          shape: 'spark',
          x: x + d * 12,
          y: y + (i - 1) * 5,
          vx: Math.cos(ang) * sp * d,
          vy: Math.sin(ang) * sp - 18,
          g: 160,
          t: 0.18 + Math.random() * 0.08,
          max: 0.24,
          col: i === 1 ? '#FFFFFF' : '#FFE078',
          r: 3.0 + (i === 1 ? 1.1 : 0),
          rot: ang,
          vr: 10 * d
        });
      }
    },

    pillar(x, y, color, label) {
      const motes = [];
      for (let i = 0; i < 8; i++) {
        motes.push({
          dx: (Math.random() - 0.5) * 44,
          sway: 6 + Math.random() * 8,
          freq: 2.2 + Math.random() * 1.8,
          phase: Math.random() * Math.PI * 2,
          startY: 4 + Math.random() * 18,
          rise: 72 + Math.random() * 92,
          r: 2.2 + Math.random() * 2.4,
          delay: Math.random() * 0.24,
          warm: i % 2 === 0
        });
      }
      _push(this.fx, {
        type: 'pillar',
        x, y,
        col: color || '#F5B222',
        label: label || '',
        motes,
        t: 1.15,
        max: 1.15
      });
    },

    // Jagged comic thunderbolt pillar + ground scorch crack ring
    lightning(x, y) {
      const segs = [];
      const topY = 24;
      const steps = 7;
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        const amp = (i === 0 || i === steps) ? 0 : (1 - k * 0.45) * 28;
        const jx = (i % 2 === 0 ? -1 : 1) * (0.45 + Math.random() * 0.55) * amp;
        segs.push({ x: x + (i === 0 || i === steps ? 0 : jx), y: topY + (y - topY) * k });
      }
      const cracks = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        const len = 18 + Math.random() * 16;
        cracks.push({
          mx: Math.cos(a + 0.14) * len * 0.5,
          my: Math.sin(a + 0.14) * len * 0.24,
          ex: Math.cos(a) * len,
          ey: Math.sin(a) * len * 0.45
        });
      }
      _push(this.fx, {
        type: 'bolt',
        x, y,
        segs,
        cracks,
        t: 0.36,
        max: 0.36
      });
      this.starburst(x, y - 4, true, 1);
      this.ring(x, y, '#FFE078', 42, 4);
      this.burst(x, y, '#FFE078', 6, 120);
    },

    // Handcrafted storybook projectile renderer (usable from battle.js or standalone)
    drawProjectile(ctx, p, x, y, ang) {
      if (!ctx || !p) return;
      const ink = _INK();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang || 0);

      if (p.kind === 'fire') {
        // Layered comic teardrop flame + trailing ember sparks
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.quadraticCurveTo(4, -9.5, -5, -6.2);
        ctx.quadraticCurveTo(-13, -3, -15, 0);
        ctx.quadraticCurveTo(-13, 3, -5, 6.2);
        ctx.quadraticCurveTo(4, 9.5, 11, 0);
        ctx.closePath();
        ctx.fillStyle = '#FF6A1A';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = ink;
        ctx.stroke();

        // Mid flame layer
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.quadraticCurveTo(3, -5.6, -4, -3.5);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-4, 3.5);
        ctx.quadraticCurveTo(3, 5.6, 8, 0);
        ctx.closePath();
        ctx.fillStyle = '#FFA828';
        ctx.fill();

        // Bright sun-gold core
        ctx.beginPath();
        ctx.arc(2.5, 0, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#FFF08A';
        ctx.fill();

        // Tiny trailing ember sparks
        ctx.fillStyle = '#FFE066';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(-18, -3.5, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-15, 4.2, 1.4, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'ice') {
        // Faceted diamond icicle with crisp #241810 outline
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(1, -5.5);
        ctx.lineTo(-10, -2.2);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-10, 2.2);
        ctx.lineTo(1, 5.5);
        ctx.closePath();
        ctx.fillStyle = '#47C9FF';
        ctx.fill();
        ctx.lineWidth = 2.0;
        ctx.strokeStyle = ink;
        ctx.stroke();

        // Top sunlit icy facet
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(1, -4.6);
        ctx.lineTo(-9, -1.5);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fillStyle = '#E0FAFF';
        ctx.fill();

        // Tiny crisp frost glint
        _drawSpark(ctx, -14, -1.5, 2.3, 0.3, '#C9F6FF', ink);
      } else {
        // Real wooden arrow (emerald/white fletching for allies, purple energy fletching for 'dark' enemy arrows)
        const isDark = p.kind === 'dark';

        // Crisp wind-streak lines trailing arrow
        ctx.strokeStyle = isDark ? 'rgba(194,125,255,0.75)' : 'rgba(255,255,255,0.78)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-21, -3.5); ctx.lineTo(-12, -3.5);
        ctx.moveTo(-19, 3.5);  ctx.lineTo(-11, 3.5);
        ctx.stroke();

        // Wooden shaft with ink outline
        ctx.lineWidth = 4.6;
        ctx.strokeStyle = ink;
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, 0); ctx.stroke();

        ctx.lineWidth = 2.1;
        ctx.strokeStyle = isDark ? '#59425F' : '#C8925A';
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, 0); ctx.stroke();

        // Fletching feathers (emerald/white for allies, purple energy for skeleton enemy)
        const fCol1 = isDark ? '#B96BFF' : '#43B85A';
        const fCol2 = isDark ? '#E9CCFF' : '#FFFDF5';
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = ink;
        ctx.fillStyle = fCol1;
        ctx.beginPath();
        ctx.moveTo(-11.5, 0); ctx.lineTo(-16.5, -4.5); ctx.lineTo(-9.5, -4.2); ctx.lineTo(-6.5, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = fCol2;
        ctx.beginPath();
        ctx.moveTo(-11.5, 0); ctx.lineTo(-16.5, 4.5); ctx.lineTo(-9.5, 4.2); ctx.lineTo(-6.5, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Silver triangular arrowhead with ink border
        ctx.beginPath();
        ctx.moveTo(12.5, 0);
        ctx.lineTo(3.5, -4.5);
        ctx.lineTo(5.2, 0);
        ctx.lineTo(3.5, 4.5);
        ctx.closePath();
        ctx.fillStyle = isDark ? '#DFB3FF' : '#DCE4EC';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = ink;
        ctx.stroke();

        // Upper bevel highlight on arrowhead
        ctx.beginPath();
        ctx.moveTo(10.5, 0);
        ctx.lineTo(4.6, -2.9);
        ctx.lineTo(5.4, 0);
        ctx.closePath();
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
      ctx.restore();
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

      if (this.shakeAmount > 0) {
        this.shakeAmount = Math.max(0, this.shakeAmount - d * 28);
      }

      if (this._toast) {
        this._toast.t -= d;
        if (this._toast.t <= 0) this._toast = null;
      }

      for (const b of this.banners) b.t -= d;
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

      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - d);
        return true;
      }

      for (const f of this.fx) {
        f.t -= d;
        if (f.type === 'p') {
          f.x += f.vx * d;
          f.y += f.vy * d;
          f.vy += f.g * d;
          if (f.vr) f.rot = (f.rot || 0) + f.vr * d;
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
      const ink = _INK();

      for (const f of this.fx) {
        if (f.type === 'p') {
          const a = Math.max(0, Math.min(1, (f.t / f.max) * 1.5));
          const rad = Math.max(0.8, f.r * (0.45 + 0.55 * a));
          ctx.globalAlpha = a;
          if (f.shape === 'spark') {
            _drawSpark(ctx, f.x, f.y, rad, f.rot || 0, f.col, ink);
          } else if (f.shape === 'shard') {
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot || 0);
            ctx.beginPath();
            ctx.moveTo(rad * 1.5, 0);
            ctx.lineTo(0, -rad * 0.65);
            ctx.lineTo(-rad * 1.2, 0);
            ctx.lineTo(0, rad * 0.65);
            ctx.closePath();
            ctx.fillStyle = f.col;
            ctx.fill();
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = ink;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.beginPath();
            ctx.arc(f.x, f.y, rad, 0, Math.PI * 2);
            ctx.fillStyle = f.col;
            ctx.fill();
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = ink;
            ctx.stroke();
          }
        } else if (f.type === 'deathpuff') {
          const k = 1 - f.t / f.max;
          ctx.globalAlpha = Math.max(0, Math.min(1, (1 - k) * 1.65));
          _drawCloudPuff(ctx, f.puffs, f.x, f.y, k, f.fill, ink);
        } else if (f.type === 'starburst') {
          const k = 1 - f.t / f.max;
          const sc = k < 0.25 ? 0.5 + (k / 0.25) * 0.72 : 1.22 - (k - 0.25) * 0.48;
          ctx.globalAlpha = Math.max(0, (1 - k) * 1.35);
          _drawStarburst(
            ctx, f.x, f.y,
            f.outerR * sc, f.innerR * sc,
            f.spikes, f.rot + k * 0.35,
            f.crit ? '#F5B222' : '#FFE8C2',
            '#FFFFFF',
            ink
          );
          // Directional comic hit lines
          if (f.crit) {
            ctx.strokeStyle = ink;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + 0.38;
              const r0 = f.outerR * sc * 0.92;
              const r1 = r0 + 8 * (1 - k * 0.5);
              ctx.beginPath();
              ctx.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0);
              ctx.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1);
              ctx.stroke();
            }
          }
        } else if (f.type === 'ring') {
          const k = 1 - f.t / f.max;
          const rr = f.r + (f.maxR - f.r) * k;
          const w = Math.max(1.2, f.lw * (1 - k * 0.45));
          ctx.globalAlpha = Math.max(0, 1 - k);
          // Crisp dark ink outer contour
          ctx.beginPath();
          ctx.arc(f.x, f.y, rr, 0, Math.PI * 2);
          ctx.lineWidth = w + 3.2;
          ctx.strokeStyle = ink;
          ctx.stroke();
          // Vibrant color band
          ctx.beginPath();
          ctx.arc(f.x, f.y, rr, 0, Math.PI * 2);
          ctx.lineWidth = w;
          ctx.strokeStyle = f.col;
          ctx.stroke();
          // Bright top-left glint arc
          ctx.beginPath();
          ctx.arc(f.x, f.y, rr, -2.5, -1.1);
          ctx.lineWidth = Math.max(0.8, w * 0.42);
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        } else if (f.type === 'slash') {
          // Sharp tapered crescent blade slash with ivory core & #241810 ink border
          const k = 1 - f.t / f.max;
          const rOut = f.r + k * 7;
          const rIn = Math.max(4, rOut - (13.5 * (1 - k * 0.55)));
          const a0 = -1.22 + k * 0.36;
          const a1 = 0.96 + k * 0.22;
          const cx = -5;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(f.dir, 1);
          ctx.globalAlpha = Math.max(0, 1 - k * 0.92);

          ctx.beginPath();
          ctx.arc(cx, 0, rOut, a0, a1, false);
          ctx.arc(cx - 4, 0, rIn, a1, a0, true);
          ctx.closePath();

          ctx.fillStyle = f.col || '#FFF8E1';
          ctx.fill();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = ink;
          ctx.stroke();

          // Bright pure ivory leading edge streak
          ctx.beginPath();
          ctx.arc(cx, 0, rOut - 2.0, a0 + 0.14, a1 - 0.12, false);
          ctx.lineWidth = Math.max(1, 2.8 * (1 - k * 0.6));
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        } else if (f.type === 'pillar') {
          const life = Math.max(0, Math.min(1, f.t / f.max));
          const p = 1 - life;
          // Quick silky swell-in (first 15%), long gentle feathered dissolve-out (last 85%)
          const env = p < 0.15
            ? 1 - Math.pow(1 - p / 0.15, 2.5)
            : Math.pow(1 - (p - 0.15) / 0.85, 1.45);

          // Safe hex-to-RGB parse for rgba() feathering
          const rawHex = String(f.col || '#F5B222').trim();
          let cr = 245, cg = 178, cb = 34;
          if (/^#([0-9a-f]{3})$/i.test(rawHex)) {
            cr = parseInt(rawHex[1] + rawHex[1], 16);
            cg = parseInt(rawHex[2] + rawHex[2], 16);
            cb = parseInt(rawHex[3] + rawHex[3], 16);
          } else if (/^#([0-9a-f]{6})$/i.test(rawHex)) {
            cr = parseInt(rawHex.slice(1, 3), 16);
            cg = parseInt(rawHex.slice(3, 5), 16);
            cb = parseInt(rawHex.slice(5, 7), 16);
          }
          const rgba = (alpha) => `rgba(${cr},${cg},${cb},${Math.max(0, alpha).toFixed(3)})`;

          const beamH = 195 + Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5) * 18;
          const outerW = 62 * (0.82 + env * 0.28);
          const curtainHalfW = 46 * (0.8 + env * 0.25);

          ctx.save();

          // 1. Soft stretched radial outer aura bloom (feathers to 0 on all sides)
          ctx.save();
          ctx.translate(f.x, f.y - beamH * 0.44);
          ctx.scale(1, (beamH * 0.58) / outerW);
          const bloomG = ctx.createRadialGradient(0, 0, outerW * 0.08, 0, 0, outerW);
          bloomG.addColorStop(0, rgba(env * 0.34));
          bloomG.addColorStop(0.42, rgba(env * 0.20));
          bloomG.addColorStop(0.75, rgba(env * 0.06));
          bloomG.addColorStop(1, rgba(0));
          ctx.fillStyle = bloomG;
          ctx.beginPath();
          ctx.arc(0, 0, outerW, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 2. Seamless soft feathered light curtain (stretched radial gradient — zero seams or hard edges)
          ctx.save();
          ctx.translate(f.x, f.y - beamH * 0.42);
          ctx.scale(1, (beamH * 0.52) / curtainHalfW);
          const curtainG = ctx.createRadialGradient(0, 0, curtainHalfW * 0.04, 0, 0, curtainHalfW);
          curtainG.addColorStop(0, rgba(env * 0.44));
          curtainG.addColorStop(0.28, rgba(env * 0.30));
          curtainG.addColorStop(0.60, rgba(env * 0.11));
          curtainG.addColorStop(1, rgba(0));
          ctx.fillStyle = curtainG;
          ctx.beginPath();
          ctx.arc(0, 0, curtainHalfW, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 3. Soft warm-white feathered inner core ray (stretched radial gradient, no hard edges)
          ctx.save();
          const coreW = 24 * (0.75 + env * 0.35);
          ctx.translate(f.x, f.y - beamH * 0.38);
          ctx.scale(1, (beamH * 0.48) / coreW);
          const coreG = ctx.createRadialGradient(0, 0, coreW * 0.05, 0, 0, coreW);
          coreG.addColorStop(0, `rgba(255,252,238,${(env * 0.52).toFixed(3)})`);
          coreG.addColorStop(0.38, rgba(env * 0.24));
          coreG.addColorStop(1, rgba(0));
          ctx.fillStyle = coreG;
          ctx.beginPath();
          ctx.arc(0, 0, coreW, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 4. Soft feathered radial glow pool on the ground (zero dark ink border)
          ctx.save();
          const poolR = 54 * (0.72 + p * 0.48);
          ctx.translate(f.x, f.y);
          ctx.scale(1, 0.34);
          const poolG = ctx.createRadialGradient(0, 0, poolR * 0.04, 0, 0, poolR);
          poolG.addColorStop(0, `rgba(255,250,232,${(env * 0.62).toFixed(3)})`);
          poolG.addColorStop(0.32, rgba(env * 0.42));
          poolG.addColorStop(0.68, rgba(env * 0.14));
          poolG.addColorStop(1, rgba(0));
          ctx.fillStyle = poolG;
          ctx.beginPath();
          ctx.arc(0, 0, poolR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 5. Gentle expanding soft shimmer ring (no ink stroke)
          const ringP = Math.min(1, p * 1.15);
          const ringEase = 1 - Math.pow(1 - ringP, 2.2);
          const ringEnv = Math.sin(ringP * Math.PI) * env;
          if (ringEnv > 0.01) {
            const rx = 20 + ringEase * 44;
            const ry = rx * 0.32;
            ctx.beginPath();
            ctx.ellipse(f.x, f.y, rx, ry, 0, 0, Math.PI * 2);
            ctx.lineWidth = 4.5 * (1 - ringEase * 0.55);
            ctx.strokeStyle = rgba(ringEnv * 0.38);
            ctx.stroke();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = `rgba(255,252,240,${(ringEnv * 0.62).toFixed(3)})`;
            ctx.stroke();
          }

          // 6. Delicate rising luminous motes/glints with gentle sway & smooth fade
          const motes = f.motes || [];
          for (let i = 0; i < motes.length; i++) {
            const m = motes[i];
            const span = Math.max(0.2, 1 - m.delay);
            const mp = (p - m.delay) / span;
            if (mp <= 0 || mp >= 1) continue;
            const mEase = 1 - Math.pow(1 - mp, 1.6);
            const mAlpha = Math.sin(mp * Math.PI) * (0.68 + 0.32 * env);
            const mx = f.x + m.dx + Math.sin(mp * m.freq + m.phase) * m.sway;
            const my = f.y - m.startY - mEase * m.rise;
            const mr = m.r * (0.75 + 0.45 * Math.sin(mp * Math.PI));

            const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 2.8);
            if (m.warm) {
              mg.addColorStop(0, `rgba(255,253,242,${(mAlpha * 0.95).toFixed(3)})`);
              mg.addColorStop(0.4, rgba(mAlpha * 0.48));
            } else {
              mg.addColorStop(0, `rgba(255,255,255,${(mAlpha * 0.92).toFixed(3)})`);
              mg.addColorStop(0.42, rgba(mAlpha * 0.36));
            }
            mg.addColorStop(1, rgba(0));
            ctx.fillStyle = mg;
            ctx.beginPath();
            ctx.arc(mx, my, mr * 2.8, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();

          if (f.label) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, env * 1.45);
            _outlined(ctx, f.label, f.x, f.y - 74 - p * 28, 15, f.col, 4);
            ctx.restore();
          }
        } else if (f.type === 'bolt') {
          const a = Math.max(0, f.t / f.max);
          const segs = f.segs || [{ x: f.x, y: 24 }, { x: f.x, y: f.y }];
          const poly = _buildBoltPolygon(segs, 9.5 * (0.55 + 0.45 * a));
          ctx.save();
          ctx.globalAlpha = Math.min(1, a * 1.35);

          // Ground scorch mark + jagged comic crack lines
          ctx.beginPath();
          ctx.ellipse(f.x, f.y + 1, 22, 8, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(36,24,16,0.68)';
          ctx.fill();
          ctx.lineWidth = 2.0;
          ctx.strokeStyle = ink;
          ctx.stroke();

          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          for (const cr of (f.cracks || [])) {
            ctx.beginPath();
            ctx.moveTo(f.x, f.y + 1);
            ctx.lineTo(f.x + cr.mx, f.y + 1 + cr.my);
            ctx.lineTo(f.x + cr.ex, f.y + 1 + cr.ey);
            ctx.stroke();
          }

          // Outer jagged ink contour
          _drawBoltShape(ctx, poly);
          ctx.fillStyle = '#FFE055';
          ctx.fill();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = ink;
          ctx.stroke();

          // Electric white core zig-zag
          ctx.beginPath();
          ctx.moveTo(segs[0].x, segs[0].y);
          for (let i = 1; i < segs.length; i++) ctx.lineTo(segs[i].x, segs[i].y);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.4, 3.6 * a);
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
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
        ctx.lineWidth = 1.0;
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
        _rrect(ctx, bx, by + 5, bw, bh, 14);
        ctx.fillStyle = 'rgba(36,24,16,0.55)';
        ctx.fill();
        _rrect(ctx, bx, by, bw, bh, 14);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ink;
        ctx.stroke();
        _rrect(ctx, bx + 10, by + 4, bw - 20, 6, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fill();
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

  const ICON_PNG_MAP = {
    soundOn: 'icon_sound_on',
    soundOff: 'icon_sound_off',
    starEmpty: 'icon_star_empty',
    mana: 'icon_elixir',
    arrowL: 'icon_arrow_l',
    arrowR: 'icon_arrow_r'
  };

  function resolveIconPngKey(name) {
    if (!name) return '';
    if (ICON_PNG_MAP[name]) return ICON_PNG_MAP[name];
    return 'icon_' + name;
  }

  function drawIcon(ctx, name, x, y, s, color) {
    const size = s || 18;
    const st = root.SummonState;
    const imgs = (st && st.RT && st.RT.IMG) ? st.RT.IMG : null;
    if (imgs) {
      const pngKey = resolveIconPngKey(name);
      const png = imgs[pngKey] || imgs['icon_' + name];
      if (png && png.width && png.height) {
        const drawSize = size * 1.12;
        const scImg = Math.min(drawSize / png.width, drawSize / png.height);
        const dw = png.width * scImg;
        const dh = png.height * scImg;
        ctx.save();
        ctx.drawImage(png, x - dw / 2, y - dh / 2, dw, dh);
        ctx.restore();
        return;
      }
    }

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

      case 'elixir': {
        const dropCol = color || '#D26BFF';
        const gEl = ctx.createLinearGradient(0, -9.2, 0, 9.2);
        gEl.addColorStop(0, shadeHex(dropCol, 34));
        gEl.addColorStop(0.55, dropCol);
        gEl.addColorStop(1, shadeHex(dropCol, -28));
        ctx.beginPath();
        ctx.moveTo(0, -9.2);
        ctx.bezierCurveTo(3.2, -4.8, 7.6, -0.6, 7.4, 3.2);
        ctx.quadraticCurveTo(7.2, 8.8, 0, 9.1);
        ctx.quadraticCurveTo(-7.2, 8.8, -7.4, 3.2);
        ctx.bezierCurveTo(-7.6, -0.6, -3.2, -4.8, 0, -9.2);
        ctx.closePath();
        ctx.fillStyle = gEl;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Faceted inner shine
        poly(ctx, [-2.2, -1.8, -3.8, 2.2, -1.2, 4.4, -0.5, 1.2], 'rgba(255,245,255,0.68)', 0);
        circ(ctx, 2.6, 3.5, 1.4, 'rgba(255,255,255,0.42)', 0);
        break;
      }

      case 'swap': {
        const swCol = color || '#FFE078';
        // Top arrow pointing right
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(-7.5, -3.8); ctx.lineTo(4.2, -3.8); ctx.stroke();
        ctx.strokeStyle = swCol; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-7.5, -3.8); ctx.lineTo(4.2, -3.8); ctx.stroke();
        poly(ctx, [2.8, -7.8, 8.6, -3.8, 2.8, 0.2], swCol, 1.6, ink);
        // Bottom arrow pointing left
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(7.5, 3.8); ctx.lineTo(-4.2, 3.8); ctx.stroke();
        ctx.strokeStyle = swCol; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(7.5, 3.8); ctx.lineTo(-4.2, 3.8); ctx.stroke();
        poly(ctx, [-2.8, -0.2, -8.6, 3.8, -2.8, 7.8], swCol, 1.6, ink);
        break;
      }

      case 'skull': {
        const skCol = color || '#F2E7D2';
        ctx.beginPath();
        ctx.arc(0, -1.8, 7.4, Math.PI * 0.82, Math.PI * 0.18, false);
        ctx.lineTo(4.8, 5.2);
        ctx.lineTo(4.2, 8.2);
        ctx.lineTo(-4.2, 8.2);
        ctx.lineTo(-4.8, 5.2);
        ctx.closePath();
        ctx.fillStyle = skCol;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Eye sockets
        circ(ctx, -3.1, -1.2, 2.1, ink, 0);
        circ(ctx, 3.1, -1.2, 2.1, ink, 0);
        // Nose triangle
        poly(ctx, [0, 1.2, 1.3, 3.6, -1.3, 3.6], ink, 0);
        // Tooth dividers
        ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-1.6, 5.8); ctx.lineTo(-1.6, 8.1);
        ctx.moveTo(1.6, 5.8); ctx.lineTo(1.6, 8.1);
        ctx.stroke();
        break;
      }

      case 'heart': {
        const htCol = color || '#E8484E';
        ctx.beginPath();
        ctx.moveTo(0, 8.4);
        ctx.bezierCurveTo(-9.6, 2.4, -9.8, -6.2, -4.4, -7.8);
        ctx.bezierCurveTo(-1.8, -8.5, 0, -6.2, 0, -4.5);
        ctx.bezierCurveTo(0, -6.2, 1.8, -8.5, 4.4, -7.8);
        ctx.bezierCurveTo(9.8, -6.2, 9.6, 2.4, 0, 8.4);
        ctx.closePath();
        ctx.fillStyle = htCol;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Highlight lobe
        ctx.save();
        ctx.translate(-3.4, -3.5); ctx.rotate(-0.55);
        ctx.beginPath(); ctx.ellipse(0, 0, 2.3, 1.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,235,235,0.68)'; ctx.fill();
        ctx.restore();
        break;
      }

      default:
        circ(ctx, 0, 0, 6.5, color || '#F5B222', 2, ink);
        break;
    }

    ctx.restore();
  }

  // ===================== Sprite Renderer (Shadow + Aura + Flash + Auto-Flip) =====================

  function drawSprite(ctx, img, x, y, h, flip, alpha, opts) {
    const o = opts || {};
    const targetH = h || 48;
    const star = o.star || 1;
    const T = getTime();
    const useFlip = (o.nativeDir && o.facing) ? (o.nativeDir !== o.facing) : !!flip;

    if (!img || !img.width || !img.height) {
      ctx.save();
      if (alpha !== undefined) ctx.globalAlpha = alpha;
      circ(ctx, x, y - targetH * 0.5, targetH * 0.34, '#D9C8A6', 2, getInk());
      ctx.restore();
      return;
    }

    const isSheet = !!(o.sheetCols && o.sheetRows && o.sheetCols > 0 && o.sheetRows > 0);
    let sx0 = 0;
    let sy0 = 0;
    let sw = img.width;
    let sh = img.height;
    if (isSheet) {
      const fw = img.width / o.sheetCols;
      const fh = img.height / o.sheetRows;
      const totalFrames = o.sheetCols * o.sheetRows;
      const frameIdx = Math.max(0, Math.floor(o.frameIdx || 0)) % totalFrames;
      const col = frameIdx % o.sheetCols;
      const row = Math.floor(frameIdx / o.sheetCols);
      sx0 = col * fw;
      sy0 = row * fh;
      sw = fw;
      sh = fh;
    }

    const drawScaleH = isSheet ? (o.sheetScale || 1.12) : 1;
    const dh = targetH * drawScaleH;
    const dw = dh * (sw / sh);

    const hurtF = (o.hurtFlash && o.hurtFlash > 0) ? Math.min(1, Number(o.hurtFlash)) : 0;
    const recoilDir = o.facing === 'right' ? -1 : (o.facing === 'left' ? 1 : (useFlip ? 1 : -1));
    const recoilX = hurtF > 0 ? recoilDir * hurtF * 4.5 : 0;

    ctx.save();
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Grounded elliptical shadow
    if (o.shadow !== false) {
      ctx.save();
      ctx.fillStyle = o.shadowColor || 'rgba(36,24,16,0.34)';
      ctx.beginPath();
      ctx.ellipse(x + recoilX * 0.4, y + (o.shadowOffsetY || 0), dw * 0.36 * (o.shadowScale || 1), Math.max(4, dh * 0.11), 0, 0, Math.PI * 2);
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
      ctx.translate(x + recoilX * 0.5, y);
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
    ctx.translate(x + recoilX, y);
    if (o.tilt) ctx.rotate(o.tilt);
    ctx.scale((o.sx || 1) * (useFlip ? -1 : 1), o.sy || 1);
    ctx.drawImage(img, sx0, sy0, sw, sh, -dw / 2, -dh, dw, dh);

    // Hit/hurt flash highlight (pure Canvas 2D, no DOM canvas allocation, no box artifacts)
    const flashAmt = Math.max(
      o.hitFlash ? (typeof o.hitFlash === 'number' ? Math.min(1, o.hitFlash) : 0.72) : 0,
      hurtF
    );
    if (flashAmt > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= flashAmt * (hurtF > 0 ? 0.85 : 0.75);
      ctx.drawImage(img, sx0, sy0, sw, sh, -dw / 2, -dh, dw, dh);
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();
  }

  // ===================== Clash Royale Hand & Deck Card =====================

  const RARITY_THEMES = {
    common:    { frameTop: '#EADCC2', frameBase: '#C8B088', frameBot: '#8D734C', bgTop: '#FBF3E0', bgBot: '#E8D5B0', glow: '#FFE078' },
    rare:      { frameTop: '#FCD47A', frameBase: '#E5A128', frameBot: '#995E08', bgTop: '#FFF6DC', bgBot: '#F2DDA8', glow: '#FFD452' },
    epic:      { frameTop: '#D3A2FF', frameBase: '#9850E0', frameBot: '#56218E', bgTop: '#F7EEFF', bgBot: '#E3CCF7', glow: '#D98CFF' },
    legendary: { frameTop: '#FFF2A6', frameBase: '#F5B222', frameBot: '#A86204', bgTop: '#FFF9DF', bgBot: '#F5DC8E', glow: '#FFE45E' },
    mythic:    { frameTop: '#FFF2A6', frameBase: '#F5B222', frameBot: '#A86204', bgTop: '#FFF9DF', bgBot: '#F5DC8E', glow: '#FFE45E' }
  };
  const RARITY_BY_IDX = ['common', 'rare', 'epic', 'legendary'];

  function drawClashCard(ctx, x, y, w, h, opts) {
    const o = opts || {};
    const ink = getInk();
    const T = getTime();
    const st = root.SummonState;
    const imgs = (st && st.RT && st.RT.IMG) ? st.RT.IMG : null;
    const cost = (o.cost !== undefined && o.cost !== null) ? Number(o.cost) : 0;
    const elixir = (typeof o.elixir === 'number') ? o.elixir : (o.ready === false ? 0 : cost);
    const isReady = (o.ready !== undefined) ? !!o.ready : (elixir >= cost);
    const chargeFrac = cost > 0 ? Math.max(0, Math.min(1, elixir / cost)) : 1;
    const rawRarity = (typeof o.rarity === 'number') ? RARITY_BY_IDX[o.rarity] : o.rarity;
    const rarityKey = (rawRarity && RARITY_THEMES[rawRarity]) ? rawRarity : 'common';
    const th = RARITY_THEMES[rarityKey];
    const compact = !!o.compact;
    const r = Math.max(6, Math.min(12, Math.min(w, h) * 0.14));

    // Ready lift & cycle slide-in pop scale (opts.animT in 0..1)
    const liftY = (isReady && !compact) ? (o.selected ? -5 : -2.5) : 0;
    let popScale = 1;
    let slideY = 0;
    if (typeof o.animT === 'number' && o.animT < 1) {
      const t = Math.max(0, Math.min(1, o.animT));
      // Smooth overshoot pop-in
      const easeOut = 1 - Math.pow(1 - t, 3);
      const overshoot = Math.sin(t * Math.PI) * 0.14;
      popScale = 0.72 + 0.28 * easeOut + overshoot;
      slideY = (1 - easeOut) * 18;
    }

    const cx = x + w / 2;
    const cy = y + h / 2 + liftY + slideY;

    ctx.save();
    ctx.translate(cx, cy);
    if (popScale !== 1) ctx.scale(popScale, popScale);
    const lx = -w / 2;
    const ly = -h / 2;

    // Ground drop shadow
    ctx.save();
    ctx.fillStyle = isReady ? 'rgba(36,24,16,0.44)' : 'rgba(36,24,16,0.28)';
    ctx.beginPath();
    rpath(ctx, lx + 1, ly + (isReady ? 5 : 3), w, h, r);
    ctx.fill();
    ctx.restore();

    // Ready gold rim glow (pulsing softly)
    if ((isReady || o.selected) && !compact) {
      const pulse = 0.65 + Math.sin(T * 5.2) * 0.35;
      ctx.save();
      ctx.strokeStyle = o.selected ? '#FFF099' : (o.isFever || o.doubleElixir ? '#FFD452' : th.glow);
      ctx.globalAlpha = o.selected ? 0.92 : (0.45 + pulse * 0.38);
      ctx.lineWidth = o.selected ? 5.5 : 4.2;
      ctx.beginPath();
      rpath(ctx, lx - 1.5, ly - 1.5, w + 3, h + 3, r + 1.5);
      ctx.stroke();
      ctx.restore();
    }

    // Outer rarity/wood bevel frame
    const fg = ctx.createLinearGradient(0, ly, 0, ly + h);
    fg.addColorStop(0, th.frameTop);
    fg.addColorStop(0.5, th.frameBase);
    fg.addColorStop(1, th.frameBot);
    box(ctx, lx, ly, w, h, r, fg, 2.5, ink);

    // Inner parchment art plate
    const pad = compact ? 3.5 : 4.5;
    const ix = lx + pad;
    const iy = ly + pad;
    const iw = w - pad * 2;
    const ih = h - pad * 2;
    const ir = Math.max(4, r - 3);
    const bg = ctx.createLinearGradient(0, iy, 0, iy + ih);
    bg.addColorStop(0, th.bgTop);
    bg.addColorStop(1, th.bgBot);
    box(ctx, ix, iy, iw, ih, ir, bg, 1.5, 'rgba(36,24,16,0.55)');

    // Clip inside inner plate for portrait & charge sweep
    ctx.save();
    ctx.beginPath();
    rpath(ctx, ix, iy, iw, ih, ir);
    ctx.clip();

    // Unit sprite centered cleanly
    const img = o.img || (imgs && o.key ? imgs[o.key] : null);
    const spriteAreaH = compact ? ih * 0.78 : ih * 0.70;
    const spriteCenterY = compact ? (iy + ih * 0.86) : (iy + ih * 0.72);
    const spriteAlpha = isReady ? 1 : 0.62;
    drawSprite(ctx, img, 0, spriteCenterY, spriteAreaH, false, spriteAlpha, {
      key: o.key,
      nativeDir: o.nativeDir || 'right',
      facing: o.facing || 'right',
      star: o.star || 1,
      shadow: !compact,
      shadowScale: 0.78
    });

    // Optional short name strip above badge (non-compact)
    if (o.name && !compact && h >= 88) {
      const stripH = 15;
      const stripY = iy + ih - 24;
      ctx.fillStyle = 'rgba(36,24,16,0.58)';
      ctx.fillRect(ix, stripY, iw, stripH);
      outlined(ctx, o.name, 0, stripY + stripH / 2 + 0.5, Math.min(9.5, w * 0.14), '#FFF8E6', 2.2, ink, 'center');
    }

    // Dark vertical charge-fill sweep when Elixir < cost
    if (!isReady && !compact) {
      const chargedH = ih * chargeFrac;
      const unchargedH = ih - chargedH;
      // Dark overlay over the uncharged top portion
      ctx.fillStyle = 'rgba(24,16,12,0.52)';
      ctx.fillRect(ix, iy, iw, unchargedH);
      // Soft glowing meniscus line at the fill frontier
      if (chargeFrac > 0.03 && chargeFrac < 0.99) {
        const lineY = iy + unchargedH;
        ctx.fillStyle = (o.isFever || o.doubleElixir) ? 'rgba(255,216,84,0.85)' : 'rgba(218,120,255,0.85)';
        ctx.fillRect(ix, lineY - 1.5, iw, 2.6);
      }
    }

    // Subtle top glossy rim highlight
    ctx.fillStyle = isReady ? 'rgba(255,255,245,0.34)' : 'rgba(255,255,245,0.14)';
    ctx.fillRect(ix, iy, iw, Math.max(4, ih * 0.12));
    ctx.restore();

    // Level tag (top-left pill)
    if (o.level !== undefined && o.level !== null && !compact) {
      const lvText = 'Lv.' + o.level;
      const lw = Math.max(26, txtW(ctx, lvText, 8.5, 800) + 8);
      box(ctx, lx + 3, ly + 3, lw, 14, 5, '#3B2514', 1.4, ink);
      txt(ctx, lvText, lx + 3 + lw / 2, ly + 10.5, 8.2, '#FFE078', 'center', false, 800);
    }

    // Star pips (top-right) if star >= 2
    if (o.star && o.star >= 2 && !compact) {
      const scCount = Math.min(3, o.star);
      for (let i = 0; i < scCount; i++) {
        drawIcon(ctx, 'star', lx + w - 9 - i * 9, ly + 10, 10, '#FFD447');
      }
    }

    // Bottom-center glowing Elixir crystal badge with cost number
    if (cost > 0 || o.showCost) {
      const badgeSize = compact ? 18 : 26;
      const bx = 0;
      const by = ly + h - (compact ? 4 : 6);
      const isGold = !!(o.isFever || o.doubleElixir);
      const elixirCol = isGold ? '#FFC826' : (isReady ? '#D26BFF' : '#8A679E');

      if (isReady && !compact) {
        ctx.save();
        const rg = ctx.createRadialGradient(bx, by, 2, bx, by, badgeSize * 0.92);
        rg.addColorStop(0, isGold ? 'rgba(255,212,82,0.65)' : 'rgba(218,108,255,0.68)');
        rg.addColorStop(1, 'rgba(218,108,255,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(bx, by, badgeSize * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawIcon(ctx, 'elixir', bx, by, badgeSize, elixirCol);
      outlined(
        ctx,
        String(cost),
        bx,
        by + 1.5,
        compact ? 9.5 : 13,
        isReady ? '#FFFFFF' : '#E0D6E6',
        compact ? 2.6 : 3.4,
        ink,
        'center'
      );
    }

    // Optional pulsing FTUE "TAP!" cue (seated cleanly inside top-center below Elixir bar & Lv pill)
    if (o.ftueTap && !compact) {
      const bob = Math.sin(T * 8.5) * 1.8;
      const py = ly + 25 + bob;
      box(ctx, -21, py - 8, 42, 16, 8, '#FFD452', 1.8, ink);
      outlined(ctx, 'TAP!', 0, py + 0.5, 9.5, '#FFFDF5', 2.6, ink, 'center');
      // Small downward pointer triangle
      poly(ctx, [-4, py + 7.5, 4, py + 7.5, 0, py + 12.5], '#FFD452', 1.5, ink);
    }

    ctx.restore();

    // Register clickable hit region if callback provided
    if (typeof o.cb === 'function') {
      registerBtn(x, y + liftY, w, h, o.cb, o.id || '');
    }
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
    drawClashCard: drawClashCard,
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
  const ELIXIR_MAX = 10;
  const ELIXIR_START = 6.0;
  const CARD_ANIM_DUR = 0.22;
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

  function elixirRateBase() {
    const St = State();
    if (typeof St.elixirRateBase === 'function') return St.elixirRateBase();
    const S = saveObj();
    const lv = (S.upgrades && S.upgrades.mana) || (S.up && S.up.mana) || 0;
    return 0.85 + lv * 0.14;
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

  function fxDeathPuff(x, y, isEnemy) {
    const F = FX();
    if (typeof F.deathPuff === 'function') F.deathPuff(x, y, isEnemy);
    else fxBurst(x, y, isEnemy ? '#c29cff' : '#87c9ff', 9, 85);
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
      animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0,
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
      fxShake(9);
      fxFreeze(0.08);
      fxConfetti(x, y - 30, 18);
      vib('heavy');
      sfx('summon_mythic');
      recordStat('mythicPulled', 1);
    } else if (def.rarity === 2) {
      fxPillar(x, y, rc.col, 'EPIK!');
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
            fxPillar(avgX, avgY, '#ffe078', `LV ${nextStar}!`);
            fxBurst(avgX, avgY - 22, '#fff2b0', 22, 130);
            fxFloat(avgX, avgY - 56, `EVOLUSI ${nextStar}!`, '#ffe078', 18, true);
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

  function getAllyDefById(id) {
    const D = Data();
    if (D.ALLIES_BY_ID && D.ALLIES_BY_ID[id]) return D.ALLIES_BY_ID[id];
    const list = D.ALLIES || [];
    return list.find(u => u.id === id) || null;
  }

  function getNextCard() {
    const B = rt().B;
    if (!B || !Array.isArray(B.deckQueue) || !B.deckQueue.length) return null;
    return getAllyDefById(B.deckQueue[0]);
  }

  function getEvoCandidates() {
    const B = rt().B;
    if (!B) return [];
    const counts = {};
    for (const u of B.units) {
      if (u.side === 1 && u.hp > 0 && u.dying === 0 && !u.dead && (u.star || 1) < 3) {
        const key = `${u.def.id}:${u.star || 1}`;
        if (!counts[key]) counts[key] = { id: u.def.id, def: u.def, star: u.star || 1, count: 0 };
        counts[key].count++;
      }
    }
    return Object.keys(counts)
      .map(k => counts[k])
      .filter(c => c.count >= 2)
      .sort((a, b) => b.count - a.count || b.star - a.star);
  }

  function playCard(slotIdx, targetY) {
    const B = rt().B;
    if (!B || B.state !== 'battle') return false;
    if (!Array.isArray(B.hand) || slotIdx < 0 || slotIdx >= B.hand.length) return false;

    const cardId = B.hand[slotIdx];
    const def = getAllyDefById(cardId);
    if (!def) return false;

    const cost = Math.max(1, Number(def.cost) || 3);
    if ((B.elixir || 0) < cost) return false;

    // Deduct Elixir & mirror legacy mana fields
    B.elixir = Math.max(0, (B.elixir || 0) - cost);
    B.mana = B.elixir;
    B.manaMax = B.elixirMax || ELIXIR_MAX;
    B.summonBump = 0.18;
    B.summonCount = (B.summonCount || 0) + 1;
    B.ult = Math.min(100, (B.ult || 0) + Math.round(cost * 3.5));

    const ly = laneY();
    const spawnY = (typeof targetY === 'number')
      ? Math.max(ly - 30, Math.min(ly + 30, targetY))
      : ly + (Math.random() - 0.5) * 58;

    spawnAlly(def, 1, PLAYER_SPAWN_X + (Math.random() - 0.5) * 8, spawnY);

    // Advance FTUE step smoothly without locking cards
    if (B.isFtue && B.ftueStep < 3) {
      B.ftueStep++;
    }

    // Twin card proc from draft buff
    if (B.buff.twin > 0 && Math.random() < B.buff.twin) {
      const bonusY = spawnY + (spawnY > ly ? -18 : 18);
      spawnAlly(def, 1, PLAYER_SPAWN_X + 14, Math.max(ly - 30, Math.min(ly + 30, bonusY)));
      fxFloat(PLAYER_SPAWN_X + 16, ly - 54, 'KEMBAR x2!', '#ffe078', 15, true);
    }

    // Clash Royale Cycle: push played card to back of deckQueue, slide NEXT into slotIdx
    if (!Array.isArray(B.deckQueue)) B.deckQueue = [];
    B.deckQueue.push(cardId);
    const nextId = B.deckQueue.shift() || cardId;
    B.hand[slotIdx] = nextId;

    if (!Array.isArray(B.cardAnim)) B.cardAnim = [null, null, null, null];
    B.cardAnim[slotIdx] = {
      t: CARD_ANIM_DUR,
      max: CARD_ANIM_DUR,
      oldId: cardId,
      newId: nextId
    };

    checkAutoEvolution();
    return true;
  }

  function doSummon() {
    // Backward-compat alias: plays the first affordable card in hand
    const B = rt().B;
    if (!B || B.state !== 'battle' || !Array.isArray(B.hand)) return false;
    for (let i = 0; i < B.hand.length; i++) {
      const def = getAllyDefById(B.hand[i]);
      if (def && (B.elixir || 0) >= (Number(def.cost) || 3)) {
        return playCard(i);
      }
    }
    return false;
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

    // Auto-activate 2x Elixir on Wave 4-5 or Boss wave
    if (!B.doubleElixir && (B.waveIdx >= 4 || w.isBoss)) {
      B.doubleElixir = true;
      fxBanner('2x ELIKSIR!', 'Isi Eliksir 2x Lebih Cepat!', '#E870FF', 2.2);
      sfx('altar');
      fxShake(5);
    } else if (w.isBoss) {
      fxBanner('BOSS DATANG!', 'Waspadai Tebasan Merah!', '#ff5947', 2.4);
      fxShake(8);
      sfx('boss');
      vib('heavy');
    } else {
      fxBanner(`GELOMBANG ${B.waveIdx} / ${B.waves.length}`, '', '#ffe078', 1.5);
    }

    if (w && w.isBoss) {
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm('boss');
    }
    if (w.isBoss && B.doubleElixir) {
      fxBanner('BOSS DATANG!', '2x ELIKSIR AKTIF!', '#ff5947', 2.4);
      fxShake(8);
      sfx('boss');
      vib('heavy');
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
      animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0,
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
    const StateMod = State();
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

    // Build Clash Royale 4-card Hand + Next Deck Queue from S.deck
    const defaultDeck = ['cat', 'owl', 'fox', 'golem', 'dragon', 'lion'];
    let deckIds = (typeof StateMod.sanitizeDeck === 'function')
      ? StateMod.sanitizeDeck(S.deck)
      : (Array.isArray(S.deck) && S.deck.length >= 4 ? S.deck.slice(0, 6) : defaultDeck.slice());

    let hand, deckQueue;
    if (isFtue) {
      // Seed exact thrilling opening hand for first 15s FTUE
      hand = ['cat', 'owl', 'golem', 'dragon'];
      deckQueue = ['fox', 'lion'];
      // If user somehow customized deck before FTUE, ensure all queued ids are unique
      for (const id of deckIds) {
        if (hand.indexOf(id) === -1 && deckQueue.indexOf(id) === -1) deckQueue.push(id);
      }
    } else {
      const shuffled = deckIds.slice().sort(() => Math.random() - 0.5);
      hand = shuffled.slice(0, 4);
      deckQueue = shuffled.slice(4);
      if (deckQueue.length === 0) deckQueue = shuffled.slice(0, 2);
    }

    St.B = {
      t: 0,
      stageIdx: idx,
      elixir: ELIXIR_START,
      elixirMax: ELIXIR_MAX,
      doubleElixir: false,
      mana: ELIXIR_START,
      manaMax: ELIXIR_MAX,
      hand,
      deckQueue,
      cardAnim: [null, null, null, null],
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
    if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
      g.SummonAudio.playBgm('battle', { restart: true });
    }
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

    const bgmMuted = !!(S.settings && S.settings.bgm === false);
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
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
        g.SummonAudio.playBgm('victory', { loop: false, restart: true });
      }
      if (bgmMuted) sfx('victory');
    } else {
      B.starsEarned = 0;
      B.rewardGems = 0;
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
        g.SummonAudio.playBgm('defeat', { loop: false, restart: true });
      }
      if (bgmMuted) sfx('defeat');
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
    const curWave = B.waves && B.waves[Math.max(0, B.waveIdx - 1)];
    const isBossWave = !!(curWave && curWave.isBoss) || !!(B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead);
    if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
      g.SummonAudio.playBgm(isBossWave ? 'boss' : 'battle');
    }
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
    if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
      g.SummonAudio.playBgm('menu');
    }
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
          o.hurtT = 0.14;
          const kb = u.def.knock || 3;
          o.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, o.x + u.side * kb));
          if (u.side === 1 && B.buff.burn > 0) o.burnT = Math.max(o.burnT || 0, 2.5);
          checkBossPhaseBursts(o);
        }
      }
    } else {
      tgt.hp -= dmg;
      tgt.hitT = 0.12;
      tgt.hurtT = 0.14;
      const kb = u.def.knock || 3;
      tgt.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, tgt.x + u.side * kb));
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

    // Elixir regeneration (0..10, with 2x Elixir & Fever overdrive boost)
    const doubleMult = B.doubleElixir ? 2.0 : 1.0;
    const eRate = elixirRateBase() * (1 + B.buff.mana) * doubleMult * feverManaMult;
    const eMax = B.elixirMax || ELIXIR_MAX;
    if ((B.elixir || 0) < eMax) B.elixir = Math.min(eMax, (B.elixir || 0) + eRate * dt);
    B.mana = B.elixir;
    B.manaMax = eMax;

    // Tick card cycle slide/pop animations
    if (Array.isArray(B.cardAnim)) {
      for (let i = 0; i < B.cardAnim.length; i++) {
        const a = B.cardAnim[i];
        if (a && a.t > 0) {
          a.t -= dt;
          if (a.t <= 0) B.cardAnim[i] = null;
        }
      }
    }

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
      u.attackAnimT = Math.max(0, (u.attackAnimT || 0) - dt);
      u.hurtT = Math.max(0, (u.hurtT || 0) - dt);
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
              o.hurtT = 0.14;
              o.x = Math.max(PLAYER_SPAWN_X - 18, o.x - 26);
            }
          }
          u.atkT = 0.32;
          u.attackAnimT = 0.56;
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
        u.animPhase = (u.animPhase || 0) + dt * 0.45;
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
          u.attackAnimT = 0.56;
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
        u.animPhase = (u.animPhase || 0) + dt * 0.45;
        if (u.cd <= 0) {
          u.cd = u.def.cd;
          u.atkT = 0.26;
          u.attackAnimT = 0.56;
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
        u.animPhase = (u.animPhase || 0) + dt * slowFactor * ((u.def && u.def.spd ? u.def.spd : 24) / 22);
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
              o.hurtT = 0.14;
              o.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, o.x + p.side * 2.5));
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
            hit.hurtT = 0.14;
            hit.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, hit.x + p.side * 2.5));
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
        fxDeathPuff(u.x, u.y - 16, u.side === -1);
        if (u.def.boss) {
          fxBurst(u.x, u.y - 16, '#c29cff', 26, 155);
        }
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
        { side: 1, def: cat, x: 112, y: ly - 6,  baseX: 112, walk: 0.4, atkT: 0, cd: 1.1, animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0 },
        { side: 1, def: fox, x: 146, y: ly + 14, baseX: 146, walk: 1.8, atkT: 0, cd: 1.6, animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0 },
        { side: -1, def: gob, x: 266, y: ly - 4, baseX: 266, walk: 0.9, atkT: 0, cd: 1.3, animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0 },
        { side: -1, def: gob, x: 294, y: ly + 12, baseX: 294, walk: 2.2, atkT: 0, cd: 1.7, animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0 }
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
      u.animPhase = (u.animPhase || 0) + dt * ((u.def && u.def.spd ? u.def.spd : 24) / 24);
      u.atkT = Math.max(0, u.atkT - dt);
      u.attackAnimT = Math.max(0, (u.attackAnimT || 0) - dt);
      u.hurtT = Math.max(0, (u.hurtT || 0) - dt);
      u.cd -= dt;
      // Gentle looping skirmish patrol around the center bridge
      u.x = u.baseX + Math.sin(d.t * 0.9 + (u.side === 1 ? 0 : 1.5)) * 18;
      if (u.cd <= 0) {
        u.cd = 1.2 + Math.random() * 0.9;
        u.atkT = 0.24;
        u.attackAnimT = 0.56;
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
    ELIXIR_MAX,
    ELIXIR_START,
    PITY_MAX,
    FEVER_DURATION,
    getSpawnPositions,
    adsSuppressed,
    getActiveSynergies,
    currentOdds,
    rollAllyUnit,
    spawnAlly,
    checkAutoEvolution,
    getNextCard,
    getEvoCandidates,
    playCard,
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

    // Castles cleanly framed at P_CASTLE_X=58 and E_CASTLE_X=347 with calibrated sizes
    const pCastX = _P_CASTLE_X();
    const eCastX = _E_CASTLE_X();
    const cs = Data().CASTLE_SIZES || {};
    G.drawSprite(ctx, IMG.castle_player, pCastX, laneY + 12, cs.player || 112, false, 1, {
      key: 'castle_player',
      shadowScale: 1.15
    });
    G.drawSprite(ctx, IMG.castle_enemy, eCastX, laneY + 12, cs.enemy || 108, false, 1, {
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
        const sheetImg = def.sheet ? IMG[def.sheet] : null;
        const useSheet = !!(sheetImg && sheetImg.width > 0 && sheetImg.height > 0);
        const spr = useSheet ? sheetImg : IMG[def.img];
        const atkAnim = (u.attackAnimT !== undefined ? u.attackAnimT : (u.atkT || 0));
        const isAtk = atkAnim > 0;
        let frameIdx = 0;
        if (useSheet) {
          if (isAtk) {
            const denom = u.attackAnimT !== undefined ? 0.56 : 0.24;
            const prog = 1 - Math.min(1, atkAnim / denom);
            frameIdx = 4 + Math.min(3, Math.floor(prog * 4));
          } else {
            frameIdx = Math.floor((u.animPhase || 0) * 4.8) % 4;
          }
        }
        const bob = useSheet ? 0 : Math.abs(Math.sin((u.walk || 0) * 6.5)) * 4.5;
        const lunge = isAtk ? (u.side === 1 ? 4 : -4) * Math.sin(Math.min(1, atkAnim / (useSheet ? 0.56 : 0.24)) * Math.PI) : 0;
        const tilt = useSheet ? 0 : (isAtk ? (u.side === 1 ? 0.14 : -0.14) : Math.sin((u.walk || 0) * 6.5) * 0.04);
        const h = (def.size || 52) * 0.96;
        const facing = u.side === 1 ? 'right' : 'left';
        const nativeDir = def.nativeDir || facing;

        G.drawSprite(ctx, spr, u.x + lunge, u.y - bob, h, false, 1, {
          key: useSheet ? def.sheet : def.img,
          sheetCols: useSheet ? 4 : undefined,
          sheetRows: useSheet ? 2 : undefined,
          frameIdx: useSheet ? frameIdx : undefined,
          nativeDir,
          facing,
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
    G.drawWoodPanel(ctx, 10, y, 106, h, 14, { rivets: false, shadowY: 2.5, lw: 2.4 });
    G.drawIcon(ctx, 'coin', 27, y + h / 2, 22);
    G.txt(ctx, _fmt(S.gold || 0), 43, y + h / 2 + 0.5, 13.5, '#FFE89B', 'left', true, 900);

    // Gem pill
    G.drawWoodPanel(ctx, 122, y, 82, h, 14, { rivets: false, shadowY: 2.5, lw: 2.4 });
    G.drawIcon(ctx, 'gem', 139, y + h / 2, 22, '#E052B8');
    G.txt(ctx, _fmt(S.gems || 0), 155, y + h / 2 + 0.5, 13.5, '#FFD6F2', 'left', true, 900);

    // Sound quick toggle (warm #5E3D24 inner wood fill + 22px icon)
    const set = S.settings || { sfx: true, bgm: true };
    const anyAudio = (set.sfx !== false) || (set.bgm !== false);
    G.drawTactileBtn(ctx, W - 92, y - 1, 36, 32, {
      style: anyAudio ? 'wood' : 'gray',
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
    if (anyAudio) {
      G.box(ctx, W - 89, y + 2, 30, 26, 7, '#5E3D24', 0);
    }
    G.drawIcon(ctx, anyAudio ? 'soundOn' : 'soundOff', W - 74, y + 15, 22, '#FFF5DC');

    // Settings gear button (warm #5E3D24 inner wood fill + 22px icon)
    G.drawTactileBtn(ctx, W - 48, y - 1, 36, 32, {
      style: 'wood',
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
    G.box(ctx, W - 45, y + 2, 30, 26, 7, '#5E3D24', 0);
    G.drawIcon(ctx, 'gear', W - 30, y + 15, 22, '#FFF5DC');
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

    // Decorative crown perched atop crest (32px crisp)
    G.drawIcon(ctx, 'crown', 0, -45, 32, '#FFD447');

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
    const cardY = 398;
    const cardW = W - cardX * 2; // 317
    const cardH = 102;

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

    // Locked requirement (omit redundant Target Daya clutter)
    if (locked) {
      G.txt(ctx, `Selesaikan Babak ${idx}`, cardX + 94, cardY + 76.5, 10, '#9A3A30', 'left', false, 800);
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

  // ===================== 4b) Active Battle Deck Strip =====================
  function _drawDeckStrip(ctx) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const IMG = rt.IMG || {};
    const W = _W();
    const byId = Data().ALLIES_BY_ID || {};
    const allies = Data().ALLIES || [];
    const deck = Array.isArray(S.deck) && S.deck.length ? S.deck.slice(0, 6) : ['cat', 'owl', 'fox', 'golem', 'dragon', 'lion'];

    const stripW = 317;
    const stripH = 44;
    const stripX = (W - stripW) / 2;
    const stripY = 508;

    // Carved oak tray with brass rivets off so it feels sleek and compact
    G.drawWoodPanel(ctx, stripX, stripY, stripW, stripH, 12, { rivets: false, shadowY: 2.5, lw: 2.4 });

    // Unit mini cards (up to 6)
    const slotW = 34;
    const slotH = 34;
    const slotGap = 5;
    const slotsStartX = stripX + 7;
    const slotY = stripY + 5;
    const rarityCols = ['#B5A48A', '#3B9BE8', '#9654E8', '#F5B222'];

    for (let i = 0; i < deck.length; i++) {
      const id = deck[i];
      const def = byId[id] || allies.find((a) => a.id === id);
      if (!def) continue;
      const sx = slotsStartX + i * (slotW + slotGap);
      const rCol = rarityCols[def.rarity || 0] || '#B5A48A';
      G.box(ctx, sx, slotY, slotW, slotH, 7, '#F6E9C9', 1.8, rCol);
      G.drawSprite(ctx, IMG[def.img], sx + slotW / 2, slotY + slotH - 3, 27, false, 1, {
        key: def.img,
        nativeDir: def.nativeDir || 'right',
        facing: 'right',
        shadow: false
      });
      // Tiny Elixir cost dot in bottom-right corner
      G.circ(ctx, sx + slotW - 5, slotY + slotH - 5, 7, '#7D3FC9', 1.3, _INK());
      G.txt(ctx, String(def.cost || def.elixir || 2), sx + slotW - 5, slotY + slotH - 4.5, 8.5, '#FFFDF5', 'center', false, 900);
    }

    // Right-side Avg Elixir + UBAH DEK badge (clean spacing so crystal never touches 'U')
    const avg = typeof State().avgElixir === 'function' ? State().avgElixir(deck) : 0;
    const badgeW = 70;
    const badgeX = stripX + stripW - badgeW - 6;
    const badgeY = stripY + 6;
    G.box(ctx, badgeX, badgeY, badgeW, 32, 8, '#3B2314', 1.6, '#C89B4B');
    G.drawIcon(ctx, 'elixir', badgeX + 19, badgeY + 11, 18, '#D47AFF');
    G.txt(ctx, avg.toFixed(1), badgeX + 33, badgeY + 11.5, 12, '#FFE8FF', 'left', true, 900);
    G.txt(ctx, 'UBAH DEK', badgeX + badgeW / 2, badgeY + 25.5, 7.2, '#FFE078', 'center', false, 800);

    // Whole strip is clickable -> opens Deck Builder ('roster')
    G.registerBtn(stripX, stripY, stripW, stripH, () => {
      _sfxClick();
      rt.screen = 'roster';
      rt.settingsOpen = false;
      rt.dailyOpen = false;
    }, 'menu_deck_strip');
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
    const btnH = 52;
    const btnX = (W - btnW) / 2;
    const btnY = 562;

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
        iconSize: 26,
        label: 'MAINKAN!',
        size: 22,
        r: 16,
        lip: 5,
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
    const pillY = 626;
    const pillW = 142;
    const pillH = 34;
    const gap = 12;
    const leftX = (W - (pillW * 2 + gap)) / 2;
    const rightX = leftX + pillW + gap;
    const claimable = isDailyClaimable();

    G.drawTactileBtn(ctx, leftX, pillY, pillW, pillH, {
      style: claimable ? 'amber' : 'parchment',
      icon: 'gift',
      iconSize: 22,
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
      iconSize: 22,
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
    const resetW = confirming ? 192 : 148;
    const resetH = 30;
    const resetX = px + (pw - resetW) / 2;
    const resetY = ry + 20;
    const onResetTap = () => {
      if (!confirming) {
        _sfxClick();
        _resetConfirmT = (rt.T || 0) + 4.0;
        if (typeof FX().toast === 'function') {
          FX().toast('Ketuk lagi untuk reset!', '#FF9E94');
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
        FX().toast('Progres direset', '#FFE078');
      }
    };
    if (confirming) {
      G.drawTactileBtn(ctx, resetX, resetY, resetW, resetH, {
        style: 'red',
        label: 'YAKIN RESET?',
        size: 11.5,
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

    // Concise day indicator
    const displayDay = claimable ? (curIdx + 1) : Math.max(1, curIdx === 0 ? 7 : curIdx);
    G.txt(ctx, `Hari ${displayDay} / 7`, W / 2, py + 46, 12.5, '#6B4426', 'center', false, 800);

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
        G.drawIcon(ctx, 'crown', d7Cx, ty + 46, 30, '#FFD447');

        // Two symmetric reward chips evenly centered below the crown
        const chipW = 68;
        const chipH = 24;
        const chipGap = 6;
        const chipY = ty + 70;
        const leftChipX = d7Cx - chipW - chipGap / 2;
        const rightChipX = d7Cx + chipGap / 2;

        G.box(ctx, leftChipX, chipY, chipW, chipH, 8, '#FFF3CC', 1.6, '#A87624');
        G.drawIcon(ctx, 'coin', leftChipX + 14, chipY + chipH / 2, 17);
        G.txt(ctx, `+${rw.gold}`, leftChipX + 26, chipY + chipH / 2 + 0.5, 11.5, _INK(), 'left', false, 900);

        G.box(ctx, rightChipX, chipY, chipW, chipH, 8, '#FCE8F7', 1.6, '#9B4D88');
        G.drawIcon(ctx, 'gem', rightChipX + 14, chipY + chipH / 2, 16.5, '#E052B8');
        G.txt(ctx, `+${rw.gems}`, rightChipX + 26, chipY + chipH / 2 + 0.5, 11.5, _INK(), 'left', false, 900);
      } else {
        G.drawIcon(ctx, 'coin', tx + 21, ty + 49, 20);
        G.txt(ctx, `+${rw.gold}`, tx + 35, ty + 49.5, 11.5, _INK(), 'left', false, 900);
        G.drawIcon(ctx, 'gem', tx + 21, ty + 75, 19, '#E052B8');
        G.txt(ctx, `+${rw.gems}`, tx + 35, ty + 75.5, 11.5, _INK(), 'left', false, 900);
      }

      if (claimed) {
        G.circ(ctx, tx + tw - 12, ty + th - 12, 11, '#43B85A', 1.8, _INK());
        G.drawIcon(ctx, 'check', tx + tw - 12, ty + th - 12, 15, '#FFFDF5');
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
        iconSize: 22,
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
        iconSize: 20,
        label: 'SUDAH DIKLAIM',
        size: 13.5,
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
    _drawDeckStrip(ctx);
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
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));


/* === src/screens/battle.js === */
/* =========================================================================
   SUMMON CLASH — Battle Screen (Pure Canvas 2D, Zero DOM)
   Clash Royale 4-Card Hand + NEXT Preview + 0-10 Segmented Elixir Dock,
   Calibrated Facing/Scale Arena, Clean Top HUD, & Crisp Modals.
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

  const RARITY_KEYS = ['common', 'rare', 'epic', 'legendary'];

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

  function getAllyDef(id) {
    const D = Data();
    if (D.ALLIES_BY_ID && D.ALLIES_BY_ID[id]) return D.ALLIES_BY_ID[id];
    const list = D.ALLIES || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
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

  // ===================== Golden Star Crown (Lv2 / Lv3 Evolved Allies) =====================
  function drawStarCrown(ctx, x, y, star, T) {
    const G = GFX();
    const ink = State().INK || '#241810';
    const bob = Math.sin(T * 5 + x * 0.08) * 1.8;
    const cy = y + bob;

    ctx.save();
    if (star >= 3) {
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

      if (typeof FX().drawProjectile === 'function') {
        FX().drawProjectile(ctx, p, x, y, ang);
        continue;
      }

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

    // Warning callout above boss
    const wy = u.y - (u.def.size || 88) - 22 + Math.sin(T * 20) * 3;
    G.outlined(ctx, '! AWAS !', u.x, wy, 13, '#FF6B57', 3.4, State().INK || '#241810');
    ctx.restore();
  }

  // ===================== Battleground Layer =====================
  function drawBattleground(ctx, B, st) {
    const St = State();
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const LY = St.LANE_Y || 358;
    const PX = St.P_CASTLE_X || 58;
    const EX = St.E_CASTLE_X || 347;
    const RT = St.RT || {};
    const IMG = RT.IMG || {};
    const T = RT.T || 0;
    const isFever = (B.feverT || 0) > 0;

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
    if (isFever) {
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

    // 2) Castles with calibrated heights from SummonData.CASTLE_SIZES (player: 112, enemy: 108)
    const castleSizes = D.CASTLE_SIZES || { player: 112, enemy: 108 };
    const pCastleH = castleSizes.player || 112;
    const eCastleH = castleSizes.enemy || 108;
    const castleY = LY + 8;
    const pRatio = Math.max(0, Math.min(1, B.pHp / Math.max(1, B.pMax)));
    const eRatio = Math.max(0, Math.min(1, B.eHp / Math.max(1, B.eMax)));

    // Player castle
    G.drawSprite(ctx, IMG.castle_player, PX, castleY, pCastleH, false, 1, {
      key: 'castle_player',
      hitFlash: B.pFlash > 0 ? Math.min(1, B.pFlash * 7) : 0,
      shadowScale: 1.05
    });
    if (pRatio < 0.5) {
      drawCastleCracks(ctx, PX, castleY, pCastleH, 1 - pRatio, T);
    }

    // Enemy castle
    G.drawSprite(ctx, IMG.castle_enemy, EX, castleY, eCastleH, false, 1, {
      key: 'castle_enemy',
      hitFlash: B.eFlash > 0 ? Math.min(1, B.eFlash * 7) : 0,
      shadowScale: 1.05
    });
    if (eRatio < 0.85) {
      drawCastleCracks(ctx, EX, castleY, eCastleH, 1 - eRatio, T);
    }

    // Clean HP bars with castle icons above both castles
    const barW = 86;
    const barH = 12;
    const pBarY = castleY - pCastleH - 22;
    const eBarY = castleY - eCastleH - 22;
    const barY = Math.min(pBarY, eBarY);
    const isBossWave = B.waveIdx >= (B.waves ? B.waves.length : 5) ||
      (B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead);

    // Player Castle HP bar
    G.drawProgressBar(ctx, PX - barW / 2 + 8, barY, barW, barH, pRatio,
      pRatio < 0.35 ? '#DC443A' : '#43B85A', '#2B1B11', { lw: 2 });
    G.drawIcon(ctx, 'castle', PX - barW / 2 + 2, barY + barH / 2, 22, '#87C9FF');
    G.outlined(ctx, fmt(B.pHp), PX + 8, barY - 9, 10.5, pRatio < 0.35 ? '#FF9A91' : '#D9FFE0', 2.8);

    // Enemy Castle HP bar (with 66%/33% gold notch markers on Boss wave)
    G.drawProgressBar(ctx, EX - barW / 2 - 8, barY, barW, barH, eRatio, '#DC443A', '#2B1B11', {
      lw: 2,
      ticks: isBossWave ? [0.33, 0.66] : null,
      tickColor: '#FFE078',
      tickW: 2
    });
    G.drawIcon(ctx, 'castle', EX + barW / 2 - 2, barY + barH / 2, 22, '#FF8F85');
    G.outlined(ctx, fmt(B.eHp), EX - 8, barY - 9, 10.5, '#FFD6CF', 2.8);

    // 3) Boss Telegraph Rings (drawn underneath units for ground readability)
    const sorted = (B.units || []).slice().sort((a, b) => a.y - b.y);
    for (const u of sorted) {
      if (u.def && u.def.boss && u.bossWindup > 0) {
        drawBossTelegraph(ctx, u, T);
      }
    }

    // 4) Depth-sorted Allies & Enemies (CRITICAL: nativeDir + facing ensures ZERO backwards sprites!)
    for (const u of sorted) {
      const def = u.def;
      if (!def) continue;
      const sheetImg = def.sheet ? IMG[def.sheet] : null;
      const useSheet = !!(sheetImg && sheetImg.width > 0 && sheetImg.height > 0);
      const img = useSheet ? sheetImg : IMG[def.img];
      const baseSize = (def.size || 54) * (u.sizeMult || 1);
      const isDragon = def.id === 'dragon';
      const star = u.star || 1;
      const nativeDir = def.nativeDir || (u.side === 1 ? 'right' : 'left');
      const facing = u.side === 1 ? 'right' : 'left';

      // Sprite sheet frame selection (4x2: Row 0 walk 0..3, Row 1 attack 4..7)
      let frameIdx = 0;
      const atkAnim = (u.attackAnimT !== undefined) ? u.attackAnimT : 0;
      if (useSheet) {
        if (atkAnim > 0) {
          const progress = 1 - Math.min(1, atkAnim / 0.56);
          frameIdx = 4 + Math.min(3, Math.floor(progress * 4));
        } else {
          frameIdx = Math.floor((u.animPhase || 0) * 4.8) % 4;
        }
      }

      // Elastic spawn pop
      let sx = 1, sy = 1;
      if (u.spawnT > 0) {
        const k = 1 - Math.min(1, u.spawnT / 0.30);
        const pop = k < 0.65 ? (0.45 + (k / 0.65) * 0.72) : (1.17 - ((k - 0.65) / 0.35) * 0.17);
        sx = pop;
        sy = pop;
      }

      // Clean natural motion for hand-drawn sprite sheets; fallback bounce/tilt for static sprites
      const walkBob = (useSheet || u.dying > 0) ? 0 : Math.abs(Math.sin((u.walk || 0) * 9.5)) * (isDragon ? 4 : 5.5);
      const hover = isDragon ? (useSheet ? (8 + Math.sin(T * 4 + u.x * 0.05) * 2.5) : (10 + Math.sin(T * 5 + u.x * 0.05) * 3.5)) : 0;
      const lunge = useSheet
        ? (atkAnim > 0 ? Math.sin(Math.min(1, atkAnim / 0.56) * Math.PI) * 3.5 * u.side : 0)
        : (u.atkT > 0 ? Math.sin((u.atkT / 0.26) * Math.PI) * 9 * u.side : 0);
      const tilt = u.dying > 0
        ? (1 - u.dying / 0.28) * 1.45 * -u.side
        : (useSheet ? 0 : (u.atkT > 0 ? 0.14 * u.side : Math.sin((u.walk || 0) * 9.5) * 0.05));
      const alpha = u.dying > 0 ? Math.max(0, u.dying / 0.28) : 1;

      const drawX = u.x + lunge;
      const drawY = u.y - walkBob - hover;

      G.drawSprite(ctx, img, drawX, drawY, baseSize, false, alpha, {
        key: useSheet ? def.sheet : def.img,
        sheetCols: useSheet ? 4 : undefined,
        sheetRows: useSheet ? 2 : undefined,
        frameIdx: useSheet ? frameIdx : undefined,
        nativeDir: nativeDir,
        facing: facing,
        star: u.side === 1 ? star : 1,
        hurtFlash: u.hurtT || 0,
        hitFlash: u.hitT > 0 ? 0.85 : 0,
        auraColor: (u.side === 1 && isFever && star < 2) ? 'rgba(255,214,70,0.65)' : undefined,
        tilt: tilt,
        sx: sx,
        sy: sy,
        shadowOffsetY: walkBob + hover
      });

      // Frost tint indicator when slowed
      if (u.side === -1 && u.slowT > 0 && u.dying === 0) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        G.drawIcon(ctx, 'ice', drawX, drawY - baseSize * 0.76, 11, '#7CE8FF');
        ctx.restore();
      }

      // Golden Star Crowns above evolved allies (Lv2 / Lv3)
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

  // ===================== Top HUD & Smart Ad Pills (y=10+sT..96+sT) =====================
  function drawTopHUD(ctx, B, modalOpen) {
    const St = State();
    const S = St.S || {};
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const ink = St.INK || '#241810';
    const topY = 10 + safeTop();
    const set = S.settings || { sfx: true, bgm: true };
    const anyAudio = (set.sfx !== false) || (set.bgm !== false);

    // 1) Gold Pill (Total + Round delta)
    const totalGold = (S.gold || 0) + (B.goldRun || 0);
    const bump = B.goldBump > 0 ? 1 + Math.sin((B.goldBump / 0.16) * Math.PI) * 0.1 : 1;
    ctx.save();
    ctx.translate(62, topY + 16);
    ctx.scale(bump, bump);
    ctx.translate(-62, -(topY + 16));
    G.drawWoodPanel(ctx, 10, topY, 104, 32, 16, { dark: true, rivets: false, planks: false, lw: 2.4, shadowY: 2 });
    G.drawIcon(ctx, 'coin', 26, topY + 16, 22);
    G.txt(ctx, fmt(totalGold), 41, topY + 15.5, 13, '#FFE078', 'left', true, 900);
    if (B.goldRun > 0) {
      G.txt(ctx, '+' + fmt(B.goldRun), 108, topY + 16, 9, '#86E89B', 'right', true, 800);
    }
    ctx.restore();

    // 2) Stage/Wave Ribbon ('Gelombang X/5' or crimson 'BOS!')
    const totalWaves = (B.waves && B.waves.length) || 5;
    const curWave = B.waves && B.waves[Math.max(0, B.waveIdx - 1)];
    const isBoss = !!(curWave && curWave.isBoss);
    const waveLabel = isBoss ? 'BOS!' : `Gelombang ${Math.max(1, B.waveIdx)}/${totalWaves}`;
    G.drawRibbon(ctx, W / 2 - 2, topY + 2, 126, 28, waveLabel, isBoss ? '#DC443A' : '#6B4426', '#FFFDF5');

    // 3) Quick Sound Toggle (brightened #5E3D24 inner wood fill + 22px icon)
    G.drawTactileBtn(ctx, W - 84, topY, 34, 32, {
      style: anyAudio ? 'wood' : 'gray',
      r: 10,
      lip: 3,
      cb: modalOpen ? null : () => {
        const A = Audio();
        if (typeof A.unlock === 'function') A.unlock();
        if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
        const next = !anyAudio;
        S.settings.sfx = next;
        S.settings.bgm = next;
        if (typeof St.save === 'function') St.save();
        if (typeof A.syncSettings === 'function') A.syncSettings();
        if (next) playSfx('click');
      }
    });
    if (anyAudio) {
      G.box(ctx, W - 81, topY + 3, 28, 26, 7, '#5E3D24', 0);
    }
    G.drawIcon(ctx, anyAudio ? 'soundOn' : 'soundOff', W - 67, topY + 16, 22, '#FFF5DC');

    // 4) Pause Button (brightened #5E3D24 inner wood fill + 22px icon)
    G.drawTactileBtn(ctx, W - 44, topY, 34, 32, {
      style: 'wood',
      r: 10,
      lip: 3,
      cb: modalOpen ? null : () => {
        playSfx('click');
        St.RT.paused = true;
      }
    });
    G.box(ctx, W - 41, topY + 3, 28, 26, 7, '#5E3D24', 0);
    G.drawIcon(ctx, 'pause', W - 27, topY + 16, 22, '#FFF5DC');

    // 5) Sub-HUD Row: Active Synergy Badges (left) + Combo Pill (right)
    const subY = topY + 38;
    const activeSyns = typeof Combat().getActiveSynergies === 'function' ? Combat().getActiveSynergies() : [];
    const synTable = D.SYNERGIES || {};
    let sx = 10;
    for (const key of activeSyns) {
      const sInfo = synTable[key] || { name: key, col: '#F5B222', icon: 'star' };
      const pw = 56;
      G.box(ctx, sx, subY, pw, 21, 10.5, sInfo.col || '#F5B222', 2, ink);
      G.drawIcon(ctx, sInfo.icon || 'star', sx + 12, subY + 10.5, 12.5, '#FFFDF5');
      G.outlined(ctx, key, sx + 36, subY + 11, 9.5, '#FFFDF5', 2.4, ink);
      sx += pw + 4;
    }

    // Combo Callout Pill (when combo >= 2)
    if (B.combo >= 2) {
      const pulse = 1 + Math.sin((St.RT.T || 0) * 14) * 0.05;
      const cw = 96;
      const cx = W - 10 - cw;
      ctx.save();
      ctx.translate(cx + cw / 2, subY + 10.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-(cx + cw / 2), -(subY + 10.5));
      G.box(ctx, cx, subY, cw, 21, 10.5, B.combo >= 10 ? '#DC443A' : '#F5B222', 2.2, ink);
      G.outlined(ctx, `x${B.combo} COMBO!`, cx + cw / 2, subY + 11, 10.5, '#FFFDF5', 2.8, ink);
      ctx.restore();
    }

    // 6) Boss Phase HP Bar (on Boss wave while boss is alive)
    const hasBossBar = !!(B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead);
    if (hasBossBar) {
      const bw = 200;
      const bx = (W - bw) / 2;
      const by = subY + 25;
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

    // 7) Smart Ad Pills: ONLY when !adsSuppressed() and NEVER behind/overlapping modals
    const suppressed = typeof Combat().adsSuppressed === 'function' ? Combat().adsSuppressed() : false;
    if (!modalOpen && !suppressed) {
      const adY = subY + (hasBossBar ? 44 : 26);

      // Left: x1.5 Speed Pill
      G.drawTactileBtn(ctx, 10, adY, 84, 28, {
        style: B.speedOn ? 'green' : 'blue',
        label: B.speedOn ? 'x1.5 ON' : 'x1.5',
        icon: B.speedOn ? 'play' : 'video',
        iconSize: 20,
        iconGap: 5,
        size: 10.5,
        r: 14,
        lip: 2.5,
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

      // Right: +4 Eliksir Pill (one-time per battle)
      if (!B.manaAdUsed) {
        G.drawTactileBtn(ctx, W - 114, adY, 104, 28, {
          style: 'purple',
          label: '+4 Eliksir',
          icon: 'video',
          iconSize: 20,
          iconGap: 5,
          size: 10.5,
          r: 14,
          lip: 2.5,
          cb: () => {
            playSfx('click');
            requestAd('+4 Eliksir Instan', () => {
              B.manaAdUsed = true;
              const maxEl = B.elixirMax || Combat().ELIXIR_MAX || 10;
              B.elixir = Math.min(maxEl, (B.elixir || 0) + 4);
              B.mana = B.elixir;
              if (FX().floatTxt) FX().floatTxt(W / 2, (St.LANE_Y || 358) - 24, '+4 ELIKSIR!', '#E2A6FF', 18, true);
              playSfx('altar');
            });
          }
        });
      }
    }
  }

  // ===================== Ultimate PETIR Circular Orb =====================
  function drawUltimateOrb(ctx, cx, cy, r, ultPct, modalOpen, T) {
    const G = GFX();
    const ink = State().INK || '#241810';
    const ready = ultPct >= 100;
    const pulse = ready ? (1 + Math.sin(T * 10) * 0.06) : 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    // Glowing golden aura when ready
    if (ready) {
      const rg = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r + 11);
      rg.addColorStop(0, 'rgba(255,220,70,0.72)');
      rg.addColorStop(1, 'rgba(255,190,40,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, r + 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(20,12,6,0.5)';
    ctx.beginPath();
    ctx.arc(0, 3, r + 2, 0, Math.PI * 2);
    ctx.fill();

    // Base orb body
    const bg = ctx.createLinearGradient(0, -r, 0, r);
    if (ready) {
      bg.addColorStop(0, '#FFE478');
      bg.addColorStop(0.55, '#F5A623');
      bg.addColorStop(1, '#B86606');
    } else {
      bg.addColorStop(0, '#536088');
      bg.addColorStop(0.6, '#394262');
      bg.addColorStop(1, '#242A40');
    }
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = ready ? '#FFF5CC' : ink;
    ctx.stroke();

    // Charge ring arc (when < 100%)
    if (!ready && ultPct > 0) {
      const startA = -Math.PI / 2;
      const endA = startA + (Math.PI * 2) * (ultPct / 100);
      ctx.strokeStyle = '#7CE8FF';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r - 3, startA, endA);
      ctx.stroke();
    }

    // Clean dark circular backing behind bolt so it stays crisp at 0%-24% charge
    ctx.fillStyle = ready ? 'rgba(66, 36, 8, 0.38)' : 'rgba(16, 20, 34, 0.62)';
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Crisp lightning bolt icon (30px even while charging)
    G.drawIcon(ctx, 'bolt', 0, -5, 30, ready ? '#FFFDF5' : '#D2E2FF');
    // Label / %
    G.outlined(ctx, ready ? 'PETIR!' : `${ultPct}%`, 0, r - 8, ready ? 9.5 : 8.5,
      ready ? '#FFFDF5' : '#DCE4FA', 2.4, ink);

    ctx.restore();

    // Register clickable hit region
    if (!modalOpen && ready && typeof G.registerBtn === 'function') {
      G.registerBtn(cx - r - 4, cy - r - 4, (r + 4) * 2, (r + 4) * 2, () => {
        if (typeof Combat().fireUltimate === 'function') Combat().fireUltimate();
      }, 'ult_orb_btn');
    }
  }

  // ===================== Clash Royale 4-Card Hand + Elixir Dock (y=542..734-sB) =====================
  function drawCommandDock(ctx, B, modalOpen) {
    const St = State();
    const S = St.S || {};
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const T = (St.RT && St.RT.T) || 0;
    const ink = St.INK || '#241810';
    const dockH = 192;
    const dockY = H - safeBottom() - dockH - 6;

    const elixirMax = Math.max(1, B.elixirMax || Combat().ELIXIR_MAX || 10);
    const elixirCur = Math.max(0, Math.min(elixirMax, B.elixir || 0));
    const elixirFloor = Math.floor(elixirCur);
    const elixirFrac = elixirCur - elixirFloor;
    const isFever = (B.feverT || 0) > 0;
    const isDouble = !!B.doubleElixir || isFever;

    // 1) Optional floating pills cleanly ABOVE the dock (never crowding cards)
    if (!modalOpen) {
      // Left: Evolution 2/3 live candidate hint
      const evoCands = typeof Combat().getEvoCandidates === 'function' ? Combat().getEvoCandidates() : [];
      if (evoCands.length > 0) {
        const topEvo = evoCands[0];
        const evoName = (topEvo.def && topEvo.def.name) || topEvo.id;
        const nextLv = (topEvo.star || 1) + 1;
        const ew = Math.min(188, Math.max(122, G.txtW(ctx, `${evoName} 2/3 -> Lv.${nextLv}`, 9.5, 900) + 28));
        G.box(ctx, 12, dockY - 25, ew, 20, 10, '#3B2313', 2, '#FFE078');
        G.drawIcon(ctx, 'star', 24, dockY - 15, 11.5, '#FFD447');
        G.outlined(ctx, `${evoName} 2/3`, 34, dockY - 14.5, 9.5, '#FFE88A', 2.2, ink, 'left');
      }

      // Right: Glowing '2x ELIKSIR!' / 'FEVER!' gold pill
      if (isDouble) {
        const pulse = 1 + Math.sin(T * 10) * 0.05;
        const label = isFever ? `FEVER ${B.feverT.toFixed(1)}d` : '2x ELIKSIR!';
        const pw = 104;
        const px = W - 12 - pw;
        ctx.save();
        ctx.translate(px + pw / 2, dockY - 15);
        ctx.scale(pulse, pulse);
        ctx.translate(-(px + pw / 2), -(dockY - 15));
        G.box(ctx, px, dockY - 25, pw, 20, 10, '#F5B222', 2.2, '#FFF5CC');
        G.drawIcon(ctx, isFever ? 'bolt' : 'elixir', px + 14, dockY - 15, 12.5, isFever ? '#FFFDF5' : '#FFF099');
        G.outlined(ctx, label, px + pw / 2 + 7, dockY - 14.5, 9.8, '#FFFDF5', 2.4, ink);
        ctx.restore();
      }
    }

    // 2) Carved Oak Panel with Brass Corner Rivets
    G.drawWoodPanel(ctx, 6, dockY, W - 12, dockH, 16, {
      rivets: true,
      planks: true,
      lw: 3.2,
      shadowY: 4
    });

    // Brass corner accent studs
    const brassCol = '#E6B24C';
    G.circ(ctx, 16, dockY + 10, 3.2, brassCol, 1.2, ink);
    G.circ(ctx, W - 16, dockY + 10, 3.2, brassCol, 1.2, ink);
    G.circ(ctx, 16, dockY + dockH - 10, 3.2, brassCol, 1.2, ink);
    G.circ(ctx, W - 16, dockY + dockH - 10, 3.2, brassCol, 1.2, ink);

    // 3) Top of Dock: Segmented 0–10 Elixir Bar with glowing crystal icon & big number
    const barRowY = dockY + 10;
    const iconCX = 32;
    const iconCY = barRowY + 14;

    // Soft glow behind elixir emblem
    ctx.save();
    const erg = ctx.createRadialGradient(iconCX, iconCY, 3, iconCX, iconCY, 22);
    erg.addColorStop(0, isDouble ? 'rgba(255,212,70,0.62)' : 'rgba(210,107,255,0.58)');
    erg.addColorStop(1, 'rgba(210,107,255,0)');
    ctx.fillStyle = erg;
    ctx.beginPath();
    ctx.arc(iconCX, iconCY, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    G.drawIcon(ctx, 'elixir', iconCX, iconCY, 28, isDouble ? '#FFC826' : '#D26BFF');
    G.outlined(ctx, String(elixirFloor), iconCX, iconCY + 2, 14, '#FFFFFF', 3.4, ink);

    // 10 segmented pips
    const trackX = 52;
    const trackY = barRowY + 5;
    const trackW = W - 68;
    const trackH = 18;
    const segGap = 3;
    const segW = (trackW - segGap * (elixirMax - 1)) / elixirMax;

    // Outer recessed oak trough
    G.box(ctx, trackX - 3, trackY - 3, trackW + 6, trackH + 6, 8, '#2B180C', 2.2, ink);

    for (let i = 0; i < elixirMax; i++) {
      const sx = trackX + i * (segW + segGap);
      // Empty dark slot
      G.box(ctx, sx, trackY, segW, trackH, 4, '#3F281A', 1.2, '#241810');

      const fill = i < elixirFloor ? 1 : (i === elixirFloor ? elixirFrac : 0);
      if (fill > 0.01) {
        const fw = segW * fill;
        ctx.save();
        ctx.beginPath();
        G.rpath(ctx, sx, trackY, segW, trackH, 4);
        ctx.clip();

        const sg = ctx.createLinearGradient(sx, trackY, sx, trackY + trackH);
        if (isDouble) {
          sg.addColorStop(0, '#FFF099');
          sg.addColorStop(0.5, '#F5B222');
          sg.addColorStop(1, '#C47608');
        } else {
          sg.addColorStop(0, '#E89BFF');
          sg.addColorStop(0.5, '#C044F0');
          sg.addColorStop(1, '#8420B5');
        }
        ctx.fillStyle = sg;
        ctx.fillRect(sx, trackY, fw, trackH);

        // Top gloss highlight
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fillRect(sx, trackY + 1, fw, 4.5);

        // Active frontier shine on charging pip
        if (fill < 0.99) {
          ctx.fillStyle = 'rgba(255,255,255,0.78)';
          ctx.fillRect(sx + fw - 2, trackY, 2.2, trackH);
        }
        ctx.restore();
      }
    }

    // 4) Main Dock Row: 4 Playable Clash Royale Cards (68x108)
    const hand = Array.isArray(B.hand) ? B.hand : [];
    const cardAnims = Array.isArray(B.cardAnim) ? B.cardAnim : [];
    const cardW = 68;
    const cardH = 108;
    const cardGap = 8;
    const handStartX = 14;
    const cardY = dockY + 56;
    const showFtue = !modalOpen && !!B.isFtue && (B.summonCount || 0) < 2;
    let ftueAssigned = false;

    for (let i = 0; i < 4; i++) {
      const cardId = hand[i];
      const def = getAllyDef(cardId);
      const cx = handStartX + i * (cardW + cardGap);

      if (!def) {
        G.box(ctx, cx, cardY, cardW, cardH, 10, '#3B2313', 2, ink);
        continue;
      }

      const cost = Math.max(1, Number(def.cost) || 3);
      const ready = elixirCur >= cost;
      const animObj = cardAnims[i];
      const animT = (animObj && animObj.max > 0)
        ? Math.max(0, Math.min(1, 1 - (animObj.t || 0) / animObj.max))
        : 1;
      const rarityKey = RARITY_KEYS[def.rarity || 0] || 'common';
      const unitLv = (S.unitLv && S.unitLv[def.id]) || 1;
      const isFtueCard = showFtue && ready && !ftueAssigned;
      if (isFtueCard) ftueAssigned = true;

      G.drawClashCard(ctx, cx, cardY, cardW, cardH, {
        key: def.img,
        name: (def.name || '').split(' ')[0],
        rarity: rarityKey,
        cost: cost,
        elixir: elixirCur,
        ready: ready,
        level: unitLv,
        nativeDir: def.nativeDir || 'right',
        facing: 'right',
        isFever: isFever,
        doubleElixir: isDouble,
        animT: animT,
        ftueTap: isFtueCard,
        id: modalOpen ? '' : `clash_card_${i}`,
        cb: (modalOpen || !ready) ? null : () => {
          if (typeof Combat().playCard === 'function') Combat().playCard(i);
        }
      });
    }

    // 5) Right Column: Compact 'NEXT' Preview Card (top) + PETIR Ultimate Orb (bottom)
    const rightCX = 356;
    const nextDef = typeof Combat().getNextCard === 'function' ? Combat().getNextCard() : null;
    G.outlined(ctx, 'NEXT', rightCX, dockY + 51, 9.5, '#FFE8B8', 2.4, ink);

    const nextW = 48;
    const nextH = 60;
    const nextX = rightCX - nextW / 2;
    const nextY = dockY + 59;
    if (nextDef) {
      G.drawClashCard(ctx, nextX, nextY, nextW, nextH, {
        key: nextDef.img,
        rarity: RARITY_KEYS[nextDef.rarity || 0] || 'common',
        cost: Math.max(1, Number(nextDef.cost) || 3),
        elixir: elixirCur,
        ready: true,
        compact: true,
        nativeDir: nextDef.nativeDir || 'right',
        facing: 'right',
        isFever: isFever,
        doubleElixir: isDouble
      });
    } else {
      G.box(ctx, nextX, nextY, nextW, nextH, 8, '#3B2313', 2, ink);
    }

    const ultPct = Math.floor(Math.max(0, Math.min(100, B.ult || 0)));
    drawUltimateOrb(ctx, rightCX, dockY + 153, 25, ultPct, modalOpen, T);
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
    G.outlined(ctx, 'Pilih 1 Buff', W / 2, top + 52, 13, '#F6E9C9', 2.8, ink);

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

      // Synergy icon medallion on left (subtle warm dark inner rim + 35px rich painted icon)
      G.circ(ctx, cardX + 38, cy + cardH / 2, 24, syn.col || '#F5B222', 2.4, ink);
      G.circ(ctx, cardX + 38, cy + cardH / 2, 20.5, 'rgba(36,24,16,0.22)', 1.5, 'rgba(36,24,16,0.38)');
      G.drawIcon(ctx, syn.icon || 'star', cardX + 38, cy + cardH / 2, 35, '#FFFDF5');

      // Synergy tag pill
      G.box(ctx, cardX + 72, cy + 16, 62, 19, 9.5, syn.col || '#F5B222', 1.8, ink);
      G.outlined(ctx, synKey, cardX + 103, cy + 26, 9.5, '#FFFDF5', 2.2, ink);

      // Crisp gold 'SINERGI!' / 'PASANGAN!' corner badge
      if (hasComboHook) {
        const badgeTxt = completesOwned ? 'SINERGI!' : 'PASANGAN!';
        const bw = completesOwned ? 82 : 92;
        const bx = cardX + cardW - bw - 10;
        G.box(ctx, bx, cy - 8, bw, 20, 10, '#FFD447', 1.9, ink);
        G.drawIcon(ctx, 'star', bx + 12, cy + 2, 15, '#FFFDF5');
        G.txt(ctx, badgeTxt, bx + bw / 2 + 8, cy + 2.5, 8.8, '#3A2108', 'center', false, 900);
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
      iconSize: 24,
      iconGap: 8,
      label: 'AMBIL SEMUA (IKLAN)',
      size: 14.5,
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
      icon: 'swap',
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
      icon: settings.bgm !== false ? 'music' : 'soundOff',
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
        if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm('menu');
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

      // Gold & Gems Rewards Panel
      G.box(ctx, px + 24, py + 116, pw - 48, 66, 12, '#EFE0B8', 2.2, ink);
      const rMid = W / 2;

      G.drawIcon(ctx, 'coin', rMid - 72, py + 149, 26);
      G.outlined(ctx, '+' + fmt(B.rewardGold || 0), rMid - 28, py + 149, 18, '#FFE078', 3.4, ink);

      ctx.strokeStyle = 'rgba(94,66,41,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(rMid + 14, py + 128); ctx.lineTo(rMid + 14, py + 170); ctx.stroke();

      G.drawIcon(ctx, 'gem', rMid + 42, py + 149, 24);
      G.outlined(ctx, '+' + fmt(B.rewardGems || 0), rMid + 84, py + 149, 18, '#FF9CE3', 3.4, ink);

      // KLAIM x2 (IKLAN)
      G.drawTactileBtn(ctx, px + 24, py + 200, pw - 48, 52, {
        style: 'gold',
        icon: 'video',
        label: 'KLAIM x2 EMAS (IKLAN)',
        size: 14,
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

      if (!B.revived) {
        G.drawTactileBtn(ctx, px + 24, by, pw - 48, 54, {
          style: 'blue',
          icon: 'video',
          label: 'BANGKIT +55% HP (IKLAN)',
          size: 14,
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

    // Suppress FX banners whenever B.state !== 'battle' or paused so banners never bleed over modals
    const fxObj = FX();
    if ((modalOpen || B.state !== 'battle') && fxObj && Array.isArray(fxObj.banners)) {
      fxObj.banners.length = 0;
    }

    // Subtle screen shake offset from SummonFX
    const sh = (typeof FX().getShakeOffset === 'function') ? FX().getShakeOffset() : { x: 0, y: 0 };
    ctx.save();
    if (sh.x || sh.y) ctx.translate(sh.x, sh.y);
    drawBattleground(ctx, B, st);
    ctx.restore();

    // HUD & Clash Royale Command Dock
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
    drawUltimateOrb,
    drawDraftModal,
    drawPauseModal,
    drawEndModal,
    drawCastleCracks,
    drawStarCrown,
    drawBossTelegraph
  };
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));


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
    gfx.drawIcon(ctx, 'coin', 24, cy, 21);
    gfx.txt(ctx, st.fmt(st.S.gold), 38, cy + 0.5, 13, '#FFE078', 'left', true, 900);

    // Gem pill
    gfx.box(ctx, 99, cy - 13, 64, 26, 13, '#3E2513', 2, st.INK);
    gfx.drawIcon(ctx, 'gem', 113, cy, 20);
    gfx.txt(ctx, st.fmt(st.S.gems), 126, cy + 0.5, 13, '#FFB8EC', 'left', true, 900);

    // Center-right title (compact so it never collides with pills or gear)
    gfx.outlined(ctx, title, 262, cy + 0.5, 14.5, '#FFF7E0', 3.4, st.INK, 'center');

    // Settings gear button (top-right safe corner, warm #5E3D24 inner wood fill + 22px icon)
    gfx.drawTactileBtn(ctx, W - 44, cy - 16, 34, 30, {
      style: 'wood',
      r: 9,
      lip: 3,
      id: 'hub_settings_btn',
      cb: () => {
        unlockAudio();
        playSfx('click');
        st.RT.settingsOpen = true;
      }
    });
    gfx.box(ctx, W - 41, cy - 13, 28, 24, 6.5, '#5E3D24', 0);
    gfx.drawIcon(ctx, 'gear', W - 27, cy - 1, 22, '#FFF5DC');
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

    // Clash Royale-style center-Perang layout (index 2 = exact center)
    const tabs = [
      { id: 'shop',   label: 'Toko',    icon: 'gift',   active: curScreen === 'shop' || curScreen === 'perks', badge: isDailyClaimable() || canAffordAnyGemItem(), isCenter: false },
      { id: 'roster', label: 'Pasukan', icon: 'sword',  active: curScreen === 'roster', badge: canAffordAnyUnit(), isCenter: false },
      { id: 'menu',   label: 'Perang',  icon: 'castle', active: curScreen === 'menu',   badge: false, isCenter: true },
      { id: 'castle', label: 'Upgrade', icon: 'crown',  active: curScreen === 'castle', badge: canAffordAnyUpgrade(), isCenter: false },
      { id: 'codex',  label: 'Kodeks',  icon: 'book',   active: curScreen === 'codex',  badge: false, isCenter: false }
    ];

    // Slightly wider heroic center slot for Perang
    const sideW = W / 5.18;
    const centerW = W - sideW * 4;
    let curX = 0;

    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      const slotW = tab.isCenter ? centerW : sideW;
      const tx = curX;
      const cx = tx + slotW / 2;
      curX += slotW;

      if (tab.isCenter) {
        // Heroic raised Clash Royale center crest pill (always raised -6px above bar edge)
        const crestH = 66;
        const crestY = navY - 6;
        if (tab.active) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,212,82,0.55)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          gfx.rpath(ctx, tx + 2, crestY - 1, slotW - 4, crestH + 2, 14);
          ctx.stroke();
          ctx.restore();
          gfx.box(ctx, tx + 3, crestY, slotW - 6, crestH, 13, '#9A5F2E', 2.8, st.INK);
          gfx.box(ctx, tx + 8, crestY + 4, slotW - 16, 4.5, 2.2, '#FFD452', 0);
          gfx.drawIcon(ctx, tab.icon, cx, navY + 18, 34);
          gfx.outlined(ctx, tab.label, cx, navY + 46, 11.4, '#FFE27D', 3.0, st.INK, 'center');
        } else {
          gfx.box(ctx, tx + 4, crestY, slotW - 8, crestH, 13, '#663E20', 2.6, st.INK);
          gfx.box(ctx, tx + 9, crestY + 4, slotW - 18, 3.5, 1.8, '#C9963A', 0);
          gfx.drawIcon(ctx, tab.icon, cx, navY + 19, 34);
          gfx.outlined(ctx, tab.label, cx, navY + 47, 10.8, '#F6E9C9', 2.4, st.INK, 'center');
        }
      } else if (tab.active) {
        // Raised carved oak + gold arch active side tab
        gfx.box(ctx, tx + 3, navY - 6, slotW - 6, 64, 12, '#8F5B31', 2.6, st.INK);
        gfx.box(ctx, tx + 8, navY - 2, slotW - 16, 4, 2, '#FFD452', 0);
        gfx.drawIcon(ctx, tab.icon, cx, navY + 19, 28);
        gfx.outlined(ctx, tab.label, cx, navY + 45, 10.6, '#FFE27D', 2.8, st.INK, 'center');
      } else {
        gfx.drawIcon(ctx, tab.icon, cx, navY + 21, 28, '#DFCFAF');
        gfx.txt(ctx, tab.label, cx, navY + 47, 10.2, '#EEDEC0', 'center', true, 800);
      }

      if (tab.badge) {
        drawRedDot(ctx, cx + 16, navY + (tab.active ? 5 : 8), 5.5);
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
    gfx.drawIcon(ctx, syn.icon || 'star', x + 9, y + h / 2, Math.max(12, h - 1), syn.col);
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
    gfx.drawIcon(ctx, 'sword', rx + 8, hdrY + 60, 18);
    gfx.txt(ctx, 'x' + st.globalPow().toFixed(2), rx + 21, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    gfx.drawIcon(ctx, 'shield', rx + 82, hdrY + 60, 18);
    gfx.txt(ctx, st.fmt(st.castleMaxHp()) + ' HP', rx + 95, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    gfx.drawIcon(ctx, 'star', rx + 186, hdrY + 60, 18);
    gfx.txt(ctx, totalStars + '/15', rx + 199, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    // Quick battle button
    gfx.drawTactileBtn(ctx, rx, hdrY + 74, innerW - 130, 30, {
      style: 'green',
      icon: 'play',
      iconSize: 18,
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
        title: 'Regen Eliksir',
        icon: 'elixir',
        accent: '#A64CE8',
        cur: (st.elixirRateBase ? st.elixirRateBase() : st.manaRateBase()).toFixed(2) + '/d',
        nxt: ((st.elixirRateBase ? st.elixirRateBase() : st.manaRateBase()) + 0.14).toFixed(2) + '/d'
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
      gfx.drawIcon(ctx, it.icon, padX + 34, cy + cardH / 2, 28);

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
      iconSize: 22,
      label: 'PETI EMAS +' + st.fmt(adReward),
      sub: 'Iklan',
      size: 13,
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

  // ===================== 2. Pasukan & Deck Builder Screen =====================
  function rarityKeyOf(rarityIdx) {
    if (rarityIdx === 3) return 'legendary';
    if (rarityIdx === 2) return 'epic';
    if (rarityIdx === 1) return 'rare';
    return 'common';
  }

  function drawRoster(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const S = st.S;
    const allies = data.ALLIES || [];
    const byId = data.ALLIES_BY_ID || {};
    const deck = (typeof st.sanitizeDeck === 'function')
      ? st.sanitizeDeck(S.deck)
      : (Array.isArray(S.deck) ? S.deck.slice(0, 6) : []);
    const selectedId = (st.RT && st.RT.selectedDeckId && deck.indexOf(st.RT.selectedDeckId) !== -1)
      ? st.RT.selectedDeckId
      : null;

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'PASUKAN & DEK');

    const padX = 12;
    const innerW = W - padX * 2;

    // ---- Top Section: DEK PERTEMPURAN Oak Tray ----
    const trayY = contentTop;
    const trayH = 114;
    gfx.drawWoodPanel(ctx, padX, trayY, innerW, trayH, 14, { rivets: true, shadowY: 3 });
    gfx.drawParchmentCard(ctx, padX + 7, trayY + 28, innerW - 14, trayH - 36, 9, {
      notches: false,
      shadow: false,
      lw: 1.8
    });

    // Tray Header: Title + Rata-rata Eliksir + Count Badge
    gfx.drawIcon(ctx, 'swap', padX + 18, trayY + 15, 18, '#FFE078');
    gfx.outlined(ctx, 'DEK PERTEMPURAN', padX + 30, trayY + 15.5, 11.2, '#FFE078', 2.8, st.INK, 'left');

    const avgVal = (typeof st.avgElixir === 'function') ? st.avgElixir(deck) : 0;
    const avgW = 104;
    const avgX = padX + innerW - avgW - 50;
    gfx.box(ctx, avgX, trayY + 5.5, avgW, 19, 9.5, '#3E2513', 1.6, st.INK);
    gfx.drawIcon(ctx, 'elixir', avgX + 11, trayY + 15, 18, '#D26BFF');
    gfx.txt(ctx, 'Eliksir: ' + avgVal.toFixed(1), avgX + 20, trayY + 15.5, 9.2, '#F4C6FF', 'left', false, 900);

    const cntX = padX + innerW - 44;
    gfx.box(ctx, cntX, trayY + 5.5, 36, 19, 9.5, deck.length >= 4 ? '#257A36' : '#8F201A', 1.6, st.INK);
    gfx.txt(ctx, deck.length + '/6', cntX + 18, trayY + 15.5, 9.5, '#FFFDF5', 'center', false, 900);

    // 6 Active Deck Slots rendered with GFX.drawClashCard
    const slotCount = 6;
    const slotAreaX = padX + 12;
    const slotAreaW = innerW - 24;
    const slotGap = 5;
    const slotW = Math.floor((slotAreaW - slotGap * (slotCount - 1)) / slotCount);
    const slotH = 70;
    const slotY = trayY + 32;

    for (let s = 0; s < slotCount; s++) {
      const sx = slotAreaX + s * (slotW + slotGap);
      const uid = deck[s];
      const u = uid ? (byId[uid] || allies.find((a) => a.id === uid)) : null;

      if (u) {
        const isSel = selectedId === u.id;
        const lv = (S.units && S.units[u.id]) || 1;
        const star = (S.unitStars && S.unitStars[u.id]) || 1;
        const img = st.RT.IMG && st.RT.IMG[u.img];

        gfx.drawClashCard(ctx, sx, slotY, slotW, slotH, {
          compact: true,
          key: u.img,
          img: img,
          cost: u.cost || 3,
          rarity: rarityKeyOf(u.rarity),
          nativeDir: u.nativeDir || 'right',
          facing: 'right',
          level: lv,
          star: star,
          ready: true,
          selected: isSel,
          id: 'deck_slot_' + s,
          cb: () => {
            unlockAudio();
            const fx = FX();
            if (selectedId && selectedId !== u.id) {
              // Move/swap selected unit into slot s
              const fromIdx = deck.indexOf(selectedId);
              if (fromIdx !== -1 && typeof st.moveDeckUnit === 'function') {
                const step = s > fromIdx ? 1 : -1;
                let cur = fromIdx;
                while (cur !== s) {
                  st.moveDeckUnit(selectedId, step);
                  cur += step;
                }
                playSfx('summon_rare');
                if (fx) {
                  fx.burst(sx + slotW / 2, slotY + slotH / 2, '#FFE066', 10, 80);
                  fx.toast('Urutan dek diubah!', '#FFE078');
                }
              }
              st.RT.selectedDeckId = null;
            } else if (selectedId === u.id) {
              // Tap same selected card again -> remove if > 4 cards
              if (deck.length > 4 && typeof st.toggleDeckUnit === 'function' && st.toggleDeckUnit(u.id)) {
                playSfx('click');
                if (fx) fx.toast(u.name + ' dilepas dari dek', '#E9D3A3');
              } else {
                playSfx('click');
                if (fx) fx.toast('Minimal 4 kartu wajib di dek!', '#FF8A80');
              }
              st.RT.selectedDeckId = null;
            } else {
              playSfx('click');
              st.RT.selectedDeckId = u.id;
            }
          }
        });

        // Selected highlight ring + reorder indicator
        if (isSel) {
          ctx.save();
          ctx.strokeStyle = '#F5B222';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          gfx.rpath(ctx, sx - 1.5, slotY - 1.5, slotW + 3, slotH + 3, 9);
          ctx.stroke();
          ctx.restore();

          // Quick left/right arrow nudge buttons under selected card
          if (s > 0) {
            gfx.drawTactileBtn(ctx, sx - 2, slotY + slotH - 19, 22, 19, {
              style: 'gold', icon: 'arrowL', iconSize: 14, r: 5, lip: 2,
              id: 'deck_move_l_' + u.id,
              cb: () => {
                unlockAudio();
                if (typeof st.moveDeckUnit === 'function' && st.moveDeckUnit(u.id, -1)) {
                  playSfx('summon_rare');
                }
              }
            });
          }
          if (s < deck.length - 1) {
            gfx.drawTactileBtn(ctx, sx + slotW - 20, slotY + slotH - 19, 22, 19, {
              style: 'gold', icon: 'arrowR', iconSize: 14, r: 5, lip: 2,
              id: 'deck_move_r_' + u.id,
              cb: () => {
                unlockAudio();
                if (typeof st.moveDeckUnit === 'function' && st.moveDeckUnit(u.id, 1)) {
                  playSfx('summon_rare');
                }
              }
            });
          }
        }
      } else {
        // Empty deck slot socket
        gfx.box(ctx, sx, slotY, slotW, slotH, 8, 'rgba(62,37,19,0.16)', 1.5, 'rgba(107,68,38,0.45)');
        gfx.txt(ctx, '+', sx + slotW / 2, slotY + slotH / 2 - 4, 18, 'rgba(107,68,38,0.55)', 'center', false, 900);
        gfx.txt(ctx, 'KOSONG', sx + slotW / 2, slotY + slotH / 2 + 12, 6.8, '#786048', 'center', false, 800);
      }
    }

    // ---- Bottom Section: 2x3 Collection Grid ----
    const gridTop = trayY + trayH + 9;
    const colGap = 10;
    const rowGap = 8;
    const cardW = (innerW - colGap) / 2;
    const bottomLimit = activeLipY - 12;
    const availH = bottomLimit - gridTop;
    const cardH = Math.max(132, Math.min(152, Math.floor((availH - rowGap * 2) / 3)));

    for (let i = 0; i < allies.length; i++) {
      const u = allies[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = padX + col * (cardW + colGap);
      const y = gridTop + row * (cardH + rowGap);
      const rar = data.RARITY[u.rarity] || data.RARITY[0];
      const lv = (S.units && S.units[u.id]) || 1;
      const star = (S.unitStars && S.unitStars[u.id]) || 1;
      const cost = st.unitUpCost(u);
      const canBuy = S.gold >= cost;
      const pow = st.unitPow(u, star);
      const hpVal = Math.round(u.hp * pow);
      const atkVal = Math.round(u.dmg * pow);
      const inDeck = deck.indexOf(u.id) !== -1;

      gfx.drawParchmentCard(ctx, x, y, cardW, cardH, 11, {
        accent: inDeck ? rar.col : '#8A7B68',
        accentW: inDeck ? 2.4 : 1.8,
        tint: rar.col,
        tintH: 4,
        sheen: u.rarity >= 3,
        notches: false,
        shadowY: 3
      });

      // Top-left Elixir crystal cost pill
      gfx.box(ctx, x + 7, y + 7, 36, 18, 9, '#3B2514', 1.5, st.INK);
      gfx.drawIcon(ctx, 'elixir', x + 17, y + 16, 18, '#D26BFF');
      gfx.outlined(ctx, String(u.cost || 3), x + 31, y + 16.5, 10.5, '#FFFFFF', 2.4, st.INK, 'center');

      // Top-right Rarity pill
      gfx.box(ctx, x + cardW - 56, y + 8, 49, 15, 7, rar.col, 1.3, st.INK);
      gfx.txt(ctx, rar.name, x + cardW - 31.5, y + 15.8, 7.6, '#FFFDF5', 'center', false, 900);

      // Left sprite frame with pedestal halo for Epic/Mythic
      const sx = x + 37;
      const spriteBaseY = y + Math.min(92, cardH - 46);
      if (u.rarity >= 2) {
        const glowCol = u.rarity >= 3 ? 'rgba(245,178,34,0.40)' : 'rgba(150,84,232,0.32)';
        const rg = ctx.createRadialGradient(sx, spriteBaseY - 22, 3, sx, spriteBaseY - 22, 30);
        rg.addColorStop(0, glowCol);
        rg.addColorStop(1, 'rgba(245,178,34,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(sx, spriteBaseY - 22, 30, 0, Math.PI * 2);
        ctx.fill();
      } else {
        gfx.circ(ctx, sx, spriteBaseY - 2, 18, 'rgba(107,68,38,0.12)', 0);
      }
      const img = st.RT.IMG && st.RT.IMG[u.img];
      gfx.drawSprite(ctx, img, sx, spriteBaseY, Math.min(54, cardH * 0.38), false, 1, {
        key: u.img,
        nativeDir: u.nativeDir || 'right',
        facing: 'right',
        star: star
      });

      // Right info column: Name, Level, Synergy, HP & ATK
      const infoX = x + 70;
      gfx.txt(ctx, u.name, infoX, y + 36, 10.6, st.INK, 'left', false, 900);
      gfx.txt(ctx, 'Lv.' + lv, infoX, y + 51, 9.4, '#6B4426', 'left', false, 900);
      drawSynergyBadge(ctx, u.synergy, infoX + 34, y + 43.5, 48, 14);

      // HP & ATK with icons
      gfx.drawIcon(ctx, 'shield', infoX + 6, y + 68, 15, '#257A36');
      gfx.txt(ctx, st.fmt(hpVal), infoX + 15, y + 68.5, 9.5, '#3E2513', 'left', false, 800);
      gfx.drawIcon(ctx, 'sword', infoX + 52, y + 68, 15, '#DC443A');
      gfx.txt(ctx, st.fmt(atkVal), infoX + 61, y + 68.5, 9.5, '#3E2513', 'left', false, 800);

      // Bottom action row: Toggle Deck pill + Coin Upgrade button
      const btnY = y + cardH - 35;
      const btnH = 28;
      const deckBtnW = 72;
      const upBtnW = cardW - deckBtnW - 20;

      gfx.drawTactileBtn(ctx, x + 7, btnY, deckBtnW, btnH, {
        style: inDeck ? 'green' : 'gold',
        icon: inDeck ? 'check' : 'swap',
        iconSize: 15,
        label: inDeck ? 'LEPAS' : 'PASANG',
        size: 8.6,
        r: 7,
        lip: 3,
        id: 'roster_deck_' + u.id,
        cb: () => {
          unlockAudio();
          const fx = FX();
          if (typeof st.toggleDeckUnit === 'function') {
            const ok = st.toggleDeckUnit(u.id);
            if (ok) {
              const nowIn = (st.S.deck || []).indexOf(u.id) !== -1;
              playSfx(nowIn ? 'summon_rare' : 'click');
              if (st.RT.selectedDeckId === u.id) st.RT.selectedDeckId = null;
              if (fx) fx.toast(nowIn ? (u.name + ' masuk dek!') : (u.name + ' dilepas'), nowIn ? '#86E89B' : '#FFE078');
            } else {
              playSfx('click');
              if (fx) fx.toast(inDeck ? 'Minimal 4 kartu di dek!' : 'Maksimal 6 kartu di dek!', '#FF8A80');
            }
          }
        }
      });

      gfx.drawTactileBtn(ctx, x + 7 + deckBtnW + 6, btnY, upBtnW, btnH, {
        style: canBuy ? 'gold' : 'gray',
        icon: 'coin',
        iconSize: 16,
        label: st.fmt(cost),
        size: 10.5,
        r: 7,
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
            fx.burst(sx, spriteBaseY - 20, rar.col, 14, 95);
            fx.floatTxt(sx, spriteBaseY - 36, 'Lv.' + S.units[u.id] + '!', '#FFE066', 13, true);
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
      iconSize: 18,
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
      iconSize: 18,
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
        gfx.drawIcon(ctx, 'lock', x + cardW - 16, y + 17, 14, '#F6E9C9');

        gfx.outlined(ctx, '???', x + cardW / 2, spriteBaseY + 14, 15, '#E9D3A3', 3.2, st.INK);
        gfx.txt(ctx, 'Belum Ditemukan', x + cardW / 2, spriteBaseY + 32, 9.5, '#786048', 'center', false, 800);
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
        gfx.drawIcon(ctx, 'book', padX + 26, my + mh / 2, 24);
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
      msg = 'Regen Eliksir Lv.' + S.upgrades[k] + '!';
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
    const perkPanelH = 118;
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
      gfx.drawIcon(ctx, it.icon || 'gift', medX, medY, 30);

      // 'TERPOPULER' mini ribbon badge on Peti Mitos
      if (isPopular) {
        gfx.box(ctx, x + cardW / 2 - 42, y - 7, 84, 16, 8, '#DC443A', 1.8, st.INK);
        gfx.txt(ctx, 'TERPOPULER', x + cardW / 2, y + 1.3, 8.2, '#FFE078', 'center', false, 900);
      }

      const cleanDesc = String(it.desc || '').replace(/^Langsung dapat\s+/i, '');
      gfx.txt(ctx, it.name, medX, y + Math.floor(cardH * 0.52), 12.6, st.INK, 'center', false, 900);
      drawWrappedText(ctx, cleanDesc, medX, y + Math.floor(cardH * 0.63), cardW - 18, 12, 2, 9.2, '#5E4124', 'center', 700);

      gfx.drawTactileBtn(ctx, x + 12, y + cardH - 39, cardW - 24, 30, {
        style: canBuy ? (it.color || 'gold') : 'gray',
        icon: 'gem',
        iconSize: 18,
        label: String(it.cost),
        size: 12.5,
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
    gfx.drawIcon(ctx, 'tiktok', px + 11, perkY + 29, 24);
    gfx.outlined(ctx, 'BONUS TIKTOK', px + 28, perkY + 29.5, 13.5, '#F5B222', 3, st.INK, 'left');

    // Revisit Status Badge
    const revisitActive = !!(plat && plat._revisitGrantedScenes && Object.keys(plat._revisitGrantedScenes).length > 0);
    const badgeW = 114;
    gfx.box(ctx, px + pw - badgeW, perkY + 19, badgeW, 20, 10, revisitActive ? '#43B85A' : '#6B4426', 1.6, st.INK);
    gfx.drawIcon(ctx, revisitActive ? 'check' : 'star', px + pw - badgeW + 11, perkY + 29, 15, '#FFE078');
    gfx.txt(ctx, revisitActive ? 'Revisit Aktif!' : 'Bonus Kunjungan', px + pw - badgeW + 22, perkY + 29.5, 8.8, '#FFFDF5', 'left', false, 800);

    // Share buttons row
    const sBtnW = (pw - 10) / 2;
    gfx.drawTactileBtn(ctx, px, perkY + 52, sBtnW, 44, {
      style: 'cyan',
      icon: 'share',
      iconSize: 20,
      label: 'Bagikan',
      size: 12.5,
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

    gfx.drawTactileBtn(ctx, px + sBtnW + 10, perkY + 52, sBtnW, 44, {
      style: 'purple',
      icon: 'tiktok',
      iconSize: 20,
      label: 'TikTok Story',
      size: 12.5,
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

  function _unlockAudioAndBgm() {
    const A = Audio();
    if (typeof A.unlock === 'function') A.unlock();
    const s = State().S;
    if (!s || !s.settings || s.settings.bgm !== false) {
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
        const r = rt();
        const sc = r && r.screen;
        if (!sc || sc === 'menu' || sc === 'castle' || sc === 'roster' || sc === 'codex' || sc === 'shop' || sc === 'perks') {
          g.SummonAudio.playBgm('menu');
        } else if (sc === 'battle' && r.B && r.B.state === 'battle') {
          const curWave = r.B.waves && r.B.waves[Math.max(0, r.B.waveIdx - 1)];
          const isBoss = !!(curWave && curWave.isBoss) || !!(r.B.bossRef && r.B.bossRef.hp > 0 && !r.B.bossRef.dead);
          g.SummonAudio.playBgm(isBoss ? 'boss' : 'battle');
        }
      } else if (typeof A.startBgm === 'function') {
        A.startBgm();
      }
    }
  }

  // ===================== Input Dispatch =====================
  function handleDown(pt) {
    _unlockAudioAndBgm();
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

    Plat().bindTouch(view, W(), H(), {
      onDown: handleDown,
      onMove: handleMove,
      onUp: handleUp,
      onGestureUnlock: _unlockAudioAndBgm
    });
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
        Plat().loadImage(k, assets[k])
          .then((img) => {
            r.IMG[k] = img || null;
          })
          .catch(() => {
            r.IMG[k] = null;
          })
          .then(() => {
            loaded++;
            _loadingPct = keys.length ? loaded / keys.length : 1;
            drawLoad();
          })
      )
    ).then(() => {
      if (Combat().initMenuDiorama) Combat().initMenuDiorama();
      r.screen = 'menu';
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm('menu');
      else if (Audio().startBgm) Audio().startBgm();
      _lastTs = 0;
      const raf = g.requestAnimationFrame || ((fn) => setTimeout(() => fn(Date.now()), 16));
      raf(tick);
    });
  }

  // ===================== Debug Hook for Automated Verification =====================
  const debugApi = {
    getState() { return { S: State().S, RT: rt() }; },
    getBattle() { return rt() ? rt().B : null; },
    getHand() {
      const b = rt() ? rt().B : null;
      return b && Array.isArray(b.hand) ? b.hand.slice() : [];
    },
    getDeck() {
      const s = State().S;
      return s && Array.isArray(s.deck) ? s.deck.slice() : [];
    },
    playCard(slotIdx, targetY) {
      return Combat().playCard ? Combat().playCard(slotIdx, targetY) : false;
    },
    setElixir(n) {
      const b = rt() ? rt().B : null;
      if (!b) return null;
      const maxE = State().ELIXIR_MAX || 10;
      b.elixir = Math.max(0, Math.min(maxE, Number(n) || 0));
      return b.elixir;
    },
    getAudioStatus() {
      return Audio().getStatus ? Audio().getStatus() : {};
    },
    playBgm(track) {
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm(track);
    },
    startNextWave() {
      if (Combat().startNextWave) Combat().startNextWave();
    },
    toggleDeckUnit(id) {
      return State().toggleDeckUnit ? State().toggleDeckUnit(id) : null;
    },
    setScreen(sc) {
      const r = rt();
      const fx = FX();
      if (fx && Array.isArray(fx.banners)) fx.banners.length = 0;
      r.screen = sc;
      r.settingsOpen = false;
      r.dailyOpen = false;
      r.paused = false;
      if (sc === 'menu' || sc === 'castle' || sc === 'roster' || sc === 'codex' || sc === 'shop' || sc === 'perks') {
        if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm('menu');
      }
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
  g._debug = debugApi;
  g.__SUMMON_DEBUG__ = debugApi;

  g.SummonEngine = { startGame, requestAd };
})(typeof globalThis !== 'undefined' ? globalThis : window);


// TikTok Mini Games Native Runtime Startup
globalThis.SummonEngine.startGame();
