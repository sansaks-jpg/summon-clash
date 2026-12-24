// Simulasi pertempuran murni (tanpa DOM). Tampilan & suara membaca `events`.
import { CARDS, type CardId, type Opponent, type Sprite, type UnitStats, cardPower } from "./data";

export type Side = 1 | -1; // 1 = pemain (kiri), -1 = musuh (kanan)
export type Lane = 0 | 1;

export const LANE_Y = [366, 462] as const;
export const CASTLE_X = { 1: 50, [-1]: 400 } as const;
export const SPAWN_X = { 1: 100, [-1]: 350 } as const;
export const GATE_X = { 1: 92, [-1]: 358 } as const;
export const HOLD_X = 158;
export const MATCH_TIME = 150;
export const OVERTIME = 45;
export const DOUBLE_AT = 60; // sisa detik saat eliksir 2x
export const UNIT_CAP = 14;
const CASTLE_RANGE = 100;
const ELIXIR_SEC = 2.3;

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
  anim: number;
  atk: number; // sisa waktu animasi serang
  hitDone: boolean;
  target: number | "castle" | null;
  slow: number;
  frozen: number;
  spawn: number;
  flash: number;
}

export interface Shot {
  side: Side; kind: "arrow" | "ice" | "fire" | "dark" | "bolt";
  x0: number; y0: number; x1: number; y1: number; t: number; dur: number;
  dmg: number; target: number | "castle"; splash: number; slow: number; lane: Lane;
}

export interface Spell {
  side: Side; card: CardId; lane: Lane; x: number; t: number; dur: number; power: number;
}

export type GameEvent =
  | { type: "spawn"; x: number; y: number; side: Side }
  | { type: "hit"; x: number; y: number; dmg: number; side: Side; big: boolean }
  | { type: "death"; x: number; y: number; side: Side }
  | { type: "castle"; side: Side; dmg: number }
  | { type: "blast"; x: number; y: number; kind: "meteor" | "freeze"; radius: number }
  | { type: "shot"; kind: Shot["kind"] }
  | { type: "warn"; lane: Lane; card: CardId }
  | { type: "banner"; text: string; sub: string }
  | { type: "end" };

export interface Army {
  elixir: number;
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
  hold: boolean;
  events: GameEvent[];
  winner: Side | 0 | null;
  nextId: number;
  aiThink: number;
  aiPush: { lane: Lane; left: number } | null;
  aiEnabled: boolean;
  rng: () => number;
  stats: { dealt: number; taken: number; played: number; kills: number };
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
  opts: { rng?: () => number; ordered?: boolean } = {},
): Match {
  const rng = opts.rng ?? Math.random;
  const mine = opts.ordered ? deck.slice() : shuffle(deck, rng);
  const theirs = shuffle(opp.deck, rng);
  const hpMul = opp.modifier.id === "glass" ? 0.65 : 1;
  const avg = deck.reduce((n, c) => n + (levels[c] ?? 1), 0) / deck.length;
  const myHp = Math.round((2300 + (avg - 1) * 180) * hpMul);
  const foeHp = Math.round(opp.castleHp * hpMul);
  return {
    opp,
    t: 0,
    timeLeft: MATCH_TIME,
    overtime: false,
    double: false,
    me: { elixir: 5, hand: mine.slice(0, 4), queue: mine.slice(4), hp: myHp, max: myHp, cool: 0, levels },
    foe: { elixir: opp.level === 1 ? 2 : 4, hand: theirs.slice(0, 4), queue: theirs.slice(4), hp: foeHp, max: foeHp, cool: 0, levels: {} },
    units: [],
    shots: [],
    spells: [],
    pending: [],
    hold: false,
    events: [],
    winner: null,
    nextId: 1,
    aiThink: 2,
    aiPush: null,
    aiEnabled: true,
    rng,
    stats: { dealt: 0, taken: 0, played: 0, kills: 0 },
  };
}

const army = (m: Match, side: Side) => (side === 1 ? m.me : m.foe);

export function unitY(u: Unit) {
  return LANE_Y[u.lane] + u.dy;
}

