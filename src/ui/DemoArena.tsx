// Arena latihan mini di layar kartu: memakai mesin, renderer, & audio yang sama dengan pertempuran asli.
import { useEffect, useRef, useState } from "react";
import { CARDS, MODIFIERS, getOpponent, type CardId } from "../game/data";
import { ELITE_CHARGE, createMatch, playCard, step, type Match } from "../game/engine";
import { playEvent } from "../game/battle-audio";
import { consumeEvents, createFx, draw, updateFx, type Aim, type View } from "../game/render";
import { useStage } from "./stage";

type Cue = [number, (m: Match) => void];

function build(id: CardId, level: number, elite: boolean) {
  const card = CARDS[id];
  const u = card.unit;
  const opp = { ...getOpponent(1), power: 1, castleHp: 100000, duration: 999, modifier: MODIFIERS.none, feats: { miners: false, stance: false, altar: false, crates: false } };
  const m = createMatch(opp, [id, "cat", id, id, id, id], { [id]: level }, { ordered: true });
  m.aiEnabled = false;
  const foe = (c: CardId, t: number) => m.pending.push({ card: c, lane: 0, t });
  const cues: Cue[] = [];
  const cast = (slot: number, x?: number) => (mm: Match) => {
    mm.me.crystal = 10;
    if (elite && mm.me.hand[slot] === id) mm.charge[id] = ELITE_CHARGE;
    playCard(mm, 1, slot, 0, x);
  };

  if (card.spell?.kind === "bless") {
    foe("orc", 0.05);
    cues.push([0.1, cast(1)]);
    cues.push([3.2, (mm) => cast(0, mm.units.find((o) => o.side === 1)?.x ?? 220)(mm)]);
  } else if (card.spell) {
    foe("goblins", 0.05);
    foe("orc", 0.3);
    cues.push([1.7, (mm) => {
      const foes = mm.units.filter((o) => o.side === -1);
      cast(0, foes.length ? foes.reduce((n, o) => n + o.x, 0) / foes.length : 280)(mm);
    }]);
  } else if (u?.siege) {
    // Pasukan pendobrak (seperti Golem) langsung berjalan menghantam benteng lawan sambil mengabaikan prajurit musuh
    cues.push([0.1, (mm) => {
      cast(0)(mm);
      for (const o of mm.units) o.x = 270;
    }]);
    foe("gobRunner", 0.6);
  } else if (u?.life) {
    cues.push([0.1, cast(0)]);
    foe("goblins", 0.2);
    foe("ogre", 2.5);
  } else if (u?.leap) {
    foe("orc", 0.05);
    foe("archer", 0.1);
    cues.push([0.8, cast(0)]);
  } else if (u?.aura) {
    cues.push([0.05, cast(1)]);
    cues.push([0.3, cast(0)]);
    foe("orc", 0.4);
  } else if (u?.heal) {
    cues.push([0.05, cast(1)]);
    cues.push([0.9, cast(0)]);
    foe("orc", 0.2);
  } else {
    cues.push([0.15, cast(0)]);
    if (u?.flying) {
      foe("goblins", 0.1);
      foe("archer", 1.6);
    } else if (u?.explode) {
      foe("goblins", 0.1);
    } else if (u?.charge) {
      foe("archer", 0.1);
      foe("gobRunner", 3);
    } else {
      foe("gobRunner", 0.1);
      foe(u && u.hp > 500 ? "orc" : "goblins", 2.4);
    }
  }
  return { m, cues };
}

interface DemoArenaProps {
  id: CardId;
  level: number;
  width: number;
  height: number;
  elite: boolean;
}

