import type { WeaponId } from "../weapons/weaponData";

export type SwitchPhase = "idle" | "holster" | "draw";

export type WeaponSwitchState = {
  /** Weapon mesh currently physically mounted in the character's right hand. */
  displayedWeapon: WeaponId | null;
  /** Latest requested weapon from inventory or multiplayer snapshot. */
  targetWeapon: WeaponId | null;
  phase: SwitchPhase;
  /** Normalized progress within the current phase (0..1). */
  phaseT: number;
};

const HOLSTER_DURATION_SEC = 0.16;
const DRAW_DURATION_SEC = 0.2;

/** Smooth cubic ease for lowering toward holster and raising to combat stance. */
function smoothEase(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

export function createWeaponSwitchState(initialWeapon: WeaponId | null): WeaponSwitchState {
  return {
    displayedWeapon: initialWeapon,
    targetWeapon: initialWeapon,
    phase: "idle",
    phaseT: 1,
  };
}

/**
 * Advances a two-phase holster -> swap -> draw weapon switch state machine.
 * Returns whether the displayed weapon changed on this tick (so React only updates once at the hip swap).
 */
export function stepWeaponSwitch(
  state: WeaponSwitchState,
  desiredWeapon: WeaponId | null,
  dt: number,
): { displayedChanged: boolean; lowerBlend: number; supportOffWeapon: number } {
  let displayedChanged = false;
  state.targetWeapon = desiredWeapon;

  if (state.phase === "idle") {
    if (desiredWeapon !== state.displayedWeapon) {
      if (state.displayedWeapon !== null) {
        state.phase = "holster";
        state.phaseT = 0;
      } else {
        state.displayedWeapon = desiredWeapon;
        displayedChanged = true;
        if (desiredWeapon !== null) {
          state.phase = "draw";
          state.phaseT = 0;
        }
      }
    }
  }

  if (state.phase === "holster") {
    state.phaseT = Math.min(1, state.phaseT + dt / HOLSTER_DURATION_SEC);
    if (state.phaseT >= 1) {
      if (state.displayedWeapon !== state.targetWeapon) {
        state.displayedWeapon = state.targetWeapon;
        displayedChanged = true;
      }
      if (state.displayedWeapon !== null) {
        state.phase = "draw";
        state.phaseT = 0;
      } else {
        state.phase = "idle";
        state.phaseT = 1;
      }
    }
  } else if (state.phase === "draw") {
    // If the player switched again mid-draw, drop smoothly back into holster
    if (state.targetWeapon !== state.displayedWeapon) {
      state.phase = "holster";
      state.phaseT = Math.max(0, 1 - state.phaseT);
    } else {
      state.phaseT = Math.min(1, state.phaseT + dt / DRAW_DURATION_SEC);
      if (state.phaseT >= 1) {
        state.phase = "idle";
        state.phaseT = 1;
      }
    }
  }

  if (state.phase === "holster") {
    const lowerBlend = smoothEase(state.phaseT);
    const supportOffWeapon = Math.min(1, smoothEase(state.phaseT * 1.4));
    return { displayedChanged, lowerBlend, supportOffWeapon };
  }
  if (state.phase === "draw") {
    const lowerBlend = 1 - smoothEase(state.phaseT);
    const supportOffWeapon = 1 - smoothEase(Math.max(0, (state.phaseT - 0.15) / 0.85));
    return { displayedChanged, lowerBlend, supportOffWeapon };
  }
  return { displayedChanged, lowerBlend: 0, supportOffWeapon: 0 };
}
