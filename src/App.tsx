import { useCallback, useEffect, useRef, useState } from "react";
import { BG } from "./game/assets";
import { music, setAudio, sfx, unlockAudio } from "./game/audio";
import { applyResult, claimDaily, claimPending, loadSave, storeSave, type Reward, type Save } from "./game/save";
import Battle, { type BattleSummary } from "./ui/Battle";
import Deck from "./ui/Deck";
import MapScreen from "./ui/MapScreen";
import Menu from "./ui/Menu";
import Result from "./ui/Result";
import Rewards from "./ui/Rewards";
import type { Tab } from "./ui/bits";

type Screen =
  | { name: Tab }
  | { name: "battle"; key: number; level: number }
  | { name: "result"; summary: BattleSummary; reward: Reward };

const fit = () => Math.min(window.innerWidth / 450, window.innerHeight / 800);

export default function App() {
  const [save, setSave] = useState<Save>(loadSave);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [claiming, setClaiming] = useState(false);
  const [zoom, setZoom] = useState(fit);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const scale = useCallback(() => zoomRef.current, []);

  useEffect(() => {
    const onResize = () => setZoom(fit());
    window.addEventListener("resize", onResize);
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

  useEffect(() => storeSave(save), [save]);
  useEffect(() => setAudio(save.sound, save.music), [save.sound, save.music]);
  useEffect(() => {
    if (screen.name !== "battle" && screen.name !== "result") music("menu");
  }, [screen.name]);
  useEffect(() => {
    if (!save.pending.length) setClaiming(false);
  }, [save.pending.length]);

  const go = (s: Screen) => {
    sfx("click");
    setScreen(s);
  };
  const play = (level: number) => go({ name: "battle", key: Date.now(), level });
  const tab = (name: Tab) => go({ name });
  const toggle = (k: "music" | "sound") => setSave((s) => ({ ...s, [k]: !s[k] }));

  // Di menu, hadiah yang tertunda langsung muncul. Di layar hasil, menunggu tombol.
  const showRewards = save.pending.length > 0 && screen.name !== "battle" && (screen.name !== "result" || claiming);

  return (
    <main className="relative h-full w-full overflow-hidden">
      {/* latar buram untuk layar lebar */}
      <div className="absolute -inset-8 bg-cover bg-center opacity-40 blur-md" style={{ backgroundImage: `url(${BG})` }} />
      <div
        className="absolute left-1/2 top-1/2 h-[800px] w-[450px] overflow-hidden bg-wood-dark shadow-[0_0_0_5px_#2a1a10,0_20px_60px_#000a]"
        style={{ transform: `translate(-50%, -50%) scale(${zoom})` }}
      >
        {screen.name === "home" && (
          <Menu save={save} onPlay={() => play(save.level)} onTab={tab} onToggle={toggle} onDaily={() => setSave(claimDaily(save))} />
        )}
        {screen.name === "map" && <MapScreen save={save} onPlay={play} onTab={tab} />}
        {screen.name === "cards" && <Deck save={save} onChange={setSave} onTab={tab} />}
        {screen.name === "battle" && (
          <Battle
            key={screen.key}
            level={screen.level}
            save={save}
            scale={scale}
            onToggle={toggle}
            onSpeed={(speed) => setSave((s) => ({ ...s, speed }))}
            onRestart={() => play(screen.level)}
            onTutorialDone={() => setSave((s) => ({ ...s, tutorialDone: true }))}
            onExit={() => tab("home")}
            onEnd={(summary) => {
              const { save: next, reward } = applyResult(save, summary.winner, summary.crowns, summary.level);
              setSave({ ...next, tutorialDone: true });
              setClaiming(false);
              setScreen({ name: "result", summary, reward });
            }}
          />
        )}
        {screen.name === "result" && (
          <Result
            save={save}
            summary={screen.summary}
            reward={screen.reward}
            onClaim={() => {
              sfx("click");
              setClaiming(true);
            }}
            onNext={() => play(save.level)}
            onRetry={() => play(screen.summary.level)}
            onMap={() => tab("map")}
            onCards={() => tab("cards")}
          />
        )}
        {showRewards && <Rewards save={save} onClaim={(choice) => setSave(claimPending(save, choice))} />}
      </div>
    </main>
  );
}
