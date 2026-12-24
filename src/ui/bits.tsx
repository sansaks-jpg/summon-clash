import type { ReactNode } from "react";
import { FX_FREEZE, FX_METEOR, SHEETS, UI_CHESTS, UI_FRAMES, UI_ICONS } from "../game/assets";
import { CARDS, MAX_CARD_LEVEL, RARITY, copiesNeeded, rarityOf, type CardId, type Sprite } from "../game/data";

const ICONS = {
  star: <path d="M12 2l3 6.500 7 .8-5.200 4.800 1.500 7L12 17.500 5.700 21l1.500-7L2 9.300l7-.8z" fill="#ffd23f" />,
  cards: <><rect x="3" y="5" width="11" height="16" rx="2" fill="#7cc4ff" transform="rotate(-10 8 13)" /><rect x="10" y="4" width="11" height="16" rx="2" fill="#f7ba2f" transform="rotate(8 15 12)" /></>,
  map: <><path d="M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3z" fill="#9fd86a" /><path d="M8 3v15M16 6v15" fill="none" /></>,
  up: <path d="M12 2l9 10h-5v10H8V12H3z" fill="#7be05a" />,
  left: <path d="M16 3L6 12l10 9z" fill="#fff" />,
  right: <path d="M8 3l10 9-10 9z" fill="#fff" />,
  coin: <><circle cx="12" cy="12" r="9.5" fill="#f7ba2f" /><circle cx="12" cy="12" r="5" fill="#ffdc72" /></>,
  gem: <><path d="M7 3h10l5 6-10 13L2 9z" fill="#2fd0dc" /><path d="M2 9h20M8 9l4 12 4-12-2-6M10 3L8 9" fill="none" strokeWidth="1" /></>,
  crown: <path d="M3 19l-1-12 6 5 4-8 4 8 6-5-1 12z" fill="#f7ba2f" />,
  cup: <path d="M7 3h10v2h4c0 5-2 7-4.500 7.500-.8 1.500-2 2.300-3 2.600V18h3v3H7.500v-3h3v-2.900c-1-.3-2.200-1.100-3-2.600C5 12 3 10 3 5h4z" fill="#f7ba2f" />,
  lock: <><path d="M7 11V8a5 5 0 0110 0v3h-2.500V8a2.500 2.500 0 00-5 0v3z" fill="#d8cfbd" /><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="#f7ba2f" /></>,
  pause: <><rect x="6" y="4" width="4.5" height="16" rx="1.5" fill="#2a1a10" /><rect x="13.5" y="4" width="4.5" height="16" rx="1.5" fill="#2a1a10" /></>,
  sword: <path d="M21 3v5l-9 9 2 2-2 2-3-3-3 3-3-3 3-3-3-3 2-2 2 2 9-9z" fill="#e8edf2" />,
  shield: <path d="M12 2l9 3.500V11c0 6-4 9.500-9 11.500C7 20.500 3 17 3 11V5.500z" fill="#e8edf2" />,
  note: <path d="M9 4l11-2v14a3.500 3 0 11-2.500-2.900V7l-6 1.100V18a3.500 3 0 11-2.500-2.900z" fill="#2a1a10" />,
  speaker: <><path d="M3 9h4l6-5v16l-6-5H3z" fill="#2a1a10" /><path d="M16 8c2 2 2 6 0 8M18.500 5c4 4 4 10 0 14" stroke="#2a1a10" strokeWidth="2" fill="none" /></>,
};

export function Icon({ name, size = 20, className = "" }: { name: keyof typeof ICONS; size?: number; className?: string }) {
  const src = UI_ICONS[name];
  if (src) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        className={`inline-block shrink-0 object-contain select-none ${className}`}
        draggable={false}
        aria-hidden
      />
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`inline-block shrink-0 ${className}`} stroke="#2a1a10" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
      {ICONS[name]}
    </svg>
  );
}

