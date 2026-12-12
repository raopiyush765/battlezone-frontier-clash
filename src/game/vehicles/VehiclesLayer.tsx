import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { playVehicleCollision, updateVehicleEngineSound } from "../audio";
import { useMatch } from "../battle/matchStore";
import { resolvePlayerCollisions } from "../map/mapCollision";
import { WATER_Y, WORLD_RADIUS } from "../map/mapData";
import { getWalkableSurfaceHeight } from "../map/mapTerrain";
import { playerRuntime } from "../map/playerState";
import { useGame } from "../store";
import { VEHICLE_SPECS } from "./vehicleData";
import { AnimatedVehicleModel } from "./VehicleModels";
import {
  emitActiveVehicleState,
  getVehicleRuntime,
  getVehiclesIterable,
  subscribeVehicleIds,
  touchDriveInput,
  useVehicles,
} from "./vehicleStore";

const camGoalVec = new THREE.Vector3();
const camLookVec = new THREE.Vector3();

/**
 * Renders all island vehicles, drives active vehicle physics + chase camera + engine audio,
 * and scans for the nearest enterable vehicle.
 */
export function VehiclesLayer() {
  const camera = useThree((s) => s.camera);
  const [vehicleIds, setVehicleIds] = useState<string[]>([]);
  const keysRef = useRef(new Set<string>());
  const hudSyncAccumRef = useRef(0);
  const netSyncAccumRef = useRef(0);

  useEffect(() => {
    return subscribeVehicleIds(setVehicleIds);
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysRef.current.add(e.code);
      if (e.code === "KeyL" && useVehicles.getState().activeVehicleId) {
        useVehicles.getState().toggleHeadlights();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      updateVehicleEngineSound(false, 0, 1);
    };
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const game = useGame.getState();
    const matchPhase = useMatch.getState().matchPhase;
    const vStore = useVehicles.getState();
    const activeId = vStore.activeVehicleId;

    if (!activeId) {
      updateVehicleEngineSound(false, 0, 1);
      let bestId: string | null = null;
      let bestDist = 6.2;
      for (const v of getVehiclesIterable()) {
        if (v.health <= 0) continue;
        const spec = VEHICLE_SPECS[v.kind];
        const d = Math.hypot(v.x - playerRuntime.x, v.z - playerRuntime.z);
        if (d < spec.radius + 3.2 && d < bestDist) {
          bestDist = d;
          bestId = v.id;
        }
      }
      if (bestId !== vStore.nearbyVehicleId) {
        vStore.setNearbyVehicleId(bestId);
      }
      return;
    }

    const v = getVehicleRuntime(activeId);
    if (!v) {
      updateVehicleEngineSound(false, 0, 1);
      return;
    }
    const spec = VEHICLE_SPECS[v.kind];
    const blocked =
      game.paused || game.fullMapOpen || game.inventoryOpen || matchPhase !== "active";

    const keys = keysRef.current;
    const throttle =
      !blocked && (keys.has("KeyW") || keys.has("ArrowUp") || touchDriveInput.accel) ? 1 : 0;
    const reverse =
      !blocked && (keys.has("KeyS") || keys.has("ArrowDown") || touchDriveInput.brake) ? 1 : 0;
    const steerLeft =
      !blocked && (keys.has("KeyA") || keys.has("ArrowLeft") || touchDriveInput.steerLeft) ? 1 : 0;
    const steerRight =
      !blocked && (keys.has("KeyD") || keys.has("ArrowRight") || touchDriveInput.steerRight) ? 1 : 0;
    const handbrake = !blocked && (keys.has("Space") || touchDriveInput.handbrake);

    const hasFuel = v.fuel > 0.05;
    let accel = 0;
    if (handbrake) {
      const dec = spec.brakeDecel * 1.45 * dt;
      if (Math.abs(v.speed) <= dec) v.speed = 0;
      else v.speed -= Math.sign(v.speed) * dec;
      v.braking = true;
    } else if (throttle > 0 && hasFuel) {
      accel = v.speed < 0 ? spec.brakeDecel * 1.2 : spec.acceleration;
      v.speed = Math.min(spec.maxSpeed, v.speed + accel * dt);
      v.braking = v.speed < -0.5;
    } else if (reverse > 0 && hasFuel) {
      if (v.speed > 0.6) {
        v.speed = Math.max(0, v.speed - spec.brakeDecel * dt);
        v.braking = true;
      } else {
        v.speed = Math.max(-spec.reverseSpeed, v.speed - spec.acceleration * 0.65 * dt);
        v.braking = true;
      }
    } else {
      const drag = 6.2 * dt;
      if (Math.abs(v.speed) <= drag) v.speed = 0;
      else v.speed -= Math.sign(v.speed) * drag;
      v.braking = false;
    }

    if ((throttle > 0 || reverse > 0) && hasFuel) {
      v.fuel = Math.max(0, v.fuel - spec.fuelBurnPerSec * dt);
    }

    const targetSteer = steerLeft - steerRight;
    v.steer += (targetSteer - v.steer) * Math.min(1, dt * 10);
    if (Math.abs(v.speed) > 0.35) {
      const dirSign = v.speed >= 0 ? 1 : -1;
      const speedFactor = Math.min(1, Math.abs(v.speed) / 7);
      const driftBoost = handbrake ? 1.45 : 1;
      v.yaw += v.steer * spec.turnRate * speedFactor * driftBoost * dirSign * dt;
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    let nx = v.x + fwdX * v.speed * dt;
    let nz = v.z + fwdZ * v.speed * dt;

    const radial = Math.hypot(nx, nz);
    if (radial > WORLD_RADIUS - 14) {
      const clampS = (WORLD_RADIUS - 14) / radial;
      nx *= clampS;
      nz *= clampS;
      v.speed *= 0.4;
    }

    const groundNext = getWalkableSurfaceHeight(nx, nz);
    if (groundNext < WATER_Y - 0.65) {
      if (Math.abs(v.speed) > 4.5) playVehicleCollision(Math.min(1, Math.abs(v.speed) / 24));
      v.speed *= -0.25;
      nx = v.x;
      nz = v.z;
    } else {
      const resolved = resolvePlayerCollisions(nx, v.y, nz, spec.radius * 0.72, 2.2);
      if (Math.hypot(resolved.x - nx, resolved.z - nz) > 0.15) {
        if (Math.abs(v.speed) > 4.5) playVehicleCollision(Math.min(1, Math.abs(v.speed) / 22));
        v.speed *= 0.55;
      }
      v.x = resolved.x;
      v.z = resolved.z;
    }

    const groundCur = Math.max(WATER_Y - 0.3, getWalkableSurfaceHeight(v.x, v.z));
    v.y += (groundCur - v.y) * Math.min(1, dt * 14);

    const frontGround = getWalkableSurfaceHeight(v.x + fwdX * 1.8, v.z + fwdZ * 1.8);
    const backGround = getWalkableSurfaceHeight(v.x - fwdX * 1.8, v.z - fwdZ * 1.8);
    const slopePitch = Math.atan2(backGround - frontGround, 3.6);
    v.pitch += (Math.max(-0.42, Math.min(0.42, slopePitch)) - v.pitch) * Math.min(1, dt * 9);

    playerRuntime.x = v.x;
    playerRuntime.y = v.y;
    playerRuntime.z = v.z;
    playerRuntime.vx = fwdX * v.speed;
    playerRuntime.vz = fwdZ * v.speed;
    playerRuntime.vy = 0;
    playerRuntime.charYaw = v.yaw;
    playerRuntime.yaw = v.yaw + Math.PI;
    playerRuntime.moving = Math.abs(v.speed) > 0.4;
    playerRuntime.grounded = true;
    playerRuntime.speed = Math.abs(v.speed);

    const camDist = spec.cameraDist + Math.min(2.6, Math.abs(v.speed) * 0.08);
    const camTargetX = v.x - fwdX * camDist;
    const camTargetZ = v.z - fwdZ * camDist;
    const camGround = getWalkableSurfaceHeight(camTargetX, camTargetZ);
    const camTargetY = Math.max(v.y + spec.cameraHeight, camGround + 1.8);
    camGoalVec.set(camTargetX, camTargetY, camTargetZ);
    camera.position.lerp(camGoalVec, 1 - Math.exp(-8.5 * dt));
    camLookVec.set(v.x + fwdX * 3.5, v.y + 1.65, v.z + fwdZ * 3.5);
    camera.lookAt(camLookVec);

    updateVehicleEngineSound(
      !blocked,
      Math.min(1, Math.abs(v.speed) / spec.maxSpeed),
      spec.enginePitch,
    );

    hudSyncAccumRef.current += dt;
    if (hudSyncAccumRef.current >= 0.08) {
      hudSyncAccumRef.current = 0;
      useVehicles.getState().syncHudFromRuntime(v);
    }

    netSyncAccumRef.current += dt;
    if (netSyncAccumRef.current >= 0.05) {
      netSyncAccumRef.current = 0;
      emitActiveVehicleState(v);
    }
  });

  if (vehicleIds.length === 0) return null;

  return (
    <group name="island-vehicles">
      {vehicleIds.map((id) => {
        const v = getVehicleRuntime(id);
        return <AnimatedVehicleModel key={id} vehicleId={id} kind={v?.kind ?? "jeep"} />;
      })}
    </group>
  );
}
