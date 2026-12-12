import * as THREE from "three";

import type { LocomotionState } from "../map/characterAnim";
import type { V3 } from "./armIk";

export type RobotMixerRig = {
  driverRoot: THREE.Group;
  chestOffset: THREE.Object3D;
  weaponOffset: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<LocomotionState, THREE.AnimationAction>;
  activeState: LocomotionState;
  disposed: boolean;
};

function makeLoopClip(
  name: string,
  duration: number,
  samples: number,
  chestPos: (u: number) => [number, number, number],
  chestRot: (u: number) => [number, number, number],
  wepPos: (u: number) => [number, number, number],
  wepRot: (u: number) => [number, number, number],
): THREE.AnimationClip {
  const times: number[] = [];
  const cPos: number[] = [];
  const cQuat: number[] = [];
  const wPos: number[] = [];
  const wQuat: number[] = [];
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const quat = new THREE.Quaternion();

  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    times.push(u * duration);

    const cp = chestPos(u);
    cPos.push(cp[0], cp[1], cp[2]);
    const cr = chestRot(u);
    euler.set(cr[0], cr[1], cr[2], "YXZ");
    quat.setFromEuler(euler);
    cQuat.push(quat.x, quat.y, quat.z, quat.w);

    const wp = wepPos(u);
    wPos.push(wp[0], wp[1], wp[2]);
    const wr = wepRot(u);
    euler.set(wr[0], wr[1], wr[2], "YXZ");
    quat.setFromEuler(euler);
    wQuat.push(quat.x, quat.y, quat.z, quat.w);
  }

  return new THREE.AnimationClip(name, duration, [
    new THREE.VectorKeyframeTrack("MixerChest.position", times, cPos),
    new THREE.QuaternionKeyframeTrack("MixerChest.quaternion", times, cQuat),
    new THREE.VectorKeyframeTrack("MixerWeapon.position", times, wPos),
    new THREE.QuaternionKeyframeTrack("MixerWeapon.quaternion", times, wQuat),
  ]);
}

let cachedClips: Record<LocomotionState, THREE.AnimationClip> | null = null;

function getSharedRobotClips(): Record<LocomotionState, THREE.AnimationClip> {
  if (cachedClips) return cachedClips;
  const TAU = Math.PI * 2;
  cachedClips = {
    idle: makeLoopClip(
      "idle_hold",
      3.2,
      16,
      (u) => [0, Math.sin(u * TAU) * 0.015, 0],
      (u) => [Math.sin(u * TAU) * 0.014, Math.sin(u * TAU * 0.5) * 0.02, Math.cos(u * TAU) * 0.014],
      (u) => [Math.sin(u * TAU) * 0.008, Math.sin(u * TAU - 0.4) * 0.014, 0],
      (u) => [Math.sin(u * TAU - 0.5) * 0.024, Math.cos(u * TAU) * 0.018, 0],
    ),
    walk: makeLoopClip(
      "walk_hold",
      0.92,
      16,
      (u) => [0, Math.abs(Math.sin(u * TAU)) * 0.032, 0],
      (u) => [0.055, Math.sin(u * TAU) * 0.055, Math.sin(u * TAU) * 0.028],
      (u) => [Math.sin(u * TAU) * 0.016, Math.abs(Math.sin(u * TAU)) * 0.018, 0],
      (u) => [Math.sin(u * TAU * 2) * 0.028, Math.sin(u * TAU) * 0.04, Math.cos(u * TAU) * 0.02],
    ),
    run: makeLoopClip(
      "run_hold",
      0.64,
      16,
      (u) => [0, Math.abs(Math.sin(u * TAU)) * 0.062, 0],
      (u) => [0.13, Math.sin(u * TAU) * 0.095, Math.sin(u * TAU) * 0.052],
      (u) => [Math.sin(u * TAU) * 0.026, Math.abs(Math.sin(u * TAU)) * 0.028, Math.cos(u * TAU * 2) * 0.012],
      (u) => [Math.sin(u * TAU * 2) * 0.045, Math.sin(u * TAU) * 0.07, Math.cos(u * TAU) * 0.035],
    ),
    sprint: makeLoopClip(
      "sprint_hold",
      0.48,
      16,
      (u) => [0, -0.02 + Math.abs(Math.sin(u * TAU)) * 0.085, 0],
      (u) => [0.22, Math.sin(u * TAU) * 0.13, Math.sin(u * TAU) * 0.07],
      (u) => [Math.sin(u * TAU) * 0.035, Math.abs(Math.sin(u * TAU)) * 0.035, Math.cos(u * TAU * 2) * 0.016],
      (u) => [Math.sin(u * TAU * 2) * 0.06, Math.sin(u * TAU) * 0.1, Math.cos(u * TAU) * 0.05],
    ),
    jump: makeLoopClip(
      "jump_hold",
      0.5,
      8,
      (u) => [0, 0.055 - u * 0.02, 0],
      () => [-0.09, 0, 0],
      (u) => [0, 0.025 * (1 - u), -0.015],
      () => [-0.06, 0, 0],
    ),
    fall: makeLoopClip(
      "fall_hold",
      0.5,
      8,
      (u) => [0, 0.035 + Math.sin(u * TAU) * 0.012, 0],
      () => [0.1, 0, 0],
      (u) => [0, 0.015 + Math.sin(u * TAU) * 0.01, 0],
      () => [0.05, 0, 0],
    ),
    land: makeLoopClip(
      "land_hold",
      0.24,
      8,
      (u) => [0, -Math.sin(u * Math.PI) * 0.11, 0],
      (u) => [Math.sin(u * Math.PI) * 0.16, 0, 0],
      (u) => [0, -Math.sin(u * Math.PI) * 0.045, 0.015 * Math.sin(u * Math.PI)],
      (u) => [Math.sin(u * Math.PI) * 0.12, 0, 0],
    ),
  };
  return cachedClips;
}

