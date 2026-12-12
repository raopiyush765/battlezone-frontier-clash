import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

import { SKINS } from "../data";
import type { CharacterAnimRuntime } from "../map/characterAnim";
import { getCosmeticById, type CosmeticLoadout } from "../progression/cosmeticsCatalog";
import { useProgression } from "../progression/progressionStore";
import { useGame } from "../store";
import type { WeaponId } from "../weapons/weaponData";
import { WEAPON_GRIPS } from "../weapons/weaponGrips";
import { lerp, solveArm, type V3 } from "./armIk";
import {
  ARM,
  BELT_LEFT,
  computeReloadLeftWrist,
  holdPose,
  mixPose,
  REST_LEFT,
  REST_RIGHT,
  wristTargets,
  type HoldPose,
} from "./holdPose";
import {
  createRobotMixerRig,
  disposeRobotMixer,
  setBoneQuatFromSegment,
  stepRobotMixer,
  type RobotMixerRig,
} from "./robotAnimMixer";
import { ArticulatedRobotArm, type RobotMaterials } from "./RobotArmRig";
import { RobotBackCosmetics, RobotHeadCosmetics } from "./RobotCosmetics";
import { createWeaponSwitchState, stepWeaponSwitch } from "./weaponSwitch";

const HEAD_SEGMENTS = 10;
const TORSO_SEGMENTS = 8;

// Module-scope scratch math helpers for zero-GC per-frame IK & bone transforms
const _qUpperR = new THREE.Quaternion();
const _qForeR = new THREE.Quaternion();
const _qUpperL = new THREE.Quaternion();
const _qForeL = new THREE.Quaternion();
const _qWeapon = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _eulerWep = new THREE.Euler(0, 0, 0, "YXZ");
const _eulerMixChest = new THREE.Euler(0, 0, 0, "YXZ");
const _eulerMixWep = new THREE.Euler(0, 0, 0, "YXZ");

function createRobotMaterials(): RobotMaterials {
  const armor = new THREE.MeshStandardMaterial({
    color: SKINS[0]?.armor ?? "#5d6b3a",
    roughness: 0.55,
    metalness: 0.35,
    flatShading: true,
  });
  const frame = new THREE.MeshStandardMaterial({
    color: SKINS[0]?.frame ?? "#2e3328",
    roughness: 0.62,
    metalness: 0.38,
    flatShading: true,
  });
  const darkTrim = new THREE.MeshStandardMaterial({
    color: "#181b1e",
    roughness: 0.52,
    metalness: 0.42,
    flatShading: true,
  });
  const eye = new THREE.MeshStandardMaterial({
    color: "#15181d",
    roughness: 0.34,
    metalness: 0.45,
    flatShading: true,
  });
  return { armor, frame, darkTrim, eye };
}

function createRobotGeometries() {
  const headPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.41, 0.0),
    new THREE.Vector2(0.5, 0.07),
    new THREE.Vector2(0.51, 0.16),
    new THREE.Vector2(0.5, 0.44),
    new THREE.Vector2(0.43, 0.61),
    new THREE.Vector2(0.28, 0.7),
    new THREE.Vector2(0.0, 0.73),
  ];
  const headShell = new THREE.LatheGeometry(headPoints, HEAD_SEGMENTS);
  headShell.computeVertexNormals();

  const jawPoints = [
    new THREE.Vector2(0.0, -0.005),
    new THREE.Vector2(0.42, -0.005),
    new THREE.Vector2(0.515, 0.072),
    new THREE.Vector2(0.524, 0.145),
    new THREE.Vector2(0.495, 0.145),
    new THREE.Vector2(0.485, 0.078),
    new THREE.Vector2(0.4, 0.01),
    new THREE.Vector2(0.0, 0.01),
  ];
  const headJaw = new THREE.LatheGeometry(jawPoints, HEAD_SEGMENTS);
  headJaw.computeVertexNormals();

  const torsoPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.32, 0.06),
    new THREE.Vector2(0.33, 0.11),
    new THREE.Vector2(0.295, 0.17),
    new THREE.Vector2(0.285, 0.46),
    new THREE.Vector2(0.21, 0.58),
    new THREE.Vector2(0.11, 0.62),
    new THREE.Vector2(0.0, 0.62),
  ];
  const torsoShell = new THREE.LatheGeometry(torsoPoints, TORSO_SEGMENTS);
  torsoShell.computeVertexNormals();

  return { headShell, headJaw, torsoShell };
}

