// Kartu, lawan, dan aturan level. Murni data (tanpa DOM) supaya bisa disimulasikan.
import { NEW_CARDS, type NewCardId } from "./expansion";

export type Sprite =
  | "cat" | "owl" | "fox" | "golem" | "dragon" | "lion"
  | "mouse" | "turtle" | "rabbit" | "frog" | "bee" | "rhino" | "miner"
  | "goblin" | "skel" | "orc" | "boss"
  | "bat" | "wolf" | "shroom" | "troll" | "necro"
  | "cannon" | "hedgehog" | "monkey" | "snake" | "panda" | "rooster" | "raccoon" | "bear" | "phoenix"
  | "shieldgob" | "bomber" | "slime" | "drummer" | "spider" | "mole" | "ghost" | "vampire" | "witch" | "yeti"
  | "slimeking" | "spiderqueen" | "bonedragon";

export type SpellKind = "meteor" | "freeze" | "log" | "bless" | "zap" | "vortex";

export type CardId =
  | "cat" | "trio" | "owl" | "golem" | "fox" | "meteor" | "dragon" | "freeze" | "lion"
  | "mouse" | "turtle" | "rabbit" | "frog" | "bee" | "rhino"
  | "goblins" | "gobRunner" | "archer" | "orc" | "shaman" | "ogre" | "boss"
  | "bats" | "wolf" | "shroom" | "troll" | "necro" | "minion" | "loot"
  | NewCardId;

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
  ranged?: "arrow" | "ice" | "fire" | "dark" | "bomb" | "boomerang" | "venom" | "web";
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
  /** kartu yang dipanggil `summon` (bawaan: kerangka) */
  summonCard?: CardId;
  /** bangunan: diam, hancur sendiri setelah sekian detik, memancing pendobrak */
  life?: number;
  /** tidak bisa menembak pasukan terbang */
  groundOnly?: boolean;
  /** tembakan menembus semua musuh sejauh ini */
  pierce?: number;
  /** bagian damage jarak dekat yang dipantulkan balik */
  thorns?: number;
  knock?: { every: number; dist: number; stun: number };
  /** sekali melompat ke penembak musuh dalam jarak ini */
  leap?: number;
  aura?: { radius: number; haste: number };
  /** pengali laju serang saat HP di bawah separuh */
  berserk?: number;
  /** racun: menembus perisai, menghentikan regen */
  poison?: { dps: number; dur: number };
  /** menjadi telur lalu bangkit sekali dengan bagian HP ini */
  revive?: number;
  shield?: number;
  /** tampak `every` detik, lalu tak tersentuh `dur` detik */
  phase?: { every: number; dur: number };
  split?: { card: CardId; n: number };
  /** setiap serangan ke-sekian menahan sasaran */
  stun?: { every: number; dur: number };
  /** bagian damage yang kembali jadi HP */
  drain?: number;
  /** berangkat di bawah tanah */
  burrow?: boolean;
  /** sasaran yang kena serangannya jadi lemah sekian detik */
  weaken?: number;
}

export interface SpellStats {
  kind: SpellKind;
  radius: number;
  dmg: number;
  delay: number;
  freeze?: number;
  travel?: number;
  push?: number;
  heal?: number;
  targets?: number;
  stun?: number;
}

export interface Card {
  id: CardId;
  name: string;
  cost: number;
  icon: Sprite | SpellKind;
  role: string;
  good: string;
  bad: string;
  lore: string;
  unit?: UnitStats;
  spell?: SpellStats;
}

