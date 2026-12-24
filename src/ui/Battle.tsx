import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CARDS, DECK_SIZE, getOpponent, type CardId } from "../game/data";
import { createMatch, crownsFor, finish, playCard, step, type Lane, type Match } from "../game/engine";
import { consumeEvents, createFx, draw, updateFx, type Aim } from "../game/render";
import { music, sfx } from "../game/audio";
import type { Save } from "../game/save";
import { CardFace, Icon, Modal, Portrait, Toggle } from "./bits";

export interface BattleSummary {
  winner: number;
  crowns: number;
  foeLeft: number; // persen HP benteng lawan yang tersisa
  myLeft: number;
  dealt: number;
  kills: number;
  time: number;
  level: number;
}

interface Props {
  save: Save;
  /** skala panggung, untuk menerjemahkan koordinat sentuhan */
  scale: () => number;
  onToggle: (k: "music" | "sound") => void;
  onTutorialDone: () => void;
  onEnd: (s: BattleSummary) => void;
  onRestart: () => void;
}

// 0 pilih kartu, 1 pilih jalur, 2 tonton, 3 hadang, 4 tonton, 5 penjelasan, 6 selesai
type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export default function Battle({ save, scale, onToggle, onTutorialDone, onEnd, onRestart }: Props) {
  const tutorial = useRef(!save.tutorialDone && save.level === 1);
  const [match] = useState<Match>(() => {
    const m = createMatch(getOpponent(save.level), save.deck.slice(0, DECK_SIZE), save.levels, { ordered: tutorial.current });
    if (tutorial.current) m.aiEnabled = false;
    return m;
  });
  const [fx] = useState(createFx);
  const [, setFrame] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [tut, setTut] = useState<Step>(tutorial.current ? 0 : 6);
  const [banner, setBanner] = useState<{ text: string; sub: string; k: number } | null>(() => ({
    text: getOpponent(save.level).isBoss ? "BOS!" : `BABAK ${save.level}`,
    sub: `Lawan: ${getOpponent(save.level).name}`,
    k: 0,
  }));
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
      const running = !L.paused && !frozenByTutorial;

      if (running) {
        acc += dt;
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
            match.me.elixir = Math.max(match.me.elixir, 4);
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
      if (match.winner !== null || live.current.paused) return;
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
      if (L.sel === null || L.paused || L.tut === 0 || L.tut === 5) return false;
      if (L.tut === 1 && lane !== 0) return false;
      if (L.tut === 3 && (lane !== 1 || match.me.hand[L.sel] !== "trio")) return false;
      if (!playCard(match, 1, L.sel, lane, x)) return false; // eliksir kurang: kartu tetap terpilih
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

  const toggleHold = () => {
    if (live.current.tut !== 6 || match.winner !== null) return;
    match.hold = !match.hold;
    sfx("horn", 0.4);
    setFrame((f) => f + 1);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) choose(n - 1);
      else if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") deploy(0, 250);
      else if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") deploy(1, 250);
      else if (e.key === " ") {
        e.preventDefault();
        toggleHold();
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
      <div className="pointer-events-none absolute right-3 top-[72px] flex flex-col items-end gap-1 font-display text-sm">
        {match.double && <span className="rounded-lg border-2 border-ink bg-elixir px-2 text-white">Eliksir 2x</span>}
        {opp.modifier.id !== "none" && <span className="rounded-lg border-2 border-ink bg-gold px-2">{opp.modifier.name}</span>}
      </div>

      {banner && match.winner === null && tut === 6 && (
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

      {hint && (
        <div className="panel pop pointer-events-none absolute inset-x-6 top-[180px] px-4 py-3 text-center font-display text-xl leading-tight">{hint}</div>
      )}

      {/* petunjuk kartu terpilih */}
      {selCard && match.winner === null && (
        <div className="panel pointer-events-none absolute inset-x-8 top-[510px] !rounded-xl px-3 py-1.5 text-center text-[13px] leading-snug">
          <b className="font-display text-base font-normal">{selCard.name}</b> · {selCard.role}
          <br />
          {me.elixir < selCard.cost ? (
            <span className="text-blood">Eliksir belum cukup</span>
          ) : (
            <span>Ketuk jalur. Kuat lawan: {selCard.good}</span>
          )}
        </div>
      )}

      {/* dok komando */}
      <div className="wood absolute inset-x-0 bottom-0 h-[230px] border-t-4 border-ink px-2.5 pt-2">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleHold}
            disabled={tut !== 6}
            className={`btn flex h-11 flex-1 items-center justify-center gap-2 text-lg ${match.hold ? "btn-blue" : "btn-red"}`}
          >
            <Icon name={match.hold ? "shield" : "sword"} />
            {match.hold ? "Menahan: ketuk untuk SERBU" : "Menyerbu: ketuk untuk TAHAN"}
          </button>
          <div className="flex items-center gap-1 text-[11px] leading-tight text-parch-light">
            <span className="text-right">
              Kartu
              <br />
              berikut
            </span>
            {next && (
              <div className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border-[3px] border-ink ${CARDS[next].spell ? "bg-[#e7a36a]" : "bg-[#9ccbe9]"}`}>
                <Portrait icon={CARDS[next].icon} size={40} />
              </div>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex justify-between px-1">
          {me.hand.map((id, i) => {
            const card = CARDS[id];
            const ready = me.elixir >= card.cost;
            const guide = (tut === 0 && id === "cat") || (tut === 3 && id === "trio" && sel !== i);
            return (
              <button
                key={`${i}-${id}`}
                onPointerDown={cardDown(i)}
                onClick={(e) => e.detail === 0 && choose(i)}
                className={`pop relative touch-none rounded-xl transition-transform ${sel === i ? "-translate-y-3 ring-4 ring-gold" : ""} ${guide ? "nudge" : ""}`}
                aria-label={`${card.name}, ${card.cost} eliksir`}
              >
                <CardFace id={id} w={94} level={save.levels[id] ?? 1} dim={!ready} />
                {!ready && (
                  <div className="absolute inset-x-1 bottom-6 h-1.5 overflow-hidden rounded bg-ink/70">
                    <div className="h-full bg-elixir" style={{ width: `${(me.elixir / card.cost) * 100}%` }} />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <div className="relative flex h-9 w-9 items-center justify-center">
            <Icon name="drop" size={38} className="absolute" />
            <span className="outline-text relative mt-1.5 font-display text-lg">{Math.floor(me.elixir)}</span>
          </div>
          <div className="flex h-5 flex-1 gap-0.5 rounded-lg border-[3px] border-ink bg-ink p-px">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="h-full flex-1 overflow-hidden rounded-[3px] bg-[#4a2a55]">
                <div className="h-full bg-elixir" style={{ width: `${Math.max(0, Math.min(1, me.elixir - i)) * 100}%` }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {tut === 5 && (
        <Modal>
          <h2 className="font-display text-3xl">Kamu sudah bisa!</h2>
          <ul className="mt-3 space-y-2 text-left text-[15px] leading-snug">
            <li><b>Menang:</b> hancurkan benteng lawan, atau sisakan HP benteng lebih banyak saat waktu habis.</li>
            <li><b>Eliksir</b> terisi sendiri. Jangan dihamburkan, lawan juga menghitung.</li>
            <li><b>Tombol Tahan</b> mengumpulkan pasukan dulu, lalu serbu bersamaan.</li>
            <li><b>Golem</b> berjalan lurus ke benteng. Taruh Pemanah di belakangnya.</li>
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