type RobotGeometries = ReturnType<typeof createRobotGeometries>;

function RivetRing({
  radiusX,
  radiusZ,
  y,
  count,
  offsetAngle,
  mats,
}: {
  radiusX: number;
  radiusZ: number;
  y: number;
  count: number;
  offsetAngle: number;
  mats: RobotMaterials;
}) {
  const rivets = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = offsetAngle + (i / count) * Math.PI * 2;
        return { key: i, x: Math.sin(a) * radiusX, z: Math.cos(a) * radiusZ, rotY: a };
      }),
    [count, offsetAngle, radiusX, radiusZ],
  );

  return (
    <group position={[0, y, 0]}>
      {rivets.map((r) => (
        <mesh key={r.key} position={[r.x, 0, r.z]} rotation-y={r.rotY} material={mats.armor} castShadow>
          <boxGeometry args={[0.036, 0.032, 0.036]} />
        </mesh>
      ))}
    </group>
  );
}

function RobotHead({
  geos,
  mats,
  leftBrow,
  rightBrow,
}: {
  geos: RobotGeometries;
  mats: RobotMaterials;
  leftBrow: RefObject<THREE.Mesh | null>;
  rightBrow: RefObject<THREE.Mesh | null>;
}) {
  return (
    <group>
      <mesh geometry={geos.headShell} scale={[1.18, 1.0, 0.92]} material={mats.armor} castShadow receiveShadow />
      <mesh geometry={geos.headJaw} scale={[1.18, 1.0, 0.92]} material={mats.darkTrim} castShadow />
      <mesh position={[0, 0.175, 0]} scale={[1.18, 1.0, 0.92]} material={mats.frame} castShadow>
        <cylinderGeometry args={[0.525, 0.528, 0.078, HEAD_SEGMENTS]} />
      </mesh>
      <RivetRing radiusX={0.625} radiusZ={0.488} y={0.175} count={10} offsetAngle={0} mats={mats} />
      <mesh position={[0, 0.455, 0]} scale={[1.18, 1.0, 0.92]} material={mats.frame} castShadow>
        <cylinderGeometry args={[0.506, 0.518, 0.086, HEAD_SEGMENTS]} />
      </mesh>
      <RivetRing radiusX={0.612} radiusZ={0.478} y={0.455} count={10} offsetAngle={0} mats={mats} />
      <mesh position={[-0.27, 0.415, 0.42]} material={mats.eye} castShadow>
        <icosahedronGeometry args={[0.178, 1]} />
      </mesh>
      <mesh position={[0.27, 0.415, 0.42]} material={mats.eye} castShadow>
        <icosahedronGeometry args={[0.178, 1]} />
      </mesh>
      <mesh
        ref={rightBrow}
        position={[-0.27, 0.635, 0.36]}
        rotation={[0.08, -0.2, 0.06]}
        material={mats.darkTrim}
        castShadow
      >
        <boxGeometry args={[0.31, 0.068, 0.115]} />
      </mesh>
      <mesh
        ref={leftBrow}
        position={[0.27, 0.635, 0.36]}
        rotation={[0.08, 0.2, -0.04]}
        material={mats.darkTrim}
        castShadow
      >
        <boxGeometry args={[0.31, 0.068, 0.115]} />
      </mesh>
      <mesh position={[0, 0.775, -0.02]} material={mats.frame} castShadow>
        <cylinderGeometry args={[0.011, 0.02, 0.12, 6]} />
      </mesh>
    </group>
  );
}

