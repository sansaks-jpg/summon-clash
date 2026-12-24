// Kartu, lawan, dan aturan level. Murni data (tanpa DOM) supaya bisa disimulasikan.

export type Sprite =
  | "cat" | "owl" | "fox" | "golem" | "dragon" | "lion"
  | "mouse" | "turtle" | "rabbit" | "frog" | "bee" | "rhino" | "miner"
  | "goblin" | "skel" | "orc" | "boss"
  | "bat" | "wolf" | "shroom" | "troll" | "necro";

export type CardId =
  | "cat" | "trio" | "owl" | "golem" | "fox" | "meteor" | "dragon" | "freeze" | "lion"
  | "mouse" | "turtle" | "rabbit" | "frog" | "bee" | "rhino"
  | "goblins" | "gobRunner" | "archer" | "orc" | "shaman" | "ogre" | "boss"
  | "bats" | "wolf" | "shroom" | "troll" | "necro" | "minion";

export interface UnitStats {
  sprite: Sprite;
  count: number;
  hp: number;
  dmg: number;
  cd: number; // detik antar serangan
  range: number;
  speed: number;
  size: number; // tinggi gambar di arena
  splash?: number;
  slow?: number;
  flying?: boolean;
  siege?: boolean; // hanya menyerang benteng
  ranged?: "arrow" | "ice" | "fire" | "dark";
  /** meledak saat mencapai sasaran */
  explode?: { radius: number; dmg: number };
  /** memulihkan kawan di sekitarnya */
  heal?: { amount: number; radius: number; every: number };
  /** setelah berlari sebentar: melaju 2x dan pukulan pertama dikali angka ini */
  charge?: number;
  /** pengurangan damage dari tembakan (0..1) */
  armor?: number;
  /** memanggil kerangka tiap sekian detik */
  summon?: number;
  /** HP pulih per detik */
  regen?: number;
}

export interface SpellStats {
  kind: "meteor" | "freeze";
  radius: number;
  dmg: number;
  delay: number;
  freeze?: number;
}

export interface Card {
  id: CardId;
  name: string;
  cost: number;
  icon: Sprite | "meteor" | "freeze";
  role: string;
  good: string;
  bad: string;
  unit?: UnitStats;
  spell?: SpellStats;
}

