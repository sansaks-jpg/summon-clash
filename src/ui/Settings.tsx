import { useEffect } from "react";
import type { Save } from "../game/save";
import { CloseButton, Modal, Switch } from "./bits";

interface Props {
  save: Save;
  onToggle: (k: "music" | "sound") => void;
  onVolume: (k: "musicVol" | "sfxVol", v: number) => void;
  onClose: () => void;
  onHelp: () => void;
  onPractice: () => void;
}

export default function Settings({ save, onToggle, onVolume, onClose, onHelp, onPractice }: Props) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-50">
      <Modal onClose={onClose}>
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
        <button onClick={onPractice} className="btn btn-parch mb-1.5 mt-3 w-full py-2 text-xl">Ulangi latihan</button>
      </Modal>
    </div>
  );
}