export const CARDS: Record<CardId, Card> = {
  ...NEW_CARDS,
  cat: {
    id: "cat", name: "Ksatria", cost: 3, icon: "cat", role: "Petarung jarak dekat",
    good: "Pemanah", bad: "Naga, gerombolan",
    lore: "Kucing berbaju zirah ini dulu penjaga lumbung ikan kerajaan yang kelewat rajin. Kumisnya yang selalu rapi menjadi sumber keberanian sekaligus gengsi di medan perang. Ia tak takut pedang, tapi jangan sekali-kali mengarahkan sinar laser ke kakinya.",
    unit: { sprite: "cat", count: 1, hp: 300, dmg: 58, cd: 1.0, range: 22, speed: 26, size: 68 },
  },
  trio: {
    id: "trio", name: "Trio Kucing", cost: 3, icon: "cat", role: "3 prajurit kecil",
    good: "Orc, Raja Singa", bad: "Serangan area",
    lore: "Tiga bersaudara yang diusir dari dapur istana gara-gara mencuri ikan goreng sambil berformasi. Mereka mungkin kecil dan ribut, namun kompaknya mengalahkan pasukan pengawal raja. Satu musuh besar? Santapan empuk untuk enam cakar mereka!",
    unit: { sprite: "cat", count: 3, hp: 102, dmg: 33, cd: 0.9, range: 18, speed: 31, size: 48 },
  },
  owl: {
    id: "owl", name: "Pemanah", cost: 3, icon: "owl", role: "Jarak jauh",
    good: "Tank (dari belakang)", bad: "Diserbu dari dekat",
    lore: "Burung hantu berjubah hijau yang konon tak pernah berkedip saat membidik mangsa—atau saat mengincar katering perkemahan. Matanya setajam elang, terutama kalau melihat musuh yang lamban dari belakang barisan. Tolong lindungi dia dari jarak dekat, sebab bulu halusnya gampang kusut.",
    unit: { sprite: "owl", count: 1, hp: 90, dmg: 33, cd: 1.05, range: 102, speed: 23, size: 68, ranged: "arrow" },
  },
  golem: {
    id: "golem", name: "Golem", cost: 5, icon: "golem", role: "Hanya gebuk benteng",
    good: "Jadi tameng", bad: "Dikeroyok",
    lore: "Raksasa batu yang bangun tidur hanya demi satu tujuan: mengetuk pintu benteng lawan dengan sangat keras. Ia hampir tak peduli pada pasukan kecil yang mencakar betisnya seperti nyamuk. Langkahnya memang santai, tapi kalau sudah sampai, tembok mana pun bakal menangis.",
    unit: { sprite: "golem", count: 1, hp: 1030, dmg: 118, cd: 1.6, range: 22, speed: 17, size: 90, siege: true },
  },
  fox: {
    id: "fox", name: "Rubah Es", cost: 5, icon: "fox", role: "Area + memperlambat",
    good: "Gerombolan", bad: "Orc, Ogre",
    lore: "Penyihir berbulu lembut dari puncak gunung salju yang hobi mendinginkan kepala—dan kaki—semua lawan sekaligus. Satu kibasan ekornya mengubah serbuan gerombolan yang garang jadi patung es yang berjalan lamban. Jangan tanya bagaimana ia membuat es serut di tengah padang gurun.",
    unit: { sprite: "fox", count: 1, hp: 150, dmg: 31, cd: 1.4, range: 90, speed: 22, size: 72, splash: 36, slow: 1.6, ranged: "ice" },
  },
  meteor: {
    id: "meteor", name: "Meteor", cost: 4, icon: "meteor", role: "Mantra: ledakan area",
    good: "Pemanah, gerombolan", bad: "Tank tebal",
    lore: "Batu angkasa membara yang dipanggil pakai mantra rahasia—atau karena penyihir kerajaan salah mengetuk teleskop. Begitu jatuh dari langit, gerombolan musuh langsung bubar jadi abu dan tanda tanya. Pastikan sasaranmu tak sedang lari cepat sebelum ia mendarat!",
    spell: { kind: "meteor", radius: 52, dmg: 205, delay: 0.8 },
  },
  dragon: {
    id: "dragon", name: "Naga Api", cost: 6, icon: "dragon", role: "Terbang + area",
    good: "Semua petarung dekat", bad: "Pemanah",
    lore: "Penguasa langit bersisik merah yang menganggap barisan prajurit darat seperti sate siap panggang. Ia terbang anggun sambil menyemburkan api, lalu mengeluh kalau tenggorokannya kering. Untung saja ia lupa caranya melawan pemanah yang bersembunyi di kejauhan.",
    unit: { sprite: "dragon", count: 1, hp: 330, dmg: 48, cd: 1.4, range: 62, speed: 24, size: 86, splash: 34, flying: true, ranged: "fire" },
  },
  freeze: {
    id: "freeze", name: "Beku", cost: 2, icon: "freeze", role: "Mantra: bekukan 3,6 detik",
    good: "Dorongan besar", bad: "Damage kecil",
    lore: "Hawa dingin seketika yang bikin musuh paling garang sekalipun mendadak berpose seperti patung taman. Kerusakan langsungnya memang geli-geli, tapi tiga detik tanpa gerak sudah cukup untuk membalikkan keadaan. Efek samping: membuat gigi lawan bergemeletuk merdu.",
    spell: { kind: "freeze", radius: 66, dmg: 68, delay: 0.35, freeze: 3.6 },
  },
  lion: {
    id: "lion", name: "Raja Singa", cost: 7, icon: "lion", role: "Pahlawan berat",
    good: "Orc, pemanah", bad: "Gerombolan",
    lore: "Bangsawan berzirah emas dengan surai paling berkilau di seluruh Lembah Hijau. Setiap ayunan pedang besarnya menyapu beberapa lawan sekaligus, lengkap dengan gaya yang layak dipahat jadi patung. Ia hanya sedikit kewalahan kalau dikeroyok pasukan kecil yang tak tahu tata krama.",
    unit: { sprite: "lion", count: 1, hp: 685, dmg: 78, cd: 1.25, range: 28, speed: 21, size: 96, splash: 26 },
  },

  mouse: {
    id: "mouse", name: "Tikus Bom", cost: 2, icon: "mouse", role: "Berlari lalu MELEDAK",
    good: "Gerombolan, benteng", bad: "Pemanah",
    lore: "Kurir paling antusias di kerajaan yang selalu membawa paket 'kejutan' bertanda bahaya. Ia berlari secepat angin demi mengantar ledakan tepat di depan hidung musuh atau gerbang benteng. Sayang, sifatnya yang ceroboh bikin ia jarang sempat membaca tanda terima.",
    unit: { sprite: "mouse", count: 1, hp: 114, dmg: 0, cd: 1, range: 20, speed: 42, size: 60, explode: { radius: 46, dmg: 228 } },
  },
  turtle: {
    id: "turtle", name: "Penyu Perisai", cost: 4, icon: "turtle", role: "Tameng: tahan panah",
    good: "Pemanah, sihir", bad: "Damage-nya kecil",
    lore: "Veteran berkepala dingin dengan tempurung berlapis baja yang lebih keras dari kritik ibu mertua. Hujan panah musuh cuma terdengar seperti ketukan rintik hujan di atas punggungnya. Jalannya memang santai, tapi kesabarannya sanggup menghabiskan semua anak panah lawan.",
    unit: { sprite: "turtle", count: 1, hp: 580, dmg: 30, cd: 1.3, range: 22, speed: 20, size: 74, armor: 0.5 },
  },
  rabbit: {
    id: "rabbit", name: "Kelinci Tombak", cost: 2, icon: "rabbit", role: "Murah dan lincah",
    good: "Pemanah, dukun", bad: "Petarung berat",
    lore: "Prajurit bertelinga panjang yang bergerak lebih cepat daripada gosip di pasar desa. Dengan tombak bambu andalan dan ongkos sewa ramah kantong, ia gemar menyelinap untuk mengejutkan pemanah dan dukun. Asal jangan disuruh adu otot dengan petarung kelas berat.",
    unit: { sprite: "rabbit", count: 1, hp: 180, dmg: 45, cd: 0.85, range: 34, speed: 40, size: 66 },
  },
  frog: {
    id: "frog", name: "Kodok Tabib", cost: 4, icon: "frog", role: "Menyembuhkan kawan",
    good: "Serangan area", bad: "Diserbu sendirian",
    lore: "Tabib rawa yang lebih suka membagikan ramuan herbal hangat daripada ikut beradu pedang. Suara 'krook' merdunya konon ampuh menutup luka kawan di sekitarnya—sekaligus bikin lawan sedikit bingung. Jangan tinggalkan ia sendirian di garis depan, sebab ia bukan petarung sejati.",
    unit: { sprite: "frog", count: 1, hp: 240, dmg: 24, cd: 1.3, range: 76, speed: 22, size: 68, ranged: "ice", heal: { amount: 49, radius: 80, every: 2.2 } },
  },
  bee: {
    id: "bee", name: "Regu Lebah", cost: 3, icon: "bee", role: "3 lebah terbang",
    good: "Golem, Orc", bad: "Pemanah, area",
    lore: "Tiga prajurit mini bersayap yang menganggap semua raksasa darat sebagai bunga berukuran jumbo. Dengungan mereka bikin Golem dan Orc kebingungan menepis udara kosong. Satu tepukan serangan area memang berbahaya, tapi sebelum itu mereka siap menyengat habis-habisan!",
    unit: { sprite: "bee", count: 3, hp: 67, dmg: 23, cd: 0.8, range: 18, speed: 34, size: 46, flying: true },
  },
  rhino: {
    id: "rhino", name: "Badak Seruduk", cost: 5, icon: "rhino", role: "Seruduk 2,5x damage",
    good: "Pemanah, dukun", bad: "Gerombolan",
    lore: "Begitu cula baja ini mendapat ancang-ancang, tak ada rem yang sanggup menghentikannya di seluruh arena. Benturan pertamanya menghantam dengan kekuatan berlipat ganda, membuat barisan belakang musuh langsung kocar-kacir. Kelemahan utamanya hanyalah satu: ia susah berbelok kalau dikeroyok.",
    unit: { sprite: "rhino", count: 1, hp: 510, dmg: 55, cd: 1.2, range: 24, speed: 25, size: 86, charge: 2.5 },
  },

  // ---- Pasukan musuh ----
  gobRunner: {
    id: "gobRunner", name: "Goblin", cost: 2, icon: "goblin", role: "Cepat", good: "", bad: "",
    lore: "Makhluk hijau bertelinga lancip yang selalu berlari seolah baru saja mencuri sendok emas dari istana. Ia tak suka berlama-lama bertarung dan lebih senang menyerbu dengan gaya tak sopan. Kalau ada suara langkah kaki buru-buru, hampir pasti ulah si satu ini.",
    unit: { sprite: "goblin", count: 1, hp: 204, dmg: 47, cd: 0.9, range: 20, speed: 36, size: 58 },
  },
  goblins: {
    id: "goblins", name: "Gerombolan Goblin", cost: 3, icon: "goblin", role: "3 goblin", good: "", bad: "",
    lore: "Satu goblin sudah cukup bikin pusing, apalagi tiga sekaligus yang tak pernah sepakat siapa pemimpinnya. Mereka membawa pentungan kayu bekas dan semangat tinggi untuk mengeroyok siapa saja yang lewat. Beri mereka satu mantra area, langsung berubah jadi cerita lucu.",
    unit: { sprite: "goblin", count: 3, hp: 108, dmg: 34, cd: 0.95, range: 18, speed: 30, size: 50 },
  },
  archer: {
    id: "archer", name: "Pemanah Tulang", cost: 3, icon: "skel", role: "Jarak jauh", good: "", bad: "",
    lore: "Meski tubuhnya tinggal rangka, akurasi bidikannya masih setajam masa mudanya dulu. Ia berdiri santai di barisan belakang sambil menembakkan panah gelap tanpa pernah lelah menarik napas. Untung saja ia lupa caranya mengelak begitu didekati.",
    unit: { sprite: "skel", count: 1, hp: 90, dmg: 33, cd: 1.1, range: 108, speed: 22, size: 70, ranged: "dark" },
  },
  shaman: {
    id: "shaman", name: "Dukun Tulang", cost: 4, icon: "skel", role: "Serangan area", good: "", bad: "",
    lore: "Sesepuh kerangka yang gemar merapal mantra gelap dari balik jubah lusuhnya. Setiap lontaran sihirnya meledak di area luas, membuat pasukan kecil ikut kena imbasnya. Ia sering menggerutu kalau tongkatnya dipakai sebagai tempat bertengger burung.",
    unit: { sprite: "skel", count: 1, hp: 180, dmg: 38, cd: 1.45, range: 90, speed: 20, size: 80, splash: 34, ranged: "dark" },
  },
  orc: {
    id: "orc", name: "Orc Baja", cost: 4, icon: "orc", role: "Petarung berat", good: "", bad: "",
    lore: "Prajurit berotot baja yang sarapannya berupa batu kali dan secangkir kopi pahit. Ia berjalan mantap di garis depan sambil mengayunkan senjata berat yang bikin tanah bergetar. Jangan ajak ia adu panco kecuali kau membawa pasukan bantuan.",
    unit: { sprite: "orc", count: 1, hp: 465, dmg: 70, cd: 1.25, range: 24, speed: 20, size: 80 },
  },
  ogre: {
    id: "ogre", name: "Orc Pendobrak", cost: 5, icon: "orc", role: "Hanya gebuk benteng", good: "", bad: "",
    lore: "Raksasa keras kepala yang hanya punya satu hobi: menghancurkan tembok dan pintu benteng. Ia sengaja mengabaikan semua pasukan kecil karena menganggap mereka tak sepadan dengan tenaga besarnya. Kalau dibiarkan lewat, bentengmu bakal direnovasi paksa.",
    unit: { sprite: "orc", count: 1, hp: 990, dmg: 110, cd: 1.6, range: 22, speed: 18, size: 94, siege: true },
  },
  boss: {
    id: "boss", name: "Raja Iblis", cost: 7, icon: "boss", role: "Bos", good: "", bad: "",
    lore: "Penguasa takhta bayangan yang jarang turun tangan langsung kecuali pasukannya sudah kelelahan. Setiap hantaman besarnya menyapu area luas dan membuat seluruh arena terasa mengecil. Siapkan strategi terbaikmu, karena sang Raja tak pernah datang untuk basa-basi!",
    unit: { sprite: "boss", count: 1, hp: 1100, dmg: 105, cd: 1.35, range: 32, speed: 16, size: 112, splash: 44 },
  },
  bats: {
    id: "bats", name: "Kelelawar", cost: 3, icon: "bat", role: "Terbang", good: "", bad: "",
    lore: "Tiga penghuni gua yang baru bangun tidur dan langsung kesal karena sinarmu terlalu terang. Mereka terbang berkerumun dan menggigit cepat pasukan darat yang tak bisa mendongak. Satu panah atau sihir es biasanya cukup membuat mereka kembali ke langit-langit.",
    unit: { sprite: "bat", count: 3, hp: 70, dmg: 23, cd: 0.85, range: 18, speed: 32, size: 48, flying: true },
  },
  wolf: {
    id: "wolf", name: "Serigala", cost: 3, icon: "wolf", role: "Penyeruduk", good: "", bad: "",
    lore: "Pemburu berbulu kelabu yang menganggap garis depan musuh sebagai lintasan lari pagi. Begitu ia memacu kecepatan, taring pertamanya menerjang dengan tenaga ganda yang mengejutkan. Hadang sebelum ia sempat berancang-ancang, atau bersiaplah mundur selangkah!",
    unit: { sprite: "wolf", count: 1, hp: 280, dmg: 44, cd: 0.95, range: 22, speed: 32, size: 68, charge: 2 },
  },
  shroom: {
    id: "shroom", name: "Jamur Meledak", cost: 2, icon: "shroom", role: "Meledak", good: "", bad: "",
    lore: "Jamur rawa yang terlihat menggemaskan sampai kau sadar ia sedang menahan bersin sebesar meriam. Ia berjalan mendekat dengan polosnya, lalu meledak begitu saja di tengah kerumunan. Jangan pernah mengumpulkannya bersama pasukanmu dalam satu titik!",
    unit: { sprite: "shroom", count: 1, hp: 190, dmg: 0, cd: 1, range: 20, speed: 30, size: 60, explode: { radius: 46, dmg: 202 } },
  },
  troll: {
    id: "troll", name: "Troll Rawa", cost: 6, icon: "troll", role: "Pulih sendiri", good: "", bad: "",
    lore: "Penjaga rawa bertubuh lumut yang punya bakat ajaib: luka goresnya menutup sendiri sambil ia menguap. Kalau dibiarkan bertarung terlalu lama, usahamu terasa seperti menimba air dengan saringan. Serang dengan cepat dan kompak agar tak memberinya waktu istirahat!",
    unit: { sprite: "troll", count: 1, hp: 580, dmg: 56, cd: 1.5, range: 26, speed: 18, size: 96, splash: 24, regen: 18 },
  },
  necro: {
    id: "necro", name: "Pemanggil Arwah", cost: 5, icon: "necro", role: "Memanggil kerangka", good: "", bad: "",
    lore: "Penyihir gelap yang tak suka pergi sendirian ke mana pun—bahkan ke pertempuran. Setiap beberapa detik ia memanggil kerangka baru untuk menemani dan menghalangi jalanmu. Singkirkan sang pemanggil lebih dulu sebelum pesta tulangnya makin ramai!",
    unit: { sprite: "necro", count: 1, hp: 285, dmg: 36, cd: 1.4, range: 90, speed: 17, size: 82, ranged: "dark", summon: 5.5 },
  },
  minion: {
    id: "minion", name: "Kerangka", cost: 1, icon: "skel", role: "Panggilan", good: "", bad: "",
    lore: "Prajurit tulang panggilan yang selalu bersemangat meski belum tentu ingat apa tugasnya. Ia memang rapuh dan murah meriah, tetapi cukup ampuh untuk mengalihkan pukulan musuh besar. Di balik suara gemeretaknya, ia cuma ingin jadi bagian dari tim.",
    unit: { sprite: "skel", count: 1, hp: 60, dmg: 18, cd: 1, range: 18, speed: 30, size: 46 },
  },
  loot: {
    id: "loot", name: "Goblin Emas", cost: 0, icon: "goblin", role: "Buruan", good: "", bad: "",
    lore: "Ia membawa karung emas dan tidak berniat berbagi.",
    unit: { sprite: "goblin", count: 1, hp: 210, dmg: 0, cd: 1, range: 0, speed: 26, size: 62 },
  },
};

