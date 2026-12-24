import { useEffect, useState } from "react";
import { MAPART, MAPART_WIDE } from "../game/art-urls";
import { CARDS, CHAPTER_SIZE, KINDS, PLAYER_CARDS, UNLOCK_AT, HEROES, HERO_IDS, chapterInfo, chapterOf, getOpponent, type CardId, type LevelKind } from "../game/data";
import { upgradableCount, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { BAR, CardFace, Chest, CloseButton, Gold, Icon, IconButton, NavBar, Portrait, RAIL, type Tab } from "./bits";
import { useStage } from "./stage";

// posisi 10 titik pada jalur berkelok (potret: piksel 450x800, lanskap: persen bidang peta)
const TALL_NODES: [number, number][] = [[110, 640], [235, 610], [345, 555], [270, 488], [145, 455], [95, 382], [200, 330], [325, 310], [330, 228], [215, 170]];
const WIDE_NODES: [number, number][] = [[11, 82], [23, 76], [36, 68], [30, 52], [17, 42], [28, 28], [46, 36], [62, 54], [74, 38], [86, 26]];
const KIND_ICON: Record<LevelKind, "sword" | "coin" | "crown" | "up" | null> = { normal: null, rush: "up", bounty: "coin", elite: "crown", boss: "crown" };

export default function MapScreen({ save, onPlay, onTab, onHelp }: { save: Save; onPlay: (level: number) => void; onTab: (t: Tab, focus?: CardId) => void; onHelp: () => void }) {
  const { w, h, wide } = useStage();
  const current = chapterOf(save.level);
  const [chapter, setChapter] = useState(current);
  const [sel, setSel] = useState<number | null>(null);
  const first = (chapter - 1) * CHAPTER_SIZE + 1;
  const info = chapterInfo(chapter);
  const opp = sel !== null ? getOpponent(sel) : null;
  const card = sel !== null ? PLAYER_CARDS.find((c) => UNLOCK_AT[c] === sel) : undefined;
  const hero = sel !== null ? HERO_IDS.find((x) => HEROES[x].unlock === sel) : undefined;
  const move = (d: number) => {
    sfx("click");
    setSel(null);
    setChapter((c) => c + d);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && setSel(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const areaW = wide ? w - RAIL : w;
  const areaH = h;
  const nodes: [number, number][] = wide
    ? WIDE_NODES.map(([px, py]) => [(px / 100) * areaW, (py / 100) * areaH])
    : TALL_NODES.map(([px, py]) => [px, (py / 800) * areaH]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <img src={wide ? MAPART_WIDE : MAPART} alt="" className="absolute inset-0 h-full w-full object-cover" />
      {info.tint && <div className="absolute inset-0" style={{ background: info.tint }} />}

      <div className="absolute top-0" style={{ left: wide ? RAIL : 0, width: areaW, height: areaH }}>
        <header className="relative z-10 flex items-center gap-2 p-2.5">
          <button onClick={() => move(-1)} disabled={chapter <= 1} aria-label="Bab sebelumnya" className="btn btn-blue flex h-11 w-11 items-center justify-center">
            <Icon name="left" />
          </button>
          <div className={`panel !rounded-xl py-0.5 text-center font-display font-extrabold leading-tight ${wide ? "min-w-[240px] px-5" : "flex-1"}`}>
            <div className="text-[12px] text-blood">Bab {chapter}</div>
            <div className={wide ? "text-2xl" : "text-xl"}>{info.name}</div>
          </div>
          <button onClick={() => move(1)} disabled={chapter > current} aria-label="Bab berikutnya" className="btn btn-blue flex h-11 w-11 items-center justify-center">
            <Icon name="right" />
          </button>
          <div className={`flex gap-2 ${wide ? "ml-auto" : ""}`}>
            {wide && <Gold value={save.gold} />}
            <IconButton name="help" label="Penjelasan stage" onClick={onHelp} />
          </div>
        </header>

        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${areaW} ${areaH}`}>
          <polyline points={nodes.map((n) => n.join(",")).join(" ")} fill="none" stroke="#5a3a1e" strokeWidth={wide ? 24 : 20} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={nodes.map((n) => n.join(",")).join(" ")} fill="none" stroke="#f0d393" strokeWidth={wide ? 16 : 13} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={nodes.map((n) => n.join(",")).join(" ")} fill="none" stroke="#a57a42" strokeWidth={wide ? 4 : 3} strokeDasharray="2 12" strokeLinecap="round" />
        </svg>

        {nodes.map(([x, y], i) => {
          const level = first + i;
          const o = getOpponent(level);
          const done = level < save.level;
          const here = level === save.level;
          const stars = save.stars[level] ?? (done ? 1 : 0);
          const big = o.kind === "boss" || o.kind === "elite";
          const scale = wide ? 1.15 : 1;
          const size = Math.round((o.kind === "boss" ? 78 : big ? 64 : 54) * scale);
          const reward = !done && PLAYER_CARDS.find((c) => UNLOCK_AT[c] === level);
          const icon = KIND_ICON[o.kind];
          return (
            <div key={level} className="absolute" style={{ left: x, top: y, transform: "translate(-50%,-50%)" }}>
              {here && (
                <div className="pointer-events-none absolute -top-[52px] left-1/2 -translate-x-1/2 drop-shadow-[0_4px_4px_rgba(42,26,16,0.65)]">
                  <Portrait icon={HEROES[save.hero].face} size={wide ? 66 : 58} />
                </div>
              )}
              <button
                onClick={() => {
                  sfx("click");
                  setSel(level);
                }}
                aria-label={`Stage ${level}`}
                className={`btn relative flex items-center justify-center !rounded-full !p-0 ${here ? "ring-4 ring-gold" : ""}`}
                style={{
                  width: size,
                  height: size,
                  background: done ? "#f7ba2f" : here ? KINDS[o.kind].color : "#8b8598",
                }}
              >
                <span className="outline-text num" style={{ fontSize: size * 0.42 }}>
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
                  <CardFace id={reward} w={wide ? 36 : 32} />
                </div>
              )}
              {o.kind === "boss" && !done && (
                <div className="pointer-events-none absolute -left-14 -top-3">
                  <Portrait icon="boss" size={wide ? 76 : 66} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {sel !== null && opp && (
        <div
          className={`absolute inset-0 z-10 flex bg-ink/45 ${wide ? "items-center justify-center p-6" : "items-end"}`}
          style={!wide ? { paddingBottom: BAR } : { paddingLeft: RAIL }}
          onClick={() => setSel(null)}
        >
          <div className={`panel rise relative m-2.5 w-full p-3.5 ${wide ? "max-w-[440px]" : ""}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 pr-10">
              <CloseButton onClick={() => setSel(null)} />
              <h3 className="font-display text-2xl font-extrabold">Stage {sel}</h3>
              <span className="rounded-lg border-2 border-ink px-2 font-display font-bold text-white" style={{ background: KINDS[opp.kind].color }}>
                {KINDS[opp.kind].name}
              </span>
            </div>
            <p className="text-[13px] leading-snug">{KINDS[opp.kind].desc}{opp.modifier.id !== "none" && ` ${opp.modifier.name}: ${opp.modifier.desc}`}</p>
            <div className="mt-2 flex gap-2.5">
              <div className="flex h-[78px] w-[78px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-[3px] border-ink bg-[#d9715f]">
                <Portrait icon={opp.face} size={84} />
              </div>
              <div className="min-w-0 text-[13px] leading-snug">
                <div className="font-display text-lg font-extrabold text-blood">{opp.name}, {opp.title}</div>
                <p>{opp.tip}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-xl border-2 border-ink bg-parch-light px-2 py-1.5 text-[13px]">
              <span className="font-display text-base font-extrabold">Hadiah:</span>
              {sel < save.level ? (
                <span>Emas dan bintang yang belum didapat</span>
              ) : (
                <>
                  <span className="flex items-center gap-1"><Icon name="cards" size={22} /> Pilih kartu</span>
                  {card && (
                    <button onClick={() => onTab("cards", card)} className="flex items-center gap-1 text-left">
                      <CardFace id={card} w={28} /> <b className="underline decoration-dotted">{CARDS[card].name}</b>
                    </button>
                  )}
                  {hero && <span><b>Hero {HEROES[hero].name}</b></span>}
                  {opp.kind === "boss" && <Chest tier="magic" size={34} />}
                </>
              )}
            </div>
            <button disabled={sel > save.level} onClick={() => onPlay(sel)} className="btn btn-green shine mt-3 w-full py-2 text-2xl">
              {sel > save.level ? `Selesaikan stage ${save.level} dulu` : sel < save.level ? "Main ulang" : "Main"}
            </button>
          </div>
        </div>
      )}

      <NavBar tab="map" onTab={onTab} badge={upgradableCount(save)} />
    </div>
  );
}