export function Portrait({ icon, size }: { icon: Sprite | "meteor" | "freeze"; size: number }) {
  if (icon === "meteor") {
    if (FX_METEOR) {
      return <img src={FX_METEOR} alt="" width={size} height={size} className="object-contain" draggable={false} />;
    }
    return (
      <svg viewBox="0 0 64 64" width={size} height={size} stroke="#2a1a10" strokeWidth="3" strokeLinejoin="round" aria-hidden>
        <path d="M58 4C44 8 34 12 24 24l6 1-12 8c-8 6-10 16-4 22s18 6 23-3l6-11 1 6C54 34 56 20 58 4z" fill="#ff8126" />
        <circle cx="26" cy="43" r="12" fill="#7a4630" />
        <circle cx="22" cy="40" r="3" fill="#ffd25a" stroke="none" />
        <circle cx="30" cy="47" r="4" fill="#ffd25a" stroke="none" />
      </svg>
    );
  }
  if (icon === "freeze") {
    if (FX_FREEZE) {
      return <img src={FX_FREEZE} alt="" width={size} height={size} className="object-contain" draggable={false} />;
    }
    return (
      <svg viewBox="0 0 64 64" width={size} height={size} strokeLinecap="round" fill="none" aria-hidden>
        {[["#2a1a10", 10], ["#8fe3ff", 4.5]].map(([c, w]) => (
          <path key={c} stroke={c as string} strokeWidth={w as number} d="M32 7v50M10 19.500l44 25M54 19.500l-44 25M24 11l8 7 8-7M24 53l8-7 8 7M9 30l10-4-1-11M55 34l-10 4 1 11M9 34l10 4-1 11M55 30l-10-4 1-11" />
        ))}
      </svg>
    );
  }
  return (
    <div
      aria-hidden
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${SHEETS[icon]})`,
        backgroundSize: "400% 200%",
        backgroundPosition: "0 0",
      }}
    />
  );
}

export function CardFace({ id, w = 80, level, dim, locked, elite }: { id: CardId; w?: number; level?: number; dim?: boolean; locked?: boolean; elite?: boolean }) {
  const c = CARDS[id];
  const rarity = rarityOf(id);
  const r = RARITY[rarity];
  const frameSrc = elite ? UI_FRAMES.elite : UI_FRAMES[rarity];

  if (frameSrc) {
    const h = w * 1.32;
    return (
      <div
        className="relative shrink-0 select-none"
        style={{
          width: w,
          height: h,
          filter: dim || locked ? "grayscale(.85) brightness(.75)" : undefined,
        }}
      >
        <img
          src={frameSrc}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-fill"
          draggable={false}
          aria-hidden
        />
        <div className="absolute inset-x-0 flex justify-center" style={{ top: h * 0.14 }}>
          {id === "trio" ? (
            <div className="relative" style={{ width: w * 0.78, height: w * 0.74 }}>
              {[[0, 0], [0.36, 0.02], [0.18, 0.24]].map(([x, y]) => (
                <div key={x} className="absolute" style={{ left: x * w, top: y * w }}>
                  <Portrait icon="cat" size={w * 0.48} />
                </div>
              ))}
            </div>
          ) : (
            <Portrait icon={c.icon} size={w * 0.76} />
          )}
        </div>
        {w >= 58 && (
          <div
            className="absolute truncate text-center font-display leading-none text-ink"
            style={{
              left: w * 0.13,
              right: w * 0.13,
              bottom: h * 0.088,
              fontSize: Math.max(9, w * 0.125),
            }}
          >
            {c.name}
          </div>
        )}
        <div
          className="absolute flex items-center justify-center rounded-full border-2 border-ink bg-crystal font-display text-white shadow-[0_2px_0_#2a1a10]"
          style={{
            left: -w * 0.03,
            top: -w * 0.02,
            width: w * 0.31,
            height: w * 0.31,
            fontSize: w * 0.19,
          }}
        >
          {c.cost}
        </div>
        {level !== undefined && !locked && (
          <div
            className="absolute rounded-md border-2 border-ink bg-gold px-1 font-display leading-tight text-ink shadow-[0_1px_0_#2a1a10]"
            style={{
              right: w * 0.06,
              top: h * 0.075,
              fontSize: Math.max(9, w * 0.125),
            }}
          >
            {level}
          </div>
        )}
        {locked && (
          <div className="absolute inset-0 flex items-center justify-center pb-2">
            <Icon name="lock" size={w * 0.44} />
          </div>
        )}
      </div>
    );
  }

  const legend = rarity === "legend";
  return (
    <div
      className={`relative shrink-0 overflow-hidden border-[3px] border-ink ${elite ? "elite-frame" : ""}`}
      style={{
        width: w,
        height: w * 1.28,
        borderRadius: Math.max(8, w * 0.14),
        background: legend ? "radial-gradient(circle at 50% 35%, #fff2b2, #e49b24)" : `radial-gradient(circle at 50% 35%, ${r.light}, ${r.color})`,
        boxShadow: `inset 0 0 0 ${Math.max(2, w * 0.04)}px ${elite ? "#ffd23f" : r.color}`,
        filter: dim || locked ? "grayscale(.85) brightness(.75)" : undefined,
      }}
    >
      <div className="absolute inset-x-0 top-0 flex justify-center" style={{ marginTop: w * 0.05 }}>
        {id === "trio" ? (
          <div className="relative" style={{ width: w * 0.94, height: w * 0.9 }}>
            {[[0, 0], [0.42, 0.02], [0.2, 0.28]].map(([x, y]) => (
              <div key={x} className="absolute" style={{ left: x * w, top: y * w }}>
                <Portrait icon="cat" size={w * 0.6} />
              </div>
            ))}
          </div>
        ) : (
          <Portrait icon={c.icon} size={w * 0.94} />
        )}
      </div>
      {w >= 60 && (
        <div className="absolute inset-x-0 bottom-0 whitespace-nowrap border-t-2 border-ink bg-parch-light text-center text-ink font-display leading-none" style={{ fontSize: Math.max(9, w * 0.13), padding: "4px 0 3px" }}>
          {c.name}
        </div>
      )}
      <div className="absolute left-0 top-0 flex items-center justify-center rounded-br-xl border-b-2 border-r-2 border-ink bg-crystal font-display text-white" style={{ width: w * 0.31, height: w * 0.31, fontSize: w * 0.2 }}>
        {c.cost}
      </div>
      {level !== undefined && !locked && (
        <div className="absolute right-[3px] top-[3px] rounded-md border-2 border-ink bg-gold px-1 font-display leading-tight" style={{ fontSize: Math.max(9, w * 0.13) }}>
          {level}
        </div>
      )}
      {locked && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Icon name="lock" size={w * 0.42} />
        </div>
      )}
    </div>
  );
}

/** Batang salinan kartu: hijau berkedip saat sudah bisa di-upgrade. */
export function CopyBar({ have, level, gain = 0 }: { have: number; level: number; gain?: number }) {
  if (level >= MAX_CARD_LEVEL) {
    return <div className="h-[17px] rounded-md border-2 border-ink bg-gold text-center font-display text-[11px] leading-[13px]">MAKS</div>;
  }
  const need = copiesNeeded(level);
  const total = have + gain;
  const full = total >= need;
  return (
    <div className="relative h-[17px] overflow-hidden rounded-md border-2 border-ink bg-[#2b2036]">
      <div className={`absolute inset-y-0 left-0 transition-[width] duration-500 ${full ? "bg-[#4cc23a]" : "bg-[#35a7ee]"}`} style={{ width: `${Math.min(1, total / need) * 100}%` }} />
      <div className="relative flex items-center justify-center gap-0.5 font-display text-[11px] leading-[13px] text-white [text-shadow:0_1px_1px_#000]">
        {full && <Icon name="up" size={10} />}
        {total}/{need}
      </div>
    </div>
  );
}

/** Sprite bergerak (baris 0 = jalan, baris 1 = serang). */
export function AnimSprite({ icon, size, attack, flip }: { icon: Sprite; size: number; attack?: boolean; flip?: boolean }) {
  return (
    <div
      aria-hidden
      className="sprite-anim"
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${SHEETS[icon]})`,
        backgroundSize: "400% 200%",
        backgroundPositionY: attack ? "100%" : "0%",
        transform: flip ? "scaleX(-1)" : undefined,
      }}
    />
  );
}

