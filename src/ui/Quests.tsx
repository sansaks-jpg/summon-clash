import { LOGIN_DAYS, LUCKY_CHANCE, LUCKY_PITY, QUESTS, questReward } from "../game/meta";
import { today, type Save } from "../game/save";
import { Chest, CloseButton, Icon, Modal } from "./bits";

export default function Quests({ save, onClaim, onDaily, onClose }: { save: Save; onClaim: (i: number) => void; onDaily: () => void; onClose: () => void }) {
  const claimed = save.lastDaily === today();
  // hari yang sedang ditawarkan (atau yang barusan diambil)
  const day = ((claimed ? save.logins - 1 : save.logins) % LOGIN_DAYS) + 1;
  return (
    <Modal onClose={onClose}>
      <CloseButton onClick={onClose} />
      <h2 className="font-display text-[28px] font-extrabold leading-tight">Misi Harian</h2>
      <div className="scroll-y min-h-0 pr-1 text-left">
        <ul className="mt-2 space-y-2">
          {save.quests.map((q, i) => {
            const def = QUESTS[q.id];
            const full = q.progress >= def.goal;
            return (
              <li key={q.id} className="rounded-xl border-2 border-ink bg-parch-light px-2.5 py-1.5">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-extrabold leading-tight">{def.text}</div>
                    <div className="mt-1 h-3 overflow-hidden rounded border-2 border-ink bg-[#1a1420]">
                      <div className="h-full bg-leaf transition-[width]" style={{ width: `${(q.progress / def.goal) * 100}%` }} />
                    </div>
                    <div className="num text-[11px]">{q.progress}/{def.goal} · {questReward(save.level)} emas + kartu</div>
                  </div>
                  {q.claimed ? (
                    <Icon name="star" size={30} />
                  ) : (
                    <button disabled={!full} onClick={() => onClaim(i)} className={`btn px-2.5 py-1 text-[15px] ${full ? "btn-green shine" : "btn-night"}`}>
                      Ambil
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-center text-[12px]">Selesaikan ketiganya: misi terakhir memberi peti emas.</p>

        <h3 className="mt-2 text-center font-display text-xl font-extrabold">Kalender Hadiah</h3>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: LOGIN_DAYS }, (_, i) => {
            const d = i + 1;
            const done = d < day || (d === day && claimed);
            return (
              <div key={d} className={`flex flex-col items-center rounded-lg border-2 border-ink py-0.5 ${d === day && !claimed ? "bg-gold" : done ? "bg-[#b9d99a]" : "bg-parch-light"}`}>
                <Chest tier={d === LOGIN_DAYS ? "magic" : d >= 4 ? "gold" : "wood"} size={30} open={done} />
                <span className="num text-[11px]">{d}</span>
              </div>
            );
          })}
        </div>
        <button disabled={claimed || save.level < 2} onClick={onDaily} className={`btn mt-2 w-full py-1.5 text-lg ${claimed ? "btn-night" : "btn-green"}`}>
          {save.level < 2 ? "Terbuka setelah stage 1" : claimed ? "Kembali lagi besok" : `Ambil hadiah hari ke-${day}`}
        </button>
        <p className="mt-1.5 pb-1 text-center text-[12px] leading-snug">
          Bolos tidak mengulang kalender. Peti kayu dan emas punya peluang {Math.round(LUCKY_CHANCE * 100)}% naik tingkat,
          dijamin paling lambat pada peti ke-{LUCKY_PITY}.
        </p>
      </div>
    </Modal>
  );
}
