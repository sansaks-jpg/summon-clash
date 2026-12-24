import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CARDS, DECK_SIZE, HEROES, KINDS, chapterInfo, getOpponent, type CardId } from "../game/data";
import {
  ELITE_CHARGE, LANE_Y, MINER_BONUS, MINER_COST, STANCE_CD, collectCrate, createMatch, crownsFor, finish, hireMiner,
  incomeMul, playCard, setStance, step, useUlti, type Lane, type Match, type Stance,
} from "../game/engine";
import { battleView, consumeEvents, createFx, draw, toWorld, updateFx, type Aim } from "../game/render";
import { music, sfx } from "../game/audio";
import type { Save } from "../game/save";
import { CASTLE_FOE, CASTLE_ME } from "../game/assets";
import { AnimSprite, CardFace, Cost, Icon, Modal, Portrait, Toggle } from "./bits";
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
}

interface Props {
  level: number;
  save: Save;
  onToggle: (k: "music" | "sound") => void;
  onTutorialDone: () => void;
  onEnd: (s: BattleSummary) => void;
  onRestart: () => void;
  onSpeed: (speed: number) => void;
  onExit: () => void;
}

// 0 pilih kartu, 1 pilih jalur, 2 tonton, 3 hadang, 4 tonton, 5 penjelasan, 6 selesai
type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export default function Battle({ level, save, onToggle, onTutorialDone, onEnd, onRestart, onSpeed, onExit }: Props) {
  const stage = useStage();
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const { wide } = stage;
  const dockH = wide ? 178 : 222;
  const tutorial = useRef(!save.tutorialDone && level === 1);
  const [match] = useState<Match>(() => {
    const m = createMatch(getOpponent(level), save.deck.slice(0, DECK_SIZE), save.levels, {
      ordered: tutorial.current,
      hero: save.hero,
      assist: level === save.level ? save.fails : 0,
    });
    if (tutorial.current) m.aiEnabled = false;
    return m;
  });
  const [fx] = useState(createFx);
  const [, setFrame] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [tut, setTut] = useState<Step>(tutorial.current ? 0 : 6);
  const [banner, setBanner] = useState<{ text: string; sub: string; k: number } | null>(null);
  const [intro, setIntro] = useState(true);
  const introRef = useRef(true);
  introRef.current = intro;
  const speedRef = useRef(save.speed);
  speedRef.current = save.speed;
  useEffect(() => {
    const t = setTimeout(() => setIntro(false), level > 1 && level <= 4 ? 3400 : 1900);
    return () => clearTimeout(t);
  }, [level]);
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
    music(match.opp.isBoss ? "boss" : "battle");
    sfx("horn", 0.5);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const L = live.current;
      const frozenByTutorial = L.tut === 0 || L.tut === 1 || L.tut === 3 || L.tut === 5;
      const running = !L.paused && !frozenByTutorial && !introRef.current;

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
        if (e.type === "spawn" && e.side === 1) sfx("summon", 0.45);
        else if (e.type === "hit") sfx(e.big ? "crit" : "hit", e.big ? 0.45 : 0.28);
        else if (e.type === "shot") sfx(e.kind === "arrow" || e.kind === "bolt" ? "arrow" : e.kind === "ice" ? "ice" : "fire", 0.25);
        else if (e.type === "castle" && e.side === -1) sfx("slash", 0.5);
        else if (e.type === "blast") sfx(e.kind === "meteor" ? "fire" : "ice", 0.9);
        else if (e.type === "warn") sfx("card", 0.5);
        else if (e.type === "boom") sfx("fire", 0.7);
        else if (e.type === "miner" && e.side === 1) sfx("coin", 0.6);
        else if (e.type === "altar") sfx(e.side === 1 ? "evolve" : "card", 0.5);
        else if (e.type === "crate") sfx("coin", 0.35);
        else if (e.type === "pickup") sfx("evolve", 0.6);
        else if (e.type === "ulti") sfx("horn", 0.7);
        else if (e.type === "combo") sfx("coin", 0.6);
        else if (e.type === "elite") {
          setBanner({ text: "PASUKAN ELIT!", sub: `${CARDS[e.card].name} +45% kekuatan`, k: now });
          sfx("evolve", 0.7);
        }
        else if (e.type === "death" && e.side === -1) sfx("coin", 0.3);
        else if (e.type === "banner") {
          setBanner({ text: e.text, sub: e.sub, k: now });
          sfx("horn", 0.6);
        } else if (e.type === "end") {
          music(null);
          sfx(match.winner === 1 ? "victory" : "defeat", 0.8);
          setSel(null);
        }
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
          });
        }
      }
    };
    raf = requestAnimationFrame(loop);
    const hide = () => document.hidden && setPaused(true);
    document.addEventListener("visibilitychange", hide);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [match, fx]);

  // ---------- input ----------
  const choose = useCallback(
    (slot: number) => {
      if (match.winner !== null || live.current.paused || introRef.current) return;
      const t = live.current.tut;
      const need: CardId | null = t === 0 || t === 1 ? "cat" : t === 3 ? "trio" : null;
      if (need && match.me.hand[slot] !== need) return;
      if (t === 5) return;
      sfx("click");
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
      if (L.sel === null || L.paused || introRef.current || L.tut === 0 || L.tut === 5) return false;
      if (L.tut === 1 && lane !== 0) return false;
      if (L.tut === 3 && (lane !== 1 || match.me.hand[L.sel] !== "trio")) return false;
      if (!playCard(match, 1, L.sel, lane, x)) return false; // kristal kurang: kartu tetap terpilih
      sfx("card");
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

  const canAct = () => live.current.tut === 6 && !introRef.current && !live.current.paused && match.winner === null;
  const command = (stance: Stance) => {
    if (canAct() && setStance(match, stance)) {
      sfx("click");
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
      } else if (e.key === "Escape") setPaused((p) => !p);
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
  const fresh = level === 2 ? "Penambang & Komando pasukan" : level === 3 ? "Altar Kristal di tengah" : level === 4 ? "Peti jatuh dari langit" : null;

  const hint =
    tut === 0 ? "Ketuk kartu Ksatria di bawah." :
    tut === 1 ? "Sekarang ketuk jalur ATAS untuk mengirimnya." :
    tut === 3 ? "Goblin menyerbu jalur BAWAH! Pilih Trio Kucing, lalu ketuk jalur bawah." :
    null;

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
        {rageReady ? hero.skill : `Amarah ${Math.floor(match.rage)}%`}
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
        Penambang {me.miners}/{MINER_COST.length}
        <span className="num mt-0.5 flex items-center gap-0.5 text-[12px]">
          {minerCost === undefined ? "Penuh" : <><Icon name="gem" size={13} />{minerCost} · +{MINER_BONUS * 100}%</>}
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
      <div className="mr-1 flex flex-col items-center">
        <span className="font-display text-[13px] font-bold leading-none text-parch">Berikutnya</span>
        <div className="mt-1.5">
          <CardFace id={next ?? me.hand[0]} w={wide ? 56 : 50} />
        </div>
      </div>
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
      <span className="num w-9 text-right text-sm text-parch-light">x{income.toFixed(1)}</span>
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
        <div className="flex shrink-0 flex-col items-center">
          <div className={`plate flex flex-col items-center py-1 ${wide ? "w-[110px]" : "w-[76px]"}`}>
            <div className={`num leading-none ${wide ? "text-3xl" : "text-2xl"} ${time <= 15 ? "text-[#ff7b66]" : ""}`}>
              {Math.floor(time / 60)}:{String(time % 60).padStart(2, "0")}
            </div>
            <div className="font-display text-[13px] font-bold leading-tight text-gold">{match.overtime ? "Penentuan" : `Babak ${opp.level}`}</div>
          </div>
          <div className="pointer-events-auto mt-2 flex gap-2">
            {speedBtn}
            <button onClick={() => setPaused(true)} aria-label="Jeda" title="Jeda (Esc)" className="btn btn-night flex h-9 w-12 items-center justify-center">
              <Icon name="pause" size={18} />
            </button>
          </div>
        </div>
        <Bar name={opp.name} hp={foe.hp} max={foe.max} color="#d0463a" castle={CASTLE_FOE} wide={wide} right />
      </div>
      <div className="pointer-events-none absolute right-3 flex flex-col items-end gap-1 font-display text-[15px] font-extrabold" style={{ top: wide ? 82 : 66 }}>
        {match.double && <span className="rounded-md border-2 border-ink bg-crystal px-2 text-white">Kristal 2x</span>}
        {opp.modifier.id !== "none" && <span className="rounded-md border-2 border-ink bg-gold px-2" title={opp.modifier.desc}>{opp.modifier.name}</span>}
      </div>

      {banner && !intro && match.winner === null && tut === 6 && (
        <div key={banner.k} className="banner pointer-events-none absolute inset-x-0 top-[170px] text-center">
          <div className="outline-text font-display text-5xl font-extrabold">{banner.text}</div>
          <div className="mx-auto mt-1 w-fit rounded-md border-2 border-ink bg-parch-light px-3 text-[15px]">{banner.sub}</div>
        </div>
      )}
      {match.winner !== null && (
        <div className="pointer-events-none absolute inset-x-0 top-[180px] text-center">
          <div className={`outline-text pop font-display text-8xl font-extrabold ${match.winner === 1 ? "!text-gold" : ""}`}>
            {match.winner === 1 ? "Menang!" : match.winner === 0 ? "Seri" : "Kalah"}
          </div>
        </div>
      )}

      {hint && !intro && (
        <div className="panel pop pointer-events-none absolute left-1/2 top-[150px] w-[min(400px,88%)] -translate-x-1/2 px-4 py-3 text-center font-display text-[22px] font-bold leading-tight">{hint}</div>
      )}

      {/* petunjuk kartu terpilih */}
      {selCard && !hint && match.winner === null && (
        <div className="panel pointer-events-none absolute left-1/2 w-[min(400px,86%)] -translate-x-1/2 px-3 py-1.5 text-center text-[14px] leading-snug" style={wide ? { bottom: dockH + 26 } : { top: 128 }}>
          <b className="font-display text-lg font-extrabold">{selCard.name}</b> · {selCard.role}
          <br />
          {me.crystal < selCard.cost ? <span className="text-blood">Kristal belum cukup</span> : <span>{wide ? "Klik jalur (atau W / S)" : "Ketuk jalur"}. Unggul lawan: {selCard.good}</span>}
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
            {stances || <p className="text-center font-display text-lg font-bold leading-tight text-parch">Seret atau klik kartu, lalu pilih jalur</p>}
          </div>
        </div>
      ) : (
        <>
          <div className="absolute left-2" style={{ bottom: dockH + 8 }}>{minerBtn}</div>
          <div className="absolute right-2" style={{ bottom: dockH + 4 }}>{heroBtn(72)}</div>
          <div className="wood absolute inset-x-0 bottom-0 flex flex-col items-center justify-between px-2.5 pb-1.5 pt-2" style={{ height: dockH }}>
            {stances || <p className="flex h-11 items-center font-display text-lg font-bold text-parch">Seret kartu ke jalur untuk menyerang</p>}
            {hand}
            {crystalBar}
          </div>
        </>
      )}

      {intro && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-[#0d0a18]/70" onClick={() => setIntro(false)}>
          <div className="ribbon pop mb-5 text-2xl">{chapterInfo(opp.chapter).name} · Babak {opp.level}</div>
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
          <div className="pop mt-5 rounded-lg border-2 border-ink px-5 py-1 font-display text-xl font-extrabold text-white" style={{ background: KINDS[opp.kind].color, animationDelay: ".45s" }}>
            {KINDS[opp.kind].name}
          </div>
          {fresh && tut === 6 && (
            <div className="panel pop mt-3 px-5 py-2 text-center" style={{ animationDelay: ".7s" }}>
              <div className="font-display font-extrabold text-blood">Fitur baru</div>
              <div className="font-display text-xl font-bold">{fresh}</div>
            </div>
          )}
        </div>
      )}

      {tut === 5 && (
        <Modal>
          <h2 className="font-display text-3xl font-extrabold">Kamu sudah bisa!</h2>
          <ul className="mt-3 space-y-2 text-left text-[15px] leading-snug">
            <li><b>Menang:</b> hancurkan benteng lawan.</li>
            <li><b>Kartu Elit:</b> mainkan kartu yang sama 2x, yang ke-3 jadi jauh lebih kuat.</li>
            <li><b>Combo:</b> tumbangkan musuh beruntun untuk bonus kristal.</li>
            <li><b>Jurus Hero</b> (bulatan potret) terbuka saat amarah penuh.</li>
          </ul>
          <button
            className="btn mt-5 w-full py-2 text-2xl"
            onClick={() => {
              match.aiEnabled = true;
              goTut(6);
              onTutorialDone();
            }}
          >
            Lanjut bertempur
          </button>
        </Modal>
      )}

      {paused && match.winner === null && (
        <Modal>
          <h2 className="font-display text-3xl font-extrabold">Jeda</h2>
          <p className="mt-1 text-[15px]">{opp.tip}</p>
          {wide && <p className="mt-2 text-[13px] opacity-75">1-4 pilih kartu · W/S jalur · Z/X/C komando · F penambang · Spasi jurus · klik kanan batal</p>}
          <div className="mt-3 flex justify-center gap-3">
            <Toggle icon="note" label="Musik" on={save.music} onClick={() => onToggle("music")} />
            <Toggle icon="speaker" label="Efek suara" on={save.sound} onClick={() => onToggle("sound")} />
          </div>
          <button className="btn btn-green mt-4 w-full py-2 text-2xl" onClick={() => setPaused(false)}>Lanjutkan</button>
          {tut === 6 && <button className="btn btn-parch mt-4 w-full py-2 text-lg" onClick={onExit}>Keluar ke menu</button>}
          {tut === 6 ? (
            <button
              className="btn btn-red mt-4 w-full py-2 text-lg"
              onClick={() => {
                setPaused(false);
                finish(match, -1);
              }}
            >
              Menyerah (dihitung kalah)
            </button>
          ) : (
            <button className="btn btn-parch mt-4 w-full py-2 text-lg" onClick={onRestart}>Ulangi latihan</button>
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
