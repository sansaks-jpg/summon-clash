import { BG, CASTLE_ME, SHEETS } from "../game/assets";
import { CARDS, CHEST_CROWNS, PLAYER_CARDS, UNLOCK_AT, getOpponent, upgradeCost, MAX_CARD_LEVEL, rankFor } from "../game/data";
import { isUnlocked, today, type Save } from "../game/save";
import { CardFace, Icon, Portrait, Toggle } from "./bits";

export function canUpgradeAny(s: Save) {
  return s.deck.some((id) => (s.levels[id] ?? 1) < MAX_CARD_LEVEL && s.gold >= upgradeCost(s.levels[id] ?? 1));
}

interface Props {
  save: Save;
  onPlay: () => void;
  onDeck: () => void;
  onToggle: (k: "music" | "sound") => void;
}

export default function Menu({ save, onPlay, onDeck, onToggle }: Props) {
  const opp = getOpponent(save.level);
  const nextUnlock = PLAYER_CARDS.find((c) => !isUnlocked(save, c));
  const rank = rankFor(save.trophies);
  const bossIn = (5 - (save.level % 5)) % 5;

  return (
    <div className="relative h-full w-full" style={{ backgroundImage: `url(${BG})`, backgroundSize: "cover" }}>
      <header className="flex items-center gap-2 p-3">
        <div className="panel flex items-center gap-1.5 !rounded-xl px-3 py-1 font-display text-lg">
          <Icon name="cup" /> {save.trophies}
        </div>
        <div className="panel flex items-center gap-1.5 !rounded-xl px-3 py-1 font-display text-lg">
          <Icon name="coin" /> {save.gold}
        </div>
        <div className="ml-auto flex gap-2">
          <Toggle icon="note" label="Musik" on={save.music} onClick={() => onToggle("music")} />
          <Toggle icon="speaker" label="Efek suara" on={save.sound} onClick={() => onToggle("sound")} />
        </div>
      </header>

      <h1 className="outline-text mt-1 text-center font-display text-[62px] leading-[0.92]">
        SUMMON
        <br />
        <span className="text-gold">CLASH</span>
      </h1>

      <div className="relative mx-auto mt-1 h-[150px] w-[360px]">
        <img src={CASTLE_ME} alt="" className="absolute bottom-0 left-1/2 h-[150px] -translate-x-1/2" />
        {[["cat", "left-6"], ["owl", "right-6"]].map(([k, pos]) => (
          <div key={k} className={`bob absolute bottom-[-10px] ${pos}`} style={{ transform: undefined }}>
            <div style={{ transform: k === "owl" ? "scaleX(-1)" : undefined }}>
              <Portrait icon={k as "cat"} size={100} />
            </div>
          </div>
        ))}
      </div>

      <section className="panel mx-4 mt-5 p-3">
        <div className="flex gap-3">
          <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-[3px] border-ink bg-[#d9715f]">
            <div
              style={{ width: 100, height: 100, backgroundImage: `url(${SHEETS[opp.face]})`, backgroundSize: "400% 200%" }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between font-display">
              <span className="text-2xl leading-none">Babak {save.level}</span>
              <span className={`rounded-md border-2 border-ink px-2 text-sm text-white ${opp.isBoss ? "bg-blood" : "bg-wood"}`}>
                {opp.isBoss ? "BOS" : bossIn === 1 ? "Bos di babak depan" : `Bos ${bossIn} babak lagi`}
              </span>
            </div>
            <div className="mt-1 font-display text-[17px] leading-tight text-blood">
              {opp.name}, {opp.title}
            </div>
            <p className="mt-0.5 text-[13px] leading-snug">{opp.tip}</p>
          </div>
        </div>
        {opp.modifier.id !== "none" && (
          <div className="mt-2 rounded-lg border-2 border-ink bg-gold px-2 py-1 text-[13px]">
            <b className="font-display font-normal">{opp.modifier.name}:</b> {opp.modifier.desc}
          </div>
        )}
      </section>

      <section className="mx-4 mt-3 flex items-stretch gap-2">
        <div className="panel flex-1 px-3 py-2">
          <div className="flex items-center justify-between font-display text-[15px]">
            <span>Peti Mahkota</span>
            <span>
              {save.chest}/{CHEST_CROWNS}
            </span>
          </div>
          <div className="mt-1 flex gap-1">
            {Array.from({ length: CHEST_CROWNS }, (_, i) => (
              <div key={i} className={`flex h-7 flex-1 items-center justify-center rounded-md border-2 border-ink ${i < save.chest ? "bg-wood-dark" : "bg-parch-light"}`}>
                <Icon name="crown" size={17} className={i < save.chest ? "" : "opacity-20 grayscale"} />
              </div>
            ))}
          </div>
        </div>
        {nextUnlock && (
          <div className="panel flex w-[132px] items-center gap-2 px-2 py-1">
            <CardFace id={nextUnlock} w={42} locked />
            <div className="text-[11px] leading-tight">
              <b className="font-display text-[13px] font-normal">{CARDS[nextUnlock].name}</b>
              <br />
              Menangkan babak {UNLOCK_AT[nextUnlock]}
            </div>
          </div>
        )}
      </section>

      <p className="outline-text mt-4 text-center font-display text-xl">
        Pangkat: <span className="text-gold">{rank.name}</span>
        {rank.next && <span className="block text-base">{rank.next[0] - save.trophies} trofi lagi jadi {rank.next[1]}</span>}
      </p>

      <div className="absolute inset-x-4 bottom-6">
        <div className="mb-2 flex justify-center gap-2 font-display text-sm">
          {save.streak > 1 && <span className="rounded-full border-2 border-ink bg-blood px-3 text-white">Menang beruntun {save.streak}x</span>}
          {save.lastWinDay !== today() && <span className="rounded-full border-2 border-ink bg-parch-light px-3">Kemenangan pertama hari ini: emas 2x</span>}
        </div>
        <div className="flex gap-3">
          <button onClick={onDeck} className="btn btn-blue relative w-[132px] text-xl">
            Pasukan
            {canUpgradeAny(save) && <span className="absolute -right-2 -top-2 h-5 w-5 rounded-full border-[3px] border-ink bg-blood" />}
          </button>
          <button onClick={onPlay} className="btn flex h-[76px] flex-1 items-center justify-center gap-3 text-4xl">
            <Icon name="sword" size={34} /> TEMPUR
          </button>
        </div>
      </div>
    </div>
  );
}
