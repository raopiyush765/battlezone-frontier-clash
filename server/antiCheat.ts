import crypto from "node:crypto";

import type {
  PlayerReportRecord,
  ReportCategory,
  SecurityEventRecord,
} from "../src/game/multiplayer/protocol";

export interface MovementSample {
  x: number;
  y: number;
  z: number;
}

export interface MovementValidationResult {
  ok: boolean;
  reason?: "speed_anomaly" | "teleport_anomaly";
  horizontalSpeed: number;
}

const MAX_FOOT_SPEED = 24.5; // Generous lag tolerance above 18.8 m/s sprint
const MAX_VEHICLE_SPEED = 52.0; // Generous lag tolerance above sports car top speed
const TELEPORT_THRESHOLD_M = 48.0; // Instant jump threshold over short intervals

/**
 * Pure server-side movement sanity check with generous lag buffer to prevent false flags
 * while rejecting obvious teleportation or speed-hack exploits.
 */
export function validateMovementDelta(
  prev: MovementSample,
  next: MovementSample,
  dtSec: number,
  inVehicle: boolean,
): MovementValidationResult {
  if (
    !Number.isFinite(next.x) ||
    !Number.isFinite(next.y) ||
    !Number.isFinite(next.z)
  ) {
    return { ok: false, reason: "teleport_anomaly", horizontalSpeed: Infinity };
  }
  const safeDt = Math.max(0.04, Math.min(2.0, dtSec));
  const dist = Math.hypot(next.x - prev.x, next.z - prev.z);
  const speed = dist / safeDt;

  if (dist > TELEPORT_THRESHOLD_M && safeDt < 0.75) {
    return { ok: false, reason: "teleport_anomaly", horizontalSpeed: speed };
  }
  const limit = inVehicle ? MAX_VEHICLE_SPEED : MAX_FOOT_SPEED;
  // Allow short burst lag spikes under 5m displacement
  if (dist > 5.0 && speed > limit) {
    return { ok: false, reason: "speed_anomaly", horizontalSpeed: speed };
  }
  return { ok: true, horizontalSpeed: speed };
}

const MAX_SECURITY_LOGS = 120;
const MAX_REPORTS = 120;
const securityEvents: SecurityEventRecord[] = [];
const playerReports: PlayerReportRecord[] = [];
const strikeCounts = new Map<string, number>();

export function recordSecurityEvent(params: {
  playerId: string;
  username: string;
  type: SecurityEventRecord["type"];
  detail: string;
  severity: SecurityEventRecord["severity"];
}) {
  const strikes = (strikeCounts.get(params.playerId) ?? 0) + 1;
  strikeCounts.set(params.playerId, strikes);
  const record: SecurityEventRecord = {
    id: crypto.randomUUID(),
    playerId: params.playerId,
    username: params.username,
    type: params.type,
    detail: params.detail.slice(0, 140),
    severity: strikes >= 4 ? "high" : params.severity,
    ts: Date.now(),
  };
  securityEvents.unshift(record);
  if (securityEvents.length > MAX_SECURITY_LOGS) {
    securityEvents.length = MAX_SECURITY_LOGS;
  }
}

export function listSecurityEvents(): SecurityEventRecord[] {
  return [...securityEvents];
}

const VALID_CATEGORIES = new Set<ReportCategory>([
  "cheating",
  "exploiting",
  "harassment",
  "teaming",
  "other",
]);

export function submitReportRecord(params: {
  reporterName: string;
  targetId: string;
  targetName: string;
  category: ReportCategory;
  description: string;
}): PlayerReportRecord {
  const safeCategory: ReportCategory = VALID_CATEGORIES.has(params.category)
    ? params.category
    : "other";
  const record: PlayerReportRecord = {
    id: `rep_${crypto.randomUUID().slice(0, 8)}`,
    reporterName: params.reporterName.slice(0, 24),
    targetId: params.targetId.slice(0, 64),
    targetName: params.targetName.slice(0, 24),
    category: safeCategory,
    description: params.description.trim().slice(0, 240),
    createdAt: Date.now(),
    status: "open",
  };
  playerReports.unshift(record);
  if (playerReports.length > MAX_REPORTS) {
    playerReports.length = MAX_REPORTS;
  }
  return record;
}

export function listReportRecords(): PlayerReportRecord[] {
  return [...playerReports];
}

export function resolveReportRecord(
  reportId: string,
  status: "reviewed" | "dismissed",
): PlayerReportRecord[] {
  for (const r of playerReports) {
    if (r.id === reportId) {
      r.status = status;
      break;
    }
  }
  return listReportRecords();
}
