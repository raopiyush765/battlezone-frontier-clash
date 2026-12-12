import * as THREE from "three";

// Shared placement and light constants for the lobby scene. The landing pad's top is y = 0.
export const SEA_Y = -1.3;
export const LANDING_PAD_TOP_Y = 0;
export const LANDING_PAD_RADIUS = 3.5;
export const ISLAND_ORIGIN = new THREE.Vector3(0, SEA_Y, -125);
export const SUN_DIR = new THREE.Vector3(-0.45, 0.2, -0.87).normalize();

export type ForegroundRock = {
  readonly p: readonly [number, number, number];
  readonly s: readonly [number, number, number];
};

/** Foundation rock under the landing pad (recessed cleanly beneath y = 0) and surrounding ocean islets. */
export const FOREGROUND_ROCKS: readonly ForegroundRock[] = [
  { p: [0, SEA_Y - 0.4, 0], s: [5.2, 1.48, 5.2] },
  { p: [-15, SEA_Y - 0.4, -14.5], s: [4.6, 1.7, 3.8] },
  { p: [17, SEA_Y - 0.5, -15], s: [4, 1.6, 4.4] },
  { p: [4.6, SEA_Y - 0.3, -2.4], s: [1.6, 1.1, 1.4] },
];

export const SKY = {
  horizon: "#e58a4a",
  mid: "#6c6f80",
  zenith: "#142331",
  sun: "#ffc27a",
  fog: "#c5855c",
  seaDeep: "#0c2a36",
  seaSky: "#b98a6c",
};
