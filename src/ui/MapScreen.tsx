import { useEffect, useMemo, useState } from "react";
import { MAPART, MAPART_WIDE } from "../game/art-urls";
import { CARDS, CHAPTER_SIZE, KINDS, PLAYER_CARDS, UNLOCK_AT, HEROES, HERO_IDS, chapterInfo, chapterOf, getOpponent, type CardId, type LevelKind } from "../game/data";
import { upgradableCount, type Save } from "../game/save";
import { challengeFor } from "../game/meta";
import { sfx } from "../game/audio";
import { BAR, CardFace, Chest, CloseButton, Gold, Icon, IconButton, NavBar, Portrait, RAIL, type Tab } from "./bits";
import { useStage } from "./stage";

// Posisi 10 titik di area padang rumput terbuka (aman dari sungai, pohon, batu, dan kolam)
// Potret: koordinat dasar 450x800 (ikut diskalakan terhadap lebar & tinggi panggung)
const TALL_NODES: [number, number][] = [
  [155, 668], // 1: aman dari batu kiri bawah & nav bar
  [255, 615], // 2: aman dari batu & kolam kanan bawah
  [318, 528], // 3: aman di atas kolam
  [225, 488], // 4: padang rumput tengah
  [128, 438], // 5: aman di atas lengkungan batu kiri
  [142, 348], // 6: aman dari batu & pohon tengah kiri
  [252, 326], // 7: padang rumput tengah atas
  [335, 272], // 8: aman di bawah pohon kanan tengah
  [262, 205], // 9: padang rumput atas di bawah sungai
  [195, 155], // 10: bos di atas tengah kiri, aman dari header & sungai
];
// Lanskap: persen terhadap bidang peta di sebelah kanan rel navigasi
const WIDE_NODES: [number, number][] = [
  [29, 75], // 1: aman jauh di kanan batu kiri bawah
  [41, 70], // 2: naik halus
  [52, 58], // 3: padang rumput tengah
  [42, 46], // 4: kurva kiri tengah yang lega
  [36, 35], // 5: aman di kanan batu air terjun
  [47, 26], // 6: lengkung atas tengah
  [60, 29], // 7: atas kanan tengah
  [68, 43], // 8: turun halus ke kanan tengah
  [76, 56], // 9: kanan bawah, aman di atas kolam
  [84, 39], // 10: bos di padang rumput kanan atas
];

type BubbleSide = "top" | "bottom" | "left" | "right";

// Arah posisi balon hadiah (Unlock Pill) supaya rapi, di rumput terbuka, dan tidak menumpuk
const WIDE_BUBBLE_SIDE: BubbleSide[] = [
  "bottom", // 1
  "bottom", // 2
  "right",  // 3
  "left",   // 4
  "top",    // 5 (aman dari air terjun & node 4)
  "top",    // 6
  "top",    // 7
  "left",   // 8
  "right",  // 9
  "top",    // 10 (aman dari node 9 & potret bos)
];
const TALL_BUBBLE_SIDE: BubbleSide[] = [
  "right",  // 1
  "right",  // 2
  "top",    // 3
  "left",   // 4
  "right",  // 5
  "top",    // 6 (tidak terpotong tepi kiri)
  "bottom", // 7
  "left",   // 8 (tidak terpotong tepi kanan)
  "right",  // 9
  "left",   // 10
];

const BUBBLE_POS_CLASS: Record<BubbleSide, string> = {
  top: "bottom-full left-1/2 mb-2.5 -translate-x-1/2",
  bottom: "top-full left-1/2 mt-2.5 -translate-x-1/2",
  left: "right-full top-1/2 mr-2.5 -translate-y-1/2",
  right: "left-full top-1/2 ml-2.5 -translate-y-1/2",
};

const POINTER_POS_CLASS: Record<BubbleSide, string> = {
  top: "-bottom-[6px] left-1/2 -translate-x-1/2 rotate-45 border-b-[2.5px] border-r-[2.5px]",
  bottom: "-top-[6px] left-1/2 -translate-x-1/2 rotate-45 border-l-[2.5px] border-t-[2.5px]",
  left: "-right-[6px] top-1/2 -translate-y-1/2 rotate-45 border-r-[2.5px] border-t-[2.5px]",
  right: "-left-[6px] top-1/2 -translate-y-1/2 rotate-45 border-b-[2.5px] border-l-[2.5px]",
};

