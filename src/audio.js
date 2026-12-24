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
