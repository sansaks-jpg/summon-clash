// Simulasi kampanye dengan bot: progresi kartu nyata (hadiah, peti, upgrade) lalu uji tiap babak.
import { getOpponent, START_DECK, type CardId } from "../src/game/data";
import { createMatch, step, think, useUlti, type Match } from "../src/game/engine";
import { newRun, rollOffer, towerOpponent, type TowerRun } from "../src/game/tower";
import { applyResult, claimPending, upgradeCard, canUpgrade, type Save } from "../src/game/save";

let seed = 7;
const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
Math.random = rng;

function play(s: Save, level: number, skill: number, assist: number) {
  const m: Match = createMatch(getOpponent(level), s.deck, s.levels, { rng, hero: s.hero, assist });
  const memo: { push: Match["aiPush"] } = { push: null };
  let t = 0;
  while (m.winner === null) {
    step(m, 1 / 20);
    t -= 1 / 20;
    if (t <= 0) {
      t = 0.8;
      think(m, 1, skill, 7, memo);
      if (m.rage >= 100 && m.units.some((u) => u.side === -1)) useUlti(m);
    }
    m.events.length = 0;
  }
  return m;
}

const RUNS = 30;
const SKILL = Number(process.env.SKILL ?? 0.8);
let s: Save = {
  level: 1, gold: 0, trophies: 0, streak: 0, chest: 0, chestsOpened: 0, deck: START_DECK.slice() as CardId[], levels: {}, copies: {},
  stars: {}, fails: 0, hero: "roar", pending: [], lastDaily: "", lastWinDay: "", speed: 1, tutorialDone: true, music: false, sound: false, tips: [], musicVol: 0, sfxVol: 0, logins: 0, pity: 0, questDay: "", quests: [], challenges: [], tower: null, towerBest: 0,
};
for (let level = 1; level <= 40; level++) {
  let wins = 0;
  let time = 0;
  for (let i = 0; i < RUNS; i++) {
    const m = play(s, level, SKILL, Number(process.env.ASSIST ?? 0));
    if (m.winner === 1) wins++;
    time += m.t;
  }
  const lv = s.deck.reduce((n, c) => n + (s.levels[c] ?? 1), 0) / s.deck.length;
  console.log(`babak ${level}\t${getOpponent(level).kind.padEnd(6)}\tmenang ${Math.round((wins / RUNS) * 100)}%\t${Math.round(time / RUNS)}s\tlevel kartu ${lv.toFixed(1)}`);
  // lanjutkan progresi seolah menang 2 mahkota
  s = applyResult(s, 1, 2, level).save;
  while (s.pending.length) s = claimPending(s, 0);
  for (let again = true; again; ) {
    again = false;
    for (const id of [...s.deck].sort((a, b) => (s.levels[a] ?? 1) - (s.levels[b] ?? 1))) {
      if (canUpgrade(s, id)) { s = upgradeCard(s, id); again = true; break; }
    }
  }
}

// Menara Abadi: sampai lantai berapa bot bisa mendaki (pasukan dari akhir kampanye)
const climbs: number[] = [];
const avg = s.deck.reduce((n, c) => n + (s.levels[c] ?? 1), 0) / s.deck.length;
for (let i = 0; i < 40; i++) {
  let run: TowerRun = newRun();
  while (run.floor < 40) {
    const m = createMatch(towerOpponent(run.floor, avg), s.deck, s.levels, { rng, hero: s.hero, relics: run.relics, hpFrac: run.hp });
    const memo: { push: Match["aiPush"] } = { push: null };
    let t = 0;
    while (m.winner === null) {
      step(m, 1 / 20);
      t -= 1 / 20;
      if (t <= 0) {
        t = 0.8;
        think(m, 1, SKILL, 7, memo);
        if (m.rage >= 100 && m.units.some((u) => u.side === -1)) useUlti(m);
      }
      m.events.length = 0;
    }
    if (m.winner !== 1) break;
    run = { ...run, floor: run.floor + 1, hp: Math.min(1, m.me.hp / m.me.max + 0.15) };
    const offer = rollOffer(run, rng);
    const id = offer[Math.floor(rng() * offer.length)];
    if (id === "mend") run.hp = Math.min(1, run.hp + 0.3);
    else run.relics = [...run.relics, id];
  }
  climbs.push(run.floor - 1);
}
climbs.sort((a, b) => a - b);
console.log(`menara: median lantai ${climbs[20]}, 10% terbawah ${climbs[4]}, 10% teratas ${climbs[36]}, maks ${climbs[39]}`);
