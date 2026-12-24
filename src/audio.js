/* =========================================================================
   SUMMON CLASH — Triple-Backend MP3 Audio Engine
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

  const BGM_SRC = 'assets/audio/bgm_adventure.mp3';
  const BGM_VOL_WEB = 0.36;
  const BGM_VOL_TT = 0.38;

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

    _bgmEl: null,
    _pools: {},
    _poolIdx: {},

    _bgmWanted: true, // Default ON so first tap immediately starts BGM when settings.bgm is true
    _bgmPlaying: false,
    _lastPlay: {},
    _hidden: false,
    _unlocked: false,
    _lastError: null,
    _preloadStarted: false,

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

    _bgmVol() {
      return _isTikTok() ? BGM_VOL_TT : BGM_VOL_WEB;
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

        const bgmGain = ac.createGain();
        bgmGain.gain.value = this._bgmVol();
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

    _decodeUrl(key, src) {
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
          if (key === '__bgm__' && this._unlocked && this._bgmWanted && !this._hidden && this._getSettings().bgm && !this._bgmPlaying) {
            this._startBgmWebAudio();
          }
          return buf;
        })
        .catch((e) => {
          delete this._loading[key];
          this._recordError(`decode_${key}`, e);
          // On BGM fetch failure (e.g. CORS / file://), gracefully fall back to HTMLAudioElement
          if (key === '__bgm__' && _hasHtmlAudio()) {
            this._decodeFailed = true;
            this._backend = 'htmlaudio';
            if (this._unlocked && this._bgmWanted && !this._hidden && this._getSettings().bgm) {
              this._playBgmFallbackEl();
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
      this._decodeUrl('__bgm__', BGM_SRC);
      const keys = Object.keys(SFX_DEF);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        this._decodeUrl(k, SFX_DEF[k].src);
      }
    },

    _startBgmWebAudio() {
      const ac = this._ac;
      const buf = this._buffers.__bgm__;
      if (!ac || !buf || !this._bgmGain) return;
      this._stopBgmWebAudio();
      try {
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(this._bgmGain);
        this._bgmGain.gain.value = this._getSettings().bgm && !this._hidden ? this._bgmVol() : 0;
        src.start(0);
        this._bgmSrcNode = src;
        this._bgmPlaying = true;
      } catch (e) {
        this._bgmPlaying = false;
        this._recordError('bgm_webaudio_start', e);
      }
    },

    _stopBgmWebAudio() {
      if (this._bgmSrcNode) {
        try { this._bgmSrcNode.stop(0); } catch (e) {}
        try { this._bgmSrcNode.disconnect(); } catch (e) {}
        this._bgmSrcNode = null;
      }
      this._bgmPlaying = false;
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

    _ensureFallbackBgm() {
      if (this._bgmEl) return this._bgmEl;
      this._bgmEl = this._createFallbackCtx(BGM_SRC, true, this._bgmVol());
      return this._bgmEl;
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

    _playBgmFallbackEl() {
      if (!this._unlocked || this._hidden || !this._getSettings().bgm) return;
      const bgm = this._ensureFallbackBgm();
      if (!bgm || !bgm.el) return;
      try {
        bgm.el.volume = this._bgmVol();
        bgm.el.loop = true;
        const p = bgm.el.play();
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

    _pauseBgmFallbackEl() {
      if (!this._bgmEl || !this._bgmEl.el) {
        this._bgmPlaying = false;
        return;
      }
      try {
        if (typeof this._bgmEl.el.pause === 'function') this._bgmEl.el.pause();
      } catch (e) {
        this._recordError('bgm_html_pause', e);
      }
      this._bgmPlaying = false;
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
            if (this._buffers.__bgm__) this._startBgmWebAudio();
          }
          return;
        }
      }

      // TikTok or HTMLAudioElement fallback
      this._ensureFallbackBgm();
      this.syncSettings();
      if (this._bgmWanted && !this._hidden && this._getSettings().bgm && !this._bgmPlaying) {
        this._playBgmFallbackEl();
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
        this._pauseBgmFallbackEl();
      } else {
        this.syncSettings();
      }
    },

    syncSettings() {
      const st = this._getSettings();
      const backend = this._selectBackend();

      if (backend === 'webaudio') {
        if (this._bgmGain) {
          this._bgmGain.gain.value = (st.bgm && !this._hidden && this._bgmWanted) ? this._bgmVol() : 0;
        }
        if (this._sfxGain) {
          this._sfxGain.gain.value = (st.sfx && !this._hidden) ? 1.0 : 0;
        }
        if (!st.bgm || !this._bgmWanted || this._hidden) {
          this._stopBgmWebAudio();
        } else if (this._unlocked && !this._bgmPlaying && this._buffers.__bgm__) {
          this._startBgmWebAudio();
        }
        return;
      }

      if (this._hidden || !st.bgm || !this._bgmWanted) {
        this._pauseBgmFallbackEl();
      } else if (this._unlocked && !this._bgmPlaying) {
        this._playBgmFallbackEl();
      } else if (this._bgmEl && this._bgmEl.el) {
        try { this._bgmEl.el.volume = this._bgmVol(); } catch (e) {}
      }
    },

    startBgm() {
      this._bgmWanted = true;
      if (!this._unlocked || this._hidden || !this._getSettings().bgm) return;
      const backend = this._selectBackend();
      if (backend === 'webaudio') {
        this._resumeWebAudioSync();
        if (!this._buffers.__bgm__) {
          this._decodeUrl('__bgm__', BGM_SRC);
        } else if (!this._bgmPlaying) {
          this._startBgmWebAudio();
        }
      } else if (!this._bgmPlaying) {
        this._playBgmFallbackEl();
      }
    },

    stopBgm() {
      this._bgmWanted = false;
      if (this._selectBackend() === 'webaudio') this._stopBgmWebAudio();
      else this._pauseBgmFallbackEl();
    },

    play(name, opt) {
      if (!this._unlocked || this._hidden) return;
      if (!this._getSettings().sfx) return;

      const def = SFX_DEF[name];
      if (!def) return;
      if (!this._throttle(name, def.throttle)) return;

      const volScale = opt && typeof opt.vol === 'number' ? opt.vol : 1;
      const vol = _clamp01(def.vol * volScale);
      const pitch = opt && typeof opt.pitch === 'number' ? opt.pitch : 1;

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
        acState: this._ac ? this._ac.state : null,
        decodedCount: Object.keys(this._buffers).length,
        settings: this._getSettings(),
        lastError: this._lastError
      };
    }
  };

  g.SummonAudio = AudioEngine;
})(typeof globalThis !== 'undefined' ? globalThis : window);
