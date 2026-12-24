import { BG, BG_WIDE } from "../game/assets";
import { useStage } from "./stage";
import { getOpponent } from "../game/data";
import { upgradableCount, type Reward, type Save } from "../game/save";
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
  const headline = won
    ? summary.crowns === 3 ? "Kemenangan sempurna!" : summary.myLeft < 25 ? "Nyaris tumbang, tapi menang!" : "Benteng lawan takluk!"
    : summary.foeLeft <= 25 ? `Sedikit lagi! Benteng lawan tinggal ${summary.foeLeft}%` : draw ? "Imbang ketat" : `${opp.name} masih berdiri`;

  return (
    <div className="relative h-full w-full" style={{ backgroundImage: `url(${wide ? BG_WIDE : BG})`, backgroundSize: "cover" }}>
      <div className={`absolute inset-0 ${won ? "bg-[#141d4a]/80" : "bg-[#2a0f16]/84"}`} />
      <div className="relative mx-auto flex h-full max-w-[460px] flex-col justify-center px-5">
        <div className="flex h-[100px] items-end justify-center gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="pop" style={{ animationDelay: `${0.08 + i * 0.12}s`, marginBottom: i === 1 ? 20 : 0 }}>
              <Icon name="star" size={i === 1 ? 96 : 74} className={i < summary.crowns ? "" : "opacity-35 grayscale"} />
            </div>
          ))}
        </div>
        <h2 className={`outline-text mt-2 text-center font-display text-7xl font-extrabold ${won ? "!text-gold" : ""}`}>{won ? "Menang" : draw ? "Seri" : "Kalah"}</h2>
        <p className="outline-text mt-1 text-center font-display text-xl">{headline}</p>

        <div className="panel rise mt-4 p-4">
          <div className="flex justify-around font-display text-2xl">
            <span className="flex items-center gap-1.5"><Icon name="coin" size={26} /> +{reward.gold}</span>
            {!reward.replay && (
              <span className="flex items-center gap-1.5"><Icon name="cup" size={26} /> {reward.trophies >= 0 ? "+" : ""}{reward.trophies}</span>
            )}
          </div>
          <div className="mt-2 text-center text-[13px]">
            {reward.firstWin && <div>Bonus kemenangan pertama hari ini: emas 2x</div>}
            {won && reward.streak > 1 && <div>Menang beruntun {reward.streak}x</div>}
            <div>{summary.kills} musuh tumbang · combo terbaik {summary.combo}x · {summary.time} detik</div>
          </div>
          {!won && (
            <div className="mt-3 rounded-lg border-2 border-ink bg-parch-light px-3 py-2 text-center text-sm">
              {save.fails > 0 && !reward.replay && (
                <div className="font-display text-base text-[#2f8f1b]">
                  Bantuan aktif: benteng +{Math.min(3, save.fails) * 10}%, kristal awal +{Math.min(3, save.fails)}
                </div>
              )}
              {upgrades ? `Ada ${upgrades} kartu siap di-upgrade!` : opp.tip}
            </div>
          )}
        </div>

        {waiting > 0 ? (
          <button onClick={onClaim} className="btn btn-green shine mt-5 w-full py-3 text-3xl">
            Ambil hadiah ({waiting})
          </button>
        ) : (
          <>
            <button onClick={won ? onNext : onRetry} className="btn btn-green shine mt-5 w-full py-3 text-3xl">
              {won ? "Babak berikutnya" : "Coba lagi"}
            </button>
            <div className="mt-4 flex gap-3">
              <button onClick={onMap} className="btn btn-parch flex-1 py-2 text-lg">Peta</button>
              <button onClick={onCards} className={`btn flex-1 py-2 text-lg ${upgrades ? "ring-2 ring-gold" : "btn-blue"}`}>
                Pasukan{upgrades ? ` (${upgrades} upgrade)` : ""}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