function spawnUnits(m: Match, side: Side, card: CardId, lane: Lane) {
  const s = CARDS[card].unit!;
  const power = side === 1 ? cardPower(m.me.levels[card] ?? 1) : m.opp.power;
  const room = UNIT_CAP - m.units.filter((u) => u.side === side).length;
  for (let i = 0; i < Math.min(s.count, room); i++) {
    const x = SPAWN_X[side] - side * i * 13 + (m.rng() - 0.5) * 6;
    const dy = s.count > 1 ? [0, -16, 14][i % 3] : (m.rng() - 0.5) * 16;
    m.units.push({
      id: m.nextId++, side, card, s, lane, x, dy,
      hp: s.hp * power, max: s.hp * power, dmg: s.dmg * power,
      cd: 0.3, moving: false, anim: m.rng() * 4, atk: 0, hitDone: true, target: null,
      slow: 0, frozen: 0, spawn: 0.45, flash: 0,
    });
    m.events.push({ type: "spawn", x, y: LANE_Y[lane] + dy, side });
  }
}

/** Mainkan kartu dari tangan. `x` hanya dipakai mantra. */
export function playCard(m: Match, side: Side, slot: number, lane: Lane, x?: number): boolean {
  if (m.winner !== null) return false;
  const a = army(m, side);
  const id = a.hand[slot];
  if (!id) return false;
  const card = CARDS[id];
  if (a.elixir < card.cost) return false;
  if (card.unit && m.units.filter((u) => u.side === side).length >= UNIT_CAP) return false;

  a.elixir -= card.cost;
  a.queue.push(id);
  a.hand[slot] = a.queue.shift()!;
  if (side === 1) m.stats.played++;

  if (card.spell) {
    const power = side === 1 ? cardPower(a.levels[id] ?? 1) : m.opp.power;
    const tx = Math.max(70, Math.min(380, x ?? 225));
    m.spells.push({ side, card: id, lane, x: tx, t: 0, dur: card.spell.delay + (side === -1 ? 0.6 : 0), power });
  } else if (side === -1) {
    // Musuh diberi tanda peringatan dulu supaya pemain sempat bereaksi
    m.pending.push({ card: id, lane, t: 0.9 });
    m.events.push({ type: "warn", lane, card: id });
  } else {
    spawnUnits(m, side, id, lane);
  }
  return true;
}

function hurtCastle(m: Match, side: Side, dmg: number) {
  const a = army(m, side);
  const real = Math.min(a.hp, dmg);
  a.hp -= real;
  if (side === -1) m.stats.dealt += real;
  else m.stats.taken += real;
  m.events.push({ type: "castle", side, dmg: real });
}

function hurtUnit(m: Match, u: Unit, dmg: number) {
  if (u.hp <= 0) return;
  u.hp -= dmg;
  u.flash = 0.12;
  m.events.push({ type: "hit", x: u.x, y: unitY(u) - u.s.size * 0.6, dmg, side: u.side, big: dmg >= 90 });
  if (u.hp <= 0) {
    if (u.side === -1) m.stats.kills++;
    m.events.push({ type: "death", x: u.x, y: unitY(u), side: u.side });
  }
}

function impact(m: Match, side: Side, target: number | "castle", lane: Lane, dmg: number, splash: number, slow: number) {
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
    hurtUnit(m, v, dmg);
  }
}

