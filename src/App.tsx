import { useEffect, useState } from "react";
import { BG, BG_WIDE } from "./game/assets";
import { music, setAudio, sfx, unlockAudio } from "./game/audio";
import { applyResult, canUpgrade, claimDaily, claimPending, loadSave, storeSave, type Reward, type Save } from "./game/save";
import Battle, { type BattleSummary } from "./ui/Battle";
import Deck from "./ui/Deck";
import MapScreen from "./ui/MapScreen";
import Menu from "./ui/Menu";
import Result from "./ui/Result";
import Rewards from "./ui/Rewards";
import type { Tab } from "./ui/bits";
import { PLAYER_CARDS, type CardId } from "./game/data";
import { StageContext, measureStage } from "./ui/stage";

type Screen =
  | { name: Tab; focus?: CardId }
  | { name: "battle"; key: number; level: number }
  | { name: "result"; summary: BattleSummary; reward: Reward };

export default function App() {
  const [save, setSave] = useState<Save>(loadSave);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [claiming, setClaiming] = useState(false);
  const [stage, setStage] = useState(measureStage);

  useEffect(() => {
    const onResize = () => setStage(measureStage());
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
  const tab = (name: Tab, focus?: CardId) => go({ name, focus });
  const toggle = (k: "music" | "sound") => setSave((s) => ({ ...s, [k]: !s[k] }));

  // Di menu, hadiah yang tertunda langsung muncul. Di layar hasil, menunggu tombol.
  const showRewards = save.pending.length > 0 && screen.name !== "battle" && (screen.name !== "result" || claiming);

  return (
    <StageContext.Provider value={stage}>
      <main className="relative h-full w-full overflow-clip">
        {/* latar buram untuk sisa ruang di sekitar panggung */}
        <div className="absolute -inset-8 bg-cover bg-center opacity-35 blur-md" style={{ backgroundImage: `url(${stage.wide ? BG_WIDE : BG})` }} />
        <div
          className="absolute left-1/2 top-1/2 overflow-clip bg-wood-dark shadow-[0_20px_60px_#000a]"
          style={{ width: stage.w, height: stage.h, transform: `translate(-50%, -50%) scale(${stage.zoom})` }}
        >
          {screen.name === "home" && (
            <Menu save={save} onPlay={() => play(save.level)} onTab={tab} onToggle={toggle} onDaily={() => setSave(claimDaily(save))} />
          )}
          {screen.name === "map" && <MapScreen save={save} onPlay={play} onTab={tab} />}
          {screen.name === "cards" && <Deck save={save} focus={screen.focus} onChange={setSave} onTab={tab} />}
          {screen.name === "battle" && (
            <Battle
              key={screen.key}
              level={screen.level}
              save={save}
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
              onCards={() => tab("cards", PLAYER_CARDS.find((c) => canUpgrade(save, c)))}
            />
          )}
          {showRewards && <Rewards save={save} onClaim={(choice) => setSave(claimPending(save, choice))} />}
        </div>
      </main>
    </StageContext.Provider>
  );
}