export const CARDS: Record<CardId, Card> = {
  cat: {
    id: "cat", name: "Ksatria", cost: 3, icon: "cat", role: "Petarung jarak dekat",
    good: "Pemanah", bad: "Naga, gerombolan",
    unit: { sprite: "cat", count: 1, hp: 270, dmg: 52, cd: 1.0, range: 22, speed: 26, size: 68 },
  },
  trio: {
    id: "trio", name: "Trio Kucing", cost: 3, icon: "cat", role: "3 prajurit kecil",
    good: "Orc, Raja Singa", bad: "Serangan area",
    unit: { sprite: "cat", count: 3, hp: 85, dmg: 27, cd: 0.9, range: 18, speed: 31, size: 48 },
  },
  owl: {
    id: "owl", name: "Pemanah", cost: 3, icon: "owl", role: "Jarak jauh",
    good: "Tank (dari belakang)", bad: "Diserbu dari dekat",
    unit: { sprite: "owl", count: 1, hp: 125, dmg: 48, cd: 1.05, range: 108, speed: 23, size: 68, ranged: "arrow" },
  },
  golem: {
    id: "golem", name: "Golem", cost: 5, icon: "golem", role: "Hanya gebuk benteng",
    good: "Jadi tameng", bad: "Dikeroyok",
    unit: { sprite: "golem", count: 1, hp: 920, dmg: 105, cd: 1.6, range: 22, speed: 17, size: 90, siege: true },
  },
  fox: {
    id: "fox", name: "Rubah Es", cost: 4, icon: "fox", role: "Area + memperlambat",
    good: "Gerombolan", bad: "Orc, Ogre",
    unit: { sprite: "fox", count: 1, hp: 175, dmg: 36, cd: 1.4, range: 90, speed: 22, size: 72, splash: 36, slow: 1.6, ranged: "ice" },
  },
  meteor: {
    id: "meteor", name: "Meteor", cost: 4, icon: "meteor", role: "Mantra: ledakan area",
    good: "Pemanah, gerombolan", bad: "Tank tebal",
    spell: { kind: "meteor", radius: 52, dmg: 190, delay: 0.8 },
  },
  dragon: {
    id: "dragon", name: "Naga Api", cost: 5, icon: "dragon", role: "Terbang + area",
    good: "Semua petarung dekat", bad: "Pemanah",
    unit: { sprite: "dragon", count: 1, hp: 390, dmg: 62, cd: 1.4, range: 62, speed: 24, size: 86, splash: 34, flying: true, ranged: "fire" },
  },
  freeze: {
    id: "freeze", name: "Beku", cost: 3, icon: "freeze", role: "Mantra: bekukan 3 detik",
    good: "Dorongan besar", bad: "Damage kecil",
    spell: { kind: "freeze", radius: 66, dmg: 35, delay: 0.35, freeze: 3 },
  },
  lion: {
    id: "lion", name: "Raja Singa", cost: 6, icon: "lion", role: "Pahlawan berat",
    good: "Orc, pemanah", bad: "Gerombolan",
    unit: { sprite: "lion", count: 1, hp: 820, dmg: 130, cd: 1.25, range: 28, speed: 21, size: 96, splash: 26 },
  },

  mouse: {
    id: "mouse", name: "Tikus Bom", cost: 3, icon: "mouse", role: "Berlari lalu MELEDAK",
    good: "Gerombolan, benteng", bad: "Pemanah",
    unit: { sprite: "mouse", count: 1, hp: 120, dmg: 0, cd: 1, range: 20, speed: 42, size: 60, explode: { radius: 46, dmg: 210 } },
  },
  turtle: {
    id: "turtle", name: "Penyu Perisai", cost: 4, icon: "turtle", role: "Tameng: tahan panah",
    good: "Pemanah, sihir", bad: "Damage-nya kecil",
    unit: { sprite: "turtle", count: 1, hp: 700, dmg: 34, cd: 1.3, range: 22, speed: 20, size: 74, armor: 0.6 },
  },
  rabbit: {
    id: "rabbit", name: "Kelinci Tombak", cost: 2, icon: "rabbit", role: "Murah dan lincah",
    good: "Pemanah, dukun", bad: "Petarung berat",
    unit: { sprite: "rabbit", count: 1, hp: 150, dmg: 36, cd: 0.85, range: 34, speed: 40, size: 66 },
  },
  frog: {
    id: "frog", name: "Kodok Tabib", cost: 4, icon: "frog", role: "Menyembuhkan kawan",
    good: "Serangan area", bad: "Diserbu sendirian",
    unit: { sprite: "frog", count: 1, hp: 220, dmg: 22, cd: 1.3, range: 76, speed: 22, size: 68, ranged: "ice", heal: { amount: 45, radius: 80, every: 2.2 } },
  },
  bee: {
    id: "bee", name: "Regu Lebah", cost: 3, icon: "bee", role: "3 lebah terbang",
    good: "Golem, Orc", bad: "Pemanah, area",
    unit: { sprite: "bee", count: 3, hp: 62, dmg: 20, cd: 0.8, range: 18, speed: 34, size: 46, flying: true },
  },
  rhino: {
    id: "rhino", name: "Badak Seruduk", cost: 5, icon: "rhino", role: "Seruduk 2,5x damage",
    good: "Pemanah, dukun", bad: "Gerombolan",
    unit: { sprite: "rhino", count: 1, hp: 620, dmg: 74, cd: 1.2, range: 24, speed: 25, size: 86, charge: 2.5 },
  },

  // ---- Pasukan musuh ----
  gobRunner: {
    id: "gobRunner", name: "Goblin", cost: 2, icon: "goblin", role: "Cepat", good: "", bad: "",
    unit: { sprite: "goblin", count: 1, hp: 165, dmg: 38, cd: 0.9, range: 20, speed: 36, size: 58 },
  },
  goblins: {
    id: "goblins", name: "Gerombolan Goblin", cost: 3, icon: "goblin", role: "3 goblin", good: "", bad: "",
    unit: { sprite: "goblin", count: 3, hp: 85, dmg: 27, cd: 0.95, range: 18, speed: 30, size: 50 },
  },
  archer: {
    id: "archer", name: "Pemanah Tulang", cost: 3, icon: "skel", role: "Jarak jauh", good: "", bad: "",
    unit: { sprite: "skel", count: 1, hp: 125, dmg: 46, cd: 1.1, range: 108, speed: 22, size: 70, ranged: "dark" },
  },
  shaman: {
    id: "shaman", name: "Dukun Tulang", cost: 4, icon: "skel", role: "Serangan area", good: "", bad: "",
    unit: { sprite: "skel", count: 1, hp: 180, dmg: 38, cd: 1.45, range: 90, speed: 20, size: 80, splash: 34, ranged: "dark" },
  },
  orc: {
    id: "orc", name: "Orc Baja", cost: 4, icon: "orc", role: "Petarung berat", good: "", bad: "",
    unit: { sprite: "orc", count: 1, hp: 540, dmg: 82, cd: 1.25, range: 24, speed: 20, size: 80 },
  },
  ogre: {
    id: "ogre", name: "Orc Pendobrak", cost: 5, icon: "orc", role: "Hanya gebuk benteng", good: "", bad: "",
    unit: { sprite: "orc", count: 1, hp: 900, dmg: 100, cd: 1.6, range: 22, speed: 18, size: 94, siege: true },
  },
  boss: {
    id: "boss", name: "Raja Iblis", cost: 7, icon: "boss", role: "Bos", good: "", bad: "",
    unit: { sprite: "boss", count: 1, hp: 1100, dmg: 105, cd: 1.35, range: 32, speed: 16, size: 112, splash: 44 },
  },
  bats: {
    id: "bats", name: "Kelelawar", cost: 3, icon: "bat", role: "Terbang", good: "", bad: "",
    unit: { sprite: "bat", count: 3, hp: 55, dmg: 18, cd: 0.85, range: 18, speed: 32, size: 48, flying: true },
  },
  wolf: {
    id: "wolf", name: "Serigala", cost: 3, icon: "wolf", role: "Penyeruduk", good: "", bad: "",
    unit: { sprite: "wolf", count: 1, hp: 240, dmg: 38, cd: 0.95, range: 22, speed: 32, size: 68, charge: 2 },
  },
  shroom: {
    id: "shroom", name: "Jamur Meledak", cost: 3, icon: "shroom", role: "Meledak", good: "", bad: "",
    unit: { sprite: "shroom", count: 1, hp: 170, dmg: 0, cd: 1, range: 20, speed: 30, size: 60, explode: { radius: 46, dmg: 180 } },
  },
  troll: {
    id: "troll", name: "Troll Rawa", cost: 5, icon: "troll", role: "Pulih sendiri", good: "", bad: "",
    unit: { sprite: "troll", count: 1, hp: 720, dmg: 78, cd: 1.5, range: 26, speed: 18, size: 96, splash: 24, regen: 18 },
  },
  necro: {
    id: "necro", name: "Pemanggil Arwah", cost: 5, icon: "necro", role: "Memanggil kerangka", good: "", bad: "",
    unit: { sprite: "necro", count: 1, hp: 240, dmg: 30, cd: 1.4, range: 90, speed: 17, size: 82, ranged: "dark", summon: 5.5 },
  },
  minion: {
    id: "minion", name: "Kerangka", cost: 1, icon: "skel", role: "Panggilan", good: "", bad: "",
    unit: { sprite: "skel", count: 1, hp: 60, dmg: 18, cd: 1, range: 18, speed: 30, size: 46 },
  },
};