function resolveSpell(m: Match, sp: Spell) {
  const s = CARDS[sp.card].spell!;
  const y = LANE_Y[sp.lane];
  m.events.push({ type: "blast", x: sp.x, y, kind: s.kind, radius: s.radius });
  for (const u of m.units) {
    if (u.side === sp.side || u.lane !== sp.lane || u.hp <= 0) continue;
    if (Math.abs(u.x - sp.x) <= s.radius) {
      if (s.freeze) u.frozen = s.freeze;
      hurtUnit(m, u, s.dmg * sp.power);
    }
  }
  const enemy = -sp.side as Side;
  if (s.kind === "meteor" && Math.abs(CASTLE_X[enemy] - sp.x) <= s.radius + 20) {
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

function stepUnit(m: Match, u: Unit, dt: number) {
  u.flash = Math.max(0, u.flash - dt);
  if (u.spawn > 0) { u.spawn -= dt; return; }
  if (u.frozen > 0) { u.frozen -= dt; u.moving = false; return; }
  u.slow = Math.max(0, u.slow - dt);
  const fury = m.opp.modifier.id === "fury" ? 1.3 : 1;
  const k = (u.slow > 0 ? 0.55 : 1) * fury;
  u.cd -= dt * k;

  if (u.atk > 0) {
    u.atk -= dt * k;
    u.moving = false;
    // damage keluar di tengah ayunan, bukan di awal
    if (!u.hitDone && u.atk <= 0.22 && u.target !== null) {
      u.hitDone = true;
      if (u.s.ranged) {
        const t = u.target === "castle" ? null : m.units.find((o) => o.id === u.target);
        const x1 = t ? t.x : CASTLE_X[-u.side as Side] - u.side * 22;
        const y1 = t ? unitY(t) - t.s.size * 0.45 : LANE_Y[u.lane] - 30;
        const y0 = unitY(u) - u.s.size * (u.s.flying ? 0.85 : 0.45);
        m.shots.push({
          side: u.side, kind: u.s.ranged, x0: u.x + u.side * 14, y0, x1, y1, t: 0, dur: 0.22,
          dmg: u.dmg, target: u.target, splash: u.s.splash ?? 0, slow: u.s.slow ?? 0, lane: u.lane,
        });
        m.events.push({ type: "shot", kind: u.s.ranged });
      } else {
        impact(m, u.side, u.target, u.lane, u.dmg, u.s.splash ?? 0, u.s.slow ?? 0);
      }
    }
    return;
  }

  const foeSide = -u.side as Side;
  const tgt = findTarget(m, u);
  const gateDist = (GATE_X[foeSide] - u.x) * u.side;
  const inReach = tgt && Math.abs(tgt.x - u.x) <= u.s.range;

  if (inReach || (!tgt && gateDist <= u.s.range) || (tgt && gateDist <= u.s.range && u.s.siege)) {
    u.moving = false;
    if (u.cd <= 0) {
      u.cd = u.s.cd;
      u.atk = 0.5;
      u.hitDone = false;
      u.target = inReach ? tgt!.id : "castle";
    }
    return;
  }

  // Posisi tahan: kumpulkan pasukan di depan benteng sebelum menyerbu
  if (u.side === 1 && m.hold) {
    const line = HOLD_X - (u.s.ranged ? 26 : 0);
    const chasing = tgt && tgt.x <= HOLD_X + 40;
    if (!chasing && u.x >= line - 1) {
      u.moving = u.x > line + 2; // yang sudah maju mundur ke garis tahan
      if (u.moving) u.x -= u.s.speed * k * dt;
      return;
    }
  }

  const dir = tgt && (tgt.x - u.x) * u.side < 0 ? -u.side : u.side;
  u.x += dir * u.s.speed * k * dt;
  u.moving = true;
  u.anim += dt * k * (u.s.speed / 4.6);
}

function castleFire(m: Match, side: Side, dt: number) {
  const a = army(m, side);
  a.cool -= dt;
  if (a.cool > 0) return;
  let best: Unit | null = null;
  let bd: number = CASTLE_RANGE;
  for (const u of m.units) {
    if (u.side === side || u.hp <= 0) continue;
    const d = (u.x - GATE_X[side]) * side;
    if (d < bd) { bd = d; best = u; }
  }
  if (!best) return;
  a.cool = 0.85;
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
  if (swarm && s.splash) score += 4;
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
  const affordable = a.hand.map((id, i) => ({ id, i, c: CARDS[id] })).filter((h) => h.c.cost <= a.elixir);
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
  const foes = m.units.filter((u) => u.side === enemy && u.lane === hot);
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

  // 3) Menyerang: kumpulkan eliksir, tank dulu, lalu pendukung
  if (!memo.push && a.elixir >= Math.min(9.6, patience)) {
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

export function step(m: Match, dt: number) {
  if (m.winner !== null) return;
  m.t += dt;
  m.timeLeft -= dt;

  if (!m.double && m.timeLeft <= DOUBLE_AT) {
    m.double = true;
    m.events.push({ type: "banner", text: "ELIKSIR 2x", sub: "Satu menit terakhir" });
  }
  if (m.timeLeft <= 0) {
    const a = m.me.hp / m.me.max;
    const b = m.foe.hp / m.foe.max;
    if (!m.overtime && Math.abs(a - b) < 0.05) {
      m.overtime = true;
      m.timeLeft = OVERTIME;
      m.events.push({ type: "banner", text: "BABAK PENENTU", sub: "Benteng kini rapuh" });
    } else {
      finish(m, Math.abs(a - b) < 0.001 ? 0 : a > b ? 1 : -1);
      return;
    }
  }

  const rate = (dt / ELIXIR_SEC) * (m.double ? 2 : 1) * (m.opp.modifier.id === "flood" ? 1.4 : 1);
  m.me.elixir = Math.min(10, m.me.elixir + rate);
  m.foe.elixir = Math.min(10, m.foe.elixir + rate * m.opp.elixirRate);

  if (m.aiEnabled) {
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
    if (s.t >= s.dur) impact(m, s.side, s.target, s.lane, s.dmg * (s.target === "castle" && m.overtime ? 1.6 : 1), s.splash, s.slow);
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
