import { describe, expect, it } from "vitest";

import { distance, rotateYXZ, solveArm, type V3 } from "@/game/scene/armIk";
import {
  ARM,
  computeReloadLeftWrist,
  HOLD_STATES,
  holdPose,
  wristTargets,
} from "@/game/scene/holdPose";
import {
  createRobotMixerRig,
  disposeRobotMixer,
  stepRobotMixer,
} from "@/game/scene/robotAnimMixer";
import { createWeaponSwitchState, stepWeaponSwitch } from "@/game/scene/weaponSwitch";
import { WEAPON_CATALOG, type WeaponId } from "@/game/weapons/weaponData";
import { WEAPON_GRIPS } from "@/game/weapons/weaponGrips";

const WEAPON_IDS = Object.keys(WEAPON_CATALOG).filter((id): id is WeaponId => id in WEAPON_GRIPS);

describe("two-bone arm solver", () => {
  it("lands the wrist on a reachable target with both bones at full length", () => {
    const shoulder: V3 = [0, 1, 0];
    const target: V3 = [0.2, 0.7, 0.5];
    const sol = solveArm(shoulder, target, 0.36, 0.52, [1, -1, 0]);
    expect(sol.clamped).toBe(false);
    expect(distance(sol.wrist, target)).toBeLessThan(1e-9);
    expect(distance(shoulder, sol.elbow)).toBeCloseTo(0.36, 6);
    expect(distance(sol.elbow, sol.wrist)).toBeCloseTo(0.52, 6);
  });

  it("bends the elbow toward the pole side", () => {
    const sol = solveArm([0, 0, 0], [0, 0, 0.6], 0.36, 0.52, [-1, 0, 0]);
    expect(sol.elbow[0]).toBeLessThan(-0.05);
  });

  it("stops short instead of stretching when the target is too far", () => {
    const sol = solveArm([0, 0, 0], [0, 0, 5], 0.36, 0.52, [0, -1, 0]);
    expect(sol.clamped).toBe(true);
    expect(distance([0, 0, 0], sol.wrist)).toBeLessThan(0.88);
    expect(distance(sol.elbow, sol.wrist)).toBeCloseTo(0.52, 6);
  });

  it("rotates like three.js: yaw turns the barrel to the left, pitch tips it down", () => {
    const left = rotateYXZ([0, 0, 1], Math.PI / 2, 0, 0);
    expect(left[0]).toBeCloseTo(1, 6);
    const down = rotateYXZ([0, 0, 1], 0, Math.PI / 2, 0);
    expect(down[1]).toBeCloseTo(-1, 6);
  });
});

describe("holding every weapon with both hands", () => {
  it("has hand positions for every weapon in the catalogue", () => {
    expect(WEAPON_IDS.toSorted()).toEqual(Object.keys(WEAPON_CATALOG).toSorted());
  });

  it("keeps both hands on the weapon in every pose", () => {
    const misses: string[] = [];
    for (const id of WEAPON_IDS) {
      const grips = WEAPON_GRIPS[id];
      for (const state of HOLD_STATES) {
        const t = wristTargets(holdPose(grips.hold, state), grips);
        const right = solveArm(ARM.shoulderRight, t.right, ARM.upper, ARM.fore, ARM.poleRight);
        if (right.clamped) misses.push(`${id} ${state} right`);
        // While reloading or switching, the left hand is off the weapon on purpose.
        if (state === "reload" || state === "lowered") continue;
        const left = solveArm(ARM.shoulderLeft, t.left, ARM.upper, ARM.fore, ARM.poleLeft);
        if (left.clamped) misses.push(`${id} ${state} left`);
      }
    }
    expect(misses).toEqual([]);
  });

  it("puts the left hand ahead of the right on two-handed weapons", () => {
    for (const id of WEAPON_IDS) {
      const grips = WEAPON_GRIPS[id];
      if (grips.hold !== "rifle") continue;
      expect(grips.support[2] - grips.grip[2]).toBeGreaterThan(0.2);
    }
  });

  it("animates the left support hand cleanly through the reload cycle", () => {
    const grips = WEAPON_GRIPS["vanguard-ar"];
    const pose = holdPose("rifle", "reload");
    const baseTargets = wristTargets(pose, grips);

    const start = computeReloadLeftWrist(pose, grips, 0.0, baseTargets.left);
    const pouch = computeReloadLeftWrist(pose, grips, 0.25, baseTargets.left);
    const mag = computeReloadLeftWrist(pose, grips, 0.6, baseTargets.left);
    const end = computeReloadLeftWrist(pose, grips, 1.0, baseTargets.left);

    expect(start.onWeaponWeight).toBeCloseTo(1, 3);
    expect(pouch.onWeaponWeight).toBeCloseTo(0, 3);
    expect(end.onWeaponWeight).toBeCloseTo(1, 3);
    expect(distance(end.leftWrist, baseTargets.left)).toBeLessThan(1e-4);

    // Every reload waypoint remains reachable without hyper-extending the left arm
    for (const w of [start.leftWrist, pouch.leftWrist, mag.leftWrist, end.leftWrist]) {
      const sol = solveArm(ARM.shoulderLeft, w, ARM.upper, ARM.fore, ARM.poleLeft);
      expect(sol.clamped).toBe(false);
    }
  });
});