/** Urutan = urutan terbuka. */
export const PLAYER_CARDS: CardId[] = ["cat", "trio", "owl", "golem", "rabbit", "meteor", "turtle", "mouse", "frog", "fox", "bee", "freeze", "dragon", "rhino", "lion"];
export const DECK_SIZE = 6;
export const START_DECK: CardId[] = ["cat", "trio", "owl"];
/** Kartu terbuka setelah mengalahkan babak sekian. */
export const UNLOCK_AT: Partial<Record<CardId, number>> = {
  golem: 1, rabbit: 2, meteor: 3, turtle: 4, mouse: 5, frog: 6, fox: 8, bee: 10, freeze: 12, dragon: 14, rhino: 17, lion: 20,
};

export type Rarity = "common" | "rare" | "epic" | "legend";
export const RARITY: Record<Rarity, { name: string; color: string; light: string; copies: number }> = {
  common: { name: "Biasa", color: "#5b8fc7", light: "#bfe0fb", copies: 6 },
  rare: { name: "Langka", color: "#e8902a", light: "#ffd9a0", copies: 4 },
  epic: { name: "Epik", color: "#9a4fd6", light: "#e2c2ff", copies: 3 },
  legend: { name: "Legenda", color: "#19a7a0", light: "#fff1a8", copies: 2 },
};
const RARITY_OF: Partial<Record<CardId, Rarity>> = {
  golem: "rare", meteor: "rare", turtle: "rare", frog: "rare", fox: "epic", freeze: "epic", rhino: "epic", dragon: "legend", lion: "legend",
};
export const rarityOf = (id: CardId): Rarity => RARITY_OF[id] ?? "common";

