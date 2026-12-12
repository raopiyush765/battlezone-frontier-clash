import {
  ArrowLeft,
  Eye,
  Maximize2,
  Minus,
  Pause,
  Plus,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import { useMatch } from "../battle/matchStore";
import { useT } from "../i18n";
import { getBakedIslandMap, worldToMapNorm } from "../map/mapCanvas";
import { getLocationById, MAP_LOCATIONS, WORLD_SIZE } from "../map/mapData";
import { playerRuntime } from "../map/playerState";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { getRemotePlayersIterable } from "../multiplayer/remotePlayers";
import { leaveRoom } from "../multiplayer/socketClient";
import { useGame } from "../store";
import { getVehiclesIterable, useVehicles } from "../vehicles/vehicleStore";
import { FullscreenButton, IconButton, SettingsButton, SoundButton } from "./controls";

const MINIMAP_PX = 184;
const CARDINALS: readonly { deg: number; label: string }[] = [
  { deg: 0, label: "N" },
  { deg: 45, label: "NE" },
  { deg: 90, label: "E" },
  { deg: 135, label: "SE" },
  { deg: 180, label: "S" },
  { deg: 225, label: "SW" },
  { deg: 270, label: "W" },
  { deg: 315, label: "NW" },
];

/** Top-center live scrolling heading compass with waypoint bearing indicator. */
function TacticalCompass() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Heading in degrees: 0 = North (-Z), 90 = East (+X), 180 = South (+Z), 270 = West (-X)
        const rawDeg = ((-playerRuntime.yaw * 180) / Math.PI) % 360;
        const headingDeg = (rawDeg + 360) % 360;
        const pxPerDeg = w / 150;

        // Tick marks every 15 degrees
        ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
        ctx.lineWidth = 1.2;
        for (let d = 0; d < 360; d += 15) {
          let diff = d - headingDeg;
          if (diff > 180) diff -= 360;
          if (diff < -180) diff += 360;
          if (Math.abs(diff) > 78) continue;
          const x = w * 0.5 + diff * pxPerDeg;
          const isMajor = d % 45 === 0;
          ctx.beginPath();
          ctx.moveTo(x, h - (isMajor ? 14 : 9));
          ctx.lineTo(x, h - 2);
          ctx.stroke();
        }

        // Cardinal letters
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (const c of CARDINALS) {
          let diff = c.deg - headingDeg;
          if (diff > 180) diff -= 360;
          if (diff < -180) diff += 360;
          if (Math.abs(diff) > 72) continue;
          const x = w * 0.5 + diff * pxPerDeg;
          ctx.font = c.label.length === 1 ? "700 16px Teko, sans-serif" : "600 12px Rajdhani, sans-serif";
          ctx.fillStyle = c.label === "N" ? "#fb923c" : "#f1f5f9";
          ctx.fillText(c.label, x, 15);
        }

        // Waypoint indicator diamond on compass tape
        if (playerRuntime.waypoint) {
          const dx = playerRuntime.waypoint.x - playerRuntime.x;
          const dz = playerRuntime.waypoint.z - playerRuntime.z;
          const wpDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
          let diff = wpDeg - headingDeg;
          if (diff > 180) diff -= 360;
          if (diff < -180) diff += 360;
          const clampedX = Math.max(12, Math.min(w - 12, w * 0.5 + diff * pxPerDeg));
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.moveTo(clampedX, 4);
          ctx.lineTo(clampedX + 5, 10);
          ctx.lineTo(clampedX, 16);
          ctx.lineTo(clampedX - 5, 10);
          ctx.closePath();
          ctx.fill();
        }

        // Center notch & numeric degree readout
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 2);
        ctx.lineTo(w * 0.5 - 4, 8);
        ctx.lineTo(w * 0.5 + 4, 8);
        ctx.closePath();
        ctx.fill();

        ctx.font = "700 12px Rajdhani, sans-serif";
        ctx.fillStyle = "#fed7aa";
        ctx.fillText(`${Math.round(headingDeg).toString().padStart(3, "0")}°`, w * 0.5, 30);
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="pointer-events-none flex justify-center">
      <div className="border border-border bg-card/85 px-2 py-0.5">
        <canvas ref={canvasRef} width={280} height={38} className="block h-9 w-56 sm:w-70" />
      </div>
    </div>
  );
}