export function Chest({ tier, open, size = 120 }: { tier: "wood" | "gold" | "magic"; open?: boolean; size?: number }) {
  const src = UI_CHESTS[`${tier}_${open ? "open" : "closed"}`];
  if (src) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        className="inline-block shrink-0 object-contain select-none"
        draggable={false}
        aria-hidden
      />
    );
  }
  const [body, lid, trim] = tier === "gold" ? ["#f0a81e", "#ffcb3d", "#7a4a12"] : tier === "magic" ? ["#7b3fc0", "#a15ce8", "#ffd23f"] : ["#9a5b2c", "#b97338", "#cfd6de"];
  return (
    <svg viewBox="0 0 120 110" width={size} height={size * 0.92} stroke="#2a1a10" strokeWidth="4" strokeLinejoin="round" aria-hidden>
      {open && <path d="M18 56L4 4h112l-14 52z" fill="#fff6a8" stroke="none" opacity=".75" />}
      <g transform={open ? "translate(0 -26) rotate(-7 60 40)" : undefined}>
        <path d="M14 52V34C14 20 24 12 38 12h44c14 0 24 8 24 22v18z" fill={lid} />
        <path d="M32 13v39M88 13v39" stroke={trim} strokeWidth="9" />
      </g>
      {open && <ellipse cx="60" cy="56" rx="44" ry="9" fill="#ffe86b" />}
      <path d="M14 56h92v40c0 5-4 8-8 8H22c-4 0-8-3-8-8z" fill={body} />
      <path d="M32 56v48M88 56v48" stroke={trim} strokeWidth="9" />
      {!open && <rect x="47" y="42" width="26" height="28" rx="6" fill="#ffe27a" />}
      {!open && <path d="M60 52v9" strokeWidth="6" strokeLinecap="round" />}
    </svg>
  );
}

