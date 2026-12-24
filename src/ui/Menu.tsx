import { useEffect } from "react";
import { KEYART, KEYART_WIDE } from "../game/art-urls";
import { CARDS, CHEST_CROWNS, HEROES, KINDS, PLAYER_CARDS, UNLOCK_AT, chapterInfo, getOpponent, rankFor, type CardId } from "../game/data";
import { isUnlocked, today, upgradableCount, type Save } from "../game/save";
import { QUESTS } from "../game/meta";
import { TOWER_UNLOCK } from "../game/tower";
import { BAR, CardFace, Chest, Gold, Icon, IconButton, NavBar, Portrait, RAIL, type Tab } from "./bits";
import { useStage } from "./stage";

interface Props {
  save: Save;
  onPlay: () => void;
  onTab: (t: Tab, focus?: CardId) => void;
  onQuests: () => void;
  onTower: () => void;
  onHelp: () => void;
  onSettings: () => void;
  /** ada dialog terbuka: Enter tidak memulai permainan */
  blocked: boolean;
}

export default function Menu({ save, onPlay, onTab, onQuests, onTower, onHelp, onSettings, blocked }: Props) {
  const { wide } = useStage();
  const opp = getOpponent(save.level);
  const rank = rankFor(save.trophies);
  const nextUnlock = PLAYER_CARDS.find((c) => !isUnlocked(save, c));
  const winsLeft = nextUnlock ? UNLOCK_AT[nextUnlock]! - save.level + 1 : 0;
  const daily = save.lastDaily !== today() && save.level > 1;
  const quests = save.questDay === today() ? save.quests : [];
  // ada sesuatu yang menunggu diambil: hadiah harian atau misi yang sudah penuh
  const alert = daily || quests.some((q) => !q.claimed && q.progress >= QUESTS[q.id].goal);
  const towerOpen = save.level > TOWER_UNLOCK;
  const hero = HEROES[save.hero];
  const newbie = save.level === 1;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement) && !save.pending.length && !blocked) onPlay();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const title = (
    <h1
      className={`outline-text whitespace-nowrap text-center font-display font-extrabold leading-[0.9] !text-[#ffd968] drop-shadow-[0_6px_6px_rgba(0,0,0,0.5)] ${
        wide ? "text-[62px] [-webkit-text-stroke-width:7px]" : "text-[50px] [-webkit-text-stroke-width:6px]"
      }`}
    >
      Summon Clash
    </h1>
  );

  const status = (
    <div className="flex items-center gap-2">
      <div className="pill" title={rank.next ? `${rank.next[0] - save.trophies} trofi lagi jadi ${rank.next[1]}` : rank.name}>
        <Icon name="cup" size={22} /> {save.trophies}
        <span className="font-display text-[13px] font-bold text-gold">{rank.name}</span>
      </div>
      <Gold value={save.gold} />
      <div className="ml-auto flex gap-1.5">
        <IconButton name="help" label="Cara main" onClick={onHelp} />
        <IconButton name="gear" label="Pengaturan" onClick={onSettings} />
      </div>
    </div>
  );

  const rewards = (
    <div className={`flex items-stretch ${wide ? "gap-2" : "gap-1.5"}`}>
      {nextUnlock && (
        <button
          onClick={() => onTab("cards", nextUnlock)}
          className={`panel flex flex-1 items-center text-left transition-transform hover:-translate-y-0.5 active:scale-[0.98] ${
            wide ? "gap-3 px-2.5 py-2" : "gap-2 px-2 py-1.5"
          }`}
        >
          <CardFace id={nextUnlock} w={wide ? 58 : 38} />
          <span className="min-w-0 leading-tight">
            <span className={`block font-extrabold text-blood ${wide ? "text-[12px]" : "text-[11px]"}`}>Kartu berikutnya</span>
            <span className={`block truncate font-display font-extrabold leading-tight ${wide ? "text-[21px]" : "text-[18px]"}`}>{CARDS[nextUnlock].name}</span>
            <span className={`block ${wide ? "text-[13px]" : "text-[11px]"}`}>{winsLeft <= 1 ? "Menang 1 kali lagi" : `Menang ${winsLeft} kali lagi`} ›</span>
          </span>
        </button>
      )}
      <div
        className={`panel flex flex-col items-center justify-center ${
          nextUnlock ? (wide ? "w-[106px] px-2.5 py-1.5" : "w-[88px] px-2 py-1") : "flex-1 px-2.5 py-1.5"
        }`}
        title="Kumpulkan mahkota untuk membuka peti"
      >
        <Chest tier="gold" size={wide ? 50 : 34} />
        <div className="relative mt-0.5 h-3 w-full overflow-hidden rounded-[4px] border-2 border-ink bg-[#1a1420]">
          <div className="h-full bg-gold" style={{ width: `${(save.chest / CHEST_CROWNS) * 100}%` }} />
        </div>
        <div className={`num flex items-center gap-0.5 ${wide ? "text-[12px]" : "text-[11px]"}`}>
          <Icon name="crown" size={12} /> {save.chest}/{CHEST_CROWNS}
        </div>
      </div>
    </div>
  );

  const extras = !newbie && (
    <div className={`flex ${wide ? "gap-2" : "gap-1.5"}`}>
      <button
        onClick={onQuests}
        className={`btn flex flex-1 items-center justify-center leading-none ${wide ? "h-12 gap-2 text-lg" : "h-10 gap-1 text-[14px]"} ${alert ? "btn-parch" : "btn-night"}`}
      >
        <span className={alert ? "bob" : ""}>
          <Chest tier="wood" size={wide ? 36 : 28} />
        </span>
        <span className="text-left">
          Misi
          <span className={`num block ${wide ? "text-[12px]" : "text-[11px]"}`}>{quests.length ? `${quests.filter((q) => q.claimed).length}/3` : "baru!"}</span>
        </span>
      </button>
      <button
        onClick={onTower}
        disabled={!towerOpen}
        className={`btn flex flex-1 items-center justify-center leading-none ${wide ? "h-12 gap-2 text-lg" : "h-10 gap-1 text-[14px]"} ${towerOpen ? "btn-blue" : "btn-night"}`}
      >
        <Icon name={towerOpen ? "crown" : "lock"} size={wide ? 30 : 22} />
        <span className="text-left">
          Menara
          <span className={`block font-bold ${wide ? "text-[12px]" : "text-[11px]"}`}>
            {!towerOpen ? `Stage ${TOWER_UNLOCK + 1}` : save.tower ? `Lantai ${save.tower.floor}` : `Rekor ${save.towerBest}`}
          </span>
        </span>
      </button>
      <button
        onClick={() => onTab("cards")}
        className={`btn btn-night flex flex-1 items-center justify-center leading-none ${wide ? "h-12 gap-2 text-lg" : "h-10 gap-1.5 text-[15px]"}`}
      >
        <span
          className={`flex items-center justify-center overflow-hidden rounded-full border-2 border-ink ${wide ? "h-9 w-9" : "h-7 w-7"}`}
          style={{ background: hero.color }}
        >
          <Portrait icon={hero.face} size={wide ? 38 : 30} />
        </span>
        <span className="text-left">
          Hero<span className={`block font-bold text-gold ${wide ? "text-[12px]" : "text-[11px]"}`}>{hero.name}</span>
        </span>
      </button>
    </div>
  );

  const playBtn = (
    <button
      onClick={onPlay}
      className={`btn btn-green shine flex w-full flex-col items-center justify-center !rounded-[14px] ${wide ? "h-[104px]" : "h-[64px]"}`}
    >
      <span className={`flex items-center gap-2.5 leading-none ${wide ? "text-[54px]" : "text-[38px]"}`}>
        <Icon name="sword" size={wide ? 46 : 32} /> {newbie ? "Mulai" : "Main"}
      </span>
      <span className={`mt-0.5 font-body ${wide ? "text-[14px]" : "text-[12px]"}`}>
        Stage {save.level} · {chapterInfo(opp.chapter).name}
        {opp.kind !== "normal" && ` · ${KINDS[opp.kind].name}`}
        {save.streak > 1 && ` · Beruntun ${save.streak}x`}
      </span>
    </button>
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1d2240]">
      {wide ? (
        <>
          <img src={KEYART_WIDE} alt="" className="absolute inset-0 h-full w-full object-cover object-left" style={{ left: RAIL / 2 }} />
          <div className="absolute inset-y-0 right-0 w-[520px] bg-gradient-to-l from-[#120d22]/90 via-[#120d22]/55 to-transparent" />
          <div className="absolute inset-y-0 right-6 flex w-[410px] flex-col py-5">
            {status}
            <div className="mt-6">{title}</div>
            <div className="mt-auto flex flex-col gap-3.5 pb-1">
              {rewards}
              {extras}
              {playBtn}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Geser ilustrasi ke atas supaya wajah naga, golem, burung hantu, ksatria, dan rubah selalu bebas */}
          <img src={KEYART} alt="" className="absolute inset-x-0 w-full object-cover object-[50%_22%]" style={{ top: -72, height: "calc(100% - 40px)" }} />
          <div className="absolute inset-x-0 top-0 h-[150px] bg-gradient-to-b from-[#0f1640]/80 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-[270px] bg-gradient-to-t from-[#140f28] via-[#140f28]/75 to-transparent" />
          <header className="relative p-2.5">
            {status}
            <div className="mt-1.5">{title}</div>
          </header>
          <div className="absolute inset-x-2.5 flex flex-col gap-1.5" style={{ bottom: BAR + 8 }}>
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