/** Top-right interactive zoomable minimap with live player marker & location labels. */
function InteractiveMinimap() {
  const t = useT();
  const zoom = useGame((s) => s.minimapZoom);
  const adjustZoom = useGame((s) => s.adjustMinimapZoom);
  const setFullMapOpen = useGame((s) => s.setFullMapOpen);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    const baseMap = getBakedIslandMap();

    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        const size = canvas.width;
        const pNorm = worldToMapNorm(playerRuntime.x, playerRuntime.z);
        const srcSize = baseMap.width / zoom;
        const sx = pNorm.u * baseMap.width - srcSize * 0.5;
        const sy = pNorm.v * baseMap.height - srcSize * 0.5;

        ctx.fillStyle = "#0b3559";
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(baseMap, sx, sy, srcSize, srcSize, 0, 0, size, size);

        // Nearby location names projected into minimap space
        ctx.font = "700 10px Rajdhani, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (const loc of MAP_LOCATIONS) {
          const lNorm = worldToMapNorm(loc.x, loc.z);
          const mx = ((lNorm.u * baseMap.width - sx) / srcSize) * size;
          const my = ((lNorm.v * baseMap.height - sy) / srcSize) * size;
          if (mx < -24 || mx > size + 24 || my < -14 || my > size + 14) continue;
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = "rgba(10, 15, 24, 0.9)";
          ctx.strokeText(loc.name, mx, my);
          ctx.fillStyle = "#f8fafc";
          ctx.fillText(loc.name, mx, my);
        }

        // Waypoint marker
        if (playerRuntime.waypoint) {
          const wNorm = worldToMapNorm(playerRuntime.waypoint.x, playerRuntime.waypoint.z);
          const wx = ((wNorm.u * baseMap.width - sx) / srcSize) * size;
          const wy = ((wNorm.v * baseMap.height - sy) / srcSize) * size;
          ctx.beginPath();
          ctx.setLineDash([4, 3]);
          ctx.moveTo(size * 0.5, size * 0.5);
          ctx.lineTo(wx, wy);
          ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.setLineDash([]);

          const cx = Math.max(8, Math.min(size - 8, wx));
          const cy = Math.max(8, Math.min(size - 8, wy));
          ctx.beginPath();
          ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = "#f59e0b";
          ctx.fill();
        }

        // Safe Zone & Next Zone circles on minimap
        const zone = useMatch.getState().safeZone;
        const pxPerWorld = (baseMap.width / WORLD_SIZE) * (size / srcSize);
        if (zone.currentRadius > 0.5) {
          const zNorm = worldToMapNorm(zone.currentX, zone.currentZ);
          const zx = ((zNorm.u * baseMap.width - sx) / srcSize) * size;
          const zy = ((zNorm.v * baseMap.height - sy) / srcSize) * size;
          ctx.beginPath();
          ctx.arc(zx, zy, zone.currentRadius * pxPerWorld, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(56, 189, 248, 0.92)";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (zone.nextRadius > 0.5) {
          const nNorm = worldToMapNorm(zone.nextX, zone.nextZ);
          const nx = ((nNorm.u * baseMap.width - sx) / srcSize) * size;
          const ny = ((nNorm.v * baseMap.height - sy) / srcSize) * size;
          ctx.beginPath();
          ctx.setLineDash([4, 3]);
          ctx.arc(nx, ny, zone.nextRadius * pxPerWorld, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(248, 250, 252, 0.78)";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Nearby vehicles on minimap
        for (const veh of getVehiclesIterable()) {
          const vNorm = worldToMapNorm(veh.x, veh.z);
          const vx = ((vNorm.u * baseMap.width - sx) / srcSize) * size;
          const vy = ((vNorm.v * baseMap.height - sy) / srcSize) * size;
          if (vx < -6 || vx > size + 6 || vy < -6 || vy > size + 6) continue;
          ctx.fillStyle = "#facc15";
          ctx.fillRect(vx - 2.5, vy - 2.5, 5, 5);
        }

        // Connected multiplayer remote players
        for (const rp of getRemotePlayersIterable()) {
          if (!rp.alive) continue;
          const rNorm = worldToMapNorm(rp.rx, rp.rz);
          const rx = ((rNorm.u * baseMap.width - sx) / srcSize) * size;
          const ry = ((rNorm.v * baseMap.height - sy) / srcSize) * size;
          if (rx < -10 || rx > size + 10 || ry < -10 || ry > size + 10) continue;
          ctx.beginPath();
          ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = "#38bdf8";
          ctx.fill();
          ctx.strokeStyle = "#082f49";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        // Player directional cone + arrow at center
        const heading = -playerRuntime.yaw;
        ctx.save();
        ctx.translate(size * 0.5, size * 0.5);
        ctx.rotate(heading);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 26, -Math.PI * 0.5 - 0.45, -Math.PI * 0.5 + 0.45);
        ctx.closePath();
        ctx.fillStyle = "rgba(251, 146, 60, 0.28)";
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(5.5, 6);
        ctx.lineTo(0, 3);
        ctx.lineTo(-5.5, 6);
        ctx.closePath();
        ctx.fillStyle = "#fb923c";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        // Cardinal N badge
        ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
        ctx.fillRect(size * 0.5 - 8, 2, 16, 13);
        ctx.fillStyle = "#fb923c";
        ctx.font = "700 10px Rajdhani, sans-serif";
        ctx.fillText("N", size * 0.5, 9);
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [zoom]);

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1.5">
      <div className="relative overflow-hidden border-2 border-border bg-card/90 shadow-lg">
        <button
          type="button"
          onClick={() => setFullMapOpen(true)}
          aria-label={t("openMap")}
          title={t("openMap")}
          className="block cursor-pointer"
        >
          <canvas
            ref={canvasRef}
            width={MINIMAP_PX}
            height={MINIMAP_PX}
            className="block size-36 sm:size-44"
          />
        </button>

        {/* Minimap Zoom & Expand Controls */}
        <div className="absolute right-1 bottom-1 flex items-center gap-1">
          <button
            type="button"
            aria-label={t("zoomOut")}
            onClick={() => adjustZoom(-0.5)}
            className="grid size-6 place-items-center border border-border bg-card/90 text-foreground hover:border-primary"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={t("zoomIn")}
            onClick={() => adjustZoom(0.5)}
            className="grid size-6 place-items-center border border-border bg-card/90 text-foreground hover:border-primary"
          >
            <Plus className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={t("openMap")}
            onClick={() => setFullMapOpen(true)}
            className="grid size-6 place-items-center border border-border bg-card/90 text-primary hover:border-primary"
          >
            <Maximize2 className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Mobile & tablet touch joystick, look pad, jump and sprint controls. */
function MobileTouchControls() {
  const t = useT();
  const hudScale = useGame((s) => s.hudScale);
  const hudBottomOffset = useGame((s) => s.hudBottomOffset);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef({ active: false, id: -1, cx: 0, cy: 0 });
  const lookTouch = useRef({ active: false, id: -1, lastX: 0, lastY: 0 });
  const maxR = 38;

  const onJoyDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      active: true,
      id: e.pointerId,
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.5,
    };
  };

  const onJoyMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current.active || joyOrigin.current.id !== e.pointerId) return;
    const dx = e.clientX - joyOrigin.current.cx;
    const dy = e.clientY - joyOrigin.current.cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const nx = dist > 0 ? (dx / dist) * clamped : 0;
    const ny = dist > 0 ? (dy / dist) * clamped : 0;
    setKnob({ x: nx, y: ny });
    playerRuntime.joyX = nx / maxR;
    playerRuntime.joyY = -ny / maxR;
  };

  const onJoyUp = (e: PointerEvent<HTMLDivElement>) => {
    if (joyOrigin.current.id !== e.pointerId) return;
    joyOrigin.current.active = false;
    setKnob({ x: 0, y: 0 });
    playerRuntime.joyX = 0;
    playerRuntime.joyY = 0;
  };

  const onLookDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lookTouch.current = { active: true, id: e.pointerId, lastX: e.clientX, lastY: e.clientY };
  };

  const onLookMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!lookTouch.current.active || lookTouch.current.id !== e.pointerId) return;
    playerRuntime.lookDeltaX += e.clientX - lookTouch.current.lastX;
    playerRuntime.lookDeltaY += e.clientY - lookTouch.current.lastY;
    lookTouch.current.lastX = e.clientX;
    lookTouch.current.lastY = e.clientY;
  };

  const onLookUp = (e: PointerEvent<HTMLDivElement>) => {
    if (lookTouch.current.id !== e.pointerId) return;
    lookTouch.current.active = false;
  };

  const scaleFactor = hudScale / 100;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 lg:hidden">
      {/* Right-half invisible touch-look drag zone */}
      <div
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        className="pointer-events-auto absolute top-28 right-0 bottom-32 left-1/2 touch-none"
      />

      {/* Bottom-left virtual thumbstick */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        style={{
          bottom: `${24 + hudBottomOffset}px`,
          transform: `scale(${scaleFactor})`,
          transformOrigin: "bottom left",
        }}
        className="pointer-events-auto absolute left-5 grid size-28 touch-none place-items-center rounded-full border-2 border-border bg-card/70"
      >
        <div
          className="size-11 rounded-full border border-primary bg-primary/80 shadow-md"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Bottom-right Sprint & Jump touch pads */}
      <div
        style={{
          bottom: `${24 + hudBottomOffset}px`,
          transform: `scale(${scaleFactor})`,
          transformOrigin: "bottom right",
        }}
        className="pointer-events-auto absolute right-5 flex items-center gap-3"
      >
        <button
          type="button"
          onPointerDown={() => {
            playerRuntime.touchSprint = true;
          }}
          onPointerUp={() => {
            playerRuntime.touchSprint = false;
          }}
          onPointerCancel={() => {
            playerRuntime.touchSprint = false;
          }}
          className="hud-button hud-cut px-4 py-3 font-display text-xl leading-none tracking-wider uppercase"
        >
          {t("sprint")}
        </button>
        <button
          type="button"
          onPointerDown={() => {
            playerRuntime.touchJumpQueued = true;
          }}
          className="play-button hud-cut px-5 py-3 font-display text-xl leading-none font-bold tracking-wider uppercase"
        >
          {t("jump")}
        </button>
      </div>
    </div>
  );
}

