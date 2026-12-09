import { useEffect, type PointerEvent } from "react";

import { playClick, setAudioLevels, unlockAudio } from "./audio";
import { GameScene } from "./scene/GameScene";
import { useGame } from "./store";
import { InfoDialog } from "./ui/InfoDialog";
import { LoadingScreen } from "./ui/LoadingScreen";
import { Lobby } from "./ui/Lobby";
import { SettingsDialog } from "./ui/SettingsDialog";
import { TitleScreen } from "./ui/TitleScreen";

function useAudioSync() {
  const soundOn = useGame((s) => s.soundOn);
  const sfxVolume = useGame((s) => s.sfxVolume);
  const musicVolume = useGame((s) => s.musicVolume);
  useEffect(() => {
    setAudioLevels({ soundOn, sfx: sfxVolume / 100, music: musicVolume / 100 });
  }, [soundOn, sfxVolume, musicVolume]);
}

// Every button press starts the audio (browsers need a gesture first) and plays the click.
function onPress(event: PointerEvent<HTMLDivElement>) {
  if (!(event.target instanceof Element) || !event.target.closest("button")) return;
  unlockAudio();
  playClick();
}

export function Game() {
  const screen = useGame((s) => s.screen);
  const sceneReady = useGame((s) => s.sceneReady);
  useAudioSync();
  return (
    <main
      className="fixed inset-0 overflow-hidden bg-background select-none"
      data-screen={screen}
      {...(sceneReady ? { "data-scene-ready": "" } : {})}
      onPointerDownCapture={onPress}
    >
      <div className="absolute inset-0">
        <GameScene />
      </div>
      <div className="scene-grade pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0">
        {screen === "title" ? <TitleScreen /> : null}
        {screen === "lobby" ? <Lobby /> : null}
        {screen === "loading" ? <LoadingScreen /> : null}
      </div>
      <SettingsDialog />
      <InfoDialog />
    </main>
  );
}
