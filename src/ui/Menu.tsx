import { useEffect } from "react";
import { KEYART, KEYART_WIDE } from "../game/art-urls";
import { CARDS, CHEST_CROWNS, HEROES, KINDS, PLAYER_CARDS, UNLOCK_AT, chapterInfo, getOpponent, rankFor, type CardId } from "../game/data";
import { isUnlocked, today, upgradableCount, type Save } from "../game/save";
import { BAR, CardFace, Chest, Gold, Icon, NavBar, Portrait, RAIL, Toggle, type Tab } from "./bits";
import { useStage } from "./stage";

interface Props {
  save: Save;
  onPlay: () => void;
  onTab: (t: Tab, focus?: CardId) => void;
  onDaily: () => void;
  onToggle: (k: "music" | "sound") => void;
}

export default function Menu({ save, onPlay, onTab, onDaily, onToggle }: Props) {
  const { wide } = useStage();
  const opp = getOpponent(save.level);
  const rank = rankFor(save.trophies);
  const nextUnlock = PLAYER_CARDS.find((c) => !isUnlocked(save, c));
  const winsLeft = nextUnlock ? UNLOCK_AT[nextUnlock]! - save.level + 1 : 0;
  const daily = save.lastDaily !== today() && save.level > 1;
  const hero = HEROES[save.hero];
  const newbie = save.level === 1;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement) && !save.pending.length) onPlay();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const title = (
    <div className="text-center">
      <h1 className={`outline-text font-display font-extrabold leading-[0.9] !text-[#ffd968] drop-shadow-[0_6px_6px_rgba(0,0,0,0.5)] ${wide ? "text-[84px] [-webkit-text-stroke-width:9px]" : "text-[58px] [-webkit-text-stroke-width:7px]"}`}>
        Summon Clash
      </h1>
      <div className={`ribbon mt-1 ${wide ? "text-2xl" : "text-lg"}`}>Rebut Takhta</div>
    </div>
  );

  const status = (
    <div className="flex items-center gap-2">
      <div className="pill" title={rank.next ? `${rank.next[0] - save.trophies} trofi lagi jadi ${rank.next[1]}` : rank.name}>
        <Icon name="cup" size={24} /> {save.trophies}
        <span className="font-display text-[14px] font-bold text-gold">{rank.name}</span>
      </div>
      <Gold value={save.gold} />
      <div className="ml-auto flex gap-2">
        <Toggle icon="note" label="Musik" on={save.music} onClick={() => onToggle("music")} />
        <Toggle icon="speaker" label="Efek suara" on={save.sound} onClick={() => onToggle("sound")} />
      </div>
    </div>
  );

  const rewards = (
    <div className="flex items-stretch gap-2">
      {nextUnlock && (
        <button onClick={() => onTab("cards", nextUnlock)} className="panel flex flex-1 items-center gap-3 px-2.5 py-2 text-left transition-transform hover:-translate-y-0.5 active:scale-[0.98]">
          <CardFace id={nextUnlock} w={wide ? 64 : 48} />
          <span className="min-w-0 leading-tight">
            <span className="block text-[12px] font-extrabold text-blood">Kartu baru berikutnya</span>
            <span className="block font-display text-[22px] font-extrabold leading-tight">{CARDS[nextUnlock].name}</span>
            <span className="block text-[13px]">{winsLeft <= 1 ? "Menang 1x lagi!" : `${winsLeft} kemenangan lagi`} · Lihat ›</span>
          </span>
        </button>
      )}
      <div className={`panel flex flex-col items-center justify-center px-2.5 py-1.5 ${nextUnlock ? "w-[112px]" : "flex-1"}`} title="Kumpulkan mahkota untuk membuka peti">
        <Chest tier="gold" size={wide ? 54 : 42} />
        <div className="relative mt-0.5 h-3.5 w-full overflow-hidden rounded-[4px] border-2 border-ink bg-[#1a1420]">
          <div className="h-full bg-gold" style={{ width: `${(save.chest / CHEST_CROWNS) * 100}%` }} />
        </div>
        <div className="num flex items-center gap-1 text-[12px]">
          <Icon name="crown" size={14} /> {save.chest}/{CHEST_CROWNS}
        </div>
      </div>
    </div>
  );

  const extras = !newbie && (
    <div className="flex gap-2">
      <button onClick={onDaily} disabled={!daily} className={`btn flex h-12 flex-1 items-center justify-center gap-2 text-lg leading-none ${daily ? "btn-parch" : "btn-night"}`}>
        <span className={daily ? "bob" : "opacity-50 grayscale"}><Chest tier="wood" size={44} /></span>
        {daily ? "Peti harian gratis" : "Peti: besok"}
      </button>
      <button onClick={() => onTab("cards")} className="btn btn-night flex h-12 flex-1 items-center justify-center gap-2 text-lg leading-none">
        <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-ink" style={{ background: hero.color }}>
          <Portrait icon={hero.face} size={42} />
        </span>
        <span className="text-left">{hero.name}<span className="block text-[13px] font-bold text-gold">{hero.skill}</span></span>
      </button>
    </div>
  );

  const streak = save.streak > 1 && (
    <div className="ribbon mx-auto text-[16px]">Menang beruntun {save.streak}x · bonus emas</div>
  );

  const playBtn = (
    <button onClick={onPlay} className={`btn btn-green shine flex w-full flex-col items-center justify-center !rounded-[14px] ${wide ? "h-[112px]" : "h-[76px]"}`}>
      <span className={`flex items-center gap-3 leading-none ${wide ? "text-[58px]" : "text-[44px]"}`}>
        <Icon name="sword" size={wide ? 50 : 38} /> {newbie ? "Mulai!" : "Tempur"}
      </span>
      <span className="mt-0.5 font-body text-[14px]">
        {chapterInfo(opp.chapter).name} · Babak {save.level}
        {opp.kind !== "normal" && ` · ${KINDS[opp.kind].name}`}
        {wide && " · Enter"}
      </span>
    </button>
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1d2240]">
      {wide ? (
        <>
          <img src={KEYART_WIDE} alt="" className="absolute inset-0 h-full w-full object-cover object-left" style={{ left: RAIL / 2 }} />
          <div className="absolute inset-y-0 right-0 w-[620px] bg-gradient-to-l from-[#120d22]/90 via-[#120d22]/60 to-transparent" />
          <div className="absolute inset-y-0 right-8 flex w-[440px] flex-col py-5">
            {status}
            <div className="mt-8">{title}</div>
            <div className="mt-auto flex flex-col gap-4 pb-2">
              {streak}
              {rewards}
              {extras}
              {playBtn}
            </div>
          </div>
        </>
      ) : (
        <>
          <img src={KEYART} alt="" className="absolute -top-[104px] left-0 h-[800px] w-full object-cover" />
          <div className="absolute inset-x-0 top-0 h-[210px] bg-gradient-to-b from-[#0f1640]/80 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-[400px] bg-gradient-to-t from-[#140f28] via-[#140f28]/80 to-transparent" />
          <header className="relative p-2.5">
            {status}
            <div className="mt-2">{title}</div>
          </header>
          <div className="absolute inset-x-3 flex flex-col gap-2.5" style={{ bottom: BAR + 12 }}>
            {streak}
            {rewards}
            {extras}
            {playBtn}
          </div>
        </>
      )}
      <NavBar tab="home" onTab={onTab} badge={upgradableCount(save)} />
    </div>
  );
}
