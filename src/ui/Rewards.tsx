import { useEffect, useState } from "react";
import { CARDS, HEROES, RARITY, rarityOf } from "../game/data";
import { cardCopies, cardLevel, type CardDrop, type Pending, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { AnimSprite, CardFace, Chest, CopyBar, Icon } from "./bits";

export default function Rewards({ save, onClaim }: { save: Save; onClaim: (choice?: number) => void }) {
  const p = save.pending[0];
  if (!p) return null;
  return (
    <div
      className="absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden px-4 text-white"
      style={{ background: "radial-gradient(circle at 50% 42%, rgba(56, 72, 132, 0.94), rgba(16, 14, 34, 0.98) 72%)" }}
    >
      <Step key={save.pending.length} p={p} save={save} onClaim={onClaim} />
    </div>
  );
}

function Step({ p, save, onClaim }: { p: Pending; save: Save; onClaim: (choice?: number) => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const [shown, setShown] = useState(-1); // peti: -1 tertutup, lalu kartu ke-n
  useEffect(() => sfx(p.kind === "chest" ? "deploy" : p.kind === "draft" ? "open" : "unlock"), [p]);

  if (p.kind === "unlock" || p.kind === "hero") {
    const card = p.kind === "unlock" ? CARDS[p.card] : null;
    const hero = p.kind === "hero" ? HEROES[p.hero] : null;
    return (
      <div className="relative flex flex-col items-center text-center">
        <div className="outline-text pop font-display text-5xl font-extrabold !text-gold">{card ? "Kartu baru!" : "Hero baru!"}</div>
        <div className="pop mt-4" style={{ animationDelay: ".1s" }}>
          {p.kind === "unlock" ? (
            <CardFace id={p.card} w={170} />
          ) : (
            <div className="flex h-[180px] w-[180px] items-center justify-center overflow-hidden rounded-full border-4 border-gold" style={{ background: hero!.color }}>
              <AnimSprite icon={hero!.face} size={180} attack />
            </div>
          )}
        </div>
        <div className="mt-3 font-display text-3xl">{card?.name ?? hero!.name}</div>
        {card && (
          <div className="font-display" style={{ color: RARITY[rarityOf(card.id)].light }}>
            {RARITY[rarityOf(card.id)].name} · {card.cost} kristal
          </div>
        )}
        <p className="mt-1 max-w-[300px] text-[15px]">
          {card ? `${card.role}. Unggulan: ${card.good}.` : `Jurus ${hero!.skill}: ${hero!.desc} Ganti hero di menu Kartu.`}
        </p>
        {card && save.deck.includes(card.id) && <p className="mt-1 text-[13px] text-[#8dfa8a]">Sudah masuk pasukanmu</p>}
        <button onClick={() => onClaim()} className="btn btn-green mt-6 w-[220px] py-2 text-2xl">Lanjut</button>
      </div>
    );
  }

  const tile = (d: CardDrop, w: number) => (
    <>
      <CardFace id={d.id} w={w} level={cardLevel(save, d.id)} />
      <div className="outline-text relative mt-0.5 font-display text-2xl leading-none">x{d.n}</div>
    </>
  );

  if (p.kind === "draft") {
    const sel = pick !== null ? p.options[pick] : null;
    return (
      <div className="relative flex w-full max-w-[460px] flex-col items-center text-center">
        <div className="outline-text pop font-display text-5xl font-extrabold !text-gold">Pilih 1 hadiah</div>
        <p className="text-sm">Salinan kartu dipakai untuk naik level</p>
        <div className="mt-5 flex w-full justify-center gap-3">
          {p.options.map((d, i) => (
            <button
              key={d.id}
              onClick={() => {
                sfx("select");
                setPick(i);
              }}
              aria-pressed={pick === i}
              className={`pop flex w-[124px] flex-col items-center rounded-2xl border-[3px] p-2 transition-transform ${pick === i ? "-translate-y-2 border-gold bg-gold/20" : "border-white/20 bg-white/5"}`}
              style={{ animationDelay: `${i * 0.08}s` }}
            >
              {tile(d, 96)}
              <div className="mt-1 w-full text-ink">
                <CopyBar have={cardCopies(save, d.id)} level={cardLevel(save, d.id)} gain={pick === i ? d.n : 0} />
              </div>
              <div className="mt-1 text-[11px]">{save.deck.includes(d.id) ? "Di pasukan" : "Cadangan"}</div>
            </button>
          ))}
        </div>
        <button disabled={!sel} onClick={() => onClaim(pick!)} className="btn btn-green mt-6 w-[260px] py-2 text-2xl">
          {sel ? `Ambil ${CARDS[sel.id].name}` : "Ketuk satu kartu"}
        </button>
      </div>
    );
  }

  const done = shown >= p.cards.length;
  const drop = p.cards[shown];
  const advance = () => {
    if (done) return;
    // setelah kartu terakhir masih ada satu ketukan menuju ringkasan
    sfx(shown < 0 ? "chest" : "reveal");
    if (shown >= 0) sfx("coin");
    setShown((n) => n + 1);
  };
  return (
    <div className="relative flex w-full max-w-[460px] flex-col items-center text-center" onClick={advance}>
      <div className="outline-text pop font-display text-5xl font-extrabold !text-gold">{p.title}</div>
      {p.lucky && <div className="pop mt-1 rounded-full border-2 border-ink bg-gold px-3 font-display text-lg font-extrabold text-ink">★ Naik tingkat! Isinya lebih banyak ★</div>}
      {!done && (
        <>
          <div className="mt-4 flex h-[190px] items-center justify-center">
            {shown < 0 ? (
              <Chest tier={p.tier} size={210} />
            ) : (
              <div key={shown} className="pop flex flex-col items-center">
                {tile(drop, 110)}
              </div>
            )}
          </div>
          {shown >= 0 && (
            <>
              <div className="font-display text-xl">{CARDS[drop.id].name}</div>
              <Chest tier={p.tier} open size={120} />
            </>
          )}
          <button onClick={(e) => { e.stopPropagation(); advance(); }} className="btn mt-4 w-[240px] py-2 text-2xl">{shown < 0 ? "Buka peti!" : `Lanjut (${p.cards.length - shown - 1} lagi)`}</button>
        </>
      )}
      {done && (
        <>
          <div className="pop mt-4 flex items-center gap-2 font-display text-3xl">
            <Icon name="coin" size={34} /> +{p.gold}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            {p.cards.map((d, i) => (
              <div key={d.id} className="pop flex w-[90px] flex-col items-center" style={{ animationDelay: `${i * 0.06}s` }}>
                {tile(d, 80)}
              </div>
            ))}
          </div>
          <button onClick={(e) => { e.stopPropagation(); onClaim(); }} className="btn btn-green mt-6 w-[220px] py-2 text-2xl">Ambil semua</button>
        </>
      )}
    </div>
  );
}