/** Urutan = urutan terbuka. */
export const PLAYER_CARDS: CardId[] = [
  "cat", "trio", "owl", "golem", "rabbit", "meteor", "turtle", "mouse", "frog", "hedgehog", "fox", "log", "bee", "cannon",
  "freeze", "monkey", "dragon", "bless", "snake", "rhino", "panda", "rooster", "lion", "zap", "raccoon", "bear", "vortex", "phoenix",
];
export const DECK_SIZE = 6;
export const START_DECK: CardId[] = ["cat", "trio", "owl"];
/** Kartu terbuka setelah mengalahkan babak sekian. */
export const UNLOCK_AT: Partial<Record<CardId, number>> = {
  golem: 1, rabbit: 2, meteor: 3, turtle: 4, mouse: 5, frog: 6, hedgehog: 7, fox: 8, log: 9, bee: 10, cannon: 11, freeze: 12,
  monkey: 13, dragon: 14, bless: 15, snake: 16, rhino: 17, panda: 18, rooster: 19, lion: 20, zap: 21, raccoon: 22, bear: 24,
  vortex: 26, phoenix: 28,
};

export type Rarity = "common" | "rare" | "epic" | "legend";
export const RARITY: Record<Rarity, { name: string; color: string; light: string; copies: number }> = {
  common: { name: "Biasa", color: "#5b8fc7", light: "#bfe0fb", copies: 6 },
  rare: { name: "Langka", color: "#e8902a", light: "#ffd9a0", copies: 4 },
  epic: { name: "Epik", color: "#9a4fd6", light: "#e2c2ff", copies: 3 },
  legend: { name: "Legenda", color: "#19a7a0", light: "#fff1a8", copies: 2 },
};
const RARITY_OF: Partial<Record<CardId, Rarity>> = {
  cannon: "rare", monkey: "rare", bless: "rare", snake: "rare", bear: "rare", log: "rare",
  panda: "epic", rooster: "epic", zap: "epic", raccoon: "epic", vortex: "epic", phoenix: "legend",
  golem: "rare", meteor: "rare", turtle: "rare", frog: "rare", fox: "epic", freeze: "epic", rhino: "epic", dragon: "legend", lion: "legend",
};
export const rarityOf = (id: CardId): Rarity => RARITY_OF[id] ?? "common";

