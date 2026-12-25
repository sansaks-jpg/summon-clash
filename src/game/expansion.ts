// Ekspansi: kartu pemain & pasukan musuh baru. Murni data.
import type { Card, CardId } from "./data";

export type NewCardId =
  // pemain
  | "hedgehog" | "log" | "cannon" | "monkey" | "bless" | "snake" | "panda"
  | "rooster" | "zap" | "raccoon" | "bear" | "vortex" | "phoenix"
  // musuh
  | "shieldgob" | "bomber" | "slime" | "slimelet" | "drummer" | "spider" | "spiderling"
  | "mole" | "ghost" | "vampire" | "witch" | "yeti"
  // bos
  | "slimeking" | "spiderqueen" | "bonedragon";

export const NEW_CARDS: Record<NewCardId, Card> = {
  // ================= PEMAIN =================
  hedgehog: {
    id: "hedgehog", name: "Landak Duri", cost: 3, icon: "hedgehog", role: "Membalas pukulan",
    good: "Serigala, Vampir", bad: "Pemanah, area",
    lore: "Pendekar mungil yang tak pernah memukul duluan, karena memang tak perlu. Siapa pun yang berani menghantamnya akan pulang membawa oleh-oleh duri.",
    unit: { sprite: "hedgehog", count: 1, hp: 330, dmg: 30, cd: 1.1, range: 22, speed: 24, size: 64, thorns: 0.7 },
  },
  log: {
    id: "log", name: "Gelondong", cost: 2, icon: "log", role: "Mantra: menggilas & mendorong",
    good: "Gerombolan, Tikus Tanah", bad: "Pasukan terbang",
    lore: "Batang pohon tua yang menyimpan dendam pada siapa saja yang berdiri di turunan. Sekali menggelinding, tak ada yang sempat berdiskusi.",
    spell: { kind: "log", radius: 34, dmg: 105, delay: 0.15, travel: 160, push: 30 },
  },
  cannon: {
    id: "cannon", name: "Meriam Berang", cost: 4, icon: "cannon", role: "Bangunan: umpan pendobrak",
    good: "Golem, Pendobrak", bad: "Terbang, mantra",
    lore: "Berang-berang insinyur yang membangun meriam dari kayu bendungannya sendiri. Raksasa paling keras kepala pun tergoda menghantamnya lebih dulu.",
    unit: { sprite: "cannon", count: 1, hp: 580, dmg: 58, cd: 1.0, range: 135, speed: 0, size: 78, ranged: "bomb", life: 28, groundOnly: true },
  },
  monkey: {
    id: "monkey", name: "Monyet Bumerang", cost: 4, icon: "monkey", role: "Tembakan menembus barisan",
    good: "Barisan panjang", bad: "Petarung dekat",
    lore: "Jagoan lempar dari hutan seberang. Bumerangnya melewati kepala satu, dua, tiga musuh, lalu pulang dengan wajah tanpa dosa.",
    unit: { sprite: "monkey", count: 1, hp: 150, dmg: 40, cd: 1.5, range: 96, speed: 24, size: 68, ranged: "boomerang", pierce: 150 },
  },
  bless: {
    id: "bless", name: "Hujan Berkah", cost: 3, icon: "bless", role: "Mantra: pulih & bersih",
    good: "Racun, kutukan, area", bad: "Ledakan sekali mati",
    lore: "Gerimis hijau wangi daun mint yang turun hanya untuk kawan. Luka menutup, racun luntur, dan kutukan pergi tanpa pamit.",
    spell: { kind: "bless", radius: 66, dmg: 0, delay: 0.3, heal: 200 },
  },
  snake: {
    id: "snake", name: "Ular Bisa", cost: 3, icon: "snake", role: "Racun tembus perisai",
    good: "Troll, Goblin Perisai", bad: "Gerombolan",
    lore: "Peramu racun berkerudung yang berbicara pelan dan menyembur cepat. Raksasa yang biasa pulih sendiri mendadak lupa caranya sembuh.",
    unit: { sprite: "snake", count: 1, hp: 170, dmg: 16, cd: 1.2, range: 72, speed: 27, size: 66, ranged: "venom", poison: { dps: 28, dur: 4 } },
  },
  panda: {
    id: "panda", name: "Biksu Panda", cost: 4, icon: "panda", role: "Pukulan ke-3 mementalkan",
    good: "Orc, Serigala", bad: "Penembak, gerombolan",
    lore: "Pertapa gemuk yang menghitung napasnya: satu, dua, DUAR. Telapak ketiganya membuat lawan terbang mundur sambil merenungkan hidup.",
    unit: { sprite: "panda", count: 1, hp: 520, dmg: 48, cd: 1.1, range: 24, speed: 22, size: 80, knock: { every: 3, dist: 40, stun: 0.8 } },
  },
  rooster: {
    id: "rooster", name: "Ayam Genderang", cost: 4, icon: "rooster", role: "Aura: kawan lebih ganas",
    good: "Dorongan beramai-ramai", bad: "Diserbu sendirian",
    lore: "Jago kampung yang berhenti berkokok subuh demi karier sebagai penabuh genderang perang. Iramanya membuat siapa pun ingin menyerang lebih cepat.",
    unit: { sprite: "rooster", count: 1, hp: 240, dmg: 20, cd: 1.2, range: 22, speed: 23, size: 68, aura: { radius: 90, haste: 0.35 } },
  },
  zap: {
    id: "zap", name: "Petir Cabang", cost: 4, icon: "zap", role: "Mantra: sambar 3 terkuat",
    good: "Dukun, Penabuh, Vampir", bad: "Gerombolan",
    lore: "Petir pemilih yang hanya mau menyambar tiga sasaran paling gemuk. Sisanya cuma kebagian rambut berdiri.",
    spell: { kind: "zap", radius: 84, dmg: 170, delay: 0.4, targets: 3, stun: 0.8 },
  },
  raccoon: {
    id: "raccoon", name: "Rakun Ninja", cost: 3, icon: "raccoon", role: "Melompat ke penembak",
    good: "Pemanah, Penyihir", bad: "Gerombolan, tank",
    lore: "Pencuri bakpao yang kini mencuri nyawa penyihir. Ia menghilang dalam asap lalu muncul tepat di belakang orang yang merasa paling aman.",
    unit: { sprite: "raccoon", count: 1, hp: 200, dmg: 60, cd: 0.9, range: 20, speed: 34, size: 62, leap: 190 },
  },
  bear: {
    id: "bear", name: "Beruang Amuk", cost: 5, icon: "bear", role: "Mengamuk saat terluka",
    good: "Duel panjang", bad: "Gerombolan, ledakan",
    lore: "Ramah, pemalu, dan penggemar madu, sampai darahnya tinggal separuh. Sesudah itu jangan ajak bicara.",
    unit: { sprite: "bear", count: 1, hp: 740, dmg: 60, cd: 1.3, range: 26, speed: 22, size: 90, berserk: 1.7 },
  },
  vortex: {
    id: "vortex", name: "Pusaran", cost: 3, icon: "vortex", role: "Mantra: sedot jadi satu",
    good: "Kombo dengan Meteor", bad: "Damage sendirian kecil",
    lore: "Angin puting beliung kecil yang hobi merapikan. Musuh yang berserakan dikumpulkan jadi satu tumpukan, siap dihadiahi meteor.",
    spell: { kind: "vortex", radius: 96, dmg: 70, delay: 0.4, stun: 1.1 },
  },
  phoenix: {
    id: "phoenix", name: "Burung Phoenix", cost: 6, icon: "phoenix", role: "Terbang, bangkit sekali",
    good: "Petarung dekat", bad: "Pemanah banyak",
    lore: "Burung api yang menganggap kematian sekadar tidur siang. Ia menjadi telur, menghangatkan diri, lalu menetas lagi dengan suasana hati lebih panas.",
    unit: { sprite: "phoenix", count: 1, hp: 270, dmg: 42, cd: 1.3, range: 70, speed: 26, size: 80, splash: 30, flying: true, ranged: "fire", revive: 0.6 },
  },

  // ================= MUSUH =================
  shieldgob: {
    id: "shieldgob", name: "Goblin Perisai", cost: 3, icon: "shieldgob", role: "Perisai harus dipecah", good: "", bad: "",
    lore: "Goblin yang menemukan tutup tong besi dan merasa tak terkalahkan. Pukul terus sampai pecah, atau racuni lewat belakang perisainya.",
    unit: { sprite: "shieldgob", count: 1, hp: 170, dmg: 32, cd: 1.1, range: 22, speed: 26, size: 64, shield: 140 },
  },
  bomber: {
    id: "bomber", name: "Goblin Pelempar Bom", cost: 4, icon: "bomber", role: "Lemparan area", good: "", bad: "",
    lore: "Tangannya panjang, sumbunya pendek. Jangan menumpuk pasukan di dekatnya.",
    unit: { sprite: "bomber", count: 1, hp: 110, dmg: 38, cd: 2.2, range: 92, speed: 20, size: 64, ranged: "bomb", splash: 28 },
  },
  slime: {
    id: "slime", name: "Lendir Besar", cost: 4, icon: "slime", role: "Membelah jadi dua", good: "", bad: "",
    lore: "Gumpalan hijau yang tidak bisa mati dengan sopan: ia selalu meninggalkan dua anak.",
    unit: { sprite: "slime", count: 1, hp: 290, dmg: 32, cd: 1.2, range: 22, speed: 21, size: 74, split: { card: "slimelet", n: 2 } },
  },
  slimelet: {
    id: "slimelet", name: "Lendir Kecil", cost: 1, icon: "slime", role: "Pecahan", good: "", bad: "",
    lore: "Separuh dari masalah sebelumnya, dengan semangat dua kali lipat.",
    unit: { sprite: "slime", count: 1, hp: 80, dmg: 16, cd: 1.0, range: 18, speed: 28, size: 44 },
  },
  drummer: {
    id: "drummer", name: "Orc Penabuh", cost: 4, icon: "drummer", role: "Aura: pasukan lawan lebih cepat", good: "", bad: "",
    lore: "Tak pandai berkelahi, tapi dentum genderangnya membuat seluruh barisan kesetanan. Singkirkan dia dulu.",
    unit: { sprite: "drummer", count: 1, hp: 230, dmg: 20, cd: 1.3, range: 22, speed: 21, size: 76, aura: { radius: 85, haste: 0.25 } },
  },
  spider: {
    id: "spider", name: "Laba-laba Jaring", cost: 3, icon: "spider", role: "Jaring menahan gerak", good: "", bad: "",
    lore: "Setiap ludah keduanya adalah jaring lengket. Ksatria paling gagah pun mendadak jadi kepompong.",
    unit: { sprite: "spider", count: 1, hp: 200, dmg: 24, cd: 1.3, range: 80, speed: 23, size: 62, ranged: "web", stun: { every: 2, dur: 1.2 } },
  },
  spiderling: {
    id: "spiderling", name: "Anak Laba-laba", cost: 1, icon: "spider", role: "Panggilan", good: "", bad: "",
    lore: "Delapan kaki, nol sopan santun.",
    unit: { sprite: "spider", count: 1, hp: 55, dmg: 16, cd: 0.8, range: 16, speed: 36, size: 36 },
  },
  mole: {
    id: "mole", name: "Tikus Tanah Penggali", cost: 3, icon: "mole", role: "Menggali ke barisan belakang", good: "", bad: "",
    lore: "Masuk tanah di sana, keluar di dapurmu. Selama di bawah tanah ia tak bisa disentuh.",
    unit: { sprite: "mole", count: 1, hp: 230, dmg: 52, cd: 1.0, range: 20, speed: 27, size: 62, burrow: true },
  },
  ghost: {
    id: "ghost", name: "Hantu Lentera", cost: 3, icon: "ghost", role: "Berkala tak tersentuh", good: "", bad: "",
    lore: "Kadang ada, kadang tidak. Serang saat lenteranya menyala terang.",
    unit: { sprite: "ghost", count: 1, hp: 190, dmg: 36, cd: 1.1, range: 22, speed: 24, size: 68, phase: { every: 2.8, dur: 1.2 } },
  },
  vampire: {
    id: "vampire", name: "Vampir Bangsawan", cost: 5, icon: "vampire", role: "Menghisap darah", good: "", bad: "",
    lore: "Bangsawan kelelawar yang tiap gigitannya mengisi ulang nyawanya. Keroyok, jangan diajak duel.",
    unit: { sprite: "vampire", count: 1, hp: 370, dmg: 48, cd: 1.15, range: 22, speed: 26, size: 82, drain: 0.6 },
  },
  witch: {
    id: "witch", name: "Nenek Kutukan", cost: 4, icon: "witch", role: "Melemahkan serangan", good: "", bad: "",
    lore: "Sekali ia menunjuk, pedangmu terasa seberat lemari dan tumpul seperti sendok.",
    unit: { sprite: "witch", count: 1, hp: 170, dmg: 28, cd: 1.5, range: 92, speed: 19, size: 76, ranged: "dark", weaken: 3 },
  },
  yeti: {
    id: "yeti", name: "Yeti Puncak", cost: 6, icon: "yeti", role: "Hantaman ke-3 membekukan", good: "", bad: "",
    lore: "Gumpalan bulu raksasa. Hantaman ketiganya membekukan siapa pun di sekitarnya.",
    unit: { sprite: "yeti", count: 1, hp: 620, dmg: 44, cd: 1.6, range: 28, speed: 17, size: 98, splash: 24, stun: { every: 3, dur: 0.9 } },
  },

  // ================= BOS =================
  slimeking: {
    id: "slimeking", name: "Raja Lendir", cost: 7, icon: "slimeking", role: "Bos", good: "", bad: "",
    lore: "Lendir bermahkota yang menelan kas kerajaan. Tumbang satu, muncul dua lendir besar, lalu empat lendir kecil.",
    unit: { sprite: "slimeking", count: 1, hp: 850, dmg: 80, cd: 1.5, range: 30, speed: 15, size: 112, splash: 40, split: { card: "slime", n: 2 } },
  },
  spiderqueen: {
    id: "spiderqueen", name: "Ratu Laba-laba", cost: 7, icon: "spiderqueen", role: "Bos", good: "", bad: "",
    lore: "Ibu dari segala jaring. Anak-anaknya menetas sepanjang jalan.",
    unit: { sprite: "spiderqueen", count: 1, hp: 880, dmg: 62, cd: 1.6, range: 80, speed: 14, size: 112, splash: 30, ranged: "web", stun: { every: 3, dur: 1.1 }, summon: 5.5, summonCard: "spiderling" },
  },
  bonedragon: {
    id: "bonedragon", name: "Naga Tulang", cost: 7, icon: "bonedragon", role: "Bos terbang", good: "", bad: "",
    lore: "Naga purba yang bangkit tanpa daging tapi penuh dendam. Hanya penembak, mantra, dan bentengmu yang sanggup menggapainya.",
    unit: { sprite: "bonedragon", count: 1, hp: 780, dmg: 62, cd: 1.7, range: 80, speed: 15, size: 112, splash: 42, flying: true, ranged: "dark" },
  },
};

