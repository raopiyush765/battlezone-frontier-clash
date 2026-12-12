import { Crosshair, Eye, Flame, Footprints, Play, RotateCcw, Shield, Trophy, Users } from "lucide-react";

import { playClick } from "../audio";
import { clearAiCombatants, getAiCombatantsIterable } from "../battle/aiOpponents";
import { useMatch } from "../battle/matchStore";
import { useReplayStore } from "../battle/replaySystem";
import { useT } from "../i18n";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { getRemotePlayersIterable } from "../multiplayer/remotePlayers";
import { leaveRoom } from "../multiplayer/socketClient";
import { useGame } from "../store";
import { clearVehicles } from "../vehicles/vehicleStore";

function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function MatchResultModal() {
  const t = useT();
  const matchPhase = useMatch((s) => s.matchPhase);
  const placement = useMatch((s) => s.placement);
  const totalCombatants = useMatch((s) => s.totalCombatants);
  const eliminations = useMatch((s) => s.eliminations);
  const damageDealt = useMatch((s) => s.damageDealt);
  const distanceTravelled = useMatch((s) => s.distanceTravelled);
  const matchDurationSec = useMatch((s) => s.matchDurationSec);
  const xpEarned = useMatch((s) => s.xpEarned);
  const goldEarned = useMatch((s) => s.goldEarned);
  const spectatingId = useMatch((s) => s.spectatingId);
  const setSpectatingId = useMatch((s) => s.setSpectatingId);
  const respawnLocalPractice = useMatch((s) => s.respawnLocalPractice);
  const inMultiplayerMatch = useMultiplayer((s) => s.inMultiplayerMatch);
  const room = useMultiplayer((s) => s.room);
  const setScreen = useGame((s) => s.setScreen);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const latestReplayId = useReplayStore((s) => s.history[0]?.id ?? null);
  const openReplay = useReplayStore((s) => s.openReplay);

  // When actively spectating, SpectatorHud owns the screen instead of this modal
  if (matchPhase === "active" || spectatingId !== null) return null;

  const isVictory = matchPhase === "victory";
  const aliveSpectateTargets = inMultiplayerMatch
    ? Array.from(getRemotePlayersIterable()).filter((r) => r.alive)
    : Array.from(getAiCombatantsIterable()).filter((a) => a.alive);

  const handleReturnLobby = () => {
    playClick();
    clearAiCombatants();
    clearVehicles();
    if (inMultiplayerMatch || room) {
      void leaveRoom();
    }
    setScreen("lobby");
  };

  const handlePlayAgain = () => {
    playClick();
    if (inMultiplayerMatch || room) {
      void leaveRoom();
      clearAiCombatants();
      clearVehicles();
      setScreen("loading");
      return;
    }
    respawnLocalPractice();
  };

  const handleSpectate = () => {
    playClick();
    const firstTarget = aliveSpectateTargets[0];
    setSpectatingId(firstTarget ? firstTarget.id : "free-cam");
  };

  const handleWatchReplay = () => {
    if (!latestReplayId) return;
    playClick();
    openReplay(latestReplayId);
    setActiveModal("replays");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 duration-500 animate-in fade-in"
      style={{
        background: isVictory
          ? "radial-gradient(ellipse 75% 65% at 50% 42%, rgba(245, 158, 11, 0.28), rgba(7, 10, 15, 0.9) 72%)"
          : "radial-gradient(ellipse 75% 65% at 50% 42%, rgba(239, 68, 68, 0.22), rgba(7, 10, 15, 0.92) 72%)",
      }}
    >
      <div
        className="relative w-full max-w-[580px] overflow-hidden rounded-sm border p-7 duration-500 animate-in zoom-in-95"
        style={{
          background: "linear-gradient(180deg, rgba(13, 18, 26, 0.97), rgba(9, 13, 19, 0.99))",
          borderColor: isVictory ? "rgba(251, 191, 36, 0.65)" : "rgba(248, 113, 113, 0.48)",
          boxShadow: isVictory
            ? "0 30px 90px rgba(0,0,0,0.75), 0 0 70px rgba(245,158,11,0.22)"
            : "0 30px 90px rgba(0,0,0,0.8)",
        }}
      >
        <div
          className="absolute top-0 left-0 h-1.5 w-full"
          style={{
            background: isVictory
              ? "linear-gradient(90deg, transparent, #fbbf24, #f97316, #fbbf24, transparent)"
              : "linear-gradient(90deg, transparent, #f87171, #ea580c, transparent)",
          }}
        />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-sm border"
              style={{
                background: isVictory ? "rgba(251, 191, 36, 0.18)" : "rgba(248, 113, 113, 0.15)",
                borderColor: isVictory ? "rgba(251, 191, 36, 0.55)" : "rgba(248, 113, 113, 0.42)",
              }}
            >
              {isVictory ? (
                <Trophy className="h-7 w-7 text-amber-300" />
              ) : (
                <Shield className="h-7 w-7 text-red-400" />
              )}
            </div>
            <div>
              <div
                className="text-[11px] font-bold tracking-[0.34em] uppercase"
                style={{ color: isVictory ? "#fbbf24" : "#f87171" }}
              >
                {isVictory ? t("matchVictoryTag") : t("matchEliminatedTag")}
              </div>
              <h2 className="font-display text-4xl font-bold tracking-wider text-[#f7f2e8] uppercase sm:text-5xl">
                {isVictory ? t("booyahVictory") : t("matchEliminatedTitle")}
              </h2>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] font-bold tracking-[0.26em] text-slate-400 uppercase">
              {t("matchPlacement")}
            </div>
            <div
              className="font-display text-5xl leading-none font-bold"
              style={{ color: isVictory ? "#fbbf24" : "#f8fafc" }}
            >
              #{placement}
              <span className="text-xl font-semibold text-slate-500">/{totalCombatants}</span>
            </div>
          </div>
        </div>

        {/* 4-Card Full Match Statistics Grid */}
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-sm border border-white/10 bg-black/40 p-3 text-center">
            <Crosshair className="mx-auto mb-1 h-4 w-4 text-orange-400" />
            <div className="text-2xl font-black text-white">{eliminations}</div>
            <div className="text-[10px] font-bold tracking-[0.18em] text-slate-400 uppercase">
              {t("matchElims")}
            </div>
          </div>
          <div className="rounded-sm border border-white/10 bg-black/40 p-3 text-center">
            <Flame className="mx-auto mb-1 h-4 w-4 text-amber-400" />
            <div className="text-2xl font-black text-white">{damageDealt}</div>
            <div className="text-[10px] font-bold tracking-[0.18em] text-slate-400 uppercase">
              {t("matchDamage")}
            </div>
          </div>
          <div className="rounded-sm border border-white/10 bg-black/40 p-3 text-center">
            <Users className="mx-auto mb-1 h-4 w-4 text-sky-400" />
            <div className="text-2xl font-black text-white">{formatDuration(matchDurationSec)}</div>
            <div className="text-[10px] font-bold tracking-[0.18em] text-slate-400 uppercase">
              {t("matchSurvival")}
            </div>
          </div>
          <div className="rounded-sm border border-white/10 bg-black/40 p-3 text-center">
            <Footprints className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
            <div className="text-2xl font-black text-white">{Math.round(distanceTravelled)}m</div>
            <div className="text-[10px] font-bold tracking-[0.18em] text-slate-400 uppercase">
              {t("distanceTravelled")}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-amber-400/25 bg-amber-500/10 px-4 py-3">
          <span className="text-[11px] font-bold tracking-[0.24em] text-amber-200 uppercase">
            {t("matchRewards")}
          </span>
          <div className="flex items-center gap-4 text-sm font-black">
            <span className="text-orange-300">+{xpEarned} XP</span>
            <span className="text-amber-300">+{goldEarned} COINS</span>
            <span className="text-sky-300">+{isVictory ? 25 : 5} GEMS</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          {!isVictory ? (
            <button
              type="button"
              onClick={handleSpectate}
              className="flex flex-1 items-center justify-center gap-2 rounded-sm border border-sky-400/50 bg-sky-500/15 px-4 py-3 text-xs font-bold tracking-[0.2em] text-sky-200 uppercase transition hover:bg-sky-500/25"
            >
              <Eye className="h-4 w-4" />
              {t("spectate")}
            </button>
          ) : null}

          {latestReplayId ? (
            <button
              type="button"
              onClick={handleWatchReplay}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-white/20 bg-white/8 px-4 py-3 text-xs font-bold tracking-[0.18em] text-white uppercase transition hover:border-primary"
            >
              <Play className="h-3.5 w-3.5" />
              Replay
            </button>
          ) : null}

          <button
            type="button"
            onClick={handlePlayAgain}
            className="flex flex-1 items-center justify-center gap-2 rounded-sm border border-white/20 bg-white/10 px-4 py-3 text-xs font-bold tracking-[0.2em] text-white uppercase transition hover:border-orange-400/60 hover:bg-orange-500/15"
          >
            <RotateCcw className="h-4 w-4" />
            {t("playAgain")}
          </button>

          <button
            type="button"
            onClick={handleReturnLobby}
            className="flex flex-1 items-center justify-center gap-2 rounded-sm bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-3 text-xs font-black tracking-[0.22em] text-[#140a04] uppercase shadow-[0_8px_24px_rgba(249,115,22,0.35)] transition hover:brightness-110"
          >
            {t("backToLobby")}
          </button>
        </div>
      </div>
    </div>
  );
}
