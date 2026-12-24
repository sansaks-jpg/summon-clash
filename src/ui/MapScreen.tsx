import { useState } from "react";
import { MAPART } from "../game/art-urls";
import { CARDS, CHAPTER_SIZE, KINDS, PLAYER_CARDS, UNLOCK_AT, HEROES, HERO_IDS, chapterInfo, chapterOf, getOpponent, type LevelKind } from "../game/data";
import { upgradableCount, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { BottomNav, CardFace, Chest, Gold, Icon, Portrait, type Tab } from "./bits";

// posisi 10 titik pada jalur berkelok (dari bawah ke atas)
const NODES: [number, number][] = [[110, 640], [235, 610], [345, 555], [270, 488], [145, 455], [95, 382], [200, 330], [325, 310], [330, 228], [215, 170]];
const KIND_ICON: Record<LevelKind, "sword" | "coin" | "crown" | "up" | null> = { normal: null, rush: "up", bounty: "coin", elite: "crown", boss: "crown" };

export default function MapScreen({ save, onPlay, onTab }: { save: Save; onPlay: (level: number) => void; onTab: (t: Tab) => void }) {
  const current = chapterOf(save.level);
  const [chapter, setChapter] = useState(current);
  const [sel, setSel] = useState<number | null>(null);
  const first = (chapter - 1) * CHAPTER_SIZE + 1;
  const info = chapterInfo(chapter);
  const opp = sel !== null ? getOpponent(sel) : null;
  const card = sel !== null ? PLAYER_CARDS.find((c) => UNLOCK_AT[c] === sel) : undefined;
  const hero = sel !== null ? HERO_IDS.find((h) => HEROES[h].unlock === sel) : undefined;
  const move = (d: number) => {
    sfx("click");
    setSel(null);
    setChapter((c) => c + d);
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <img src={MAPART} alt="" className="absolute inset-0 h-full w-full object-cover" />
      {info.tint && <div className="absolute inset-0" style={{ background: info.tint }} />}

      <header className="relative flex items-center gap-2 p-2.5">
        <button onClick={() => move(-1)} disabled={chapter <= 1} aria-label="Bab sebelumnya" className="btn btn-blue flex h-11 w-11 items-center justify-center">
          <Icon name="left" />
        </button>
        <div className="panel flex-1 !rounded-xl py-0.5 text-center font-display leading-tight">
          <div className="text-[12px] text-blood">BAB {chapter}</div>
          <div className="text-xl">{info.name}</div>
        </div>
        <button onClick={() => move(1)} disabled={chapter > current} aria-label="Bab berikutnya" className="btn btn-blue flex h-11 w-11 items-center justify-center">
          <Icon name="right" />
        </button>
      </header>
      <div className="absolute right-2.5 top-[74px]">
        <Gold value={save.gold} />
      </div>

      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 450 800">
        <polyline points={NODES.map((n) => n.join(",")).join(" ")} fill="none" stroke="#5a3a1e" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={NODES.map((n) => n.join(",")).join(" ")} fill="none" stroke="#f0d393" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={NODES.map((n) => n.join(",")).join(" ")} fill="none" stroke="#a57a42" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
      </svg>

      {NODES.map(([x, y], i) => {
        const level = first + i;
        const o = getOpponent(level);
        const done = level < save.level;
        const here = level === save.level;
        const stars = save.stars[level] ?? (done ? 1 : 0);
        const big = o.kind === "boss" || o.kind === "elite";
        const size = o.kind === "boss" ? 78 : big ? 64 : 54;
        const reward = !done && PLAYER_CARDS.find((c) => UNLOCK_AT[c] === level);
        const icon = KIND_ICON[o.kind];
        return (
          <div key={level} className="absolute" style={{ left: x, top: y, transform: "translate(-50%,-50%)" }}>
            {here && (
              <div className="pointer-events-none absolute -top-[52px] left-1/2 -translate-x-1/2 drop-shadow-[0_4px_4px_rgba(42,26,16,0.65)]">
                <Portrait icon={HEROES[save.hero].face} size={58} />
              </div>
            )}
            <button
              onClick={() => {
                sfx("click");
                setSel(level);
              }}
              aria-label={`Babak ${level}`}
              className={`btn relative flex items-center justify-center !rounded-full !p-0 ${here ? "ring-4 ring-gold" : ""}`}
              style={{
                width: size,
                height: size,
                background: done ? "#f7ba2f" : here ? KINDS[o.kind].color : "#8b8598",
              }}
            >
              <span className="outline-text font-display" style={{ fontSize: size * 0.4 }}>
                {level}
              </span>
              {icon && (
                <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-parch-light">
                  <Icon name={icon} size={17} />
                </span>
              )}
            </button>
            {done && (
              <div className="pointer-events-none absolute -bottom-4 left-1/2 flex -translate-x-1/2">
                {[0, 1, 2].map((k) => (
                  <Icon key={k} name="star" size={18} className={k < stars ? "" : "opacity-50 grayscale"} />
                ))}
              </div>
            )}
            {reward && (
              <div className="pointer-events-none absolute -bottom-6 -right-7 rotate-6">
                <CardFace id={reward} w={32} />
              </div>
            )}
            {o.kind === "boss" && !done && (
              <div className="pointer-events-none absolute -left-14 -top-3">
                <Portrait icon="boss" size={66} />
              </div>
            )}
          </div>
        );
      })}

      {sel !== null && opp && (
        <div className="absolute inset-0 z-[5] flex items-end bg-ink/45 pb-[66px]" onClick={() => setSel(null)}>
          <div className="panel rise m-2.5 w-full p-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Babak {sel}</h3>
              <span className="rounded-lg border-2 border-ink px-2 font-display text-white" style={{ background: KINDS[opp.kind].color }}>
                {KINDS[opp.kind].name}
              </span>
            </div>
            <p className="text-[13px] leading-snug">{KINDS[opp.kind].desc}{opp.modifier.id !== "none" && ` ${opp.modifier.name}: ${opp.modifier.desc}`}</p>
            <div className="mt-2 flex gap-2.5">
              <div className="flex h-[78px] w-[78px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-[3px] border-ink bg-[#d9715f]">
                <Portrait icon={opp.face} size={84} />
              </div>
              <div className="min-w-0 text-[13px] leading-snug">
                <div className="font-display text-base text-blood">{opp.name}, {opp.title}</div>
                <p>{opp.tip}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-xl border-2 border-ink bg-parch-light px-2 py-1.5 text-[13px]">
              <span className="font-display text-base">Hadiah:</span>
              {sel < save.level ? (
                <span>Emas (ulang untuk melengkapi bintang)</span>
              ) : (
                <>
                  <span className="flex items-center gap-1"><Icon name="cards" size={22} /> Pilih kartu</span>
                  {card && <span className="flex items-center gap-1"><CardFace id={card} w={28} /> <b>{CARDS[card].name}</b></span>}
                  {hero && <span><b>Hero {HEROES[hero].name}</b></span>}
                  {opp.kind === "boss" && <Chest tier="magic" size={34} />}
                </>
              )}
            </div>
            <button disabled={sel > save.level} onClick={() => onPlay(sel)} className="btn btn-green mt-3 w-full py-2 text-2xl">
              {sel > save.level ? `Selesaikan babak ${save.level} dulu` : sel < save.level ? "Main ulang" : "TEMPUR"}
            </button>
          </div>
        </div>
      )}

      <BottomNav tab="map" onTab={onTab} badge={upgradableCount(save)} />
    </div>
  );
}
