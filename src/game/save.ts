import {
  CARDS, CHEST_CROWNS, DECK_SIZE, HEROES, HERO_IDS, MAX_CARD_LEVEL, PLAYER_CARDS, RARITY, START_DECK, UNLOCK_AT,
  copiesNeeded, getOpponent, rarityOf, upgradeCost, type CardId, type HeroId,
} from "./data";
import { JACKPOT_CHANCE, LOGIN_DAYS, LUCKY_CHANCE, LUCKY_PITY, QUESTS, challengeFor, dailyQuests, questReward, type MatchStats, type Quest } from "./meta";
import { newRun, rollOffer, towerGold, type TowerRun } from "./tower";
import { RELICS, type RelicId } from "./relics";

export interface CardDrop { id: CardId; n: number }
export type ChestTier = "wood" | "gold" | "magic";

/** Hadiah yang belum diambil. Disimpan agar tidak hilang kalau game ditutup. */
export type Pending =
  | { kind: "unlock"; card: CardId }
  | { kind: "hero"; hero: HeroId }
  | { kind: "draft"; options: CardDrop[] }
  | { kind: "chest"; tier: ChestTier; title: string; gold: number; cards: CardDrop[]; lucky?: boolean };

export interface Save {
  level: number; // babak yang sedang dihadapi
  gold: number;
  trophies: number;
  streak: number;
  chest: number; // mahkota terkumpul
  chestsOpened: number;
  deck: CardId[];
  levels: Partial<Record<CardId, number>>;
  copies: Partial<Record<CardId, number>>;
  stars: Record<number, number>;
  fails: number; // kalah beruntun di babak saat ini
  hero: HeroId;
  pending: Pending[];
  lastDaily: string;
  lastWinDay: string;
  speed: number;
  tutorialDone: boolean;
  /** stage yang penjelasan fitur barunya sudah dibaca */
  tips: number[];
  music: boolean;
  sound: boolean;
  musicVol: number; // 0..1
  sfxVol: number; // 0..1
  /** jumlah hadiah harian yang sudah diambil (tidak pernah direset) */
  logins: number;
  /** peti beruntun tanpa naik tingkat */
  pity: number;
  questDay: string;
  quests: Quest[];
  /** stage yang tantangannya sudah selesai */
  challenges: number[];
  tower: TowerRun | null;
  towerBest: number; // lantai tertinggi yang ditaklukkan
  /** mode uji: semua kartu terbuka */
  unlockAll: boolean;
}

const KEY = "summonClash_web_v2";

const fresh = (): Save => ({
  level: 1, gold: 0, trophies: 0, streak: 0, chest: 0, chestsOpened: 0,
  deck: START_DECK.slice(), levels: {}, copies: {}, stars: {}, fails: 0, hero: "roar", pending: [],
  lastDaily: "", lastWinDay: "", speed: 1, tutorialDone: false, tips: [], music: true, sound: true, musicVol: 0.7, sfxVol: 0.9,
  logins: 0, pity: 0, questDay: "", quests: [], challenges: [], tower: null, towerBest: 0, unlockAll: false,
});

export const today = () => new Date().toLocaleDateString("en-CA");

export const isUnlocked = (s: Save, id: CardId) => s.unlockAll || s.level > (UNLOCK_AT[id] ?? 0);
export const heroUnlocked = (s: Save, id: HeroId) => s.level > HEROES[id].unlock;
export const cardLevel = (s: Save, id: CardId) => s.levels[id] ?? 1;
export const cardCopies = (s: Save, id: CardId) => s.copies[id] ?? 0;

export function canUpgrade(s: Save, id: CardId) {
  const l = cardLevel(s, id);
  return isUnlocked(s, id) && l < MAX_CARD_LEVEL && cardCopies(s, id) >= copiesNeeded(l) && s.gold >= upgradeCost(l);
}
export const upgradableCount = (s: Save) => PLAYER_CARDS.filter((id) => canUpgrade(s, id)).length;

export function upgradeCard(s: Save, id: CardId): Save {
  if (!canUpgrade(s, id)) return s;
  const l = cardLevel(s, id);
  return {
    ...s,
    gold: s.gold - upgradeCost(l),
    levels: { ...s.levels, [id]: l + 1 },
    copies: { ...s.copies, [id]: cardCopies(s, id) - copiesNeeded(l) },
  };
}

