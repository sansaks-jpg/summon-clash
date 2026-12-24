import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CARDS, DECK_SIZE, HEROES, KINDS, chapterInfo, getOpponent, type CardId } from "../game/data";
import {
  ELITE_CHARGE, LANE_Y, MINER_BONUS, MINER_COST, STANCE_CD, collectCrate, createMatch, crownsFor, hireMiner,
  incomeMul, playCard, setStance, step, useUlti, type Lane, type Match, type Stance,
} from "../game/engine";
import { challengeFor } from "../game/meta";
import { towerOpponent } from "../game/tower";
import { RELICS } from "../game/relics";
import { battleView, consumeEvents, createFx, draw, toScreenX, toScreenY, toWorld, updateFx, type Aim } from "../game/render";
import { dimMusic, duck, music, sfx } from "../game/audio";
import { playEvent } from "../game/battle-audio";
import type { Save } from "../game/save";
import { CASTLE_FOE, CASTLE_ME } from "../game/assets";
import { AnimSprite, CardFace, CloseButton, Cost, Icon, Modal, Portrait } from "./bits";
import { NewFeature, hasTip } from "./Guide";
import { useStage } from "./stage";

export interface BattleSummary {
  winner: number;
  crowns: number;
  foeLeft: number; // persen HP benteng lawan yang tersisa
  myLeft: number;
  dealt: number;
  kills: number;
  time: number;
  level: number;
  combo: number;
  ulti: number;
  loot: number;
  played: number;
  tower: boolean;
}

interface Props {
  level: number;
  save: Save;
  onToggle: (k: "music" | "sound") => void;
  onVolume: (k: "musicVol" | "sfxVol", v: number) => void;
  onTutorialDone: () => void;
  onEnd: (s: BattleSummary) => void;
  onRestart: () => void;
  onSpeed: (speed: number) => void;
  onExit: () => void;
  onHelp: () => void;
  onTipSeen: (level: number) => void;
  /** latihan diulang dari menu */
  practice?: boolean;
  /** bertarung di Menara Abadi */
  tower?: boolean;
}