function buildMixerAndActions(
  driverRoot: THREE.Group,
  initialState: LocomotionState,
): { mixer: THREE.AnimationMixer; actions: Record<LocomotionState, THREE.AnimationAction> } {
  const mixer = new THREE.AnimationMixer(driverRoot);
  const clips = getSharedRobotClips();

  const actions: Record<LocomotionState, THREE.AnimationAction> = {
    idle: mixer.clipAction(clips.idle),
    walk: mixer.clipAction(clips.walk),
    run: mixer.clipAction(clips.run),
    sprint: mixer.clipAction(clips.sprint),
    jump: mixer.clipAction(clips.jump),
    fall: mixer.clipAction(clips.fall),
    land: mixer.clipAction(clips.land),
  };

  actions.land.setLoop(THREE.LoopOnce, 1);
  actions.land.clampWhenFinished = true;
  actions.jump.setLoop(THREE.LoopOnce, 1);
  actions.jump.clampWhenFinished = true;

  actions[initialState].play();
  actions[initialState].setEffectiveWeight(1);

  return { mixer, actions };
}

/** Creates an isolated AnimationMixer + AnimationAction set for a single robot character instance. */
export function createRobotMixerRig(): RobotMixerRig {
  const driverRoot = new THREE.Group();
  driverRoot.name = "RobotMixerRoot";

  const chestOffset = new THREE.Object3D();
  chestOffset.name = "MixerChest";
  driverRoot.add(chestOffset);

  const weaponOffset = new THREE.Object3D();
  weaponOffset.name = "MixerWeapon";
  driverRoot.add(weaponOffset);

  const { mixer, actions } = buildMixerAndActions(driverRoot, "idle");

  return {
    driverRoot,
    chestOffset,
    weaponOffset,
    mixer,
    actions,
    activeState: "idle",
    disposed: false,
  };
}

/** Cross-fades smoothly to the next locomotion AnimationAction and steps the AnimationMixer. */
export function stepRobotMixer(rig: RobotMixerRig, nextState: LocomotionState, dt: number): void {
  if (rig.disposed) {
    const rebuilt = buildMixerAndActions(rig.driverRoot, nextState);
    rig.mixer = rebuilt.mixer;
    rig.actions = rebuilt.actions;
    rig.activeState = nextState;
    rig.disposed = false;
    rig.mixer.update(dt);
    return;
  }

  if (nextState !== rig.activeState) {
    const prevAction = rig.actions[rig.activeState];
    const nextAction = rig.actions[nextState];
    const fadeSec = nextState === "land" || nextState === "jump" ? 0.1 : 0.18;

    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    prevAction.crossFadeTo(nextAction, fadeSec, false);
    rig.activeState = nextState;
  }
  rig.mixer.update(dt);
}

export function disposeRobotMixer(rig: RobotMixerRig): void {
  if (rig.disposed) return;
  rig.disposed = true;
  rig.mixer.stopAllAction();
  rig.mixer.uncacheRoot(rig.driverRoot);
}

// Reusable scratch math objects for zero-GC per-frame bone orientation
const _dir = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _mat = new THREE.Matrix4();

/**
 * Computes a quaternion orienting a bone whose child chain runs along local -Y
 * so that local -Y points from `start` to `end`, with local +X/+Z stabilized by `poleHint`.
 */
export function setBoneQuatFromSegment(
  out: THREE.Quaternion,
  start: V3,
  end: V3,
  poleHint: V3,
): THREE.Quaternion {
  _dir.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  const len = _dir.length();
  if (len < 1e-5) {
    out.identity();
    return out;
  }
  _dir.divideScalar(len);
  // Local -Y aligns with _dir, so local +Y is -_dir
  _yAxis.copy(_dir).negate();

  _pole.set(poleHint[0], poleHint[1], poleHint[2]);
  _xAxis.crossVectors(_pole, _yAxis);
  if (_xAxis.lengthSq() < 1e-6) {
    _xAxis.set(1, 0, 0).crossVectors(_xAxis, _yAxis);
    if (_xAxis.lengthSq() < 1e-6) _xAxis.set(0, 0, 1);
  }
  _xAxis.normalize();
  _zAxis.crossVectors(_xAxis, _yAxis).normalize();

  _mat.makeBasis(_xAxis, _yAxis, _zAxis);
  out.setFromRotationMatrix(_mat);
  return out;
}
