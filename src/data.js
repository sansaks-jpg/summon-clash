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
