import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flag,
  LogOut,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useMatch } from "../battle/matchStore";
import { useT } from "../i18n";
import { listSpectatorTargets, resolveSpectatorTarget } from "../map/spectatorCamera";
import { leaveRoom } from "../multiplayer/socketClient";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { useGame } from "../store";

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function SpectatorHud() {
  const t = useT();
  const spectatingId = useMatch((s) => s.spectatingId);
  const setSpectatingId = useMatch((s) => s.setSpectatingId);
  const aliveCount = useMatch((s) => s.aliveCount);
  const matchDurationSec = useMatch((s) => s.matchDurationSec);
  const freeCam = useGame((s) => s.spectatorFreeCam);
  const setFreeCam = useGame((s) => s.setSpectatorFreeCam);
  const setScreen = useGame((s) => s.setScreen);
  const openReportModal = useGame((s) => s.openReportModal);

  const [targetName, setTargetName] = useState("Survivor");
  const [targetId, setTargetId] = useState<string>("");

  useEffect(() => {
    if (!spectatingId) return;
    const sync = () => {
      const resolved = resolveSpectatorTarget(spectatingId);
      if (resolved) {
        setTargetName(resolved.name);
        setTargetId(resolved.id);
      } else {
        setTargetName("Match Arena");
        setTargetId("");
      }
    };
    sync();
    const id = window.setInterval(sync, 400);
    return () => window.clearInterval(id);
  }, [spectatingId]);

  if (!spectatingId) return null;

  function cycleTarget(dir: -1 | 1) {
    const list = listSpectatorTargets();
    if (list.length === 0) return;
    const idx = list.findIndex((item) => item.id === targetId);
    const nextIdx = idx < 0 ? 0 : (idx + dir + list.length) % list.length;
    const next = list[nextIdx];
    if (next) {
      setSpectatingId(next.id);
      setTargetName(next.name);
      setTargetId(next.id);
    }
  }

  function handleExit() {
    setSpectatingId(null);
    setFreeCam(false);
    if (useMultiplayer.getState().inMultiplayerMatch || useMultiplayer.getState().room) {
      void leaveRoom();
    }
    setScreen("lobby");
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-3">
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 border border-primary/60 bg-card/94 px-4 py-2.5 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-2 border-r border-border pr-3">
          <Eye className="size-4 text-primary" />
          <div>
            <div className="text-[10px] font-bold tracking-widest text-primary-glow uppercase">
              {t("spectating")}
            </div>
            <div className="font-display text-2xl leading-none tracking-wider text-foreground">
              {freeCam ? t("freeCam") : targetName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => cycleTarget(-1)}
            disabled={freeCam}
            aria-label={t("prevPlayer")}
            className="hud-button flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold uppercase disabled:opacity-40"
          >
            <ChevronLeft className="size-4" />
            <span className="hidden sm:inline">{t("prevPlayer")}</span>
          </button>
          <button
            type="button"
            onClick={() => cycleTarget(1)}
            disabled={freeCam}
            aria-label={t("nextPlayer")}
            className="hud-button flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold uppercase disabled:opacity-40"
          >
            <span className="hidden sm:inline">{t("nextPlayer")}</span>
            <ChevronRight className="size-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setFreeCam(!freeCam)}
          className="hud-button flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider uppercase"
        >
          <Camera className="size-3.5 text-primary" />
          {freeCam ? t("followCam") : t("freeCam")}
        </button>

        <div className="flex items-center gap-3 border-x border-border px-3 text-xs font-bold">
          <span className="flex items-center gap-1 text-emerald-300">
            <Users className="size-3.5" />
            {aliveCount}
          </span>
          <span className="flex items-center gap-1 font-mono text-sky-300">
            <Clock className="size-3.5" />
            {formatClock(matchDurationSec)}
          </span>
        </div>

        {targetId ? (
          <button
            type="button"
            onClick={() => openReportModal(targetName)}
            className="hud-button flex items-center gap-1 border-rose-500/40 px-2.5 py-1.5 text-xs font-bold text-rose-300 uppercase"
          >
            <Flag className="size-3.5" />
            <span className="hidden sm:inline">{t("reportPlayer")}</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={handleExit}
          className="play-button hud-cut flex items-center gap-1.5 px-4 py-1.5 font-display text-xl leading-none tracking-wider uppercase"
        >
          <LogOut className="size-4" />
          {t("returnToLobby")}
        </button>
      </div>
    </div>
  );
}
