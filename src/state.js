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
