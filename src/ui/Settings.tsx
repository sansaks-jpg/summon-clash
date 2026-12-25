import { useEffect, useState } from "react";
import type { Save } from "../game/save";
import { CloseButton, Modal, Switch } from "./bits";

interface Props {
  save: Save;
  onToggle: (k: "music" | "sound") => void;
  onVolume: (k: "musicVol" | "sfxVol", v: number) => void;
  onClose: () => void;
  onHelp: () => void;
  onPractice: () => void;
  onUnlockAll: () => void;
  onReset: () => void;
}

export default function Settings({ save, onToggle, onVolume, onClose, onHelp, onPractice, onUnlockAll, onReset }: Props) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmReset) setConfirmReset(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, confirmReset]);

  return (
    <div className="absolute inset-0 z-50">
      <Modal onClose={confirmReset ? () => setConfirmReset(false) : onClose}>
        {confirmReset ? (
          <>
            <CloseButton onClick={() => setConfirmReset(false)} />
            <h2 className="font-display text-3xl font-extrabold">Mulai dari awal?</h2>
            <p className="mt-2 text-[15px] leading-snug">
              Semua progres stage, emas, kartu, dan pengaturan akan dihapus permanen.
            </p>
            <button onClick={onReset} className="btn btn-red mt-5 w-full py-2 text-xl">
              Ya, reset semua
            </button>
            <button onClick={() => setConfirmReset(false)} className="btn btn-parch mb-1.5 mt-3 w-full py-2 text-xl">
              Batal
            </button>
          </>
        ) : (
          <>
            <CloseButton onClick={onClose} />
            <h2 className="font-display text-3xl font-extrabold">Pengaturan</h2>
            <div className="mt-4 space-y-2">
              <Switch label="Musik" on={save.music} onClick={() => onToggle("music")} />
              {save.music && (
                <label className="flex items-center gap-3 px-2 text-sm">
                  <span className="w-16 shrink-0">Vol</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={save.musicVol}
                    onChange={(e) => onVolume("musicVol", +e.target.value)}
                    className="h-2 flex-1 accent-[#3e8e26]"
                  />
                  <span className="num w-9 text-right text-xs">{Math.round(save.musicVol * 100)}%</span>
                </label>
              )}
              <Switch label="Mode uji: buka semua kartu" on={save.unlockAll} onClick={onUnlockAll} />
              <Switch label="Efek suara" on={save.sound} onClick={() => onToggle("sound")} />
              {save.sound && (
                <label className="flex items-center gap-3 px-2 text-sm">
                  <span className="w-16 shrink-0">Vol</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={save.sfxVol}
                    onChange={(e) => onVolume("sfxVol", +e.target.value)}
                    className="h-2 flex-1 accent-[#3e8e26]"
                  />
                  <span className="num w-9 text-right text-xs">{Math.round(save.sfxVol * 100)}%</span>
                </label>
              )}
            </div>
            <button onClick={onHelp} className="btn btn-parch mt-4 w-full py-2 text-xl">Cara main</button>
            <button onClick={onPractice} className="btn btn-parch mt-3 w-full py-2 text-xl">Ulangi latihan</button>
            <div className="mt-4 border-t border-ink/20 pt-3">
              <button
                onClick={() => setConfirmReset(true)}
                className="w-full rounded-lg border-2 border-blood/60 bg-blood/10 py-1.5 font-display text-base font-extrabold text-blood transition-colors hover:bg-blood/20"
              >
                Reset progres
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
