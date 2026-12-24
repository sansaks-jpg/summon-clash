import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CARDS, DECK_SIZE, HEROES, KINDS, chapterInfo, getOpponent, type CardId } from "../game/data";
import {
  ELITE_CHARGE, LANE_Y, MINER_BONUS, MINER_COST, STANCE_CD, collectCrate, createMatch, crownsFor, finish, hireMiner,
  incomeMul, playCard, setStance, step, useUlti, type Lane, type Match, type Stance,
} from "../game/engine";
import { consumeEvents, createFx, draw, updateFx, type Aim } from "../game/render";
import { music, sfx } from "../game/audio";
import type { Save } from "../game/save";
import { AnimSprite, CardFace, Icon, Modal, Portrait, Toggle } from "./bits";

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
  /** skala panggung, untuk menerjemahkan koordinat sentuhan */
  scale: () => number;
  onToggle: (k: "music" | "sound") => void;
  onTutorialDone: () => void;
  onEnd: (s: BattleSummary) => void;
  onRestart: () => void;
  onSpeed: (speed: number) => void;
  onExit: () => void;
}

// 0 pilih kartu, 1 pilih jalur, 2 tonton, 3 hadang, 4 tonton, 5 penjelasan, 6 selesai
type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export default function Battle({ level, save, scale, onToggle, onTutorialDone, onEnd, onRestart, onSpeed, onExit }: Props) {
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
    let acc = 0;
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
        acc += dt * (L.tut === 6 ? speedRef.current : 1);
        while (acc >= 1 / 40) {
          step(match, 1 / 40);
          acc -= 1 / 40;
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

      const k = Math.min(2, window.devicePixelRatio * scale() || 1);
      if (cv.width !== Math.round(450 * k)) {
        cv.width = Math.round(450 * k);
        cv.height = Math.round(800 * k);
      }
      c.setTransform(k, 0, 0, k, 0, 0);
      const card = L.sel !== null ? CARDS[match.me.hand[L.sel]] : null;
      aim.current.active = !!card && match.winner === null;
      aim.current.spellRadius = card?.spell?.radius ?? null;
      aim.current.only = L.tut === 1 ? 0 : L.tut === 3 ? 1 : null;
      draw(c, match, fx, aim.current, drawT);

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
  }, [match, fx, scale]);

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
    const r = root.current!.getBoundingClientRect();
    const x = (cx - r.left) / scale();
    const y = (cy - r.top) / scale();
    return { x, y, lane: (y < 405 ? 0 : 1) as Lane, inside: y > 190 && y < 565 };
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

  return (
    <div ref={root} className="relative h-full w-full touch-none overflow-hidden" onPointerMove={(e) => track(e.clientX, e.clientY)}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" onPointerDown={fieldDown} />

      {/* HUD atas */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 p-2.5">
        <Bar name="Kamu" hp={me.hp} max={me.max} color="#3d97ee" />
        <div className="panel w-[86px] shrink-0 !rounded-xl py-1 text-center">
          <div className={`font-display text-2xl leading-none ${time <= 15 ? "text-blood" : ""}`}>
            {Math.floor(time / 60)}:{String(time % 60).padStart(2, "0")}
          </div>
          <div className="text-[10px] leading-tight">{match.overtime ? "penentuan" : `babak ${opp.level}`}</div>
        </div>
        <Bar name={opp.name} hp={foe.hp} max={foe.max} color="#e0554a" right />
      </div>
      <button onClick={() => setPaused(true)} aria-label="Jeda" className="btn btn-parch absolute left-1/2 top-[74px] flex h-10 w-11 -translate-x-1/2 items-center justify-center !rounded-xl">
        <Icon name="pause" size={18} />
      </button>
      {tut === 6 && (
        <button
          onClick={() => onSpeed(save.speed === 1 ? 1.5 : save.speed === 1.5 ? 2 : 1)}
          aria-label="Kecepatan permainan"
          className={`btn absolute left-3 top-[74px] h-10 w-14 !rounded-xl text-lg ${save.speed > 1 ? "" : "btn-parch"}`}
        >
          {save.speed}x »
        </button>
      )}
      <div className="pointer-events-none absolute right-3 top-[72px] flex flex-col items-end gap-1 font-display text-sm">
        {match.double && <span className="rounded-lg border-2 border-ink bg-crystal px-2 text-white">Kristal 2x</span>}
        {opp.modifier.id !== "none" && <span className="rounded-lg border-2 border-ink bg-gold px-2">{opp.modifier.name}</span>}
      </div>

      {banner && !intro && match.winner === null && tut === 6 && (
        <div key={banner.k} className="banner pointer-events-none absolute inset-x-0 top-[170px] text-center">
          <div className="outline-text font-display text-5xl">{banner.text}</div>
          <div className="mx-auto mt-1 w-fit rounded-lg border-2 border-ink bg-parch-light px-3 text-sm">{banner.sub}</div>
        </div>
      )}
      {match.winner !== null && (
        <div className="pointer-events-none absolute inset-x-0 top-[180px] text-center">
          <div className={`outline-text pop font-display text-7xl ${match.winner === 1 ? "!text-gold" : ""}`}>
            {match.winner === 1 ? "MENANG!" : match.winner === 0 ? "SERI" : "KALAH"}
          </div>
        </div>
      )}

      {intro && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-ink/60" onClick={() => setIntro(false)}>
          <div className="outline-text pop mb-3 font-display text-2xl">
            {chapterInfo(opp.chapter).name} · Babak {opp.level}
          </div>
          <div className="slide-l flex w-full items-center gap-3 border-y-4 border-ink bg-royal py-2 pl-6">
            <AnimSprite icon={hero.face} size={96} />
            <div className="outline-text font-display text-3xl">Pasukanmu</div>
          </div>
          <div className="outline-text pop z-10 -my-3 font-display text-6xl !text-gold" style={{ animationDelay: ".3s" }}>VS</div>
          <div className="slide-r flex w-full items-center justify-end gap-3 border-y-4 border-ink bg-blood py-2 pr-6">
            <div className="text-right">
              <div className="outline-text font-display text-3xl">{opp.name}</div>
              <div className="font-display text-white">{opp.title}</div>
            </div>
            <AnimSprite icon={opp.face} size={96} flip />
          </div>
          <div className="pop mt-4 rounded-xl border-[3px] border-ink px-4 py-1 font-display text-xl text-white" style={{ background: KINDS[opp.kind].color, animationDelay: ".45s" }}>
            {KINDS[opp.kind].name}
          </div>
          {fresh && tut === 6 && (
            <div className="panel pop mt-3 px-4 py-2 text-center" style={{ animationDelay: ".7s" }}>
              <div className="font-display text-blood">FITUR BARU</div>
              <div className="font-display text-lg">{fresh}</div>
            </div>
          )}
        </div>
      )}

      {hint && !intro && (
        <div className="panel pop pointer-events-none absolute inset-x-6 top-[180px] px-4 py-3 text-center font-display text-xl leading-tight">{hint}</div>
      )}

      {/* petunjuk kartu terpilih */}
      {selCard && match.winner === null && (
        <div className="panel pointer-events-none absolute inset-x-8 top-[122px] !rounded-xl px-3 py-1.5 text-center text-[13px] leading-snug">
          <b className="font-display text-base font-normal">{selCard.name}</b> · {selCard.role}
          <br />
          {me.crystal < selCard.cost ? (
            <span className="text-blood">Kristal belum cukup</span>
          ) : (
            <span>Ketuk jalur. Unggulan: {selCard.good}</span>
          )}
        </div>
      )}

      {/* ekonomi & jurus */}
      {opp.feats.miners && (
        <button
          onClick={recruit}
          disabled={tut !== 6 || minerCost === undefined || me.crystal < minerCost}
          className="btn btn-parch absolute bottom-[244px] left-2 flex h-12 w-[134px] items-center gap-1.5 !rounded-xl px-2 text-left leading-none"
          aria-label="Rekrut penambang"
        >
          <Portrait icon="miner" size={38} />
          <span className="text-[13px]">
            Penambang {me.miners}/{MINER_COST.length}
            <span className="mt-0.5 flex items-center gap-0.5 text-[12px]">
              {minerCost === undefined ? "Penuh" : <><Icon name="gem" size={13} />{minerCost} · +{MINER_BONUS * 100}%</>}
            </span>
          </span>
        </button>
      )}
      <button
        onClick={roar}
        disabled={tut !== 6 || !rageReady}
        className="absolute bottom-[240px] right-2.5 flex flex-col items-center"
        aria-label={`${hero.skill}, amarah ${Math.floor(match.rage)} persen`}
      >
        <span
          className={`relative flex h-[76px] w-[76px] items-center justify-center rounded-full border-[3px] border-ink p-[6px] ${rageReady ? "ring-4 ring-gold" : ""}`}
          style={{ background: `conic-gradient(${hero.color} ${match.rage * 3.6}deg, #3a2c3f 0deg)` }}
        >
          <span className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-ink bg-parch ${rageReady ? "" : "grayscale-[.7]"}`}>
            <Portrait icon={hero.face} size={66} />
          </span>
        </span>
        <span className="-mt-2.5 whitespace-nowrap rounded-full border-2 border-ink px-2 font-display text-[12px] text-white" style={{ background: rageReady ? "#d8453a" : "#3a2c3f" }}>
          {rageReady ? `${hero.skill}!` : `${Math.floor(match.rage)}%`}
        </span>
      </button>

      {/* dok komando */}
      <div className="wood absolute inset-x-0 bottom-0 h-[234px] border-t-4 border-ink px-2.5 pt-2">
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1.5">
            {!opp.feats.stance && (
              <div className="flex h-11 flex-1 items-center justify-center font-display text-base text-parch-light">
                Seret kartu ke jalur untuk menyerang
              </div>
            )}
            {opp.feats.stance && ([["back", "Mundur", "shield", "btn-green"], ["hold", "Tahan", "shield", "btn-blue"], ["charge", "Serbu", "sword", "btn-red"]] as const).map(([id, label, icon, color]) => {
              const active = match.stance === id;
              return (
                <button
                  key={id}
                  onClick={() => command(id)}
                  disabled={tut !== 6}
                  aria-pressed={active}
                  className={`btn relative flex h-11 flex-1 items-center justify-center gap-1 overflow-hidden text-[17px] ${active ? `${color} ring-4 ring-gold` : "btn-parch"}`}
                >
                  <Icon name={icon} size={17} />
                  {label}
                  {!active && match.stanceCd > 0 && (
                    <span className="absolute inset-y-0 left-0 bg-ink/45" style={{ width: `${(match.stanceCd / STANCE_CD) * 100}%` }} />
                  )}
                </button>
              );
            })}
          </div>
          {next && (
            <div className="flex flex-col items-center text-[10px] leading-none text-parch-light">
              <div className={`flex h-9 w-10 items-center justify-center overflow-hidden rounded-lg border-[3px] border-ink ${CARDS[next].spell ? "bg-[#e7a36a]" : "bg-[#9ccbe9]"}`}>
                <Portrait icon={CARDS[next].icon} size={36} />
              </div>
              berikut
            </div>
          )}
        </div>

        <div className="mt-2.5 flex justify-center gap-3 px-1">
          {me.hand.map((id, i) => {
            const card = CARDS[id];
            const ready = me.crystal >= card.cost;
            const charge = match.charge[id] ?? 0;
            const elite = charge >= ELITE_CHARGE;
            const guide = (tut === 0 && id === "cat") || (tut === 3 && id === "trio" && sel !== i);
            return (
              <button
                key={`${i}-${id}`}
                onPointerDown={cardDown(i)}
                onClick={(e) => e.detail === 0 && choose(i)}
                className={`pop relative touch-none rounded-xl transition-transform ${sel === i ? "-translate-y-3 ring-4 ring-gold" : ""} ${guide ? "-translate-y-2 ring-4 ring-gold" : ""}`}
                aria-label={`${card.name}, ${card.cost} kristal`}
              >
                <CardFace id={id} w={90} level={save.levels[id] ?? 1} dim={!ready} elite={elite && ready} />
                <div className="pointer-events-none absolute -bottom-2.5 inset-x-0 flex items-center justify-center gap-1">
                  {elite ? (
                    <span className="rounded-full border-2 border-ink bg-gold px-2 font-display text-[11px] leading-tight">★ ELIT!</span>
                  ) : (
                    Array.from({ length: ELITE_CHARGE }, (_, k) => (
                      <span key={k} className={`h-2.5 w-2.5 rotate-45 border-2 border-ink ${k < charge ? "bg-gold" : "bg-[#2b2036]"}`} />
                    ))
                  )}
                </div>
                {!ready && (
                  <div className="absolute inset-x-1 bottom-6 h-1.5 overflow-hidden rounded bg-ink/70">
                    <div className="h-full bg-crystal" style={{ width: `${(me.crystal / card.cost) * 100}%` }} />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center gap-1.5">
          <div className="relative flex h-9 w-9 items-center justify-center">
            <Icon name="gem" size={38} className="absolute" />
            <span className="outline-text relative font-display text-lg">{Math.floor(me.crystal)}</span>
          </div>
          <div className="flex h-5 flex-1 gap-0.5 rounded-lg border-[3px] border-ink bg-ink p-px">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="h-full flex-1 overflow-hidden rounded-[3px] bg-[#123f46]">
                <div className="h-full bg-[#2fd0dc]" style={{ width: `${Math.max(0, Math.min(1, me.crystal - i)) * 100}%` }} />
              </div>
            ))}
          </div>
          <span className="w-10 text-right font-display text-sm text-parch-light">x{income.toFixed(1)}</span>
        </div>
      </div>

      {tut === 5 && (
        <Modal>
          <h2 className="font-display text-3xl">Kamu sudah bisa!</h2>
          <ul className="mt-3 space-y-2 text-left text-[14px] leading-snug">
            <li><b>Menang:</b> hancurkan benteng lawan.</li>
            <li><b>★ Kartu Elit:</b> mainkan kartu yang sama 2x, yang ke-3 jadi jauh lebih kuat.</li>
            <li><b>Combo:</b> tumbangkan musuh beruntun untuk bonus kristal.</li>
            <li><b>Jurus Hero</b> (bulatan kanan) terbuka saat amarah penuh.</li>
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
          <h2 className="font-display text-3xl">Jeda</h2>
          <p className="mt-1 text-sm">{opp.tip}</p>
          <div className="mt-3 flex justify-center gap-3">
            <Toggle icon="note" label="Musik" on={save.music} onClick={() => onToggle("music")} />
            <Toggle icon="speaker" label="Efek suara" on={save.sound} onClick={() => onToggle("sound")} />
          </div>
          <button className="btn btn-green mt-4 w-full py-2 text-2xl" onClick={() => setPaused(false)}>Lanjutkan</button>
          {tut === 6 && (
            <button className="btn btn-parch mt-4 w-full py-2 text-lg" onClick={onExit}>Keluar ke menu</button>
          )}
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

function Bar({ name, hp, max, color, right }: { name: string; hp: number; max: number; color: string; right?: boolean }) {
  return (
    <div className={`flex-1 ${right ? "text-right" : ""}`}>
      <div className="outline-text truncate font-display text-lg leading-tight">{name}</div>
      <div className="relative h-6 overflow-hidden rounded-lg border-[3px] border-ink bg-wood-dark">
        <div className={`absolute inset-y-0 transition-[width] duration-200 ${right ? "right-0" : "left-0"}`} style={{ width: `${(hp / max) * 100}%`, background: color }} />
        <span className="outline-text relative block text-center font-display text-sm leading-[18px]">{Math.ceil(hp)}</span>
      </div>
    </div>
  );
}