/** Hero: menentukan jurus pamungkas di pertempuran. */
export type HeroId = "roar" | "blizzard" | "inferno" | "fortress";
export interface Hero { id: HeroId; name: string; skill: string; desc: string; lore: string; face: Sprite; color: string; unlock: number }
export const HEROES: Record<HeroId, Hero> = {
  roar: {
    id: "roar", name: "Raja Singa", skill: "Auman Raja", desc: "Pasukanmu pulih 35% dan mengamuk. Lawan terpental.",
    lore: "Satu aumannya konon cukup untuk mengguncang genteng istana sekaligus membangunkan prajurit yang tertidur di pos jaga. Saat ia mengaum di medan tempur, semangat kawan langsung berkobar dan lawan mundur setengah langkah. Rahasia suaranya? Teh hangat madu sebelum setiap pertempuran.",
    face: "lion", color: "#f7ba2f", unlock: 0,
  },
  blizzard: {
    id: "blizzard", name: "Nyi Rubah", skill: "Badai Es", desc: "Semua lawan beku 4 detik dan terluka.",
    lore: "Pendekar salju dari puncak utara yang selalu membawa kipas angin ajaib bersuhu minus seratus. Sekali ia mengangkat tangan, badai es turun menyelimuti arena dan membekukan lawan tepat di tengah gaya berlari mereka. Ia percaya musim panas cuma mitos buatan naga.",
    face: "fox", color: "#59c9f2", unlock: 5,
  },
  inferno: {
    id: "inferno", name: "Naga Tua", skill: "Hujan Api", desc: "Api menghantam semua lawan dan benteng mereka.",
    lore: "Sesepuh para naga yang sudah pensiun dari lomba terbang cepat, tetapi masih hobi membuat langit memerah. Ketika ia merasa pertempuran terlalu lambat, ia menjatuhkan hujan api ke seluruh pasukan dan benteng musuh. Setelah itu ia biasanya langsung minta bantal untuk tidur siang.",
    face: "dragon", color: "#ff6a3d", unlock: 10,
  },
  fortress: {
    id: "fortress", name: "Mbah Penyu", skill: "Benteng Abadi", desc: "Bentengmu pulih 25% dan pasukan jadi jauh lebih kuat.",
    lore: "Penjaga tertua Lembah Hijau yang hafal setiap retakan batu di tembok istana sejak zaman kakek buyutmu. Dengan satu ketukan tongkatnya, benteng kembali kokoh dan seluruh pasukan mendadak merasa kebal. Ia selalu bilang: yang terburu-buru biasanya cepat pulang.",
    face: "turtle", color: "#6fce5a", unlock: 15,
  },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];