/** Hero: menentukan jurus pamungkas di pertempuran. */
export type HeroId = "roar" | "blizzard" | "inferno" | "fortress";
export interface Hero { id: HeroId; name: string; skill: string; desc: string; face: Sprite; color: string; unlock: number }
export const HEROES: Record<HeroId, Hero> = {
  roar: { id: "roar", name: "Raja Singa", skill: "Auman Raja", desc: "Pasukanmu pulih 35% dan mengamuk. Lawan terpental.", face: "lion", color: "#f7ba2f", unlock: 0 },
  blizzard: { id: "blizzard", name: "Nyi Rubah", skill: "Badai Es", desc: "Semua lawan beku 4 detik dan terluka.", face: "fox", color: "#59c9f2", unlock: 5 },
  inferno: { id: "inferno", name: "Naga Tua", skill: "Hujan Api", desc: "Api menghantam semua lawan dan benteng mereka.", face: "dragon", color: "#ff6a3d", unlock: 10 },
  fortress: { id: "fortress", name: "Mbah Penyu", skill: "Benteng Abadi", desc: "Bentengmu pulih 25% dan pasukan jadi jauh lebih kuat.", face: "turtle", color: "#6fce5a", unlock: 15 },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];

export interface Modifier {
  id: "none" | "flood" | "glass" | "fury";
  name: string;
  desc: string;
}
export const MODIFIERS: Record<Modifier["id"], Modifier> = {
  none: { id: "none", name: "Pertempuran Biasa", desc: "Tidak ada aturan khusus." },
  flood: { id: "flood", name: "Kristal Deras", desc: "Kristal kedua pihak terisi 40% lebih cepat." },
  glass: { id: "glass", name: "Benteng Retak", desc: "HP kedua benteng berkurang 35%." },
  fury: { id: "fury", name: "Bulan Merah", desc: "Semua pasukan bergerak dan menyerang lebih cepat." },
};

export interface Opponent {
  name: string;
  title: string;
  face: Sprite;
  tip: string;
  deck: CardId[];
  /** Kristal yang dikumpulkan sebelum menyerang */
  patience: number;
  level: number;
  power: number; // pengali hp & damage
  skill: number; // 0..1 kecerdasan AI
  crystalRate: number;
  castleHp: number;
  modifier: Modifier;
  isBoss: boolean;
  kind: LevelKind;
  chapter: number;
  duration: number;
  feats: { miners: boolean; stance: boolean; altar: boolean; crates: boolean };
}

