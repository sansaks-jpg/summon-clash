#!/usr/bin/env python3
"""Olah paket audio CC0 (rekaman asli, tanpa sintesis) menjadi src/assets/audio/*.mp3.

Pakai:  python3 scripts/build-audio.py <folder-sumber> <path-ffmpeg>
Folder sumber berisi satu subfolder per halaman OpenGameArt (lihat CREDITS.txt),
zip diekstrak ke subfolder "x".
"""
import glob, os, subprocess, sys

SRC, FF = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "assets", "audio")
os.makedirs(OUT, exist_ok=True)

PACK = {
    "r": "rpg-sound-pack/x/RPG Sound Pack",
    "c": "80-cc0-creature-sfx/x",
    "g": "80-cc0-rpg-sfx/x",
    "s": "100-cc0-sfx/x",
    "w": "100-cc0-metal-and-wood-sfx/x",
    "k": "50-rpg-sound-effects/x/OGG",
    "i": "interface-sounds/x/Audio",
}

def path(ref):
    p, name = ref.split(":")
    base = os.path.join(SRC, PACK[p], name)
    for ext in (".ogg", ".wav"):
        if os.path.exists(base + ext):
            return base + ext
    sys.exit("tidak ketemu: " + ref)

def run(args):
    r = subprocess.run([FF, "-y", "-v", "error", *args], capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr)

TRIM = "silenceremove=start_periods=1:start_threshold=-50dB"
TMP = "/tmp/_layer.wav"

