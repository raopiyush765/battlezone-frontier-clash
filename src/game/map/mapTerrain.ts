import { fbm, smoothstep } from "../scene/terrain";
import {
  BRIDGES,
  LAKE_CENTER,
  LAKE_Y,
  MAP_LOCATIONS,
  RIVER_POINTS,
  ROAD_PATHS,
  WATER_Y,
  WORLD_RADIUS,
  type MapLocation,
  type Vec2,
} from "./mapData";

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 0.0001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

function distToPolyline(px: number, pz: number, pts: readonly Vec2[]): number {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (!a || !b) continue;
    const d = distToSegment(px, pz, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
  }
  return best;
}

export function getRiverDistance(x: number, z: number): number {
  return distToPolyline(x, z, RIVER_POINTS);
}

export function getRoadDistance(x: number, z: number): number {
  let best = 1e9;
  for (const path of ROAD_PATHS) {
    const d = distToPolyline(x, z, path);
    if (d < best) best = d;
  }
  return best;
}

export function getDesertFactor(x: number, z: number): number {
  const d = Math.hypot(x + 215, z + 145);
  const n = (fbm(x * 0.012 + 3, z * 0.012 + 7) - 0.5) * 45;
  return smoothstep(138, 62, d + n);
}

export function getMountainFactor(x: number, z: number): number {
  const d = Math.hypot((x - 5) / 1.15, z + 245);
  return smoothstep(135, 30, d);
}

function mountainPeak(x: number, z: number): number {
  const d1 = Math.hypot((x - 5) / 1.15, z + 245);
  const ridge = Math.exp(-(d1 * d1) / (86 * 86)) * 58;
  const sub1 = Math.exp(-(((x + 58) ** 2 + (z + 235) ** 2) / (54 * 54))) * 26;
  const sub2 = Math.exp(-(((x - 68) ** 2 + (z + 230) ** 2) / (58 * 58))) * 28;
  const detail = fbm(x * 0.025 + 11, z * 0.025 + 4) * 14 * smoothstep(140, 45, d1);
  // Flatten a small lookout plateau right at the Sky Mountain peak
  const raw = ridge + sub1 + sub2 + detail;
  const summitFlat = smoothstep(22, 10, Math.hypot(x - 5, z + 245));
  return raw + (64 - raw) * summitFlat;
}

/** Pure heightfield for the Phase 2 tropical island (sea level = 0). */
export function getIslandHeight(x: number, z: number): number {
  // Organic tropical island coastline with coves & peninsulas
  const angle = Math.atan2(z, x);
  const cove =
    Math.sin(angle * 3 + 0.6) * 0.075 +
    Math.cos(angle * 5 - 1.1) * 0.045 +
    (fbm(x * 0.008 + 14, z * 0.008 + 5) - 0.5) * 0.24;
  const normDist = Math.hypot(x / (WORLD_RADIUS * 0.92), z / (WORLD_RADIUS * 0.88)) + cove;
  const landMask = smoothstep(1.02, 0.58, normDist);

  // Base undulating tropical terrain
  const hills = 3.2 + fbm(x * 0.0075 + 2, z * 0.0075 + 9) * 13 + fbm(x * 0.022, z * 0.022) * 3.2;
  const mountain = mountainPeak(x, z);
  const desertMesa = getDesertFactor(x, z) * (4.5 + fbm(x * 0.03 + 1, z * 0.03 + 6) * 4.5);

  let h = landMask * (hills + mountain + desertMesa) - (1 - landMask) * 11;

  // Carve Emerald Lake basin
  const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
  const lakeMask = smoothstep(LAKE_CENTER.radius + 16, LAKE_CENTER.radius - 6, lakeDist);
  if (lakeMask > 0) {
    h = h + (LAKE_Y - 3.6 - h) * lakeMask;
  }

  // Carve winding river channel
  const riverDist = getRiverDistance(x, z);
  const riverMask = smoothstep(15, 5.5, riverDist);
  if (riverMask > 0) {
    const riverBed = z > 195 ? -2.4 : LAKE_Y - 2.6;
    h = h + (riverBed - h) * riverMask;
  }

  // Grade flat buildable pads for each named location with a padHeight
  for (const loc of MAP_LOCATIONS) {
    if (loc.padHeight === null) continue;
    const d = Math.hypot(x - loc.x, z - loc.z);
    if (d < loc.padRadius * 1.48) {
      const blend = smoothstep(loc.padRadius * 1.48, loc.padRadius * 0.86, d);
      h = h + (loc.padHeight - h) * blend;
    }
  }

  // Carve deep-water ship berth directly under the moored cargo freighter southeast of the concrete pier
  const shipBerthDist = Math.hypot(x - 242, z - 236);
  if (shipBerthDist < 36) {
    const seaCut = smoothstep(36, 16, shipBerthDist);
    h = Math.min(h, -4.5 * seaCut + h * (1 - seaCut));
  }

  return h;
}