export function Gold({ value }: { value: number }) {
  return (
    <div className="pill">
      <Icon name="coin" size={22} /> {value.toLocaleString("id-ID")}
    </div>
  );
}

export type Tab = "map" | "home" | "cards";
export function BottomNav({ tab, onTab, badge }: { tab: Tab; onTab: (t: Tab) => void; badge: number }) {
  const items = [["map", "Peta", "map"], ["home", "Tempur", "sword"], ["cards", "Kartu", "cards"]] as const;
  return (
    <nav className="absolute inset-x-0 bottom-0 z-10 flex h-[66px] border-t-[3px] border-ink bg-[#2c3552]">
      {items.map(([id, label, icon]) => (
        <button
          key={id}
          onClick={() => onTab(id)}
          aria-current={tab === id}
          className={`relative flex flex-1 flex-col items-center justify-center font-display text-[15px] leading-tight text-white transition-colors ${tab === id ? "bg-[#4a79c9] shadow-[inset_0_4px_0_#ffd23f]" : "opacity-80"} ${id === "home" ? "border-x-[3px] border-ink" : ""}`}
        >
          <Icon name={icon} size={tab === id ? 32 : 26} />
          {label}
          {id === "cards" && badge > 0 && (
            <span className="absolute right-7 top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ink bg-blood px-1 text-[13px]">{badge}</span>
          )}
        </button>
      ))}
    </nav>
  );
}

export function Modal({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-ink/70 p-6">
      <div className="panel pop w-full p-5 text-center">{children}</div>
    </div>
  );
}

export function Toggle({ on, onClick, icon, label }: { on: boolean; onClick: () => void; icon: "note" | "speaker"; label: string }) {
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={on} className="btn btn-parch relative flex h-10 w-10 items-center justify-center !rounded-xl">
      <Icon name={icon} size={20} />
      {!on && <span className="absolute h-1 w-8 -rotate-45 rounded bg-blood" />}
    </button>
  );
}
