import { useEffect, useState } from "react";
import { BG, BG_WIDE } from "./game/assets";
import { music, setAudio, uiClick, unlockAudio } from "./game/audio";
import { applyExtras, applyResult, applyTower, claimDaily, claimPending, claimQuest, fillDeck, fleeTower, isUnlocked, loadSave, pickRelic, refreshQuests, resetSave, startTower, storeSave, type Reward, type Save } from "./game/save";
import Quests from "./ui/Quests";
import Tower from "./ui/Tower";
import Battle, { type BattleSummary } from "./ui/Battle";
import Deck from "./ui/Deck";
import Guide, { GUIDE_STAGES } from "./ui/Guide";
import Settings from "./ui/Settings";
import MapScreen from "./ui/MapScreen";
import Menu from "./ui/Menu";
import Result from "./ui/Result";
import Rewards from "./ui/Rewards";
import PwaInstallModal from "./ui/PwaInstallModal";
import type { Tab } from "./ui/bits";
import type { CardId } from "./game/data";
import { StageContext, measureStage } from "./ui/stage";

type Screen =
  | { name: Tab; focus?: CardId }
  | { name: "battle"; key: number; level: number; practice?: boolean; tower?: boolean }
  | { name: "tower" }
  | { name: "result"; summary: BattleSummary; reward: Reward };

export default function App() {
  const [save, setSave] = useState<Save>(loadSave);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [claiming, setClaiming] = useState(false);
  const [guide, setGuide] = useState<number | null>(null);
  const [settings, setSettings] = useState(false);
  const [quests, setQuests] = useState(false);
  const [stage, setStage] = useState(measureStage);

  useEffect(() => {
    const onResize = () => setStage(measureStage());
    // bunyi klik untuk semua tombol; data-sfx memilih bunyi lain ("none" = diam)
    const onClick = (e: MouseEvent) => {
      const button = (e.target as Element).closest?.("button");
      const name = button?.dataset.sfx;
      if (button && name !== "none") uiClick(name);
    };
    window.addEventListener("click", onClick);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

  useEffect(() => storeSave(save), [save]);
  useEffect(
    () => setAudio({ sound: save.sound, music: save.music, sfxVol: save.sfxVol, musicVol: save.musicVol }),
    [save.sound, save.music, save.sfxVol, save.musicVol],
  );
  useEffect(() => {
    if (screen.name !== "battle" && screen.name !== "result") music(screen.name === "map" ? "map" : "menu");
  }, [screen.name]);
  useEffect(() => {
    if (!save.pending.length) setClaiming(false);
  }, [save.pending.length]);

  const go = (s: Screen) => setScreen(s);
  const play = (level: number) => go({ name: "battle", key: Date.now(), level });
  const practice = () => {
    setGuide(null);
    setSettings(false);
    go({ name: "battle", key: Date.now(), level: 1, practice: true });
  };
  const climb = () => go({ name: "battle", key: Date.now(), level: save.level, tower: true });
  const openTower = () => {
    setSave(startTower);
    go({ name: "tower" });
  };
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
            <Menu
              save={save}
              onPlay={() => play(save.level)}
              onTab={tab}
              onQuests={() => {
                setSave(refreshQuests);
                setQuests(true);
              }}
              onTower={openTower}
              onHelp={() => setGuide(0)}
              onSettings={() => setSettings(true)}
              blocked={guide !== null || settings || quests}
            />
          )}
          {screen.name === "tower" && (
            <Tower save={save} onFight={climb} onPick={(id) => setSave((s) => pickRelic(s, id))} onBack={() => tab("home")} />
          )}
          {screen.name === "map" && <MapScreen save={save} onPlay={play} onTab={tab} onHelp={() => setGuide(GUIDE_STAGES)} />}
          {screen.name === "cards" && <Deck save={save} focus={screen.focus} onChange={setSave} onTab={tab} />}
          {screen.name === "battle" && (
            <Battle
              key={screen.key}
              level={screen.level}
              save={save}
              onToggle={toggle}
              onVolume={(k, v) => setSave((s) => ({ ...s, [k]: v }))}
              onSpeed={(speed) => setSave((s) => ({ ...s, speed }))}
              practice={screen.practice}
              onHelp={() => setGuide(1)}
              onTipSeen={(level) => setSave((s) => ({ ...s, tips: [...s.tips, level] }))}
              tower={screen.tower}
              onRestart={() => (screen.practice ? practice() : play(screen.level))}
              onTutorialDone={() => setSave((s) => ({ ...s, tutorialDone: true }))}
              onExit={() => {
                if (screen.tower) {
                  setSave(fleeTower);
                  go({ name: "tower" });
                } else tab("home");
              }}
              onEnd={(summary) => {
                const stats = { ...summary, won: summary.winner === 1 };
                // latihan ulang dari menu tidak memberi hadiah
                const main = summary.tower ? applyTower(save, stats) : applyResult(save, summary.winner, summary.crowns, summary.level);
                const { save: next, reward } = applyExtras(main.save, stats, summary.level, main.reward);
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
              onClaim={() => setClaiming(true)}
              onNext={() => (screen.summary.tower ? go({ name: "tower" }) : play(save.level))}
              onRetry={() => (screen.summary.tower ? openTower() : play(screen.summary.level))}
              onMap={() => tab("map")}
              onCards={() => tab("cards")}
            />
          )}
          {showRewards && <Rewards save={save} onClaim={(choice) => setSave(claimPending(save, choice))} />}
          {quests && !showRewards && (
            <Quests save={save} onClaim={(i) => setSave((s) => claimQuest(s, i))} onDaily={() => setSave(claimDaily)} onClose={() => setQuests(false)} />
          )}
          {settings && (
            <Settings
              save={save}
              onToggle={toggle}
              onVolume={(k, v) => setSave((s) => ({ ...s, [k]: v }))}
              onClose={() => setSettings(false)}
              onPractice={practice}
              onUnlockAll={() =>
                setSave((s) => {
                  const next = { ...s, unlockAll: !s.unlockAll };
                  // dimatikan lagi: kartu yang belum terbuka dikeluarkan dari pasukan
                  return { ...next, deck: fillDeck(next, next.deck.filter((c) => isUnlocked(next, c))) };
                })
              }
              onHelp={() => { setSettings(false); setGuide(0); }}
              onReset={() => {
                setSave(resetSave());
                setSettings(false);
                setScreen({ name: "home" });
              }}
            />
          )}
          {guide !== null && <Guide start={guide} onClose={() => setGuide(null)} onPractice={screen.name === "battle" ? undefined : practice} />}
        </div>
        <PwaInstallModal blocked={screen.name !== "home" || showRewards || quests || settings || guide !== null} />
      </main>
    </StageContext.Provider>
  );
}
