import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Fuel,
  Gauge,
  Lightbulb,
  LogOut,
  Shield,
  Users,
} from "lucide-react";

import { useMatch } from "../battle/matchStore";
import { useT } from "../i18n";
import { useGame } from "../store";
import { VEHICLE_SPECS } from "../vehicles/vehicleData";
import { getVehicleRuntime, touchDriveInput, useVehicles } from "../vehicles/vehicleStore";

export function VehicleHud() {
  const t = useT();
  const fullMapOpen = useGame((s) => s.fullMapOpen);
  const paused = useGame((s) => s.paused);
  const inventoryOpen = useGame((s) => s.inventoryOpen);
  const matchPhase = useMatch((s) => s.matchPhase);

  const activeVehicleId = useVehicles((s) => s.activeVehicleId);
  const nearbyVehicleId = useVehicles((s) => s.nearbyVehicleId);
  const hudSpeedKmh = useVehicles((s) => s.hudSpeedKmh);
  const hudFuel = useVehicles((s) => s.hudFuel);
  const hudHealth = useVehicles((s) => s.hudHealth);
  const hudMaxHealth = useVehicles((s) => s.hudMaxHealth);
  const hudVehicleName = useVehicles((s) => s.hudVehicleName);
  const hudSeatsUsed = useVehicles((s) => s.hudSeatsUsed);
  const hudSeatsMax = useVehicles((s) => s.hudSeatsMax);
  const hudHeadlights = useVehicles((s) => s.hudHeadlights);
  const tryEnterVehicle = useVehicles((s) => s.tryEnterVehicle);
  const exitCurrentVehicle = useVehicles((s) => s.exitCurrentVehicle);
  const toggleHeadlights = useVehicles((s) => s.toggleHeadlights);

  const modalBlocking = fullMapOpen || paused || inventoryOpen || matchPhase !== "active";
  if (modalBlocking) return null;

  // Enter Vehicle Prompt when on foot near an available vehicle
  if (!activeVehicleId) {
    if (!nearbyVehicleId) return null;
    const nearby = getVehicleRuntime(nearbyVehicleId);
    if (!nearby) return null;
    const spec = VEHICLE_SPECS[nearby.kind];
    const occupied = nearby.driverId !== null && nearby.driverId !== "local";

    return (
      <div className="pointer-events-auto fixed bottom-28 left-1/2 z-20 -translate-x-1/2 lg:bottom-32">
        <button
          type="button"
          disabled={occupied}
          onClick={() => tryEnterVehicle(nearby.id)}
          className="flex items-center gap-3 border-2 border-amber-400 bg-card/94 px-4 py-2 text-left shadow-xl backdrop-blur-sm transition hover:scale-[1.02] disabled:opacity-55"
        >
          <span className="grid size-8 shrink-0 place-items-center bg-amber-500 font-display text-2xl leading-none font-bold text-black">
            E
          </span>
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.24em] text-amber-300 uppercase">
              <Car className="size-3.5" />
              {occupied ? t("vehicleOccupied") : t("enterVehicle")}
            </div>
            <div className="font-display text-2xl leading-none tracking-wider text-foreground">
              {spec.name}
            </div>
            <div className="text-[10px] font-semibold text-muted-foreground">
              {spec.seats} {t("vehicleSeats")} · {Math.round(nearby.fuel)}% {t("vehicleFuel")}
            </div>
          </div>
        </button>
      </div>
    );
  }

  const healthPct = Math.max(0, Math.min(100, Math.round((hudHealth / Math.max(1, hudMaxHealth)) * 100)));

  return (
    <div className="pointer-events-none fixed inset-0 z-25">
      {/* Active Vehicle Dashboard (Bottom-Center / Right) */}
      <div className="pointer-events-auto fixed bottom-10 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 lg:bottom-12">
        <div className="flex items-center gap-4 border border-amber-400/50 bg-card/94 px-5 py-3 shadow-2xl backdrop-blur-md">
          {/* Speedometer */}
          <div className="flex items-baseline gap-1.5 pr-2">
            <Gauge className="size-5 self-center text-orange-400" />
            <span className="font-display text-5xl leading-none font-bold text-white">
              {hudSpeedKmh}
            </span>
            <span className="text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
              KM/H
            </span>
          </div>

          <div className="h-10 w-px bg-border" />

          {/* Vehicle Name + Fuel + Health Bars */}
          <div className="min-w-44">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-xl leading-none tracking-wider text-amber-300">
                {hudVehicleName}
              </span>
              <span className="flex items-center gap-1 text-[10px] font-bold text-slate-300">
                <Users className="size-3 text-sky-400" />
                {hudSeatsUsed}/{hudSeatsMax}
              </span>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex items-center justify-between text-[9px] font-bold tracking-wider text-amber-300 uppercase">
                  <span className="flex items-center gap-1">
                    <Fuel className="size-2.5" /> {t("vehicleFuel")}
                  </span>
                  <span className="font-mono">{hudFuel}%</span>
                </div>
                <div className="mt-0.5 h-1.5 bg-muted">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${hudFuel}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[9px] font-bold tracking-wider text-emerald-300 uppercase">
                  <span className="flex items-center gap-1">
                    <Shield className="size-2.5" /> {t("vehicleHull")}
                  </span>
                  <span className="font-mono">{healthPct}%</span>
                </div>
                <div className="mt-0.5 h-1.5 bg-muted">
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${healthPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="h-10 w-px bg-border" />

          {/* Headlights & Exit Actions */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleHeadlights()}
              title={t("vehicleLights")}
              className={`hud-button grid size-10 place-items-center ${hudHeadlights ? "border-amber-400 text-amber-300" : "text-muted-foreground"}`}
            >
              <Lightbulb className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => exitCurrentVehicle()}
              className="flex h-10 items-center gap-1.5 border border-rose-500/60 bg-rose-500/15 px-3 text-xs font-bold tracking-wider text-rose-200 uppercase transition hover:bg-rose-500/30"
            >
              <LogOut className="size-4" />
              <span>[E] {t("exitVehicle")}</span>
            </button>
          </div>
        </div>

        <div className="hidden border border-border bg-card/80 px-3 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase lg:block">
          {t("vehicleControlsHint")}
        </div>
      </div>

      {/* Responsive Mobile Driving Controls (< lg) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex items-end justify-between px-4 lg:hidden">
        {/* Left/Right Steering Pads */}
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={() => {
              touchDriveInput.steerLeft = true;
            }}
            onPointerUp={() => {
              touchDriveInput.steerLeft = false;
            }}
            onPointerCancel={() => {
              touchDriveInput.steerLeft = false;
            }}
            aria-label="Steer Left"
            className="hud-button grid size-14 touch-none place-items-center rounded-sm border-2 border-white/30 bg-card/85"
          >
            <ArrowLeft className="size-6" />
          </button>
          <button
            type="button"
            onPointerDown={() => {
              touchDriveInput.steerRight = true;
            }}
            onPointerUp={() => {
              touchDriveInput.steerRight = false;
            }}
            onPointerCancel={() => {
              touchDriveInput.steerRight = false;
            }}
            aria-label="Steer Right"
            className="hud-button grid size-14 touch-none place-items-center rounded-sm border-2 border-white/30 bg-card/85"
          >
            <ArrowRight className="size-6" />
          </button>
        </div>

        {/* Accelerate / Brake / Handbrake Pedals */}
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={() => {
              touchDriveInput.handbrake = true;
            }}
            onPointerUp={() => {
              touchDriveInput.handbrake = false;
            }}
            onPointerCancel={() => {
              touchDriveInput.handbrake = false;
            }}
            className="hud-button grid h-12 touch-none place-items-center border border-amber-400/60 bg-card/85 px-3 text-xs font-bold uppercase"
          >
            DRIFT
          </button>
          <button
            type="button"
            onPointerDown={() => {
              touchDriveInput.brake = true;
            }}
            onPointerUp={() => {
              touchDriveInput.brake = false;
            }}
            onPointerCancel={() => {
              touchDriveInput.brake = false;
            }}
            aria-label="Brake or Reverse"
            className="grid size-14 touch-none place-items-center border-2 border-rose-500/70 bg-rose-950/80 text-rose-200"
          >
            <ArrowDown className="size-6" />
          </button>
          <button
            type="button"
            onPointerDown={() => {
              touchDriveInput.accel = true;
            }}
            onPointerUp={() => {
              touchDriveInput.accel = false;
            }}
            onPointerCancel={() => {
              touchDriveInput.accel = false;
            }}
            aria-label="Accelerate"
            className="play-button grid size-16 touch-none place-items-center border-2 border-amber-300"
          >
            <ArrowUp className="size-7" />
          </button>
        </div>
      </div>
    </div>
  );
}