/** Lengkapi pasukan sampai 6 kartu (atau sebanyak yang sudah terbuka). */
export function fillDeck(s: Save, deck: CardId[]): CardId[] {
  const out = deck.slice(0, DECK_SIZE);
  for (const id of PLAYER_CARDS) {
    if (out.length >= DECK_SIZE) break;
    if (!out.includes(id) && isUnlocked(s, id)) out.push(id);
  }
  return out.length ? out : START_DECK.slice();
}

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!raw || typeof raw !== "object") return fresh();
    const s: Save = { ...fresh(), ...raw };
    for (const k of ["level", "gold", "trophies", "streak", "chest", "chestsOpened", "fails"] as const) {
      s[k] = Math.max(0, Math.floor(Number(s[k]) || 0));
    }
    s.level = Math.max(1, s.level);
    const deck = Array.isArray(s.deck)
      ? [...new Set(s.deck)].filter((c) => PLAYER_CARDS.includes(c) && CARDS[c] && isUnlocked(s, c))
      : [];
    s.deck = fillDeck(s, deck);
    for (const k of ["levels", "copies", "stars"] as const) if (!s[k] || typeof s[k] !== "object") s[k] = {};
    if (!Array.isArray(s.pending)) s.pending = [];
    if (!Array.isArray(s.tips)) s.tips = [];
    if (!HERO_IDS.includes(s.hero) || !heroUnlocked(s, s.hero)) s.hero = "roar";
    for (const k of ["musicVol", "sfxVol"] as const) s[k] = Math.max(0, Math.min(1, Number.isFinite(s[k]) ? s[k] : fresh()[k]));
    s.speed = [1, 1.5, 2].includes(s.speed) ? s.speed : 1;
    for (const k of ["logins", "pity", "towerBest"] as const) s[k] = Math.max(0, Math.floor(Number(s[k]) || 0));
    if (!Array.isArray(s.challenges)) s.challenges = [];
    if (!Array.isArray(s.quests)) s.quests = [];
    s.quests = s.quests.filter((q) => QUESTS[q?.id]);
    if (s.tower && (!Array.isArray(s.tower.relics) || !Array.isArray(s.tower.offer) || !(s.tower.hp > 0))) s.tower = null;
    return s;
  } catch {
    return fresh();
  }
}

export function storeSave(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* penyimpanan diblokir: game tetap bisa dimainkan */
  }
}

export function resetSave(): Save {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* penyimpanan diblokir */
  }
  return fresh();
}

/** Ambil `count` kartu berbeda; kartu di pasukan lebih sering muncul. */
function rollCards(s: Save, count: number, mult: number, first?: CardId): CardDrop[] {
  const pool = PLAYER_CARDS.filter((id) => isUnlocked(s, id) && cardLevel(s, id) < MAX_CARD_LEVEL && id !== first);
  const picked: CardId[] = first ? [first] : [];
  while (picked.length < count && pool.length) {
    const weights = pool.map((id) => (s.deck.includes(id) ? 3 : 1));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    const i = weights.findIndex((w) => (r -= w) <= 0);
    picked.push(...pool.splice(Math.max(0, i), 1));
  }
  return picked.map((id) => ({ id, n: Math.max(1, Math.round(RARITY[rarityOf(id)].copies * mult)) }));
}

/** Peti bisa "beruntung": naik satu tingkat. Dijamin setelah beberapa peti biasa. */
function makeChest(s: Save, tier: ChestTier, title: string, gold: number, count: number, mult: number): Pending {
  const lucky = tier !== "magic" && (s.pity >= LUCKY_PITY - 1 || Math.random() < LUCKY_CHANCE);
  s.pity = lucky ? 0 : s.pity + (tier === "magic" ? 0 : 1);
  return {
    kind: "chest",
    tier: lucky ? (tier === "wood" ? "gold" : "magic") : tier,
    title: lucky ? "Peti Beruntung!" : title,
    gold: Math.round(gold * (lucky ? 1.7 : 1)),
    cards: rollCards(s, count + (lucky ? 1 : 0), mult * (lucky ? 1.5 : 1)),
    lucky,
  };
}

