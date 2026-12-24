import type { ReactNode } from "react";
import { FX_FREEZE, FX_METEOR, SHEETS } from "../game/assets";
import { CARDS, type CardId, type Sprite } from "../game/data";

const ICONS = {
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

export function CardFace({ id, w = 80, level, dim, locked }: { id: CardId; w?: number; level?: number; dim?: boolean; locked?: boolean }) {
  const c = CARDS[id];
  return (
    <div
      className={`relative overflow-hidden rounded-xl border-[3px] border-ink ${c.spell ? "bg-[#e7a36a]" : "bg-[#9ccbe9]"}`}
      style={{ width: w, height: w * 1.24, filter: dim || locked ? "grayscale(.9) brightness(.78)" : undefined }}
    >
      <div className="absolute inset-x-0 top-0 flex justify-center" style={{ marginTop: w * 0.04 }}>
        {id === "trio" ? (
          <div className="relative" style={{ width: w * 0.94, height: w * 0.9 }}>
            {[[0, 0], [0.42, 0.02], [0.2, 0.28]].map(([x, y]) => (
              <div key={x} className="absolute" style={{ left: x * w, top: y * w }}>
                <Portrait icon="cat" size={w * 0.6} />
              </div>
            ))}
          </div>
        ) : (
          <Portrait icon={c.icon} size={w * 0.9} />
        )}
      </div>
      {w >= 60 && <div className="absolute inset-x-0 bottom-0 border-t-2 border-ink bg-parch-light text-center font-display leading-none" style={{ fontSize: Math.max(10, w * 0.14), padding: "4px 0 3px" }}>
        {c.name}
      </div>}
      <div className="absolute left-0 top-0 flex items-center justify-center rounded-br-xl border-b-2 border-r-2 border-ink bg-crystal font-display text-white" style={{ width: w * 0.32, height: w * 0.32, fontSize: w * 0.2 }}>
        {c.cost}
      </div>
      {level !== undefined && !locked && (
        <div className="absolute right-1 top-1 rounded-md border-2 border-ink bg-gold px-1 font-display text-[11px] leading-tight">Lv{level}</div>
      )}
      {locked && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Icon name="lock" size={w * 0.42} />
        </div>
      )}
    </div>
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
