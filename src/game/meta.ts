// Lapisan "ayo sekali lagi": tantangan stage, misi harian, kalender hadiah. Murni data.
import { getOpponent } from "./data";

export interface MatchStats {
  won: boolean;
  crowns: number;
  kills: number;
  time: number;
  combo: number;
  ulti: number;
  loot: number;
  played: number;
  myLeft: number;
  tower: boolean;
}

export interface Challenge {
  text: string;
  gold: number;
  done: (s: MatchStats) => boolean;
}

/** Satu target tambahan per stage. Hadiahnya sekali saja. */
export function challengeFor(level: number): Challenge | null {
  if (level < 2) return null;
  const opp = getOpponent(level);
  const gold = 40 + level * 8;
  const fast = opp.kind === "rush" ? 60 : opp.kind === "boss" ? 120 : 90;
  const list: Omit<Challenge, "gold">[] = [
    { text: `Menang di bawah ${fast} detik`, done: (s) => s.time <= fast },
    { text: "Sisakan benteng 70% atau lebih", done: (s) => s.myLeft >= 70 },
    { text: "Raih combo 3x", done: (s) => s.combo >= 3 },
    { text: "Tumbangkan 14 musuh", done: (s) => s.kills >= 14 },
    { text: "Pakai jurus hero 2 kali", done: (s) => s.ulti >= 2 },
  ];
  const c = list[(level * 3) % list.length];
  return { gold, text: c.text, done: (s) => s.won && c.done(s) };
}

export type QuestId = "win" | "kills" | "ulti" | "played" | "crown3" | "loot" | "combo" | "floor";
export interface Quest { id: QuestId; progress: number; claimed: boolean }

export const QUESTS: Record<QuestId, { text: string; goal: number; gain: (s: MatchStats) => number; from: number }> = {
  win: { text: "Menangkan 3 pertempuran", goal: 3, from: 1, gain: (s) => (s.won ? 1 : 0) },
  kills: { text: "Tumbangkan 40 musuh", goal: 40, from: 1, gain: (s) => s.kills },
  ulti: { text: "Pakai jurus hero 4 kali", goal: 4, from: 1, gain: (s) => s.ulti },
  played: { text: "Mainkan 35 kartu", goal: 35, from: 1, gain: (s) => s.played },
  crown3: { text: "Menang dengan 3 bintang", goal: 1, from: 1, gain: (s) => (!s.tower && s.won && s.crowns === 3 ? 1 : 0) },
  loot: { text: "Tangkap 1 Goblin Emas", goal: 1, from: 5, gain: (s) => s.loot },
  combo: { text: "Raih combo 3x di 2 pertempuran", goal: 2, from: 1, gain: (s) => (s.combo >= 3 ? 1 : 0) },
  floor: { text: "Taklukkan 3 lantai Menara", goal: 3, from: 5, gain: (s) => (s.tower && s.won ? 1 : 0) },
};

/** Tiga misi berbeda, ditentukan tanggal. */
export function dailyQuests(date: string, level: number): Quest[] {
  let seed = [...date].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 2147483647, 7);
  const pool = (Object.keys(QUESTS) as QuestId[]).filter((id) => level >= QUESTS[id].from && id !== "win");
  const picked: QuestId[] = ["win"];
  while (picked.length < 3) {
    seed = (seed * 16807) % 2147483647;
    picked.push(...pool.splice(seed % pool.length, 1));
  }
  return picked.map((id) => ({ id, progress: 0, claimed: false }));
}

export const questReward = (level: number) => 50 + Math.min(level, 40) * 6;
export const LOGIN_DAYS = 7;
/** Peluang peti naik tingkat, dan jaminan setelah sekian peti biasa. */
export const LUCKY_CHANCE = 0.18;
export const LUCKY_PITY = 5;
export const JACKPOT_CHANCE = 0.1;