describe("two-phase weapon switching", () => {
  it("holsters the old weapon before swapping the mesh at the lowered midpoint, then draws the new weapon", () => {
    const sw = createWeaponSwitchState("vanguard-ar");

    // Request switch to pistol -> begins holster while keeping old weapon mounted
    const t1 = stepWeaponSwitch(sw, "pulse-pistol", 0.08);
    expect(sw.phase).toBe("holster");
    expect(sw.displayedWeapon).toBe("vanguard-ar");
    expect(t1.displayedChanged).toBe(false);
    expect(t1.lowerBlend).toBeGreaterThan(0.2);

    // Finish holster -> swaps mesh cleanly at hip and begins draw
    const t2 = stepWeaponSwitch(sw, "pulse-pistol", 0.12);
    expect(t2.displayedChanged).toBe(true);
    expect(sw.displayedWeapon).toBe("pulse-pistol");
    expect(sw.phase).toBe("draw");

    // Finish draw -> settles cleanly into idle stance
    const t3 = stepWeaponSwitch(sw, "pulse-pistol", 0.25);
    expect(sw.phase).toBe("idle");
    expect(t3.lowerBlend).toBe(0);
    expect(t3.supportOffWeapon).toBe(0);
  });

  it("holsters cleanly to unarmed when dropping the last weapon", () => {
    const sw = createWeaponSwitchState("longshot-sr");
    stepWeaponSwitch(sw, null, 0.08);
    expect(sw.displayedWeapon).toBe("longshot-sr");
    const done = stepWeaponSwitch(sw, null, 0.12);
    expect(done.displayedChanged).toBe(true);
    expect(sw.displayedWeapon).toBeNull();
    expect(sw.phase).toBe("idle");
  });
});

describe("robot AnimationMixer lifecycle", () => {
  it("cross-fades locomotion clips cleanly and recovers safely after disposal (StrictMode)", () => {
    const rig = createRobotMixerRig();
    stepRobotMixer(rig, "idle", 0.016);
    stepRobotMixer(rig, "walk", 0.016);
    stepRobotMixer(rig, "run", 0.016);
    stepRobotMixer(rig, "sprint", 0.016);
    stepRobotMixer(rig, "jump", 0.016);
    stepRobotMixer(rig, "fall", 0.016);
    stepRobotMixer(rig, "land", 0.016);
    expect(rig.activeState).toBe("land");

    // Simulate StrictMode unmount cleanup followed by another frame step
    disposeRobotMixer(rig);
    expect(rig.disposed).toBe(true);

    expect(() => {
      stepRobotMixer(rig, "walk", 0.016);
      stepRobotMixer(rig, "run", 0.016);
    }).not.toThrow();
    expect(rig.disposed).toBe(false);
    expect(rig.activeState).toBe("run");

    disposeRobotMixer(rig);
  });
});
