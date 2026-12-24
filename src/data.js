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
