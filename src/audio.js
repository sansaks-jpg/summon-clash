/* =========================================================================
   SUMMON CLASH — Procedural WebAudio Synthesizer & Pentatonic BGM
   Pure WebAudio API (Zero DOM, TikTok Mini Games & Browser Safe)
   Global: SummonAudio
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  // Pentatonic C-major/A-minor storybook adventure scale (Hz)
  const PENTA = [
    261.63, // C4
    293.66, // D4
    329.63, // E4
    392.00, // G4
    440.00, // A4
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.00  // A5
  ];

  // Warm medieval tavern / meadow adventure melody pattern (index into PENTA, -1 = rest)
  const MELODY = [
    5, -1, 4, 5,  7, -1, 6, 5,
    4, -1, 3, 4,  5, -1, -1, -1,
    6, -1, 5, 6,  8, -1, 7, 5,
    4, -1, 5, 3,  2, -1, -1, -1,
    5, -1, 7, 8,  9, -1, 8, 7,
    6, -1, 7, 5,  4, -1, 5, -1,
    3, -1, 4, 5,  6, -1, 5, 3,
    4, -1, 2, 0,  0, -1, -1, -1
  ];
  const BASS = [
    0, -1, -1, -1, 3, -1, -1, -1,
    4, -1, -1, -1, 0, -1, -1, -1,
    1, -1, -1, -1, 3, -1, -1, -1,
    4, -1, -1, -1, 0, -1, -1, -1
  ];

  const AudioEngine = {
    _ac: null,
    _master: null,
    _sfxGain: null,
    _bgmGain: null,
    _noiseBuf: null,
    _hidden: false,
    _bgmOn: false,
    _bgmTimer: null,
    _bgmStep: 0,
    _bgmNextTime: 0,
    _lastPlay: {},
    _unlocked: false,

    _getSettings() {
      const st = g.SummonState && g.SummonState.S && g.SummonState.S.settings;
      return {
        sfx: st ? st.sfx !== false : true,
        bgm: st ? st.bgm !== false : true
      };
    },

    _ensureContext() {
      if (this._ac) return this._ac;
      let ac = null;
      try {
        const plat = g.SummonPlatform;
        if (plat && typeof plat.getAudioContext === 'function') {
          ac = plat.getAudioContext();
        } else if (plat && typeof plat.initAudio === 'function' && plat._ac) {
          ac = plat._ac;
        }
        if (!ac) {
          const Ctor = g.AudioContext || g.webkitAudioContext;
          if (Ctor) ac = new Ctor();
        }
      } catch (e) {
        return null;
      }
      if (!ac) return null;

      this._ac = ac;
      try {
        const master = ac.createGain();
        master.gain.value = 0.85;
        if (typeof ac.createDynamicsCompressor === 'function') {
          const comp = ac.createDynamicsCompressor();
          comp.threshold.value = -14;
          comp.knee.value = 24;
          comp.ratio.value = 6;
          comp.attack.value = 0.005;
          comp.release.value = 0.12;
          master.connect(comp);
          comp.connect(ac.destination);
        } else {
          master.connect(ac.destination);
        }
        const sfxGain = ac.createGain();
        sfxGain.gain.value = 1;
        sfxGain.connect(master);

        const bgmGain = ac.createGain();
        bgmGain.gain.value = 0.36;
        bgmGain.connect(master);

        this._master = master;
        this._sfxGain = sfxGain;
        this._bgmGain = bgmGain;
        this._buildNoiseBuffer();
      } catch (e) {
        // Minimal fallback if graph nodes are restricted
      }
      return this._ac;
    },

    _buildNoiseBuffer() {
      const ac = this._ac;
      if (!ac || this._noiseBuf || typeof ac.createBuffer !== 'function') return;
      try {
        const len = Math.floor(ac.sampleRate * 0.45);
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this._noiseBuf = buf;
      } catch (e) {}
    },

    _canSfx() {
      if (this._hidden) return false;
      return this._getSettings().sfx;
    },

    _canBgm() {
      if (this._hidden) return false;
      return this._getSettings().bgm;
    },

    _tone(freq, dur, opts = {}) {
      const ac = this._ac;
      if (!ac) return;
      try {
        const dest = opts.dest || this._sfxGain || ac.destination;
        const t0 = ac.currentTime + (opts.delay || 0);
        const atk = Math.max(0.002, opts.attack || 0.006);
        const vol = opts.vol !== undefined ? opts.vol : 0.12;
        const endFreq = opts.endFreq;

        const osc = ac.createOscillator();
        const gn = ac.createGain();
        osc.type = opts.type || 'triangle';
        osc.frequency.setValueAtTime(Math.max(30, freq), t0);
        if (endFreq && endFreq > 0) {
          if (opts.linear) osc.frequency.linearRampToValueAtTime(endFreq, t0 + dur);
          else osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
        }

        gn.gain.setValueAtTime(0.0001, t0);
        gn.gain.linearRampToValueAtTime(vol, t0 + atk);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(atk + 0.01, dur));

        if (opts.filterFreq && typeof ac.createBiquadFilter === 'function') {
          const flt = ac.createBiquadFilter();
          flt.type = opts.filterType || 'lowpass';
          flt.frequency.setValueAtTime(opts.filterFreq, t0);
          osc.connect(flt);
          flt.connect(gn);
        } else {
          osc.connect(gn);
        }
        gn.connect(dest);
        osc.start(t0);
        osc.stop(t0 + dur + 0.04);
      } catch (e) {}
    },

    _noise(dur, opts = {}) {
      const ac = this._ac;
      if (!ac || !this._noiseBuf) return;
      try {
        const dest = opts.dest || this._sfxGain || ac.destination;
        const t0 = ac.currentTime + (opts.delay || 0);
        const src = ac.createBufferSource();
        src.buffer = this._noiseBuf;

        const flt = ac.createBiquadFilter();
        flt.type = opts.filterType || 'bandpass';
        flt.frequency.setValueAtTime(opts.freq || 1200, t0);
        if (opts.endFreq) {
          flt.frequency.exponentialRampToValueAtTime(Math.max(80, opts.endFreq), t0 + dur);
        }
        if (opts.Q) flt.Q.setValueAtTime(opts.Q, t0);

        const gn = ac.createGain();
        const vol = opts.vol !== undefined ? opts.vol : 0.08;
        gn.gain.setValueAtTime(0.0001, t0);
        gn.gain.linearRampToValueAtTime(vol, t0 + 0.005);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        src.connect(flt);
        flt.connect(gn);
        gn.connect(dest);
        src.start(t0);
        src.stop(t0 + dur + 0.03);
      } catch (e) {}
    },

    _throttle(name, minMs) {
      const now = Date.now();
      const prev = this._lastPlay[name] || 0;
      if (now - prev < minMs) return false;
      this._lastPlay[name] = now;
      return true;
    },

    // ===================== Lifecycle & Control =====================
    unlock() {
      const ac = this._ensureContext();
      if (!ac) return;
      this._unlocked = true;
      if (!this._hidden && ac.state === 'suspended' && typeof ac.resume === 'function') {
        try {
          const p = ac.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (e) {}
      }
      this.syncSettings();
      if (this._canBgm() && !this._bgmOn) {
        this.startBgm();
      }
    },

    setHidden(hidden) {
      this._hidden = !!hidden;
      const ac = this._ac;
      if (this._hidden) {
        this._clearBgmTimer();
        if (ac && ac.state === 'running' && typeof ac.suspend === 'function') {
          try { ac.suspend(); } catch (e) {}
        }
      } else {
        if (ac && ac.state === 'suspended' && this._unlocked && typeof ac.resume === 'function') {
          try {
            const p = ac.resume();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (e) {}
        }
        this.syncSettings();
        if (this._bgmOn && this._canBgm()) {
          this._scheduleBgmLoop();
        }
      }
    },

    syncSettings() {
      const st = this._getSettings();
      const ac = this._ac;
      if (ac && this._sfxGain) {
        try {
          this._sfxGain.gain.setTargetAtTime(st.sfx && !this._hidden ? 1 : 0, ac.currentTime, 0.02);
        } catch (e) {
          this._sfxGain.gain.value = st.sfx && !this._hidden ? 1 : 0;
        }
      }
      if (ac && this._bgmGain) {
        try {
          this._bgmGain.gain.setTargetAtTime(st.bgm && !this._hidden ? 0.36 : 0, ac.currentTime, 0.05);
        } catch (e) {
          this._bgmGain.gain.value = st.bgm && !this._hidden ? 0.36 : 0;
        }
      }
      if (!st.bgm) {
        this._clearBgmTimer();
      } else if (this._bgmOn && !this._hidden && this._unlocked) {
        this._scheduleBgmLoop();
      }
    },

    // ===================== Procedural Pentatonic BGM =====================
    _clearBgmTimer() {
      if (this._bgmTimer) {
        clearInterval(this._bgmTimer);
        this._bgmTimer = null;
      }
    },

    _scheduleBgmLoop() {
      if (this._bgmTimer || !this._ac || this._hidden || !this._canBgm()) return;
      const stepDur = 0.24; // ~125 BPM eighth notes, breezy & light
      this._bgmNextTime = Math.max(this._ac.currentTime + 0.04, this._bgmNextTime || 0);

      const tick = () => {
        if (this._hidden || !this._bgmOn || !this._canBgm() || !this._ac) {
          this._clearBgmTimer();
          return;
        }
        if (this._ac.state !== 'running') return;

        const now = this._ac.currentTime;
        // Guard against huge tab-switch catch-up bursts
        if (this._bgmNextTime < now - 0.5) {
          this._bgmNextTime = now + 0.04;
        }
        while (this._bgmNextTime < now + 0.16) {
          const delay = Math.max(0, this._bgmNextTime - now);
          const mIdx = MELODY[this._bgmStep % MELODY.length];
          const bIdx = BASS[this._bgmStep % BASS.length];

          if (mIdx >= 0) {
            const f = PENTA[mIdx];
            // Soft plucked harp / marimba voice (fundamental + quiet octave shimmer)
            this._tone(f, 0.28, {
              type: 'triangle',
              vol: 0.052,
              delay,
              attack: 0.008,
              filterFreq: 1900,
              dest: this._bgmGain
            });
            this._tone(f * 2, 0.12, {
              type: 'sine',
              vol: 0.014,
              delay,
              attack: 0.004,
              dest: this._bgmGain
            });
          }
          if (bIdx >= 0) {
            // Warm soft bass pluck one octave below
            this._tone(PENTA[bIdx] * 0.5, 0.55, {
              type: 'sine',
              vol: 0.06,
              delay,
              attack: 0.015,
              dest: this._bgmGain
            });
          }
          this._bgmStep = (this._bgmStep + 1) % MELODY.length;
          this._bgmNextTime += stepDur;
        }
      };

      this._bgmTimer = setInterval(tick, 60);
      tick();
    },

    startBgm() {
      this._bgmOn = true;
      const ac = this._ensureContext();
      if (!ac || this._hidden || !this._canBgm()) return;
      if (this._unlocked) {
        this._scheduleBgmLoop();
      }
    },

    stopBgm() {
      this._bgmOn = false;
      this._clearBgmTimer();
    },

    // ===================== Tactile SFX Bank =====================
    play(name, opt = {}) {
      if (!this._canSfx()) return;
      const ac = this._ensureContext();
      if (!ac) return;
      if (ac.state === 'suspended' && typeof ac.resume === 'function') {
        try { ac.resume(); } catch (e) {}
      }

      const p = opt.pitch || 1;
      const v = opt.vol !== undefined ? opt.vol : 1;

      switch (name) {
        case 'click':
          // Crisp carved-wood tap
          this._tone(520 * p, 0.055, { type: 'triangle', endFreq: 280 * p, vol: 0.11 * v, filterFreq: 1800 });
          this._noise(0.025, { freq: 2400, Q: 2.2, vol: 0.04 * v });
          break;

        case 'card':
          // Parchment card snap/flip
          this._noise(0.065, { freq: 2600, endFreq: 900, Q: 1.5, vol: 0.08 * v });
          this._tone(340 * p, 0.06, { type: 'triangle', endFreq: 520 * p, vol: 0.07 * v, delay: 0.015 });
          break;

        case 'summon_common':
          // Wooden pop + warm puff
          this._tone(210 * p, 0.09, { type: 'triangle', endFreq: 340 * p, vol: 0.13 * v });
          this._tone(420 * p, 0.11, { type: 'sine', endFreq: 560 * p, vol: 0.08 * v, delay: 0.03 });
          this._noise(0.06, { freq: 900, endFreq: 400, vol: 0.05 * v });
          break;

        case 'summon_rare':
          // Emerald chime chord
          this._tone(392 * p, 0.18, { type: 'triangle', vol: 0.12 * v });
          this._tone(493.88 * p, 0.22, { type: 'triangle', vol: 0.11 * v, delay: 0.045 });
          this._tone(587.33 * p, 0.28, { type: 'sine', vol: 0.12 * v, delay: 0.09 });
          this._tone(783.99 * p, 0.3, { type: 'sine', vol: 0.07 * v, delay: 0.12 });
          break;

        case 'summon_epic':
          // Violet rising swell + crystalline chime + soft bass pop
          this._tone(130 * p, 0.24, { type: 'triangle', endFreq: 65, vol: 0.18 * v });
          this._tone(329.63 * p, 0.26, { type: 'sawtooth', endFreq: 659.25 * p, vol: 0.055 * v, filterFreq: 1600 });
          this._tone(523.25 * p, 0.25, { type: 'triangle', vol: 0.11 * v, delay: 0.08 });
          this._tone(659.25 * p, 0.28, { type: 'triangle', vol: 0.11 * v, delay: 0.13 });
          this._tone(987.77 * p, 0.38, { type: 'sine', vol: 0.09 * v, delay: 0.18 });
          break;

        case 'summon_mythic':
          // Dramatic golden fanfare + sub boom + harp shimmer
          this._tone(98, 0.45, { type: 'sine', endFreq: 48, vol: 0.22 * v });
          this._noise(0.18, { freq: 1400, endFreq: 4200, filterType: 'bandpass', vol: 0.07 * v });
          [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            this._tone(f * p, 0.42 + idx * 0.05, {
              type: idx < 3 ? 'triangle' : 'sine',
              vol: (idx === 6 ? 0.12 : 0.09) * v,
              delay: idx * 0.045,
              filterFreq: 2600
            });
          });
          // Soft brass horn fifth
          this._tone(392 * p, 0.55, { type: 'sawtooth', vol: 0.045 * v, delay: 0.18, attack: 0.05, filterFreq: 1200 });
          this._tone(523.25 * p, 0.65, { type: 'sawtooth', vol: 0.05 * v, delay: 0.24, attack: 0.05, filterFreq: 1400 });
          break;

        case 'hit':
          if (!this._throttle('hit', 45)) return;
          this._tone((160 + Math.random() * 40) * p, 0.07, { type: 'triangle', endFreq: 68, vol: 0.12 * v });
          this._noise(0.045, { freq: 700 + Math.random() * 300, Q: 1.4, vol: 0.06 * v });
          break;

        case 'crit':
          if (!this._throttle('crit', 55)) return;
          this._tone(140, 0.12, { type: 'triangle', endFreq: 52, vol: 0.17 * v });
          this._tone(880 * p, 0.09, { type: 'triangle', endFreq: 440, vol: 0.11 * v });
          this._tone(1320 * p, 0.12, { type: 'sine', vol: 0.06 * v, delay: 0.02 });
          this._noise(0.06, { freq: 2200, endFreq: 800, Q: 2, vol: 0.08 * v });
          break;

        case 'slash':
          if (!this._throttle('slash', 60)) return;
          this._noise(0.09, { freq: 2800, endFreq: 650, filterType: 'bandpass', Q: 1.8, vol: 0.085 * v });
          this._tone(620 * p, 0.07, { type: 'sine', endFreq: 210, vol: 0.05 * v });
          break;

        case 'arrow':
          if (!this._throttle('arrow', 65)) return;
          this._tone((680 + Math.random() * 90) * p, 0.065, { type: 'triangle', endFreq: 240, vol: 0.065 * v });
          this._noise(0.04, { freq: 3200, endFreq: 1800, vol: 0.03 * v });
          break;

        case 'fire':
          if (!this._throttle('fire', 75)) return;
          this._noise(0.18, { freq: 420, endFreq: 1100, filterType: 'lowpass', Q: 1.2, vol: 0.11 * v });
          this._tone(150 * p, 0.16, { type: 'sawtooth', endFreq: 80, vol: 0.045 * v, filterFreq: 550 });
          break;

        case 'ice':
          if (!this._throttle('ice', 75)) return;
          this._tone(1174.66 * p, 0.16, { type: 'sine', endFreq: 1567.98 * p, vol: 0.075 * v });
          this._tone(1760 * p, 0.14, { type: 'triangle', vol: 0.045 * v, delay: 0.035 });
          this._noise(0.08, { freq: 4500, filterType: 'highpass', vol: 0.03 * v });
          break;

        case 'coin':
          if (!this._throttle('coin', 40)) return;
          {
            const r = 0.96 + Math.random() * 0.12;
            this._tone(987.77 * r * p, 0.07, { type: 'sine', vol: 0.085 * v });
            this._tone(1318.51 * r * p, 0.16, { type: 'sine', vol: 0.085 * v, delay: 0.05 });
          }
          break;

        case 'gem':
          this._tone(1046.5 * p, 0.16, { type: 'sine', vol: 0.09 * v });
          this._tone(1318.51 * p, 0.2, { type: 'sine', vol: 0.09 * v, delay: 0.05 });
          this._tone(1567.98 * p, 0.28, { type: 'triangle', vol: 0.08 * v, delay: 0.1 });
          break;

        case 'altar':
          // Stone resonance + rising magical fifths
          this._tone(196 * p, 0.26, { type: 'triangle', endFreq: 293.66 * p, vol: 0.14 * v });
          this._tone(392 * p, 0.28, { type: 'sine', vol: 0.11 * v, delay: 0.06 });
          this._tone(587.33 * p, 0.34, { type: 'sine', vol: 0.11 * v, delay: 0.12 });
          this._tone(783.99 * p, 0.38, { type: 'triangle', vol: 0.08 * v, delay: 0.18 });
          break;

        case 'evolve':
          // Heroic star merge burst
          this._tone(130.81, 0.28, { type: 'triangle', endFreq: 261.63, vol: 0.16 * v });
          [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            this._tone(f * p, 0.32, { type: 'triangle', vol: 0.1 * v, delay: 0.04 + idx * 0.055 });
          });
          this._noise(0.14, { freq: 2600, endFreq: 5200, filterType: 'bandpass', vol: 0.06 * v, delay: 0.08 });
          break;

        case 'fever':
          // Crystal horn wave + electric rush
          this._tone(110, 0.36, { type: 'sawtooth', endFreq: 220, vol: 0.075 * v, filterFreq: 900 });
          this._noise(0.28, { freq: 600, endFreq: 3200, filterType: 'bandpass', Q: 1.3, vol: 0.095 * v });
          [440, 554.37, 659.25, 880].forEach((f, idx) => {
            this._tone(f * p, 0.35, { type: 'triangle', vol: 0.09 * v, delay: idx * 0.04 });
          });
          break;

        case 'boss':
          // Ominous low war-horn + rumble
          this._tone(82.41 * p, 0.65, { type: 'sawtooth', endFreq: 73.42 * p, vol: 0.11 * v, attack: 0.08, filterFreq: 380 });
          this._tone(123.47 * p, 0.6, { type: 'sawtooth', endFreq: 110 * p, vol: 0.075 * v, attack: 0.1, filterFreq: 480 });
          this._noise(0.45, { freq: 180, endFreq: 90, filterType: 'lowpass', vol: 0.11 * v });
          break;

        case 'victory':
          // Triumphant 4-note storybook major fanfare
          [
            [523.25, 0.00, 0.18],
            [659.25, 0.13, 0.18],
            [783.99, 0.26, 0.18],
            [1046.5, 0.40, 0.55]
          ].forEach(([f, d, dur]) => {
            this._tone(f * p, dur, { type: 'triangle', vol: 0.13 * v, delay: d });
            this._tone(f * 0.5 * p, dur, { type: 'sine', vol: 0.07 * v, delay: d });
          });
          this._tone(783.99 * p, 0.55, { type: 'sine', vol: 0.08 * v, delay: 0.40 });
          break;

        case 'defeat':
          // Gentle descending minor lament
          [
            [392.00, 0.00, 0.26],
            [349.23, 0.20, 0.26],
            [311.13, 0.40, 0.30],
            [261.63, 0.62, 0.55]
          ].forEach(([f, d, dur]) => {
            this._tone(f * p, dur, { type: 'triangle', vol: 0.11 * v, delay: d, filterFreq: 1100 });
          });
          break;

        default:
          this._tone(440 * p, 0.08, { type: 'triangle', vol: 0.08 * v });
          break;
      }
    }
  };

  g.SummonAudio = AudioEngine;
})(typeof globalThis !== 'undefined' ? globalThis : window);