export const BOSS_CARDS: CardId[] = ["boss", "slimeking", "spiderqueen", "bonedragon"];

/** Daftar Buku Musuh: kartu + stage kemunculan pertama + cara mengalahkan. */
export const BESTIARY: { id: CardId; from: number; counter: string }[] = [
  { id: "gobRunner", from: 1, counter: "Ksatria atau apa saja yang murah." },
  { id: "goblins", from: 1, counter: "Serangan area: Meteor, Gelondong, Raja Singa." },
  { id: "archer", from: 1, counter: "Penyu Perisai di depan, atau Rakun Ninja." },
  { id: "wolf", from: 2, counter: "Hadang sebelum berlari. Landak membalas taringnya." },
  { id: "orc", from: 2, counter: "Keroyok dengan Trio Kucing." },
  { id: "shaman", from: 3, counter: "Petir Cabang atau Rakun Ninja." },
  { id: "bats", from: 3, counter: "Pemanah, Regu Lebah, Naga." },
  { id: "shieldgob", from: 4, counter: "Racun Ular Bisa menembus perisai." },
  { id: "ogre", from: 4, counter: "Pancing dengan Meriam Berang." },
  { id: "bomber", from: 6, counter: "Jangan menumpuk. Serbu dengan Rakun." },
  { id: "shroom", from: 5, counter: "Ledakkan dari jauh." },
  { id: "slime", from: 5, counter: "Siapkan serangan area untuk anak-anaknya." },
  { id: "troll", from: 6, counter: "Ular Bisa menghentikan pemulihannya." },
  { id: "drummer", from: 6, counter: "Petir Cabang menyambar si penabuh." },
  { id: "spider", from: 7, counter: "Hujan Berkah melepas jaring." },
  { id: "necro", from: 8, counter: "Kejar pemanggilnya lebih dulu." },
  { id: "mole", from: 9, counter: "Sisakan petarung di belakang penembakmu." },
  { id: "ghost", from: 11, counter: "Tunggu ia menampakkan diri. Pasukan kuat bertahan lama." },
  { id: "vampire", from: 12, counter: "Keroyok sekaligus agar hisapannya kalah cepat." },
  { id: "witch", from: 13, counter: "Hujan Berkah menghapus kutukan." },
  { id: "yeti", from: 14, counter: "Penembak dari belakang dan racun." },
  { id: "boss", from: 10, counter: "Tameng di depan, penembak di belakang." },
  { id: "slimeking", from: 20, counter: "Simpan Meteor untuk pecahannya." },
  { id: "spiderqueen", from: 30, counter: "Serangan area menyapu anak-anaknya." },
  { id: "bonedragon", from: 40, counter: "Wajib bawa penembak: Pemanah, Monyet, Ular." },
];
