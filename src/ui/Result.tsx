import { useEffect } from "react";
import { BG } from "../game/assets";
import { CARDS, CHEST_CROWNS, getOpponent } from "../game/data";
import { sfx } from "../game/audio";
import type { Reward, Save } from "../game/save";
import type { BattleSummary } from "./Battle";
import { canUpgradeAny } from "./Menu";
import { CardFace, Icon } from "./bits";

interface Props {
  save: Save;
  summary: BattleSummary;
  reward: Reward;
  onAgain: () => void;
  onMenu: () => void;
  onDeck: () => void;
}

export default function Result({ save, summary, reward, onAgain, onMenu, onDeck }: Props) {
  const { won, draw } = reward;
  const opp = getOpponent(summary.level);
  useEffect(() => {
    if (reward.chestGold || reward.unlocked) {
      const t = setTimeout(() => sfx("evolve"), 600);
      return () => clearTimeout(t);
    }
  }, [reward]);

  const headline = won
    ? summary.crowns === 3 ? "Kemenangan sempurna!" : summary.myLeft < 25 ? "Nyaris tumbang, tapi menang!" : "Benteng lawan takluk!"
    : summary.foeLeft <= 25 ? `Sedikit lagi! Benteng lawan tinggal ${summary.foeLeft}%` : draw ? "Imbang ketat" : `${opp.name} masih berdiri`;

  const advice = canUpgradeAny(save)
    ? "Emasmu cukup untuk menaikkan level pasukan."
    : summary.foeLeft > 70
      ? "Coba tekan TAHAN, kumpulkan Golem + Pemanah, lalu serbu bersamaan."
      : opp.tip;

  return (
    <div className="relative h-full w-full" style={{ backgroundImage: `url(${BG})`, backgroundSize: "cover" }}>
      <div className="absolute inset-0 bg-ink/55" />
      <div className="relative flex h-full flex-col justify-center px-5">
        <div className="flex h-[100px] items-end justify-center gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="pop" style={{ animationDelay: `${0.15 + i * 0.22}s`, marginBottom: i === 1 ? 20 : 0 }}>
              <Icon name="crown" size={i === 1 ? 88 : 68} className={i < summary.crowns ? "" : "opacity-40 grayscale"} />
            </div>
          ))}
        </div>
        <h2 className={`outline-text mt-2 text-center font-display text-6xl ${won ? "!text-gold" : ""}`}>{won ? "MENANG" : draw ? "SERI" : "KALAH"}</h2>
        <p className="outline-text mt-1 text-center font-display text-xl">{headline}</p>

        <div className="panel mt-4 p-4">
          <div className="flex justify-around font-display text-2xl">
            <span className="flex items-center gap-1.5"><Icon name="coin" size={26} /> +{reward.gold}</span>
            <span className="flex items-center gap-1.5"><Icon name="cup" size={26} /> {reward.trophies >= 0 ? "+" : ""}{reward.trophies}</span>
          </div>
          <div className="mt-2 text-center text-[13px]">
            {reward.firstWin && <div>Bonus kemenangan pertama hari ini: emas 2x</div>}
            {won && reward.streak > 1 && <div>Menang beruntun {reward.streak}x</div>}
            <div>{summary.kills} musuh tumbang · {summary.dealt} kerusakan benteng · {summary.time} detik</div>
          </div>
          {won && (
            <div className="mt-3 border-t-2 border-dashed border-ink/40 pt-2">
              {reward.chestGold ? (
                <div className="pop flex items-center justify-center gap-2 rounded-lg border-2 border-ink bg-gold py-1 font-display text-lg">
                  Peti Mahkota terbuka! <Icon name="coin" /> +{reward.chestGold}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm">
                  <span>Peti</span>
                  <div className="h-4 flex-1 overflow-hidden rounded-full border-2 border-ink bg-parch-light">
                    <div className="h-full bg-gold" style={{ width: `${(save.chest / CHEST_CROWNS) * 100}%` }} />
                  </div>
                  <span className="font-display">{save.chest}/{CHEST_CROWNS}</span>
                </div>
              )}
            </div>
          )}
          {!won && <div className="mt-3 rounded-lg border-2 border-ink bg-parch-light px-3 py-2 text-center text-sm">{advice}</div>}
        </div>

        {reward.unlocked && (
          <div className="panel pop mt-3 flex items-center gap-3 p-3" style={{ animationDelay: "0.8s" }}>
            <CardFace id={reward.unlocked} w={62} />
            <div>
              <div className="font-display text-xl">Kartu baru: {CARDS[reward.unlocked].name}</div>
              <div className="text-sm">{CARDS[reward.unlocked].role}. {save.deck.includes(reward.unlocked) ? "Sudah masuk pasukanmu." : "Pasang lewat menu Pasukan."}</div>
            </div>
          </div>
        )}

        <button onClick={onAgain} className="btn mt-6 h-[68px] text-3xl">
          {won ? `Lanjut Babak ${save.level}` : "Tanding Lagi"}
        </button>
        <div className="mt-5 flex gap-3">
          <button onClick={onMenu} className="btn btn-parch flex-1 py-2 text-lg">Menu</button>
          <button onClick={onDeck} className="btn btn-blue relative flex-1 py-2 text-lg">
            Pasukan
            {canUpgradeAny(save) && <span className="absolute -right-2 -top-2 h-5 w-5 rounded-full border-[3px] border-ink bg-blood" />}
          </button>
        </div>
      </div>
    </div>
  );
}
