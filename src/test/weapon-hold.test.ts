import { describe, expect, it } from "vitest";

import { distance, rotateYXZ, solveArm, type V3 } from "@/game/scene/armIk";
import { ARM, HOLD_STATES, holdPose, wristTargets } from "@/game/scene/holdPose";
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
});