function UnlockBubble({
  card,
  hero,
  side,
  wide,
  onClick,
}: {
  card?: CardId;
  hero?: (typeof HERO_IDS)[number];
  side: BubbleSide;
  wide: boolean;
  onClick: () => void;
}) {
  const hasHero = Boolean(hero);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`absolute z-10 flex cursor-pointer flex-col gap-1 rounded-xl border-[2.5px] bg-[#fff6dc] px-1.5 py-1 text-left shadow-[0_4px_10px_rgba(30,18,6,0.45)] transition-transform hover:scale-105 ${
        hasHero
          ? "border-[#c78512] ring-2 ring-[#ffe17d]/80"
          : "border-[#b87b14] ring-1 ring-[#ffe696]/80"
      } ${BUBBLE_POS_CLASS[side]}`}
      aria-label={`Hadiah stage: ${[card ? CARDS[card].name : "", hero ? HEROES[hero].name : ""].filter(Boolean).join(" dan ")}`}
    >
      {/* Penunjuk arah balon menuju node stage */}
      <span
        aria-hidden
        className={`pointer-events-none absolute h-2.5 w-2.5 bg-[#fff6dc] ${
          hasHero ? "border-[#c78512]" : "border-[#b87b14]"
        } ${POINTER_POS_CLASS[side]}`}
      />

      {card && (
        <div className="relative flex items-center gap-1.5">
          <div className="shrink-0 drop-shadow-[0_1px_2px_rgba(20,12,6,0.35)]">
            <CardFace id={card} w={wide ? 28 : 22} />
          </div>
          <div className="flex min-w-0 flex-col leading-none">
            <span className={`font-bold uppercase tracking-wide text-[#8a5b14] ${wide ? "text-[9px]" : "text-[8px]"}`}>
              Kartu
            </span>
            <span className={`whitespace-nowrap font-display font-extrabold text-ink ${wide ? "text-[13px]" : "text-[10.5px]"}`}>
              {CARDS[card].name}
            </span>
          </div>
        </div>
      )}

      {card && hero && <div className="border-t border-dashed border-[#c9a15a]/70" />}

      {hero && (
        <div className="relative flex items-center gap-1.5">
          <div
            className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-[#b87b14] shadow-sm"
            style={{
              width: wide ? 30 : 24,
              height: wide ? 30 : 24,
              background: `radial-gradient(circle at 50% 35%, #fff7d6 0%, ${HEROES[hero].color} 100%)`,
            }}
          >
            <Portrait icon={HEROES[hero].face} size={wide ? 32 : 26} />
          </div>
          <div className="flex min-w-0 flex-col leading-none">
            <span className={`inline-flex items-center gap-0.5 font-bold uppercase tracking-wide text-[#7b2fbf] ${wide ? "text-[9px]" : "text-[8px]"}`}>
              <Icon name="crown" size={wide ? 10 : 9} /> Hero
            </span>
            <span className={`whitespace-nowrap font-display font-extrabold text-ink ${wide ? "text-[13px]" : "text-[10.5px]"}`}>
              {HEROES[hero].name}
            </span>
          </div>
        </div>
      )}
    </button>
  );
}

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
          const rewardCard = !done ? PLAYER_CARDS.find((c) => UNLOCK_AT[c] === level) : undefined;
          const rewardHero = !done ? HERO_IDS.find((x) => HEROES[x].unlock === level) : undefined;
          const icon = KIND_ICON[o.kind];
          const bubbleSide = wide ? WIDE_BUBBLE_SIDE[i] : TALL_BUBBLE_SIDE[i];
          const openStage = () => {
            sfx("click");
            setSel(level);
          };

          return (
            <div key={level} className={`absolute ${here ? "z-20" : rewardCard || rewardHero ? "z-10" : "z-0"}`} style={{ left: x, top: y, transform: "translate(-50%,-50%)" }}>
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
                onClick={openStage}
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

              {(rewardCard || rewardHero) && (
                <UnlockBubble
                  card={rewardCard}
                  hero={rewardHero}
                  side={here && bubbleSide === "top" ? "left" : bubbleSide}
                  wide={wide}
                  onClick={openStage}
                />
              )}

              {o.kind === "boss" && !done && (
                <div className="pointer-events-none absolute -left-14 -top-4 drop-shadow-[0_4px_5px_rgba(20,10,6,0.65)]">
                  <Portrait icon={o.face} size={wide ? 72 : 62} />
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
            {challengeFor(sel) && (
              <div className={`mt-1.5 rounded-xl border-2 border-ink px-2 py-1 text-[13px] ${save.challenges.includes(sel) ? "bg-[#b9d99a]" : "bg-[#ffe9a8]"}`}>
                <b>★ Tantangan:</b> {challengeFor(sel)!.text}
                <b>{save.challenges.includes(sel) ? " · selesai" : ` · +${challengeFor(sel)!.gold} emas`}</b>
              </div>
            )}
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
