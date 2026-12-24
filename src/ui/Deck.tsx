import { useState } from "react";
import { CARDS, DECK_SIZE, HEROES, HERO_IDS, PLAYER_CARDS, UNLOCK_AT, type CardId } from "../game/data";
import { canUpgrade, cardCopies, cardLevel, heroUnlocked, isUnlocked, upgradableCount, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { BottomNav, CardFace, CopyBar, Gold, Icon, Portrait, type Tab } from "./bits";
import CardDetail from "./CardDetail";

export default function Deck({ save, onChange, onTab }: { save: Save; onChange: (s: Save) => void; onTab: (t: Tab) => void }) {
  const [open, setOpen] = useState<CardId | null>(null);
  const [swap, setSwap] = useState<CardId | null>(null);
  const avg = save.deck.reduce((n, id) => n + CARDS[id].cost, 0) / save.deck.length;
  const bench = PLAYER_CARDS.filter((id) => !save.deck.includes(id));
  // yang bisa di-upgrade dulu, lalu yang terbuka, terakhir yang terkunci
  bench.sort((a, b) => Number(isUnlocked(save, b)) - Number(isUnlocked(save, a)) || Number(canUpgrade(save, b)) - Number(canUpgrade(save, a)));
  const hero = HEROES[save.hero];

  const tap = (id: CardId) => {
    sfx("click");
    if (swap && save.deck.includes(id)) {
      onChange({ ...save, deck: save.deck.map((d) => (d === id ? swap : d)) });
      setSwap(null);
      sfx("card");
      return;
    }
    setSwap(null);
    setOpen(id);
  };

  const use = (id: CardId) => {
    sfx("card");
    setOpen(null);
    if (save.deck.length < DECK_SIZE) onChange({ ...save, deck: [...save.deck, id] });
    else setSwap(id);
  };

  const tile = (id: CardId, inDeck: boolean) => {
    const unlocked = isUnlocked(save, id);
    return (
      <button key={id} onClick={() => tap(id)} className="relative flex flex-col items-center gap-1">
        <div className={`rounded-xl ${swap && inDeck ? "ring-4 ring-gold" : ""}`}>
          <CardFace id={id} w={92} level={cardLevel(save, id)} locked={!unlocked} />
        </div>
        <div className="w-[92px]">
          {unlocked ? (
            <CopyBar have={cardCopies(save, id)} level={cardLevel(save, id)} />
          ) : (
            <div className="h-[17px] text-center font-display text-[11px] leading-[17px] text-white/70">Menang babak {UNLOCK_AT[id]}</div>
          )}
        </div>
        {canUpgrade(save, id) && (
          <span className="absolute -right-0.5 top-7 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-parch-light shadow-sm">
            <Icon name="up" size={18} />
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="relative h-full w-full bg-[#26345e]">
      <div className="no-scrollbar h-full overflow-y-auto px-3 pb-[80px] pt-2.5">
        <header className="flex items-center justify-between">
          <h2 className="outline-text font-display text-3xl">Kartu</h2>
          <Gold value={save.gold} />
        </header>

        <section className="mt-2 rounded-2xl border-[3px] border-ink bg-[#3a4a7e] p-2">
          <div className="flex justify-between font-display text-white">
            <span>Hero tempur</span>
            <span className="text-gold">{hero.skill}</span>
          </div>
          <div className="mt-1.5 flex justify-between">
            {HERO_IDS.map((h) => {
              const x = HEROES[h];
              const ok = heroUnlocked(save, h);
              return (
                <button
                  key={h}
                  disabled={!ok}
                  onClick={() => {
                    sfx("click");
                    onChange({ ...save, hero: h });
                  }}
                  aria-pressed={save.hero === h}
                  className="flex w-[90px] flex-col items-center font-display text-[11px] text-white"
                >
                  <span
                    className={`flex h-[58px] w-[58px] items-center justify-center overflow-hidden rounded-full border-[3px] ${save.hero === h ? "border-gold ring-4 ring-gold/50" : "border-ink"} ${ok ? "" : "grayscale brightness-50"}`}
                    style={{ background: x.color }}
                  >
                    <Portrait icon={x.face} size={60} />
                  </span>
                  {ok ? x.name : `Babak ${x.unlock}`}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-center text-[12px] leading-snug text-white">{hero.desc}</p>
        </section>

        <div className="mt-3 flex items-baseline justify-between text-white">
          <h3 className={`font-display text-xl ${swap ? "text-gold" : ""}`}>{swap ? "Ketuk kartu yang diganti" : `Pasukan tempur ${save.deck.length}/${DECK_SIZE}`}</h3>
          <span className="flex items-center gap-1 text-[13px]">
            rata-rata <Icon name="gem" size={15} /> {avg.toFixed(1)}
          </span>
        </div>
        <div className="mt-1.5 grid grid-cols-3 justify-items-center gap-y-2 rounded-2xl border-[3px] border-ink bg-[#1d2848] py-2.5">
          {save.deck.map((id) => tile(id, true))}
          {Array.from({ length: DECK_SIZE - save.deck.length }, (_, i) => (
            <div key={i} className="flex h-[118px] w-[92px] items-center justify-center rounded-xl border-[3px] border-dashed border-white/30 font-display text-3xl text-white/40">
              ?
            </div>
          ))}
        </div>

        <h3 className="mt-3 font-display text-xl text-white">
          Koleksi {PLAYER_CARDS.filter((c) => isUnlocked(save, c)).length}/{PLAYER_CARDS.length}
        </h3>
        <div className="mt-1.5 grid grid-cols-4 justify-items-center gap-y-3">{bench.map((id) => tile(id, false))}</div>
      </div>

      {open && <CardDetail id={open} save={save} onChange={onChange} onClose={() => setOpen(null)} onUse={use} />}
      <BottomNav tab="cards" onTab={onTab} badge={upgradableCount(save)} />
    </div>
  );
}
