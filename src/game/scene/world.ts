import * as THREE from "three";

// Shared placement and light constants for the lobby scene. The landing pad's top is y = 0.
export const SEA_Y = -1.3;
export const ISLAND_ORIGIN = new THREE.Vector3(0, SEA_Y, -125);
export const SUN_DIR = new THREE.Vector3(-0.45, 0.2, -0.87).normalize();

export const SKY = {
  horizon: "#e58a4a",
  mid: "#6c6f80",
  zenith: "#142331",
  sun: "#ffc27a",
  fog: "#c5855c",
  seaDeep: "#0c2a36",
  seaSky: "#b98a6c",
};