export type LevelKind = "normal" | "rush" | "bounty" | "elite" | "boss";
export const KINDS: Record<LevelKind, { name: string; desc: string; color: string }> = {
  normal: { name: "Pertempuran", desc: "Hancurkan benteng lawan.", color: "#3d97ee" },
  rush: { name: "Serbuan Kilat", desc: "Benteng rapuh, kristal deras, waktu singkat.", color: "#f08a24" },
  bounty: { name: "Berburu Harta", desc: "Peti jatuh terus. Emas 2x!", color: "#58ad3c" },
  elite: { name: "Panglima Elit", desc: "Lawan lebih kuat, hadiah kartu 1,5x.", color: "#9a4fd6" },
  boss: { name: "BOS BAB", desc: "Kalahkan Raja Iblis untuk membuka bab baru.", color: "#d8453a" },
};

export const CHAPTER_SIZE = 10;
const CHAPTERS = [
  { name: "Lembah Hijau", tint: null },
  { name: "Gurun Senja", tint: "rgba(255,140,40,.24)" },
  { name: "Rawa Kabut", tint: "rgba(20,120,130,.28)" },
  { name: "Tanah Terkutuk", tint: "rgba(100,40,150,.3)" },
] as const;
export const chapterInfo = (chapter: number) => ({
  ...CHAPTERS[(chapter - 1) % CHAPTERS.length],
  name: CHAPTERS[(chapter - 1) % CHAPTERS.length].name + (chapter > CHAPTERS.length ? ` ${Math.ceil(chapter / CHAPTERS.length)}` : ""),
});
export const chapterOf = (level: number) => Math.ceil(level / CHAPTER_SIZE);

interface Commander {
  name: string;
  title: string;
  face: Sprite;
  tip: string;
  deck: CardId[];
  patience: number;
}

/** Pasukan musuh baru muncul bertahap. Sebelum waktunya diganti kartu cadangan. */
const FOE_FROM: Partial<Record<CardId, [number, CardId]>> = {
  wolf: [2, "gobRunner"], orc: [2, "goblins"], shaman: [3, "archer"], bats: [3, "goblins"],
  ogre: [4, "orc"], meteor: [4, "archer"], shroom: [5, "gobRunner"], troll: [6, "orc"], necro: [8, "shaman"],
};

const ROTATION: Commander[] = [
  { name: "Gruk", title: "Kepala Goblin", face: "goblin", patience: 5, tip: "Suka menyerang cepat. Jawab di jalur yang sama.",
    deck: ["gobRunner", "goblins", "gobRunner", "archer", "goblins", "orc"] },
  { name: "Taring", title: "Pawang Serigala", face: "wolf", patience: 6, tip: "Serigala menyeruduk. Hadang sebelum sempat berlari.",
    deck: ["wolf", "goblins", "wolf", "archer", "gobRunner", "orc"] },
  { name: "Nyi Balung", title: "Pemimpin Pemanah", face: "skel", patience: 7, tip: "Banyak pemanah. Serbu dari dekat atau pakai tameng.",
    deck: ["archer", "shaman", "gobRunner", "archer", "orc", "goblins"] },
  { name: "Bogrok", title: "Panglima Pendobrak", face: "orc", patience: 8, tip: "Pendobrak mengincar benteng. Keroyok pakai Trio.",
    deck: ["ogre", "archer", "goblins", "orc", "wolf", "shaman"] },
  { name: "Ratu Malam", title: "Penguasa Gua", face: "bat", patience: 6, tip: "Kelelawar terbang. Siapkan pasukan jarak jauh.",
    deck: ["bats", "troll", "bats", "archer", "wolf", "goblins"] },
  { name: "Mbah Jamur", title: "Penjaga Rawa", face: "shroom", patience: 7, tip: "Jamur meledak. Hentikan dari jauh, jangan menumpuk.",
    deck: ["shroom", "troll", "shroom", "shaman", "goblins", "meteor"] },
  { name: "Ki Arwah", title: "Pemanggil Kerangka", face: "necro", patience: 7, tip: "Kejar sang pemanggil sebelum kerangkanya menumpuk.",
    deck: ["necro", "orc", "bats", "ogre", "necro", "wolf"] },
];

