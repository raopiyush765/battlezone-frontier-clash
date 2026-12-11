/** Small vector helpers and a two-bone arm solver. No React and no three.js, so it can be unit-tested. */

export type V3 = readonly [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const distance = (a: V3, b: V3): number => length(sub(a, b));
export const lerp = (a: V3, b: V3, t: number): V3 => add(a, scale(sub(b, a), t));

export function normalize(a: V3, fallback: V3 = [0, -1, 0]): V3 {
  const l = length(a);
  return l > 1e-6 ? scale(a, 1 / l) : fallback;
}

/**
 * Rotate a vector by yaw (Y), then pitch (X), then roll (Z) in three.js "YXZ" Euler order.
 * Positive yaw turns +Z toward +X; positive pitch tips +Z downward.
 */
export function rotateYXZ(v: V3, yaw: number, pitch: number, roll: number): V3 {
  const cz = Math.cos(roll);
  const sz = Math.sin(roll);
  const x1 = v[0] * cz - v[1] * sz;
  const y1 = v[0] * sz + v[1] * cz;
  const cx = Math.cos(pitch);
  const sx = Math.sin(pitch);
  const y2 = y1 * cx - v[2] * sx;
  const z2 = y1 * sx + v[2] * cx;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy];
}

export type ArmSolution = {
  elbow: V3;
  /** Where the wrist actually ends up: the target, or the nearest point the arm can reach. */
  wrist: V3;
  /** True when the target was out of reach and the wrist stops short of it. */
  clamped: boolean;
};

/** Keeps a hair of bend in the elbow so the arm never locks dead straight. */
const MAX_STRETCH = 0.995;

/**
 * Place the elbow of a two-bone arm so the wrist lands on `target`.
 * `pole` is the direction the elbow should bulge toward (for example out and down).
 */
export function solveArm(shoulder: V3, target: V3, upper: number, fore: number, pole: V3): ArmSolution {
  const toTarget = sub(target, shoulder);
  const rawDist = length(toTarget);
  const dir = normalize(toTarget);
  const maxReach = (upper + fore) * MAX_STRETCH;
  const minReach = Math.abs(upper - fore) + 0.01;
  const dist = Math.min(maxReach, Math.max(minReach, rawDist));
  const clamped = Math.abs(dist - rawDist) > 1e-4;
  const wrist = clamped ? add(shoulder, scale(dir, dist)) : target;

  // Distance along the shoulder->wrist line to the foot of the elbow, and the elbow's height above it.
  const along = (upper * upper - fore * fore + dist * dist) / (2 * dist);
  const height = Math.sqrt(Math.max(0, upper * upper - along * along));

  // Part of the pole that is perpendicular to the arm line.
  let bend = sub(pole, scale(dir, dot(pole, dir)));
  if (length(bend) < 1e-4) {
    const alt: V3 = Math.abs(dir[1]) < 0.9 ? [0, -1, 0] : [1, 0, 0];
    bend = sub(alt, scale(dir, dot(alt, dir)));
  }
  const elbow = add(add(shoulder, scale(dir, along)), scale(normalize(bend), height));
  return { elbow, wrist, clamped };
}
