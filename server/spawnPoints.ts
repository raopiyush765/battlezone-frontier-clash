import { MAP_LOCATIONS, WATER_Y } from "../src/game/map/mapData";
import { getWalkableSurfaceHeight } from "../src/game/map/mapTerrain";

export type SpawnPoint = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  locationName: string;
};

// 20 distinct, safe walkable spawn coordinates distributed across all 8 named island locations
const RAW_SPAWNS: readonly { x: number; z: number; yaw: number; locationName: string }[] = [
  // Sunset City (3 spawns)
  { x: -166, z: 124, yaw: 0.65, locationName: "SUNSET CITY" },
  { x: -205, z: 128, yaw: 0.0, locationName: "SUNSET CITY" },
  { x: -242, z: 90, yaw: -1.55, locationName: "SUNSET CITY" },
  // Military Base (3 spawns)
  { x: 171, z: -113, yaw: -0.7, locationName: "MILITARY BASE" },
  { x: 202, z: -102, yaw: 0.0, locationName: "MILITARY BASE" },
  { x: 244, z: -148, yaw: 1.5, locationName: "MILITARY BASE" },
  // Green Forest (3 spawns)
  { x: 2, z: -16, yaw: 0.4, locationName: "GREEN FOREST" },
  { x: -38, z: -24, yaw: -0.9, locationName: "GREEN FOREST" },
  { x: 14, z: -62, yaw: 2.2, locationName: "GREEN FOREST" },
  // Desert Outpost (2 spawns)
  { x: -192, z: -119, yaw: 0.75, locationName: "DESERT OUTPOST" },
  { x: -236, z: -130, yaw: -0.8, locationName: "DESERT OUTPOST" },
  // Coastal Village (3 spawns)
  { x: -55, z: 221, yaw: 3.1, locationName: "COASTAL VILLAGE" },
  { x: -20, z: 245, yaw: 1.55, locationName: "COASTAL VILLAGE" },
  { x: -88, z: 245, yaw: -1.55, locationName: "COASTAL VILLAGE" },
  // Sky Mountain (2 spawns)
  { x: 5, z: -190, yaw: 0.0, locationName: "SKY MOUNTAIN" },
  { x: -10, z: -234, yaw: -0.6, locationName: "SKY MOUNTAIN" },
  // Harbor (2 spawns)
  { x: 170, z: 158, yaw: -2.4, locationName: "HARBOR" },
  { x: 205, z: 196, yaw: 0.0, locationName: "HARBOR" },
  // Power Plant (2 spawns)
  { x: 184, z: 12, yaw: -1.55, locationName: "POWER PLANT" },
  { x: 214, z: -22, yaw: 3.1, locationName: "POWER PLANT" },
];

const RESOLVED_SPAWNS: readonly SpawnPoint[] = RAW_SPAWNS.map((s) => {
  const ground = getWalkableSurfaceHeight(s.x, s.z);
  return {
    x: s.x,
    y: Math.max(WATER_Y + 0.5, ground) + 0.25,
    z: s.z,
    yaw: s.yaw,
    locationName: s.locationName,
  };
});

/** Picks a deterministic unique spawn point for player slot index (0..19) across the 8 island zones. */
export function getSpawnPointForSlot(slotIndex: number): SpawnPoint {
  const safeIdx = ((slotIndex % RESOLVED_SPAWNS.length) + RESOLVED_SPAWNS.length) % RESOLVED_SPAWNS.length;
  const match = RESOLVED_SPAWNS[safeIdx];
  if (match) return match;
  const fallbackLoc = MAP_LOCATIONS[0];
  const fx = fallbackLoc ? fallbackLoc.x + fallbackLoc.spawnOffset[0] : -160;
  const fz = fallbackLoc ? fallbackLoc.z + fallbackLoc.spawnOffset[1] : 130;
  return {
    x: fx,
    y: Math.max(WATER_Y + 0.5, getWalkableSurfaceHeight(fx, fz)) + 0.25,
    z: fz,
    yaw: 0,
    locationName: fallbackLoc?.name ?? "EMBER ISLE",
  };
}
