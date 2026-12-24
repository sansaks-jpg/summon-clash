// Uji keseimbangan kartu: pertandingan cermin bot vs bot, pasukan acak, tanpa bonus sepihak.
// Menang% sebuah kartu = hasil semua pasukan yang membawanya (50% = pas).
import { CARDS, PLAYER_CARDS, getOpponent, type CardId, type Opponent } from "../src/game/data";
import { createMatch, step, think, type Match } from "../src/game/engine";

let seed = Number(process.env.SEED ?? 11);
const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const GAMES = Number(process.env.GAMES ?? 1500);

// POOL=all menguji kartu musuh juga (kecuali bos, goblin emas, dan kerangka panggilan)
const POOL: CardId[] = process.env.POOL === "all"
  ? (Object.keys(CARDS) as CardId[]).filter((id) => !["boss", "loot", "minion"].includes(id))
  : PLAYER_CARDS;
const pick = () => {
  const pool = POOL.slice();
  return Array.from({ length: 6 }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
};

function duel(a: CardId[], b: CardId[]) {
  const opp: Opponent = { ...getOpponent(11), deck: b, power: 1, skill: 0.8, crystalRate: 1, castleHp: 2300, patience: 7, kind: "normal", surges: [], enrage: false };
  const m: Match = createMatch(opp, a, {}, { rng, fair: true });
  m.opp.feats = { miners: true, stance: false, altar: true, crates: false };
  const memo: { push: Match["aiPush"] } = { push: null };
  let t = rng();
  while (m.winner === null) {
    step(m, 1 / 20);
    t -= 1 / 20;
    if (t <= 0) {
      t = (1.5 - 0.8 * 0.9) * (0.8 + rng() * 0.4);
      think(m, 1, 0.8, 7, memo);
    }
    m.events.length = 0;
  }
  return m;
}

const score: Record<string, [number, number]> = {};
let side = 0, len = 0;
for (let g = 0; g < GAMES; g++) {
  const a = pick(), b = pick();
  for (const [x, y] of [[a, b], [b, a]]) {
    const m = duel(x, y);
    len += m.t;
    const r = m.winner === 1 ? 1 : m.winner === 0 ? 0.5 : 0;
    side += r;
    for (const [deck, v] of [[x, r], [y, 1 - r]] as const)
      for (const id of deck) {
        score[id] ??= [0, 0];
        score[id][0] += v;
        score[id][1]++;
      }
  }
}
console.log(`sisi kiri menang ${((side / GAMES / 2) * 100).toFixed(1)}%, rata-rata ${(len / GAMES / 2).toFixed(0)} dtk`);
console.log(
  POOL.map((id) => ({ id, w: (score[id][0] / score[id][1]) * 100 }))
    .sort((a, b) => b.w - a.w)
    .map((c) => `${c.id.padEnd(10)} ${CARDS[c.id].cost}  ${c.w.toFixed(1)}%`)
    .join("\n"),
);
