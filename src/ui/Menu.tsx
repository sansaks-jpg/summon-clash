import { KEYART } from "../game/art-urls";
import { CARDS, CHEST_CROWNS, HEROES, KINDS, PLAYER_CARDS, UNLOCK_AT, getOpponent, rankFor, chapterInfo } from "../game/data";
import { isUnlocked, today, upgradableCount, type Save } from "../game/save";
import { BottomNav, CardFace, Chest, Gold, Icon, Portrait, Toggle, type Tab } from "./bits";

interface Props {
  save: Save;
  onPlay: () => void;
  onTab: (t: Tab) => void;
  onDaily: () => void;
  onToggle: (k: "music" | "sound") => void;
}

export default function Menu({ save, onPlay, onTab, onDaily, onToggle }: Props) {
  const opp = getOpponent(save.level);
  const rank = rankFor(save.trophies);
  const nextUnlock = PLAYER_CARDS.find((c) => !isUnlocked(save, c));
  const winsLeft = nextUnlock ? UNLOCK_AT[nextUnlock]! - save.level + 1 : 0;
  const daily = save.lastDaily !== today() && save.level > 1;
  const hero = HEROES[save.hero];
  const newbie = save.level === 1;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1d2240]">
      <img src={KEYART} alt="" className="absolute -top-14 left-0 h-[800px] w-full object-cover" />
      <div className="absolute inset-x-0 top-0 h-[260px] bg-gradient-to-b from-[#101a46]/70 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[350px] bg-gradient-to-t from-[#171230] via-[#171230]/85 to-transparent" />

      <header className="relative flex items-center gap-2 p-2.5">
        <div className="pill" title={rank.next ? `${rank.next[0] - save.trophies} trofi lagi jadi ${rank.next[1]}` : rank.name}>
          <Icon name="cup" size={22} /> {save.trophies}
          <span className="text-[12px] text-gold">{rank.name}</span>
        </div>
        <Gold value={save.gold} />
        <div className="ml-auto flex gap-1.5">
          <Toggle icon="note" label="Musik" on={save.music} onClick={() => onToggle("music")} />
          <Toggle icon="speaker" label="Efek suara" on={save.sound} onClick={() => onToggle("sound")} />
        </div>
      </header>

      <h1 className="relative mt-1 text-center font-display leading-[0.86]">
        <span className="outline-text block text-[64px] drop-shadow-[0_6px_0_#2a1a10]">SUMMON</span>
        <span className="outline-text block text-[78px] !text-gold drop-shadow-[0_7px_0_#2a1a10]">CLASH</span>
      </h1>
      <p className="relative mx-auto mt-2 w-fit rounded-full border-2 border-ink bg-blood px-4 font-display text-[15px] text-white">
        Kumpulkan pasukan. Rebut takhta!
      </p>

      {/* tombol samping */}
      {!newbie && (
        <>
          <button onClick={onDaily} disabled={!daily} className="absolute left-2 top-[250px] flex w-[78px] flex-col items-center font-display text-[13px] transition-transform active:scale-95">
            <span className={daily ? "drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)]" : "opacity-60 grayscale"}>
              <Chest tier="wood" size={68} />
            </span>
            <span className={`-mt-1 rounded-full border-2 border-ink px-2 text-white ${daily ? "bg-leaf" : "bg-[#555]"}`}>{daily ? "GRATIS!" : "Besok"}</span>
          </button>
          <button onClick={() => onTab("cards")} className="absolute right-2 top-[250px] flex w-[78px] flex-col items-center font-display text-[13px]">
            <span className="flex h-[62px] w-[62px] items-center justify-center overflow-hidden rounded-full border-[3px] border-ink" style={{ background: hero.color }}>
              <Portrait icon={hero.face} size={66} />
            </span>
            <span className="-mt-2 rounded-full border-2 border-ink bg-parch-light px-2">Hero</span>
          </button>
        </>
      )}

      <div className="absolute inset-x-3 bottom-[76px] flex flex-col gap-2.5">
        {/* hadiah berikutnya: alasan untuk main lagi */}
        <div className="flex gap-2">
          {nextUnlock && (
            <button onClick={() => onTab("cards")} className="panel flex flex-1 items-center gap-2 px-2 py-1.5 text-left transition-transform active:scale-[0.98]">
              <div>
                <CardFace id={nextUnlock} w={50} />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] uppercase text-blood">Kartu baru berikutnya</div>
                <div className="font-display text-lg leading-tight">{CARDS[nextUnlock].name}</div>
                <div className="text-[12px]">{winsLeft <= 1 ? "Menang 1x lagi!" : `${winsLeft} kemenangan lagi`}</div>
              </div>
            </button>
          )}
          <div className={`panel flex flex-col items-center justify-center px-2 py-1 ${nextUnlock ? "w-[124px]" : "flex-1"}`}>
            <Chest tier="gold" size={46} />
            <div className="relative mt-0.5 h-4 w-full overflow-hidden rounded-full border-2 border-ink bg-[#2b2036]">
              <div className="h-full bg-gold" style={{ width: `${(save.chest / CHEST_CROWNS) * 100}%` }} />
            </div>
            <div className="flex items-center gap-1 font-display text-[12px]">
              <Icon name="crown" size={13} /> {save.chest}/{CHEST_CROWNS}
            </div>
          </div>
        </div>

        {save.streak > 1 && (
          <div className="mx-auto -my-1 rounded-full border-2 border-ink bg-blood px-3 font-display text-sm text-white">
            Menang beruntun {save.streak}x · bonus emas
          </div>
        )}

        <button onClick={onPlay} className="btn btn-green shine flex h-[86px] w-full flex-col items-center justify-center !rounded-2xl">
          <span className="outline-text flex items-center gap-2 text-[42px] leading-none">
            <Icon name="sword" size={36} /> {newbie ? "MAIN!" : "TEMPUR"}
          </span>
          <span className="mt-0.5 text-[14px]">
            {chapterInfo(opp.chapter).name} · Babak {save.level}
            {opp.kind !== "normal" && ` · ${KINDS[opp.kind].name}`}
          </span>
        </button>
      </div>

      <BottomNav tab="home" onTab={onTab} badge={upgradableCount(save)} />
    </div>
  );
}
