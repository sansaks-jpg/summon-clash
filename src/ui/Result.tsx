import { useEffect } from "react";
import { sfx } from "../game/audio";
import { BG, BG_WIDE } from "../game/assets";
import { useStage } from "./stage";
import { CARDS, CHEST_CROWNS, PLAYER_CARDS, UNLOCK_AT, getOpponent } from "../game/data";
import { QUESTS, challengeFor } from "../game/meta";
import { isUnlocked, upgradableCount, type Reward, type Save } from "../game/save";
import type { BattleSummary } from "./Battle";
import { Icon } from "./bits";

interface Props {
  save: Save;
  summary: BattleSummary;
  reward: Reward;
  onClaim: () => void;
  onNext: () => void;
  onRetry: () => void;
  onMap: () => void;
  onCards: () => void;
}

export default function Result({ save, summary, reward, onClaim, onNext, onRetry, onMap, onCards }: Props) {
  const { wide } = useStage();
  const { won, draw } = reward;
  const opp = getOpponent(summary.level);
  const upgrades = upgradableCount(save);
  const waiting = save.pending.length;
  const tower = reward.tower;
  // "nyaris!": tunjukkan seberapa dekat dengan kemenangan atau target berikutnya
  const near = !won && !tower && summary.foeLeft <= 35;
  const challenge = !tower ? challengeFor(summary.level) : null;
  const nextCard = PLAYER_CARDS.find((c) => !isUnlocked(save, c));
  const quest = save.quests
    .filter((q) => !q.claimed)
    .sort((a, b) => b.progress / QUESTS[b.id].goal - a.progress / QUESTS[a.id].goal)[0];
  const goals: { label: string; have: number; max: number }[] = [
    { label: "Peti Mahkota", have: save.chest, max: CHEST_CROWNS },
    ...(nextCard ? [{ label: `Kartu ${CARDS[nextCard].name}`, have: save.level - 1, max: UNLOCK_AT[nextCard]! }] : []),
    ...(quest ? [{ label: `Misi: ${QUESTS[quest.id].text}`, have: quest.progress, max: QUESTS[quest.id].goal }] : []),
  ];
  // bintang berdenting satu per satu, lalu koin hadiah
  useEffect(() => {
    for (let i = 0; i < summary.crowns; i++) sfx("star", { delay: 250 + i * 170, rate: 1 + i * 0.25 });
    if (reward.gold > 0) sfx("coins", { delay: 900 });
  }, [summary, reward]);
  return (
    <div className="relative h-full w-full" style={{ backgroundImage: `url(${wide ? BG_WIDE : BG})`, backgroundSize: "cover" }}>
      <div className={`absolute inset-0 ${won ? "bg-[#141d4a]/80" : "bg-[#2a0f16]/84"}`} />
      <div className="scroll-y relative mx-auto flex h-full max-w-[460px] flex-col px-5 py-3 [&>:first-child]:mt-auto [&>:last-child]:mb-auto">
        <div className="flex h-[100px] shrink-0 items-end justify-center gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="pop" style={{ animationDelay: `${0.08 + i * 0.12}s`, marginBottom: i === 1 ? 20 : 0 }}>
              <Icon name="star" size={i === 1 ? 96 : 74} className={i < summary.crowns ? "" : "opacity-35 grayscale"} />
            </div>
          ))}
        </div>
        <h2 className={`outline-text mt-2 text-center font-display text-7xl font-extrabold ${won ? "!text-gold" : ""}`}>{won ? "Menang" : draw ? "Seri" : near ? "Nyaris!" : "Kalah"}</h2>
        <p className="outline-text mt-1 text-center font-display text-xl">
          {tower ? `Menara lantai ${tower.floor}` : `Stage ${summary.level}`}{!won && ` · benteng lawan sisa ${summary.foeLeft}%`}
        </p>

        <div className="panel rise mt-3 shrink-0 p-3">
          <div className="flex justify-around font-display text-2xl">
            <span className="flex items-center gap-1.5"><Icon name="coin" size={26} /> +{reward.gold}</span>
            {!reward.replay && (
              <span className="flex items-center gap-1.5"><Icon name="cup" size={26} /> {reward.trophies >= 0 ? "+" : ""}{reward.trophies}</span>
            )}
          </div>
          <div className="mt-2 text-center text-[13px]">
            {reward.jackpot && <div className="pop font-display text-lg font-extrabold text-blood">★ JARAHAN BESAR! Emas 3x ★</div>}
            {!!reward.loot && <div>Harta Goblin Emas: +{reward.loot} emas</div>}
            {!!reward.challenge && <div className="font-extrabold text-[#2f8f1b]">Tantangan selesai: +{reward.challenge} emas</div>}
            {won && challenge && !save.challenges.includes(summary.level) && <div>Tantangan belum: {challenge.text}</div>}
            {tower?.record && <div className="pop font-display text-lg font-extrabold text-blood">REKOR BARU: lantai {tower.best}!</div>}
            {tower?.over && <div>Pendakian selesai. Rekormu: lantai {tower.best}{tower.best >= tower.floor ? `, tinggal ${tower.best - tower.floor + 2} lantai dari rekor baru` : ""}.</div>}
            {won && !tower && summary.crowns === 2 && <div>Benteng {summary.myLeft}%. Butuh {85 - summary.myLeft}% lagi untuk 3 bintang!</div>}
            {reward.firstWin && <div>Bonus kemenangan pertama hari ini: emas 2x</div>}
            {won && reward.streak > 1 && <div>Menang beruntun {reward.streak}x</div>}
            <div>{summary.kills} musuh tumbang · {summary.time} detik</div>
          </div>
          {!won && !tower && (
            <div className="mt-3 rounded-lg border-2 border-ink bg-parch-light px-3 py-2 text-center text-sm">
              {save.fails > 0 && !reward.replay && (
                <div className="font-display text-base text-[#2f8f1b]">
                  Bantuan aktif: benteng +{Math.min(3, save.fails) * 10}%, kristal awal +{Math.min(3, save.fails)}
                </div>
              )}
              {upgrades ? `${upgrades} kartu bisa ditingkatkan. Buka Kartu di bawah.` : <><b>Tips:</b> {opp.tip}</>}
            </div>
          )}
          <div className="mt-2 space-y-1 border-t-2 border-dashed border-ink/20 pt-2">
            {goals.map((g) => (
              <div key={g.label}>
                <div className="flex justify-between text-[12px] font-extrabold leading-tight">
                  <span>{g.label}</span>
                  <span className="num">{Math.min(g.have, g.max)}/{g.max}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded border-2 border-ink bg-[#1a1420]">
                  <div className="h-full bg-gold" style={{ width: `${Math.min(1, g.have / g.max) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {waiting > 0 ? (
          <button onClick={onClaim} className="btn btn-green shine mt-3 w-full shrink-0 py-3 text-3xl">
            Ambil hadiah ({waiting})
          </button>
        ) : (
          <>
            <button onClick={won ? onNext : onRetry} className="btn btn-green shine mt-3 w-full shrink-0 py-3 text-3xl">
              {tower ? (won ? "Pilih berkah" : "Daki lagi") : won ? "Stage berikutnya" : "Coba lagi"}
            </button>
            <div className="mt-3 flex shrink-0 gap-3">
              <button onClick={onMap} className="btn btn-parch flex-1 py-2 text-lg">Peta</button>
              <button onClick={onCards} className={`btn flex-1 py-2 text-lg ${upgrades ? "ring-2 ring-gold" : "btn-blue"}`}>
                Kartu{upgrades ? ` (${upgrades})` : ""}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