export interface Modifier {
  id: "none" | "flood" | "glass" | "fury" | "meteor" | "drought";
  name: string;
  desc: string;
}
export const MODIFIERS: Record<Modifier["id"], Modifier> = {
  none: { id: "none", name: "Pertempuran Biasa", desc: "Tidak ada aturan khusus." },
  flood: { id: "flood", name: "Kristal Deras", desc: "Kristal kedua pihak terisi 40% lebih cepat." },
  glass: { id: "glass", name: "Benteng Retak", desc: "HP kedua benteng berkurang 35%." },
  meteor: { id: "meteor", name: "Hujan Meteor", desc: "Meteor liar jatuh berkala dan melukai siapa saja." },
  drought: { id: "drought", name: "Paceklik", desc: "Mulai dengan banyak kristal, tapi pengisiannya lambat." },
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
  /** detik saat gelombang serbuan datang */
  surges: number[];
  /** panglima mengamuk saat bentengnya tinggal separuh */
  enrage: boolean;
}

export type LevelKind = "normal" | "rush" | "bounty" | "elite" | "boss";
export const KINDS: Record<LevelKind, { name: string; desc: string; color: string }> = {
  normal: { name: "Pertempuran", desc: "Hancurkan benteng lawan.", color: "#3d97ee" },
  rush: { name: "Serbuan Kilat", desc: "Benteng rapuh, kristal deras, waktu singkat.", color: "#f08a24" },
  bounty: { name: "Berburu Harta", desc: "Peti jatuh terus. Emas 2x!", color: "#58ad3c" },
  elite: { name: "Panglima Elit", desc: "Lawan lebih kuat, hadiah kartu 1,5x.", color: "#9a4fd6" },
  boss: { name: "Bos Bab", desc: "Kalahkan bos untuk membuka bab baru.", color: "#d8453a" },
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
  shieldgob: [4, "goblins"], bomber: [6, "archer"], slime: [5, "orc"], drummer: [6, "gobRunner"], spider: [7, "archer"],
  mole: [9, "wolf"], ghost: [11, "bats"], vampire: [12, "orc"], witch: [13, "shaman"], yeti: [14, "troll"],
};

