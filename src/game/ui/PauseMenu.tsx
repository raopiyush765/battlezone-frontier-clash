import { Backpack, LogOut, Play, Settings } from "lucide-react";

import { Slider } from "@/components/ui/slider";

import { useT } from "../i18n";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { leaveRoom } from "../multiplayer/socketClient";
import { useGame } from "../store";

export function PauseMenu() {
  const t = useT();
  const paused = useGame((s) => s.paused);
  const setPaused = useGame((s) => s.setPaused);
  const setSettingsOpen = useGame((s) => s.setSettingsOpen);
  const setInventoryOpen = useGame((s) => s.setInventoryOpen);
  const setScreen = useGame((s) => s.setScreen);
  const mouseSensitivity = useGame((s) => s.mouseSensitivity);
  const setMouseSensitivity = useGame((s) => s.setMouseSensitivity);
  const cameraDistance = useGame((s) => s.cameraDistance);
  const setCameraDistance = useGame((s) => s.setCameraDistance);

  const inMultiplayerMatch = useMultiplayer((s) => s.inMultiplayerMatch);
  const room = useMultiplayer((s) => s.room);

  if (!paused) return null;

  function handleExit() {
    if (inMultiplayerMatch || room) {
      void leaveRoom();
    }
    setPaused(false);
    setScreen("lobby");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("paused")}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <div className="hud-panel flex w-full max-w-md flex-col gap-5 border border-border bg-card/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="font-display text-4xl leading-none tracking-widest text-foreground uppercase">
            {t("paused")}
          </h2>
          {inMultiplayerMatch && room ? (
            <span className="border border-primary/50 bg-primary/15 px-2.5 py-1 font-mono text-xs font-bold text-primary-glow">
              {room.code}
            </span>
          ) : null}
        </div>

        {/* Live Camera & Sensitivity Controls */}
        <div className="grid gap-4">
          <div className="grid gap-2">
            <div className="flex items-center justify-between text-xs font-bold tracking-wider uppercase">
              <span className="text-muted-foreground">{t("mouseSensitivity")}</span>
              <span className="font-mono text-primary-glow">{mouseSensitivity.toFixed(2)}×</span>
            </div>
            <Slider
              aria-label={t("mouseSensitivity")}
              min={0.25}
              max={2.5}
              step={0.05}
              value={[mouseSensitivity]}
              onValueChange={(v) => setMouseSensitivity(v[0] ?? 1.0)}
            />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between text-xs font-bold tracking-wider uppercase">
              <span className="text-muted-foreground">{t("cameraDistance")}</span>
              <span className="font-mono text-primary-glow">{cameraDistance.toFixed(1)}m</span>
            </div>
            <Slider
              aria-label={t("cameraDistance")}
              min={3.5}
              max={11.5}
              step={0.2}
              value={[cameraDistance]}
              onValueChange={(v) => setCameraDistance(v[0] ?? 6.4)}
            />
          </div>
        </div>

        {/* Compact Controls Summary */}
        <div className="grid grid-cols-2 gap-1.5 border border-border bg-secondary/35 p-3 text-xs text-muted-foreground">
          <span>
            <strong className="text-foreground">WASD</strong> Move
          </span>
          <span>
            <strong className="text-foreground">SHIFT</strong> Sprint
          </span>
          <span>
            <strong className="text-foreground">SPACE</strong> Jump
          </span>
          <span>
            <strong className="text-foreground">LMB / RMB</strong> Fire / Aim
          </span>
          <span>
            <strong className="text-foreground">R / E</strong> Reload / Loot
          </span>
          <span>
            <strong className="text-foreground">1-3 / Wheel</strong> Switch
          </span>
          <span>
            <strong className="text-foreground">TAB / M</strong> Bag / Map
          </span>
          <span>
            <strong className="text-foreground">V / ESC</strong> View / Pause
          </span>
        </div>

        {/* Primary Actions */}
        <div className="grid gap-2.5">
          <button
            type="button"
            onClick={() => setPaused(false)}
            className="play-button hud-cut flex items-center justify-center gap-2 py-3 font-display text-3xl leading-none font-bold tracking-widest uppercase"
          >
            <Play className="size-5 fill-current" />
            <span>{t("resume")}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setPaused(false);
                setInventoryOpen(true);
              }}
              className="hud-button flex items-center justify-center gap-2 py-2.5 font-display text-2xl leading-none tracking-wider uppercase"
            >
              <Backpack className="size-4 text-primary" />
              <span>{t("inventory")}</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hud-button flex items-center justify-center gap-2 py-2.5 font-display text-2xl leading-none tracking-wider uppercase"
            >
              <Settings className="size-4 text-primary" />
              <span>{t("settings")}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExit}
            className="hud-button flex items-center justify-center gap-2 border-rose-500/40 py-2.5 font-display text-2xl leading-none tracking-wider text-rose-300 uppercase hover:border-rose-400"
          >
            <LogOut className="size-4" />
            <span>{inMultiplayerMatch ? t("leaveMatch") : t("backToLobby")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