export interface Reward {
  won: boolean;
  draw: boolean;
  replay: boolean;
  crowns: number;
  gold: number;
  trophies: number;
  firstWin: boolean;
  streak: number;
  jackpot?: boolean;
  /** emas tambahan dari Goblin Emas */
  loot?: number;
  challenge?: number;
  tower?: { floor: number; best: number; record: boolean; over: boolean };
}

export function applyResult(s: Save, winner: number, crowns: number, level: number): { save: Save; reward: Reward } {
  const next: Save = { ...s, pending: s.pending.slice() };
  const won = winner === 1;
  const draw = winner === 0;
  const replay = level < s.level;
  const opp = getOpponent(level);
  const firstWin = won && s.lastWinDay !== today();
  let gold: number;
  let trophies = 0;
  let jackpot = false;

  if (won) {
    next.streak = s.streak + 1;
    gold = 50 + level * 9 + crowns * 8 + Math.min(50, (next.streak - 1) * 10);
    if (opp.kind === "bounty") gold *= 2;
    if (firstWin) { gold *= 2; next.lastWinDay = today(); }
    jackpot = level > 2 && Math.random() < JACKPOT_CHANCE;
    if (jackpot) gold *= 3;
    const newStars = Math.max(0, crowns - (s.stars[level] ?? (replay ? 1 : 0)));
    next.stars = { ...s.stars, [level]: Math.max(crowns, s.stars[level] ?? 0) };
    next.chest = s.chest + (replay ? newStars : crowns);

    if (replay) {
      gold = Math.round(gold * 0.4);
    } else {
      trophies = 28 + crowns * 2;
      next.level = level + 1;
      next.fails = 0;
      const unlocked = PLAYER_CARDS.find((c) => !isUnlocked(s, c) && isUnlocked(next, c));
      const hero = HERO_IDS.find((h) => !heroUnlocked(s, h) && heroUnlocked(next, h));
      next.deck = fillDeck(next, next.deck);
      if (unlocked) next.pending.push({ kind: "unlock", card: unlocked });
      if (hero) next.pending.push({ kind: "hero", hero });
      const mult = opp.kind === "elite" || opp.kind === "boss" ? 1.5 : 1;
      const options = rollCards(next, 3, mult, unlocked);
      if (options.length) next.pending.push({ kind: "draft", options });
      if (opp.kind === "boss") {
        next.pending.push(makeChest(next, "magic", "Peti Bos", 200 + level * 20, 4, 2));
      }
    }
    if (next.chest >= CHEST_CROWNS) {
      next.chest -= CHEST_CROWNS;
      next.chestsOpened = s.chestsOpened + 1;
      next.pending.push(makeChest(next, "gold", "Peti Mahkota", 80 + level * 14, 3, 1.25));
    }
  } else {
    if (!draw) next.streak = 0;
    if (!replay && !draw) next.fails = s.fails + 1;
    gold = 15 + level * 2;
    trophies = draw ? 0 : -Math.min(s.trophies, 12);
  }
  next.gold = s.gold + gold;
  next.trophies = s.trophies + trophies;
  return { save: next, reward: { won, draw, replay, crowns, gold, trophies, firstWin, streak: next.streak, jackpot } };
}

/** Hadiah harian: kalender 7 hari, hari ke-7 peti sihir. Bolos tidak mengulang dari awal. */
export function claimDaily(s: Save): Save {
  if (s.lastDaily === today()) return s;
  const day = (s.logins % LOGIN_DAYS) + 1;
  const next: Save = { ...s, lastDaily: today(), logins: s.logins + 1 };
  const tier: ChestTier = day === LOGIN_DAYS ? "magic" : day >= 4 ? "gold" : "wood";
  const gold = Math.round((40 + s.level * 8) * (1 + (day - 1) * 0.25));
  const chest = makeChest(next, tier, `Hadiah Hari ke-${day}`, gold, day === LOGIN_DAYS ? 4 : 2, day === LOGIN_DAYS ? 2 : 1);
  return { ...next, pending: [...s.pending, chest] };
}

/** Pastikan misi sesuai hari ini. */
export function refreshQuests(s: Save): Save {
  return s.questDay === today() && s.quests.length ? s : { ...s, questDay: today(), quests: dailyQuests(today(), s.level) };
}

