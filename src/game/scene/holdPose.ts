import type { HoldClass, WeaponGrip } from "../weapons/weaponGrips";
import { add, lerp, rotateYXZ, scale, sub, type V3 } from "./armIk";

/** Arm measurements of the robot, in the chest's own space (the robot faces +Z, its right is -X). */
export const ARM: {
  readonly upper: number;
  readonly fore: number;
  readonly shoulderRight: V3;
  readonly shoulderLeft: V3;
  readonly poleRight: V3;
  readonly poleLeft: V3;
} = {
  upper: 0.36,
  fore: 0.52,
  shoulderRight: [-0.31, 0.46, 0.01],
  shoulderLeft: [0.31, 0.46, 0.01],
  /** Direction each elbow bulges toward: out to the side, down and a little back. */
  poleRight: [-0.75, -0.6, -0.3],
  poleLeft: [0.8, -0.55, -0.1],
};

/** From the right wrist to the centre of the handle, in the weapon's space. */
export const RIGHT_PALM: V3 = [0, 0.03, 0.1];
/** From the left wrist to the spot under the front grip, in the weapon's space. */
export const LEFT_PALM: V3 = [-0.03, 0.06, 0.07];

/** Where the hands rest with no weapon, and where the left hand goes while it is off the gun. */
export const REST_RIGHT: V3 = [-0.4, -0.12, 0.2];
export const REST_LEFT: V3 = [0.4, -0.12, 0.2];
export const BELT_LEFT: V3 = [0.3, -0.02, 0.3];

export type HoldState =
  | "idle"
  | "walk"
  | "run"
  | "sprint"
  | "jump"
  | "fall"
  | "land"
  | "aim"
  | "reload"
  | "lowered";

export const HOLD_STATES: readonly HoldState[] = [
  "idle",
  "walk",
  "run",
  "sprint",
  "jump",
  "fall",
  "land",
  "aim",
  "reload",
  "lowered",
];

/** Where the weapon's handle sits in chest space and which way the barrel points. */
export type HoldPose = { grip: V3; yaw: number; pitch: number; roll: number };

const RIFLE: Record<HoldState, HoldPose> = {
  idle: { grip: [-0.1, 0.1, 0.37], yaw: 0.5, pitch: 0.34, roll: 0.1 },
  walk: { grip: [-0.1, 0.11, 0.37], yaw: 0.46, pitch: 0.28, roll: 0.1 },
  run: { grip: [-0.11, 0.13, 0.36], yaw: 0.62, pitch: 0.06, roll: 0.12 },
  sprint: { grip: [-0.15, 0.1, 0.35], yaw: 0.9, pitch: -0.42, roll: 0.1 },
  jump: { grip: [-0.1, 0.17, 0.37], yaw: 0.48, pitch: -0.14, roll: 0.06 },
  fall: { grip: [-0.1, 0.15, 0.38], yaw: 0.5, pitch: 0.08, roll: 0.06 },
  land: { grip: [-0.1, 0.08, 0.34], yaw: 0.52, pitch: 0.34, roll: 0.1 },
  aim: { grip: [-0.07, 0.21, 0.33], yaw: 0.02, pitch: 0, roll: 0 },
  reload: { grip: [-0.1, 0.17, 0.38], yaw: 0.55, pitch: -0.3, roll: -0.45 },
  lowered: { grip: [-0.24, -0.08, 0.24], yaw: 0.3, pitch: 1.15, roll: 0.1 },
};