def peak(file):
    r = subprocess.run([FF, "-i", file, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True)
    return float(r.stderr.split("max_volume:")[1].split("dB")[0])

def sfx(name, *layers, maxlen=1.8):
    """layers: "pack:file" atau ("pack:file", jeda_ms, volume)."""
    layers = [(l, 0, 1.0) if isinstance(l, str) else l for l in layers]
    args, chains = [], []
    for n, (ref, delay, vol) in enumerate(layers):
        args += ["-i", path(ref)]
        chains.append(f"[{n}]aformat=sample_rates=32000:channel_layouts=mono,{TRIM},volume={vol},adelay={delay}:all=1[a{n}]")
    mix = "".join(f"[a{n}]" for n in range(len(layers)))
    chains.append(f"{mix}amix=inputs={len(layers)}:duration=longest:normalize=0,atrim=0:{maxlen}[o]")
    run([*args, "-filter_complex", ";".join(chains), "-map", "[o]", "-c:a", "pcm_f32le", TMP])
    gain = -3.0 - peak(TMP)  # samakan puncak di -3 dB
    run(["-i", TMP, "-af", f"volume={gain}dB,afade=t=in:d=0.002,areverse,afade=t=in:d=0.04,areverse",
         "-c:a", "libmp3lame", "-b:a", "64k", f"{OUT}/{name}.mp3"])

def variants(name, *refs, maxlen=1.8):
    for n, ref in enumerate(refs, 1):
        sfx(f"{name}-{n}", ref, maxlen=maxlen)

# ---------- antarmuka ----------
variants("click", "i:click_001")
variants("tab", "r:interface/interface1")
variants("toggle", "i:switch_003", maxlen=0.4)
variants("open", "k:bookOpen")
variants("close", "i:close_002")
variants("error", "i:error_004", maxlen=0.4)
variants("select", "k:bookFlip2", "k:bookPlace2", maxlen=0.35)
variants("deploy", "w:wood_slam_04", "s:slam_04", maxlen=0.5)
variants("coin", "g:item_coins_01", "g:item_coins_02", "g:item_coins_03")
variants("coins", "g:item_coins_04")
variants("gem", "g:item_gem_01", "g:item_gem_03", "g:item_gem_04")
variants("star", "i:confirmation_001")
sfx("upgrade-1", "w:hammer_02", ("w:hammer_03", 190, 1.0), ("s:bell_01", 380, 0.9), ("g:item_gem_04", 400, 0.7))
sfx("chest-1", "w:lock_open_01", ("s:wooded_box_open", 250, 1.0), ("g:item_coins_02", 480, 0.8))
sfx("reveal-1", "g:item_gem_04", ("s:bell_02", 40, 0.5))
sfx("unlock-1", ("s:bell_03", 0, 0.9), ("g:item_coins_04", 150, 0.6), ("i:confirmation_004", 0, 1.0), maxlen=2.0)

# ---------- panggilan pasukan (per sprite) ----------
variants("summon", "r:battle/magic1", "g:spell_01", "g:spell_02", maxlen=1.0)
VOICES = {
    "cat": ["c:cute_01", "c:cute_02", "c:cute_03"],
    "owl": ["c:cute_04", "c:cute_05"],
    "fox": ["c:cute_06", "c:barking_02"],
    "golem": ["g:stones_02", "g:stones_01"],
    "dragon": ["g:creature_roar_02"],
    "lion": ["c:roar_02"],
    "mouse": ["c:cute_07", "c:cute_08"],
    "turtle": ["c:cute_09"],
    "rabbit": ["c:cute_10", "c:cute_08"],
    "frog": ["c:burble_01", "c:burble_02"],
    "bee": ["c:bug_01", "c:bug_03"],
    "rhino": ["r:NPC/giant/giant2"],
    "goblin": ["r:NPC/gutteral beast/mnstr1", "r:NPC/gutteral beast/mnstr4", "r:NPC/gutteral beast/mnstr15"],
    "skel": ["g:item_wood_03", "g:wood_04"],
    "orc": ["r:NPC/ogre/ogre1", "r:NPC/ogre/ogre2", "r:NPC/ogre/ogre3"],
    "boss": ["g:creature_roar_03", "r:NPC/giant/giant1"],
    "bat": ["c:bug_02", "c:bug_04"],
    "wolf": ["c:howl", "c:barking_01"],
    "shroom": ["r:NPC/slime/slime8", "r:NPC/slime/slime9"],
    "troll": ["c:troll_01", "c:troll_02", "c:troll_03"],
    "necro": ["r:NPC/shade/shade3", "r:NPC/shade/shade4"],
}
for sprite, refs in VOICES.items():
    variants("voice_" + sprite, *refs, maxlen=1.2)

# ---------- pertarungan ----------
variants("blade", "g:blade_01", "g:blade_02", "g:blade_03")
variants("punch", "s:hit_01", "s:hit_02", "s:hit_04", maxlen=0.5)
variants("heavy", "s:slam_01", "g:stones_04", "s:slam_05", maxlen=0.7)
variants("bite", "r:NPC/beetle/bite-small", "r:NPC/beetle/bite-small2", maxlen=0.5)
variants("hit", "s:hit_01", "s:hit_03", "w:wood_hit_03", maxlen=0.4)
sfx("crit-1", "w:metal_hit_02", ("s:hit_03", 0, 1.0), maxlen=0.6)
sfx("crit-2", "w:metal_hit_04", ("s:slam_04", 0, 1.0), maxlen=0.6)
variants("arrow", "r:battle/swing2", "r:battle/swing3", "r:battle/swing", maxlen=0.35)
variants("ice", "s:glass_01", "s:glass_02", "s:glass_03", maxlen=0.5)
variants("fire", "g:spell_fire_07", "g:spell_fire_06", maxlen=0.9)
variants("dark", "r:NPC/slime/slime1", "r:NPC/slime/slime6", maxlen=0.5)
variants("bolt", "k:knifeSlice", "k:knifeSlice2", maxlen=0.4)
variants("die_ally", "c:hurt_04", "c:hurt_01", "c:hurt_02", maxlen=0.7)
variants("die_foe", "g:creature_die_01", "c:hurt_03", "c:grunt_04", maxlen=0.9)
variants("die_bone", "w:wood_falling_02", "w:wood_falling_04", maxlen=0.7)
variants("die_big", "r:NPC/giant/giant4", "r:NPC/giant/giant3", maxlen=1.0)
variants("castle", "w:wood_slam_01", "w:wood_slam_02", "w:wood_slam_03", maxlen=0.6)
sfx("collapse-1", "s:explosion", ("w:wood_breaking_01", 120, 1.0), ("g:stones_03", 250, 1.0), ("w:wood_falling_05", 700, 0.8), maxlen=2.4)

# ---------- mantra, jurus, kejadian ----------
variants("meteor_cast", "g:spell_fire_03")
sfx("meteor_hit-1", "s:explosion", ("g:stones_03", 60, 0.8), ("s:slam_02", 0, 1.0))
variants("freeze_cast", "g:spell_01")
sfx("freeze_hit-1", "s:glass_05", ("s:glass_04", 80, 0.9), ("g:item_gem_04", 0, 0.6))
variants("boom", "s:explosion")
variants("heal", "i:confirmation_003")
variants("crate", "w:wood_falling_01", "w:wood_falling_06")
sfx("miner-1", "w:hammer_04", ("w:hammer_02", 160, 1.0), ("g:item_coins_01", 320, 0.7))
sfx("altar-1", "s:gong_02", ("s:bell_02", 0, 0.7))
sfx("altar_lost-1", ("s:gong_02", 0, 1.0), ("r:NPC/shade/shade5", 100, 0.6))
sfx("gong-1", "s:gong_01")
sfx("start-1", "s:gong_01", ("r:battle/sword-unsheathe", 120, 0.8), ("r:battle/sword-unsheathe3", 330, 0.6))
sfx("warn-1", "w:wood_hammer_01", ("w:wood_hammer_02", 190, 1.0))
variants("charge", "r:battle/sword-unsheathe2")
variants("hold", "w:metal_close_01", maxlen=0.6)
variants("retreat", "r:inventory/cloth-heavy")
sfx("elite-1", "r:battle/sword-unsheathe4", ("s:bell_03", 80, 0.7), ("g:item_gem_04", 120, 0.7))
variants("combo", "i:pluck_002")
sfx("ready-1", "s:bell_03", ("i:confirmation_002", 0, 0.8))
variants("tick", "i:tick_004", maxlen=0.1)
sfx("ulti_roar-1", "g:creature_roar_03", ("c:roar_02", 80, 0.8), ("s:gong_02", 0, 0.5))
sfx("ulti_fortress-1", "s:gong_01", ("w:metal_sheet_01", 0, 0.6), ("w:metal_slam_01", 90, 0.8))
sfx("ulti_blizzard-1", "s:glass_05", ("g:spell_01", 0, 0.9), ("s:glass_04", 250, 0.8), ("s:glass_05", 520, 0.6))
sfx("ulti_inferno-1", "g:spell_fire_03", ("s:explosion", 300, 1.0), ("g:spell_fire_04", 350, 0.9), maxlen=2.2)

# ---------- musik & ambient ----------
def music(name, src, start=0, length=None, lufs=-17, fade=0.0, rate="64k"):
    cut = ["-ss", str(start)] + (["-t", str(length)] if length else [])
    af = f"{TRIM}:start_duration=0,areverse,{TRIM},areverse,loudnorm=I={lufs}:TP=-2:LRA=11"
    if fade and length:
        af += f",afade=t=in:d=0.02,afade=t=out:st={length - fade}:d={fade}"
    run([*cut, "-i", os.path.join(SRC, src), "-af", af, "-ar", "32000", "-ac", "2", "-c:a", "libmp3lame", "-b:a", rate, f"{OUT}/{name}.mp3"])

music("bgm_menu", "town-theme-rpg/TownTheme.mp3")
music("bgm_map", "the-field-of-dreams/the_field_of_dreams.mp3")
music("bgm_battle", "battle-theme-b-for-rpg/battleThemeB.mp3")
music("bgm_battle2", "battle-theme-a/battleThemeA.mp3")
music("bgm_boss", glob.glob(SRC + "/boss-battle-music/*.wav")[0][len(SRC) + 1:])
music("bgm_tense", "determined-pursuit-epic-orchestra-loop/determined_pursuit_loop.wav")
music("jingle_victory", "victory-fanfare-short/Heavy_ConceptB.wav", lufs=-14, rate="80k")
music("jingle_defeat", "medieval-defeat-theme/defeat_0.mp3", length=9, fade=2.5, lufs=-15, rate="80k")
music("amb_forest", "forest-ambience/Forest_Ambience.mp3", lufs=-27, rate="48k")
print("selesai")
