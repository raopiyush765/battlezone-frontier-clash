import { Award, Calendar, Crosshair, Flame, MapPin, Play, Trophy, UserRound, X } from "lucide-react";

import { useAuth } from "../auth/authStore";
import { useReplayStore } from "../battle/replaySystem";
import { PLAYER } from "../data";
import { useT } from "../i18n";
import { MAX_PLAYER_LEVEL } from "../progression/cosmeticsCatalog";
import { useProgression } from "../progression/progressionStore";
import { useGame } from "../store";

export function ProfileModal() {
  const t = useT();
  const activeModal = useGame((s) => s.activeModal);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const profile = useAuth((s) => s.profile);
  const setAccountSettingsOpen = useAuth((s) => s.setAccountSettingsOpen);

  const level = useProgression((s) => s.level);
  const xp = useProgression((s) => s.xp);
  const battleCoins = useProgression((s) => s.battleCoins);
  const battleGems = useProgression((s) => s.battleGems);
  const favoriteMode = useProgression((s) => s.favoriteMode);
  const totalDistanceMeters = useProgression((s) => s.totalDistanceMeters);
  const unlockedCount = useProgression((s) => s.unlockedIds.length);

  const history = useReplayStore((s) => s.history);
  const openReplay = useReplayStore((s) => s.openReplay);

  if (activeModal !== "profile") return null;

  const displayName = profile?.username ?? PLAYER.name;
  const effectiveLevel = Math.max(level, profile?.level ?? 1);
  const effectiveXp = Math.max(xp, profile?.xp ?? 0);
  const xpInLevel = effectiveXp % 1000;
  const xpPct = effectiveLevel >= MAX_PLAYER_LEVEL ? 100 : Math.round((xpInLevel / 1000) * 100);
  const totalMatches = Math.max(profile?.totalMatches ?? 0, history.length);
  const wins = Math.max(profile?.wins ?? 0, history.filter((m) => m.won).length);
  const eliminations = Math.max(
    profile?.eliminations ?? 0,
    history.reduce((acc, m) => acc + m.eliminations, 0),
  );
  const winRate = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;
  const createdLabel = profile?.createdAtIso
    ? new Date(profile.createdAtIso).toLocaleDateString()
    : "Season 1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-black/40 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="grid size-12 place-items-center overflow-hidden border border-primary/60 bg-secondary text-primary-glow">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
              ) : (
                <UserRound className="size-7" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-3xl leading-none tracking-wider">{displayName}</h2>
                <span className="bg-primary/20 px-2 py-0.5 font-mono text-xs font-bold text-primary-glow">
                  LV {effectiveLevel}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Calendar className="size-3.5" />
                  Joined {createdLabel}
                </span>
                <span>Favorite: {favoriteMode.toUpperCase()}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {profile ? (
              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  setAccountSettingsOpen(true);
                }}
                className="hud-button px-3 py-1.5 text-xs font-bold uppercase"
              >
                {t("account")}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              aria-label={t("close")}
              className="hud-button p-2"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5">
          {/* XP Progress Bar */}
          <div className="border border-border bg-black/30 p-4">
            <div className="flex items-center justify-between text-xs font-bold tracking-wider uppercase">
              <span className="text-primary-glow">
                Level {effectiveLevel} / {MAX_PLAYER_LEVEL}
              </span>
              <span className="font-mono text-muted-foreground">
                {effectiveXp.toLocaleString()} XP ({xpInLevel}/1000 to next)
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full bg-muted">
              <div className="h-full bg-gradient-to-r from-orange-500 to-amber-400" style={{ width: `${xpPct}%` }} />
            </div>
          </div>

          {/* Career Stat Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="border border-border bg-black/30 p-3.5">
              <Flame className="mb-1 size-4 text-orange-400" />
              <div className="font-display text-3xl leading-none">{totalMatches}</div>
              <div className="mt-1 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                Matches Played
              </div>
            </div>
            <div className="border border-border bg-black/30 p-3.5">
              <Trophy className="mb-1 size-4 text-amber-300" />
              <div className="font-display text-3xl leading-none">
                {wins} <span className="text-base text-muted-foreground">({winRate}%)</span>
              </div>
              <div className="mt-1 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                Total Victories
              </div>
            </div>
            <div className="border border-border bg-black/30 p-3.5">
              <Crosshair className="mb-1 size-4 text-rose-400" />
              <div className="font-display text-3xl leading-none">{eliminations}</div>
              <div className="mt-1 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                Total Eliminations
              </div>
            </div>
            <div className="border border-border bg-black/30 p-3.5">
              <MapPin className="mb-1 size-4 text-sky-400" />
              <div className="font-display text-3xl leading-none">
                {(totalDistanceMeters / 1000).toFixed(1)} km
              </div>
              <div className="mt-1 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                Distance Travelled
              </div>
            </div>
          </div>

          {/* Collection Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-black/25 px-4 py-3 text-xs">
            <span className="flex items-center gap-2 font-bold uppercase">
              <Award className="size-4 text-primary" />
              Unlocked Cosmetics: {unlockedCount} · Coins: {battleCoins} · Gems: {battleGems}
            </span>
            <button
              type="button"
              onClick={() => setActiveModal("customize")}
              className="bg-primary px-3 py-1 font-bold text-primary-foreground uppercase"
            >
              Open Locker
            </button>
          </div>

          {/* Match History (Phase 19) */}
          <div>
            <h3 className="mb-2.5 font-display text-2xl tracking-wider uppercase">{t("matchHistory")}</h3>
            {history.length === 0 ? (
              <div className="border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                No completed matches recorded yet. Deploy to Ember Isle to record match stats and replays.
              </div>
            ) : (
              <div className="grid gap-2">
                {history.slice(0, 12).map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 border border-border bg-black/30 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={
                          m.won
                            ? "bg-amber-500/20 px-2 py-0.5 font-mono font-black text-amber-300"
                            : "bg-slate-700/60 px-2 py-0.5 font-mono font-bold text-slate-200"
                        }
                      >
                        #{m.placement}/{m.totalCombatants}
                      </span>
                      <div>
                        <div className="font-bold text-foreground uppercase">
                          {m.mode} · {m.won ? "BOOYAH VICTORY" : "MATCH COMPLETED"}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {new Date(m.endedAt).toLocaleString()} · {Math.floor(m.durationSec / 60)}m{" "}
                          {Math.floor(m.durationSec % 60)}s
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 font-mono">
                      <span className="text-orange-300">{m.eliminations} ELIMS</span>
                      <span className="text-amber-300">+{m.xpEarned} XP</span>
                      <span className="text-sky-300">{Math.round(m.distanceMeters)}m</span>
                      {m.frames.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            openReplay(m.id);
                            setActiveModal("replays");
                          }}
                          className="flex items-center gap-1 bg-primary px-2.5 py-1 font-sans text-[11px] font-bold text-primary-foreground uppercase"
                        >
                          <Play className="size-3" />
                          Replay
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
