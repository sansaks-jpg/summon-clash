// Uji keseimbangan tanpa tampilan: npm exec esbuild lalu jalankan dengan node.
import { CARDS, START_DECK, getOpponent, type CardId } from "../src/game/data";
import { createMatch, playCard, step, think, type Lane, type Match } from "../src/game/engine";

let seed = 1;
const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

type Bot = (m: Match, memo: { push: Match["aiPush"]; wait: number }) => void;
const bots: Record<string, Bot> = {
  diam: () => {},
  asal: (m) => {
    const ok = m.me.hand.map((id, i) => [id, i] as const).filter(([id]) => CARDS[id].cost <= m.me.elixir);
    if (ok.length) {
      const [id, i] = ok[Math.floor(rng() * ok.length)];
      playCard(m, 1, i, (rng() < 0.5 ? 0 : 1) as Lane, CARDS[id].spell ? 120 + rng() * 210 : undefined);
    }
  },
  satuJalur: (m) => {
    const i = m.me.hand.findIndex((id) => !CARDS[id].spell && CARDS[id].cost <= m.me.elixir);
    if (i >= 0) playCard(m, 1, i, 0);
  },
  pintar: (m, memo) => think(m, 1, 0.9, 6, memo),
  turtle: (m, memo) => { m.hold = true; think(m, 1, 0.9, 6, memo); },
  gelombang: (m, memo) => {
    const n = m.units.filter((u) => u.side === 1).length;
    if (n >= 4) m.hold = false;
    else if (n <= 1) m.hold = true;
    think(m, 1, 0.9, 6, memo);
  },
};

const N = 200;
const levels = process.argv.slice(2).map(Number);
for (const L of levels.length ? levels : [1, 2, 3, 5, 7, 10]) {
  const out: string[] = [];
  for (const [name, bot] of Object.entries(bots)) {
    let win = 0, dur = 0;
    for (let n = 0; n < N; n++) {
      seed = 1000 + n * 77 + L;
      const lv = 1 + Math.floor((L - 1) / 3);
      const deck: CardId[] = L > 2 ? ["cat", "trio", "owl", "golem", "dragon", "meteor"] : START_DECK;
      const m = createMatch(getOpponent(L), deck, Object.fromEntries(deck.map((d) => [d, lv])), { rng });
      const memo = { push: null as Match["aiPush"], wait: 0 };
      while (m.winner === null) {
        memo.wait -= 0.05;
        if (memo.wait <= 0) { memo.wait = 0.6; bot(m, memo); }
        step(m, 0.05);
        m.events.length = 0;
      }
      if (m.winner === 1) win++;
      dur += m.t;
    }
    out.push(`${name} ${String(Math.round((win / N) * 100)).padStart(3)}% (${Math.round(dur / N)}s)`);
  }
  console.log(`Babak ${L}: ` + out.join(" | "));
}
