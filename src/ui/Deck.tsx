import { useState } from "react";
import { CARDS, DECK_SIZE, HEROES, HERO_IDS, PLAYER_CARDS, UNLOCK_AT, type CardId } from "../game/data";
import { canUpgrade, cardCopies, cardLevel, heroUnlocked, isUnlocked, upgradableCount, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { BAR, CardFace, CopyBar, Gold, Icon, Modal, NavBar, Portrait, RAIL, type Tab } from "./bits";
import CardDetail from "./CardDetail";
import Bestiary from "./Bestiary";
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
  const [book, setBook] = useState(false);
  /** kartu cadangan yang dipilih untuk segera ditukar via modal 1-ketukan */
  const [picking, setPicking] = useState<CardId | null>(null);
  /** dukungan drag & drop di PC untuk menukar/mengurutkan kartu langsung */
  const [dragId, setDragId] = useState<CardId | null>(null);
  const [overSlot, setOverSlot] = useState<CardId | null>(null);

  const avg = save.deck.reduce((n, id) => n + CARDS[id].cost, 0) / save.deck.length;
  const bench = PLAYER_CARDS.filter((id) => !save.deck.includes(id));
  // yang bisa di-upgrade dulu, lalu yang terbuka, terakhir yang terkunci
  bench.sort((a, b) => Number(isUnlocked(save, b)) - Number(isUnlocked(save, a)) || Number(canUpgrade(save, b)) - Number(canUpgrade(save, a)));
  const hero = HEROES[save.hero];

  const tap = (id: CardId) => {
    sfx("open");
    setOpen(id);
  };

  const quickEquip = (id: CardId) => {
    if (save.deck.length < DECK_SIZE) {
      sfx("deploy");
      onChange({ ...save, deck: [...save.deck, id] });
    } else {
      sfx("open");
      setPicking(id);
    }
  };

  const swapCards = (incoming: CardId, targetInDeck: CardId) => {
    if (incoming === targetInDeck) return;
    sfx("deploy");
    if (save.deck.includes(incoming)) {
      // tukar posisi dua kartu yang sama-sama di pasukan
      onChange({
        ...save,
        deck: save.deck.map((d) => (d === incoming ? targetInDeck : d === targetInDeck ? incoming : d)),
      });
    } else {
      onChange({
        ...save,
        deck: save.deck.map((d) => (d === targetInDeck ? incoming : d)),
      });
    }
    setPicking(null);
  };

  const tile = (id: CardId, inDeck: boolean, w = 92) => {
    const unlocked = isUnlocked(save, id);
    const isDropTarget = inDeck && dragId !== null && dragId !== id && overSlot === id;
    return (
      <div
        key={id}
        draggable={unlocked}
        onDragStart={(e) => {
          if (!unlocked) return;
          setDragId(id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", id);
        }}
        onDragEnd={() => {
          setDragId(null);
          setOverSlot(null);
        }}
        onDragOver={(e) => {
          if (!inDeck || !dragId || dragId === id) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (overSlot !== id) setOverSlot(id);
        }}
        onDragLeave={() => {
          if (overSlot === id) setOverSlot(null);
        }}
        onDrop={(e) => {
          if (!inDeck) return;
          e.preventDefault();
          const dropped = (dragId || e.dataTransfer.getData("text/plain")) as CardId;
          setDragId(null);
          setOverSlot(null);
          if (dropped && isUnlocked(save, dropped)) swapCards(dropped, id);
        }}
        className={`relative flex flex-col items-center gap-1 transition-opacity ${dragId === id ? "opacity-50" : ""}`}
      >
        <button onClick={() => tap(id)} title={CARDS[id].name} className="group relative flex flex-col items-center gap-1">
          <div
            className={`rounded-xl transition-transform duration-150 group-hover:-translate-y-1 ${
              isDropTarget ? "scale-105 ring-4 ring-gold" : inDeck && dragId && dragId !== id ? "ring-2 ring-gold/55" : ""
            }`}
          >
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
        {!inDeck && unlocked && (
          <button
            onClick={() => quickEquip(id)}
            className="btn btn-blue mt-0.5 w-full py-0.5 text-[13px] leading-tight"
            style={{ maxWidth: w }}
          >
            Pakai
          </button>
        )}
      </div>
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
      {hero.lore && (
        <p className="mt-1.5 border-t border-white/15 pt-1.5 pb-1.5 text-center font-body text-[12px] italic leading-snug text-[#f6e8c2]/90">
          “{hero.lore}”
        </p>
      )}
    </section>
  );

  const deckW = wide ? 96 : 92;
  const deck = (
    <section className="shrink-0">
      <div className="flex items-baseline justify-between text-white">
        <h3 className={`font-display text-2xl font-extrabold ${dragId ? "text-gold" : ""}`}>
          {dragId ? "Lepas di kartu pasukan" : `Pasukan ${save.deck.length}/${DECK_SIZE}`}
        </h3>
        <span className="flex items-center gap-1 text-[14px]">
          rata-rata <Icon name="gem" size={16} /> <b className="num text-base font-normal">{avg.toFixed(1)}</b>
        </span>
      </div>
      <div className={`mt-1.5 grid grid-cols-3 justify-items-center gap-y-2.5 rounded-2xl border-[3px] bg-[#1d2848] py-2.5 transition-colors ${dragId ? "border-gold" : "border-ink"}`}>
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
      <button onClick={() => setBook(true)} className="btn btn-red mb-2 w-full py-1.5 text-[17px]">
        Buku Musuh
      </button>
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-2xl font-extrabold text-white">
          Koleksi {PLAYER_CARDS.filter((c) => isUnlocked(save, c)).length}/{PLAYER_CARDS.length}
        </h3>
        {wide && <span className="text-xs text-white/70">Seret kartu ke Pasukan atau tekan Pakai</span>}
      </div>
      <div className="mt-2 grid justify-items-center gap-y-3" style={{ gridTemplateColumns: wide ? "repeat(auto-fill, minmax(120px, 1fr))" : "repeat(4, 1fr)" }}>
        {bench.map((id) => tile(id, false, wide ? 104 : 84))}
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

      {book && <Bestiary level={save.level} showAll={save.unlockAll} onClose={() => setBook(false)} />}

      {picking && (
        <Modal onClose={() => setPicking(null)}>
          <h3 className="font-display text-2xl font-extrabold">Tukar pasukan</h3>
          <p className="mt-0.5 text-sm">Pilih kartu di pasukan untuk diganti dengan <b>{CARDS[picking].name}</b></p>
          <div className="mt-3 grid grid-cols-3 justify-items-center gap-2.5">
            {save.deck.map((d) => (
              <button
                key={d}
                onClick={() => swapCards(picking, d)}
                className="group flex flex-col items-center rounded-xl p-1 transition-transform hover:-translate-y-1 active:scale-95"
              >
                <div className="rounded-xl ring-2 ring-transparent transition group-hover:ring-gold">
                  <CardFace id={d} w={82} level={cardLevel(save, d)} />
                </div>
              </button>
            ))}
          </div>
          <button onClick={() => setPicking(null)} className="btn btn-parch mt-4 w-full py-2 text-lg">
            Batal
          </button>
        </Modal>
      )}

      {open && <CardDetail key={open} id={open} save={save} onChange={onChange} onClose={() => setOpen(null)} onOpen={setOpen} />}
      {!open && <NavBar tab="cards" onTab={onTab} badge={upgradableCount(save)} />}
    </div>
  );
}
