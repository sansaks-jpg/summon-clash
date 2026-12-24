import menu from "../assets/audio/bgm_menu.mp3";
import battle from "../assets/audio/bgm_battle.mp3";
import boss from "../assets/audio/bgm_boss.mp3";
import click from "../assets/audio/sfx_click.mp3";
import card from "../assets/audio/sfx_card.mp3";
import summon from "../assets/audio/sfx_summon_common.mp3";
import hit from "../assets/audio/sfx_hit.mp3";
import slash from "../assets/audio/sfx_slash.mp3";
import arrow from "../assets/audio/sfx_arrow.mp3";
import fire from "../assets/audio/sfx_fire.mp3";
import ice from "../assets/audio/sfx_ice.mp3";
import horn from "../assets/audio/sfx_boss.mp3";
import coin from "../assets/audio/sfx_coin.mp3";
import crit from "../assets/audio/sfx_crit.mp3";
import evolve from "../assets/audio/sfx_evolve.mp3";
import victory from "../assets/audio/sfx_victory.mp3";
import defeat from "../assets/audio/sfx_defeat.mp3";

const SFX = { click, card, summon, hit, slash, arrow, fire, ice, horn, coin, crit, evolve, victory, defeat };
const BGM = { menu, battle, boss };
export type SfxName = keyof typeof SFX;
export type BgmName = keyof typeof BGM;

let ctx: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const last: Record<string, number> = {};
let soundOn = true;
let musicOn = true;
let wanted: BgmName | null = null;
let current: { name: BgmName; src: AudioBufferSourceNode } | null = null;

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

/** Browser baru mengizinkan suara setelah sentuhan pertama. */
export function unlockAudio() {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  syncMusic();
}

// Jeda minimal tiap suara (ms) supaya aksi beruntun tidak jadi bising
const GAP: Partial<Record<SfxName, number>> = {
  horn: 6000, click: 120, card: 220, summon: 280, hit: 140, crit: 320, arrow: 220,
  fire: 300, ice: 300, slash: 320, coin: 350, evolve: 400,
};
const MAX_VOICES = 5;
let voices = 0;

export function sfx(name: SfxName, volume = 0.7) {
  if (!soundOn || !ctx || document.hidden) return;
  const now = performance.now();
  if (now - (last[name] ?? -1e9) < (GAP[name] ?? 150)) return;
  const important = name === "victory" || name === "defeat" || name === "evolve";
  if (voices >= MAX_VOICES && !important) return;
  last[name] = now;
  void load(SFX[name]).then((buf) => {
    if (!buf || !ctx) return;
    const s = ctx.createBufferSource();
    const g = ctx.createGain();
    s.buffer = buf;
    s.playbackRate.value = 0.95 + Math.random() * 0.1;
    g.gain.value = volume;
    s.connect(g).connect(ctx.destination);
    voices++;
    s.onended = () => voices--;
    s.start();
  });
}

function stopMusic() {
  try {
    current?.src.stop();
  } catch {
    /* sudah berhenti */
  }
  current = null;
}

function syncMusic() {
  if (!ctx) return;
  if (!musicOn || !wanted || document.hidden) return stopMusic();
  if (current?.name === wanted) return;
  const name = wanted;
  void load(BGM[name]).then((buf) => {
    if (!buf || !ctx || wanted !== name || !musicOn || current?.name === name) return;
    stopMusic();
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    g.gain.value = 0.28;
    src.connect(g).connect(ctx.destination);
    src.start();
    current = { name, src };
  });
}

export function music(name: BgmName | null) {
  wanted = name;
  if (!name) stopMusic();
  else syncMusic();
}

export function setAudio(sound: boolean, mus: boolean) {
  soundOn = sound;
  musicOn = mus;
  syncMusic();
}

document.addEventListener("visibilitychange", syncMusic);
