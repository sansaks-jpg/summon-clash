// Mesin audio (Web Audio). Semua suara adalah rekaman CC0, lihat src/assets/audio/CREDITS.txt.

const FILES = import.meta.glob<string>("../assets/audio/*.mp3", { eager: true, query: "?url", import: "default" });

/** "hit-2.mp3" masuk grup "hit"; tiap diputar dipilih satu varian acak. */
const GROUPS: Record<string, string[]> = {};
for (const [path, url] of Object.entries(FILES)) {
  const name = path.split("/").pop()!.replace(/(-\d+)?\.mp3$/, "");
  (GROUPS[name] ??= []).push(url);
}

export type BgmName = "menu" | "map" | "battle" | "battle2" | "boss" | "tense";
export type JingleName = "victory" | "defeat";

export interface SfxOpts {
  volume?: number;
  /** pengali kecepatan putar (nada) */
  rate?: number;
  /** -1 kiri .. 1 kanan */
  pan?: number;
  /** jeda sebelum diputar (ms) */
  delay?: number;
}

/** volume dasar dan jeda minimal (ms) tiap grup, supaya aksi beruntun tidak jadi bising */
const MIX: Record<string, [volume: number, gap: number]> = {
  click: [0.5, 40], tab: [0.45, 60], toggle: [0.5, 60], open: [0.55, 80], close: [0.5, 80], error: [0.5, 200],
  select: [0.8, 60], deploy: [0.6, 100], coin: [0.45, 200], coins: [0.55, 300], gem: [0.55, 90], star: [0.6, 60],
  blade: [0.3, 90], punch: [0.35, 90], heavy: [0.45, 150], bite: [0.3, 110], hit: [0.22, 90], crit: [0.42, 220],
  arrow: [0.45, 100], ice: [0.28, 140], fire: [0.35, 180], dark: [0.35, 140], bolt: [0.2, 260], castle: [0.45, 220],
  die_ally: [0.4, 180], die_foe: [0.38, 180], die_bone: [0.4, 180], die_big: [0.55, 250],
  summon: [0.3, 200], heal: [0.3, 800], combo: [0.6, 60], tick: [0.9, 500],
};
/** tidak pernah dibuang walau sedang ramai */
const IMPORTANT = /^(ulti_|collapse|elite|ready|warn|start|gong|meteor|freeze|boom|altar|chest|unlock|upgrade|click|select|deploy|error|star|tick)/;
const MAX_VOICES = 14;
const MUSIC_LEVEL = 0.42;
const AMB_LEVEL = 0.5;

let ctx: AudioContext | null = null;
let sfxBus: GainNode;
let musicBus: GainNode;
let ambBus: GainNode;
let duckBus: GainNode;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const last: Record<string, number> = {};
let voices = 0;
let lastUi = -1e9;

const settings = { sound: true, music: true, sfxVol: 0.9, musicVol: 0.7 };
let wanted: BgmName | null = null;
let dimmed = false;

interface Track { key: string; src: AudioBufferSourceNode; gain: GainNode }
let current: Track | null = null;
let amb: Track | null = null;
let jingleToken = 0;
let jingling: AudioBufferSourceNode | null = null;

function load(url: string) {
  let p = buffers.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx!.decodeAudioData(b))
      .catch(() => null);
    buffers.set(url, p);
  }
  return p;
}

const isLong = (name: string) => /^(bgm_|jingle_|amb_)/.test(name);

function ramp(g: GainNode, to: number, sec: number) {
  const t = ctx!.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(to, t + sec);
}

function applyLevels(sec = 0.15) {
  if (!ctx) return;
  ramp(sfxBus, settings.sound ? settings.sfxVol : 0, sec);
  ramp(ambBus, settings.sound ? settings.sfxVol * AMB_LEVEL : 0, sec);
  ramp(musicBus, settings.music ? settings.musicVol * MUSIC_LEVEL * (dimmed ? 0.35 : 1) : 0, sec);
}

/** Browser baru mengizinkan suara setelah sentuhan pertama. */
export function unlockAudio() {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return;
    }
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -10;
    master.knee.value = 8;
    master.ratio.value = 8;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    musicBus = ctx.createGain();
    ambBus = ctx.createGain();
    duckBus = ctx.createGain();
    sfxBus.connect(master);
    ambBus.connect(master);
    musicBus.connect(duckBus).connect(master);
    applyLevels(0.01);
    // SFX pendek disiapkan di awal supaya tidak terlambat saat pertama dipakai
    for (const [name, urls] of Object.entries(GROUPS)) if (!isLong(name)) urls.forEach((u) => void load(u));
  }
  if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
  syncMusic();
}

