import { useState } from "react";
import { CARDS, DECK_SIZE, HEROES, HERO_IDS, PLAYER_CARDS, UNLOCK_AT, type CardId } from "../game/data";
import { canUpgrade, cardCopies, cardLevel, heroUnlocked, isUnlocked, upgradableCount, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { BAR, CardFace, CopyBar, Gold, Icon, NavBar, Portrait, RAIL, type Tab } from "./bits";
import CardDetail from "./CardDetail";
import { useStage } from "./stage";

interface Props {
  save: Save;
  /** kartu yang langsung dibuka saat masuk */
  focus?: CardId;
  onChange: (s: Save) => void;
  onTab: (t: Tab) => void;
}

export default function Deck({ save, focus, onChange, onTab }: Props) {
  const { wide } = useStage();
  const [open, setOpen] = useState<CardId | null>(focus ?? null);
  const [swap, setSwap] = useState<CardId | null>(null);
  const avg = save.deck.reduce((n, id) => n + CARDS[id].cost, 0) / save.deck.length;
  const bench = PLAYER_CARDS.filter((id) => !save.deck.includes(id));
  // yang bisa di-upgrade dulu, lalu yang terbuka, terakhir yang terkunci
  bench.sort((a, b) => Number(isUnlocked(save, b)) - Number(isUnlocked(save, a)) || Number(canUpgrade(save, b)) - Number(canUpgrade(save, a)));
  const hero = HEROES[save.hero];

  const tap = (id: CardId) => {
    if (swap && save.deck.includes(id)) {
      onChange({ ...save, deck: save.deck.map((d) => (d === id ? swap : d)) });
      setSwap(null);
      sfx("deploy");
      return;
    }
    setSwap(null);
    sfx("open");
    setOpen(id);
  };

  const use = (id: CardId) => {
    sfx("select");
    setOpen(null);
    if (save.deck.length < DECK_SIZE) onChange({ ...save, deck: [...save.deck, id] });
    else setSwap(id);
  };

  const tile = (id: CardId, inDeck: boolean, w = 92) => {
    const unlocked = isUnlocked(save, id);
    return (
      <button key={id} onClick={() => tap(id)} title={CARDS[id].name} className="group relative flex flex-col items-center gap-1">
        <div className={`rounded-xl transition-transform duration-150 group-hover:-translate-y-1 ${swap && inDeck ? "ring-4 ring-gold" : ""}`}>
          <CardFace id={id} w={w} level={cardLevel(save, id)} locked={!unlocked} />
        </div>
        <div style={{ width: w }}>
          {unlocked ? (
            <CopyBar have={cardCopies(save, id)} level={cardLevel(save, id)} />
          ) : (
            <div className="h-[18px] text-center font-display text-[11px] font-bold leading-[18px] text-white/75">Menang stage {UNLOCK_AT[id]}</div>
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

  const heroes = (
    <section className="shrink-0 rounded-2xl border-[3px] border-ink bg-[#3a4a7e] p-2.5">
      <div className="flex items-baseline justify-between font-display font-extrabold text-white">
        <span className="text-xl">Hero</span>
        <span className="text-base text-gold">Jurus: {hero.skill}</span>
      </div>
      <div className="mt-1.5 grid grid-cols-4">
        {HERO_IDS.map((h) => {
          const x = HEROES[h];
          const ok = heroUnlocked(save, h);
          return (
            <button
              key={h}
              data-sfx="none"
              disabled={!ok}
              onClick={() => {
                sfx(`voice_${x.face}`);
                onChange({ ...save, hero: h });
              }}
              aria-pressed={save.hero === h}
              className="flex flex-col items-center font-display text-[12px] font-bold text-white"
            >
              <span
                className={`flex h-[58px] w-[58px] items-center justify-center overflow-hidden rounded-full border-[3px] transition-transform hover:scale-105 ${save.hero === h ? "border-gold ring-4 ring-gold/50" : "border-ink"} ${ok ? "" : "brightness-50 grayscale"}`}
                style={{ background: x.color }}
              >
                <Portrait icon={x.face} size={60} />
              </span>
              <span className="mt-0.5">{ok ? x.name : `Stage ${x.unlock}`}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-center text-[13px] leading-snug text-white/95">{hero.desc}</p>
    </section>
  );

  const deckW = wide ? 96 : 92;
  const deck = (
    <section className="shrink-0">
      <div className="flex items-baseline justify-between text-white">
        <h3 className={`font-display text-2xl font-extrabold ${swap ? "text-gold" : ""}`}>
          {swap ? "Ketuk kartu yang diganti" : `Pasukan ${save.deck.length}/${DECK_SIZE}`}
        </h3>
        {swap ? (
          <button onClick={() => setSwap(null)} className="btn btn-parch px-3 py-0.5 text-base !text-ink">Batal</button>
        ) : (
          <span className="flex items-center gap-1 text-[14px]">
            rata-rata <Icon name="gem" size={16} /> <b className="num text-base font-normal">{avg.toFixed(1)}</b>
          </span>
        )}
      </div>
      <div className="mt-1.5 grid grid-cols-3 justify-items-center gap-y-2.5 rounded-2xl border-[3px] border-ink bg-[#1d2848] py-2.5">
        {save.deck.map((id) => tile(id, true, deckW))}
        {Array.from({ length: DECK_SIZE - save.deck.length }, (_, i) => (
          <div
            key={i}
            className="flex items-center justify-center rounded-xl border-[3px] border-dashed border-white/30 font-display text-3xl text-white/40"
            style={{ width: deckW, height: deckW * 1.45 + 20 }}
          >
            ?
          </div>
        ))}
      </div>
    </section>
  );

  const collection = (
    <>
      <h3 className="font-display text-2xl font-extrabold text-white">
        Koleksi {PLAYER_CARDS.filter((c) => isUnlocked(save, c)).length}/{PLAYER_CARDS.length}
      </h3>
      <div className="mt-2 grid justify-items-center gap-y-3" style={{ gridTemplateColumns: wide ? "repeat(auto-fill, minmax(120px, 1fr))" : "repeat(4, 1fr)" }}>
        {bench.map((id) => tile(id, false, wide ? 104 : 88))}
      </div>
    </>
  );

  return (
    <div className="relative h-full w-full bg-[#26345e]">
      {wide ? (
        <div className="flex h-full gap-5 py-4 pr-5" style={{ paddingLeft: RAIL + 20 }}>
          <div className="no-scrollbar flex w-[400px] shrink-0 flex-col gap-3 overflow-y-auto pb-2">
            <h2 className="outline-text font-display text-4xl font-extrabold">Kartu</h2>
            {deck}
            {heroes}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex justify-end"><Gold value={save.gold} /></div>
            <div className="scroll-y mt-3 min-h-0 flex-1 rounded-2xl border-[3px] border-ink bg-[#1d2848] p-4">
              {collection}
            </div>
          </div>
        </div>
      ) : (
        <div className="no-scrollbar flex h-full flex-col gap-3 overflow-y-auto px-3 pt-2.5" style={{ paddingBottom: BAR + 14 }}>
          <header className="flex shrink-0 items-center justify-between">
            <h2 className="outline-text font-display text-4xl font-extrabold">Kartu</h2>
            <Gold value={save.gold} />
          </header>
          {deck}
          {heroes}
          <div>{collection}</div>
        </div>
      )}

      {open && <CardDetail key={open} id={open} save={save} onChange={onChange} onClose={() => setOpen(null)} onUse={use} onOpen={setOpen} />}
      {!open && <NavBar tab="cards" onTab={onTab} badge={upgradableCount(save)} />}
    </div>
  );
}
