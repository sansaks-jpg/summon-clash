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


/* =========================================================================
   SUMMON CLASH — Game Data (Units, Enemies, Altar Luck, Roguelike Cards, Stages)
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
    { id: 'common', name: 'UMUM',   col: '#3b9be8', dark: '#2168a8', light: '#87c9ff' },
    { id: 'rare',   name: 'LANGKA', col: '#2fb866', dark: '#1c7d42', light: '#7ae8a4' },
    { id: 'epic',   name: 'EPIK',   col: '#9654e8', dark: '#5e2ca3', light: '#caa1ff' },
    { id: 'mythic', name: 'MITOS',  col: '#f5a618', dark: '#b36b00', light: '#ffe07d' }
  ];

  // 6 Distinct Ally Units (all real illustrated PNG sprites!)
  const ALLIES = [
    {
      id: 'cat', img: 'ally_cat', name: 'Ksatria Kucing', role: 'Petarung Gesit',
      rarity: 0, hp: 46, dmg: 10, range: 26, spd: 52, cd: 0.85, size: 54, proj: null
    },
    {
      id: 'owl', img: 'ally_owl', name: 'Pemanah Hantu', role: 'Penembak Cepat',
      rarity: 0, hp: 32, dmg: 13, range: 132, spd: 44, cd: 1.0, size: 54, proj: 'arrow'
    },
    {
      id: 'fox', img: 'ally_fox', name: 'Rubah Es', role: 'Penyihir Slow',
      rarity: 1, hp: 48, dmg: 17, range: 126, spd: 44, cd: 1.2, size: 56, proj: 'ice', splash: 42, slow: 1.8
    },
    {
      id: 'golem', img: 'ally_golem', name: 'Golem Lumut', role: 'Tank Dorong',
      rarity: 1, hp: 145, dmg: 18, range: 28, spd: 34, cd: 1.25, size: 68, proj: null, knock: 14
    },
    {
      id: 'dragon', img: 'ally_dragon', name: 'Naga Api', role: 'Semburan Area',
      rarity: 2, hp: 135, dmg: 38, range: 112, spd: 48, cd: 1.15, size: 70, proj: 'fire', splash: 54
    },
    {
      id: 'lion', img: 'ally_lion', name: 'Raja Singa', role: 'Pahlawan Mitos',
      rarity: 3, hp: 310, dmg: 68, range: 36, spd: 46, cd: 0.92, size: 80, proj: null, splash: 62, knock: 18
    }
  ];

  // 4 Distinct Enemy Types
  const ENEMIES = {
    goblin: { img: 'enemy_goblin', name: 'Goblin',     hp: 58,  dmg: 12, range: 24,  spd: 50, cd: 0.92, size: 50, gold: 5,  proj: null },
    skel:   { img: 'enemy_skel',   name: 'Pemanah Tulang', hp: 44, dmg: 16, range: 126, spd: 42, cd: 1.1, size: 54, gold: 8,  proj: 'dark' },
    orc:    { img: 'enemy_orc',    name: 'Orc Baja',   hp: 195, dmg: 28, range: 28,  spd: 36, cd: 1.1, size: 68, gold: 15, proj: null },
    boss:   { img: 'enemy_boss',   name: 'Raja Iblis', hp: 780, dmg: 52, range: 36,  spd: 30, cd: 1.05, size: 88, gold: 60, proj: null, splash: 48, boss: true }
  };

  // Altar Level (in-run upgrade) -> [Common%, Rare%, Epic%, Mythic%] + upgrade cost
  const ALTAR_TIERS = [
    { lv: 1, cost: 8,  odds: [68, 25, 6,  1] },
    { lv: 2, cost: 13, odds: [48, 34, 14, 4] },
    { lv: 3, cost: 19, odds: [30, 36, 24, 10] },
    { lv: 4, cost: 26, odds: [16, 32, 33, 19] },
    { lv: 5, cost: 0,  odds: [6,  24, 40, 30] }
  ];

  // 9 Roguelike Wave Draft Cards (pick 1 of 3 after each wave, or Ad to take ALL 3!)
  const ROGUE_CARDS = [
    { id: 'twin',   name: 'Summon Kembar', desc: '+25% peluang keluar 2 pasukan',  rarity: 2, apply: (b) => { b.buff.twin += 0.25; } },
    { id: 'atk',    name: 'Tebasan Api',   desc: '+35% Serangan semua pasukan',    rarity: 1, apply: (b) => { b.buff.atk += 0.35; } },
    { id: 'hp',     name: 'Baja Kristal',  desc: '+40% HP semua pasukan',          rarity: 1, apply: (b) => { b.buff.hp += 0.40; } },
    { id: 'luck',   name: 'Hoki Dewa',     desc: '+12% peluang Epik & Mitos',      rarity: 2, apply: (b) => { b.buff.luck += 12; } },
    { id: 'mana',   name: 'Mata Air Mana', desc: '+30% kecepatan isi Mana',        rarity: 1, apply: (b) => { b.buff.mana += 0.30; } },
    { id: 'frost',  name: 'Aura Beku',     desc: 'Musuh 30% lebih lambat',         rarity: 0, apply: (b) => { b.buff.slow = Math.min(0.55, b.buff.slow + 0.30); } },
    { id: 'crit',   name: 'Pukulan Kritis',desc: '+16% peluang Crit (Damage x2)',  rarity: 1, apply: (b) => { b.buff.crit += 0.16; } },
    { id: 'heal',   name: 'Perisai Kastil',desc: 'Pulihkan 40% HP Kastil',         rarity: 0, apply: (b) => { b.pHp = Math.min(b.pMax, b.pHp + b.pMax * 0.40); } },
    { id: 'greed',  name: 'Hujan Emas',    desc: '+45% Emas dari semua musuh',     rarity: 0, apply: (b) => { b.buff.gold += 0.45; } }
  ];

  // 5 Stages with escalating waves + Boss wave
  const STAGES = [
    { name: 'Jembatan Zamrud',  eHp: 1400, mul: 1.32, reward: 85,  gems: 15 },
    { name: 'Lembah Goblin',    eHp: 2800, mul: 2.35, reward: 185, gems: 20 },
    { name: 'Benteng Tengkorak',eHp: 5600, mul: 4.1,  reward: 390, gems: 25 },
    { name: 'Gerbang Orc',      eHp: 11200,mul: 7.0,  reward: 840, gems: 35 },
    { name: 'Takhta Iblis',     eHp: 22000,mul: 11.5, reward: 1700,gems: 50 }
  ];

  function getStageWaves(stageIdx) {
    const m = STAGES[stageIdx].mul;
    return [
      { id: 1, enemies: ['goblin', 'goblin', 'goblin', 'skel'], gap: 1.25, mul: m },
      { id: 2, enemies: ['goblin', 'skel', 'goblin', 'orc', 'skel', 'goblin'], gap: 1.05, mul: m },
      { id: 3, enemies: ['orc', 'goblin', 'skel', 'orc', 'skel', 'goblin', 'orc'], gap: 0.9, mul: m },
      { id: 4, enemies: ['orc', 'skel', 'orc', 'orc', 'skel', 'orc', 'skel', 'goblin'], gap: 0.8, mul: m },
      { id: 5, enemies: ['boss', 'orc', 'orc', 'skel', 'orc', 'skel', 'goblin', 'goblin'], gap: 0.72, mul: m, isBoss: true }
    ];
  }

  g.SummonData = { ASSETS, RARITY, ALLIES, ENEMIES, ALTAR_TIERS, ROGUE_CARDS, STAGES, getStageWaves };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* =========================================================================
   SUMMON CLASH — Core Game Engine (Pure Canvas 2D, Zero DOM/CSS)
   Compatible with BOTH TikTok Mini Games Native Runtime & Browser Preview
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;
  const Plat = g.SummonPlatform;
  const Data = g.SummonData;

  const W = 405, H = 740;
  const INK = '#211914';
  const FONT = '"Trebuchet MS","Nunito","Segoe UI",system-ui,-apple-system,sans-serif';

  // Warm Storybook Palette (Zero dark-dashboard slop!)
  const PAL = {
    wood:    '#4a3222',
    woodD:   '#2e1e14',
    woodL:   '#6b4831',
    parch:   '#f7f0e1',
    parchD:  '#e8dcc4',
    card:    '#fffdf8',
    text:    '#291f18',
    mute:    '#786656',
    blue:    ['#2694e8', '#1560a3', '#6ec4ff'],
    green:   ['#32b85c', '#1c7d3b', '#75e396'],
    gold:    ['#f5b222', '#b87606', '#ffe078'],
    red:     ['#e84a38', '#a32418', '#ff8778'],
    purple:  ['#8c52e8', '#5828a8', '#c29cff'],
    gray:    ['#80766d', '#574f48', '#a69b91']
  };

  // ===================== Persistent Save =====================
  const SKEY = 'summonClash_save_v1';
  function freshSave() {
    return {
      gold: 0, gems: 10, stage: 0, maxStage: 0,
      up: { mana: 0, luck: 0, atk: 0, hp: 0 },
      unitLv: { cat: 1, owl: 1, fox: 1, golem: 1, dragon: 1, lion: 1 },
      runs: 0, wins: 0, speedRuns: 0, last: Date.now()
    };
  }
  let S = freshSave();
  const saved = Plat.readStorage(SKEY);
  if (saved && saved.up) {
    S = Object.assign(freshSave(), saved);
    S.up = Object.assign({ mana: 0, luck: 0, atk: 0, hp: 0 }, saved.up || {});
    S.unitLv = Object.assign({ cat: 1, owl: 1, fox: 1, golem: 1, dragon: 1, lion: 1 }, saved.unitLv || {});
  }
  function save() { S.last = Date.now(); Plat.writeStorage(SKEY, S); }

  // Economy & Stat Formulas
  const manaRateBase = () => 0.72 + S.up.mana * 0.15;
  const luckBonus    = () => S.up.luck * 3;
  const globalPow    = () => 1 + S.up.atk * 0.18;
  const castleMaxHp  = () => Math.round(130 + S.up.hp * 60 + S.stage * 90);
  const upCost = (k) => {
    const base = { mana: 24, luck: 32, atk: 28, hp: 22 }[k];
    return Math.round(base * Math.pow(1.42, S.up[k]));
  };
  const unitUpCost = (u) => {
    const lv = S.unitLv[u.id] || 1;
    const rarMul = [1, 1.5, 2.4, 4.0][u.rarity];
    return Math.round(30 * rarMul * Math.pow(1.48, lv - 1));
  };
  const unitPow = (u) => Math.pow(1.16, (S.unitLv[u.id] || 1) - 1) * globalPow();

  // ===================== Global Runtime State =====================
  let view, ctx;
  const IMG = {};
  let assetsReady = false;
  let screen = 'battle'; // 'battle' | 'castle' | 'roster'
  let T = 0, btns = [], fx = [], floats = [], toast = null, shake = 0;
  let adSim = null, paused = false, hidden = false, welcome = null;
  let holdSummon = false, holdTimer = 0;
  let B = null; // active battle state

  const LANE_Y = 342;
  const P_CASTLE_X = 42, E_CASTLE_X = 363;

  // ===================== Canvas 2D Drawing Primitives =====================
  function rpath(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function box(x, y, w, h, r, fill, lw = 2.4, stroke = INK) {
    ctx.beginPath(); rpath(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function circ(x, y, r, fill, lw = 2.2, stroke = INK) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function poly(pts, fill, lw = 2.2) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
  }
  function txt(t, x, y, size, col, align = 'center', shadow = false, weight = 800) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillText(t, x, y + 1.6); }
    ctx.fillStyle = col; ctx.fillText(t, x, y);
  }
  function txtW(t, size, weight = 800) { ctx.font = `${weight} ${size}px ${FONT}`; return ctx.measureText(t).width; }
  function outlined(t, x, y, size, col, lw = 4) {
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.strokeText(t, x, y);
    ctx.fillStyle = col; ctx.fillText(t, x, y);
  }

  // Crisp Vector Icons (zero emoji!)
  function icoCoin(x, y, r = 9) {
    circ(x, y, r, '#ffbe26', 2);
    circ(x, y, r * 0.65, '#ffe078', 0);
    const s = r * 0.1;
    poly([x - 4 * s, y + 2.5 * s, x - 4.5 * s, y - 2 * s, x - 1.8 * s, y, x, y - 3.2 * s, x + 1.8 * s, y, x + 4.5 * s, y - 2 * s, x + 4 * s, y + 2.5 * s], '#a86800', 0);
  }
  function icoMana(x, y, r = 9) {
    poly([x, y - r, x + r * 0.72, y - r * 0.1, x, y + r, x - r * 0.72, y - r * 0.1], '#2eb8ff', 2);
    poly([x, y - r * 0.6, x + r * 0.35, y - r * 0.1, x, y + r * 0.45, x - r * 0.35, y - r * 0.1], '#a6e4ff', 0);
  }
  function icoVideo(x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    box(-9.5, -6, 13.5, 12, 2.5, '#fff', 1.8);
    poly([4.5, -2.5, 10, -5.8, 10, 5.8, 4.5, 2.5], '#fff', 1.8);
    poly([-4.5, -3, -4.5, 3, 1, 0], '#2694e8', 0);
    ctx.restore();
  }
  function icoBolt(x, y, s = 1) {
    poly([x + 2 * s, y - 9 * s, x - 5 * s, y + 1.5 * s, x - 0.5 * s, y + 1.5 * s, x - 2 * s, y + 9 * s, x + 5 * s, y - 1.5 * s, x + 0.5 * s, y - 1.5 * s], '#ffe066', 1.8);
  }
  function icoClover(x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    circ(-4, -3.5, 4.5, '#38c764', 1.8); circ(4, -3.5, 4.5, '#38c764', 1.8);
    circ(-4, 3.5, 4.5, '#38c764', 1.8); circ(4, 3.5, 4.5, '#38c764', 1.8);
    circ(0, 0, 2.2, '#9bf0b3', 0);
    ctx.restore();
  }
  function icoSword(x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(7, -8); ctx.moveTo(7, 7); ctx.lineTo(-7, -8); ctx.stroke();
    ctx.strokeStyle = '#dce3ec'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(7, -8); ctx.moveTo(7, 7); ctx.lineTo(-7, -8); ctx.stroke();
    ctx.restore();
  }
  function icoCrown(x, y, s = 1) {
    poly([x - 8 * s, y + 5 * s, x - 9 * s, y - 4 * s, x - 4 * s, y + 0.5 * s, x, y - 7 * s, x + 4 * s, y + 0.5 * s, x + 9 * s, y - 4 * s, x + 8 * s, y + 5 * s], '#ffbe26', 2);
  }
  function icoCastleSmall(x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    box(-8, -5, 16, 13, 2, '#d6c8b0', 2);
    box(-9, -9, 5, 5, 1, '#e8dcc4', 1.6); box(-2.5, -9, 5, 5, 1, '#e8dcc4', 1.6); box(4, -9, 5, 5, 1, '#e8dcc4', 1.6);
    box(-3, 1, 6, 7, 2, '#5c3c24', 1.5);
    ctx.restore();
  }
  function icoPause(x, y) {
    box(x - 6, y - 8, 4.5, 16, 1.5, '#fff', 1.8);
    box(x + 2, y - 8, 4.5, 16, 1.5, '#fff', 1.8);
  }

  function row(cx, cy, items, size, col = '#fff') {
    let total = 0; const gap = 7;
    items.forEach((it, k) => { it._w = it.t !== undefined ? txtW(it.t, size) : it.w; total += it._w + (k ? gap : 0); });
    let x = cx - total / 2;
    items.forEach((it) => {
      if (it.t !== undefined) txt(it.t, x, cy + 0.5, size, it.c || col, 'left', true);
      else it.i(x + it._w / 2, cy);
      x += it._w + gap;
    });
  }
  function btn(x, y, w, h, colorKey, items, cb, opt = {}) {
    const [fill, edge, hi] = PAL[opt.off ? 'gray' : colorKey];
    const p = opt.pulse ? 1 + Math.sin(T * 5.2) * 0.032 : 1;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2); ctx.scale(p, p); ctx.translate(-(x + w / 2), -(y + h / 2));
    box(x, y + 4.5, w, h, opt.r || 11, edge, 2.4);
    box(x, y, w, h, opt.r || 11, fill, 2.4);
    box(x + 5, y + 3.5, w - 10, 4.5, 2, hi, 0);
    row(x + w / 2, y + h / 2 + (opt.sub ? -6 : 0), items, opt.size || 15);
    if (opt.sub) txt(opt.sub, x + w / 2, y + h - 9, 10, 'rgba(255,255,255,.92)', 'center', false, 800);
    ctx.restore();
    if (cb && !opt.disabled) btns.push({ x, y, w, h: h + 5, cb, isSummon: !!opt.isSummon });
  }
  const I = {
    coin:   (r = 8) => ({ i: (x, y) => icoCoin(x, y, r), w: r * 2 + 2 }),
    mana:   (r = 8) => ({ i: (x, y) => icoMana(x, y, r), w: r * 1.8 + 2 }),
    video:  (s = 0.88) => ({ i: (x, y) => icoVideo(x, y, s), w: 22 * s }),
    bolt:   (s = 0.9) => ({ i: (x, y) => icoBolt(x, y, s), w: 13 * s }),
    crown:  (s = 0.9) => ({ i: (x, y) => icoCrown(x, y, s), w: 18 * s }),
    sword:  (s = 0.95) => ({ i: (x, y) => icoSword(x, y, s), w: 20 * s })
  };

  // ===================== Helpers & FX =====================
  const fmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toString();
  function toastMsg(t) { toast = { txt: t, t: 2.3 }; }
  function floatTxt(x, y, t, col = '#fff', size = 14) { floats.push({ x, y, t, col, size, life: 0.9 }); }
  function burst(x, y, col, n = 8, sp = 90) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, s = 22 + Math.random() * sp;
      fx.push({ type: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 28, g: 220, t: 0.38 + Math.random() * 0.22, col, r: 2.5 + Math.random() * 2.4 });
    }
  }
  function ring(x, y, maxR, col) { fx.push({ type: 'ring', x, y, r: 6, maxR, t: 0.3, max: 0.3, col }); }

  function requestAd(onReward) {
    Plat.setMuted(true);
    Plat.showRewardedAd(
      () => { Plat.setMuted(false); onReward(); },
      (msg) => { Plat.setMuted(false); toastMsg(msg); },
      (ok, cancel) => {
        // Browser simulation overlay
        adSim = { t: 3, max: 3, onOk: ok, onCancel: cancel };
      }
    );
  }

  // ===================== Battle Logic =====================
  function currentOdds() {
    const tier = Data.ALTAR_TIERS[Math.min(Data.ALTAR_TIERS.length - 1, B.altarLv - 1)];
    const bonus = luckBonus() + B.buff.luck;
    const o = tier.odds.slice();
    // Shift probability from Common into Rare/Epic/Mythic cleanly
    const shift = Math.min(o[0] - 4, bonus);
    if (shift > 0) {
      o[0] -= shift;
      o[1] += Math.round(shift * 0.35);
      o[2] += Math.round(shift * 0.40);
      o[3] += Math.max(1, shift - Math.round(shift * 0.35) - Math.round(shift * 0.40));
    }
    return o;
  }

  function rollAllyUnit(forceMythic = false) {
    if (forceMythic) return Data.ALLIES[5]; // Raja Singa Emas!
    const o = currentOdds();
    const r = Math.random() * (o[0] + o[1] + o[2] + o[3]);
    let rar = 0, acc = o[0];
    if (r >= acc) { acc += o[1]; rar = 1; }
    if (r >= acc) { acc += o[2]; rar = 2; }
    if (r >= acc) { rar = 3; }
    const pool = Data.ALLIES.filter(u => u.rarity === rar);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function spawnAlly(def) {
    const hp = def.hp * unitPow(def) * (1 + B.buff.hp);
    const y = LANE_Y + (Math.random() - 0.5) * 62;
    B.units.push({
      side: 1, def, x: P_CASTLE_X + 34, y,
      hp, max: hp, cd: 0.25, walk: Math.random() * 6, atkT: 0, hitT: 0, slowT: 0,
      spawnT: 0.28, stepPrev: 0, dying: 0
    });
    const rc = Data.RARITY[def.rarity];
    ring(P_CASTLE_X + 34, y, def.rarity >= 2 ? 54 : 28, rc.col);
    burst(P_CASTLE_X + 34, y - 10, rc.light, def.rarity >= 2 ? 14 : 6, 85);
    if (def.rarity >= 2) {
      fx.push({ type: 'pillar', x: P_CASTLE_X + 34, y, col: rc.col, t: 0.62, max: 0.62 });
      B.popBanner = { txt: (def.rarity === 3 ? 'MITOS! ' : 'EPIK! ') + def.name.toUpperCase(), col: rc.col, t: 1.6 };
      if (def.rarity === 3) { shake = 8; Plat.vibrateShort(); [523, 659, 784, 1046].forEach((f, i) => Plat.beep(f, 0.14, 'triangle', 0.06, i * 0.05)); }
      else Plat.beep(660, 0.12, 'triangle', 0.05);
    } else {
      Plat.beep(360 + def.rarity * 120, 0.06, 'triangle', 0.04);
    }
  }

  function doSummon() {
    if (!B || B.state !== 'battle' || B.mana < 4) return false;
    B.mana -= 4;
    B.summonBump = 0.16;
    const def = rollAllyUnit(false);
    spawnAlly(def);
    if (B.buff.twin > 0 && Math.random() < B.buff.twin) {
      spawnAlly(rollAllyUnit(false));
      floatTxt(P_CASTLE_X + 46, LANE_Y - 46, 'KEMBAR x2!', '#ffe078', 15);
    }
    return true;
  }

  function upgradeAltar() {
    if (!B || B.state !== 'battle' || B.altarLv >= Data.ALTAR_TIERS.length) return;
    const cost = Data.ALTAR_TIERS[B.altarLv - 1].cost;
    if (B.mana < cost) { toastMsg(`Butuh ${cost} Mana untuk naik Altar!`); return; }
    B.mana -= cost;
    B.altarLv++;
    ring(P_CASTLE_X + 10, LANE_Y - 10, 68, '#ffe078');
    burst(P_CASTLE_X + 10, LANE_Y - 24, '#ffe078', 14, 95);
    floatTxt(P_CASTLE_X + 40, LANE_Y - 68, `ALTAR Lv.${B.altarLv}!`, '#ffe078', 18);
    [440, 554, 659].forEach((f, i) => Plat.beep(f, 0.1, 'triangle', 0.05, i * 0.05));
  }

  function fireUltimate() {
    if (!B || B.state !== 'battle' || B.ult < 100) return;
    B.ult = 0; shake = 10; Plat.vibrateShort();
    const dmg = 58 * globalPow() * (1 + B.buff.atk) * Data.STAGES[S.stage].mul;
    B.units.forEach(u => {
      if (u.side === -1 && u.hp > 0) {
        fx.push({ type: 'bolt', x: u.x, y: u.y, t: 0.36, max: 0.36 });
        u.hp -= dmg; u.hitT = 0.18; u.slowT = Math.max(u.slowT, 2.0);
        burst(u.x, u.y - 14, '#ffe078', 8, 95);
      }
    });
    B.popBanner = { txt: 'BADAI PETIR!', col: '#ffe078', t: 1.3 };
    [220, 160, 110].forEach((f, i) => Plat.beep(f, 0.16, 'sawtooth', 0.055, i * 0.06));
  }

  function openRoguelikeDraft() {
    const pool = Data.ROGUE_CARDS.slice().sort(() => Math.random() - 0.5);
    B.draft = pool.slice(0, 3);
    B.draftT = 0;
    B.state = 'draft';
    Plat.beep(587, 0.1, 'triangle', 0.05); Plat.beep(880, 0.14, 'triangle', 0.05, 0.07);
  }

  function pickDraftCard(idx) {
    if (!B || !B.draft) return;
    if (idx === -1) {
      B.draft.forEach(c => c.apply(B));
      toastMsg('Semua 3 Buff Aktif!');
    } else {
      const c = B.draft[idx];
      c.apply(B);
      toastMsg(c.name + ' aktif!');
    }
    B.draft = null;
    B.state = 'battle';
    startNextWave();
  }

  function startNextWave() {
    if (B.waveIdx >= B.waves.length) return;
    const w = B.waves[B.waveIdx];
    B.waveIdx++;
    B.waveQueue = w.enemies.map(k => ({ key: k, mul: w.mul, gap: w.gap }));
    B.nextSpawn = 0.6;
    B.popBanner = { txt: w.isBoss ? 'BOSS: RAJA IBLIS!' : `GELOMBANG ${B.waveIdx} / 5`, col: w.isBoss ? '#ff5947' : '#ffe078', t: 1.7 };
    if (w.isBoss) { shake = 6; Plat.beep(125, 0.38, 'sawtooth', 0.065); }
  }

  function spawnEnemy(key, mul) {
    const def = Data.ENEMIES[key];
    const hp = def.hp * mul;
    const y = LANE_Y + (Math.random() - 0.5) * 60;
    B.units.push({
      side: -1, def, mul, x: E_CASTLE_X - 30, y,
      hp, max: hp, cd: 0.4, walk: Math.random() * 6, atkT: 0, hitT: 0, slowT: 0,
      spawnT: 0.25, stepPrev: 0, dying: 0
    });
    ring(E_CASTLE_X - 30, y, def.boss ? 56 : 24, '#c27dff');
  }

  function startBattle() {
    screen = 'battle'; paused = false; holdSummon = false;
    const st = Data.STAGES[S.stage];
    const amb = [];
    for (let i = 0; i < 12; i++) {
      amb.push({ x: Math.random() * W, y: 60 + Math.random() * 480, vx: 10 + Math.random() * 14, ph: Math.random() * 6.28, r: 2 + Math.random() * 2.2, col: i % 3 ? '#fff7cc' : '#b8ff9e' });
    }
    B = {
      t: 0, mana: 5.0, manaMax: 30, altarLv: 1,
      pHp: castleMaxHp(), pMax: castleMaxHp(), eHp: st.eHp, eMax: st.eHp,
      pFlash: 0, eFlash: 0, goldBump: 0,
      units: [], projs: [], coinsFx: [], amb,
      waves: Data.getStageWaves(S.stage), waveIdx: 0, waveQueue: [], nextSpawn: 1.2,
      endlessT: 0, wavePauseT: 0,
      buff: { atk: 0, hp: 0, mana: 0, luck: 0, twin: 0, slow: 0, crit: 0.08, gold: 0 },
      draft: null, draftT: 0, ult: 0, goldRun: 0, kills: 0,
      speedOn: S.speedRuns > 0, manaAdUsed: false, mythicAdUsed: false, revived: false,
      summonBump: 0, popBanner: null, state: 'battle', rewardGold: 0, rewardGems: 0
    };
    if (S.speedRuns > 0) { S.speedRuns--; save(); }
    startNextWave();
  }

  function finishBattle(win) {
    B.state = win ? 'win' : 'lose';
    S.runs++;
    const st = Data.STAGES[S.stage];
    B.rewardGold = Math.round((B.goldRun + (win ? st.reward : 10)) * (1 + B.buff.gold));
    B.rewardGems = win ? st.gems : 0;
    if (win) {
      S.wins++;
      if (S.stage === S.maxStage && S.maxStage < Data.STAGES.length - 1) S.maxStage++;
    }
    save();
    if (win) [523, 659, 784, 1046, 1318].forEach((f, i) => Plat.beep(f, 0.2, 'triangle', 0.065, i * 0.09));
    else [290, 220, 160].forEach((f, i) => Plat.beep(f, 0.24, 'sawtooth', 0.05, i * 0.1));
    Plat.vibrateShort();
  }

  function simBattle(dt) {
    B.t += dt;
    const mRate = manaRateBase() * (1 + B.buff.mana);
    if (B.mana < B.manaMax) B.mana = Math.min(B.manaMax, B.mana + mRate * dt);
    B.pFlash = Math.max(0, B.pFlash - dt); B.eFlash = Math.max(0, B.eFlash - dt);
    B.goldBump = Math.max(0, B.goldBump - dt);
    B.summonBump = Math.max(0, B.summonBump - dt);
    if (B.popBanner) { B.popBanner.t -= dt; if (B.popBanner.t <= 0) B.popBanner = null; }

    // Ambient sunlit valley sparkles/leaves
    for (const a of B.amb) {
      a.x += a.vx * dt; a.y += Math.sin(T * 2 + a.ph) * 8 * dt;
      if (a.x > W + 10) { a.x = -10; a.y = 60 + Math.random() * 480; }
    }
    // Flying gold coins arcing to counter
    for (const c of B.coinsFx) {
      c.t += dt;
      const k = Math.min(1, c.t / c.dur);
      const e = 1 - Math.pow(1 - k, 2);
      c.x = c.sx + (c.tx - c.sx) * e;
      c.y = c.sy + (c.ty - c.sy) * e - Math.sin(k * Math.PI) * 65;
      if (k >= 1) { c.done = true; B.goldBump = 0.16; }
    }
    B.coinsFx = B.coinsFx.filter(c => !c.done);

    if (holdSummon) {
      holdTimer -= dt;
      if (holdTimer <= 0) { if (doSummon()) holdTimer = 0.24; else holdTimer = 0.08; }
    }

    // Spawn enemies in current wave
    if (B.waveQueue.length > 0) {
      B.nextSpawn -= dt;
      if (B.nextSpawn <= 0) {
        const q = B.waveQueue.shift();
        spawnEnemy(q.key, q.mul);
        B.nextSpawn = q.gap;
      }
    } else {
      const enemiesAlive = B.units.some(u => u.side === -1 && u.hp > 0);
      if (!enemiesAlive) {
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
            const m = Data.STAGES[S.stage].mul;
            B.waveQueue.push({ key: 'orc', mul: m, gap: 0.9 }, { key: 'skel', mul: m, gap: 0.9 }, { key: 'goblin', mul: m, gap: 0.9 });
          }
        }
      }
    }

    // Combat AI & animations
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

      // Flying dragon trailing fire embers
      if (u.def.id === 'dragon' && Math.random() < 0.22) {
        fx.push({ type: 'p', x: u.x - 16, y: u.y - 26, vx: -20 - Math.random() * 20, vy: -15 + Math.random() * 15, g: -20, t: 0.3, col: '#ff8a2b', r: 2.6 });
      }

      const slowFactor = (u.side === -1)
        ? Math.max(0.4, 1 - B.buff.slow - (u.slowT > 0 ? 0.35 : 0))
        : 1;

      let tgt = null, best = 1e9;
      for (const o of B.units) {
        if (o.side === u.side || o.hp <= 0 || o.dying > 0) continue;
        const d = (o.x - u.x) * u.side;
        if (d > -12 && d < best) { best = d; tgt = o; }
      }
      const bx = u.side === 1 ? E_CASTLE_X - 30 : P_CASTLE_X + 30;
      const dB = (bx - u.x) * u.side;
      u.cd -= dt * slowFactor;

      if (tgt && best <= u.def.range) {
        if (u.cd <= 0) {
          u.cd = u.def.cd; u.atkT = 0.26;
          const baseDmg = u.side === 1
            ? u.def.dmg * unitPow(u.def) * (1 + B.buff.atk)
            : u.def.dmg * u.mul;
          const isCrit = u.side === 1 && Math.random() < B.buff.crit;
          const dmg = isCrit ? baseDmg * 2 : baseDmg;

          if (u.def.proj) {
            B.projs.push({
              side: u.side, kind: u.def.proj,
              x: u.x + u.side * 12, y: u.y - 24, tx: tgt.x, ty: tgt.y - 18,
              t: 0, dur: 0.24, dmg, crit: isCrit, splash: u.def.splash || 0, slow: u.def.slow || 0
            });
          } else {
            // Crisp melee crescent slash arc!
            fx.push({
              type: 'slash', x: tgt.x - u.side * 6, y: tgt.y - 22, side: u.side,
              r: u.def.rarity === 3 || u.def.boss ? 34 : 20,
              col: u.def.rarity === 3 ? '#ffe078' : (u.def.boss ? '#ff5947' : '#ffffff'),
              t: 0.18, max: 0.18
            });
            applyHit(u, tgt, dmg, isCrit);
          }
        }
      } else if (dB <= u.def.range) {
        if (u.cd <= 0) {
          u.cd = u.def.cd; u.atkT = 0.26;
          const dmg = u.side === 1
            ? u.def.dmg * unitPow(u.def) * (1 + B.buff.atk)
            : u.def.dmg * u.mul;
          if (u.side === 1) {
            B.eHp -= dmg; B.eFlash = 0.12;
            fx.push({ type: 'slash', x: E_CASTLE_X - 24, y: LANE_Y - 12, side: 1, r: 24, col: '#ffe078', t: 0.16, max: 0.16 });
            burst(E_CASTLE_X - 24, LANE_Y - 12, '#c29cff', 5, 70);
          } else {
            B.pHp -= dmg; B.pFlash = 0.12; shake = Math.max(shake, 3.8);
            fx.push({ type: 'slash', x: P_CASTLE_X + 24, y: LANE_Y - 12, side: -1, r: 24, col: '#ff6b57', t: 0.16, max: 0.16 });
            burst(P_CASTLE_X + 24, LANE_Y - 12, '#87c9ff', 5, 70);
          }
        }
      } else {
        u.x += u.side * u.def.spd * slowFactor * dt;
        const prevSin = Math.sin(u.walk * 9.5);
        u.walk += dt * slowFactor;
        const curSin = Math.sin(u.walk * 9.5);
        // Kick up tiny ground dust puff on step landing!
        if (u.def.id !== 'dragon' && prevSin > 0 && curSin <= 0) {
          fx.push({ type: 'p', x: u.x - u.side * 8, y: u.y, vx: -u.side * 16, vy: -12, g: 40, t: 0.24, col: '#d9c29c', r: 3.2 });
        }
      }
    }

    // Projectiles
    for (const p of B.projs) {
      p.t += dt;
      const k = Math.min(1, p.t / p.dur);
      const px = p.x + (p.tx - p.x) * k;
      const py = p.y + (p.ty - p.y) * k - Math.sin(k * Math.PI) * 28;
      // Trail spark for fire & ice orbs
      if ((p.kind === 'fire' || p.kind === 'ice') && Math.random() < 0.6) {
        fx.push({ type: 'p', x: px, y: py, vx: 0, vy: -10, g: 0, t: 0.18, col: p.kind === 'ice' ? '#a6f0ff' : '#ff9f38', r: 3 });
      }
      if (p.t >= p.dur) {
        p.dead = true;
        if (p.splash > 0) {
          ring(p.tx, p.ty, p.splash, p.kind === 'ice' ? '#70e0ff' : '#ff7b29');
          burst(p.tx, p.ty, p.kind === 'ice' ? '#70e0ff' : '#ff7b29', 9, 85);
          for (const o of B.units) {
            if (o.side !== p.side && o.hp > 0 && o.dying === 0 && Math.hypot(o.x - p.tx, o.y - p.ty) <= p.splash + 16) {
              o.hp -= p.dmg; o.hitT = 0.1;
              if (p.slow > 0) o.slowT = Math.max(o.slowT, p.slow);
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
            hit.hp -= p.dmg; hit.hitT = 0.1;
            burst(hit.x, hit.y - 16, p.kind === 'arrow' ? '#92ff73' : '#c27dff', 4, 55);
            if (p.crit) floatTxt(hit.x, hit.y - 34, Math.round(p.dmg) + '!', '#ffe078', 15);
          }
        }
      }
    }
    B.projs = B.projs.filter(p => !p.dead);

    // Deaths -> trigger 0.28s tumble animation + launch flying coin!
    for (const u of B.units) {
      if (u.hp <= 0 && !u.dead) {
        u.dead = true; u.dying = 0.28;
        burst(u.x, u.y - 16, u.side === 1 ? '#87c9ff' : '#c29cff', u.def.boss ? 24 : 9, u.def.boss ? 150 : 85);
        if (u.side === -1) {
          const gVal = Math.round(u.def.gold * u.mul);
          B.goldRun += gVal; B.kills++;
          B.ult = Math.min(100, B.ult + (u.def.boss ? 40 : 12));
          B.coinsFx.push({ x: u.x, y: u.y - 20, sx: u.x, sy: u.y - 20, tx: 46, ty: 84, t: 0, dur: 0.55 });
          floatTxt(u.x, u.y - 32, '+' + gVal, '#ffe078', 14);
          Plat.beep(820 + Math.random() * 180, 0.05, 'triangle', 0.03);
        }
      }
    }
    B.units = B.units.filter(u => !u.dead || u.dying > 0);

    if (B.eHp <= 0) { B.eHp = 0; finishBattle(true); }
    else if (B.pHp <= 0) { B.pHp = 0; finishBattle(false); }
  }

  function applyHit(u, tgt, dmg, isCrit) {
    if (u.def.splash) {
      ring(tgt.x, tgt.y - 12, u.def.splash, u.side === 1 ? '#ffe078' : '#ff5947');
      for (const o of B.units) {
        if (o.side !== u.side && o.hp > 0 && o.dying === 0 && Math.hypot(o.x - tgt.x, o.y - tgt.y) <= u.def.splash) {
          o.hp -= dmg; o.hitT = 0.1;
          if (u.def.knock) o.x += u.side * u.def.knock;
        }
      }
    } else {
      tgt.hp -= dmg; tgt.hitT = 0.1;
      if (u.def.knock) tgt.x += u.side * u.def.knock;
    }
    burst(tgt.x - u.side * 8, tgt.y - 16, '#fff0cc', 4, 60);
    if (isCrit) floatTxt(tgt.x, tgt.y - 36, Math.round(dmg) + '!', '#ffe078', 15);
  }

  function update(dt) {
    T += dt;
    for (const f of fx) {
      f.t -= dt;
      if (f.type === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; }
    }
    fx = fx.filter(f => f.t > 0);
    for (const f of floats) { f.life -= dt; f.y -= 30 * dt; }
    floats = floats.filter(f => f.life > 0);
    if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
    if (shake > 0) shake = Math.max(0, shake - dt * 22);
    if (adSim) {
      adSim.t -= dt;
      if (adSim.t <= 0) { const ok = adSim.onOk; adSim = null; ok(); }
      return;
    }
    if (hidden || welcome || paused || !assetsReady) return;
    if (screen === 'battle' && B) {
      if (B.state === 'draft') B.draftT += dt;
      else if (B.state === 'battle') {
        Plat.reportTTIOnce();
        simBattle(dt * (B.speedOn ? 1.5 : 1));
      }
    }
  }

  // ===================== Rendering =====================
  function drawSprite(key, cx, bottomY, targetH, opts = {}) {
    const im = IMG[key];
    if (!im) { circ(cx, bottomY - targetH / 2, targetH / 3, '#ccc', 2); return; }
    const sc = targetH / im.height;
    const dw = im.width * sc, dh = im.height * sc;
    ctx.save();
    ctx.translate(cx, bottomY);
    if (opts.tilt) ctx.rotate(opts.tilt);
    ctx.scale((opts.sx || 1) * (opts.flip ? -1 : 1), opts.sy || 1);
    ctx.drawImage(im, -dw / 2, -dh, dw, dh);
    ctx.restore();
  }

  function drawTopBar(title, showPause) {
    ctx.fillStyle = PAL.wood; ctx.fillRect(0, 0, W, 50);
    ctx.fillStyle = PAL.woodD; ctx.fillRect(0, 48, W, 3);
    box(10, 10, 108, 30, 15, PAL.woodD, 2);
    icoCoin(25, 25, 8.5);
    txt(fmt(S.gold), 40, 26, 15, '#ffe078', 'left', true);
    txt(title, W / 2 + 10, 26, 14.5, '#fff7e8', 'center', true);
    if (showPause) {
      box(W - 44, 9, 34, 32, 9, PAL.woodL, 2);
      icoPause(W - 27, 25);
      btns.push({ x: W - 46, y: 7, w: 38, h: 36, cb: () => { paused = true; } });
    }
  }

  function drawBattle() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // 1) Lush Illustrated Battleground
    if (IMG.bg) ctx.drawImage(IMG.bg, 0, 0, W, H);
    else { ctx.fillStyle = '#5bb848'; ctx.fillRect(0, 0, W, H); }

    // Ambient sunlit drifting valley sparkles
    for (const a of B.amb) {
      ctx.globalAlpha = 0.45 + Math.sin(T * 3 + a.ph) * 0.25;
      circ(a.x, a.y, a.r, a.col, 0);
    }
    ctx.globalAlpha = 1;

    // 2) Castles with living shimmer + hit recoil squash
    const pRec = B.pFlash > 0 ? Math.sin((B.pFlash / 0.12) * Math.PI) : 0;
    const eRec = B.eFlash > 0 ? Math.sin((B.eFlash / 0.12) * Math.PI) : 0;
    ctx.save();
    if (B.pFlash > 0) ctx.globalAlpha = 0.78;
    drawSprite('castle_player', P_CASTLE_X - pRec * 4, LANE_Y + 34, 114, { sx: 1 + pRec * 0.05, sy: 1 - pRec * 0.05 + Math.sin(T * 2.4) * 0.01 });
    ctx.restore();
    ctx.save();
    if (B.eFlash > 0) ctx.globalAlpha = 0.78;
    drawSprite('castle_enemy', E_CASTLE_X + eRec * 4, LANE_Y + 34, 110, { sx: 1 + eRec * 0.05, sy: 1 - eRec * 0.05 + Math.sin(T * 2.4 + 1.5) * 0.01 });
    ctx.restore();

    // 3) Units depth-sorted with elastic spawn, bouncy walk, dragon hover, attack windup/lunge & death tumble!
    const sorted = B.units.slice().sort((a, b) => a.y - b.y);
    for (const u of sorted) {
      const isFly = u.def.id === 'dragon';
      const hop = isFly ? 0 : Math.abs(Math.sin(u.walk * 9.5));
      const flyY = isFly ? 12 + Math.sin(T * 7 + u.walk) * 6 : hop * 5.5;
      // Elastic spawn scale
      let pop = 1;
      if (u.spawnT > 0) {
        const k = 1 - u.spawnT / 0.28;
        pop = k < 0.6 ? 0.3 + (k / 0.6) * 0.92 : 1.22 - ((k - 0.6) / 0.4) * 0.22;
      }
      // Attack windup -> lunge
      let lunge = 0, atkTilt = 0;
      if (u.atkT > 0) {
        const k = 1 - u.atkT / 0.26;
        if (k < 0.28) { lunge = -u.side * 5 * (k / 0.28); atkTilt = -u.side * 0.14; }
        else { const p2 = Math.sin(((k - 0.28) / 0.72) * Math.PI); lunge = u.side * 11 * p2; atkTilt = u.side * 0.22 * p2; }
      }
      const sx = pop * (1 + (isFly ? 0 : (0.5 - hop) * 0.10));
      const sy = pop * (1 - (isFly ? 0 : (0.5 - hop) * 0.10));
      const tilt = u.dying > 0
        ? -u.side * (1 - u.dying / 0.28) * 1.15
        : (u.atkT > 0 ? atkTilt : Math.sin(u.walk * 9.5) * 0.07);

      // Soft ground shadow (shrinks when jumping/hovering)
      ctx.globalAlpha = u.dying > 0 ? (u.dying / 0.28) * 0.28 : 0.28;
      ctx.fillStyle = '#19120c';
      const shScale = Math.max(0.65, 1 - flyY * 0.015);
      ctx.beginPath(); ctx.ellipse(u.x, u.y + 1, u.def.size * 0.34 * shScale, u.def.size * 0.12 * shScale, 0, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;

      // Pulsing Mythic / Boss aura
      if (u.dying === 0 && u.side === 1 && u.def.rarity === 3) {
        const aP = 1 + Math.sin(T * 8) * 0.08;
        ctx.fillStyle = 'rgba(255,205,55,.35)';
        ctx.beginPath(); ctx.ellipse(u.x, u.y, 34 * aP, 12 * aP, 0, 0, 6.2832); ctx.fill();
      } else if (u.dying === 0 && u.def.boss) {
        const aP = 1 + Math.sin(T * 7) * 0.08;
        ctx.fillStyle = 'rgba(235,55,40,.35)';
        ctx.beginPath(); ctx.ellipse(u.x, u.y, 38 * aP, 13 * aP, 0, 0, 6.2832); ctx.fill();
      }

      ctx.save();
      if (u.dying > 0) ctx.globalAlpha = Math.max(0, u.dying / 0.28);
      else if (u.hitT > 0) ctx.globalAlpha = 0.62;
      drawSprite(u.def.img, u.x + lunge, u.y - flyY, u.def.size, { sx, sy, tilt });
      ctx.restore();

      if (u.dying === 0 && u.slowT > 0) {
        ctx.strokeStyle = '#70e0ff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(u.x, u.y, 18, 6, 0, 0, 6.2832); ctx.stroke();
      }
      if (u.dying === 0 && u.hp < u.max) {
        const bw = u.def.boss ? 46 : 28, by = u.y - u.def.size - flyY - 6;
        box(u.x - bw / 2, by, bw, 5.5, 2.5, '#211914', 1.4);
        box(u.x - bw / 2 + 1, by + 1, Math.max(2, (bw - 2) * (u.hp / u.max)), 3.5, 1.5, u.side === 1 ? '#36c963' : '#f04c3e', 0);
      }
    }

    // 4) Animated Projectiles (oriented arrows, spinning frost crystals, glowing fireballs)
    for (const p of B.projs) {
      const k = Math.min(1, p.t / p.dur);
      const px = p.x + (p.tx - p.x) * k;
      const py = p.y + (p.ty - p.y) * k - Math.sin(k * Math.PI) * 28;
      const ang = Math.atan2((p.ty - p.y) - Math.cos(k * Math.PI) * 85, p.tx - p.x);
      ctx.save(); ctx.translate(px, py);
      if (p.kind === 'arrow' || p.kind === 'dark') {
        ctx.rotate(ang);
        ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.strokeStyle = p.kind === 'arrow' ? '#9eff78' : '#d28eff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(8, 0); ctx.stroke();
        poly([6, -4, 13, 0, 6, 4], p.kind === 'arrow' ? '#9eff78' : '#d28eff', 1.4);
      } else if (p.kind === 'ice') {
        ctx.rotate(T * 14);
        poly([0, -9, 7, 0, 0, 9, -7, 0], '#70e0ff', 1.8);
        poly([0, -4, 3, 0, 0, 4, -3, 0], '#ffffff', 0);
      } else {
        circ(0, 0, 8.5, '#ff6a24', 2); circ(0, 0, 4.5, '#ffe066', 0);
      }
      ctx.restore();
    }

    // 5) Castle HP Bars
    const drawHpBar = (x, y, val, ratio, col) => {
      outlined(fmt(Math.ceil(val)), x + 36, y - 12, 15, '#fff', 3.8);
      box(x, y, 72, 12, 6, '#211914', 2.2);
      if (ratio > 0) box(x + 2, y + 2, Math.max(6, 68 * ratio), 8, 4, col, 0);
    };
    drawHpBar(8, 250, B.pHp, B.pHp / B.pMax, '#2eb8ff');
    drawHpBar(W - 80, 250, B.eHp, B.eHp / B.eMax, '#f04c3e');

    // 6) Combat FX (particles, rings, crescent slashes, summon pillars, lightning bolts)
    for (const f of fx) {
      if (f.type === 'p') {
        ctx.globalAlpha = Math.min(1, f.t * 2.6);
        circ(f.x, f.y, f.r, f.col, 0);
        ctx.globalAlpha = 1;
      } else if (f.type === 'ring') {
        const k = 1 - f.t / f.max;
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r + (f.maxR - f.r) * k, 0, 6.2832);
        ctx.lineWidth = 3.2; ctx.strokeStyle = f.col; ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (f.type === 'slash') {
        const k = 1 - f.t / f.max;
        ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.side, 1);
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.strokeStyle = f.col; ctx.lineWidth = 5 * (1 - k * 0.5); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-6, 0, f.r, -1.1 + k * 0.5, 0.9 + k * 0.3); ctx.stroke();
        ctx.restore();
      } else if (f.type === 'pillar') {
        const a = f.t / f.max;
        ctx.globalAlpha = a * 0.48;
        ctx.fillStyle = f.col; ctx.fillRect(f.x - 26 * a, 50, 52 * a, f.y - 50);
        ctx.globalAlpha = 1;
      } else if (f.type === 'bolt') {
        ctx.globalAlpha = f.t / f.max;
        ctx.strokeStyle = '#ffe078'; ctx.lineWidth = 5.5;
        ctx.beginPath(); ctx.moveTo(f.x, 50); ctx.lineTo(f.x + 14, (50 + f.y) / 2); ctx.lineTo(f.x, f.y); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2.2);
      outlined(f.t, f.x, f.y, f.size, f.col, 3.4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Flying gold coins arcing cleanly to round gold pill
    for (const c of B.coinsFx) icoCoin(c.x, c.y, 7);

    // Top-left battlefield controls: Round Gold (pops on coin arrival!) + x1.5 Speed Ad
    const gb = B.goldBump > 0 ? 1 + Math.sin((B.goldBump / 0.16) * Math.PI) * 0.1 : 1;
    ctx.save(); ctx.translate(64, 79); ctx.scale(gb, gb); ctx.translate(-64, -79);
    box(10, 60, 108, 38, 10, 'rgba(46,30,20,.85)', 2.2);
    txt('Emas ronde', 64, 70, 9.5, '#e8dcc4', 'center', false, 700);
    icoCoin(44, 86, 6.8); txt('+' + fmt(B.goldRun), 57, 87, 13, '#ffe078', 'left', true);
    ctx.restore();

    if (B.speedOn) {
      btn(10, 104, 88, 28, 'gold', [I.bolt(0.8), { t: 'x1.5' }], null, { disabled: true, size: 12.5, r: 8 });
    } else {
      btn(10, 104, 88, 28, 'blue', [I.video(0.75), { t: 'x1.5' }], () => requestAd(() => {
        B.speedOn = true; S.speedRuns += 2; save(); toastMsg('Speed x1.5 aktif untuk 3 ronde!');
      }), { size: 13, r: 8 });
    }

    // Top-right Wave pill
    box(W - 146, 60, 136, 26, 13, 'rgba(46,30,20,.85)', 2);
    txt(`Gelombang ${B.waveIdx} / 5`, W - 78, 73.5, 12.5, '#ffe078', 'center', true);

    // Pop Banner (Wave / Mythic Summon!)
    if (B.popBanner) {
      ctx.globalAlpha = Math.min(1, B.popBanner.t * 2);
      outlined(B.popBanner.txt, W / 2, 168, 22, B.popBanner.col, 4.5);
      ctx.globalAlpha = 1;
    }

    // Floating Voluntary Ad Boosters (above command dock)
    if (!B.manaAdUsed) {
      btn(10, 528, 118, 40, 'blue', [I.video(0.8), I.mana(7.5), { t: '+12' }], () => requestAd(() => {
        B.manaAdUsed = true; B.mana = Math.min(B.manaMax, B.mana + 12);
        floatTxt(70, 514, '+12 Mana!', '#87e0ff', 16);
      }), { size: 14, pulse: B.mana < 4, r: 10 });
    }
    if (!B.mythicAdUsed && (B.waveIdx >= 4 || B.pHp < B.pMax * 0.55)) {
      btn(W - 154, 528, 144, 40, 'gold', [I.video(0.8), I.crown(0.85), { t: 'MITOS!' }], () => requestAd(() => {
        B.mythicAdUsed = true; spawnAlly(rollAllyUnit(true));
      }), { size: 13.5, pulse: true, r: 10, sub: 'Summon Raja Singa' });
    }

    // Bottom Storybook Command Dock (Wood & Gold)
    ctx.fillStyle = PAL.wood; ctx.fillRect(0, 578, W, H - 578);
    ctx.fillStyle = PAL.woodD; ctx.fillRect(0, 577, W, 3.5);

    // Live Rarity Odds Strip + Mana Bar
    const o = currentOdds();
    const oddY = 594;
    txt(`U ${o[0]}%`, 52, oddY, 11.5, Data.RARITY[0].light);
    txt(`L ${o[1]}%`, 144, oddY, 11.5, Data.RARITY[1].light);
    txt(`E ${o[2]}%`, 246, oddY, 11.5, Data.RARITY[2].light);
    txt(`MITOS ${o[3]}%`, 348, oddY, 12, Data.RARITY[3].light);

    // Mana Gauge
    box(14, 608, W - 28, 22, 11, PAL.woodD, 2.2);
    const mp = Math.min(1, B.mana / B.manaMax);
    if (mp > 0) box(16, 610, Math.max(10, (W - 32) * mp), 18, 9, '#2694e8', 0);
    icoMana(30, 619, 8.5);
    txt(`Mana ${Math.floor(B.mana)} / ${B.manaMax}  (${(manaRateBase() * (1 + B.buff.mana)).toFixed(1)}/dtk)`, W / 2 + 8, 620, 12, '#fff', 'center', true);

    // 3 Tactile Action Buttons
    // 1) Altar Level Up
    const maxAltar = B.altarLv >= Data.ALTAR_TIERS.length;
    const altarCost = maxAltar ? 0 : Data.ALTAR_TIERS[B.altarLv - 1].cost;
    btn(12, 642, 112, 82, 'purple',
      maxAltar ? [{ t: 'ALTAR' }, { t: 'MAX' }] : [{ t: `ALTAR Lv.${B.altarLv}` }],
      upgradeAltar, {
        off: maxAltar || B.mana < altarCost, disabled: maxAltar,
        size: 13, r: 12, sub: maxAltar ? 'Hoki Maksimal!' : `Naik: ${altarCost} Mana`
      });

    // 2) BIG CENTER SUMMON BUTTON (Holdable + tactile depress!)
    const sb = B.summonBump > 0 ? Math.sin((B.summonBump / 0.16) * Math.PI) * 5 : 0;
    btn(132, 638 + sb, 142, 88, 'blue', [I.mana(9), { t: 'SUMMON!' }], doSummon, {
      off: B.mana < 4, size: 17, pulse: B.mana >= 4 && sb === 0, r: 14,
      sub: '4 Mana • Acak Hoki', isSummon: true
    });

    // 3) Ultimate Lightning Storm
    const ultReady = B.ult >= 100;
    btn(282, 642, 111, 82, 'gold',
      ultReady ? [I.bolt(1.0), { t: 'PETIR!' }] : [{ t: Math.floor(B.ult) + '%' }],
      fireUltimate, {
        off: !ultReady, disabled: !ultReady, pulse: ultReady,
        size: ultReady ? 15 : 17, r: 12, sub: ultReady ? 'Jurus Siap!' : 'Badai Petir'
      });

    drawTopBar(`Babak ${S.stage + 1}: ${Data.STAGES[S.stage].name}`, true);

    if (B.state === 'draft') drawDraftModal();
    else if (paused) drawPauseModal();
    else if (B.state === 'win' || B.state === 'lose') drawEndModal();
  }

  // ===================== Roguelike Wave Draft Modal =====================
  function drawDraftModal() {
    dim(0.76);
    outlined('GELOMBANG BERES!', W / 2, 92, 24, '#ffe078', 4.5);
    txt('Pilih 1 Buff Kekuatan untuk ronde ini:', W / 2, 124, 14, '#fff7e8', 'center', true);

    B.draft.forEach((c, i) => {
      const k = Math.max(0, Math.min(1, (B.draftT - i * 0.08) / 0.24));
      const ease = 1 - Math.pow(1 - k, 3);
      const slideX = (1 - ease) * (i % 2 === 0 ? -90 : 90);
      const y = 152 + i * 124;
      const rc = Data.RARITY[c.rarity];
      ctx.save();
      ctx.globalAlpha = Math.min(1, ease * 1.4);
      ctx.translate(slideX, 0);
      box(22, y + 5, W - 44, 108, 16, 'rgba(0,0,0,.35)', 0);
      box(22, y, W - 44, 108, 16, PAL.card, 2.8);
      // Left rarity stripe
      box(22, y, 16, 108, 10, rc.col, 2.4);
      // Animated light sheen sweeping across Epic cards
      if (c.rarity >= 2 && k >= 1) {
        const sx = 26 + ((T * 140 + i * 70) % (W - 20)) - 30;
        ctx.save();
        ctx.beginPath(); rpath(24, y + 2, W - 48, 104, 14); ctx.clip();
        ctx.fillStyle = 'rgba(255,232,140,.28)';
        ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx + 26, y); ctx.lineTo(sx + 6, y + 108); ctx.lineTo(sx - 20, y + 108); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      box(48, y + 14, 72, 20, 6, rc.col, 1.8);
      txt(rc.name, 84, y + 24.5, 10.5, '#fff', 'center', true);
      txt(c.name, 48, y + 54, 17, PAL.text, 'left');
      txt(c.desc, 48, y + 80, 13, PAL.mute, 'left', false, 700);
      if (k >= 0.85) btn(W - 118, y + 32, 82, 42, 'green', [{ t: 'PILIH' }], () => pickDraftCard(i), { size: 13.5, r: 10 });
      ctx.restore();
    });

    // HIGH-VALUE VOLUNTARY AD: Take ALL 3 Cards!
    btn(28, 548, W - 56, 62, 'gold', [I.video(0.95), { t: 'AMBIL SEMUA 3 KARTU!' }], () => requestAd(() => pickDraftCard(-1)), {
      size: 16, pulse: true, r: 14, sub: 'Tonton iklan — aktifkan ketiganya sekaligus'
    });
  }

  // ===================== Pause & End Modals =====================
  function dim(a = 0.68) { btns.length = 0; ctx.fillStyle = `rgba(22,16,12,${a})`; ctx.fillRect(0, 0, W, H); }
  function modalCard(y, h) {
    box(24, y + 6, W - 48, h, 20, 'rgba(0,0,0,.35)', 0);
    box(24, y, W - 48, h, 20, PAL.parch, 3);
  }

  function drawPauseModal() {
    dim(); modalCard(220, 276);
    txt('PERANG DIJEDA', W / 2, 262, 20, PAL.text);
    btn(56, 300, W - 112, 52, 'green', [{ t: 'LANJUT PERANG' }], () => { paused = false; }, { size: 16 });
    btn(56, 366, W - 112, 48, 'blue',  [{ t: 'KE KASTIL (UPGRADE)' }], () => {
      paused = false; S.gold += B.goldRun; save(); screen = 'castle';
    }, { size: 14.5 });
    btn(96, 430, W - 192, 40, 'gray',  [{ t: 'Ulang Babak' }], () => startBattle(), { size: 13.5 });
  }

  function drawEndModal() {
    const win = B.state === 'win';
    dim(); modalCard(148, 436);
    box(54, 128, W - 108, 46, 14, win ? PAL.green[0] : PAL.red[0], 2.8);
    outlined(win ? 'KEMENANGAN!' : 'KASTIL JEBOL!', W / 2, 152, 22, '#fff', 4);

    const dmgPct = Math.min(100, Math.round((1 - B.eHp / B.eMax) * 100));
    txt(win ? `Babak ${S.stage + 1} berhasil ditaklukkan!` : `Gelombang ${B.waveIdx}/5 • Kerusakan Kastil Musuh ${dmgPct}%`, W / 2, 204, 13.5, PAL.text);
    box(56, 222, W - 112, 14, 7, PAL.parchD, 2);
    if (dmgPct > 0) box(58, 224, Math.max(8, (W - 116) * (dmgPct / 100)), 10, 5, win ? PAL.green[0] : PAL.gold[0], 0);
    txt(win ? 'Babak berikutnya terbuka di Kastil!' : 'Upgrade Hoki & Pasukan biar Raja Singa sering keluar!', W / 2, 252, 12, PAL.mute, 'center', false, 700);

    // Loot box
    box(56, 272, W - 112, 62, 12, PAL.card, 2);
    row(W / 2, 303, [I.coin(12), { t: '+' + fmt(B.rewardGold), c: PAL.text }], 23);

    // Voluntary Ad: Revive + Mythic summon if close to win, else 2x Gold!
    const offerRevive = !win && !B.revived && (B.waveIdx >= 3 || dmgPct >= 40);
    if (offerRevive) {
      btn(50, 352, W - 100, 58, 'red', [I.video(0.9), { t: 'BANGKIT + RAJA SINGA!' }], () => requestAd(() => {
        B.revived = true; B.pHp = B.pMax * 0.65; B.mana = Math.min(B.manaMax, B.mana + 10);
        B.units = B.units.filter(u => !(u.side === -1 && u.x < 230));
        spawnAlly(rollAllyUnit(true));
        B.state = 'battle'; toastMsg('Bangkit! Raja Singa turun membantu!');
      }), { size: 15, pulse: true, sub: 'Tonton iklan — lanjut dari sini' });
    } else {
      btn(50, 352, W - 100, 58, 'green', [I.video(0.9), { t: 'EMAS 2x' }, I.coin(9), { t: fmt(B.rewardGold * 2) }], () => requestAd(() => {
        claimEnd(2, 'castle');
      }), { size: 16, pulse: true, sub: 'Tonton iklan' });
    }

    btn(50, 428, 146, 48, 'blue', [{ t: 'UPGRADE' }],   () => claimEnd(1, 'castle'), { size: 14.5 });
    btn(208, 428, 146, 48, 'gold', [{ t: 'MAIN LAGI' }], () => claimEnd(1, 'battle'), { size: 14.5 });
    txt(`Musuh dikalahkan: ${B.kills}`, W / 2, 502, 12, PAL.mute, 'center', false, 700);
  }

  function claimEnd(mult, next) {
    S.gold += B.rewardGold * mult;
    S.gems += B.rewardGems;
    save();
    Plat.beep(1046, 0.1, 'triangle', 0.06);
    if (next === 'battle') startBattle();
    else screen = 'castle';
  }

  // ===================== Castle Hub (Upgrades + Stage Select) =====================
  function drawCastleScreen() {
    btns.length = 0;
    ctx.fillStyle = PAL.parch; ctx.fillRect(0, 0, W, H);

    // Stage Banner Card with Real Castle Sprite!
    const st = Data.STAGES[S.stage];
    box(16, 62, W - 32, 134, 16, PAL.card, 2.5);
    box(18, 64, W - 36, 34, 13, PAL.wood, 0);
    txt(`Babak ${S.stage + 1}: ${st.name}`, W / 2, 81.5, 14.5, '#ffe078', 'center', true);
    if (S.stage > 0) btn(24, 68, 30, 24, 'gray', [{ t: '<' }], () => { S.stage--; save(); }, { size: 14, r: 7 });
    if (S.stage < S.maxStage) btn(W - 54, 68, 30, 24, 'gold', [{ t: '>' }], () => { S.stage++; save(); }, { size: 14, r: 7 });

    drawSprite('castle_player', 82, 184, 78);
    drawSprite('castle_enemy', W - 82, 184, 76);
    outlined('VS', W / 2, 140, 20, '#e84a38', 3.5);
    txt(`HP Musuh: ${fmt(st.eHp)}`, W / 2, 174, 12, PAL.mute, 'center', false, 800);

    // 4 Permanent Castle Upgrades
    const ups = [
      { k: 'mana', name: 'Aliran Mana',       val: `Lv.${S.up.mana} • ${manaRateBase().toFixed(2)}/dtk`, ico: (x, y) => icoMana(x, y, 10) },
      { k: 'luck', name: 'Keberuntungan Hoki',val: `Lv.${S.up.luck} • +${luckBonus()}% Epik/Mitos`,      ico: (x, y) => icoClover(x, y, 1.15) },
      { k: 'atk',  name: 'Kekuatan Pasukan',  val: `Lv.${S.up.atk} • x${globalPow().toFixed(2)}`,        ico: (x, y) => icoSword(x, y, 1.05) },
      { k: 'hp',   name: 'Pertahanan Kastil', val: `Lv.${S.up.hp} • ${fmt(castleMaxHp())} HP`,           ico: (x, y) => icoCastleSmall(x, y, 1.1) }
    ];
    ups.forEach((u, i) => {
      const y = 212 + i * 68;
      box(16, y, W - 32, 58, 14, PAL.card, 2.2);
      box(26, y + 10, 38, 38, 10, PAL.parchD, 1.8);
      u.ico(45, y + 29);
      txt(u.name, 74, y + 21, 14.5, PAL.text, 'left');
      txt(u.val,  74, y + 40, 12, PAL.mute, 'left', false, 700);
      const cost = upCost(u.k), ok = S.gold >= cost;
      btn(W - 122, y + 9, 96, 38, 'blue', [I.coin(7.5), { t: fmt(cost) }], () => {
        if (S.gold < cost) { toastMsg('Emas belum cukup!'); return; }
        S.gold -= cost; S.up[u.k]++; save();
        Plat.beep(720, 0.08, 'triangle', 0.05); Plat.beep(1020, 0.1, 'triangle', 0.05, 0.06);
      }, { off: !ok, size: 13.5, r: 9 });
    });

    // Free Gold Voluntary Ad
    const bonus = Math.round(90 * Data.STAGES[S.stage].mul);
    btn(16, 494, W - 32, 46, 'purple', [I.video(0.85), { t: 'PETI EMAS GRATIS' }, I.coin(8), { t: '+' + fmt(bonus) }], () => requestAd(() => {
      S.gold += bonus; save(); toastMsg('+' + fmt(bonus) + ' Emas!');
    }), { size: 14, r: 10 });

    // Launch Battle Button
    btn(28, 558, W - 56, 60, 'green', [I.sword(1.0), { t: `MULAI BABAK ${S.stage + 1}` }], startBattle, { size: 18, pulse: true, r: 14 });

    drawTopBar('Kastil Kerajaan', false);
    drawBottomNav('castle');
  }

  // ===================== Unit Roster Screen (All 6 Real Sprites!) =====================
  function drawRosterScreen() {
    btns.length = 0;
    ctx.fillStyle = PAL.parch; ctx.fillRect(0, 0, W, H);
    txt('KOLEKSI & UPGRADE PASUKAN', W / 2, 74, 15.5, PAL.text);
    txt('Semua pasukan bisa keluar saat Summon sesuai Hoki Altar', W / 2, 94, 11.5, PAL.mute, 'center', false, 700);

    Data.ALLIES.forEach((u, i) => {
      const col = i % 2, rw = Math.floor(i / 2);
      const cw = 180, ch = 172;
      const x = 16 + col * 192, y = 112 + rw * 182;
      const rc = Data.RARITY[u.rarity];
      const lv = S.unitLv[u.id] || 1;
      const cost = unitUpCost(u), ok = S.gold >= cost;

      box(x, y, cw, ch, 15, PAL.card, 2.4);
      box(x, y, cw, 26, 13, rc.col, 2.2);
      txt(`${rc.name} • Lv.${lv}`, x + cw / 2, y + 13.5, 11.5, '#fff', 'center', true);

      drawSprite(u.img, x + cw / 2, y + 96, 62);
      txt(u.name, x + cw / 2, y + 108, 13.5, PAL.text);
      txt(u.role, x + cw / 2, y + 123, 11, PAL.mute, 'center', false, 700);

      btn(x + 14, y + 134, cw - 28, 30, 'blue', [{ t: 'UP' }, I.coin(6.5), { t: fmt(cost) }], () => {
        if (S.gold < cost) { toastMsg('Emas belum cukup!'); return; }
        S.gold -= cost; S.unitLv[u.id] = lv + 1; save();
        Plat.beep(840, 0.08, 'triangle', 0.05); toastMsg(`${u.name} naik Lv.${lv + 1}!`);
      }, { off: !ok, size: 12.5, r: 8 });
    });

    drawTopBar('Pasukan Kerajaan', false);
    drawBottomNav('roster');
  }

  // ===================== Bottom Navigation Bar =====================
  function drawBottomNav(active) {
    const y = H - 66, h = 66;
    ctx.fillStyle = PAL.wood; ctx.fillRect(0, y, W, h);
    ctx.fillStyle = PAL.woodD; ctx.fillRect(0, y, W, 3);
    const tabs = [
      { id: 'castle', label: 'Kastil',  ico: icoCastleSmall, badge: S.gold >= upCost('mana') || S.gold >= upCost('luck') },
      { id: 'battle', label: 'Perang',  ico: icoSword,       badge: false },
      { id: 'roster', label: 'Pasukan', ico: icoCrown,       badge: S.gold >= unitUpCost(Data.ALLIES[0]) }
    ];
    const tw = W / tabs.length;
    tabs.forEach((tb, i) => {
      const x = i * tw, isAct = tb.id === active;
      if (isAct) box(x + 6, y - 8, tw - 12, h + 10, 12, PAL.woodL, 2.4);
      tb.ico(x + tw / 2, y + (isAct ? 22 : 26), isAct ? 1.15 : 0.98);
      txt(tb.label, x + tw / 2, y + 52, 11.5, isAct ? '#ffe078' : '#d6c6b2', 'center', false, 800);
      if (tb.badge && !isAct) circ(x + tw - 24, y + 14, 5.5, '#e84a38', 1.6);
      btns.push({ x, y: y - 8, w: tw, h: h + 8, cb: () => {
        if (tb.id === 'battle') startBattle();
        else screen = tb.id;
      } });
    });
  }

  // ===================== Welcome & Ad Modals =====================
  function drawWelcome() {
    dim(); modalCard(210, 310);
    icoCoin(W / 2, 260, 22);
    txt('SELAMAT DATANG KEMBALI!', W / 2, 304, 17.5, PAL.text);
    txt('Kastil mengumpulkan pajak selama kamu pergi:', W / 2, 330, 12, PAL.mute, 'center', false, 700);
    row(W / 2, 362, [I.coin(11), { t: '+' + fmt(welcome.g), c: PAL.text }], 22);
    btn(50, 394, W - 100, 54, 'green', [I.video(0.9), { t: 'AMBIL 2x' }, I.coin(8.5), { t: fmt(welcome.g * 2) }], () => requestAd(() => {
      S.gold += welcome.g * 2; welcome = null; save();
    }), { size: 15.5, pulse: true, sub: 'Tonton iklan' });
    btn(108, 464, W - 216, 38, 'gray', [{ t: 'Ambil' }, I.coin(7.5), { t: fmt(welcome.g) }], () => {
      S.gold += welcome.g; welcome = null; save();
    }, { size: 13.5 });
  }

  function drawAdSim() {
    dim(0.92);
    icoVideo(W / 2, 260, 2.8);
    txt('IKLAN VIDEO (SIMULASI BROWSER)', W / 2, 322, 18.5, '#fff');
    txt('Di dalam TikTok, ini tampil sebagai iklan video resmi', W / 2, 350, 12.5, '#d6c6b2', 'center', false, 600);
    box(74, 388, W - 148, 14, 7, PAL.wood, 2);
    box(76, 390, (W - 152) * (1 - adSim.t / adSim.max), 10, 5, PAL.green[0], 0);
    txt('Hadiah dalam ' + Math.ceil(adSim.t) + ' detik...', W / 2, 422, 15, '#ffe078');
    btn(108, 560, W - 216, 40, 'gray', [{ t: 'Tutup (tanpa hadiah)' }], () => {
      const cancel = adSim.onCancel; adSim = null; cancel('Iklan ditutup, hadiah tidak diberikan');
    }, { size: 13 });
  }

  function drawToast() {
    const w = Math.min(W - 24, txtW(toast.txt, 13) + 32);
    ctx.globalAlpha = Math.min(1, toast.t * 3);
    box(W / 2 - w / 2, 62, w, 34, 17, 'rgba(33,25,20,.92)', 2);
    txt(toast.txt, W / 2, 79.5, 13, '#ffe078');
    ctx.globalAlpha = 1;
  }

  function draw() {
    btns = [];
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = PAL.woodD;
    ctx.fillRect(0, 0, view.winW, view.winH);
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);

    if (!assetsReady) {
      ctx.fillStyle = PAL.parch; ctx.fillRect(0, 0, W, H);
      txt('SUMMON CLASH', W / 2, H / 2 - 20, 26, PAL.text);
      txt('Memuat pasukan...', W / 2, H / 2 + 16, 14, PAL.mute);
      return;
    }

    if (screen === 'battle') drawBattle();
    else if (screen === 'castle') drawCastleScreen();
    else drawRosterScreen();

    if (welcome) drawWelcome();
    if (adSim) drawAdSim();
    if (toast) drawToast();
  }

  // ===================== Boot =====================
  async function startGame() {
    view = Plat.createScreenCanvas(W, H);
    ctx = view.ctx;

    Plat.bindTouch(view, W, H, {
      onDown(p) {
        Plat.initAudio();
        for (let k = btns.length - 1; k >= 0; k--) {
          const b = btns[k];
          if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
            if (b.isSummon) { holdSummon = true; holdTimer = 0.28; }
            else Plat.beep(560, 0.04, 'triangle', 0.03);
            b.cb();
            break;
          }
        }
      },
      onUp() { holdSummon = false; }
    });

    Plat.bindLifecycle(
      () => { hidden = true; Plat.setMuted(true); save(); },
      () => {
        hidden = false; Plat.setMuted(false);
        Plat.checkRevisitReward(() => {
          S.gold += 250; save();
          toastMsg('Hadiah Revisit TikTok: +250 Emas!');
        });
      }
    );

    // Load all 13 real PNG/JPG assets in parallel
    const entries = Object.entries(Data.ASSETS);
    await Promise.all(entries.map(async ([k, src]) => { IMG[k] = await Plat.loadImage(k, src); }));
    assetsReady = true;

    startBattle();
    // Offline idle tax
    const el = Math.min(8 * 3600e3, Date.now() - (S.last || Date.now()));
    const gTax = Math.floor((el / 60000) * (3 + S.stage * 5));
    if (gTax >= 12 && S.runs >= 1) welcome = { g: gTax };

    // Initial revisit reward check on startup
    Plat.checkRevisitReward(() => {
      S.gold += 250; save();
      toastMsg('Hadiah Revisit TikTok: +250 Emas!');
    });

    let last = Date.now();
    const raf = g.requestAnimationFrame || ((fn) => setTimeout(fn, 16));
    function loop() {
      const now = Date.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      draw();
      raf(loop);
    }
    raf(loop);
    setInterval(save, 15000);
  }

  g.SummonEngine = { startGame, _debug: () => ({ S, B, startBattle, doSummon, upgradeAltar, fireUltimate, pickDraftCard, claimEnd, upCost, unitUpCost, update, draw }) };
})(typeof globalThis !== 'undefined' ? globalThis : window);


// TikTok Mini Games Native Runtime Startup
globalThis.SummonEngine.startGame();
