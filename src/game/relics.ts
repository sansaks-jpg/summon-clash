// Berkah (relik) untuk Menara Abadi: menumpuk selama satu pendakian. Murni data.
export interface Mods {
  dmg: number;
  hp: number;
  speed: number;
  range: number;
  spell: number;
  income: number;
  rage: number;
  startCrystal: number;
  eliteNeed: number;
  lifesteal: number;
  deathBlast: number;
  castleDmg: number;
}

export const baseMods = (): Mods => ({
  dmg: 1, hp: 1, speed: 1, range: 0, spell: 1, income: 1, rage: 1,
  startCrystal: 0, eliteNeed: 2, lifesteal: 0, deathBlast: 0, castleDmg: 1,
});

export type RelicId =
  | "blade" | "hide" | "boots" | "eagle" | "tome" | "vein" | "drum" | "pouch"
  | "banner" | "fang" | "ember" | "ram" | "mend";

export interface Relic {
  id: RelicId;
  name: string;
  desc: string;
  /** 0 biasa, 1 langka, 2 legenda */
  tier: 0 | 1 | 2;
  max: number;
  apply?: (m: Mods) => void;
}

export const RELICS: Record<RelicId, Relic> = {
  blade: { id: "blade", name: "Asah Pedang", desc: "Serangan pasukan +12%.", tier: 0, max: 5, apply: (m) => (m.dmg += 0.12) },
  hide: { id: "hide", name: "Kulit Badak", desc: "Nyawa pasukan +14%.", tier: 0, max: 5, apply: (m) => (m.hp += 0.14) },
  boots: { id: "boots", name: "Sepatu Angin", desc: "Pasukan bergerak 12% lebih cepat.", tier: 0, max: 2, apply: (m) => (m.speed += 0.12) },
  mend: { id: "mend", name: "Tukang Batu", desc: "Langsung pulihkan 30% benteng.", tier: 0, max: 99 },
  eagle: { id: "eagle", name: "Mata Elang", desc: "Jangkauan penembak +18.", tier: 1, max: 2, apply: (m) => (m.range += 18) },
  tome: { id: "tome", name: "Kitab Langit", desc: "Damage mantra +30%.", tier: 1, max: 3, apply: (m) => (m.spell += 0.3) },
  vein: { id: "vein", name: "Urat Kristal", desc: "Kristal terisi 12% lebih cepat.", tier: 1, max: 3, apply: (m) => (m.income += 0.12) },
  drum: { id: "drum", name: "Genderang Perang", desc: "Jurus hero terisi 40% lebih cepat.", tier: 1, max: 2, apply: (m) => (m.rage += 0.4) },
  pouch: { id: "pouch", name: "Kantong Ajaib", desc: "Mulai tiap lantai dengan +3 kristal.", tier: 1, max: 2, apply: (m) => (m.startCrystal += 3) },
  ram: { id: "ram", name: "Pendobrak Sakti", desc: "Damage ke benteng lawan +20%.", tier: 1, max: 3, apply: (m) => (m.castleDmg += 0.2) },
  banner: { id: "banner", name: "Panji Elit", desc: "Kartu jadi ELIT satu putaran lebih cepat.", tier: 2, max: 1, apply: (m) => (m.eliteNeed -= 1) },
  fang: { id: "fang", name: "Taring Vampir", desc: "Pasukan pulih 20% dari damage pukulan dekat.", tier: 2, max: 2, apply: (m) => (m.lifesteal += 0.2) },
  ember: { id: "ember", name: "Jiwa Bara", desc: "Pasukanmu meledak saat tumbang.", tier: 2, max: 2, apply: (m) => (m.deathBlast += 45) },
};
export const RELIC_IDS = Object.keys(RELICS) as RelicId[];
export const TIER_COLOR = ["#5b8fc7", "#9a4fd6", "#e8a41a"] as const;
export const TIER_NAME = ["Biasa", "Langka", "Legenda"] as const;

export function modsFrom(relics: RelicId[]): Mods {
  const m = baseMods();
  for (const id of relics) RELICS[id]?.apply?.(m);
  return m;
}
