import { useState } from "react";
import { CARDS, DECK_SIZE, MAX_CARD_LEVEL, PLAYER_CARDS, UNLOCK_AT, cardPower, upgradeCost, type CardId } from "../game/data";
import { isUnlocked, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { CardFace, Icon } from "./bits";

export default function Deck({ save, onChange, onBack }: { save: Save; onChange: (s: Save) => void; onBack: () => void }) {
  const [sel, setSel] = useState<CardId>(save.deck[0]);
  const [swapping, setSwapping] = useState(false);
  const c = CARDS[sel];
  const lvl = save.levels[sel] ?? 1;
  const cost = upgradeCost(lvl);
  const unlocked = isUnlocked(save, sel);
  const inDeck = save.deck.includes(sel);
  const maxed = lvl >= MAX_CARD_LEVEL;
  const avg = save.deck.reduce((n, id) => n + CARDS[id].cost, 0) / save.deck.length;
  const bench = PLAYER_CARDS.filter((id) => !save.deck.includes(id));

  const pick = (id: CardId) => {
    sfx("click");
    if (swapping && save.deck.includes(id)) {
      onChange({ ...save, deck: save.deck.map((d) => (d === id ? sel : d)) });
      setSwapping(false);
      sfx("card");
      return;
    }
    setSwapping(false);
    setSel(id);
  };

  const upgrade = () => {
    if (save.gold < cost || maxed) return;
    sfx("evolve");
    onChange({ ...save, gold: save.gold - cost, levels: { ...save.levels, [sel]: lvl + 1 } });
  };

  const stat = (label: string, base: number) => (
    <div className="rounded-lg border-2 border-ink bg-parch-light px-2 py-0.5">
      {label} <b className="font-display font-normal">{Math.round(base * cardPower(lvl))}</b>
      {!maxed && <span className="text-[#35751f]"> +{Math.round(base * 0.07)}</span>}
    </div>
  );

  return (
    <div className="wood flex h-full flex-col p-3">
      <header className="flex items-center gap-2">
        <button onClick={onBack} className="btn btn-parch px-4 py-1 text-lg">
          Kembali
        </button>
        <div className="panel ml-auto flex items-center gap-1.5 !rounded-xl px-3 py-1 font-display text-lg">
          <Icon name="coin" /> {save.gold}
        </div>
      </header>

      <div className="mt-3 flex items-baseline justify-between px-1 text-parch-light">
        <h2 className="font-display text-2xl">{swapping ? "Ketuk kartu yang diganti" : "Pasukan Tempur"}</h2>
        <span className="flex items-center gap-1 text-sm">
          rata-rata <Icon name="gem" size={16} /> {avg.toFixed(1)}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-6 gap-1.5">
        {save.deck.map((id) => (
          <button key={id} onClick={() => pick(id)} className={`rounded-xl ${swapping ? "nudge" : sel === id ? "ring-4 ring-gold" : ""}`}>
            <CardFace id={id} w={65} level={save.levels[id] ?? 1} />
          </button>
        ))}
        {Array.from({ length: DECK_SIZE - save.deck.length }, (_, i) => (
          <div key={i} className="flex h-[81px] items-center justify-center rounded-xl border-[3px] border-dashed border-parch-light/50 font-display text-2xl text-parch-light/60">
            ?
          </div>
        ))}
      </div>

      <h3 className="mt-3 px-1 font-display text-lg text-parch-light">Cadangan</h3>
      <div className="mt-1 grid min-h-[87px] shrink-0 grid-cols-6 gap-1.5">
        {bench.map((id) => (
          <button key={id} onClick={() => pick(id)} className={`h-fit rounded-xl ${sel === id ? "ring-4 ring-gold" : ""}`}>
            <CardFace id={id} w={65} level={save.levels[id] ?? 1} locked={!isUnlocked(save, id)} />
          </button>
        ))}
      </div>

      <section className="panel mt-3 flex flex-1 flex-col p-3">
        <div className="flex gap-3">
          <CardFace id={sel} w={100} level={lvl} locked={!unlocked} />
          <div className="flex-1">
            <div className="font-display text-2xl leading-none">{c.name}</div>
            <div className="mt-1 text-sm">{c.role}</div>
            <div className="mt-2 text-[13px] leading-snug">
              <span className="text-[#2f6f1c]">Kuat lawan:</span> {c.good}
              <br />
              <span className="text-blood">Lemah lawan:</span> {c.bad}
            </div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5 text-sm">
          {c.unit && stat("Nyawa", c.unit.hp)}
          {c.unit && (c.unit.explode ? stat("Ledakan", c.unit.explode.dmg) : stat("Serangan", c.unit.dmg))}
          {c.unit?.heal && stat("Pulih", c.unit.heal.amount)}
          {c.spell && stat("Ledakan", c.spell.dmg)}
        </div>

        <div className="mt-auto flex gap-2 pb-2">
          {!unlocked ? (
            <div className="w-full rounded-xl border-[3px] border-ink bg-parch-light py-3 text-center font-display text-lg">
              Terbuka setelah menang babak {UNLOCK_AT[sel]}
            </div>
          ) : (
            <>
              {!inDeck && (
                <button onClick={() => setSwapping((v) => !v)} className="btn btn-blue flex-1 py-2 text-xl">
                  {swapping ? "Batal" : "Pakai"}
                </button>
              )}
              <button onClick={upgrade} disabled={maxed || save.gold < cost} className="btn btn-green flex flex-1 items-center justify-center gap-2 py-2 text-xl">
                {maxed ? "Level maksimal" : (
                  <>
                    Naik Lv{lvl + 1} <Icon name="coin" /> {cost}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
