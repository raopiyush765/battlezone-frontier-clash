import {
  Activity,
  Check,
  Flag,
  RefreshCw,
  ShieldAlert,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "../auth/authStore";
import { useT } from "../i18n";
import { fetchAdminOverview, resolveAdminReport } from "../multiplayer/competitiveClient";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { connectMultiplayer } from "../multiplayer/socketClient";
import { useGame } from "../store";

const ADMIN_EMAIL = "raopiyush765@gmail.com";

export function AdminDashboardModal() {
  const t = useT();
  const activeModal = useGame((s) => s.activeModal);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const profile = useAuth((s) => s.profile);
  const overview = useMultiplayer((s) => s.adminOverview);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const open = activeModal === "admin";
  const isAdmin = Boolean(profile?.email && profile.email.toLowerCase() === ADMIN_EMAIL);

  async function refresh() {
    setLoading(true);
    setError(null);
    const res = await fetchAdminOverview();
    setLoading(false);
    if (!res.ok) setError(res.error);
  }

  useEffect(() => {
    if (!open || !isAdmin) return;
    connectMultiplayer();
    void refresh();
  }, [open, isAdmin]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("adminDashboard")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="hud-panel flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-rose-500/50 bg-card/96 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="size-6 text-rose-400" />
            <h2 className="font-display text-3xl leading-none tracking-wider uppercase">
              {t("adminDashboard")}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveModal("tournaments")}
              className="hud-button flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase"
            >
              <Trophy className="size-3.5 text-amber-400" />
              {t("tournaments")}
            </button>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="hud-button flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase"
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              {t("refresh")}
            </button>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              aria-label={t("close")}
              className="hud-button grid size-9 place-items-center"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {!isAdmin ? (
            <div className="border border-rose-500/50 bg-rose-950/40 p-6 text-center text-sm font-bold text-rose-200">
              Access denied. Sign in with a verified administrator account.
            </div>
          ) : (
            <div className="grid gap-5">
              {error ? (
                <div className="border border-amber-500/50 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200">
                  {error}
                </div>
              ) : null}

              {/* Live Server Telemetry Summary */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="border border-border bg-secondary/40 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground uppercase">
                    <Users className="size-3.5 text-sky-400" /> Connected Players
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-foreground">
                    {overview?.connectedPlayers ?? 0}
                  </div>
                </div>
                <div className="border border-border bg-secondary/40 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground uppercase">
                    <Activity className="size-3.5 text-emerald-400" /> Active Matches
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                    {overview?.activeMatches ?? 0}
                  </div>
                </div>
                <div className="border border-border bg-secondary/40 p-3">
                  <div className="text-[11px] text-muted-foreground uppercase">Queued Players</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-amber-300">
                    {overview?.queuedPlayers ?? 0}
                  </div>
                </div>
                <div className="border border-border bg-secondary/40 p-3">
                  <div className="text-[11px] text-muted-foreground uppercase">Server Uptime</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-primary-glow">
                    {Math.floor((overview?.uptimeSec ?? 0) / 60)}m
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {/* Player Reports */}
                <div className="grid gap-2 border border-border bg-secondary/25 p-4">
                  <div className="flex items-center gap-2 font-display text-2xl tracking-wider uppercase">
                    <Flag className="size-4 text-rose-400" />
                    Player Reports ({overview?.reports.length ?? 0})
                  </div>
                  <div className="flex max-h-72 flex-col gap-2 overflow-y-auto text-xs">
                    {!overview || overview.reports.length === 0 ? (
                      <div className="border border-dashed border-border p-4 text-center text-muted-foreground">
                        No open player reports.
                      </div>
                    ) : (
                      overview.reports.map((rep) => (
                        <div
                          key={rep.id}
                          className="border border-border bg-card/80 p-2.5"
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span className="text-foreground">
                              {rep.targetName} · <span className="text-rose-300">{rep.category}</span>
                            </span>
                            <span className="border border-border px-1.5 py-0.5 text-[10px] uppercase">
                              {rep.status}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-muted-foreground">
                            By {rep.reporterName}: {rep.description || "No details"}
                          </div>
                          {rep.status === "open" ? (
                            <div className="mt-2 flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => void resolveAdminReport(rep.id, "reviewed")}
                                className="flex items-center gap-1 bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white uppercase"
                              >
                                <Check className="size-3" /> Mark Reviewed
                              </button>
                              <button
                                type="button"
                                onClick={() => void resolveAdminReport(rep.id, "dismissed")}
                                className="hud-button px-2 py-1 text-[10px] font-bold uppercase"
                              >
                                Dismiss
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Anti-Cheat Security Logs */}
                <div className="grid gap-2 border border-border bg-secondary/25 p-4">
                  <div className="flex items-center gap-2 font-display text-2xl tracking-wider uppercase">
                    <ShieldAlert className="size-4 text-amber-400" />
                    Anti-Cheat Security Events ({overview?.securityEvents.length ?? 0})
                  </div>
                  <div className="flex max-h-72 flex-col gap-2 overflow-y-auto text-xs">
                    {!overview || overview.securityEvents.length === 0 ? (
                      <div className="border border-dashed border-border p-4 text-center text-muted-foreground">
                        No suspicious gameplay anomalies recorded.
                      </div>
                    ) : (
                      overview.securityEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="border border-border bg-card/80 p-2.5"
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span className="text-foreground">{ev.username}</span>
                            <span
                              className={`px-1.5 py-0.5 text-[10px] uppercase ${
                                ev.severity === "high"
                                  ? "bg-rose-500/25 text-rose-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {ev.type}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-muted-foreground">
                            {ev.detail} · {new Date(ev.ts).toLocaleTimeString()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
