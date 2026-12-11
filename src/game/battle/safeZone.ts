export type SafeZonePhase = "waiting" | "shrinking" | "final";

export type SafeZoneStageSpec = {
  stage: number;
  waitSec: number;
  shrinkSec: number;
  targetRadius: number;
  damagePerSec: number;
};

export const SAFE_ZONE_STAGES: readonly SafeZoneStageSpec[] = [
  { stage: 1, waitSec: 38, shrinkSec: 32, targetRadius: 235, damagePerSec: 2 },
  { stage: 2, waitSec: 32, shrinkSec: 28, targetRadius: 145, damagePerSec: 4 },
  { stage: 3, waitSec: 26, shrinkSec: 24, targetRadius: 80, damagePerSec: 7 },
  { stage: 4, waitSec: 22, shrinkSec: 22, targetRadius: 34, damagePerSec: 11 },
  { stage: 5, waitSec: 18, shrinkSec: 20, targetRadius: 0, damagePerSec: 16 },
];

export type SafeZoneState = {
  stage: number;
  phase: SafeZonePhase;
  timerSec: number;
  stageDurationSec: number;
  currentX: number;
  currentZ: number;
  currentRadius: number;
  startX: number;
  startZ: number;
  startRadius: number;
  nextX: number;
  nextZ: number;
  nextRadius: number;
  damagePerSec: number;
  announcement: string | null;
};

const MAX_ISLAND_CENTER = 210;

function pickNestedCenter(
  cx: number,
  cz: number,
  currentRadius: number,
  nextRadius: number,
  rng: () => number,
): { x: number; z: number } {
  const maxOffset = Math.max(0, Math.min(currentRadius - nextRadius - 12, 95));
  for (let i = 0; i < 12; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * maxOffset;
    const nx = cx + Math.cos(angle) * dist;
    const nz = cz + Math.sin(angle) * dist;
    if (Math.hypot(nx, nz) <= MAX_ISLAND_CENTER) {
      return { x: Math.round(nx * 10) / 10, z: Math.round(nz * 10) / 10 };
    }
  }
  return { x: Math.round(cx * 0.7), z: Math.round(cz * 0.7) };
}

export function createInitialSafeZone(rng: () => number = Math.random): SafeZoneState {
  const first = SAFE_ZONE_STAGES[0];
  const initialRadius = 365;
  const targetRadius = first?.targetRadius ?? 235;
  const nextCenter = pickNestedCenter(0, 0, initialRadius, targetRadius, rng);
  return {
    stage: 1,
    phase: "waiting",
    timerSec: first?.waitSec ?? 38,
    stageDurationSec: first?.waitSec ?? 38,
    currentX: 0,
    currentZ: 0,
    currentRadius: initialRadius,
    startX: 0,
    startZ: 0,
    startRadius: initialRadius,
    nextX: nextCenter.x,
    nextZ: nextCenter.z,
    nextRadius: targetRadius,
    damagePerSec: first?.damagePerSec ?? 2,
    announcement: null,
  };
}

/** Pure deterministic step function for both solo simulation and authoritative Socket.IO server. */
export function advanceSafeZone(
  zone: SafeZoneState,
  dtSec: number,
  rng: () => number = Math.random,
): SafeZoneState {
  const spec = SAFE_ZONE_STAGES[zone.stage - 1] ?? SAFE_ZONE_STAGES[SAFE_ZONE_STAGES.length - 1];
  if (!spec) return zone;

  if (zone.phase === "final") {
    return { ...zone, timerSec: 0, currentRadius: 0, damagePerSec: spec.damagePerSec, announcement: null };
  }

  const remaining = zone.timerSec - dtSec;

  if (zone.phase === "waiting") {
    if (remaining > 0) {
      return { ...zone, timerSec: remaining, announcement: null };
    }
    return {
      ...zone,
      phase: "shrinking",
      timerSec: spec.shrinkSec,
      stageDurationSec: spec.shrinkSec,
      startX: zone.currentX,
      startZ: zone.currentZ,
      startRadius: zone.currentRadius,
      damagePerSec: spec.damagePerSec,
      announcement: `SAFE ZONE ${zone.stage} IS SHRINKING`,
    };
  }

  // Shrinking phase
  if (remaining > 0) {
    const progress = 1 - remaining / Math.max(0.1, zone.stageDurationSec);
    const t = Math.max(0, Math.min(1, progress));
    return {
      ...zone,
      timerSec: remaining,
      currentX: zone.startX + (zone.nextX - zone.startX) * t,
      currentZ: zone.startZ + (zone.nextZ - zone.startZ) * t,
      currentRadius: zone.startRadius + (zone.nextRadius - zone.startRadius) * t,
      announcement: null,
    };
  }

  // Finished shrinking this stage — move to next stage or Final Zone
  const nextStageIdx = zone.stage; // 0-indexed next
  const nextSpec = SAFE_ZONE_STAGES[nextStageIdx];
  if (!nextSpec) {
    return {
      ...zone,
      phase: "final",
      timerSec: 0,
      currentX: zone.nextX,
      currentZ: zone.nextZ,
      currentRadius: zone.nextRadius,
      announcement: "FINAL ZONE COLLAPSED — ELIMINATE REMAINING HOSTILES",
    };
  }

  const nextCenter = pickNestedCenter(zone.nextX, zone.nextZ, zone.nextRadius, nextSpec.targetRadius, rng);
  return {
    stage: nextSpec.stage,
    phase: "waiting",
    timerSec: nextSpec.waitSec,
    stageDurationSec: nextSpec.waitSec,
    currentX: zone.nextX,
    currentZ: zone.nextZ,
    currentRadius: zone.nextRadius,
    startX: zone.nextX,
    startZ: zone.nextZ,
    startRadius: zone.nextRadius,
    nextX: nextCenter.x,
    nextZ: nextCenter.z,
    nextRadius: nextSpec.targetRadius,
    damagePerSec: nextSpec.damagePerSec,
    announcement: `ZONE ${nextSpec.stage} LOCATED — MOVE TO SAFE AREA`,
  };
}

export function distanceOutsideSafeZone(x: number, z: number, zone: SafeZoneState): number {
  const distFromCenter = Math.hypot(x - zone.currentX, z - zone.currentZ);
  return Math.max(0, distFromCenter - zone.currentRadius);
}

export function isOutsideSafeZone(x: number, z: number, zone: SafeZoneState): boolean {
  return distanceOutsideSafeZone(x, z, zone) > 0.5;
}
