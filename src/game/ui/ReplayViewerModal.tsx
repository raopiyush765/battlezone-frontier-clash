import { Film, Pause, Play, RotateCcw, Skull, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { sampleReplayFrame, useReplayStore } from "../battle/replaySystem";
import { useT } from "../i18n";
import { getBakedIslandMap, worldToMapNorm } from "../map/mapCanvas";
import { WORLD_SIZE } from "../map/mapData";
import { useGame } from "../store";

const SPEEDS = [0.5, 1, 2, 4] as const;

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function ReplayViewerModal() {
  const t = useT();
  const activeModal = useGame((s) => s.activeModal);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const replays = useReplayStore((s) => s.history);
  const activeReplayId = useReplayStore((s) => s.activeReplayId);
  const openReplay = useReplayStore((s) => s.openReplay);

  const open = activeModal === "replays";
  const replay = replays.find((r) => r.id === activeReplayId) ?? replays[0] ?? null;

  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [cursorSec, setCursorSec] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setCursorSec(0);
    setPlaying(true);
  }, [replay?.id]);

  useEffect(() => {
    if (!open || !replay || !playing) return;
    let last = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setCursorSec((prev) => {
        const next = prev + dt * speed;
        if (next >= replay.durationSec) {
          setPlaying(false);
          return replay.durationSec;
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [open, replay, playing, speed]);

  useEffect(() => {
    if (!open || !replay) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const size = canvas.width;
    const baseMap = getBakedIslandMap();
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(baseMap, 0, 0, size, size);

    const frame = sampleReplayFrame(replay, cursorSec);
    if (!frame) return;

    // Safe Zone circle
    const zNorm = worldToMapNorm(frame.zoneX, frame.zoneZ);
    const zx = zNorm.u * size;
    const zy = zNorm.v * size;
    const zr = (frame.zoneRadius / WORLD_SIZE) * size;
    ctx.beginPath();
    ctx.arc(zx, zy, Math.max(2, zr), 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.95)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Trail of local player up to cursorSec
    ctx.beginPath();
    let started = false;
    for (const snap of replay.frames) {
      if (snap.t > cursorSec) break;
      const localActor = snap.actors.find((a) => a.isLocal);
      if (!localActor) continue;
      const pNorm = worldToMapNorm(localActor.x, localActor.z);
      const px = pNorm.u * size;
      const py = pNorm.v * size;
      if (!started) {
        ctx.moveTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.strokeStyle = "rgba(251, 146, 60, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vehicles
    for (const v of frame.vehicles) {
      const vn = worldToMapNorm(v.x, v.z);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(vn.u * size - 3, vn.v * size - 3, 6, 6);
    }

    // Combatants (others + local)
    for (const actor of frame.actors) {
      const an = worldToMapNorm(actor.x, actor.z);
      ctx.beginPath();
      ctx.arc(an.u * size, an.v * size, actor.isLocal ? 6 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = actor.isLocal ? "#fb923c" : actor.alive ? "#38bdf8" : "#64748b";
      ctx.fill();
      if (actor.isLocal) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }, [open, replay, cursorSec]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("replays")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="hud-panel flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-border bg-card/96 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Film className="size-6 text-primary" />
            <h2 className="font-display text-3xl leading-none tracking-wider uppercase">
              {t("replays")}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label={t("close")}
            className="hud-button grid size-9 place-items-center"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
          {/* Saved match replays list */}
          <div className="flex flex-col gap-2">
            <div className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
              {t("matchHistory")} ({replays.length})
            </div>
            {replays.length === 0 ? (
              <div className="border border-dashed border-border p-4 text-xs text-muted-foreground">
                {t("noReplaysYet")}
              </div>
            ) : (
              replays.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => openReplay(r.id)}
                  className={`border p-2.5 text-left text-xs transition ${
                    replay?.id === r.id
                      ? "border-primary bg-primary/15"
                      : "border-border bg-secondary/40 hover:border-primary/60"
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className={r.won ? "text-amber-300" : "text-foreground"}>
                      #{r.placement}/{r.totalCombatants} · {r.mode.toUpperCase()}
                    </span>
                    <span className="font-mono text-muted-foreground">{fmtSec(r.durationSec)}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {r.eliminations} {t("eliminations")} · {Math.round(r.damageDealt)} DMG
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Replay Canvas + Timeline Controls */}
          {replay ? (
            <div className="flex flex-col gap-3">
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem]">
                <div className="flex justify-center border border-border bg-black/50 p-2">
                  <canvas
                    ref={canvasRef}
                    width={420}
                    height={420}
                    className="aspect-square w-full max-w-[420px]"
                  />
                </div>
                <div className="flex flex-col gap-2 border border-border bg-secondary/30 p-3">
                  <div className="text-xs font-bold tracking-widest text-primary-glow uppercase">
                    {t("eliminations")} ({replay.eliminationsLog.length})
                  </div>
                  <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto text-xs">
                    {replay.eliminationsLog.length === 0 ? (
                      <span className="text-muted-foreground">No eliminations recorded.</span>
                    ) : (
                      replay.eliminationsLog.map((ev, i) => (
                        <button
                          key={`${ev.t}-${i}`}
                          type="button"
                          onClick={() => setCursorSec(Math.max(0, ev.t - 1))}
                          className="border border-border/70 bg-card/70 p-2 text-left hover:border-primary"
                        >
                          <div className="flex items-center justify-between font-mono text-[10px] text-sky-300">
                            <span>{fmtSec(ev.t)}</span>
                            <Skull className="size-3 text-orange-400" />
                          </div>
                          <div className="mt-0.5 font-semibold text-foreground">
                            {ev.killer} → {ev.victim}
                          </div>
                          <div className="text-[10px] text-muted-foreground">[{ev.weapon}]</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Scrubber & Playback Bar */}
              <div className="flex flex-wrap items-center gap-3 border border-border bg-secondary/45 px-4 py-3">
                <button
                  type="button"
                  onClick={() => {
                    if (cursorSec >= replay.durationSec) setCursorSec(0);
                    setPlaying((p) => !p);
                  }}
                  className="play-button hud-cut flex items-center gap-1.5 px-4 py-1.5 font-display text-xl leading-none uppercase"
                >
                  {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                  {playing ? t("pauseReplay") : t("playReplay")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCursorSec(0);
                    setPlaying(true);
                  }}
                  aria-label="Restart"
                  className="hud-button grid size-9 place-items-center"
                >
                  <RotateCcw className="size-4" />
                </button>

                <input
                  type="range"
                  min={0}
                  max={Math.max(1, Math.ceil(replay.durationSec))}
                  step={0.2}
                  value={cursorSec}
                  onChange={(e) => setCursorSec(Number(e.target.value))}
                  aria-label="Replay Timeline"
                  className="min-w-32 flex-1 accent-primary"
                />
                <span className="font-mono text-xs text-foreground">
                  {fmtSec(cursorSec)} / {fmtSec(replay.durationSec)}
                </span>

                <div className="flex items-center gap-1">
                  {SPEEDS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`border px-2 py-1 font-mono text-xs font-bold ${
                        speed === s
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid place-items-center border border-dashed border-border p-10 text-sm text-muted-foreground">
              {t("noReplaysYet")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
