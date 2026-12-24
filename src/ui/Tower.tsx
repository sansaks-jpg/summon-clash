import { sfx } from "../game/audio";
import { BG, BG_WIDE } from "../game/assets";
import { RELICS, TIER_COLOR, TIER_NAME, type RelicId } from "../game/relics";
import { towerGold, towerOpponent } from "../game/tower";
import type { Save } from "../game/save";
import { Gold, Icon, Portrait } from "./bits";
import { useStage } from "./stage";

interface Props {
  save: Save;
  onFight: () => void;
  onPick: (id: RelicId) => void;
  onBack: () => void;
}

export default function Tower({ save, onFight, onPick, onBack }: Props) {
  const { wide } = useStage();
  const run = save.tower;
  if (!run) return null;
  const opp = towerOpponent(run.floor, 1);
  const owned = [...new Set(run.relics)];
  const toRecord = save.towerBest - run.floor + 2;

  return (
    <div className="relative h-full w-full" style={{ backgroundImage: `url(${wide ? BG_WIDE : BG})`, backgroundSize: "cover" }}>
      <div className="absolute inset-0 bg-[#140d2e]/85" />
      <div className="scroll-y relative mx-auto flex h-full max-w-[460px] flex-col gap-3 p-4">
        <div className="flex items-center gap-2">
          <button onClick={onBack} aria-label="Kembali" className="btn btn-parch flex h-10 w-10 items-center justify-center">
            <Icon name="left" />
          </button>
          <Gold value={save.gold} />
          <div className="pill ml-auto">
            <Icon name="crown" size={20} /> Rekor: {save.towerBest}
          </div>
        </div>

        <h2 className="outline-text text-center font-display text-5xl font-extrabold !text-gold">Menara Abadi</h2>
        <p className="-mt-2 text-center text-[14px] text-white">
          {run.floor <= save.towerBest ? `${toRecord} lantai lagi untuk memecahkan rekor` : "Kamu sedang membuat rekor baru!"}
        </p>

        <div className="panel p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-[3px] border-ink bg-[#d9715f]">
              <Portrait icon={opp.face} size={78} />
            </div>
            <div className="min-w-0 leading-snug">
              <div className="font-display text-2xl font-extrabold">Lantai {run.floor}</div>
              <div className="font-display font-extrabold text-blood">{opp.name}{opp.isBoss ? " · BOS" : ""}</div>
              <div className="text-[12px]">
                {opp.modifier.id !== "none" ? `${opp.modifier.name}: ${opp.modifier.desc}` : opp.tip}
              </div>
            </div>
          </div>
          <div className="mt-2 text-[13px] font-extrabold">Benteng {Math.round(run.hp * 100)}%</div>
          <div className="h-4 overflow-hidden rounded-md border-2 border-ink bg-[#1a1420]">
            <div className={`h-full ${run.hp < 0.35 ? "bg-blood" : "bg-leaf"}`} style={{ width: `${run.hp * 100}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[13px]">
            <span>Hadiah lantai: <b>{towerGold(run.floor)} emas</b></span>
            <span><b>{run.floor % 5 === 0 ? "+ Peti!" : `Peti di lantai ${Math.ceil(run.floor / 5) * 5}`}</b></span>
          </div>
        </div>

        {run.offer.length > 0 ? (
          <div>
            <div className="outline-text mb-2 text-center font-display text-2xl font-extrabold">Pilih 1 berkah</div>
            <div className="flex flex-col gap-2">
              {run.offer.map((id, i) => {
                const r = RELICS[id];
                return (
                  <button
                    key={id}
                    onClick={() => {
                      sfx("unlock");
                      onPick(id);
                    }}
                    className="panel pop flex items-center gap-3 px-3 py-2.5 text-left transition-transform hover:-translate-y-0.5"
                    style={{ animationDelay: `${i * 0.1}s`, boxShadow: `0 0 0 3px ${TIER_COLOR[r.tier]}, 0 0 ${r.tier * 12}px ${TIER_COLOR[r.tier]}` }}
                  >
                    <span className="rounded-md border-2 border-ink px-1.5 text-[11px] font-extrabold text-white" style={{ background: TIER_COLOR[r.tier] }}>
                      {TIER_NAME[r.tier]}
                    </span>
                    <span className="leading-tight">
                      <b className="block font-display text-xl">{r.name}</b>
                      <span className="text-[13px]">{r.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <button onClick={onFight} className="btn btn-green shine w-full shrink-0 py-3 text-3xl">
            Bertarung
          </button>
        )}

        {owned.length > 0 && (
          <div className="rounded-xl border-2 border-white/20 bg-white/10 p-2 text-white">
            <div className="text-[13px] font-extrabold text-gold">Berkahmu</div>
            <ul className="text-[13px] leading-snug">
              {owned.map((id) => (
                <li key={id}>
                  <b>{RELICS[id].name}</b> ×{run.relics.filter((r) => r === id).length} — {RELICS[id].desc}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="pb-2 text-center text-[12px] text-white/70">
          Luka benteng terbawa (pulih 15% tiap menang). Kalah berarti pendakian selesai. Lawan menyesuaikan level kartumu.
        </p>
      </div>
    </div>
  );
}
