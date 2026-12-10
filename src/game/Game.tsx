import { useEffect, type PointerEvent } from "react";

import { playClick, setAudioLevels, unlockAudio } from "./audio";
import { IslandWorldScene } from "./map/IslandWorldScene";
import { GameScene } from "./scene/GameScene";
import { useGame } from "./store";
import { FullMapModal } from "./ui/FullMapModal";
import { InfoDialog } from "./ui/InfoDialog";
import { InventoryModal } from "./ui/InventoryModal";
import { InviteToast } from "./ui/InviteToast";
import { LoadingScreen } from "./ui/LoadingScreen";
import { Lobby } from "./ui/Lobby";
import { MapHud } from "./ui/MapHud";
import { MultiplayerOverlay } from "./ui/MultiplayerOverlay";
import { PauseMenu } from "./ui/PauseMenu";
import { SettingsDialog } from "./ui/SettingsDialog";
import { TitleScreen } from "./ui/TitleScreen";
import { WeaponHud } from "./ui/WeaponHud";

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
  const playing = screen === "playing";
  useAudioSync();
  return (
    <main
      className="fixed inset-0 overflow-hidden bg-background select-none"
      data-screen={screen}
      {...(sceneReady ? { "data-scene-ready": "" } : {})}
      onPointerDownCapture={onPress}
    >
      <div className="absolute inset-0">
        {playing ? <IslandWorldScene /> : <GameScene />}
      </div>
      {playing ? null : <div className="scene-grade pointer-events-none absolute inset-0" />}
      <div className="pointer-events-none absolute inset-0">
        {screen === "title" ? <TitleScreen /> : null}
        {screen === "lobby" ? <Lobby /> : null}
        {screen === "loading" ? <LoadingScreen /> : null}
        {playing ? <MapHud /> : null}
      </div>
      {playing ? <WeaponHud /> : null}
      {playing ? <FullMapModal /> : null}
      {playing ? <InventoryModal /> : null}
      {playing ? <PauseMenu /> : null}
      <MultiplayerOverlay />
      <InviteToast />
      <SettingsDialog />
      <InfoDialog />
    </main>
  );
}