const PISTOL: Record<HoldState, HoldPose> = {
  idle: { grip: [-0.04, 0.08, 0.46], yaw: 0.12, pitch: 0.55, roll: 0 },
  walk: { grip: [-0.04, 0.09, 0.46], yaw: 0.12, pitch: 0.48, roll: 0 },
  run: { grip: [-0.05, 0.14, 0.44], yaw: 0.2, pitch: 0.2, roll: 0 },
  sprint: { grip: [-0.08, 0.2, 0.4], yaw: 0.35, pitch: -0.5, roll: 0 },
  jump: { grip: [-0.04, 0.18, 0.44], yaw: 0.12, pitch: -0.1, roll: 0 },
  fall: { grip: [-0.04, 0.16, 0.45], yaw: 0.12, pitch: 0.15, roll: 0 },
  land: { grip: [-0.04, 0.04, 0.46], yaw: 0.12, pitch: 0.6, roll: 0 },
  aim: { grip: [-0.02, 0.24, 0.62], yaw: 0, pitch: 0, roll: 0 },
  reload: { grip: [-0.06, 0.2, 0.44], yaw: 0.3, pitch: -0.4, roll: -0.3 },
  lowered: { grip: [-0.3, -0.1, 0.2], yaw: 0.1, pitch: 1.2, roll: 0 },
};

export function holdPose(hold: HoldClass, state: HoldState): HoldPose {
  return hold === "pistol" ? PISTOL[state] : RIFLE[state];
}

export function mixPose(a: HoldPose, b: HoldPose, t: number): HoldPose {
  return {
    grip: add(a.grip, scale(sub(b.grip, a.grip), t)),
    yaw: a.yaw + (b.yaw - a.yaw) * t,
    pitch: a.pitch + (b.pitch - a.pitch) * t,
    roll: a.roll + (b.roll - a.roll) * t,
  };
}

/** Wrist positions, in chest space, that put the right hand on the handle and the left under the front grip. */
export function wristTargets(pose: HoldPose, grips: WeaponGrip): { right: V3; left: V3; support: V3 } {
  const turn = (v: V3) => rotateYXZ(v, pose.yaw, pose.pitch, pose.roll);
  const right = sub(pose.grip, turn(RIGHT_PALM));
  const support = add(pose.grip, turn(sub(grips.support, grips.grip)));
  const left = sub(support, turn(LEFT_PALM));
  return { right, left, support };
}

function smoothstep01(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

/**
 * Computes the left support-hand wrist target during a reload cycle (0..1):
 * 0.00-0.25: leave foregrip to belt pouch
 * 0.25-0.55: bring fresh magazine up to the receiver mag well
 * 0.55-0.78: seat magazine and tap bolt
 * 0.78-1.00: return cleanly onto the weapon foregrip
 */
export function computeReloadLeftWrist(
  pose: HoldPose,
  grips: WeaponGrip,
  reloadProgress: number,
  foregripWrist: V3,
): { leftWrist: V3; onWeaponWeight: number } {
  const magWellLocal: V3 = grips.hold === "pistol" ? [0, -0.13, -0.06] : [0, -0.14, 0.04];
  const magOffset = rotateYXZ(sub(magWellLocal, grips.grip), pose.yaw, pose.pitch, pose.roll);
  const magWrist = sub(add(pose.grip, magOffset), rotateYXZ(LEFT_PALM, pose.yaw, pose.pitch, pose.roll));

  if (reloadProgress < 0.25) {
    const t = smoothstep01(reloadProgress / 0.25);
    return { leftWrist: lerp(foregripWrist, BELT_LEFT, t), onWeaponWeight: 1 - t };
  }
  if (reloadProgress < 0.55) {
    const t = smoothstep01((reloadProgress - 0.25) / 0.3);
    return { leftWrist: lerp(BELT_LEFT, magWrist, t), onWeaponWeight: 0 };
  }
  if (reloadProgress < 0.78) {
    const t = smoothstep01((reloadProgress - 0.55) / 0.23);
    const rackBump: V3 = [magWrist[0], magWrist[1] + Math.sin(t * Math.PI) * 0.05, magWrist[2]];
    return { leftWrist: rackBump, onWeaponWeight: t * 0.35 };
  }
  const t = smoothstep01((reloadProgress - 0.78) / 0.22);
  return { leftWrist: lerp(magWrist, foregripWrist, t), onWeaponWeight: 0.35 + t * 0.65 };
}