const BOSS: Commander = {
  name: "Raja Iblis", title: "Penguasa Takhta", face: "boss", patience: 8,
  tip: "Simpan pasukan untuk menghadang sang Raja.",
  deck: ["boss", "archer", "goblins", "orc", "meteor", "gobRunner"],
};

export function getOpponent(level: number): Opponent {
  const pos = ((level - 1) % CHAPTER_SIZE) + 1;
  const kind: LevelKind =
    pos === 10 ? "boss" : pos === 5 ? "elite" : pos === 3 || pos === 9 ? "rush" : pos === 6 ? "bounty" : "normal";
  const isBoss = kind === "boss";
  const slot = (level - 1 - Math.floor((level - 1) / CHAPTER_SIZE)) % ROTATION.length;
  const c = isBoss ? BOSS : ROTATION[slot];
  const special: Modifier["id"] =
    kind === "rush" ? "flood" : level > 3 && (pos === 4 || pos === 8) ? (level % 2 ? "fury" : "glass") : "none";

  // Kurva gigi gergaji: naik pelan, memuncak di Elit/Bos, lalu ada babak "napas".
  const base = level === 1 ? 0.75 : level === 2 ? 0.92 : Math.min(2.05, 1.08 + Math.min(level - 3, 17) * 0.017 + Math.max(0, level - 20) * 0.012);
  const wave = kind === "elite" ? 0.06 : kind === "bounty" ? -0.05 : pos === 1 && level > 1 ? -0.07 : isBoss ? -0.04 : 0;
  const hp = level === 1 ? 1500 : 1900 + Math.min(level, 40) * 55;

  return {
    ...c,
    deck: c.deck.map((id) => {
      let card = id;
      while (FOE_FROM[card] && level < FOE_FROM[card]![0]) card = FOE_FROM[card]![1];
      return card;
    }),
    level,
    isBoss,
    kind,
    chapter: chapterOf(level),
    modifier: MODIFIERS[special],
    power: base + wave,
    skill: level === 1 ? 0.15 : Math.min(1, 0.45 + (level - 2) * 0.07),
    crystalRate: level === 1 ? 0.65 : level === 2 ? 0.9 : Math.min(1.16, 1.02 + (level - 3) * 0.007),
    castleHp: Math.round(hp * (kind === "rush" ? 0.65 : isBoss ? 1.05 : 1)),
    duration: kind === "rush" ? 110 : isBoss ? 180 : 150,
    feats: { miners: level >= 2, stance: level >= 2, altar: level >= 3, crates: level >= 4 || kind === "bounty" },
  };
}

const RANKS: [number, string][] = [[0, "Rekrut"], [100, "Prajurit"], [250, "Kapten"], [500, "Komandan"], [900, "Panglima"], [1500, "Raja Perang"]];
export function rankFor(trophies: number) {
  const i = RANKS.reduce((n, r, k) => (trophies >= r[0] ? k : n), 0);
  return { name: RANKS[i][1], next: RANKS[i + 1] ?? null };
}

export const MAX_CARD_LEVEL = 12;
export const cardPower = (lvl: number) => 1 + (lvl - 1) * 0.07;
export const upgradeCost = (lvl: number) => Math.round((70 * Math.pow(1.45, lvl - 1)) / 5) * 5;
export const CHEST_CROWNS = 6;
/** Jumlah salinan kartu untuk naik dari level `lvl`. */
export const copiesNeeded = (lvl: number) => [2, 4, 7, 10, 14, 18, 22, 28, 34, 40, 48][lvl - 1] ?? 50;