export default function DemoArena({ id, level, width, height, elite }: DemoArenaProps) {
  const { zoom } = useStage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [slow, setSlow] = useState(false);
  const [round, setRound] = useState(0);
  const slowRef = useRef(slow);
  slowRef.current = slow;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const matchRef = useRef<Match | null>(null);

  useEffect(() => {
    const cv = canvas.current!;
    const c = cv.getContext("2d")!;
    const s = height / (width < 500 ? 180 : 210);
    // Fokus kamera mencakup pertarungan tengah sekaligus benteng pertahanan lawan di sisi kanan
    const view: View = { W: width, H: height, kx: width / 345, ky: s, s, cy: height * 0.82 + 48 * s, cx: 262, wide: false, demo: true };
    const aim: Aim = { lane: null, x: 262, spellRadius: null, active: false, only: null };
    let { m, cues } = build(id, level, elite);
    let fx = createFx();
    const near = new Set<number>();
    let prev = performance.now();
    let clock = 0;
    let quiet = 0;
    let raf = 0;
    matchRef.current = m;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - prev) / 1000) * (slowRef.current ? 0.35 : 1);
      prev = now;
      clock += dt;
      while (cues.length && clock >= cues[0][0]) cues.shift()![1](m);
      m.me.cool = m.foe.cool = 999; // benteng tidak ikut menembak saat latihan
      step(m, dt);
      // mulai sedikit lebih berdekatan supaya aksi cepat terlihat
      for (const o of m.units) {
        if (near.has(o.id)) continue;
        near.add(o.id);
        if (!o.s.siege) o.x += o.side === 1 ? 30 : -30;
      }
      // Putar semua SFX pertempuran (suara musuh, pedang, panah, benteng, ledakan, dll.) saat preview
      for (const e of m.events) {
        if (e.type !== "end" && e.type !== "banner") playEvent(e, m);
      }
      consumeEvents(m, fx);
      m.events.length = 0;
      updateFx(fx, dt);

      const busy = m.pending.length || cues.length || m.spells.length || m.units.some((o) => o.side === -1 || o.s.siege);
      quiet = busy ? 0 : quiet + dt;
      if (quiet > 2 || clock > 11 || m.winner !== null) {
        ({ m, cues } = build(id, level, elite));
        fx = createFx();
        near.clear();
        matchRef.current = m;
        clock = quiet = 0;
      }

      const k = Math.min(2.5, window.devicePixelRatio * zoomRef.current || 1);
      if (cv.width !== Math.round(width * k) || cv.height !== Math.round(height * k)) {
        cv.width = Math.round(width * k);
        cv.height = Math.round(height * k);
      }
      c.setTransform(k, 0, 0, k, 0, 0);
      draw(c, m, fx, aim, now / 1000, view);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [id, level, elite, width, height, round]);

  const chip = "btn flex h-8 items-center px-3 text-[15px] leading-none";

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border-2 border-ink transition-shadow ${
        elite
          ? "shadow-[0_0_0_2.5px_#f2b83b,0_0_22px_rgba(168,85,247,0.55),0_10px_24px_rgba(0,0,0,0.45)]"
          : "shadow-[0_0_0_2px_#b98a35,0_10px_24px_rgba(0,0,0,0.45)]"
      }`}
      style={{ width, height }}
    >
      <canvas
        ref={canvas}
        className="block cursor-pointer"
        style={{ width, height }}
        onClick={() => matchRef.current?.pending.push({ card: "gobRunner", lane: 0, t: 0.01 })}
        aria-label={`Arena latihan ${CARDS[id].name}. Klik untuk memanggil musuh.`}
      />
      <div className="pointer-events-none absolute left-2 top-2 rounded-md bg-black/55 px-2 py-0.5 text-[13px] text-[#fff1cc]">Ketuk arena untuk kirim musuh</div>
      {elite && (
        <div className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-[#f2b83b] bg-[linear-gradient(90deg,#6b21a8,#9333ea)] px-2 py-0.5 font-display text-[13px] font-extrabold leading-none text-[#fff3d1] shadow-md">
          ★ ELIT (+45%)
        </div>
      )}
      <div className="absolute right-2 top-2 flex gap-1.5">
        <button className={`${chip} ${slow ? "" : "btn-night"}`} aria-pressed={slow} onClick={() => setSlow(!slow)}>Lambat</button>
        <button className={`${chip} btn-night`} onClick={() => setRound(round + 1)}>Ulangi</button>
      </div>
    </div>
  );
}