/** Live coordinate & elevation badge updated gently without flooding React renders. */
function CoordsReadout() {
  const t = useT();
  const [readout, setReadout] = useState({ x: 0, z: 0, y: 0 });
  useEffect(() => {
    const id = window.setInterval(() => {
      setReadout({
        x: Math.round(playerRuntime.x),
        z: Math.round(playerRuntime.z),
        y: Math.max(0, Math.round(playerRuntime.y)),
      });
    }, 250);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="text-xs font-semibold tracking-wider text-muted-foreground">
      X {readout.x} · Z {readout.z} · {t("elevation")} {readout.y}m
    </span>
  );
}

export function MapHud() {
  const t = useT();
  const currentLocationId = useGame((s) => s.currentLocation);
  const cameraMode = useGame((s) => s.cameraMode);
  const toggleCameraMode = useGame((s) => s.toggleCameraMode);
  const togglePaused = useGame((s) => s.togglePaused);
  const fullMapOpen = useGame((s) => s.fullMapOpen);
  const paused = useGame((s) => s.paused);
  const inventoryOpen = useGame((s) => s.inventoryOpen);
  const setScreen = useGame((s) => s.setScreen);
  const inMultiplayerMatch = useMultiplayer((s) => s.inMultiplayerMatch);
  const room = useMultiplayer((s) => s.room);
  const connectionStatus = useMultiplayer((s) => s.connectionStatus);
  const pingMs = useMultiplayer((s) => s.pingMs);
  const remotePlayerCount = useMultiplayer((s) => s.remotePlayerCount);
  const multiplayerOpen = useMultiplayer((s) => s.multiplayerOpen);

  const activeVehicleId = useVehicles((s) => s.activeVehicleId);
  const loc = currentLocationId ? getLocationById(currentLocationId) : undefined;
  const totalOnline = remotePlayerCount + 1;
  const hideTouch = fullMapOpen || paused || inventoryOpen || multiplayerOpen || activeVehicleId !== null;

  function handleExitToLobby() {
    if (inMultiplayerMatch || room) {
      void leaveRoom();
    }
    setScreen("lobby");
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Location Info + Compass + Minimap & Action Controls */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        {/* Top-Left: Pause + Exit + Active Named Location Badge */}
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <IconButton icon={Pause} label={t("paused")} onClick={togglePaused} />
            <button
              type="button"
              onClick={handleExitToLobby}
              className="hud-button hud-cut flex h-10 items-center gap-1.5 px-3 font-display text-xl leading-none tracking-wider uppercase sm:h-11"
            >
              <ArrowLeft className="size-4 text-primary" />
              <span className="hidden pt-0.5 sm:inline">
                {inMultiplayerMatch ? t("leaveMatch") : t("backToLobby")}
              </span>
            </button>
            <IconButton
              icon={Eye}
              label={cameraMode === "third-person" ? t("cameraFirst") : t("cameraThird")}
              onClick={toggleCameraMode}
            />
            <SoundButton />
            <SettingsButton />
            <FullscreenButton />
          </div>

          <div className="border-l-4 border-primary bg-card/85 px-3 py-1.5">
            <div className="font-display text-2xl leading-none tracking-widest text-foreground sm:text-3xl">
              {loc ? loc.name : t("islandWilds")}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              {loc ? (
                <span className="text-xs font-semibold tracking-wider text-primary-glow uppercase">
                  {loc.subtitle}
                </span>
              ) : null}
              <CoordsReadout />
            </div>
          </div>

          {inMultiplayerMatch ? (
            <div className="flex flex-wrap items-center gap-2 border border-sky-500/40 bg-card/90 px-3 py-1.5 text-xs font-bold tracking-wider uppercase">
              <span className="flex items-center gap-1 text-sky-300">
                <Users className="size-3.5" />
                {t("liveSquad")}: {totalOnline}/{room?.maxPlayers ?? 20}
              </span>
              {room ? <span className="font-mono text-primary-glow">{room.code}</span> : null}
              <span
                className={
                  connectionStatus === "connected"
                    ? "flex items-center gap-1 text-emerald-300"
                    : "flex items-center gap-1 text-amber-300"
                }
              >
                {connectionStatus === "connected" ? (
                  <Wifi className="size-3.5" />
                ) : (
                  <WifiOff className="size-3.5" />
                )}
                {connectionStatus === "connected"
                  ? pingMs !== null
                    ? `${pingMs}ms`
                    : t("connected")
                  : t("reconnecting")}
              </span>
            </div>
          ) : null}
        </div>

        {/* Top-Center: Tactical Compass */}
        <TacticalCompass />

        {/* Top-Right: Interactive Zoomable Minimap */}
        <InteractiveMinimap />
      </div>

      {/* Bottom Desktop Controls Strip */}
      <div className="hidden justify-center lg:flex">
        <div className="border border-border bg-card/80 px-4 py-1 text-[11px] font-semibold tracking-wider text-foreground/90 uppercase">
          {t("fullControlsHint")}
        </div>
      </div>

      {/* Mobile Touch Controls (hidden when modals open) */}
      {hideTouch ? null : <MobileTouchControls />}
    </div>
  );
}
