import type { LocomotionState } from "./characterAnim";
import { DEFAULT_SPAWN } from "./mapData";
import { getWalkableSurfaceHeight } from "./mapTerrain";

export type Waypoint = { x: number; z: number } | null;

type PlayerRuntime = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  charYaw: number;
  moving: boolean;
  sprinting: boolean;
  grounded: boolean;
  speed: number;
  locomotion: LocomotionState;
  landTimer: number;
  waypoint: Waypoint;
  pendingTeleport: { x: number; z: number } | null;
  joyX: number;
  joyY: number;
  touchSprint: boolean;
  touchJumpQueued: boolean;
  touchFire: boolean;
  touchAim: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
};

/**
 * Per-frame mutable player telemetry shared between the R3F game loop and canvas-based HUD
 * (compass + minimap) without triggering React re-renders on every frame.
 */
export const playerRuntime: PlayerRuntime = {
  x: DEFAULT_SPAWN[0],
  y: getWalkableSurfaceHeight(DEFAULT_SPAWN[0], DEFAULT_SPAWN[1]),
  z: DEFAULT_SPAWN[1],
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: 0.4,
  pitch: 0.24,
  charYaw: 0.4,
  moving: false,
  sprinting: false,
  grounded: true,
  speed: 0,
  locomotion: "idle",
  landTimer: 0,
  waypoint: null,
  pendingTeleport: null,
  joyX: 0,
  joyY: 0,
  touchSprint: false,
  touchJumpQueued: false,
  touchFire: false,
  touchAim: false,
  lookDeltaX: 0,
  lookDeltaY: 0,
};

export function resetPlayerToDefault() {
  const [sx, sz] = DEFAULT_SPAWN;
  playerRuntime.x = sx;
  playerRuntime.z = sz;
  playerRuntime.y = getWalkableSurfaceHeight(sx, sz);
  playerRuntime.vx = 0;
  playerRuntime.vy = 0;
  playerRuntime.vz = 0;
  playerRuntime.yaw = 0.55;
  playerRuntime.pitch = 0.24;
  playerRuntime.charYaw = 0.55;
  playerRuntime.moving = false;
  playerRuntime.sprinting = false;
  playerRuntime.grounded = true;
  playerRuntime.speed = 0;
  playerRuntime.pendingTeleport = null;
}

export function teleportPlayerTo(x: number, z: number) {
  playerRuntime.pendingTeleport = { x, z };
}

export function setPlayerSpawn(x: number, y: number, z: number, yaw: number) {
  playerRuntime.x = x;
  playerRuntime.y = y;
  playerRuntime.z = z;
  playerRuntime.vx = 0;
  playerRuntime.vy = 0;
  playerRuntime.vz = 0;
  playerRuntime.yaw = yaw;
  playerRuntime.pitch = 0.24;
  playerRuntime.charYaw = yaw;
  playerRuntime.moving = false;
  playerRuntime.sprinting = false;
  playerRuntime.grounded = true;
  playerRuntime.speed = 0;
  playerRuntime.pendingTeleport = null;
}

export function applyServerCorrection(x: number, y: number, z: number) {
  playerRuntime.x = x;
  playerRuntime.y = y;
  playerRuntime.z = z;
  playerRuntime.vx = 0;
  playerRuntime.vy = 0;
  playerRuntime.vz = 0;
  playerRuntime.pendingTeleport = null;
}