/** Hip-pivoted articulated robot leg supporting walk, run, sprint, jump, and landing poses. */
function RobotLeg({
  side,
  mats,
  legRef,
}: {
  side: -1 | 1;
  mats: RobotMaterials;
  legRef: RefObject<THREE.Group | null>;
}) {
  return (
    <group ref={legRef} position={[side * 0.21, 0.48, 0]}>
      <mesh position={[side * 0.005, -0.165, 0]} rotation-z={side * 0.07} material={mats.armor} castShadow>
        <cylinderGeometry args={[0.026, 0.024, 0.34, 6]} />
      </mesh>
      <mesh position={[side * 0.02, -0.335, 0]} material={mats.armor} castShadow>
        <icosahedronGeometry args={[0.06, 1]} />
      </mesh>
      <mesh
        position={[side * 0.025, -0.425, 0.01]}
        rotation-y={Math.PI / 4}
        scale={[1.05, 1.0, 1.18]}
        material={mats.armor}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.048, 0.125, 0.11, 4]} />
      </mesh>
    </group>
  );
}

export function RobotModel({
  skinIndex,
  equippedWeapon = "vanguard-ar",
  animRef,
  notifyReady = false,
  lobbyPose = false,
  cosmetics,
}: {
  skinIndex: number;
  equippedWeapon?: WeaponId | null;
  animRef?: RefObject<CharacterAnimRuntime>;
  notifyReady?: boolean;
  lobbyPose?: boolean;
  cosmetics?: CosmeticLoadout;
}) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftBrow = useRef<THREE.Mesh>(null);
  const rightBrow = useRef<THREE.Mesh>(null);

  // Articulated 3-joint bone refs for both arms + weapon recoil/muzzle
  const rightUpper = useRef<THREE.Group>(null);
  const rightElbow = useRef<THREE.Group>(null);
  const rightWrist = useRef<THREE.Group>(null);
  const leftUpper = useRef<THREE.Group>(null);
  const leftElbow = useRef<THREE.Group>(null);
  const leftWrist = useRef<THREE.Group>(null);
  const weaponRecoil = useRef<THREE.Group>(null);
  const muzzleFlash = useRef<THREE.Group>(null);

  const stridePhaseRef = useRef(0);
  const desiredWeaponRef = useRef<WeaponId | null>(equippedWeapon);
  const switchStateRef = useRef(createWeaponSwitchState(equippedWeapon));
  const [displayedWeapon, setDisplayedWeapon] = useState<WeaponId | null>(equippedWeapon);

  const smoothPoseRef = useRef<HoldPose>(
    holdPose(equippedWeapon ? WEAPON_GRIPS[equippedWeapon].hold : "rifle", "idle"),
  );
  const smoothLeftWristRef = useRef<V3>([0.2, 0.1, 0.45]);
  const smoothRightWristRef = useRef<V3>([-0.15, 0.1, 0.35]);

  const mats = useMemo(() => createRobotMaterials(), []);
  const geos = useMemo(() => createRobotGeometries(), []);
  const mixerRigRef = useRef<RobotMixerRig | null>(null);
  const skin = SKINS[skinIndex] ?? SKINS[0];
  const setSceneReady = useGame((s) => s.setSceneReady);

  useEffect(() => {
    desiredWeaponRef.current = equippedWeapon;
  }, [equippedWeapon]);

  useEffect(() => {
    if (notifyReady) setSceneReady();
  }, [notifyReady, setSceneReady]);

  useEffect(() => {
    const rig = createRobotMixerRig();
    mixerRigRef.current = rig;
    return () => {
      disposeRobotMixer(rig);
      mixerRigRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      mats.armor.dispose();
      mats.frame.dispose();
      mats.darkTrim.dispose();
      mats.eye.dispose();
      geos.headShell.dispose();
      geos.headJaw.dispose();
      geos.torsoShell.dispose();
    };
  }, [mats, geos]);

  useEffect(() => {
    if (!skin) return;
    const outfitItem = getCosmeticById(cosmetics?.outfit);
    const armorHex = cosmetics?.armorTint ?? outfitItem?.primaryColor ?? skin.armor;
    const frameHex = cosmetics?.accentTint ?? outfitItem?.accentColor ?? skin.frame;
    mats.armor.color.set(armorHex);
    mats.frame.color.set(frameHex);
  }, [skin, mats, cosmetics?.outfit, cosmetics?.armorTint, cosmetics?.accentTint]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const anim = animRef?.current;

    const loco = anim?.locomotion ?? "idle";
    const speed = anim?.speed ?? 0;
    const aiming = anim?.aiming ?? false;
    const firing = anim ? anim.firingTimer > 0 : false;
    const reloadP = anim?.reloadProgress ?? 0;
    const aimPitch = anim?.aimPitch ?? 0;

    // 1. Step Three.js AnimationMixer (cross-fades idle breathing, walk, run, sprint, jump, fall, land clips)
    let mixerRig = mixerRigRef.current;
    if (!mixerRig) {
      mixerRig = createRobotMixerRig();
      mixerRigRef.current = mixerRig;
    }
    stepRobotMixer(mixerRig, loco, dt);
    _eulerMixChest.setFromQuaternion(mixerRig.chestOffset.quaternion, "YXZ");
    _eulerMixWep.setFromQuaternion(mixerRig.weaponOffset.quaternion, "YXZ");

    // 2. Step two-phase holster -> swap -> draw weapon switching (swaps mesh cleanly at lowered hip midpoint)
    const sw = stepWeaponSwitch(switchStateRef.current, desiredWeaponRef.current, dt);
    if (sw.displayedChanged) {
      setDisplayedWeapon(switchStateRef.current.displayedWeapon);
    }
    const activeWepId = switchStateRef.current.displayedWeapon;

    // 3. Advance leg stride phase smoothly with locomotion speed
    if (loco === "walk" || loco === "run" || loco === "sprint") {
      const rate = loco === "sprint" ? 13.5 : loco === "run" ? 9.8 : 6.4;
      stridePhaseRef.current += dt * rate;
    }
    const sinP = Math.sin(stridePhaseRef.current);
    const smooth = 1 - Math.exp(-15 * dt);

    // 4. Torso & leg kinematics driven by AnimationMixer + locomotion state
    const bodyY = 0.48 + mixerRig.chestOffset.position.y;
    const combatSteady = aiming || firing ? 0.38 : 1;
    const bodyPitch = _eulerMixChest.x * (aiming ? 0.4 : 1) + (aiming || firing ? aimPitch * 0.25 : 0);
    const bodyRoll = _eulerMixChest.z * combatSteady;
    const bodyYaw = _eulerMixChest.y * combatSteady;

    let lLegPitch = 0;
    let rLegPitch = 0;
    if (loco === "walk") {
      lLegPitch = sinP * 0.46;
      rLegPitch = -sinP * 0.46;
    } else if (loco === "run") {
      lLegPitch = sinP * 0.72;
      rLegPitch = -sinP * 0.72;
    } else if (loco === "sprint") {
      lLegPitch = sinP * 0.94;
      rLegPitch = -sinP * 0.94;
    } else if (loco === "jump") {
      lLegPitch = -0.45;
      rLegPitch = 0.35;
    } else if (loco === "fall") {
      lLegPitch = 0.32;
      rLegPitch = -0.25;
    } else if (loco === "land") {
      const impact = Math.min(1, (anim?.landTimer ?? 0) / 0.22);
      lLegPitch = -impact * 0.32;
      rLegPitch = impact * 0.28;
    }

    if (body.current) {
      body.current.position.y += (bodyY - body.current.position.y) * smooth;
      body.current.rotation.x += (bodyPitch - body.current.rotation.x) * smooth;
      body.current.rotation.z += (bodyRoll - body.current.rotation.z) * smooth;
      body.current.rotation.y += (bodyYaw - body.current.rotation.y) * smooth;
    }
    if (leftLeg.current) {
      leftLeg.current.rotation.x += (lLegPitch - leftLeg.current.rotation.x) * smooth;
    }
    if (rightLeg.current) {
      rightLeg.current.rotation.x += (rLegPitch - rightLeg.current.rotation.x) * smooth;
    }

    // 5. Two-handed weapon hold pose blending & two-bone arm IK solver
    const recoil = firing ? Math.min(1, (anim?.firingTimer ?? 0) / 0.09) : 0;

    if (activeWepId) {
      const grips = WEAPON_GRIPS[activeWepId];
      const holdClass = grips.hold;
      let targetPose = holdPose(holdClass, loco);

      if (aiming || firing) {
        const aimPose = holdPose(holdClass, "aim");
        targetPose = mixPose(targetPose, aimPose, aiming ? 1 : 0.82);
      }

      if (reloadP > 0) {
        const reloadBell = Math.sin(Math.min(1, reloadP) * Math.PI);
        targetPose = mixPose(targetPose, holdPose(holdClass, "reload"), Math.min(1, reloadBell * 1.45));
      }

      if (sw.lowerBlend > 0.001) {
        targetPose = mixPose(targetPose, holdPose(holdClass, "lowered"), sw.lowerBlend);
      }

      // Layer AnimationMixer breathing & locomotion carry rhythm + aim vertical pitch + recoil kick
      const swayScale = aiming ? 0.22 : 1;
      const aimPitchAdjust = aiming || firing ? Math.max(-0.42, Math.min(0.42, aimPitch * 0.65)) : 0;
      const dynamicTarget: HoldPose = {
        grip: [
          targetPose.grip[0] + mixerRig.weaponOffset.position.x * swayScale,
          targetPose.grip[1] + mixerRig.weaponOffset.position.y * swayScale,
          targetPose.grip[2] + mixerRig.weaponOffset.position.z * swayScale - recoil * 0.055,
        ],
        yaw: targetPose.yaw + _eulerMixWep.y * swayScale,
        pitch: targetPose.pitch + _eulerMixWep.x * swayScale + aimPitchAdjust - recoil * 0.14,
        roll: targetPose.roll + _eulerMixWep.z * swayScale,
      };

      const poseSmooth = 1 - Math.exp(-16 * dt);
      const curPose = mixPose(smoothPoseRef.current, dynamicTarget, poseSmooth);
      smoothPoseRef.current = curPose;

      const targets = wristTargets(curPose, grips);

      // Compute support left-hand wrist target (on foregrip normally, mag-cycle on reload, belt on switch)
      let desiredLeftWrist: V3 = targets.left;
      let leftOnWeaponWeight = 1;
      if (reloadP > 0) {
        const rel = computeReloadLeftWrist(curPose, grips, reloadP, targets.left);
        desiredLeftWrist = rel.leftWrist;
        leftOnWeaponWeight = rel.onWeaponWeight;
      }
      if (sw.supportOffWeapon > 0.001) {
        desiredLeftWrist = lerp(desiredLeftWrist, BELT_LEFT, sw.supportOffWeapon);
        leftOnWeaponWeight *= 1 - sw.supportOffWeapon;
      }

      const handSmooth = 1 - Math.exp(-20 * dt);
      const rWristGoal = lerp(smoothRightWristRef.current, targets.right, handSmooth);
      const lWristGoal = lerp(smoothLeftWristRef.current, desiredLeftWrist, handSmooth);
      smoothRightWristRef.current = rWristGoal;
      smoothLeftWristRef.current = lWristGoal;

      // Solve 2-bone IK for BOTH arms in chest space
      const solRight = solveArm(ARM.shoulderRight, rWristGoal, ARM.upper, ARM.fore, ARM.poleRight);
      const solLeft = solveArm(ARM.shoulderLeft, lWristGoal, ARM.upper, ARM.fore, ARM.poleLeft);

      _eulerWep.set(curPose.pitch, curPose.yaw, curPose.roll, "YXZ");
      _qWeapon.setFromEuler(_eulerWep);

      // Apply Right Arm Bone Chain: Shoulder -> Elbow -> Wrist (carrying WeaponHandSocket!)
      setBoneQuatFromSegment(_qUpperR, ARM.shoulderRight, solRight.elbow, ARM.poleRight);
      setBoneQuatFromSegment(_qForeR, solRight.elbow, solRight.wrist, ARM.poleRight);
      if (rightUpper.current) rightUpper.current.quaternion.copy(_qUpperR);
      if (rightElbow.current) {
        _qInv.copy(_qUpperR).invert();
        _qLocal.copy(_qInv).multiply(_qForeR);
        rightElbow.current.quaternion.copy(_qLocal);
      }
      if (rightWrist.current) {
        _qInv.copy(_qForeR).invert();
        _qLocal.copy(_qInv).multiply(_qWeapon);
        rightWrist.current.quaternion.copy(_qLocal);
      }

      // Apply Left Arm Bone Chain: Shoulder -> Elbow -> Support Hand
      setBoneQuatFromSegment(_qUpperL, ARM.shoulderLeft, solLeft.elbow, ARM.poleLeft);
      setBoneQuatFromSegment(_qForeL, solLeft.elbow, solLeft.wrist, ARM.poleLeft);
      if (leftUpper.current) leftUpper.current.quaternion.copy(_qUpperL);
      if (leftElbow.current) {
        _qInv.copy(_qUpperL).invert();
        _qLocal.copy(_qInv).multiply(_qForeL);
        leftElbow.current.quaternion.copy(_qLocal);
      }
      if (leftWrist.current) {
        _qInv.copy(_qForeL).invert();
        _qLocal.copy(_qInv).multiply(_qWeapon);
        // Blend cleanly between gripping weapon orientation and neutral forearm wrist when reaching belt
        if (leftOnWeaponWeight < 0.999) {
          leftWrist.current.quaternion.identity().slerp(_qLocal, leftOnWeaponWeight);
        } else {
          leftWrist.current.quaternion.copy(_qLocal);
        }
      }
    } else {
      // Unarmed locomotion swing via the same 2-bone arm IK solver
      const swing = loco === "sprint" ? 0.34 : loco === "run" ? 0.24 : loco === "walk" ? 0.14 : 0;
      const breath = Math.sin(t * 2.1) * 0.02;
      const targetR: V3 = [REST_RIGHT[0], REST_RIGHT[1] + breath, REST_RIGHT[2] + sinP * swing];
      const targetL: V3 = [REST_LEFT[0], REST_LEFT[1] + breath, REST_LEFT[2] - sinP * swing];
      const handSmooth = 1 - Math.exp(-12 * dt);
      const rGoal = lerp(smoothRightWristRef.current, targetR, handSmooth);
      const lGoal = lerp(smoothLeftWristRef.current, targetL, handSmooth);
      smoothRightWristRef.current = rGoal;
      smoothLeftWristRef.current = lGoal;

      const solR = solveArm(ARM.shoulderRight, rGoal, ARM.upper, ARM.fore, ARM.poleRight);
      const solL = solveArm(ARM.shoulderLeft, lGoal, ARM.upper, ARM.fore, ARM.poleLeft);

      setBoneQuatFromSegment(_qUpperR, ARM.shoulderRight, solR.elbow, ARM.poleRight);
      setBoneQuatFromSegment(_qForeR, solR.elbow, solR.wrist, ARM.poleRight);
      if (rightUpper.current) rightUpper.current.quaternion.copy(_qUpperR);
      if (rightElbow.current) {
        _qInv.copy(_qUpperR).invert();
        rightElbow.current.quaternion.copy(_qInv).multiply(_qForeR);
      }
      if (rightWrist.current) rightWrist.current.quaternion.identity();

      setBoneQuatFromSegment(_qUpperL, ARM.shoulderLeft, solL.elbow, ARM.poleLeft);
      setBoneQuatFromSegment(_qForeL, solL.elbow, solL.wrist, ARM.poleLeft);
      if (leftUpper.current) leftUpper.current.quaternion.copy(_qUpperL);
      if (leftElbow.current) {
        _qInv.copy(_qUpperL).invert();
        leftElbow.current.quaternion.copy(_qInv).multiply(_qForeL);
      }
      if (leftWrist.current) leftWrist.current.quaternion.identity();
    }

    // 6. Recoil kick along local weapon axis & barrel-tip muzzle flash
    if (weaponRecoil.current) {
      weaponRecoil.current.position.z = -recoil * 0.045;
      weaponRecoil.current.rotation.x = -recoil * 0.08;
    }
    if (muzzleFlash.current) {
      muzzleFlash.current.visible = firing && recoil > 0.32;
      if (muzzleFlash.current.visible) {
        muzzleFlash.current.rotation.z = t * 48;
      }
    }

    // 7. Expressive head scan & brow focus
    if (head.current) {
      const lookScan = speed > 0.5 || aiming ? 0 : Math.sin(t * 0.72) * 0.12;
      const targetHeadY = (lobbyPose ? -0.08 : 0) + lookScan;
      head.current.rotation.y += (targetHeadY - head.current.rotation.y) * smooth;
      head.current.rotation.z = Math.sin(t * 0.55) * (speed > 0.5 ? 0.02 : 0.045);
      head.current.rotation.x = 0.03 - bodyPitch * 0.55 + (aiming ? aimPitch * 0.28 : 0);
    }

    const browLift = aiming || firing ? -0.025 : Math.max(0, Math.sin(t * 0.85)) * 0.022;
    if (rightBrow.current) {
      rightBrow.current.position.y = 0.635 + browLift;
      rightBrow.current.rotation.z = 0.06 + browLift * 1.4;
    }
    if (leftBrow.current) {
      leftBrow.current.position.y = 0.635 + browLift * 0.7;
      leftBrow.current.rotation.z = -0.04 - browLift * 1.1;
    }
  });

  return (
    <group ref={root} rotation-y={lobbyPose ? 0.22 : 0}>
      <RobotLeg side={-1} mats={mats} legRef={rightLeg} />
      <RobotLeg side={1} mats={mats} legRef={leftLeg} />

      <group ref={body} position={[0, 0.48, 0]}>
        <mesh
          geometry={geos.torsoShell}
          rotation-y={Math.PI / TORSO_SEGMENTS}
          scale={[1.08, 1.0, 0.94]}
          material={mats.armor}
          castShadow
          receiveShadow
        />
        <mesh
          position={[0, 0.088, 0]}
          rotation-y={Math.PI / TORSO_SEGMENTS}
          scale={[1.08, 1.0, 0.94]}
          material={mats.darkTrim}
          castShadow
        >
          <cylinderGeometry args={[0.326, 0.34, 0.056, TORSO_SEGMENTS]} />
        </mesh>
        <RivetRing
          radiusX={0.362}
          radiusZ={0.316}
          y={0.088}
          count={8}
          offsetAngle={Math.PI / TORSO_SEGMENTS}
          mats={mats}
        />
        <mesh position={[0, 0.64, 0]} rotation-y={Math.PI / 8} material={mats.armor} castShadow>
          <cylinderGeometry args={[0.095, 0.125, 0.09, 8]} />
        </mesh>
        <group ref={head} position={[0, 0.675, 0.02]}>
          <RobotHead geos={geos} mats={mats} leftBrow={leftBrow} rightBrow={rightBrow} />
          {cosmetics ? <RobotHeadCosmetics loadout={cosmetics} /> : null}
        </group>
        {cosmetics ? <RobotBackCosmetics loadout={cosmetics} /> : null}

        <ArticulatedRobotArm
          side={-1}
          mats={mats}
          displayedWeapon={displayedWeapon}
          upperRef={rightUpper}
          elbowRef={rightElbow}
          wristRef={rightWrist}
          weaponRecoilRef={weaponRecoil}
          muzzleFlashRef={muzzleFlash}
        />
        <ArticulatedRobotArm
          side={1}
          mats={mats}
          displayedWeapon={null}
          upperRef={leftUpper}
          elbowRef={leftElbow}
          wristRef={leftWrist}
        />
      </group>
    </group>
  );
}

export function Hero() {
  const skinIndex = useGame((s) => s.skinIndex);
  const loadout = useProgression((s) => s.loadout);
  return (
    <RobotModel
      skinIndex={skinIndex}
      equippedWeapon="vanguard-ar"
      notifyReady={true}
      lobbyPose={true}
      cosmetics={loadout}
    />
  );
}
