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
