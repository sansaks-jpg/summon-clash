// Menara Abadi: pendakian tanpa ujung. HP benteng terbawa, tiap lantai memilih satu berkah.
import { MODIFIERS, cardPower, getOpponent, type Modifier, type Opponent } from "./data";
import { RELICS, RELIC_IDS, type RelicId } from "./relics";

export interface TowerRun {
  floor: number; // lantai yang sedang dihadapi
  hp: number; // 0..1
  relics: RelicId[];
  /** pilihan berkah yang menunggu (kosong = siap bertarung) */
  offer: RelicId[];
  gold: number;
}

export const TOWER_UNLOCK = 4; // stage yang harus diselesaikan
export const newRun = (): TowerRun => ({ floor: 1, hp: 1, relics: [], offer: [], gold: 0 });
export const towerGold = (floor: number) => 25 + floor * 12;

export function towerOpponent(floor: number, avgLevel: number): Opponent {
  const boss = floor % 5 === 0;
  // meminjam panglima dari kampanye: lantai tinggi membuka pasukan musuh yang lebih beragam
  const pool = [11, 12, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25];
  // bos bergiliran: tiap 5 lantai meminjam bos bab berikutnya
  const src = boss ? 10 * (((floor / 5 - 1) % 4) + 1) : floor <= 2 ? floor + 3 : pool[(floor * 3) % pool.length];
  const base = getOpponent(src);
  const rules: Modifier["id"][] = ["fury", "meteor", "glass", "drought", "flood"];
  return {
    ...base,
    level: 10 + floor,
    isBoss: boss,
    kind: boss ? "boss" : "normal",
    modifier: MODIFIERS[floor >= 3 && !boss ? rules[floor % rules.length] : "none"],
    // mengikuti level kartumu, jadi yang menentukan adalah berkah dan cara mainmu
    power: cardPower(avgLevel) * 0.95 * Math.pow(1.088, floor - 1) * (boss ? 0.88 : 1),
    skill: Math.min(1, 0.45 + floor * 0.06),
    crystalRate: Math.min(1.5, 0.95 + floor * 0.028),
    castleHp: 1400 + floor * 170,
    duration: boss ? 150 : 110,
    feats: { miners: true, stance: true, altar: true, crates: true },
    surges: floor >= 4 ? (floor >= 9 ? [35, 75] : [55]) : [],
    enrage: floor >= 3,
  };
}

/** Tiga berkah acak. Makin tinggi lantai, makin sering yang langka. */
export function rollOffer(run: TowerRun, rng: () => number = Math.random): RelicId[] {
  const count = (id: RelicId) => run.relics.filter((r) => r === id).length;
  const pool = RELIC_IDS.filter((id) => count(id) < RELICS[id].max && !(id === "mend" && run.hp > 0.85));
  const weight = (id: RelicId) => [10, 4 + run.floor * 0.3, 0.8 + run.floor * 0.22][RELICS[id].tier];
  const out: RelicId[] = [];
  while (out.length < 3 && pool.length) {
    let r = rng() * pool.reduce((n, id) => n + weight(id), 0);
    const i = Math.max(0, pool.findIndex((id) => (r -= weight(id)) <= 0));
    out.push(...pool.splice(i, 1));
  }
  return out;
}