export function sfx(name: string, opts: SfxOpts = {}) {
  const urls = GROUPS[name];
  const ui = /^(click|tab|toggle|open|close|error|select|deploy|coins|upgrade|chest|reveal|unlock)$/.test(name);
  if (ui) lastUi = performance.now();
  if (!urls || !settings.sound || !ctx || document.hidden) return;
  const [vol, gap] = MIX[name] ?? [0.6, 120];
  const now = performance.now() + (opts.delay ?? 0);
  if (Math.abs(now - (last[name] ?? -1e9)) < gap) return;
  if (voices >= MAX_VOICES && !IMPORTANT.test(name)) return;
  last[name] = now;
  const asked = performance.now();
  void load(urls[Math.floor(Math.random() * urls.length)]).then((buf) => {
    // suara yang telat dimuat lebih baik dilewati
    if (!buf || !ctx || performance.now() - asked > 400) return;
    const s = ctx.createBufferSource();
    const g = ctx.createGain();
    const jitter = ui || name === "combo" || name === "star" ? 1 : 0.94 + Math.random() * 0.12;
    s.buffer = buf;
    s.playbackRate.value = (opts.rate ?? 1) * jitter;
    g.gain.value = opts.volume ?? vol;
    s.connect(g);
    if (opts.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      g.connect(p).connect(sfxBus);
    } else g.connect(sfxBus);
    voices++;
    s.onended = () => voices--;
    s.start(ctx.currentTime + (opts.delay ?? 0) / 1000);
  });
}

/** Klik bawaan untuk tombol; dilewati bila tombol itu sudah membunyikan suara sendiri. */
export function uiClick(name = "click") {
  if (performance.now() - lastUi > 60) sfx(name);
}

function fadeOut(t: Track | null, sec: number) {
  if (!t || !ctx) return;
  ramp(t.gain, 0, sec);
  try {
    t.src.stop(ctx.currentTime + sec + 0.02);
  } catch {
    /* sudah berhenti */
  }
}

function startLoop(key: string, buf: AudioBuffer, bus: GainNode, fade: number): Track {
  const src = ctx!.createBufferSource();
  const gain = ctx!.createGain();
  src.buffer = buf;
  src.loop = true;
  gain.gain.value = 0;
  src.connect(gain).connect(bus);
  src.start();
  ramp(gain, 1, fade);
  return { key, src, gain };
}

function syncMusic() {
  if (!ctx) return;
  // suara hutan menemani semua layar
  if (!amb) {
    const url = GROUPS.amb_forest?.[0];
    if (url) {
      amb = { key: "pending", src: null!, gain: null! };
      void load(url).then((buf) => {
        if (buf && ctx) amb = startLoop("forest", buf, ambBus, 2);
      });
    }
  }
  if (jingling) return;
  const name = wanted;
  if (!name || !settings.music) {
    fadeOut(current, 0.5);
    current = null;
    return;
  }
  if (current?.key === name) return;
  const url = GROUPS[`bgm_${name}`]?.[0];
  if (!url) return;
  void load(url).then((buf) => {
    if (!buf || !ctx || wanted !== name || !settings.music || jingling || current?.key === name) return;
    fadeOut(current, 0.9);
    current = startLoop(name, buf, musicBus, current ? 0.9 : 0.4);
    // musik lain dibuang dari memori (hasil decode-nya besar)
    for (const [group, urls] of Object.entries(GROUPS)) if (group.startsWith("bgm_") && group !== `bgm_${name}`) urls.forEach((u) => buffers.delete(u));
  });
}

function stopJingle() {
  jingleToken++;
  try {
    jingling?.stop();
  } catch {
    /* sudah berhenti */
  }
  jingling = null;
}

export function music(name: BgmName | null) {
  // dipanggil tiap frame oleh arena: abaikan bila tidak ada perubahan
  if (name === wanted && !jingling) return;
  if (name) stopJingle();
  wanted = name;
  syncMusic();
}

/** Lagu pendek menang/kalah; setelah selesai musik `then` masuk pelan-pelan. */
export function jingle(name: JingleName, then: BgmName, delay = 0) {
  stopJingle();
  wanted = null;
  fadeOut(current, 0.3);
  current = null;
  wanted = then;
  const url = GROUPS[`jingle_${name}`]?.[0];
  if (!ctx || !url || !settings.music) return syncMusic();
  const token = jingleToken;
  const src = ctx.createBufferSource();
  jingling = src;
  void load(url).then((buf) => {
    if (!buf || !ctx || token !== jingleToken) return;
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 1.6;
    src.connect(g).connect(musicBus);
    src.onended = () => {
      if (token !== jingleToken) return;
      jingling = null;
      syncMusic();
    };
    src.start(ctx.currentTime + delay / 1000);
  });
}

/** Kecilkan musik sejenak supaya suara penting terdengar jelas. */
export function duck(level = 0.3, ms = 1200) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const g = duckBus.gain;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(level, t + 0.08);
  g.setValueAtTime(level, t + ms / 1000);
  g.linearRampToValueAtTime(1, t + ms / 1000 + 0.6);
}

/** Musik diredam saat permainan dijeda. */
export function dimMusic(on: boolean) {
  dimmed = on;
  applyLevels(0.3);
}

export function setAudio(next: Partial<typeof settings>) {
  Object.assign(settings, next);
  applyLevels();
  syncMusic();
}

document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (document.hidden) void ctx.suspend();
  else void ctx.resume();
});
