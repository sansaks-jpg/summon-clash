// Menerjemahkan kejadian dari engine menjadi suara.
import { duck, jingle, sfx } from "./audio";
import { CARDS, type CardId, type SpellKind, type Sprite } from "./data";
import type { GameEvent, Match } from "./engine";
import { BOSS_CARDS } from "./expansion";

const MELEE: Partial<Record<Sprite, "blade" | "heavy" | "bite">> = {
  cat: "blade", rabbit: "blade", goblin: "blade", skel: "blade", miner: "blade",
  golem: "heavy", rhino: "heavy", lion: "heavy", boss: "heavy", troll: "heavy", orc: "heavy",
  bat: "bite", bee: "bite", wolf: "bite",
  raccoon: "blade", shieldgob: "blade", mole: "bite", vampire: "bite", slime: "bite", spider: "bite",
  bear: "heavy", yeti: "heavy", slimeking: "heavy",
};
const BIG: Sprite[] = ["golem", "rhino", "lion", "boss", "troll", "dragon", "bear", "yeti", "slimeking", "spiderqueen", "bonedragon"];

/** Karakter baru meminjam suara karakter lama. */
export const VOICE: Partial<Record<Sprite, Sprite>> = {
  cannon: "golem", hedgehog: "mouse", monkey: "rabbit", snake: "frog", panda: "rhino", rooster: "owl", raccoon: "fox",
  bear: "lion", phoenix: "dragon", shieldgob: "goblin", bomber: "goblin", slime: "shroom", drummer: "orc", spider: "bat",
  mole: "miner", ghost: "necro", vampire: "bat", witch: "necro", yeti: "troll", slimeking: "boss", spiderqueen: "boss", bonedragon: "boss",
};
const SHOT_SFX: Partial<Record<string, string>> = { bomb: "fire", boomerang: "arrow", venom: "dark", web: "ice" };
const SPELL_SFX: Record<SpellKind, [cast: string, hit: string]> = {
  meteor: ["meteor_cast", "meteor_hit"], freeze: ["freeze_cast", "freeze_hit"], log: ["charge", "heavy"],
  bless: ["heal", "heal"], zap: ["bolt", "crit"], vortex: ["freeze_cast", "boom"],
};

const panOf = (x: number) => ((x - 225) / 225) * 0.7;
const spriteOf = (card: CardId) => CARDS[card].unit!.sprite;

export function playEvent(e: GameEvent, match: Match) {
  switch (e.type) {
    case "spawn": {
      const sprite = spriteOf(e.card);
      const mine = e.side === 1;
      if (mine) sfx("summon", { pan: panOf(e.x) });
      sfx(`voice_${VOICE[sprite] ?? sprite}`, { pan: panOf(e.x), volume: e.card === "minion" || e.card === "slimelet" || e.card === "spiderling" ? 0.25 : BOSS_CARDS.includes(e.card) ? 0.9 : 0.5, delay: mine ? 90 : 0 });
      if (BOSS_CARDS.includes(e.card)) duck(0.35, 1400);
      break;
    }
    case "attack": {
      const sprite = spriteOf(e.card);
      sfx(MELEE[sprite] ?? "punch", { pan: panOf(e.x), rate: sprite === "boss" || sprite === "golem" ? 0.8 : 1 });
      break;
    }
    case "shot":
      sfx(SHOT_SFX[e.kind] ?? e.kind, { pan: panOf(e.x) });
      break;
    case "hit":
      sfx(e.big ? "crit" : "hit", { pan: panOf(e.x) });
      break;
    case "death": {
      const sprite = spriteOf(e.card);
      const group = BIG.includes(sprite) ? "die_big" : sprite === "skel" || sprite === "necro" ? "die_bone" : e.side === 1 ? "die_ally" : "die_foe";
      sfx(group, { pan: panOf(e.x) });
      break;
    }
    case "castle":
      // benteng sendiri terdengar lebih berat supaya terasa genting
      sfx("castle", { pan: e.side === 1 ? -0.6 : 0.6, rate: e.side === 1 ? 0.8 : 1, volume: e.side === 1 ? 0.6 : 0.42 });
      break;
    case "cast":
      sfx(SPELL_SFX[e.kind][0], { pan: panOf(e.x) });
      break;
    case "blast":
      // jurus Badai memanggil banyak ledakan sekaligus; jeda bawaan menyatukannya
      sfx(SPELL_SFX[e.kind][1], { pan: panOf(e.x), volume: 0.8 });
      break;
    case "boom":
      sfx("boom", { pan: panOf(e.x), volume: 0.7 });
      break;
    case "heal":
      sfx("heal", { pan: panOf(e.x) });
      break;
    case "warn":
      sfx("warn", { pan: 0.4, volume: 0.6 });
      if (BOSS_CARDS.includes(e.card)) sfx("gong", { rate: 0.7, volume: 0.8 });
      break;
    case "banner":
      sfx("gong", { volume: 0.7 });
      duck(0.5, 900);
      break;
    case "miner":
      if (e.side === 1) sfx("miner");
      break;
    case "altar":
      sfx(e.side === 1 ? "altar" : "altar_lost", { volume: 0.55 });
      break;
    case "crate":
      sfx("crate", { volume: 0.6 });
      break;
    case "pickup":
      sfx("reveal", { pan: panOf(e.x), volume: 0.7 });
      break;
    case "ulti":
      duck(0.2, 1800);
      sfx(`ulti_${e.hero}`, { volume: 0.95 });
      break;
    case "combo":
      // nada naik mengikuti panjang combo
      sfx("combo", { rate: 1 + Math.min(8, e.n - 2) * 0.12, pan: panOf(e.x) });
      sfx("coin", { volume: 0.3 });
      break;
    case "elite":
      sfx("elite", { volume: 0.75 });
      break;
    case "end": {
      const fallen = match.me.hp <= 0 || match.foe.hp <= 0;
      if (fallen) sfx("collapse", { volume: 0.9, pan: match.me.hp <= 0 ? -0.4 : 0.4 });
      jingle(match.winner === 1 ? "victory" : "defeat", "map", fallen ? 700 : 150);
      break;
    }
  }
}
