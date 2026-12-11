export type LocomotionState =
  | "idle"
  | "walk"
  | "run"
  | "sprint"
  | "jump"
  | "fall"
  | "land";

export type WeaponAnimId =
  | "vanguard-ar"
  | "viper-smg"
  | "breacher-sg"
  | "longshot-sr"
  | "pulse-pistol"
  | null;

export type CharacterAnimRuntime = {
  locomotion: LocomotionState;
  speed: number;
  grounded: boolean;
  vy: number;
  landTimer: number;
  weaponId: WeaponAnimId;
  firingTimer: number;
  reloadProgress: number; // 0 = not reloading, 0..1 = active reload
  equipProgress: number; // 0..1 raise transition
  aiming: boolean;
  aimPitch: number; // subtle vertical weapon tilt matching camera look when aiming/firing
};

export function createDefaultAnimRuntime(): CharacterAnimRuntime {
  return {
    locomotion: "idle",
    speed: 0,
    grounded: true,
    vy: 0,
    landTimer: 0,
    weaponId: "pulse-pistol",
    firingTimer: 0,
    reloadProgress: 0,
    equipProgress: 1,
    aiming: false,
    aimPitch: 0,
  };
}

export function computeLocomotionState(
  speed: number,
  grounded: boolean,
  vy: number,
  sprinting: boolean,
  landTimer: number,
): LocomotionState {
  if (!grounded) {
    return vy > 0.6 ? "jump" : "fall";
  }
  if (landTimer > 0.01 && speed < 3.5) {
    return "land";
  }
  if (speed < 0.45) {
    return "idle";
  }
  if (sprinting && speed > 12.5) {
    return "sprint";
  }
  if (speed > 6.5) {
    return "run";
  }
  return "walk";
}
