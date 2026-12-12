import * as THREE from "three";

import { getAiCombatantsIterable } from "../battle/aiOpponents";
import { getRemotePlayersIterable } from "../multiplayer/remotePlayers";
import { getWalkableSurfaceHeight } from "./mapTerrain";
import { playerRuntime } from "./playerState";

export interface SpectatorTarget {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isAi: boolean;
}

const _specGoal = new THREE.Vector3();
const _specLook = new THREE.Vector3();

/** Lists all currently alive players (remote multiplayer players + AI combatants) eligible for spectating. */
export function listSpectatorTargets(): SpectatorTarget[] {
  const targets: SpectatorTarget[] = [];
  for (const rp of getRemotePlayersIterable()) {
    if (!rp.alive) continue;
    targets.push({
      id: rp.id,
      name: rp.username,
      x: rp.rx,
      y: rp.ry,
      z: rp.rz,
      yaw: rp.rYaw,
      isAi: false,
    });
  }
  for (const ai of getAiCombatantsIterable()) {
    if (!ai.alive) continue;
    targets.push({
      id: ai.id,
      name: ai.name,
      x: ai.x,
      y: ai.y,
      z: ai.z,
      yaw: ai.yaw,
      isAi: true,
    });
  }
  return targets;
}

export function resolveSpectatorTarget(targetId: string | null): SpectatorTarget | null {
  const targets = listSpectatorTargets();
  if (targets.length === 0) return null;
  if (!targetId) return targets[0] ?? null;
  return targets.find((t) => t.id === targetId) ?? targets[0] ?? null;
}

/** Updates camera either following a watched survivor or flying freely over the island. */
export function updateSpectatorCamera(
  camera: THREE.Camera,
  targetId: string | null,
  freeCam: boolean,
  keys: Record<string, boolean>,
  dt: number,
) {
  if (freeCam) {
    const sinY = Math.sin(playerRuntime.yaw);
    const cosY = Math.cos(playerRuntime.yaw);
    const speed = keys["ShiftLeft"] || keys["ShiftRight"] ? 42 : 20;
    let fwd = 0;
    let right = 0;
    let up = 0;
    if (keys["KeyW"] || keys["ArrowUp"]) fwd += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) fwd -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) right += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) right -= 1;
    if (keys["Space"] || keys["KeyE"]) up += 1;
    if (keys["KeyQ"] || keys["KeyC"]) up -= 1;

    camera.position.x += (-sinY * fwd + cosY * right) * speed * dt;
    camera.position.z += (-cosY * fwd - sinY * right) * speed * dt;
    const minGround = getWalkableSurfaceHeight(camera.position.x, camera.position.z) + 2.2;
    camera.position.y = Math.max(minGround, Math.min(180, camera.position.y + up * speed * dt));

    const cosP = Math.cos(playerRuntime.pitch);
    const sinP = Math.sin(playerRuntime.pitch);
    _specLook.set(
      camera.position.x - sinY * cosP * 20,
      camera.position.y - sinP * 20,
      camera.position.z - cosY * cosP * 20,
    );
    camera.lookAt(_specLook);
    return;
  }

  const target = resolveSpectatorTarget(targetId);
  if (!target) return;
  const sinY = Math.sin(playerRuntime.yaw);
  const cosY = Math.cos(playerRuntime.yaw);
  const cosP = Math.cos(playerRuntime.pitch);
  const sinP = Math.sin(playerRuntime.pitch);
  const boom = 6.2;

  const gx = target.x + sinY * cosP * boom;
  const gz = target.z + cosY * cosP * boom;
  const gy = Math.max(
    getWalkableSurfaceHeight(gx, gz) + 1.4,
    target.y + 2.2 + sinP * boom,
  );
  _specGoal.set(gx, gy, gz);
  _specLook.set(target.x, target.y + 1.45, target.z);
  camera.position.lerp(_specGoal, 1 - Math.exp(-10 * dt));
  camera.lookAt(_specLook);
}
