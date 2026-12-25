// Buku Musuh: daftar semua lawan, mekanik, dan cara mengalahkannya.
import { CARDS } from "../game/data";
import { BESTIARY, BOSS_CARDS } from "../game/expansion";
import { CloseButton, Portrait } from "./bits";

export default function Bestiary({ level, showAll, onClose }: { level: number; showAll: boolean; onClose: () => void }) {
  const list = [...BESTIARY].sort((a, b) => Number(BOSS_CARDS.includes(a.id)) - Number(BOSS_CARDS.includes(b.id)) || a.from - b.from);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0b0710]/75 p-3" onClick={onClose}>
      <div className="panel pop relative flex max-h-full w-full max-w-[420px] flex-col p-3" onClick={(e) => e.stopPropagation()}>
        <CloseButton onClick={onClose} />
        <h2 className="text-center font-display text-3xl font-extrabold">Buku Musuh</h2>
        <ul className="scroll-y mt-3 min-h-0 flex-1 space-y-2 pr-1">
          {list.map(({ id, from, counter }) => {
            const c = CARDS[id];
            const known = showAll || level >= from;
            return (
              <li key={id} className="flex items-start gap-2.5 rounded-lg border-2 border-ink bg-parch-light p-2">
                <div className={`shrink-0 overflow-hidden rounded-lg border-2 border-ink bg-[#3a4a7e] ${known ? "" : "brightness-0"}`}>
                  <Portrait icon={c.icon} size={60} />
                </div>
                <div className="min-w-0 leading-snug">
                  <b className="block font-display text-[18px] font-extrabold leading-tight">{known ? c.name : "???"}</b>
                  {known ? (
                    <>
                      <span className="block text-[13px] font-bold text-blood">{BOSS_CARDS.includes(id) ? `Bos stage ${from}` : c.role}</span>
                      <span className="block text-[13px]">{c.lore}</span>
                      <span className="mt-0.5 block text-[13px] font-bold text-[#2a6219]">Cara lawan: {counter}</span>
                    </>
                  ) : (
                    <span className="text-[13px]">Muncul mulai stage {from}.</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
