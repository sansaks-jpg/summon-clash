import { CARDS, PLAYER_CARDS, START_DECK, UNLOCK_AT, DECK_SIZE, CHEST_CROWNS, type CardId } from "./data";

export interface Save {
  level: number; // babak yang sedang dihadapi
  gold: number;
  trophies: number;
  streak: number;
  chest: number; // mahkota terkumpul
  chestsOpened: number;
  deck: CardId[];
  levels: Partial<Record<CardId, number>>;
  lastWinDay: string;
  tutorialDone: boolean;
  music: boolean;
  sound: boolean;
}

const KEY = "summonClash_web_v2";

const fresh = (): Save => ({
  level: 1, gold: 0, trophies: 0, streak: 0, chest: 0, chestsOpened: 0,
  deck: START_DECK.slice(), levels: {}, lastWinDay: "", tutorialDone: false, music: true, sound: true,
});

export function isUnlocked(s: Save, id: CardId) {
  return s.level > (UNLOCK_AT[id] ?? 0);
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
    for (const k of ["level", "gold", "trophies", "streak", "chest", "chestsOpened"] as const) {
      s[k] = Math.max(0, Math.floor(Number(s[k]) || 0));
    }
    s.level = Math.max(1, s.level);
    const deck = Array.isArray(s.deck)
      ? [...new Set(s.deck)].filter((c) => PLAYER_CARDS.includes(c) && CARDS[c] && isUnlocked(s, c))
      : [];
    s.deck = fillDeck(s, deck);
    s.levels = s.levels && typeof s.levels === "object" ? s.levels : {};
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

export const today = () => new Date().toLocaleDateString("en-CA");

export interface Reward {
  won: boolean;
  draw: boolean;
  crowns: number;
  gold: number;
  trophies: number;
  firstWin: boolean;
  streak: number;
  chestGold: number;
  unlocked: CardId | null;
}

export function applyResult(s: Save, winner: number, crowns: number, level: number): { save: Save; reward: Reward } {
  const next: Save = { ...s };
  const won = winner === 1;
  const draw = winner === 0;
  const firstWin = won && s.lastWinDay !== today();
  let gold: number;
  let trophies: number;
  let unlocked: CardId | null = null;
  let chestGold = 0;

  if (won) {
    next.streak = s.streak + 1;
    gold = 45 + level * 8 + crowns * 8 + Math.min(50, (next.streak - 1) * 10);
    if (firstWin) { gold *= 2; next.lastWinDay = today(); }
    trophies = 28 + crowns * 2;
    next.level = level + 1;
    next.chest = s.chest + crowns;
    if (next.chest >= CHEST_CROWNS) {
      next.chest -= CHEST_CROWNS;
      next.chestsOpened = s.chestsOpened + 1;
      chestGold = 120 + level * 20;
    }
    unlocked = PLAYER_CARDS.find((c) => !isUnlocked(s, c) && isUnlocked(next, c)) ?? null;
  } else {
    if (!draw) next.streak = 0;
    gold = 15 + level * 2;
    trophies = draw ? 0 : -Math.min(s.trophies, 14);
  }
  next.deck = fillDeck(next, next.deck);
  next.gold = s.gold + gold + chestGold;
  next.trophies = s.trophies + trophies;
  return { save: next, reward: { won, draw, crowns, gold, trophies, firstWin, streak: next.streak, chestGold, unlocked } };
}
