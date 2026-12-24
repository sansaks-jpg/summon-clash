// Simulasi pertempuran murni (tanpa DOM). Tampilan & suara membaca `events`.
import { CARDS, type CardId, type Opponent, type Sprite, type UnitStats, type HeroId, cardPower } from "./data";
import { modsFrom, type Mods, type RelicId } from "./relics";

export type Side = 1 | -1; // 1 = pemain (kiri), -1 = musuh (kanan)
export type Lane = 0 | 1;

export const LANE_Y = [366, 462] as const;
export const CASTLE_X = { 1: 50, [-1]: 400 } as const;
export const SPAWN_X = { 1: 100, [-1]: 350 } as const;
export const GATE_X = { 1: 92, [-1]: 358 } as const;
export const HOLD_X = 158;
export const BACK_X = 100;
export const STANCE_CD = 3;
export const MINER_COST = [3, 4, 5] as const;
export const MINER_BONUS = 0.2;
export const ALTAR = { x: 225, y: 414, reach: 40, bonus: 0.35 } as const;
export const OVERTIME = 45;
export const DOUBLE_AT = 60; // sisa detik saat kristal 2x
export const UNIT_CAP = 14;
const CASTLE_RANGE = 100;
const CRYSTAL_SEC = 2.4;
/** Setelah kartu dimainkan sekian kali, mainan berikutnya menjadi ELIT. */
export const ELITE_CHARGE = 2;
export const ELITE_BOOST = 1.45;

export type Stance = "back" | "hold" | "charge";
export type CrateKind = "crystal" | "bomb" | "heal" | "rage";
export interface Crate { id: number; x: number; lane: Lane; kind: CrateKind; t: number; life: number }

export interface Unit {
  id: number;
  side: Side;
  card: CardId;
  s: UnitStats;
  lane: Lane;
  x: number;
  dy: number;
  hp: number;
  max: number;
  dmg: number;
  cd: number;
  moving: boolean;
  face: Side;
  anim: number;
  atk: number; // sisa waktu animasi serang
  hitDone: boolean;
  target: number | "castle" | null;
  slow: number;
  frozen: number;
  spawn: number;
  run: number; // lama berlari (untuk seruduk)
  buff: number; // sisa waktu auman raja
  healT: number;
  summonT: number;
  flash: number;
  elite: boolean;
}

export interface Shot {
  side: Side; kind: "arrow" | "ice" | "fire" | "dark" | "bolt";
  x0: number; y0: number; x1: number; y1: number; t: number; dur: number;
  dmg: number; target: number | "castle"; splash: number; slow: number; lane: Lane;
}

export interface Spell {
  side: Side; card: CardId; lane: Lane; x: number; t: number; dur: number; power: number;
  /** mantra alam: mengenai kedua pihak, tidak melukai benteng */
  neutral?: boolean;
}

export type GameEvent =
  | { type: "spawn"; x: number; y: number; side: Side; card: CardId }
  | { type: "hit"; x: number; y: number; dmg: number; side: Side; big: boolean }
  | { type: "death"; x: number; y: number; side: Side; card: CardId }
  | { type: "attack"; x: number; card: CardId }
  | { type: "cast"; x: number; kind: "meteor" | "freeze" }
  | { type: "castle"; side: Side; dmg: number }
  | { type: "blast"; x: number; y: number; kind: "meteor" | "freeze"; radius: number }
  | { type: "shot"; kind: Shot["kind"]; x: number }
  | { type: "warn"; lane: Lane; card: CardId }
  | { type: "banner"; text: string; sub: string }
  | { type: "heal"; x: number; y: number }
  | { type: "boom"; x: number; y: number; radius: number }
  | { type: "miner"; side: Side }
  | { type: "altar"; side: Side }
  | { type: "crate" }
  | { type: "pickup"; x: number; y: number; text: string }
  | { type: "ulti"; hero: HeroId }
  | { type: "combo"; n: number; x: number; y: number }
  | { type: "elite"; side: Side; card: CardId }
  | { type: "taunt"; text: string }
  | { type: "loot" }
  | { type: "end" };

export interface Army {
  crystal: number;
  miners: number;
  hand: CardId[];
  queue: CardId[];
  hp: number;
  max: number;
  cool: number; // cooldown tembakan benteng
  levels: Partial<Record<CardId, number>>;
}

export interface Match {
  opp: Opponent;
  t: number;
  timeLeft: number;
  overtime: boolean;
  double: boolean;
  me: Army;
  foe: Army;
  units: Unit[];
  shots: Shot[];
  spells: Spell[];
  pending: { card: CardId; lane: Lane; t: number; x?: number }[];
  stance: Stance;
  stanceCd: number;
  rage: number; // 0..100
  altar: number; // -1 (musuh) .. 1 (pemain)
  altarOwner: Side | 0;
  crates: Crate[];
  nextCrate: number;
  events: GameEvent[];
  winner: Side | 0 | null;
  nextId: number;
  hero: HeroId;
  /** progres kartu menuju ELIT */
  charge: Partial<Record<CardId, number>>;
  combo: { n: number; t: number };
  aiThink: number;
  aiPush: { lane: Lane; left: number } | null;
  aiEnabled: boolean;
  rng: () => number;
  stats: { dealt: number; taken: number; played: number; kills: number; combo: number; ulti: number; loot: number };
  /** efek berkah milik pemain */
  mods: Mods;
  /** pertandingan cermin untuk uji keseimbangan: tanpa keuntungan sepihak */
  fair: boolean;
  /** waktu (detik) gelombang serbuan yang belum datang */
  surges: number[];
  lootAt: number[];
  enraged: boolean;
  /** pengali kekuatan lawan setelah panglima murka */
  fury: number;
  nextMeteor: number;
  /** HP benteng pemain saat mulai (Menara membawa luka dari lantai sebelumnya) */
  meStart: number;
}

