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
/** Kartu terbuka setelah mengalahkan babak sekian: satu kartu baru tiap babak. */
export const UNLOCK_AT: Partial<Record<CardId, number>> = Object.fromEntries(
  PLAYER_CARDS.slice(START_DECK.length).map((id, i) => [id, i + 1]),
);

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
}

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
  const isBoss = level % 5 === 0;
  const slot = (level - 1 - Math.floor((level - 1) / 5)) % ROTATION.length;
  const c = isBoss ? BOSS : ROTATION[slot];
  const cycle: Modifier["id"][] = ["flood", "glass", "fury"];
  // Babak 4, 7, 9, 12, ... punya aturan khusus agar tidak monoton
  const special = level > 3 && !isBoss && (level % 5 === 2 || level % 5 === 4);
  const modifier = MODIFIERS[special ? cycle[level % 3] : "none"];
  return {
    ...c,
    deck: c.deck.map((id) => {
      let card = id;
      while (FOE_FROM[card] && level < FOE_FROM[card]![0]) card = FOE_FROM[card]![1];
      return card;
    }),
    level,
    isBoss,
    modifier,
    power: (level === 1 ? 0.75 : level === 2 ? 0.88 : 0.95 + (level - 3) * 0.038) * (isBoss && level >= 10 ? 0.93 : 1),
    skill: level === 1 ? 0.15 : Math.min(1, 0.4 + (level - 2) * 0.1),
    crystalRate: level === 1 ? 0.65 : level === 2 ? 0.88 : Math.min(1.22, 1 + (level - 3) * 0.015),
    castleHp: Math.round((level === 1 ? 1700 : 1900 + Math.min(level, 30) * 90) * (isBoss ? 0.95 : 1)),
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
