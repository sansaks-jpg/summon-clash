import { useEffect, useMemo, useState } from "react";
import { MAPART, MAPART_WIDE } from "../game/art-urls";
import { CARDS, CHAPTER_SIZE, KINDS, PLAYER_CARDS, UNLOCK_AT, HEROES, HERO_IDS, chapterInfo, chapterOf, getOpponent, type CardId, type LevelKind } from "../game/data";
import { upgradableCount, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { BAR, CardFace, Chest, CloseButton, Gold, Icon, IconButton, NavBar, Portrait, RAIL, type Tab } from "./bits";
import { useStage } from "./stage";

// Posisi 10 titik di area padang rumput terbuka (aman dari sungai, pohon, dan kolam)
// Potret: koordinat dasar 450x800 (ikut diskalakan terhadap lebar & tinggi panggung)
const TALL_NODES: [number, number][] = [
  [120, 650],
  [235, 610],
  [318, 535],
  [225, 480],
  [118, 430],
  [130, 342],
  [245, 328],
  [336, 286],
  [298, 200],
  [196, 152],
];
// Lanskap: persen terhadap bidang peta di sebelah kanan rel navigasi
const WIDE_NODES: [number, number][] = [
  [20, 78],
  [32, 72],
  [44, 62],
  [35, 49],
  [24, 42],
  [35, 29],
  [50, 34],
  [63, 49],
  [73, 37],
  [81, 25],
];

// Arah posisi kartu hadiah mini supaya tidak menumpuk di atas jalur/node lain
const WIDE_REWARD_POS = [
  "-right-9 bottom-0", "-right-9 -bottom-2", "-right-9 -bottom-2",
  "-left-9 -bottom-2", "-left-9 -bottom-2", "-top-10 right-0",
  "-right-9 -bottom-2", "-right-9 -bottom-2", "-right-9 -bottom-2",
  "-right-10 -bottom-2",
];
const TALL_REWARD_POS = [
  "-right-9 bottom-0", "-right-9 -bottom-3", "-right-8 -top-6",
  "-left-9 -bottom-3", "-left-8 -bottom-3", "-left-8 -top-6",
  "-right-9 -bottom-3", "-right-8 -bottom-3", "-right-8 -top-5",
  "-right-10 -top-1",
];

const KIND_ICON: Record<LevelKind, "sword" | "coin" | "crown" | "up" | null> = {
  normal: null,
  rush: "up",
  bounty: "coin",
  elite: "crown",
  boss: "crown",
};

/** Konversi deret titik menjadi jalur kurva halus (Catmull-Rom -> Cubic Bezier). */
function smoothPath(pts: [number, number][]): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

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
  const nodes: [number, number][] = useMemo(
    () =>
      wide
        ? WIDE_NODES.map(([px, py]) => [(px / 100) * areaW, (py / 100) * areaH])
        : TALL_NODES.map(([px, py]) => [(px / 450) * areaW, (py / 800) * areaH]),
    [wide, areaW, areaH],
  );

  // Total bintang yang didapat di bab ini
  const chapterStars = useMemo(() => {
    let total = 0;
    for (let i = 0; i < CHAPTER_SIZE; i++) {
      const lv = first + i;
      total += save.stars[lv] ?? (lv < save.level ? 1 : 0);
    }
    return total;
  }, [first, save.stars, save.level]);

  // Indeks node terakhir yang sudah terbuka untuk pewarnaan jalur progres
  const unlockedIdx = Math.max(0, Math.min(CHAPTER_SIZE - 1, save.level - first));
  const fullRoad = useMemo(() => smoothPath(nodes), [nodes]);
  const doneRoad = useMemo(() => (unlockedIdx > 0 ? smoothPath(nodes.slice(0, unlockedIdx + 1)) : ""), [nodes, unlockedIdx]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <img src={wide ? MAPART_WIDE : MAPART} alt="" className="absolute inset-0 h-full w-full object-cover" />
      {info.tint && <div className="absolute inset-0" style={{ background: info.tint }} />}

      <div className="absolute top-0" style={{ left: wide ? RAIL : 0, width: areaW, height: areaH }}>
        <header className="relative z-10 flex items-center gap-2 p-2.5">
          <button onClick={() => move(-1)} disabled={chapter <= 1} aria-label="Bab sebelumnya" className="btn btn-blue flex h-11 w-11 shrink-0 items-center justify-center">
            <Icon name="left" />
          </button>
          <div className={`panel !rounded-xl py-0.5 text-center font-display font-extrabold leading-tight ${wide ? "min-w-[250px] px-5" : "min-w-0 flex-1 px-2"}`}>
            <div className="flex items-center justify-center gap-2 text-[12px] text-blood">
              <span>Bab {chapter}</span>
              <span className="inline-flex items-center gap-0.5 text-[#8a5b14]">
                <Icon name="star" size={12} /> {chapterStars}/{CHAPTER_SIZE * 3}
              </span>
            </div>
            <div className={`truncate ${wide ? "text-2xl" : "text-xl"}`}>{info.name}</div>
          </div>
          <button onClick={() => move(1)} disabled={chapter > current} aria-label="Bab berikutnya" className="btn btn-blue flex h-11 w-11 shrink-0 items-center justify-center">
            <Icon name="right" />
          </button>
          <div className={`flex shrink-0 gap-2 ${wide ? "ml-auto" : ""}`}>
            {wide && <Gold value={save.gold} />}
            <IconButton name="help" label="Penjelasan stage" onClick={onHelp} />
          </div>
        </header>

        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${areaW} ${areaH}`}>
          {/* Bayangan lembut di rumput */}
          <path d={fullRoad} fill="none" stroke="rgba(42,26,16,0.28)" strokeWidth={wide ? 30 : 24} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 4)" />
          {/* Tepi jalan */}
          <path d={fullRoad} fill="none" stroke="#5a3a1e" strokeWidth={wide ? 26 : 20} strokeLinecap="round" strokeLinejoin="round" />
          {/* Jalan belum terbuka */}
          <path d={fullRoad} fill="none" stroke="#ead19c" strokeWidth={wide ? 17 : 13} strokeLinecap="round" strokeLinejoin="round" />
          {/* Jalur progres aktif */}
          {doneRoad && <path d={doneRoad} fill="none" stroke="#f7be3d" strokeWidth={wide ? 17 : 13} strokeLinecap="round" strokeLinejoin="round" />}
          {/* Garis putus-putus tengah */}
          <path d={fullRoad} fill="none" stroke="#9e7139" strokeWidth={wide ? 3.5 : 2.5} strokeDasharray="3 13" strokeLinecap="round" />
        </svg>

        {nodes.map(([x, y], i) => {
          const level = first + i;
          const o = getOpponent(level);
          const done = level < save.level;
          const here = level === save.level;
          const locked = level > save.level;
          const stars = save.stars[level] ?? (done ? 1 : 0);
          const big = o.kind === "boss" || o.kind === "elite";
          const scale = wide ? 1.14 : 1;
          const size = Math.round((o.kind === "boss" ? 74 : big ? 62 : 52) * scale);
          const reward = !done && PLAYER_CARDS.find((c) => UNLOCK_AT[c] === level);
          const icon = KIND_ICON[o.kind];
          const rewardPos = wide ? WIDE_REWARD_POS[i] : TALL_REWARD_POS[i];

          return (
            <div key={level} className={`absolute ${here ? "z-10" : "z-0"}`} style={{ left: x, top: y, transform: "translate(-50%,-50%)" }}>
              {/* Cahaya berdenyut lembut pada stage aktif */}
              {here && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-[-10px] animate-ping rounded-full bg-gold/45"
                  style={{ animationDuration: "2.2s" }}
                />
              )}

              {here && (
                <div className="bob pointer-events-none absolute -top-[52px] left-1/2 -translate-x-1/2 drop-shadow-[0_4px_5px_rgba(42,26,16,0.65)]">
                  <Portrait icon={HEROES[save.hero].face} size={wide ? 64 : 54} />
                </div>
              )}

              <button
                onClick={() => {
                  sfx("click");
                  setSel(level);
                }}
                aria-label={`Stage ${level}`}
                className={`btn relative flex items-center justify-center !rounded-full !p-0 transition-transform hover:scale-105 ${
                  here ? "ring-4 ring-gold shadow-[0_6px_16px_rgba(255,210,63,0.55)]" : locked ? "opacity-90" : "shadow-[0_5px_10px_rgba(30,20,10,0.45)]"
                }`}
                style={{
                  width: size,
                  height: size,
                  background: done
                    ? "linear-gradient(180deg,#ffd85e 0%,#e59f1f 100%)"
                    : here
                      ? KINDS[o.kind].color
                      : "linear-gradient(180deg,#a6a0b5 0%,#777185 100%)",
                }}
              >
                <span className="outline-text num" style={{ fontSize: size * 0.42 }}>
                  {level}
                </span>
                {icon && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink bg-parch-light shadow-sm">
                    <Icon name={icon} size={15} />
                  </span>
                )}
                {locked && !icon && (
                  <span className="absolute -bottom-1.5 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full border border-ink bg-[#3b3746]">
                    <Icon name="lock" size={10} />
                  </span>
                )}
              </button>

              {done && (
                <div className="pointer-events-none absolute -bottom-4 left-1/2 flex -translate-x-1/2 drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">
                  {[0, 1, 2].map((k) => (
                    <Icon key={k} name="star" size={17} className={k < stars ? "" : "opacity-45 grayscale"} />
                  ))}
                </div>
              )}

              {reward && (
                <div className={`pointer-events-none absolute rotate-6 drop-shadow-[0_3px_4px_rgba(20,12,6,0.55)] ${rewardPos}`}>
                  <CardFace id={reward} w={wide ? 32 : 28} />
                </div>
              )}

              {o.kind === "boss" && !done && (
                <div className="pointer-events-none absolute -left-14 -top-4 drop-shadow-[0_4px_5px_rgba(20,10,6,0.65)]">
                  <Portrait icon="boss" size={wide ? 72 : 62} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {sel !== null && opp && (
        <div
          className={`absolute inset-0 z-20 flex bg-ink/45 ${wide ? "items-center justify-center p-6" : "items-end"}`}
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
            <p className="text-[13px] leading-snug">
              {KINDS[opp.kind].desc}
              {opp.modifier.id !== "none" && ` ${opp.modifier.name}: ${opp.modifier.desc}`}
            </p>
            <div className="mt-2 flex gap-2.5">
              <div className="flex h-[78px] w-[78px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-[3px] border-ink bg-[#d9715f]">
                <Portrait icon={opp.face} size={84} />
              </div>
              <div className="min-w-0 text-[13px] leading-snug">
                <div className="font-display text-lg font-extrabold text-blood">
                  {opp.name}, {opp.title}
                </div>
                <p>{opp.tip}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-xl border-2 border-ink bg-parch-light px-2 py-1.5 text-[13px]">
              <span className="font-display text-base font-extrabold">Hadiah:</span>
              {sel < save.level ? (
                <span>Emas dan bintang yang belum didapat</span>
              ) : (
                <>
                  <span className="flex items-center gap-1">
                    <Icon name="cards" size={22} /> Pilih kartu
                  </span>
                  {card && (
                    <button onClick={() => onTab("cards", card)} className="flex items-center gap-1 text-left">
                      <CardFace id={card} w={28} /> <b className="underline decoration-dotted">{CARDS[card].name}</b>
                    </button>
                  )}
                  {hero && (
                    <span>
                      <b>Hero {HEROES[hero].name}</b>
                    </span>
                  )}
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
