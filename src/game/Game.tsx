import { Sparkles } from "lucide-react";
import { useEffect, type PointerEvent } from "react";

import { playClick, setAudioLevels, setMusicTrack, unlockAudio } from "./audio";
import { initAuthListener, useAuth } from "./auth/authStore";
import { IslandWorldScene } from "./map/IslandWorldScene";
import { syncCosmeticsToServer } from "./multiplayer/competitiveClient";
import { useMissions } from "./progression/missionsStore";
import { useProgression } from "./progression/progressionStore";
import { GameScene } from "./scene/GameScene";
import { useGame } from "./store";
import { AccountSettingsModal } from "./ui/AccountSettingsModal";
import { AdminDashboardModal } from "./ui/AdminDashboardModal";
import { BattleHud } from "./ui/BattleHud";
import { CustomizationModal } from "./ui/CustomizationModal";
import { FpsOverlay } from "./ui/FpsOverlay";
import { FullMapModal } from "./ui/FullMapModal";
import { InfoDialog } from "./ui/InfoDialog";
import { InventoryModal } from "./ui/InventoryModal";
import { InviteToast } from "./ui/InviteToast";
import { LoadingScreen } from "./ui/LoadingScreen";
import { Lobby } from "./ui/Lobby";
import { LoginScreen } from "./ui/LoginScreen";
import { MapHud } from "./ui/MapHud";
import { MatchResultModal } from "./ui/MatchResultModal";
import { MissionsHubModal } from "./ui/MissionsHubModal";
import { MultiplayerOverlay } from "./ui/MultiplayerOverlay";
import { PauseMenu } from "./ui/PauseMenu";
import { ProfileModal } from "./ui/ProfileModal";
import { ReplayViewerModal } from "./ui/ReplayViewerModal";
import { ReportModal } from "./ui/ReportModal";
import { SettingsDialog } from "./ui/SettingsDialog";
import { SpectatorHud } from "./ui/SpectatorHud";
import { TitleScreen } from "./ui/TitleScreen";
import { TournamentModal } from "./ui/TournamentModal";
import { TutorialModal } from "./ui/TutorialModal";
import { VehicleHud } from "./ui/VehicleHud";
import { WeaponHud } from "./ui/WeaponHud";

function useAudioSync() {
  const soundOn = useGame((s) => s.soundOn);
  const masterVolume = useGame((s) => s.masterVolume);
  const sfxVolume = useGame((s) => s.sfxVolume);
  const musicVolume = useGame((s) => s.musicVolume);
  const screen = useGame((s) => s.screen);

  useEffect(() => {
    setAudioLevels({
      soundOn,
      master: masterVolume / 100,
      sfx: sfxVolume / 100,
      music: musicVolume / 100,
    });
  }, [soundOn, masterVolume, sfxVolume, musicVolume]);

  useEffect(() => {
    setMusicTrack(screen === "playing" ? "match" : "lobby");
  }, [screen]);
}

function useAccountAndCloudSync() {
  const profile = useAuth((s) => s.profile);
  const loadout = useProgression((s) => s.loadout);
  const screen = useGame((s) => s.screen);
  const tutorialCompleted = useGame((s) => s.tutorialCompleted);
  const setTutorialOpen = useGame((s) => s.setTutorialOpen);

  useEffect(() => {
    initAuthListener();
    useMissions.getState().ensureResetPeriods();
  }, []);

  useEffect(() => {
    if (!profile?.uid) return;
    void useProgression.getState().loadFromCloud(profile.uid);
    void useMissions.getState().loadFromCloud(profile.uid);
  }, [profile?.uid]);

  useEffect(() => {
    syncCosmeticsToServer(loadout);
  }, [loadout]);

  // Auto-open interactive tutorial once on first entry into the Lobby
  useEffect(() => {
    if (screen === "lobby" && !tutorialCompleted) {
      const id = window.setTimeout(() => {
        if (!useGame.getState().tutorialCompleted) {
          setTutorialOpen(true);
        }
      }, 650);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [screen, tutorialCompleted, setTutorialOpen]);
}

function GlobalToastBanner() {
  const levelUpNotice = useProgression((s) => s.levelUpNotice);
  const dismissLevelUp = useProgression((s) => s.dismissLevelUp);
  const missionToast = useMissions((s) => s.toast);
  const dismissToast = useMissions((s) => s.dismissToast);

  useEffect(() => {
    if (!levelUpNotice) return;
    const id = window.setTimeout(dismissLevelUp, 5000);
    return () => window.clearTimeout(id);
  }, [levelUpNotice, dismissLevelUp]);

  useEffect(() => {
    if (!missionToast) return;
    const id = window.setTimeout(dismissToast, 4500);
    return () => window.clearTimeout(id);
  }, [missionToast, dismissToast]);

  if (!levelUpNotice && !missionToast) return null;

  return (
    <div className="pointer-events-none fixed top-4 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {levelUpNotice ? (
        <div className="flex items-center gap-2 border border-amber-400/70 bg-card/95 px-4 py-2 text-xs font-bold tracking-wider text-amber-200 uppercase shadow-2xl">
          <Sparkles className="size-4 text-amber-400" />
          <span>
            LEVEL UP! LV.{levelUpNotice.level} (+{levelUpNotice.bonusCoins} Coins)
          </span>
        </div>
      ) : null}
      {missionToast ? (
        <div className="flex items-center gap-2 border border-primary/70 bg-card/95 px-4 py-2 text-xs font-bold tracking-wider text-primary-glow uppercase shadow-2xl">
          <Sparkles className="size-4 text-primary" />
          <span>
            {missionToast.title} — {missionToast.subtitle}
          </span>
        </div>
      ) : null}
    </div>
  );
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
  useAccountAndCloudSync();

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
        {screen === "login" ? <LoginScreen /> : null}
        {screen === "lobby" ? <Lobby /> : null}
        {screen === "loading" ? <LoadingScreen /> : null}
        {playing ? <MapHud /> : null}
      </div>
      {playing ? <BattleHud /> : null}
      {playing ? <WeaponHud /> : null}
      {playing ? <VehicleHud /> : null}
      {playing ? <SpectatorHud /> : null}
      {playing ? <FullMapModal /> : null}
      {playing ? <InventoryModal /> : null}
      {playing ? <PauseMenu /> : null}
      {playing ? <MatchResultModal /> : null}
      <FpsOverlay />
      <GlobalToastBanner />
      <CustomizationModal />
      <ProfileModal />
      <MissionsHubModal />
      <ReplayViewerModal />
      <TournamentModal />
      <TutorialModal />
      <ReportModal />
      <AdminDashboardModal />
      <AccountSettingsModal />
      <MultiplayerOverlay />
      <InviteToast />
      <SettingsDialog />
      <InfoDialog />
    </main>
  );
}
