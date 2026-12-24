// Bot melawan AI di tiap babak, untuk mengecek keseimbangan.
import { getOpponent } from "../src/game/data";
import { createMatch, step, think, setStance, useUlti, collectCrate, type Match } from "../src/game/engine";
import { fillDeck, type Save } from "../src/game/save";

function rngFrom(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

for (const skill of [0.35, 0.8]) {
  console.log(`--- bot skill ${skill} ---`);
  for (const level of [1, 2, 3, 4, 5, 6, 8, 10, 13, 16]) {
    let win = 0, time = 0;
    const N = 60;
    for (let i = 0; i < N; i++) {
      const cardLv = 1 + Math.floor(level / 4);
      const save = { level } as Save;
      const deck = fillDeck(save, level > 8 ? ["lion", "dragon", "owl", "turtle", "frog", "meteor"] : ["cat", "trio", "owl"]);
      const m: Match = createMatch(getOpponent(level), deck, Object.fromEntries(deck.map((c) => [c, cardLv])), { rng: rngFrom(i * 977 + level) });
      const memo = { push: m.aiPush };
      let think_t = 0;
      while (m.winner === null) {
        think_t -= 1 / 40;
        if (think_t <= 0) {
          think_t = 1;
          think(m, 1, skill, 7, memo);
          if (m.rage >= 100) useUlti(m);
          if (m.crates.length && skill > 0.5) collectCrate(m, m.crates[0].id);
          setStance(m, "charge");
        }
        step(m, 1 / 40);
        m.events.length = 0;
      }
      if (m.winner === 1) win++;
      time += m.t;
    }
    console.log(`babak ${level}: menang ${Math.round((win / N) * 100)}%  durasi ${Math.round(time / N)}s`);
  }
}