const ROTATION: Commander[] = [
  { name: "Gruk", title: "Kepala Goblin", face: "goblin", patience: 5, tip: "Suka menyerang cepat. Jawab di jalur yang sama.",
    deck: ["gobRunner", "goblins", "gobRunner", "archer", "goblins", "orc"] },
  { name: "Taring", title: "Pawang Serigala", face: "wolf", patience: 6, tip: "Serigala menyeruduk. Hadang sebelum sempat berlari.",
    deck: ["wolf", "goblins", "wolf", "archer", "gobRunner", "orc"] },
  { name: "Nyi Balung", title: "Pemimpin Pemanah", face: "skel", patience: 7, tip: "Banyak pemanah. Serbu dari dekat atau pakai tameng.",
    deck: ["archer", "shaman", "gobRunner", "archer", "orc", "goblins"] },
  { name: "Kapten Tameng", title: "Barisan Besi", face: "shieldgob", patience: 6, tip: "Perisai harus pecah dulu. Jangan menumpuk di dekat pelempar bom.",
    deck: ["shieldgob", "bomber", "goblins", "gobRunner", "archer", "orc"] },
  { name: "Bogrok", title: "Panglima Pendobrak", face: "orc", patience: 8, tip: "Pendobrak mengincar benteng. Keroyok pakai Trio.",
    deck: ["ogre", "archer", "goblins", "orc", "wolf", "shaman"] },
  { name: "Tuan Lendir", title: "Ahli Pembelahan", face: "slime", patience: 6, tip: "Lendir membelah saat mati. Siapkan serangan area.",
    deck: ["slime", "goblins", "slime", "shaman", "drummer", "wolf"] },
  { name: "Ratu Malam", title: "Penguasa Gua", face: "bat", patience: 6, tip: "Kelelawar terbang. Siapkan pasukan jarak jauh.",
    deck: ["bats", "troll", "bats", "archer", "wolf", "goblins"] },
  { name: "Nyai Arak", title: "Pemintal Jaring", face: "spider", patience: 7, tip: "Jaring menahan pasukanmu. Jangan kirim satu-satu.",
    deck: ["spider", "slime", "spider", "orc", "bats", "archer"] },
  { name: "Mbah Jamur", title: "Penjaga Rawa", face: "shroom", patience: 7, tip: "Jamur meledak. Hentikan dari jauh, jangan menumpuk.",
    deck: ["shroom", "troll", "shroom", "shaman", "goblins", "meteor"] },
  { name: "Tok Gali", title: "Raja Terowongan", face: "mole", patience: 7, tip: "Penggali muncul di belakang. Lindungi penembakmu.",
    deck: ["mole", "drummer", "mole", "bomber", "orc", "goblins"] },
  { name: "Ki Arwah", title: "Pemanggil Kerangka", face: "necro", patience: 7, tip: "Kejar sang pemanggil sebelum kerangkanya menumpuk.",
    deck: ["necro", "orc", "bats", "ogre", "necro", "wolf"] },
  { name: "Nyonya Kelam", title: "Bangsawan Malam", face: "vampire", patience: 7, tip: "Hantu kadang tak tersentuh, vampir menghisap darah. Keroyok.",
    deck: ["ghost", "vampire", "witch", "bats", "ghost", "shieldgob"] },
  { name: "Si Salju", title: "Raksasa Puncak", face: "yeti", patience: 8, tip: "Yeti membekukan. Serang dari jauh.",
    deck: ["yeti", "witch", "shieldgob", "bomber", "ghost", "drummer"] },
];

