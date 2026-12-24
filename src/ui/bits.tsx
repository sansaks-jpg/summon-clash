import type { ReactNode } from "react";
import { FX_FREEZE, FX_METEOR, SHEETS, UI_CHESTS, UI_FRAMES, UI_ICONS } from "../game/assets";
import { CARDS, MAX_CARD_LEVEL, RARITY, copiesNeeded, rarityOf, type CardId, type Sprite } from "../game/data";
import { Glyph, type GlyphName } from "./Glyph";
import { useStage } from "./stage";

export type IconName = "star" | "cards" | "map" | "up" | "left" | "right" | "coin" | "gem" | "crown" | "cup" | "lock" | "pause" | "sword" | "shield" | "note" | "speaker";

export function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  // panah & jeda memakai simbol standar supaya langsung dikenali
  if (name === "left" || name === "right" || name === "pause") return <Glyph name={name} size={size} className={className} />;
  return (
    <img
      src={UI_ICONS[name]}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 select-none object-contain ${className}`}
      draggable={false}
      aria-hidden
    />
  );
}

export function Portrait({ icon, size }: { icon: Sprite | "meteor" | "freeze"; size: number }) {
  if (icon === "meteor" || icon === "freeze") {
    return <img src={icon === "meteor" ? FX_METEOR : FX_FREEZE} alt="" style={{ width: size, height: size }} className="object-contain" draggable={false} />;
  }
  return (
    <div
      aria-hidden
      className="shrink-0"
      style={{ width: size, height: size, backgroundImage: `url(${SHEETS[icon]})`, backgroundSize: "400% 200%", backgroundPosition: "0 0" }}
    />
  );
}

/** Kristal dengan angka biaya di tengahnya. */
export function Cost({ value, size }: { value: number; size: number }) {
  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <Icon name="gem" size={size * 1.18} className="absolute max-w-none drop-shadow-[0_2px_1px_rgba(0,0,0,0.5)]" />
      <span className="outline-text num relative leading-none" style={{ fontSize: size * 0.62, WebkitTextStrokeWidth: Math.max(3, size * 0.12) }}>{value}</span>
    </span>
  );
}

export function CardFace({ id, w = 80, level, dim, locked, elite }: { id: CardId; w?: number; level?: number; dim?: boolean; locked?: boolean; elite?: boolean }) {
  const c = CARDS[id];
  const rarity = rarityOf(id);
  const r = RARITY[rarity];
  const h = w * 1.45; // rasio asli bingkai
  const long = c.name.length > 10;

  return (
    <div className="relative shrink-0 select-none" style={{ width: w, height: h, filter: dim ? "saturate(.35) brightness(.7)" : locked ? "grayscale(1) brightness(.55)" : undefined }}>
      <img src={elite ? UI_FRAMES.elite : UI_FRAMES[rarity]} alt="" className="pointer-events-none absolute inset-0 h-full w-full" draggable={false} aria-hidden />
      {/* jendela ilustrasi */}
      <div
        className="absolute overflow-hidden"
        style={{ left: "10%", right: "10%", top: "7%", bottom: "17%", borderRadius: w * 0.05, background: `radial-gradient(ellipse at 50% 40%, ${r.light} 0%, ${r.color} 78%, #24304f 130%)` }}
      >
        <div className="absolute inset-x-[10%] bottom-[9%] h-[12%] rounded-[50%] bg-black/30" />
        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-[46%] justify-center">
          {id === "trio" ? (
            <div className="relative" style={{ width: w * 0.9, height: w * 0.9 }}>
              {[[0, 0.04], [0.38, 0.06], [0.18, 0.3]].map(([x, y]) => (
                <div key={x} className="absolute" style={{ left: x * w, top: y * w }}>
                  <Portrait icon="cat" size={w * 0.56} />
                </div>
              ))}
            </div>
          ) : (
            <Portrait icon={c.icon} size={w * (c.spell ? 0.72 : 0.96)} />
          )}
        </div>
      </div>
      <div
        className="absolute flex items-center justify-center whitespace-nowrap font-display font-extrabold leading-none text-ink"
        style={{ left: "8%", right: "8%", bottom: "6.8%", height: "9.5%", fontSize: Math.max(8, w * (long ? 0.118 : 0.148)) }}
      >
        {w >= 56 ? c.name : ""}
      </div>
      <div className="absolute" style={{ left: -w * 0.04, top: -w * 0.03 }}>
        <Cost value={c.cost} size={Math.max(15, w * 0.3)} />
      </div>
      {level !== undefined && !locked && (
        <div
          className="num absolute whitespace-nowrap rounded-[4px] border-[1.5px] border-ink bg-[#202a4a] leading-none text-[#ffe39a] shadow-[inset_0_0_0_1px_#b98a35]"
          style={{ right: "4%", top: "2.5%", fontSize: Math.max(8, w * 0.12), padding: `${Math.max(2, w * 0.022)}px ${w * 0.07}px` }}
        >
          Lv {level}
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

/** Batang salinan kartu: hijau saat sudah cukup untuk upgrade. */
export function CopyBar({ have, level, gain = 0 }: { have: number; level: number; gain?: number }) {
  const max = level >= MAX_CARD_LEVEL;
  const need = max ? 1 : copiesNeeded(level);
  const total = max ? 1 : have + gain;
  const full = total >= need;
  return (
    <div className="relative h-[18px] overflow-hidden rounded-[5px] border-2 border-ink bg-[#1a1420]">
      <div className={`absolute inset-y-0 left-0 transition-[width] duration-500 ${max ? "bg-[#b9821f]" : full ? "bg-[#4a9e2f]" : "bg-[#2a78b8]"}`} style={{ width: `${Math.min(1, total / need) * 100}%` }} />
      <div className="num relative flex items-center justify-center gap-0.5 text-[11px] leading-[14px] text-white [text-shadow:0_1px_1px_#000]">
        {full && !max && <Icon name="up" size={11} />}
        {max ? "MAKS" : `${total}/${need}`}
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
  return <img src={UI_CHESTS[`${tier}_${open ? "open" : "closed"}`]} alt="" style={{ width: size, height: size }} className="inline-block shrink-0 select-none object-contain" draggable={false} aria-hidden />;
}

export function Gold({ value }: { value: number }) {
  return (
    <div className="pill">
      <Icon name="coin" size={24} /> {value.toLocaleString("id-ID")}
    </div>
  );
}

export type Tab = "map" | "home" | "cards";
/** Lebar rel navigasi di layar lanskap. */
export const RAIL = 104;
export const BAR = 70;

export function NavBar({ tab, onTab, badge }: { tab: Tab; onTab: (t: Tab) => void; badge: number }) {
  const { wide } = useStage();
  const map = ["map", "Peta"] as const;
  const home = ["home", "Beranda"] as const;
  const cards = ["cards", "Kartu"] as const;
  // HP: Beranda di tengah bawah. PC: Beranda paling atas, seperti situs pada umumnya.
  const items = wide ? [home, map, cards] : [map, home, cards];
  return (
    <nav
      aria-label="Menu utama"
      className={`absolute z-20 flex bg-[#2c3552] ${wide ? "inset-y-0 left-0 flex-col border-r-[3px] border-ink pt-3" : "inset-x-0 bottom-0 border-t-[3px] border-ink"}`}
      style={wide ? { width: RAIL } : { height: BAR }}
    >
      {items.map(([id, label]) => {
        const on = tab === id;
        return (
          <button
            key={id}
            onClick={() => onTab(id)}
            data-sfx="tab"
            aria-current={on ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 font-display text-[16px] font-extrabold leading-tight transition-colors ${wide ? "h-[92px]" : "flex-1"} ${
              on
                ? `bg-[#4a79c9] text-white ${wide ? "shadow-[inset_4px_0_0_#ffd23f]" : "shadow-[inset_0_4px_0_#ffd23f]"}`
                : "text-[#c9d0ea] hover:bg-white/10 hover:text-white"
            }`}
          >
            {id === "home" ? <Glyph name="home" size={30} /> : <Icon name={id} size={30} />}
            <span>{label}</span>
            {id === "cards" && badge > 0 && (
              <span aria-label={`${badge} kartu bisa ditingkatkan`} className={`num absolute flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ink bg-blood px-1 text-[13px] text-white ${wide ? "right-3 top-2" : "right-7 top-1"}`}>{badge}</span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

export function Modal({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b0710]/75 p-5" onClick={onClose}>
      <div className="panel pop relative flex max-h-full w-full max-w-[400px] flex-col p-5 text-center" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Tutup" title="Tutup (Esc)" className="btn btn-parch absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center">
      <Glyph name="close" size={18} />
    </button>
  );
}

export function IconButton({ name, label, onClick }: { name: GlyphName; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="btn btn-parch flex h-10 w-10 shrink-0 items-center justify-center">
      <Glyph name={name} size={22} />
    </button>
  );
}

/** Saklar hidup/mati berlabel. */
export function Switch({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button role="switch" data-sfx="toggle" aria-checked={on} onClick={onClick} className="flex w-full items-center justify-between rounded-lg border-2 border-ink bg-parch-light px-3 py-2.5 font-display text-xl font-extrabold">
      {label}
      <span className={`flex h-7 w-[52px] items-center rounded-full border-2 border-ink p-0.5 transition-colors ${on ? "justify-end bg-leaf" : "justify-start bg-[#978a74]"}`}>
        <span className="h-5 w-5 rounded-full border-2 border-ink bg-white" />
      </span>
    </button>
  );
}