export function claimQuest(s: Save, i: number): Save {
  const q = s.quests[i];
  if (!q || q.claimed || q.progress < QUESTS[q.id].goal) return s;
  const next: Save = { ...s, quests: s.quests.map((x, k) => (k === i ? { ...x, claimed: true } : x)) };
  // menyelesaikan ketiganya membuka peti bonus
  const all = next.quests.every((x) => x.claimed);
  const chest = makeChest(next, all ? "gold" : "wood", all ? "Bonus Semua Misi" : "Hadiah Misi", questReward(s.level) * (all ? 2 : 1), all ? 3 : 1, 1.2);
  return { ...next, pending: [...s.pending, chest] };
}

/** Catat misi, tantangan stage, dan jarahan setelah pertempuran. */
export function applyExtras(s: Save, stats: MatchStats, level: number, reward: Reward): { save: Save; reward: Reward } {
  const next = refreshQuests({ ...s });
  next.quests = next.quests.map((q) => ({ ...q, progress: Math.min(QUESTS[q.id].goal, q.progress + QUESTS[q.id].gain(stats)) }));
  const out = { ...reward };
  if (stats.loot) {
    out.loot = stats.loot * (60 + level * 6);
    next.gold += out.loot;
  }
  const ch = stats.tower ? null : challengeFor(level);
  if (ch && !next.challenges.includes(level) && ch.done(stats)) {
    out.challenge = ch.gold;
    next.gold += ch.gold;
    next.challenges = [...next.challenges, level];
  }
  return { save: next, reward: out };
}

export const startTower = (s: Save): Save => (s.tower ? s : { ...s, tower: newRun() });

export function pickRelic(s: Save, id: RelicId): Save {
  const run = s.tower;
  if (!run || !run.offer.includes(id)) return s;
  const hp = id === "mend" ? Math.min(1, run.hp + 0.3) : run.hp;
  return { ...s, tower: { ...run, hp, offer: [], relics: RELICS[id].id === "mend" ? run.relics : [...run.relics, id] } };
}

/** Keluar di tengah lantai: benteng terkena penalti supaya tidak bisa diulang gratis. */
export function fleeTower(s: Save): Save {
  return s.tower ? { ...s, tower: { ...s.tower, hp: Math.max(0.05, s.tower.hp - 0.1) } } : s;
}

export function applyTower(s: Save, stats: MatchStats): { save: Save; reward: Reward } {
  const run = s.tower ?? newRun();
  const next: Save = { ...s, pending: s.pending.slice() };
  const floor = run.floor;
  const record = stats.won && floor > s.towerBest;
  let gold = 0;
  if (stats.won) {
    gold = towerGold(floor);
    next.towerBest = Math.max(s.towerBest, floor);
    const after: TowerRun = { ...run, floor: floor + 1, hp: Math.min(1, stats.myLeft / 100 + 0.15), gold: run.gold + gold, offer: [] };
    after.offer = rollOffer(after);
    next.tower = after;
    if (floor % 5 === 0) next.pending.push(makeChest(next, "gold", `Peti Menara Lantai ${floor}`, 60 + floor * 15, 3, 1 + floor / 10));
    else if (floor % 2 === 0) {
      const options = rollCards(next, 3, 1);
      if (options.length) next.pending.push({ kind: "draft", options });
    }
  } else {
    next.tower = null;
    gold = 10 + (floor - 1) * 5;
  }
  next.gold = s.gold + gold;
  return {
    save: next,
    reward: {
      won: stats.won, draw: false, replay: true, crowns: stats.crowns, gold, trophies: 0, firstWin: false, streak: s.streak,
      tower: { floor, best: next.towerBest, record, over: !stats.won },
    },
  };
}

/** Ambil hadiah paling depan. `choice` dipakai untuk pilihan kartu. */
export function claimPending(s: Save, choice = 0): Save {
  const [p, ...rest] = s.pending;
  if (!p) return s;
  const next: Save = { ...s, pending: rest, copies: { ...s.copies } };
  const add = (d: CardDrop) => (next.copies[d.id] = (next.copies[d.id] ?? 0) + d.n);
  if (p.kind === "draft" && p.options.length) add(p.options[Math.min(choice, p.options.length - 1)]);
  if (p.kind === "chest") {
    next.gold += p.gold;
    p.cards.forEach(add);
  }
  return next;
}
