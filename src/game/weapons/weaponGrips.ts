import type { V3 } from "../scene/armIk";
import type { WeaponId } from "./weaponData";

export type HoldClass = "rifle" | "pistol";

export type WeaponGrip = {
  hold: HoldClass;
  /** Centre of the handle the right hand closes around, in the weapon model's own space. */
  grip: V3;
  /** Underside of the front grip where the left palm rests. */
  support: V3;
  /** Tip of the barrel, where the muzzle flash sits. */
  muzzle: V3;
};

/** Hand positions measured on each model in WeaponModels.tsx. Update both when a model changes. */
export const WEAPON_GRIPS: Record<WeaponId, WeaponGrip> = {
  "vanguard-ar": { hold: "rifle", grip: [0, -0.1, -0.145], support: [0, -0.03, 0.22], muzzle: [0, 0.03, 0.66] },
  "viper-smg": { hold: "rifle", grip: [0, -0.095, -0.095], support: [0, -0.05, 0.155], muzzle: [0, 0.025, 0.42] },
  "breacher-sg": { hold: "rifle", grip: [0, -0.075, -0.2], support: [0, -0.066, 0.26], muzzle: [0, 0.045, 0.6] },
  "longshot-sr": { hold: "rifle", grip: [0, -0.095, -0.145], support: [0, -0.04, 0.23], muzzle: [0, 0.035, 0.94] },
  "pulse-pistol": { hold: "pistol", grip: [0, -0.085, -0.075], support: [0, -0.175, -0.06], muzzle: [0, 0.035, 0.3] },
};