/** Bos bergiliran tiap bab. */
const BOSSES: Commander[] = [
  { name: "Raja Iblis", title: "Penguasa Takhta", face: "boss", patience: 8, tip: "Simpan pasukan untuk menghadang sang Raja.",
    deck: ["boss", "archer", "goblins", "orc", "meteor", "gobRunner"] },
  { name: "Raja Lendir", title: "Penelan Kas Kerajaan", face: "slimeking", patience: 8, tip: "Sang Raja membelah dua kali. Simpan serangan area.",
    deck: ["slimeking", "slime", "goblins", "bomber", "shieldgob", "meteor"] },
  { name: "Ratu Laba-laba", title: "Induk Jaring", face: "spiderqueen", patience: 8, tip: "Ia menetaskan anak sepanjang jalan.",
    deck: ["spiderqueen", "spider", "bats", "orc", "witch", "meteor"] },
  { name: "Naga Tulang", title: "Arwah Langit", face: "bonedragon", patience: 8, tip: "Bos terbang! Bawa pasukan jarak jauh.",
    deck: ["bonedragon", "ghost", "vampire", "drummer", "archer", "meteor"] },
];

export function getOpponent(level: number): Opponent {
  const pos = ((level - 1) % CHAPTER_SIZE) + 1;
  const kind: LevelKind =
    pos === 10 ? "boss" : pos === 5 ? "elite" : pos === 3 || pos === 9 ? "rush" : pos === 6 ? "bounty" : "normal";
  const isBoss = kind === "boss";
  const slot = (level - 1 - Math.floor((level - 1) / CHAPTER_SIZE)) % ROTATION.length;
  const c = isBoss ? BOSSES[(chapterOf(level) - 1) % BOSSES.length] : ROTATION[slot];
  // Babak 4, 7, dan 8 punya aturan khusus yang bergiliran supaya tiap bab terasa beda
  const rules: Modifier["id"][] = ["fury", "glass", "meteor", "drought"];
  const chapterIdx = chapterOf(level) - 1;
  const special: Modifier["id"] =
    kind === "rush" ? "flood"
    : level > 3 && (pos === 4 || pos === 8) ? rules[(chapterIdx * 2 + (pos === 8 ? 1 : 0)) % 4]
    : level > 10 && pos === 7 ? rules[(chapterIdx + 1) % 4]
    : "none";

  // Kurva gigi gergaji: naik pelan, memuncak di Elit/Bos, lalu ada babak "napas".
  const base = level === 1 ? 0.75 : level === 2 ? 0.95 : Math.min(2.4, 1.18 + Math.min(level - 3, 17) * 0.023 + Math.max(0, level - 20) * 0.008);
  const wave = kind === "elite" ? 0.07 : kind === "bounty" ? -0.07 : pos === 1 && level > 1 ? -0.1 : isBoss ? (level === 10 ? -0.15 : -0.12) : 0;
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
    surges: level < 6 || kind === "rush" || kind === "bounty" ? [] : level < 12 ? [65] : [50, 105],
    enrage: level >= 5 && kind !== "rush",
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
