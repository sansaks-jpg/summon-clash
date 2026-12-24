import bg from "../assets/bg_battle.jpg";
import castleMe from "../assets/castle_player.png";
import castleFoe from "../assets/castle_enemy.png";
import cat from "../assets/sheets/ally_cat_sheet.png";
import owl from "../assets/sheets/ally_owl_sheet.png";
import fox from "../assets/sheets/ally_fox_sheet.png";
import golem from "../assets/sheets/ally_golem_sheet.png";
import dragon from "../assets/sheets/ally_dragon_sheet.png";
import lion from "../assets/sheets/ally_lion_sheet.png";
import goblin from "../assets/sheets/enemy_goblin_sheet.png";
import skel from "../assets/sheets/enemy_skel_sheet.png";
import orc from "../assets/sheets/enemy_orc_sheet.png";
import boss from "../assets/sheets/enemy_boss_sheet.png";
import type { Sprite } from "./data";

export const BG = bg;
export const CASTLE_ME = castleMe;
export const CASTLE_FOE = castleFoe;
export const SHEETS: Record<Sprite, string> = { cat, owl, fox, golem, dragon, lion, goblin, skel, orc, boss };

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
[bg, castleMe, castleFoe, ...Object.values(SHEETS)].forEach(img);
