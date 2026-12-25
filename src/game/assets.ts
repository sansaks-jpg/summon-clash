import bg from "../assets/bg_battle.jpg";
import bgWide from "../assets/bg_battle_wide.jpg";
import { paintSheet, type Painted } from "./art";
import { paintSpell } from "./art-expansion";
import type { SpellKind, Sprite } from "./data";

// Semua PNG di folder ini otomatis terpakai. Karakter tanpa berkas digambar lewat art.ts.
const files = import.meta.glob("../assets/{sheets,props,fx,icons,castle}*/*.png", { eager: true, import: "default", query: "?url" }) as Record<string, string>;
const rootFiles = import.meta.glob("../assets/*.png", { eager: true, import: "default", query: "?url" }) as Record<string, string>;

export const UI_ICONS: Record<string, string | undefined> = Object.fromEntries(
  Object.entries(files)
    .filter(([k]) => k.includes("/icons/icon_"))
    .map(([k, v]) => [k.replace(/^.*\/icon_/, "").replace(/\.png$/, ""), v]),
);

export const UI_CHESTS: Record<string, string | undefined> = Object.fromEntries(
  Object.entries(files)
    .filter(([k]) => k.includes("/icons/chest_"))
    .map(([k, v]) => [k.replace(/^.*\/chest_/, "").replace(/\.png$/, ""), v]),
);

export const UI_FRAMES: Record<string, string | undefined> = Object.fromEntries(
  Object.entries(files)
    .filter(([k]) => k.includes("/icons/frame_"))
    .map(([k, v]) => [k.replace(/^.*\/frame_/, "").replace(/\.png$/, ""), v]),
);

export const BG = bg;
export const BG_WIDE = bgWide;
export const CASTLE_ME = rootFiles["../assets/castle_player.png"];
export const CASTLE_FOE = rootFiles["../assets/castle_enemy.png"];
/** opsional: tampil saat HP benteng di bawah separuh */
export const CASTLE_ME_DAMAGED: string | undefined = rootFiles["../assets/castle_player_damaged.png"];
export const CASTLE_FOE_DAMAGED: string | undefined = rootFiles["../assets/castle_enemy_damaged.png"];
export const PROP_ALTAR: string | undefined = files["../assets/props/crystal_altar.png"];
export const PROP_CRATE: string | undefined = files["../assets/props/crate.png"];
export const PROP_MINE: string | undefined = files["../assets/props/crystal_mine.png"];
export const FX_METEOR: string | undefined = files["../assets/fx/spell_meteor.png"];
export const FX_FREEZE: string | undefined = files["../assets/fx/spell_freeze.png"];
export const SPELL_ICONS: Record<SpellKind, string | undefined> = {
  meteor: FX_METEOR,
  freeze: FX_FREEZE,
  log: files["../assets/fx/spell_log.png"] ?? paintSpell("log"),
  bless: files["../assets/fx/spell_bless.png"] ?? paintSpell("bless"),
  zap: files["../assets/fx/spell_zap.png"] ?? paintSpell("zap"),
  vortex: files["../assets/fx/spell_vortex.png"] ?? paintSpell("vortex"),
};
export const PROJ_BOMB: string | undefined = files["../assets/fx/proj_bomb.png"];
export const PROJ_BOOMERANG: string | undefined = files["../assets/fx/proj_boomerang.png"];
export const PROJ_VENOM: string | undefined = files["../assets/fx/proj_venom.png"];
export const PROJ_WEB: string | undefined = files["../assets/fx/proj_web.png"];
export const PROP_EGG: string | undefined = files["../assets/props/phoenix_egg.png"];
export const PROP_LOG: string | undefined = files["../assets/props/log_roll.png"];
export const PROJ_FIRE: string | undefined = files["../assets/fx/proj_fire.png"];
export const PROJ_ICE: string | undefined = files["../assets/fx/proj_ice.png"];
export const PROJ_DARK: string | undefined = files["../assets/fx/proj_dark.png"];
export const PROJ_ARROW: string | undefined = files["../assets/fx/proj_arrow.png"];

const ALLY: Sprite[] = ["cat", "owl", "fox", "golem", "dragon", "lion", "mouse", "turtle", "rabbit", "frog", "bee", "rhino", "miner", "cannon", "hedgehog", "monkey", "snake", "panda", "rooster", "raccoon", "bear", "phoenix"];
const ENEMY: Sprite[] = ["goblin", "skel", "orc", "boss", "bat", "wolf", "shroom", "troll", "necro",
  "shieldgob", "bomber", "slime", "drummer", "spider", "mole", "ghost", "vampire", "witch", "yeti", "slimeking", "spiderqueen", "bonedragon"];

export const SHEETS = Object.fromEntries(
  [...ALLY, ...ENEMY].map((s) => {
    const prefix = ALLY.includes(s) ? "ally" : "enemy";
    return [s, files[`../assets/sheets/${prefix}_${s}_sheet.png`] ?? paintSheet(s as Painted)];
  }),
) as Record<Sprite, string>;

const cache = new Map<string, HTMLImageElement>();
export function img(src: string) {
  let i = cache.get(src);
  if (!i) {
    i = new Image();
    i.src = src;
    cache.set(src, i);
  }
  return i;
}
[bg, CASTLE_ME, CASTLE_FOE, ...Object.values(SHEETS)].forEach(img);
