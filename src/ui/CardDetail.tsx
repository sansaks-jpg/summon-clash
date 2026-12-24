import { useState } from "react";
import { CARDS, MAX_CARD_LEVEL, RARITY, cardPower, copiesNeeded, rarityOf, upgradeCost, type CardId } from "../game/data";
import { cardCopies, cardLevel, isUnlocked, upgradeCard, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { AnimSprite, CardFace, CopyBar, Icon, Portrait } from "./bits";

interface Props {
  id: CardId;
  save: Save;
  onChange: (s: Save) => void;
  onClose: () => void;
  onUse: (id: CardId) => void;
}

interface Stat { label: string; base: number; max: number; scales: boolean; suffix?: string }

function statsOf(id: CardId): Stat[] {
  const { unit: u, spell: s } = CARDS[id];
  if (s) {
    return [
      { label: "Damage", base: s.dmg, max: 420, scales: true },
      { label: "Radius", base: s.radius, max: 100, scales: false },
      ...(s.freeze ? [{ label: "Lama beku", base: s.freeze, max: 6, scales: false, suffix: " dtk" }] : []),
    ];
  }
  if (!u) return [];
  return [
    { label: u.count > 1 ? `HP (x${u.count})` : "HP", base: u.hp, max: 1800, scales: true },
    ...(u.dmg ? [{ label: "Damage", base: u.dmg, max: 260, scales: true }] : []),
    ...(u.explode ? [{ label: "Ledakan", base: u.explode.dmg, max: 420, scales: true }] : []),
    ...(u.heal ? [{ label: "Pemulihan", base: u.heal.amount, max: 110, scales: true }] : []),
    { label: "Jangkauan", base: u.range, max: 120, scales: false },
    { label: "Kecepatan", base: u.speed, max: 45, scales: false },
  ];
}

export default function CardDetail({ id, save, onChange, onClose, onUse }: Props) {
  const [preview, setPreview] = useState(false);
  const [burst, setBurst] = useState(0);
  const card = CARDS[id];
  const rarity = RARITY[rarityOf(id)];
  const lvl = cardLevel(save, id);
  const have = cardCopies(save, id);
  const unlocked = isUnlocked(save, id);
  const inDeck = save.deck.includes(id);
  const maxed = lvl >= MAX_CARD_LEVEL;
  const cost = upgradeCost(lvl);
  const need = copiesNeeded(lvl);
  const lack = have < need ? `Kurang ${need - have} salinan kartu` : save.gold < cost ? `Kurang ${cost - save.gold} emas` : "";

  const upgrade = () => {
    // ketukan 1: tunjukkan apa yang bertambah. ketukan 2: upgrade sungguhan.
    if (!preview) {
      sfx("card");
      setPreview(true);
      return;
    }
    if (lack) return;
    sfx("evolve");
    onChange(upgradeCard(save, id));
    setPreview(false);
    setBurst((b) => b + 1);
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-ink/70 p-3" onClick={onClose}>
      <div className="panel pop relative w-full overflow-hidden p-3" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} aria-label="Tutup" className="btn btn-red absolute right-2 top-2 z-10 h-9 w-9 !rounded-lg text-lg">✕</button>
        <div className="flex items-center gap-2 pr-10">
          <h3 className="font-display text-2xl leading-none">{card.name}</h3>
          <span className="rounded-md border-2 border-ink px-1.5 font-display text-[13px] text-white" style={{ background: rarity.color }}>{rarity.name}</span>
        </div>
        <div className="mt-0.5 text-[13px]">{card.role} · {card.cost} kristal</div>

        <div className="mt-2 flex gap-2">
          <div className="relative flex h-[132px] flex-1 items-center justify-center overflow-hidden rounded-xl border-[3px] border-ink" style={{ background: `radial-gradient(circle at 50% 45%, ${rarity.light}, ${rarity.color})` }}>
            <div className="relative">
              {card.unit ? <AnimSprite icon={card.unit.sprite} size={124} attack={preview} /> : <Portrait icon={card.icon} size={104} />}
            </div>
          </div>
          <div className="flex w-[108px] flex-col justify-between">
            <div className={`rounded-xl border-[3px] py-1 text-center font-display ${preview ? "border-[#2f8f1b] bg-[#e1f7c8]" : "border-ink bg-parch-light"}`}>
              <div className="text-[11px]">LEVEL</div>
              <div className="text-2xl leading-none">
                {lvl}
                {preview && !maxed && <span className="text-[#2f8f1b]"> → {lvl + 1}</span>}
              </div>
            </div>
            {unlocked && <CopyBar have={have} level={lvl} />}
            <div className="text-[11px] leading-tight">
              <div><b className="text-[#2f8f1b]">Kuat:</b> {card.good}</div>
              <div><b className="text-blood">Lemah:</b> {card.bad}</div>
            </div>
          </div>
        </div>

        <div className="mt-2 space-y-1">
          {statsOf(id).map((st) => {
            const now = st.scales ? Math.round(st.base * cardPower(lvl)) : st.base;
            const next = st.scales && !maxed ? Math.round(st.base * cardPower(lvl + 1)) : now;
            const gain = next - now;
            return (
              <div key={st.label} className={`flex items-center gap-2 rounded-lg border-2 px-2 py-0.5 text-[13px] ${preview && gain ? "border-[#2f8f1b] bg-[#e1f7c8]" : "border-ink/40 bg-parch-light"}`}>
                <span className="w-[76px] shrink-0">{st.label}</span>
                <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-[#3a2c1e]">
                  {preview && gain > 0 && <div className="absolute inset-y-0 left-0 bg-[#5ac43b]" style={{ width: `${Math.min(100, (next / st.max) * 100 + 4)}%` }} />}
                  <div className="absolute inset-y-0 left-0 bg-[#35a7ee]" style={{ width: `${Math.min(100, (now / st.max) * 100)}%` }} />
                </div>
                <span className="w-[86px] shrink-0 text-right font-display">
                  {now}{st.suffix}
                  {preview && gain > 0 && <span className="text-[#2f8f1b]"> +{gain}</span>}
                </span>
              </div>
            );
          })}
          {preview && !maxed && inDeck && (
            <div className="rounded-lg border-2 border-[#2f8f1b] bg-[#e1f7c8] px-2 py-0.5 text-center text-[13px]">
              HP bentengmu juga naik <b className="text-[#2f8f1b]">+{Math.round(180 / save.deck.length)}</b>
            </div>
          )}
        </div>

        {!unlocked ? (
          <div className="mt-3 rounded-xl border-2 border-ink bg-wood-dark py-2 text-center font-display text-white">Terbuka setelah menang di babak berikutnya</div>
        ) : (
          <>
            {preview && lack && !maxed && <div className="mt-2 text-center font-display text-blood">{lack}. Menangkan babak & buka peti!</div>}
            <div className="mt-3 flex gap-2 pb-1">
              {!inDeck && (
                <button onClick={() => onUse(id)} className="btn btn-blue px-4 py-2 text-xl">Pakai</button>
              )}
              <button
                onClick={upgrade}
                disabled={maxed || (preview && !!lack)}
                className={`btn flex flex-1 flex-col items-center justify-center py-1.5 leading-tight ${preview ? "btn-green shine" : ""}`}
              >
                <span className="flex items-center gap-1.5 text-xl">
                  {maxed ? "Level maksimal" : preview ? "Ketuk lagi: UPGRADE!" : <><Icon name="up" /> Tingkatkan</>}
                </span>
                {!maxed && <span className="flex items-center gap-1 text-sm"><Icon name="coin" size={16} /> {cost}</span>}
              </button>
              {preview && <button onClick={() => setPreview(false)} className="btn btn-parch px-3 text-base">Batal</button>}
            </div>
          </>
        )}

        {burst > 0 && (
          <div key={burst} className="banner pointer-events-none absolute inset-x-0 top-[70px] flex flex-col items-center">
            <CardFace id={id} w={110} level={lvl} elite />
            <div className="outline-text mt-2 font-display text-4xl !text-gold">NAIK LEVEL!</div>
          </div>
        )}
      </div>
    </div>
  );
}