// 0 pilih kartu, 1 pilih jalur, 2 tonton, 3 hadang, 4 tonton, 5 penjelasan, 6 selesai
type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export default function Battle({ level, save, onToggle, onVolume, onTutorialDone, onEnd, onRestart, onSpeed, onExit, onHelp, onTipSeen, practice, tower }: Props) {
  const stage = useStage();
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const { wide } = stage;
  const dockH = wide ? 178 : 222;
  const tutorial = useRef(practice || (!tower && !save.tutorialDone && level === 1));
  const [run] = useState(() => (tower ? save.tower : null));
  const [match] = useState<Match>(() => {
    const deck = save.deck.slice(0, DECK_SIZE);
    const avg = deck.reduce((n, c) => n + (save.levels[c] ?? 1), 0) / deck.length;
    const m = createMatch(run ? towerOpponent(run.floor, avg) : getOpponent(level), deck, save.levels, {
      relics: run?.relics,
      hpFrac: run?.hp,
      ordered: tutorial.current,
      hero: save.hero,
      assist: !run && level === save.level ? save.fails : 0,
    });
    if (tutorial.current) m.aiEnabled = false;
    return m;
  });
  const [fx] = useState(createFx);
  const [, setFrame] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [tut, setTut] = useState<Step>(tutorial.current ? 0 : 6);
  const [taunt, setTaunt] = useState<{ text: string; k: number } | null>(null);
  const [banner, setBanner] = useState<{ text: string; sub: string; k: number } | null>(null);
  const [intro, setIntro] = useState(true);
  const [tip, setTip] = useState(() => !tower && hasTip(level) && level === save.level && !save.tips.includes(level));
  const tipRef = useRef(tip);
  tipRef.current = tip;
  const [confirm, setConfirm] = useState<"restart" | "exit" | null>(null);
  const introRef = useRef(true);
  introRef.current = intro;
  const speedRef = useRef(save.speed);
  speedRef.current = save.speed;
  useEffect(() => {
    const t = setTimeout(() => setIntro(false), 2200);
    return () => clearTimeout(t);
  }, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const aim = useRef<Aim>({ lane: null, x: 225, spellRadius: null, active: false, only: null });
  const live = useRef({ sel, paused, tut, timer: 0 });
  live.current.sel = sel;
  live.current.paused = paused;
  live.current.tut = tut;
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const goTut = (s: Step) => {
    live.current.tut = s;
    live.current.timer = 0;
    setTut(s);
  };

  // ---------- loop utama ----------
  useEffect(() => {
    const cv = canvas.current!;
    const c = cv.getContext("2d")!;
    let raf = 0;
    let prev = performance.now();
    let uiT = 0;
    let endT = 0;
    let ended = false;
    let drawT = 0;
    const theme = match.opp.isBoss ? "boss" : match.opp.level % 2 ? "battle" : "battle2";
    music(theme);
    sfx("start", { volume: 0.7 });
    let lastSecond = 99;
    let rageWas = false;
    let wasPaused = false;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const L = live.current;
      const frozenByTutorial = L.tut === 0 || L.tut === 1 || L.tut === 3 || L.tut === 5;
      const running = !L.paused && !frozenByTutorial && !introRef.current && !tipRef.current;

      if (running) {
        // simulasi mengikuti tiap frame layar (sub-langkah maks. 1/40 dtk) supaya gerak tidak tersendat
        let rest = dt * (L.tut === 6 ? speedRef.current : 1);
        while (rest > 0.0001) {
          const h = Math.min(rest, 1 / 40);
          step(match, h);
          rest -= h;
        }
        if (L.tut === 2) {
          L.timer += dt;
          if (L.timer > 2.2 && L.timer - dt <= 2.2) {
            match.pending.push({ card: "goblins", lane: 1, t: 0.9 });
            match.events.push({ type: "warn", lane: 1, card: "goblins" });
          }
          if (L.timer > 4.6) {
            match.me.crystal = Math.max(match.me.crystal, 4);
            goTut(3);
          }
        } else if (L.tut === 4) {
          L.timer += dt;
          if (L.timer > 4) goTut(5);
        }
      }

      for (const e of match.events) {
        playEvent(e, match);
        if (e.type === "elite") setBanner({ text: "PASUKAN ELIT!", sub: `${CARDS[e.card].name} +45% kekuatan`, k: now });
        else if (e.type === "banner") setBanner({ text: e.text, sub: e.sub, k: now });
        else if (e.type === "taunt") setTaunt({ text: e.text, k: now });
        else if (e.type === "loot") setBanner({ text: "GOBLIN EMAS!", sub: "Tumbangkan sebelum ia kabur", k: now });
        else if (e.type === "end") setSel(null);
      }
      if (L.paused !== wasPaused) {
        wasPaused = L.paused;
        dimMusic(L.paused);
      }
      if (match.winner === null) {
        // detik-detik genting: musik menegang dan jam berdetak
        music(!match.opp.isBoss && (match.overtime || match.timeLeft <= 30) ? "tense" : theme);
        const second = Math.ceil(match.timeLeft);
        if (!L.paused && second !== lastSecond && second > 0 && second <= 10) sfx("tick", { rate: second <= 3 ? 1.5 : 1 });
        lastSecond = second;
        const rageFull = match.rage >= 100;
        if (rageFull && !rageWas) sfx("ready", { volume: 0.55 });
        rageWas = rageFull;
      }
      consumeEvents(match, fx);
      match.events.length = 0;
      if (!L.paused) {
        updateFx(fx, dt);
        drawT += dt;
      }

      const st = stageRef.current;
      const k = Math.min(2, window.devicePixelRatio * st.zoom || 1);
      if (cv.width !== Math.round(st.w * k) || cv.height !== Math.round(st.h * k)) {
        cv.width = Math.round(st.w * k);
        cv.height = Math.round(st.h * k);
      }
      c.setTransform(k, 0, 0, k, 0, 0);
      const card = L.sel !== null ? CARDS[match.me.hand[L.sel]] : null;
      aim.current.active = !!card && match.winner === null;
      aim.current.spellRadius = card?.spell?.radius ?? null;
      aim.current.only = L.tut === 1 ? 0 : L.tut === 3 ? 1 : null;
      draw(c, match, fx, aim.current, drawT, battleView(st.w, st.h, st.wide));

      uiT += dt;
      if (uiT > 0.08) {
        uiT = 0;
        setFrame((f) => f + 1);
      }
      if (match.winner !== null && !ended) {
        endT += dt;
        if (endT > 2) {
          ended = true;
          onEndRef.current({
            winner: match.winner,
            crowns: crownsFor(match),
            foeLeft: Math.ceil((match.foe.hp / match.foe.max) * 100),
            myLeft: Math.ceil((match.me.hp / match.me.max) * 100),
            dealt: Math.round(match.stats.dealt),
            kills: match.stats.kills,
            time: Math.round(match.t),
            level: match.opp.level,
            combo: match.stats.combo,
            ulti: match.stats.ulti,
            loot: match.stats.loot,
            played: match.stats.played,
            tower: !!tower,
          });
        }
      }
    };
    raf = requestAnimationFrame(loop);
    const hide = () => document.hidden && setPaused(true);
    document.addEventListener("visibilitychange", hide);
    return () => {
      cancelAnimationFrame(raf);
      dimMusic(false);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [match, fx]);

  // ---------- input ----------
  const choose = useCallback(
    (slot: number) => {
      if (match.winner !== null || live.current.paused || introRef.current || tipRef.current) return;
      const t = live.current.tut;
      const need: CardId | null = t === 0 || t === 1 ? "cat" : t === 3 ? "trio" : null;
      if (need && match.me.hand[slot] !== need) return;
      if (t === 5) return;
      sfx("select");
      aim.current.lane = null;
      live.current.sel = slot;
      setSel(slot);
      if (t === 0) goTut(1);
    },
    [match],
  );

  const deploy = useCallback(
    (lane: Lane, x: number) => {
      const L = live.current;
      if (L.sel === null || L.paused || introRef.current || tipRef.current || L.tut === 0 || L.tut === 5) return false;
      if (L.tut === 1 && lane !== 0) return false;
      if (L.tut === 3 && (lane !== 1 || match.me.hand[L.sel] !== "trio")) return false;
      if (!playCard(match, 1, L.sel, lane, x)) {
        sfx("error"); // kristal kurang: kartu tetap terpilih
        return false;
      }
      sfx("deploy");
      live.current.sel = null;
      setSel(null);
      if (L.tut === 1) goTut(2);
      else if (L.tut === 3) goTut(4);
      return true;
    },
    [match],
  );

  const toField = (cx: number, cy: number) => {
    const st = stageRef.current;
    const r = root.current!.getBoundingClientRect();
    const sy = (cy - r.top) / st.zoom;
    const p = toWorld(battleView(st.w, st.h, st.wide), (cx - r.left) / st.zoom, sy);
    const overDock = sy > st.h - (st.wide ? 178 : 222);
    return { x: p.x, y: p.y, lane: (p.y < 405 ? 0 : 1) as Lane, inside: !overDock && p.y > 190 && p.y < 580 };
  };

  const track = (cx: number, cy: number) => {
    const p = toField(cx, cy);
    aim.current.lane = p.inside ? p.lane : null;
    aim.current.x = Math.max(70, Math.min(380, p.x));
  };

  const fieldDown = (e: ReactPointerEvent) => {
    const p = toField(e.clientX, e.clientY);
    // peti didahulukan daripada mengirim pasukan
    const crate = match.crates.find((c) => Math.hypot(c.x - p.x, LANE_Y[c.lane] - 18 - p.y) < 36);
    if (crate && !live.current.paused) {
      collectCrate(match, crate.id);
      return;
    }
    if (p.inside) deploy(p.lane, p.x);
  };

  // seret kartu ke arena
  const cardDown = (slot: number) => (e: ReactPointerEvent) => {
    choose(slot);
    const sx = e.clientX;
    const sy = e.clientY;
    const move = (ev: PointerEvent) => track(ev.clientX, ev.clientY);
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (ev.type === "pointerup" && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 30) {
        const p = toField(ev.clientX, ev.clientY);
        if (p.inside) deploy(p.lane, p.x);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const canAct = () => live.current.tut === 6 && !introRef.current && !tipRef.current && !live.current.paused && match.winner === null;
  const command = (stance: Stance) => {
    if (canAct() && setStance(match, stance)) {
      sfx(stance === "back" ? "retreat" : stance, { volume: 0.7 });
      if (stance === "charge") duck(0.6, 400);
      setFrame((f) => f + 1);
    }
  };
  const recruit = () => {
    if (canAct() && hireMiner(match, 1)) setFrame((f) => f + 1);
  };
  const roar = () => {
    if (canAct() && useUlti(match)) setFrame((f) => f + 1);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) choose(n - 1);
      else if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") deploy(0, 250);
      else if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") deploy(1, 250);
      else if (e.key.toLowerCase() === "z") command("back");
      else if (e.key.toLowerCase() === "x") command("hold");
      else if (e.key.toLowerCase() === "c") command("charge");
      else if (e.key.toLowerCase() === "f") recruit();
      else if (e.key === " ") {
        e.preventDefault();
        roar();
      } else if (e.key === "Escape") {
        setConfirm(null);
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // ---------- tampilan ----------
  const { me, foe, opp } = match;
  const time = Math.max(0, Math.ceil(match.timeLeft));
  const selCard = sel !== null ? CARDS[me.hand[sel]] : null;
  const next = me.queue[0];
  const minerCost = MINER_COST[me.miners] as number | undefined;
  const income = incomeMul(match, 1);
  const rageReady = match.rage >= 100;
  const hero = HEROES[match.hero];
  const need: CardId | null = tut === 0 || tut === 1 ? "cat" : tut === 3 ? "trio" : null;
  const picked = sel !== null && me.hand[sel] === need;
  // [nomor langkah, judul, penjelasan]
  const coach: [number, string, string] | null =
    tut === 0 ? [1, "Ketuk kartu Ksatria", "Kartu ada di bawah. Angka di pojoknya = harga kristal."] :
    tut === 1 ? [2, "Ketuk jalur ATAS", "Ksatria akan turun di situ, lalu berjalan dan menyerang sendiri."] :
    tut === 2 ? [2, "Lihat pasukanmu maju", "Tujuanmu: hancurkan benteng merah di kanan."] :
    tut === 3 ? (picked
      ? [3, "Sekarang ketuk jalur BAWAH", "Hadang musuh di jalur yang sama."]
      : [3, "Awas, goblin di jalur bawah!", "Ketuk kartu Trio Kucing."]) :
    tut === 4 ? [3, "Bagus, serangan dihadang", "Kristal di bar bawah terisi lagi sendiri."] :
    null;
  const skipTutorial = () => {
    match.aiEnabled = true;
    goTut(6);
    onTutorialDone();
  };
  // penanda "Ketuk di sini" pada jalur yang diminta latihan
  const markLane = tut === 1 ? 0 : tut === 3 && picked ? 1 : null;
  const view = battleView(stage.w, stage.h, wide);
  const challenge = !tower && !practice && !save.challenges.includes(level) ? challengeFor(level) : null;
  // indikator langsung; syarat akhir (menang) tetap diperiksa di hasil
  const challengeMet =
    !!challenge &&
    challenge.done({
      won: true, crowns: 0, tower: false, kills: match.stats.kills, time: Math.round(match.t), combo: match.stats.combo,
      ulti: match.stats.ulti, loot: match.stats.loot, played: match.stats.played, myLeft: Math.ceil((match.me.hp / match.me.max) * 100),
    });

  const speedBtn = tut === 6 && (
    <button
      onClick={() => onSpeed(save.speed === 1 ? 1.5 : save.speed === 1.5 ? 2 : 1)}
      aria-label="Kecepatan permainan"
      title="Kecepatan permainan"
      className={`btn num flex h-9 w-12 items-center justify-center text-base ${save.speed > 1 ? "" : "btn-night"}`}
    >
      {save.speed}x
    </button>
  );

  const heroBtn = (size: number) => (
    <button
      onClick={roar}
      disabled={tut !== 6 || !rageReady}
      className="group flex flex-col items-center"
      title={`${hero.skill}: ${hero.desc} (Spasi)`}
      aria-label={`${hero.skill}, amarah ${Math.floor(match.rage)} persen`}
    >
      <span
        className={`relative flex items-center justify-center rounded-full border-2 border-ink p-[5px] shadow-[0_5px_10px_rgba(0,0,0,0.45)] transition-transform group-enabled:group-hover:scale-105 ${rageReady ? "ring-4 ring-gold" : ""}`}
        style={{ width: size, height: size, background: `conic-gradient(${hero.color} ${match.rage * 3.6}deg, #221a2c 0deg)` }}
      >
        {rageReady && <span className="ground-ring absolute inset-0 rounded-full border-4 border-gold" />}
        <span className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-ink bg-parch ${rageReady ? "" : "grayscale-[.7]"}`}>
          <Portrait icon={hero.face} size={size * 0.9} />
        </span>
      </span>
      <span className="-mt-3 whitespace-nowrap rounded-[5px] border-2 border-ink px-2 font-display text-[14px] font-extrabold leading-5 text-[#fff1cc]" style={{ background: rageReady ? "#a32f24" : "#202a4a", position: "relative" }}>
        {rageReady ? `Tekan: ${hero.skill}` : `Amarah ${Math.floor(match.rage)}%`}
      </span>
    </button>
  );

  const minerBtn = opp.feats.miners && (
    <button
      onClick={recruit}
      disabled={tut !== 6 || minerCost === undefined || me.crystal < minerCost}
      className="btn btn-parch flex h-12 items-center gap-1.5 pl-1 pr-2.5 text-left leading-none"
      title="Rekrut penambang (F)"
      aria-label="Rekrut penambang"
    >
      <Portrait icon="miner" size={40} />
      <span className="text-[14px]">
        {minerCost === undefined ? "Penambang" : "+ Penambang"} {me.miners}/{MINER_COST.length}
        <span className="num mt-0.5 flex items-center gap-0.5 text-[12px]">
          {minerCost === undefined ? "Penuh" : <><Icon name="gem" size={13} />{minerCost} · isi +{MINER_BONUS * 100}%</>}
        </span>
      </span>
    </button>
  );

  const stances = opp.feats.stance && (
    <div className={`plate flex gap-1 !rounded-[12px] p-1 ${wide ? "w-[140px] flex-col" : "w-full"}`}>
      {([["charge", "Serbu", "sword", "btn-red", "C"], ["hold", "Tahan", "shield", "btn-blue", "X"], ["back", "Mundur", "left", "btn-green", "Z"]] as const).map(([id, label, icon, color, key]) => {
        const active = match.stance === id;
        return (
          <button
            key={id}
            onClick={() => command(id)}
            disabled={tut !== 6}
            aria-pressed={active}
            title={`${label} (${key})`}
            className={`relative flex flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-lg font-display text-[18px] font-extrabold leading-none ${wide ? "h-[46px]" : "h-9"} ${active ? `btn ${color} !shadow-none` : "text-[#c9d0ea] hover:bg-white/10"}`}
          >
            <Icon name={icon} size={20} />
            {label}
            {wide && <kbd className="num absolute right-1.5 text-[10px] opacity-60">{key}</kbd>}
            {!active && match.stanceCd > 0 && <span className="absolute inset-y-0 left-0 bg-black/45" style={{ width: `${(match.stanceCd / STANCE_CD) * 100}%` }} />}
          </button>
        );
      })}
    </div>
  );

  const cardW = wide ? 92 : 86;
  const hand = (
    <div className="flex items-end justify-center gap-1.5">
      {next && (
        <div className="mr-1 flex flex-col items-center">
          <span className="font-display text-[13px] font-bold leading-none text-parch">Berikutnya</span>
          <div className="mt-1.5">
            <CardFace id={next} w={wide ? 56 : 50} />
          </div>
        </div>
      )}
      {me.hand.map((id, i) => {
        const card = CARDS[id];
        const ready = me.crystal >= card.cost;
        const charge = match.charge[id] ?? 0;
        const elite = charge >= ELITE_CHARGE;
        const on = sel === i;
        return (
          <button
            key={`${i}-${id}`}
            onPointerDown={cardDown(i)}
            aria-label={`${card.name}, ${card.cost} kristal`}
            aria-pressed={on}
            className={`rise relative touch-none rounded-lg transition-transform duration-150 ${on ? "-translate-y-4 drop-shadow-[0_0_10px_#ffd45a]" : "hover:-translate-y-1.5"}`}
          >
            <CardFace id={id} w={cardW} elite={elite} />
            {id === need && !on && !intro && (
              <span className="pointer-events-none absolute -inset-1.5 rounded-xl border-4 border-gold shadow-[0_0_18px_#ffd45a]">
                <span className="bob outline-text absolute inset-x-0 -top-9 text-center text-3xl">▼</span>
              </span>
            )}
            {/* tirai biru turun seiring kristal terkumpul */}
            {!ready && (
              <span className="pointer-events-none absolute inset-x-[5%] bottom-[3%] top-[4%] overflow-hidden rounded-md">
                <span className="absolute inset-x-0 top-0 border-b-2 border-[#5fe9f2] bg-[#0c1124]/65" style={{ height: `${(1 - me.crystal / card.cost) * 100}%` }} />
              </span>
            )}
            <span className="absolute -top-1.5 right-0 flex gap-1" title="Menuju kartu Elit">
              {elite ? (
                <span className="rounded-[4px] border-2 border-ink bg-gold px-1 font-display text-[12px] font-extrabold leading-4">ELIT</span>
              ) : (
                Array.from({ length: ELITE_CHARGE }, (_, k) => (
                  <span key={k} className={`h-2.5 w-2.5 rotate-45 border-[1.5px] border-ink ${k < charge ? "bg-gold" : "bg-[#221a2c]"}`} />
                ))
              )}
            </span>
            {wide && <kbd className="num absolute -left-0.5 bottom-6 rounded border border-ink bg-[#202a4a] px-1.5 text-[11px] text-[#ffe39a]">{i + 1}</kbd>}
          </button>
        );
      })}
    </div>
  );

  const crystalBar = (
    <div className="flex w-full items-center gap-2">
      <Cost value={Math.floor(me.crystal)} size={28} />
      <div className="flex h-[18px] flex-1 gap-[2px] rounded-md border-2 border-ink bg-[#0d1a20] p-px shadow-[0_0_0_1.5px_#b98a35]">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="h-full flex-1 overflow-hidden rounded-[2px] bg-[#123a43]">
            <div className="h-full bg-[linear-gradient(#7ff4f8,#1fb4c2_55%,#127f94)]" style={{ width: `${Math.max(0, Math.min(1, me.crystal - i)) * 100}%` }} />
          </div>
        ))}
      </div>
      <span className="num w-9 text-right text-sm text-parch-light" title="Kristal / kecepatan isi">{income > 1 ? `+${Math.round((income - 1) * 100)}%` : "/10"}</span>
    </div>
  );

  return (
    <div
      ref={root}
      className="relative h-full w-full touch-none overflow-hidden"
      onPointerMove={(e) => track(e.clientX, e.clientY)}
      onContextMenu={(e) => {
        e.preventDefault();
        setSel(null);
      }}
    >
      <canvas ref={canvas} className={`absolute inset-0 h-full w-full ${selCard ? "cursor-crosshair" : ""}`} onPointerDown={fieldDown} />

      {/* HUD atas */}
      <div className={`pointer-events-none absolute inset-x-0 top-0 flex items-start justify-center ${wide ? "gap-5 px-5 pt-3" : "gap-1.5 p-2"}`}>
        <Bar name="Kamu" hp={me.hp} max={me.max} color="#2f86e0" castle={CASTLE_ME} wide={wide} />
        <div className={`plate flex shrink-0 flex-col items-center py-1 ${wide ? "w-[110px]" : "w-[82px]"}`}>
          <div className={`num leading-none ${wide ? "text-3xl" : "text-2xl"} ${time <= 15 ? "text-[#ff7b66]" : ""}`}>
            {Math.floor(time / 60)}:{String(time % 60).padStart(2, "0")}
          </div>
          <div className="font-display text-[13px] font-bold leading-tight text-gold">{match.overtime ? "Tambahan" : run ? `Lantai ${run.floor}` : `Stage ${opp.level}`}</div>
        </div>
        <Bar name={opp.name} hp={foe.hp} max={foe.max} color="#d0463a" castle={CASTLE_FOE} wide={wide} right />
      </div>
      <div className="absolute right-2.5 flex gap-2" style={{ top: wide ? 86 : 64 }}>
        {speedBtn}
        <button onClick={() => setPaused(true)} aria-label="Jeda" title="Jeda (Esc)" className="btn btn-night flex h-9 w-12 items-center justify-center">
          <Icon name="pause" size={20} />
        </button>
      </div>
      <div className="pointer-events-none absolute left-2.5 flex flex-col items-start gap-1 font-display text-[15px] font-extrabold" style={{ top: wide ? 86 : 64 }}>
        {match.double && <span className="rounded-md border-2 border-ink bg-crystal px-2 text-white">Kristal 2x</span>}
        {opp.modifier.id !== "none" && <span className="rounded-md border-2 border-ink bg-gold px-2" title={opp.modifier.desc}>{opp.modifier.name}</span>}
        {challenge && tut === 6 && match.winner === null && (
          <span className={`max-w-[190px] rounded-md border-2 border-ink px-2 py-0.5 text-[12px] leading-tight ${challengeMet ? "bg-[#3f8f2a] text-white" : "bg-parch-light"}`}>
            ★ {challenge.text}
          </span>
        )}
        {run && run.relics.length > 0 && (
          <span className="max-w-[190px] rounded-md border-2 border-ink bg-[#2c3552] px-2 py-0.5 text-[11px] leading-tight text-[#ffe39a]">
            {[...new Set(run.relics)].map((id) => `${RELICS[id].name}${run.relics.filter((r) => r === id).length > 1 ? ` ×${run.relics.filter((r) => r === id).length}` : ""}`).join(" · ")}
          </span>
        )}
      </div>

      {banner && !intro && match.winner === null && tut === 6 && (
        <div key={banner.k} className="banner pointer-events-none absolute inset-x-0 top-[170px] text-center">
          <div className="outline-text font-display text-5xl font-extrabold">{banner.text}</div>
          <div className="mx-auto mt-1 w-fit rounded-md border-2 border-ink bg-parch-light px-3 text-[15px]">{banner.sub}</div>
        </div>
      )}
      {taunt && !intro && match.winner === null && (
        <div key={taunt.k} className="taunt pointer-events-none absolute right-2 z-10 flex max-w-[260px] items-center gap-1.5" style={{ top: wide ? 130 : 108 }}>
          <div className="rounded-2xl rounded-tr-none border-2 border-ink bg-white px-3 py-1.5 font-display text-[15px] font-extrabold leading-tight">{taunt.text}</div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ink bg-[#d0463a]">
            <Portrait icon={opp.face} size={48} />
          </div>
        </div>
      )}
      {match.winner !== null && (
        <div className="pointer-events-none absolute inset-x-0 top-[180px] text-center">
          <div className={`outline-text pop font-display text-8xl font-extrabold ${match.winner === 1 ? "!text-gold" : ""}`}>
            {match.winner === 1 ? "Menang!" : match.winner === 0 ? "Seri" : "Kalah"}
          </div>
        </div>
      )}

      {coach && !intro && (
        <div className="panel pointer-events-none absolute left-1/2 w-[min(420px,92%)] -translate-x-1/2 px-3 py-2 text-center" style={{ top: wide ? 100 : 112 }}>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-extrabold text-blood">Latihan · langkah {coach[0]} dari 3</span>
            <button onClick={skipTutorial} className="pointer-events-auto rounded px-2 py-0.5 text-[13px] font-extrabold text-royal underline">Lewati</button>
          </div>
          <div className="font-display text-[23px] font-extrabold leading-tight">{coach[1]}</div>
          <div className="text-[14px] leading-snug">{coach[2]}</div>
        </div>
      )}
      {markLane !== null && !intro && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: toScreenX(view, 156), top: toScreenY(view, LANE_Y[markLane] - 14) }}
        >
          <div className="bob whitespace-nowrap rounded-full border-2 border-ink bg-gold px-3 py-1 font-display text-lg font-extrabold shadow-lg">Ketuk di sini</div>
        </div>
      )}

      {/* petunjuk kartu terpilih */}
      {selCard && tut === 6 && match.winner === null && (
        <div className="panel pointer-events-none absolute left-1/2 w-[min(420px,88%)] -translate-x-1/2 px-3 py-1.5 text-center text-[14px] leading-snug" style={wide ? { bottom: dockH + 26 } : { top: 112 }}>
          <b className="font-display text-lg font-extrabold">{selCard.name}</b> · {selCard.role}
          <br />
          {me.crystal < selCard.cost ? (
            <span className="text-blood">Tunggu, kristal belum cukup</span>
          ) : (
            <span>{selCard.spell ? "Ketuk musuh yang ingin dikenai" : wide ? "Klik jalur atas/bawah (W / S)" : "Ketuk jalur atas atau bawah"}</span>
          )}
        </div>
      )}

      {/* dok komando */}
      {wide ? (
        <div className="wood absolute inset-x-0 bottom-0 flex items-center justify-center gap-8 px-4" style={{ height: dockH }}>
          <div className="flex w-[200px] flex-col items-center gap-3">
            {heroBtn(92)}
            {minerBtn}
          </div>
          <div className="flex flex-col items-center gap-1.5 pt-1.5">
            {hand}
            <div className="w-[480px]">{crystalBar}</div>
          </div>
          <div className="flex w-[200px] justify-center">
            {stances}
          </div>
        </div>
      ) : (
        <>
          <div className="absolute left-2" style={{ bottom: dockH + 8 }}>{minerBtn}</div>
          <div className="absolute right-2" style={{ bottom: dockH + 4 }}>{heroBtn(72)}</div>
          <div className="wood absolute inset-x-0 bottom-0 flex flex-col items-center justify-between px-2.5 pb-1.5 pt-2" style={{ height: dockH }}>
            {stances || <p className={`flex h-11 items-center font-display text-lg font-bold text-parch ${tut === 6 ? "" : "invisible"}`}>Pilih kartu, lalu ketuk jalur</p>}
            {hand}
            {crystalBar}
          </div>
        </>
      )}

      {intro && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-[#0d0a18]/70" onClick={() => setIntro(false)}>
          <div className="ribbon pop mb-5 text-2xl">{run ? `Menara Abadi · Lantai ${run.floor}` : `${chapterInfo(opp.chapter).name} · Stage ${opp.level}`}</div>
          <div className="slide-l flex w-full items-center justify-center gap-3 border-y-4 border-ink bg-[linear-gradient(90deg,#173f74,#2b6fc4,#173f74)] py-2">
            <AnimSprite icon={hero.face} size={wide ? 140 : 96} />
            <div className="outline-text w-[190px] font-display text-4xl font-extrabold">Pasukanmu</div>
          </div>
          <div className="outline-text pop z-10 -my-3 font-display text-6xl font-extrabold !text-gold" style={{ animationDelay: ".3s" }}>VS</div>
          <div className="slide-r flex w-full items-center justify-center gap-3 border-y-4 border-ink bg-[linear-gradient(90deg,#6b1b16,#b93a2e,#6b1b16)] py-2">
            <div className="w-[190px] text-right">
              <div className="outline-text font-display text-4xl font-extrabold">{opp.name}</div>
              <div className="font-display text-lg font-bold text-white">{opp.title}</div>
            </div>
            <AnimSprite icon={opp.face} size={wide ? 140 : 96} />
          </div>
          {opp.kind !== "normal" && (
            <div className="panel pop mt-5 max-w-[360px] px-5 py-2 text-center" style={{ animationDelay: ".45s" }}>
              <div className="font-display text-xl font-extrabold" style={{ color: KINDS[opp.kind].color }}>{KINDS[opp.kind].name}</div>
              <div className="text-[14px]">{KINDS[opp.kind].desc}</div>
            </div>
          )}
          <div className="absolute bottom-5 text-[14px] text-white/80">Ketuk untuk lewati</div>
        </div>
      )}

      {tip && !intro && (
        <NewFeature
          level={level}
          onClose={() => {
            sfx("click");
            setTip(false);
            onTipSeen(level);
          }}
        />
      )}

      {tut === 5 && (
        <Modal>
          <h2 className="font-display text-3xl font-extrabold">Latihan selesai</h2>
          <p className="mt-2 text-[15px]">Sekarang lawan mulai menyerang. Ingat tiga hal ini:</p>
          <ul className="mt-3 space-y-2 text-left text-[15px] leading-snug">
            <li><b>Menang:</b> hancurkan benteng merah di kanan.</li>
            <li><b>Bertahan:</b> kirim pasukan ke jalur yang diserang.</li>
            <li><b>Jurus hero:</b> tekan tombol bulat saat amarah 100%.</li>
          </ul>
          <button className="btn btn-green mb-1.5 mt-5 w-full py-2 text-2xl" onClick={skipTutorial}>
            Lanjut bertempur
          </button>
        </Modal>
      )}

      {paused && match.winner === null && (
        <Modal onClose={confirm ? () => setConfirm(null) : () => setPaused(false)}>
          {confirm ? (
            <>
              <CloseButton onClick={() => setConfirm(null)} />
              <h2 className="font-display text-3xl font-extrabold">{confirm === "restart" ? "Ulangi stage?" : "Keluar?"}</h2>
              <p className="mt-1 text-[15px]">{tower ? "Lantai ini batal dan bentengmu terluka 10%." : "Pertandingan yang sedang berjalan akan hilang."}</p>
              <button className="btn btn-red mt-5 w-full py-2 text-xl" onClick={confirm === "restart" ? onRestart : onExit}>
                {confirm === "restart" ? "Ya, ulangi" : "Ya, keluar"}
              </button>
              <button className="btn btn-parch mb-1.5 mt-3 w-full py-2 text-xl" onClick={() => setConfirm(null)}>Batal</button>
            </>
          ) : (
            <>
              <CloseButton onClick={() => setPaused(false)} />
              <h2 className="font-display text-3xl font-extrabold leading-tight">Jeda</h2>
              <p
                className="mt-1.5 truncate rounded-md border border-ink/20 bg-parch-light/70 px-2.5 py-1 text-[13px] text-ink/90"
                title={opp.tip}
              >
                <b className="font-extrabold">Tips:</b> {opp.tip}
              </p>
              <button className="btn btn-green mt-3.5 w-full py-2 text-2xl" onClick={() => setPaused(false)}>
                Lanjutkan
              </button>
              <div className={`mt-3 grid gap-2 ${tower ? "grid-cols-2" : "grid-cols-3"}`}>
                {!tower && <button className="btn btn-parch py-1.5 text-[15px]" onClick={() => setConfirm("restart")}>Ulangi</button>}
                <button className="btn btn-parch py-1.5 text-[15px]" onClick={onHelp}>Cara main</button>
                <button className="btn btn-red py-1.5 text-[15px]" onClick={() => setConfirm("exit")}>Keluar</button>
              </div>
              <div className="mt-3.5 rounded-lg border-2 border-ink/80 bg-parch-light/90 px-3 py-1.5 text-left">
                <div className="flex items-center gap-2.5 py-1">
                  <span className="w-[70px] shrink-0 font-display text-[16px] font-extrabold leading-none text-ink">Musik</span>
                  <button
                    role="switch"
                    data-sfx="toggle"
                    aria-label="Musik"
                    aria-checked={save.music}
                    onClick={() => onToggle("music")}
                    className={`flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-ink p-0.5 transition-colors ${save.music ? "justify-end bg-leaf" : "justify-start bg-[#978a74]"}`}
                  >
                    <span className="h-4 w-4 rounded-full border-2 border-ink bg-white" />
                  </button>
                  <input
                    type="range"
                    aria-label="Volume musik"
                    min={0}
                    max={1}
                    step={0.05}
                    disabled={!save.music}
                    value={save.musicVol}
                    onChange={(e) => onVolume("musicVol", +e.target.value)}
                    className="h-2 min-w-0 flex-1 accent-[#3e8e26] disabled:opacity-40"
                  />
                  <span className="num w-9 shrink-0 text-right text-xs text-ink/80">
                    {save.music ? `${Math.round(save.musicVol * 100)}%` : "Mati"}
                  </span>
                </div>
                <div className="my-0.5 border-t border-ink/15" />
                <div className="flex items-center gap-2.5 py-1">
                  <span className="w-[70px] shrink-0 font-display text-[16px] font-extrabold leading-none text-ink">Efek suara</span>
                  <button
                    role="switch"
                    data-sfx="toggle"
                    aria-label="Efek suara"
                    aria-checked={save.sound}
                    onClick={() => onToggle("sound")}
                    className={`flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-ink p-0.5 transition-colors ${save.sound ? "justify-end bg-leaf" : "justify-start bg-[#978a74]"}`}
                  >
                    <span className="h-4 w-4 rounded-full border-2 border-ink bg-white" />
                  </button>
                  <input
                    type="range"
                    aria-label="Volume efek suara"
                    min={0}
                    max={1}
                    step={0.05}
                    disabled={!save.sound}
                    value={save.sfxVol}
                    onChange={(e) => { onVolume("sfxVol", +e.target.value); sfx("coin"); }}
                    className="h-2 min-w-0 flex-1 accent-[#3e8e26] disabled:opacity-40"
                  />
                  <span className="num w-9 shrink-0 text-right text-xs text-ink/80">
                    {save.sound ? `${Math.round(save.sfxVol * 100)}%` : "Mati"}
                  </span>
                </div>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}

function Bar({ name, hp, max, color, castle, right, wide }: { name: string; hp: number; max: number; color: string; castle: string; right?: boolean; wide: boolean }) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-1.5 ${right ? "flex-row-reverse text-right" : ""} ${wide ? "max-w-[390px]" : ""}`}>
      <div className={`plate flex shrink-0 items-center justify-center !rounded-full ${wide ? "h-[62px] w-[62px]" : "h-[42px] w-[42px]"}`}>
        <img src={castle} alt="" className="h-[78%] w-[78%] object-contain" />
      </div>
      <div className="min-w-0 flex-1">
        <div className={`outline-text truncate font-display font-extrabold leading-tight ${wide ? "text-2xl" : "text-lg"}`}>{name}</div>
        <div className={`relative overflow-hidden rounded-md border-2 border-ink bg-[#1d1218] shadow-[0_0_0_1.5px_#b98a35] ${wide ? "h-6" : "h-5"}`}>
          <div className={`absolute inset-y-0 transition-[width] duration-200 ${right ? "right-0" : "left-0"}`} style={{ width: `${(hp / max) * 100}%`, background: color }} />
          <div className="absolute inset-x-0 top-0 h-[38%] bg-white/20" />
          <span className={`num relative block text-center text-white [text-shadow:0_1px_2px_#000] ${wide ? "text-sm leading-5" : "text-xs leading-4"}`}>{Math.ceil(hp)}</span>
        </div>
      </div>
    </div>
  );
}