/** Check if a point lies on one of the 3 road bridges over the river, returning deck height if so. */
export function getBridgeDeckHeight(x: number, z: number): number | null {
  for (const b of BRIDGES) {
    const dx = x - b.x;
    const dz = z - b.z;
    const cos = Math.cos(-b.rotY);
    const sin = Math.sin(-b.rotY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const halfLen = b.length * 0.54;
    const halfW = b.width * 0.5;
    if (Math.abs(lx) <= halfW && Math.abs(lz) <= halfLen) {
      const arch = Math.cos((lz / halfLen) * (Math.PI * 0.5)) * 1.1;
      return b.deckY + arch;
    }
  }
  return null;
}

/** Walkable surface height including terrain, bridges, and harbor quay/coastal pier. */
export function getWalkableSurfaceHeight(x: number, z: number): number {
  let h = getIslandHeight(x, z);
  const bridgeY = getBridgeDeckHeight(x, z);
  if (bridgeY !== null && bridgeY > h) {
    h = bridgeY;
  }
  // Harbor main concrete pier extending into the bay
  if (x >= 188 && x <= 262 && z >= 170 && z <= 212) {
    h = Math.max(h, 2.25);
  }
  // Coastal Village wooden fishing pier
  if (x >= -62 && x <= -48 && z >= 265 && z <= 316) {
    h = Math.max(h, 1.55);
  }
  return h;
}

export function getNearestLocation(x: number, z: number): MapLocation | null {
  for (const loc of MAP_LOCATIONS) {
    if (Math.hypot(x - loc.x, z - loc.z) <= loc.radius) {
      return loc;
    }
  }
  return null;
}

export type RgbTuple = readonly [number, number, number];

function lerpRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

const C_DEEP_SAND: RgbTuple = [0.62, 0.54, 0.36];
const C_BEACH_SAND: RgbTuple = [0.85, 0.77, 0.54];
const C_GRASS: RgbTuple = [0.27, 0.48, 0.21];
const C_JUNGLE: RgbTuple = [0.16, 0.33, 0.14];
const C_DESERT: RgbTuple = [0.76, 0.58, 0.36];
const C_DESERT_RED: RgbTuple = [0.65, 0.42, 0.25];
const C_ROCK: RgbTuple = [0.43, 0.41, 0.39];
const C_PEAK: RgbTuple = [0.72, 0.74, 0.76];
const C_ROAD: RgbTuple = [0.3, 0.31, 0.32];
const C_CONCRETE: RgbTuple = [0.48, 0.49, 0.47];

/** Computes linear RGB terrain tint (0..1) for both 3D vertex colors and the 2D minimap canvas. */
export function getTerrainColorRgb(x: number, z: number, h: number, slope: number): RgbTuple {
  const n = fbm(x * 0.04 + 5, z * 0.04 + 2);
  let col: RgbTuple;

  if (h < WATER_Y + 0.3) {
    col = C_DEEP_SAND;
  } else if (h < 2.5) {
    col = lerpRgb(C_BEACH_SAND, C_GRASS, smoothstep(1.4, 2.5, h));
  } else if (h < 22) {
    col = lerpRgb(C_GRASS, C_JUNGLE, smoothstep(0.35, 0.75, n));
  } else if (h < 50) {
    col = lerpRgb(C_JUNGLE, C_ROCK, smoothstep(22, 42, h));
  } else {
    col = lerpRgb(C_ROCK, C_PEAK, smoothstep(50, 64, h));
  }

  // Blend dry desert biome in Northwest
  const desert = getDesertFactor(x, z);
  if (desert > 0.01 && h > 1.0) {
    const desertShade = lerpRgb(C_DESERT, C_DESERT_RED, smoothstep(0.45, 0.8, n));
    col = lerpRgb(col, desertShade, desert * 0.92);
  }

  // Steep cliff rock exposure
  if (h > 2.2 && slope > 0.28) {
    col = lerpRgb(col, C_ROCK, smoothstep(0.28, 0.58, slope));
  }

  // Concrete urban / industrial pads
  for (const loc of MAP_LOCATIONS) {
    if (
      loc.id === "sunset-city" ||
      loc.id === "military-base" ||
      loc.id === "harbor" ||
      loc.id === "power-plant"
    ) {
      const d = Math.hypot(x - loc.x, z - loc.z);
      if (d < loc.padRadius) {
        const padBlend = smoothstep(loc.padRadius, loc.padRadius * 0.82, d);
        col = lerpRgb(col, C_CONCRETE, padBlend * 0.75);
      }
    }
  }

  // Connected asphalt/dirt road tint
  const roadDist = getRoadDistance(x, z);
  if (roadDist < 4.6 && h > 0.8) {
    const roadMask = smoothstep(4.6, 3.0, roadDist);
    col = lerpRgb(col, C_ROAD, roadMask * 0.88);
  }

  return col;
}
