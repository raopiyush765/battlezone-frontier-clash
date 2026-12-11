import { Compass, MapPin, Minus, Navigation, Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import { useMatch } from "../battle/matchStore";
import { useT } from "../i18n";
import { getBakedIslandMap, mapNormToWorld, worldToMapNorm } from "../map/mapCanvas";
import { MAP_LOCATIONS, WORLD_SIZE, type MapLocation } from "../map/mapData";
import { playerRuntime, teleportPlayerTo } from "../map/playerState";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { getRemotePlayersIterable } from "../multiplayer/remotePlayers";
import { useGame } from "../store";
import { getVehiclesIterable } from "../vehicles/vehicleStore";

const CANVAS_SIZE = 720;

export function FullMapModal() {
  const t = useT();
  const open = useGame((s) => s.fullMapOpen);
  const setOpen = useGame((s) => s.setFullMapOpen);
  const currentLocation = useGame((s) => s.currentLocation);
  const inMultiplayerMatch = useMultiplayer((s) => s.inMultiplayerMatch);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hasWaypoint, setHasWaypoint] = useState(false);
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, basePanX: 0, basePanY: 0 });

  useEffect(() => {
    if (!open) return;
    setHasWaypoint(playerRuntime.waypoint !== null);
  }, [open]);

  // Live render of the Full Map canvas while open
  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    const baseMap = getBakedIslandMap();

    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#0b3559";
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.translate(w * 0.5 + pan.x, h * 0.5 + pan.y);
        ctx.scale(zoom, zoom);
        ctx.translate(-w * 0.5, -h * 0.5);

        ctx.drawImage(baseMap, 0, 0, w, h);

        // Draw all 8 Named Location labels & markers
        for (const loc of MAP_LOCATIONS) {
          const { u, v } = worldToMapNorm(loc.x, loc.z);
          const lx = u * w;
          const ly = v * h;

          // Subtle zone ring
          ctx.beginPath();
          ctx.arc(lx, ly, 16 / Math.sqrt(zoom), 0, Math.PI * 2);
          ctx.strokeStyle = loc.accent;
          ctx.lineWidth = 1.6 / zoom;
          ctx.stroke();

          // Location center dot
          ctx.beginPath();
          ctx.arc(lx, ly, 4 / Math.sqrt(zoom), 0, Math.PI * 2);
          ctx.fillStyle = loc.accent;
          ctx.fill();

          // High-contrast tactical label
          const fontSize = Math.max(10, Math.round(14 / Math.sqrt(zoom)));
          ctx.font = `700 ${fontSize}px Rajdhani, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          const labelY = ly - 10 / Math.sqrt(zoom);
          ctx.lineWidth = 3.5 / Math.sqrt(zoom);
          ctx.strokeStyle = "rgba(10, 15, 24, 0.92)";
          ctx.strokeText(loc.name, lx, labelY);
          ctx.fillStyle = "#f8fafc";
          ctx.fillText(loc.name, lx, labelY);
        }

        // Waypoint marker & dashed route line
        const wp = playerRuntime.waypoint;
        const pNorm = worldToMapNorm(playerRuntime.x, playerRuntime.z);
        const px = pNorm.u * w;
        const py = pNorm.v * h;

        if (wp) {
          const wNorm = worldToMapNorm(wp.x, wp.z);
          const wx = wNorm.u * w;
          const wy = wNorm.v * h;
          ctx.beginPath();
          ctx.setLineDash([7 / zoom, 5 / zoom]);
          ctx.moveTo(px, py);
          ctx.lineTo(wx, wy);
          ctx.strokeStyle = "rgba(251, 191, 36, 0.9)";
          ctx.lineWidth = 2.2 / zoom;
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(wx, wy, 7 / Math.sqrt(zoom), 0, Math.PI * 2);
          ctx.fillStyle = "#f59e0b";
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2 / zoom;
          ctx.stroke();
        }

        // Safe Zone & Next Zone rings on Full Map
        const zone = useMatch.getState().safeZone;
        const pxPerWorld = w / WORLD_SIZE;
        if (zone.currentRadius > 0.5) {
          const zNorm = worldToMapNorm(zone.currentX, zone.currentZ);
          ctx.beginPath();
          ctx.arc(zNorm.u * w, zNorm.v * h, zone.currentRadius * pxPerWorld, 0, Math.PI * 2);
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 3 / zoom;
          ctx.stroke();
        }
        if (zone.nextRadius > 0.5) {
          const nNorm = worldToMapNorm(zone.nextX, zone.nextZ);
          ctx.beginPath();
          ctx.setLineDash([8 / zoom, 6 / zoom]);
          ctx.arc(nNorm.u * w, nNorm.v * h, zone.nextRadius * pxPerWorld, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
          ctx.lineWidth = 2.2 / zoom;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Island vehicles on Full Map
        for (const veh of getVehiclesIterable()) {
          const vNorm = worldToMapNorm(veh.x, veh.z);
          const vx = vNorm.u * w;
          const vy = vNorm.v * h;
          const s = 4.5 / Math.sqrt(zoom);
          ctx.fillStyle = "#facc15";
          ctx.fillRect(vx - s, vy - s, s * 2, s * 2);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.2 / zoom;
          ctx.strokeRect(vx - s, vy - s, s * 2, s * 2);
        }

        // Connected remote multiplayer players
        for (const rp of getRemotePlayersIterable()) {
          if (!rp.alive) continue;
          const rNorm = worldToMapNorm(rp.rx, rp.rz);
          const rx = rNorm.u * w;
          const ry = rNorm.v * h;

          ctx.beginPath();
          ctx.arc(rx, ry, 6.5 / Math.sqrt(zoom), 0, Math.PI * 2);
          ctx.fillStyle = "#38bdf8";
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.6 / zoom;
          ctx.stroke();

          const rFont = Math.max(9, Math.round(11 / Math.sqrt(zoom)));
          ctx.font = `700 ${rFont}px Rajdhani, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.lineWidth = 3 / Math.sqrt(zoom);
          ctx.strokeStyle = "rgba(8, 15, 24, 0.92)";
          ctx.strokeText(rp.username, rx, ry - 8 / Math.sqrt(zoom));
          ctx.fillStyle = "#bae6fd";
          ctx.fillText(rp.username, rx, ry - 8 / Math.sqrt(zoom));
        }

        // Player directional marker & view cone
        const heading = -playerRuntime.yaw;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(heading);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 32 / Math.sqrt(zoom), -Math.PI * 0.5 - 0.42, -Math.PI * 0.5 + 0.42);
        ctx.closePath();
        ctx.fillStyle = "rgba(251, 146, 60, 0.28)";
        ctx.fill();

        const arrow = 10 / Math.sqrt(zoom);
        ctx.beginPath();
        ctx.moveTo(0, -arrow * 1.25);
        ctx.lineTo(arrow * 0.85, arrow);
        ctx.lineTo(0, arrow * 0.5);
        ctx.lineTo(-arrow * 0.85, arrow);
        ctx.closePath();
        ctx.fillStyle = "#fb923c";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6 / zoom;
        ctx.stroke();
        ctx.restore();

        ctx.restore();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [open, zoom, pan]);

  if (!open) return null;

  const clampPan = (nx: number, ny: number, z: number) => {
    const limit = ((z - 1) * CANVAS_SIZE) * 0.5;
    return {
      x: Math.max(-limit, Math.min(limit, nx)),
      y: Math.max(-limit, Math.min(limit, ny)),
    };
  };

  const changeZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3.5, Number((prev + delta).toFixed(2))));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      basePanX: pan.x,
      basePanY: pan.y,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
    if (zoom > 1) {
      const rect = e.currentTarget.getBoundingClientRect();
      const scaleX = CANVAS_SIZE / Math.max(1, rect.width);
      const scaleY = CANVAS_SIZE / Math.max(1, rect.height);
      setPan(
        clampPan(
          dragRef.current.basePanX + dx * scaleX,
          dragRef.current.basePanY + dy * scaleY,
          zoom,
        ),
      );
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const wasClick = dragRef.current.active && !dragRef.current.moved;
    dragRef.current.active = false;
    if (!wasClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    const mapX = (cx - CANVAS_SIZE * 0.5 - pan.x) / zoom + CANVAS_SIZE * 0.5;
    const mapY = (cy - CANVAS_SIZE * 0.5 - pan.y) / zoom + CANVAS_SIZE * 0.5;
    const u = Math.max(0, Math.min(1, mapX / CANVAS_SIZE));
    const v = Math.max(0, Math.min(1, mapY / CANVAS_SIZE));
    playerRuntime.waypoint = mapNormToWorld(u, v);
    setHasWaypoint(true);
  };

  const handleDeployToLocation = (loc: MapLocation) => {
    teleportPlayerTo(loc.x + loc.spawnOffset[0], loc.z + loc.spawnOffset[1]);
    setOpen(false);
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-background/88 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t("map")}
    >
      <div className="hud-panel flex h-full max-h-[820px] w-full max-w-5xl flex-col overflow-hidden">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Compass className="size-6 text-primary" />
            <h2 className="font-display text-3xl leading-none tracking-widest uppercase">
              {t("islandWilds")} — {t("map")}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {hasWaypoint ? (
              <button
                type="button"
                onClick={() => {
                  playerRuntime.waypoint = null;
                  setHasWaypoint(false);
                }}
                className="hud-button flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider uppercase"
              >
                <MapPin className="size-3.5 text-primary" />
                {t("clearWaypoint")}
              </button>
            ) : null}
            <button
              type="button"
              aria-label={t("zoomOut")}
              onClick={() => changeZoom(-0.5)}
              className="hud-button grid size-9 place-items-center"
            >
              <Minus className="size-4" />
            </button>
            <span className="min-w-12 text-center font-display text-xl leading-none text-primary-glow">
              {zoom.toFixed(1)}×
            </span>
            <button
              type="button"
              aria-label={t("zoomIn")}
              onClick={() => changeZoom(0.5)}
              className="hud-button grid size-9 place-items-center"
            >
              <Plus className="size-4" />
            </button>
            <button
              type="button"
              aria-label={t("resetZoom")}
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="hud-button grid size-9 place-items-center"
            >
              <RotateCcw className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="hud-button hud-cut ml-2 flex items-center gap-1.5 border-primary/60 bg-primary/20 px-3.5 py-2 font-display text-xl leading-none tracking-wider text-foreground uppercase"
            >
              <X className="size-4" />
              <span className="pt-0.5">{t("closeMap")}</span>
            </button>
          </div>
        </div>

        {/* Main Content: Interactive Map Canvas + 8 Location Fast-Travel List */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 md:grid-cols-[minmax(0,1fr)_16.5rem]">
          <div className="relative flex min-h-0 items-center justify-center overflow-hidden border border-border bg-[#0b3559]">
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="aspect-square max-h-full max-w-full cursor-crosshair touch-none"
            />
            <p className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 bg-background/85 px-3 py-1 text-xs font-semibold tracking-wider text-muted-foreground">
              {inMultiplayerMatch ? t("serverAuthMapHint") : t("mapHint")}
            </p>
          </div>

          <aside className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-1">
            <h3 className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
              {t("locations")} ({MAP_LOCATIONS.length})
            </h3>
            {MAP_LOCATIONS.map((loc) => {
              const active = loc.id === currentLocation;
              return (
                <div
                  key={loc.id}
                  className={`flex items-center justify-between gap-2 border p-2.5 ${
                    active ? "border-primary bg-primary/15" : "border-border bg-card/70"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="size-2.5 shrink-0" style={{ backgroundColor: loc.accent }} />
                      <span className="truncate font-display text-xl leading-none tracking-wide">
                        {loc.name}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{loc.subtitle}</p>
                  </div>
                  {inMultiplayerMatch ? (
                    <button
                      type="button"
                      onClick={() => {
                        playerRuntime.waypoint = { x: loc.x, z: loc.z };
                        setHasWaypoint(true);
                      }}
                      className="hud-button flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-xs font-bold tracking-wider uppercase"
                    >
                      <MapPin className="size-3.5 text-primary" />
                      {t("map")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDeployToLocation(loc)}
                      className="hud-button flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-xs font-bold tracking-wider uppercase"
                    >
                      <Navigation className="size-3.5 text-primary" />
                      {t("deployHere")}
                    </button>
                  )}
                </div>
              );
            })}
          </aside>
        </div>
      </div>
    </div>
  );
}