function shuffle<T>(a: T[], rng: () => number) {
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createMatch(
  opp: Opponent,
  deck: CardId[],
  levels: Partial<Record<CardId, number>>,
  opts: { rng?: () => number; ordered?: boolean; hero?: HeroId; assist?: number; relics?: RelicId[]; hpFrac?: number; fair?: boolean } = {},
): Match {
  const rng = opts.rng ?? Math.random;
  // Bantuan setelah kalah beruntun di babak yang sama
  const assist = Math.min(3, opts.assist ?? 0);
  if (assist) opp = { ...opp, power: opp.power * (1 - 0.05 * assist) };
  const mine = opts.ordered ? deck.slice() : shuffle(deck, rng);
  const theirs = shuffle(opp.deck, rng);
  const mods = modsFrom(opts.relics ?? []);
  const lootAt: number[] = [];
  if (opp.kind === "bounty") lootAt.push(20 + rng() * 15, 70 + rng() * 25);
  else if (opp.level >= 4 && rng() < 0.45) lootAt.push(25 + rng() * 60);
  const hpMul = opp.modifier.id === "glass" ? 0.65 : 1;
  const avg = deck.reduce((n, c) => n + (levels[c] ?? 1), 0) / deck.length;
  const myHp = Math.round((2300 + (avg - 1) * 180) * (1 + assist * 0.1) * hpMul * (opp.kind === "rush" ? 0.65 : 1));
  const foeHp = Math.round(opp.castleHp * hpMul);
  return {
    opp,
    t: 0,
    timeLeft: opp.duration,
    overtime: false,
    double: false,
    me: { crystal: Math.min(10, (opts.fair ? 4 : 5) + assist + mods.startCrystal + (opp.modifier.id === "drought" ? 4 : 0)), miners: 0, hand: mine.slice(0, 4), queue: mine.slice(4), hp: Math.max(1, Math.round(myHp * (opts.hpFrac ?? 1))), max: myHp, cool: 0, levels },
    foe: { miners: 0, crystal: opp.level === 1 ? 2 : opp.modifier.id === "drought" ? 8 : 4, hand: theirs.slice(0, 4), queue: theirs.slice(4), hp: foeHp, max: foeHp, cool: 0, levels: {} },
    units: [],
    shots: [],
    spells: [],
    pending: [],
    stance: "charge",
    stanceCd: 0,
    rage: 0,
    altar: 0,
    altarOwner: 0,
    crates: [],
    nextCrate: 12,
    events: [],
    winner: null,
    nextId: 1,
    hero: opts.hero ?? "roar",
    charge: {},
    combo: { n: 0, t: 0 },
    aiThink: 2,
    aiPush: null,
    aiEnabled: true,
    rng,
    stats: { dealt: 0, taken: 0, played: 0, kills: 0, combo: 0, ulti: 0, loot: 0 },
    mods,
    fair: opts.fair ?? false,
    surges: opts.fair ? [] : opp.surges.slice(),
    lootAt: opts.fair ? [] : lootAt,
    enraged: false,
    fury: 1,
    nextMeteor: 14,
    meStart: Math.max(1, Math.round(myHp * (opts.hpFrac ?? 1))),
  };
}

const army = (m: Match, side: Side) => (side === 1 ? m.me : m.foe);

export function unitY(u: Unit) {
  return LANE_Y[u.lane] + u.dy;
}

function spawnUnits(m: Match, side: Side, card: CardId, lane: Lane, at?: number, elite = false) {
  const base = CARDS[card].unit!;
  const mine = side === 1;
  const s = {
    ...base,
    size: base.size * (elite ? 1.18 : 1),
    speed: base.speed * (mine ? m.mods.speed : 1),
    range: base.range + (mine && base.ranged ? m.mods.range : 0),
  };
  const power = (mine ? cardPower(m.me.levels[card] ?? 1) : m.opp.power * m.fury) * (elite ? ELITE_BOOST : 1);
  const hpMul = power * (mine ? m.mods.hp : 1);
  const dmgMul = power * (mine ? m.mods.dmg : 1);
  const room = card === "loot" ? 1 : UNIT_CAP - m.units.filter((u) => u.side === side && u.card !== "loot").length;
  for (let i = 0; i < Math.min(s.count, room); i++) {
    const x = (at ?? SPAWN_X[side]) - side * i * 13 + (m.rng() - 0.5) * 6;
    const dy = s.count > 1 ? [0, -16, 14][i % 3] : (m.rng() - 0.5) * 16;
    m.units.push({
      id: m.nextId++, side, card, s, lane, x, dy,
      hp: s.hp * hpMul, max: s.hp * hpMul, dmg: s.dmg * dmgMul,
      cd: 0.3, moving: false, face: side, anim: m.rng() * 4, atk: 0, hitDone: true, target: null,
      slow: 0, frozen: 0, spawn: 0.45, flash: 0, run: 0, buff: 0, healT: 1.2, summonT: 2.5, elite,
    });
    m.events.push({ type: "spawn", x, y: LANE_Y[lane] + dy, side, card });
  }
}

/** Mainkan kartu dari tangan. `x` hanya dipakai mantra. */
export function playCard(m: Match, side: Side, slot: number, lane: Lane, x?: number): boolean {
  if (m.winner !== null) return false;
  const a = army(m, side);
  const id = a.hand[slot];
  if (!id) return false;
  const card = CARDS[id];
  if (a.crystal < card.cost) return false;
  if (card.unit && m.units.filter((u) => u.side === side).length >= UNIT_CAP) return false;

  a.crystal -= card.cost;
  a.queue.push(id);
  a.hand[slot] = a.queue.shift()!;
  let elite = false;
  if (side === 1) {
    m.stats.played++;
    const n = m.charge[id] ?? 0;
    elite = !m.fair && n >= m.mods.eliteNeed;
    m.charge[id] = elite ? 0 : n + 1;
    if (elite) m.events.push({ type: "elite", side, card: id });
  }

  if (card.spell) {
    const power = (side === 1 ? cardPower(a.levels[id] ?? 1) : m.opp.power * m.fury) * (elite ? ELITE_BOOST : 1) * (side === 1 ? m.mods.spell : 1);
    const tx = Math.max(70, Math.min(380, x ?? 225));
    m.spells.push({ side, card: id, lane, x: tx, t: 0, dur: card.spell.delay + (side === -1 && !m.fair ? 0.6 : 0), power });
    m.events.push({ type: "cast", x: tx, kind: card.spell.kind });
  } else if (side === -1 && !m.fair) {
    // Musuh diberi tanda peringatan dulu supaya pemain sempat bereaksi
    m.pending.push({ card: id, lane, t: 0.9 });
    m.events.push({ type: "warn", lane, card: id });
  } else {
    spawnUnits(m, side, id, lane, undefined, elite);
  }
  return true;
}

/** Ganti komando pasukan. Diberi jeda supaya tidak bisa di-spam. */
export function setStance(m: Match, stance: Stance): boolean {
  if (m.winner !== null || !m.opp.feats.stance || m.stance === stance || m.stanceCd > 0) return false;
  m.stance = stance;
  m.stanceCd = STANCE_CD;
  return true;
}

export function hireMiner(m: Match, side: Side): boolean {
  const a = army(m, side);
  if (m.winner !== null || !m.opp.feats.miners || a.miners >= MINER_COST.length || a.crystal < MINER_COST[a.miners]) return false;
  a.crystal -= MINER_COST[a.miners];
  a.miners++;
  m.events.push({ type: "miner", side });
  return true;
}

/** Jurus pamungkas hero yang dipilih. */
export function useUlti(m: Match): boolean {
  if (m.winner !== null || m.rage < 100) return false;
  m.rage = 0;
  m.stats.ulti++;
  m.events.push({ type: "ulti", hero: m.hero });
  const avg = Object.values(m.me.levels).reduce((n, l) => Math.max(n, l ?? 1), 1);
  const pow = cardPower(avg);
  const hero = m.hero;
  if (hero === "fortress") {
    m.me.hp = Math.min(m.me.max, m.me.hp + m.me.max * 0.25);
  }
  for (const u of m.units) {
    if (u.side === 1) {
      if (hero === "roar" || hero === "fortress") {
        u.hp = Math.min(u.max, u.hp + u.max * (hero === "roar" ? 0.35 : 0.6));
        u.buff = hero === "roar" ? 6 : 8;
        u.frozen = 0;
        u.slow = 0;
        m.events.push({ type: "heal", x: u.x, y: unitY(u) - u.s.size * 0.5 });
      }
    } else if (hero === "roar") {
      u.x = Math.min(SPAWN_X[-1], u.x + 42);
      u.frozen = Math.max(u.frozen, 1.2);
      u.atk = 0;
      hurtUnit(m, u, 60 * pow);
    } else if (hero === "blizzard") {
      u.frozen = 4;
      u.atk = 0;
      m.events.push({ type: "blast", x: u.x, y: unitY(u), kind: "freeze", radius: 26 });
      hurtUnit(m, u, 90 * pow);
    } else if (hero === "inferno") {
      m.events.push({ type: "boom", x: u.x, y: unitY(u), radius: 34 });
      hurtUnit(m, u, 210 * pow);
    }
  }
  if (hero === "inferno") hurtCastle(m, -1, 160 * pow);
  m.rage = 0; // jurus tidak boleh mengisi dirinya sendiri
  return true;
}

export function collectCrate(m: Match, id: number): boolean {
  const i = m.crates.findIndex((c) => c.id === id);
  if (i < 0 || m.winner !== null) return false;
  const [c] = m.crates.splice(i, 1);
  const y = LANE_Y[c.lane];
  let text = "";
  if (c.kind === "crystal") {
    m.me.crystal = Math.min(10, m.me.crystal + 3);
    text = "+3 Kristal";
  } else if (c.kind === "rage") {
    m.rage = Math.min(100, m.rage + 35);
    text = "+Amarah";
  } else if (c.kind === "heal") {
    for (const u of m.units) {
      if (u.side !== 1) continue;
      u.hp = Math.min(u.max, u.hp + u.max * 0.3);
      m.events.push({ type: "heal", x: u.x, y: unitY(u) - u.s.size * 0.5 });
    }
    text = "Semua pulih";
  } else {
    m.events.push({ type: "boom", x: c.x, y, radius: 60 });
    for (const u of m.units) if (u.side === -1 && u.lane === c.lane && Math.abs(u.x - c.x) <= 60) hurtUnit(m, u, 130);
    text = "BOM!";
  }
  m.events.push({ type: "pickup", x: c.x, y: y - 40, text });
  return true;
}

function addRage(m: Match, n: number) {
  m.rage = Math.min(100, m.rage + n * m.mods.rage);
}

function hurtCastle(m: Match, side: Side, dmg: number) {
  const a = army(m, side);
  const real = Math.min(a.hp, dmg * (side === -1 ? m.mods.castleDmg : 1));
  a.hp -= real;
  addRage(m, real * 0.02);
  if (side === -1) m.stats.dealt += real;
  else m.stats.taken += real;
  m.events.push({ type: "castle", side, dmg: real });
}

function hurtUnit(m: Match, u: Unit, dmg: number) {
  if (u.hp <= 0) return;
  addRage(m, Math.min(dmg, u.hp) * (u.side === -1 ? 0.028 : 0.018));
  u.hp -= dmg;
  u.flash = 0.12;
  m.events.push({ type: "hit", x: u.x, y: unitY(u) - u.s.size * 0.6, dmg, side: u.side, big: dmg >= 90 });
  if (u.hp <= 0) {
    if (u.card === "loot") {
      m.stats.loot++;
      m.me.crystal = Math.min(10, m.me.crystal + 2);
      m.events.push({ type: "pickup", x: u.x, y: unitY(u) - 50, text: "HARTA! +2 kristal" });
    }
    if (u.side === 1 && m.mods.deathBlast) {
      m.events.push({ type: "boom", x: u.x, y: unitY(u), radius: 40 });
      for (const o of m.units) if (o.side === -1 && o.lane === u.lane && o.hp > 0 && Math.abs(o.x - u.x) <= 40) hurtUnit(m, o, m.mods.deathBlast);
    }
    if (u.side === -1) {
      m.stats.kills++;
      // Tumbang beruntun dalam waktu singkat memberi bonus kristal
      m.combo.n = m.combo.t > 0 ? m.combo.n + 1 : 1;
      m.combo.t = 2.5;
      m.stats.combo = Math.max(m.stats.combo, m.combo.n);
      if (m.combo.n >= 2 && !m.fair) {
        m.me.crystal = Math.min(10, m.me.crystal + 0.5);
        m.events.push({ type: "combo", n: m.combo.n, x: u.x, y: unitY(u) - 50 });
      }
    }
    m.events.push({ type: "death", x: u.x, y: unitY(u), side: u.side, card: u.card });
  }
}

function impact(m: Match, side: Side, target: number | "castle", lane: Lane, dmg: number, splash: number, slow: number, ranged = false) {
  if (target === "castle") {
    hurtCastle(m, -side as Side, dmg);
    return;
  }
  const t = m.units.find((u) => u.id === target);
  if (!t) return;
  const victims = splash
    ? m.units.filter((u) => u.side !== side && u.lane === lane && u.hp > 0 && Math.abs(u.x - t.x) <= splash)
    : [t];
  for (const v of victims) {
    if (slow) v.slow = Math.max(v.slow, slow);
    hurtUnit(m, v, ranged ? dmg * (1 - (v.s.armor ?? 0)) : dmg);
  }
}

function resolveSpell(m: Match, sp: Spell) {
  const s = CARDS[sp.card].spell!;
  const y = LANE_Y[sp.lane];
  m.events.push({ type: "blast", x: sp.x, y, kind: s.kind, radius: s.radius });
  for (const u of m.units) {
    if ((!sp.neutral && u.side === sp.side) || u.lane !== sp.lane || u.hp <= 0) continue;
    if (Math.abs(u.x - sp.x) <= s.radius) {
      if (s.freeze) u.frozen = s.freeze;
      hurtUnit(m, u, s.dmg * sp.power);
    }
  }
  const enemy = -sp.side as Side;
  if (!sp.neutral && s.kind === "meteor" && Math.abs(CASTLE_X[enemy] - sp.x) <= s.radius + 20) {
    hurtCastle(m, enemy, s.dmg * sp.power * 0.4);
  }
}

function findTarget(m: Match, u: Unit): Unit | null {
  if (u.s.siege) return null;
  let best: Unit | null = null;
  let bd = Infinity;
  for (const o of m.units) {
    if (o.side === u.side || o.lane !== u.lane || o.hp <= 0 || o.spawn > 0.2) continue;
    if (o.s.flying && !u.s.ranged && !u.s.flying) continue;
    const ahead = (o.x - u.x) * u.side;
    const d = Math.abs(o.x - u.x);
    // pasukan sedikit menoleh ke belakang agar tidak "lewat" begitu saja
    if (ahead < -34 && d > u.s.range) continue;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

/** Kemampuan yang berjalan sendiri: pulih, menyembuhkan, memanggil. */
function passives(m: Match, u: Unit, dt: number) {
  if (u.s.regen) u.hp = Math.min(u.max, u.hp + u.s.regen * dt);
  if (u.s.heal) {
    u.healT -= dt;
    if (u.healT <= 0) {
      const h = u.s.heal;
      const hurt = m.units.filter((o) => o.side === u.side && o.lane === u.lane && o.hp > 0 && o.hp < o.max && Math.abs(o.x - u.x) <= h.radius);
      u.healT = hurt.length ? h.every : 0.4;
      const power = u.max / u.s.hp;
      for (const o of hurt) {
        o.hp = Math.min(o.max, o.hp + h.amount * power);
        m.events.push({ type: "heal", x: o.x, y: unitY(o) - o.s.size * 0.5 });
      }
    }
  }
  if (u.s.summon) {
    u.summonT -= dt;
    if (u.summonT <= 0) {
      u.summonT = u.s.summon;
      spawnUnits(m, u.side, "minion", u.lane, u.x + u.side * 24);
    }
  }
}

function explode(m: Match, u: Unit) {
  const e = u.s.explode!;
  const dmg = e.dmg * (u.max / u.s.hp);
  m.events.push({ type: "boom", x: u.x, y: unitY(u), radius: e.radius });
  for (const o of m.units) {
    if (o.side !== u.side && o.lane === u.lane && o.hp > 0 && Math.abs(o.x - u.x) <= e.radius) hurtUnit(m, o, dmg);
  }
  const foe = -u.side as Side;
  if ((GATE_X[foe] - u.x) * u.side <= e.radius * 0.7) hurtCastle(m, foe, dmg * (m.overtime ? 1.6 : 1));
  u.hp = 0;
  m.events.push({ type: "death", x: u.x, y: unitY(u), side: u.side, card: u.card });
}

function stepUnit(m: Match, u: Unit, dt: number) {
  u.flash = Math.max(0, u.flash - dt);
  if (u.spawn > 0) { u.spawn -= dt; return; }
  u.buff = Math.max(0, u.buff - dt);
  if (u.frozen > 0) { u.frozen -= dt; u.moving = false; u.run = 0; return; }
  u.slow = Math.max(0, u.slow - dt);
  passives(m, u, dt);
  const fury = m.opp.modifier.id === "fury" ? 1.3 : 1;
  const k = (u.slow > 0 ? 0.55 : 1) * fury * (u.buff > 0 ? 1.5 : 1);
  u.cd -= dt * k;

  if (u.card === "loot") {
    // Goblin Emas tidak bertarung: berlari mendekat, lalu kabur membawa hartanya
    u.run += dt;
    const dir = (u.run < 4.5 ? -1 : 1) as Side;
    u.face = dir;
    u.x += dir * u.s.speed * (u.slow > 0 ? 0.55 : 1) * dt;
    u.moving = true;
    u.anim += dt * (u.s.speed / 4.6);
    if (u.run > 4.5 && u.x >= SPAWN_X[-1]) u.hp = 0;
    return;
  }

  if (u.atk > 0) {
    u.atk -= dt * k;
    u.moving = false;
    // damage keluar di tengah ayunan, bukan di awal
    if (!u.hitDone && u.atk <= 0.22 && u.target !== null) {
      u.hitDone = true;
      let dmg = u.dmg * (u.buff > 0 ? 1.3 : 1) * (u.target === "castle" && m.overtime ? 1.6 : 1);
      if (u.s.ranged) {
        const t = u.target === "castle" ? null : m.units.find((o) => o.id === u.target);
        const x1 = t ? t.x : CASTLE_X[-u.side as Side] - u.side * 22;
        const y1 = t ? unitY(t) - t.s.size * 0.45 : LANE_Y[u.lane] - 30;
        const y0 = unitY(u) - u.s.size * (u.s.flying ? 0.85 : 0.45);
        m.shots.push({
          side: u.side, kind: u.s.ranged, x0: u.x + u.side * 14, y0, x1, y1, t: 0, dur: 0.22,
          dmg, target: u.target, splash: u.s.splash ?? 0, slow: u.s.slow ?? 0, lane: u.lane,
        });
        m.events.push({ type: "shot", kind: u.s.ranged, x: u.x });
      } else {
        if (u.s.charge && u.run > 1.2) {
          dmg *= u.s.charge;
          const t = m.units.find((o) => o.id === u.target);
          if (t) t.x += u.side * 22;
        }
        u.run = 0;
        m.events.push({ type: "attack", x: u.x, card: u.card });
        impact(m, u.side, u.target, u.lane, dmg, u.s.splash ?? 0, u.s.slow ?? 0);
        if (u.side === 1 && m.mods.lifesteal) u.hp = Math.min(u.max, u.hp + dmg * m.mods.lifesteal);
      }
    }
    return;
  }

  const foeSide = -u.side as Side;
  const stance = u.side === 1 ? m.stance : "charge";
  const line = (stance === "back" ? BACK_X + 8 : HOLD_X) - (u.s.ranged ? 26 : 0);
  const tgt = findTarget(m, u);
  const gateDist = (GATE_X[foeSide] - u.x) * u.side;
  const speed = u.s.speed * k * (u.s.charge && u.run > 1.2 ? 2 : 1);

  if (stance === "back" && u.x < BACK_X + 45) u.hp = Math.min(u.max, u.hp + u.max * 0.05 * dt);

  // Pasukan jarak jauh yang belum di garis tahan/mundur wajib mundur dulu sebelum menembak.
  // Saat stance "back", semua pasukan yang masih di depan garis wajib mundur dulu.
  const mustPullBack =
    u.side === 1 &&
    stance !== "charge" &&
    u.x > line + 2 &&
    (stance === "back" || !!u.s.ranged);

  if (mustPullBack) {
    u.run = 0;
    u.moving = true;
    u.face = -1;
    u.x -= speed * (stance === "back" ? 1.5 : 1) * dt;
    u.anim += dt * k * (u.s.speed / 4.6);
    return;
  }

  // saat mundur, hanya melawan yang benar-benar menempel di garis belakang
  const inReach = tgt && Math.abs(tgt.x - u.x) <= (stance === "back" ? Math.min(u.s.range, 40) : u.s.range);

  if (inReach || (stance === "charge" && ((!tgt && gateDist <= u.s.range) || (tgt && gateDist <= u.s.range && u.s.siege)))) {
    u.moving = false;
    if (u.s.explode) { explode(m, u); return; }
    if (u.cd <= 0) {
      u.cd = u.s.cd;
      u.atk = 0.5;
      u.hitDone = false;
      u.target = inReach ? tgt!.id : "castle";
      u.face = inReach ? (tgt!.x >= u.x ? 1 : -1) : u.side;
    }
    return;
  }

  // Posisi tahan / mundur: berkumpul di garis sendiri
  if (u.side === 1 && stance !== "charge") {
    const chasing = stance === "hold" && tgt && tgt.x <= HOLD_X + 40;
    if (!chasing && u.x >= line - 1) {
      u.run = 0;
      u.moving = u.x > line + 2;
      if (u.moving) {
        u.face = -1;
        u.x -= speed * (stance === "back" ? 1.5 : 1) * dt;
        u.anim += dt * k * (u.s.speed / 4.6);
      } else {
        u.face = u.side;
      }
      return;
    }
  }

  const dir = (tgt && (tgt.x - u.x) * u.side < 0 ? -u.side : u.side) as Side;
  u.face = dir;
  u.x += dir * speed * dt;
  u.moving = true;
  u.run += dt;
  u.anim += dt * k * (speed / k / 4.6);
}

function castleFire(m: Match, side: Side, dt: number) {
  const a = army(m, side);
  a.cool -= dt;
  if (a.cool > 0) return;
  let best: Unit | null = null;
  let bd: number = CASTLE_RANGE;
  for (const u of m.units) {
    if (u.side === side || u.hp <= 0 || u.card === "loot") continue;
    const d = (u.x - GATE_X[side]) * side;
    if (d < bd) { bd = d; best = u; }
  }
  if (!best) return;
  a.cool = 0.85;
  m.events.push({ type: "shot", kind: "bolt", x: CASTLE_X[side] });
  m.shots.push({
    side, kind: "bolt", x0: CASTLE_X[side], y0: 330, x1: best.x, y1: unitY(best) - best.s.size * 0.45,
    t: 0, dur: 0.25, dmg: 40 * (side === -1 ? m.opp.power : 1), target: best.id, splash: 0, slow: 0, lane: best.lane,
  });
}

// ====================== Otak lawan ======================
function laneThreat(m: Match, lane: Lane, side: Side) {
  let n = 0;
  for (const u of m.units) {
    if (u.side !== side || u.lane !== lane) continue;
    const progress = Math.max(0, Math.min(1, ((u.x - SPAWN_X[side]) * side) / 250));
    n += (CARDS[u.card].cost / u.s.count) * (0.4 + progress * 1.6) * (u.hp / u.max);
  }
  return n;
}

/** Skor seberapa bagus sebuah kartu untuk menghadang pasukan lawan di satu jalur. */
function counterScore(card: CardId, foes: Unit[]) {
  const s = CARDS[card].unit;
  if (!s) return 0;
  const flying = foes.some((f) => f.s.flying);
  if (flying && !s.ranged && !s.flying) return -5;
  if (s.siege) return -3;
  let score = 1;
  const swarm = foes.length >= 3;
  const heavy = foes.some((f) => f.max > 420);
  const shooters = foes.some((f) => f.s.ranged);
  if (swarm && (s.splash || s.explode)) score += 4;
  if (s.heal) score -= 0.5;
  if (heavy && s.count >= 3) score += 4;
  if (heavy && s.ranged) score += 1.5;
  if (flying && s.ranged) score += 4;
  if (shooters && !s.ranged) score += 1.5;
  if (!swarm && !heavy && !shooters && s.ranged) score += 1;
  return score;
}

/** Dipakai lawan, juga bot di skrip uji keseimbangan (side = 1). */
export function think(m: Match, side: Side, skill: number, patience: number, memo: { push: Match["aiPush"] }) {
  const a = army(m, side);
  const enemy = -side as Side;
  // Ekonomi: rekrut penambang saat keadaan aman
  const maxMiners = m.opp.level <= 2 ? 0 : m.opp.level <= 3 ? 1 : 2;
  const safe = !m.units.some((u) => u.side === enemy && (u.x - 225) * enemy > 0);
  if (safe && a.miners < (side === 1 ? 2 : maxMiners) && a.crystal >= MINER_COST[a.miners] + 1 && m.rng() < 0.12 + skill * 0.15) {
    if (hireMiner(m, side)) return;
  }
  const affordable = a.hand.map((id, i) => ({ id, i, c: CARDS[id] })).filter((h) => h.c.cost <= a.crystal);
  if (!affordable.length) return;

  // 1) Mantra ke gerombolan
  for (const h of affordable) {
    if (!h.c.spell) continue;
    for (const lane of [0, 1] as Lane[]) {
      const foes = m.units.filter((u) => u.side === enemy && u.lane === lane);
      for (const f of foes) {
        const lead = f.moving ? enemy * f.s.speed * (h.c.spell.delay + (side === -1 ? 0.6 : 0)) : 0;
        const x = f.x + lead;
        const value = foes
          .filter((o) => Math.abs(o.x - f.x) <= h.c.spell!.radius)
          .reduce((n, o) => n + CARDS[o.card].cost / o.s.count, 0);
        if (value >= h.c.cost + 1 && m.rng() < skill * 0.8) {
          playCard(m, side, h.i, lane, x);
          return;
        }
      }
    }
  }

  const units = affordable.filter((h) => h.c.unit);
  if (!units.length) return;

  // 2) Bertahan
  const t0 = laneThreat(m, 0, enemy) - laneThreat(m, 0, side) * 0.8;
  const t1 = laneThreat(m, 1, enemy) - laneThreat(m, 1, side) * 0.8;
  const hot: Lane = t0 >= t1 ? 0 : 1;
  const foes = m.units.filter((u) => u.side === enemy && u.lane === hot && u.card !== "loot");
  const danger = foes.some((f) => (f.x - 225) * enemy > -45);
  const covered = laneThreat(m, hot, side) > laneThreat(m, hot, enemy) * 1.15;
  if (Math.max(t0, t1) > 1.2 && danger && !(skill > 0.6 && covered)) {
    const smart = m.rng() < skill;
    const pick = smart
      ? units.slice().sort((x, y) => counterScore(y.id, foes) - counterScore(x.id, foes) || x.c.cost - y.c.cost)[0]
      : units[Math.floor(m.rng() * units.length)];
    if (!smart || counterScore(pick.id, foes) > 0) {
      playCard(m, side, pick.i, hot);
      return;
    }
  }

  // 3) Menyerang: kumpulkan kristal, tank dulu, lalu pendukung
  if (!memo.push && a.crystal >= Math.min(9.6, patience)) {
    let lane: Lane = m.rng() < 0.5 ? 0 : 1;
    if (m.rng() < skill) lane = laneThreat(m, 0, enemy) <= laneThreat(m, 1, enemy) ? 0 : 1;
    memo.push = { lane, left: skill > 0.45 ? 2 : 1 };
  }
  if (memo.push) {
    const sorted = units.slice().sort((x, y) => y.c.unit!.hp * y.c.unit!.count - x.c.unit!.hp * x.c.unit!.count);
    const first = memo.push.left > 1;
    const pick = first ? sorted[0] : sorted.find((h) => h.c.unit!.ranged) ?? sorted[0];
    playCard(m, side, pick.i, memo.push.lane);
    memo.push.left--;
    if (memo.push.left <= 0) memo.push = null;
  }
}

// ====================== Loop ======================
export function finish(m: Match, winner: Side | 0) {
  if (m.winner !== null) return;
  m.winner = winner;
  m.events.push({ type: "end" });
}

export function incomeMul(m: Match, side: Side) {
  return (1 + army(m, side).miners * MINER_BONUS + (m.altarOwner === side ? ALTAR.bonus : 0)) * (side === 1 ? m.mods.income : 1);
}

/** Pasukan di tengah arena merebut altar kristal. */
function stepAltar(m: Match, dt: number) {
  let mine = 0;
  let theirs = 0;
  for (const u of m.units) {
    if (u.card === "loot" || Math.abs(u.x - ALTAR.x) > ALTAR.reach) continue;
    if (u.side === 1) mine++;
    else theirs++;
  }
  const dir = Math.sign(mine - theirs);
  if (!dir) return;
  const before = m.altar;
  m.altar = Math.max(-1, Math.min(1, m.altar + (dir * dt) / 2.2));
  if (m.altarOwner && Math.sign(m.altar) !== m.altarOwner) m.altarOwner = 0;
  if (Math.abs(m.altar) >= 1 && Math.abs(before) < 1 && m.altarOwner !== dir) {
    m.altarOwner = dir as Side;
    m.events.push({ type: "altar", side: dir as Side });
  }
}

function stepCrates(m: Match, dt: number) {
  for (const c of m.crates) c.t += dt;
  m.crates = m.crates.filter((c) => c.t < c.life);
  m.nextCrate -= dt;
  if (m.nextCrate > 0 || m.crates.length) return;
  m.nextCrate = m.opp.kind === "bounty" ? 6 + m.rng() * 3 : 14 + m.rng() * 7;
  const kinds: CrateKind[] = ["crystal", "bomb", "heal", "rage"];
  m.crates.push({
    id: m.nextId++, kind: kinds[Math.floor(m.rng() * kinds.length)],
    lane: m.rng() < 0.5 ? 0 : 1, x: 170 + m.rng() * 110, t: 0, life: 7,
  });
  m.events.push({ type: "crate" });
}

const TAUNTS = {
  start: ["Takhta itu milikku!", "Pasukan kecilmu lucu sekali.", "Kita lihat seberapa berani kau.", "Jangan menangis kalau bentengmu runtuh."],
  surge: ["Serbu! Jangan beri ampun!", "Semua maju!", "Rasakan gelombang ini!"],
  enrage: ["CUKUP! Sekarang aku serius!", "Kau akan menyesal!", "Bangkit, pasukanku!"],
  ahead: ["Bentengmu sudah retak!", "Menyerah saja!"],
};
function taunt(m: Match, kind: keyof typeof TAUNTS) {
  const list = TAUNTS[kind];
  m.events.push({ type: "taunt", text: list[Math.floor(m.rng() * list.length)] });
}

/** Kirim sekelompok pasukan tambahan (tanpa biaya) dengan peringatan lebih panjang. */
function sendWave(m: Match, lane: Lane, size: number) {
  const pool = m.opp.deck.filter((id) => CARDS[id].unit && CARDS[id].cost <= 4);
  if (!pool.length) return;
  for (let i = 0; i < size; i++) {
    const card = pool[Math.floor(m.rng() * pool.length)];
    m.pending.push({ card, lane, t: 2.2 + i * 0.7 });
    m.events.push({ type: "warn", lane, card });
  }
}

/** Sutradara arena: kejadian yang membuat tiap pertempuran terasa hidup. */
function director(m: Match, dt: number) {
  if (m.t >= 2.6 && m.t - dt < 2.6 && m.opp.level > 1) taunt(m, "start");
  if (m.surges.length && m.t >= m.surges[0]) {
    m.surges.shift();
    const lane: Lane = m.rng() < 0.5 ? 0 : 1;
    m.events.push({ type: "banner", text: "GELOMBANG SERBUAN!", sub: lane ? "Jalur bawah" : "Jalur atas" });
    taunt(m, "surge");
    sendWave(m, lane, m.opp.level >= 15 ? 3 : 2);
  }
  if (!m.enraged && m.opp.enrage && m.foe.hp > 0 && m.foe.hp < m.foe.max * 0.5) {
    m.enraged = true;
    m.fury = m.opp.isBoss ? 1.07 : 1.05;
    m.foe.crystal = Math.min(10, m.foe.crystal + (m.opp.isBoss ? 3 : 2));
    m.events.push({ type: "banner", text: "PANGLIMA MURKA!", sub: "Lawan makin kuat, bertahanlah" });
    taunt(m, "enrage");
    if (m.opp.isBoss) {
      sendWave(m, 0, 1);
      sendWave(m, 1, 1);
    }
  }
  if (m.lootAt.length && m.t >= m.lootAt[0]) {
    m.lootAt.shift();
    spawnUnits(m, -1, "loot", m.rng() < 0.5 ? 0 : 1, 300);
    m.events.push({ type: "loot" });
  }
  if (m.opp.modifier.id === "meteor") {
    m.nextMeteor -= dt;
    if (m.nextMeteor <= 0) {
      m.nextMeteor = 9 + m.rng() * 4;
      const lane: Lane = m.rng() < 0.5 ? 0 : 1;
      const fighters = m.units.filter((u) => u.lane === lane);
      const x = fighters.length ? fighters[Math.floor(m.rng() * fighters.length)].x : 140 + m.rng() * 170;
      m.spells.push({ side: -1, neutral: true, card: "meteor", lane, x, t: 0, dur: 1.7, power: m.opp.power * 0.8 });
      m.events.push({ type: "cast", x, kind: "meteor" });
    }
  }
}

export function step(m: Match, dt: number) {
  if (m.winner !== null) return;
  m.t += dt;
  m.timeLeft -= dt;

  if (!m.double && m.timeLeft <= DOUBLE_AT) {
    m.double = true;
    m.events.push({ type: "banner", text: "KRISTAL 2x", sub: "Satu menit terakhir" });
  }
  if (m.timeLeft <= 0) {
    const a = m.me.hp / m.meStart;
    const b = m.foe.hp / m.foe.max;
    if (!m.overtime && Math.abs(a - b) < 0.05) {
      m.overtime = true;
      m.timeLeft = OVERTIME;
      m.events.push({ type: "banner", text: "PERPANJANGAN WAKTU", sub: "Benteng kini rapuh" });
    } else {
      finish(m, Math.abs(a - b) < 0.001 ? 0 : a > b ? 1 : -1);
      return;
    }
  }

  const base = (dt / CRYSTAL_SEC) * (m.double ? 2 : 1) * (m.opp.modifier.id === "flood" ? 1.4 : m.opp.modifier.id === "drought" ? 0.7 : 1);
  m.me.crystal = Math.min(10, m.me.crystal + base * incomeMul(m, 1));
  m.foe.crystal = Math.min(10, m.foe.crystal + base * incomeMul(m, -1) * m.opp.crystalRate);
  m.stanceCd = Math.max(0, m.stanceCd - dt);
  m.combo.t = Math.max(0, m.combo.t - dt);
  if (m.aiEnabled) {
    addRage(m, dt * 0.8);
    if (m.opp.feats.altar) stepAltar(m, dt);
    if (m.opp.feats.crates) stepCrates(m, dt);
  }

  if (m.aiEnabled) {
    director(m, dt);
    m.aiThink -= dt;
    if (m.aiThink <= 0) {
      m.aiThink = (1.5 - m.opp.skill * 0.9) * (0.8 + m.rng() * 0.4);
      const memo = { push: m.aiPush };
      think(m, -1, m.opp.skill, m.opp.patience, memo);
      m.aiPush = memo.push;
    }
  }

  for (const p of m.pending) {
    p.t -= dt;
    if (p.t <= 0) spawnUnits(m, -1, p.card, p.lane);
  }
  m.pending = m.pending.filter((p) => p.t > 0);

  for (const u of m.units) if (u.hp > 0) stepUnit(m, u, dt);
  castleFire(m, 1, dt);
  castleFire(m, -1, dt);

  for (const s of m.shots) {
    s.t += dt;
    if (s.t >= s.dur) impact(m, s.side, s.target, s.lane, s.dmg, s.splash, s.slow, true);
  }
  m.shots = m.shots.filter((s) => s.t < s.dur);

  for (const sp of m.spells) {
    sp.t += dt;
    if (sp.t >= sp.dur) resolveSpell(m, sp);
  }
  m.spells = m.spells.filter((s) => s.t < s.dur);
  m.units = m.units.filter((u) => u.hp > 0);

  if (m.foe.hp <= 0 && m.me.hp <= 0) finish(m, 0);
  else if (m.foe.hp <= 0) finish(m, 1);
  else if (m.me.hp <= 0) finish(m, -1);
}

export function crownsFor(m: Match) {
  if (m.winner !== 1) return 0;
  const left = m.me.hp / m.me.max;
  return left >= 0.85 ? 3 : left >= 0.5 ? 2 : 1;
}

export type { Sprite };
