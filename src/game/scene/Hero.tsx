import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

import { SKINS } from "../data";
import type { CharacterAnimRuntime } from "../map/characterAnim";
import { useGame } from "../store";
import type { WeaponId } from "../weapons/weaponData";
import { WeaponModel3D } from "../weapons/WeaponModels";

const HEAD_SEGMENTS = 10;
const TORSO_SEGMENTS = 8;

function createRobotMaterials() {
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

type RobotMaterials = ReturnType<typeof createRobotMaterials>;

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
      {/* Skinny leg strut extending downward from hip pivot */}
      <mesh position={[side * 0.005, -0.165, 0]} rotation-z={side * 0.07} material={mats.armor} castShadow>
        <cylinderGeometry args={[0.026, 0.024, 0.34, 6]} />
      </mesh>
      {/* Faceted ankle ball joint */}
      <mesh position={[side * 0.02, -0.335, 0]} material={mats.armor} castShadow>
        <icosahedronGeometry args={[0.06, 1]} />
      </mesh>
      {/* Pyramidal wedge foot sitting flush at y = 0 when hip is at 0.48 */}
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

function RobotArm({
  side,
  mats,
  equippedWeapon,
  armRef,
  weaponMountRef,
  muzzleFlashRef,
}: {
  side: -1 | 1;
  mats: RobotMaterials;
  equippedWeapon: WeaponId | null;
  armRef: RefObject<THREE.Group | null>;
  weaponMountRef?: RefObject<THREE.Group | null>;
  muzzleFlashRef?: RefObject<THREE.Group | null>;
}) {
  const isRight = side === -1;
  return (
    <group
      ref={armRef}
      position={[side * 0.31, 0.46, 0.01]}
      rotation={isRight ? [0.16, 0.18, -0.18] : [0.22, -0.18, 0.24]}
    >
      <mesh position={[side * -0.01, 0, 0]} rotation-z={Math.PI / 2} material={mats.darkTrim} castShadow>
        <cylinderGeometry args={[0.105, 0.105, 0.055, 8]} />
      </mesh>
      <mesh position={[side * 0.045, 0, 0]} rotation-z={Math.PI / 2} material={mats.armor} castShadow>
        <cylinderGeometry args={[0.062, 0.062, 0.095, 6]} />
      </mesh>
      <mesh
        position={[side * 0.105, -0.135, 0.01]}
        rotation-z={side * 0.24}
        material={mats.armor}
        castShadow
      >
        <cylinderGeometry args={[0.024, 0.022, 0.29, 6]} />
      </mesh>

      <group
        position={[side * 0.15, -0.27, 0.025]}
        rotation={isRight ? [-0.42, 0.22, 0.14] : [-0.5, -0.25, -0.32]}
      >
        <mesh material={mats.armor} castShadow>
          <icosahedronGeometry args={[0.072, 1]} />
        </mesh>
        <mesh position={[0, -0.1, 0.015]} material={mats.armor} castShadow receiveShadow>
          <cylinderGeometry args={[0.066, 0.102, 0.18, 8]} />
        </mesh>
        <mesh position={[0, -0.185, 0.02]} rotation-y={Math.PI / 8} material={mats.darkTrim} castShadow>
          <cylinderGeometry args={[0.175, 0.155, 0.065, 8]} />
        </mesh>
        <mesh position={[0, -0.345, 0.025]} rotation-y={Math.PI / 8} material={mats.armor} castShadow receiveShadow>
          <cylinderGeometry args={[0.156, 0.178, 0.3, 8]} />
        </mesh>

        <group position={[0, -0.5, 0.03]}>
          <mesh position={[side * 0.03, -0.035, 0.02]} rotation-z={side * -0.18} material={mats.armor} castShadow>
            <boxGeometry args={[0.155, 0.145, 0.2]} />
          </mesh>
          {([-0.062, 0, 0.062] as const).map((zOff) => (
            <group key={zOff} position={[side * -0.02, -0.115, zOff]}>
              <mesh rotation-z={side * 0.55} material={mats.darkTrim} castShadow>
                <boxGeometry args={[0.12, 0.056, 0.05]} />
              </mesh>
              <mesh position={[side * -0.072, 0.024, 0]} rotation-z={side * 1.15} material={mats.darkTrim} castShadow>
                <boxGeometry args={[0.088, 0.05, 0.046]} />
              </mesh>
            </group>
          ))}
          <mesh position={[side * -0.08, -0.015, 0.1]} rotation-z={side * 0.35} material={mats.darkTrim} castShadow>
            <boxGeometry args={[0.082, 0.068, 0.062]} />
          </mesh>

          {isRight && equippedWeapon ? (
            <group
              ref={weaponMountRef ?? null}
              position={[0.04, -0.02, 0.16]}
              rotation={[-0.36, 0.22, -0.1]}
              scale={1.08}
            >
              <WeaponModel3D weaponId={equippedWeapon} showMuzzleFlash={false} />
              <group ref={muzzleFlashRef ?? null} visible={false} position={[0, 0.03, 0.62]}>
                <mesh rotation-x={Math.PI / 2}>
                  <coneGeometry args={[0.13, 0.3, 5]} />
                  <meshBasicMaterial color="#ffe066" transparent opacity={0.92} />
                </mesh>
              </group>
            </group>
          ) : null}
        </group>
      </group>
    </group>
  );
}

export function RobotModel({
  skinIndex,
  equippedWeapon = "vanguard-ar",
  animRef,
  notifyReady = false,
  lobbyPose = false,
}: {
  skinIndex: number;
  equippedWeapon?: WeaponId | null;
  animRef?: RefObject<CharacterAnimRuntime>;
  notifyReady?: boolean;
  lobbyPose?: boolean;
}) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftBrow = useRef<THREE.Mesh>(null);
  const rightBrow = useRef<THREE.Mesh>(null);
  const weaponMount = useRef<THREE.Group>(null);
  const muzzleFlash = useRef<THREE.Group>(null);
  const stridePhaseRef = useRef(0);

  const mats = useMemo(() => createRobotMaterials(), []);
  const geos = useMemo(() => createRobotGeometries(), []);
  const skin = SKINS[skinIndex] ?? SKINS[0];
  const setSceneReady = useGame((s) => s.setSceneReady);

  useEffect(() => {
    if (notifyReady) setSceneReady();
    return () => {
      mats.armor.dispose();
      mats.frame.dispose();
      mats.darkTrim.dispose();
      mats.eye.dispose();
      geos.headShell.dispose();
      geos.headJaw.dispose();
      geos.torsoShell.dispose();
    };
  }, [mats, geos, notifyReady, setSceneReady]);

  useEffect(() => {
    if (!skin) return;
    mats.armor.color.set(skin.armor);
    mats.frame.color.set(skin.frame);
  }, [skin, mats]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const anim = animRef?.current;

    const loco = anim?.locomotion ?? "idle";
    const speed = anim?.speed ?? 0;
    const aiming = anim?.aiming ?? false;
    const firing = anim ? anim.firingTimer > 0 : false;
    const reloadP = anim?.reloadProgress ?? 0;
    const equipP = anim?.equipProgress ?? 1;

    // Advance leg/arm stride phase smoothly with ground velocity
    if (loco === "walk" || loco === "run" || loco === "sprint") {
      const rate = loco === "sprint" ? 13.5 : loco === "run" ? 9.8 : 6.4;
      stridePhaseRef.current += dt * rate;
    }

    const phase = stridePhaseRef.current;
    const sinP = Math.sin(phase);
    const cosP = Math.cos(phase);
    const smooth = 1 - Math.exp(-14 * dt);

    // Target transforms for torso, legs, arms, head
    let bodyY = 0.48 + Math.sin(t * 2.1) * 0.018;
    let bodyPitch = 0;
    let bodyRoll = Math.sin(t * 1.05) * 0.025;
    let bodyYaw = 0;
    let lLegPitch = 0;
    let rLegPitch = 0;
    let lArmPitch = 0.22 + Math.sin(t * 2.1 + 0.5) * 0.04;
    let rArmPitch = 0.16 + Math.sin(t * 2.1 - 0.4) * 0.035;
    let rArmYaw = 0.18;
    let lArmRoll = 0.24;
    let rArmRoll = -0.18;

    if (loco === "walk") {
      bodyY = 0.48 + Math.abs(sinP) * 0.04;
      bodyPitch = 0.06;
      bodyRoll = sinP * 0.04;
      bodyYaw = sinP * 0.07;
      lLegPitch = sinP * 0.46;
      rLegPitch = -sinP * 0.46;
      lArmPitch = 0.18 - sinP * 0.38;
      rArmPitch = 0.04 + sinP * 0.2;
    } else if (loco === "run") {
      bodyY = 0.48 + Math.abs(sinP) * 0.075;
      bodyPitch = 0.14;
      bodyRoll = sinP * 0.065;
      bodyYaw = sinP * 0.11;
      lLegPitch = sinP * 0.72;
      rLegPitch = -sinP * 0.72;
      lArmPitch = 0.12 - sinP * 0.62;
      rArmPitch = -0.08 + sinP * 0.28;
    } else if (loco === "sprint") {
      bodyY = 0.46 + Math.abs(sinP) * 0.105;
      bodyPitch = 0.24;
      bodyRoll = sinP * 0.085;
      bodyYaw = sinP * 0.14;
      lLegPitch = sinP * 0.94;
      rLegPitch = -sinP * 0.94;
      lArmPitch = 0.05 - sinP * 0.85;
      rArmPitch = -0.22 + cosP * 0.24;
    } else if (loco === "jump") {
      bodyY = 0.54;
      bodyPitch = -0.1;
      bodyRoll = 0;
      lLegPitch = -0.45;
      rLegPitch = 0.35;
      lArmPitch = -0.42;
      rArmPitch = -0.3;
      lArmRoll = 0.44;
      rArmRoll = -0.34;
    } else if (loco === "fall") {
      bodyY = 0.52;
      bodyPitch = 0.12;
      bodyRoll = 0;
      lLegPitch = 0.32;
      rLegPitch = -0.25;
      lArmPitch = -0.62;
      rArmPitch = -0.42;
      lArmRoll = 0.55;
      rArmRoll = -0.42;
    } else if (loco === "land") {
      const impact = Math.min(1, (anim?.landTimer ?? 0) / 0.22);
      bodyY = 0.48 - impact * 0.12;
      bodyPitch = impact * 0.18;
      lLegPitch = -impact * 0.32;
      rLegPitch = impact * 0.28;
      lArmRoll = 0.24 + impact * 0.28;
      rArmRoll = -0.18 - impact * 0.22;
    }

    // Aim / Combat raise posture
    if (aiming || firing) {
      rArmPitch = -0.78;
      rArmYaw = 0.04;
      rArmRoll = -0.08;
      lArmPitch = -0.35;
      bodyPitch = Math.min(bodyPitch, 0.08);
    }

    // Firing recoil kick
    const recoil = firing ? Math.min(1, (anim?.firingTimer ?? 0) / 0.09) : 0;
    if (recoil > 0) {
      rArmPitch -= recoil * 0.22;
    }

    // Reload animation: dip weapon, tilt mag well, then rack back up
    if (reloadP > 0) {
      const dip = Math.sin(reloadP * Math.PI);
      rArmPitch = -0.3 + dip * 0.55;
      rArmYaw = 0.18 + dip * 0.45;
      lArmPitch = -0.55 * dip;
      lArmRoll = 0.24 - dip * 0.35;
    }

    // Equip raise transition
    if (equipP < 1) {
      const lower = 1 - equipP;
      rArmPitch += lower * 0.72;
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
    if (leftArm.current) {
      leftArm.current.rotation.x += (lArmPitch - leftArm.current.rotation.x) * smooth;
      leftArm.current.rotation.z += (lArmRoll - leftArm.current.rotation.z) * smooth;
    }
    if (rightArm.current) {
      rightArm.current.rotation.x += (rArmPitch - rightArm.current.rotation.x) * smooth;
      rightArm.current.rotation.y += (rArmYaw - rightArm.current.rotation.y) * smooth;
      rightArm.current.rotation.z += (rArmRoll - rightArm.current.rotation.z) * smooth;
    }

    if (weaponMount.current) {
      weaponMount.current.position.z = 0.16 - recoil * 0.09;
      weaponMount.current.rotation.x = -0.36 + (aiming ? 0.36 : 0) - recoil * 0.14;
    }
    if (muzzleFlash.current) {
      muzzleFlash.current.visible = firing && recoil > 0.35;
      if (muzzleFlash.current.visible) {
        muzzleFlash.current.rotation.z = t * 48;
      }
    }

    if (head.current) {
      const lookScan = speed > 0.5 || aiming ? 0 : Math.sin(t * 0.72) * 0.14;
      const targetHeadY = (lobbyPose ? -0.08 : 0) + lookScan;
      head.current.rotation.y += (targetHeadY - head.current.rotation.y) * smooth;
      head.current.rotation.z = Math.sin(t * 0.55) * (speed > 0.5 ? 0.02 : 0.05);
      head.current.rotation.x = 0.04 - bodyPitch * 0.55;
    }

    const browLift = (aiming || firing ? -0.025 : Math.max(0, Math.sin(t * 0.85)) * 0.022);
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
        </group>
        <RobotArm
          side={-1}
          mats={mats}
          equippedWeapon={equippedWeapon}
          armRef={rightArm}
          weaponMountRef={weaponMount}
          muzzleFlashRef={muzzleFlash}
        />
        <RobotArm side={1} mats={mats} equippedWeapon={null} armRef={leftArm} />
      </group>
    </group>
  );
}

export function Hero() {
  const skinIndex = useGame((s) => s.skinIndex);
  return <RobotModel skinIndex={skinIndex} equippedWeapon="vanguard-ar" notifyReady={true} lobbyPose={true} />;
}
