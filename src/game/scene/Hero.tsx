import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

import { SKINS } from "../data";
import { useGame } from "../store";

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
  const blasterLight = new THREE.MeshStandardMaterial({
    color: "#8090a8",
    roughness: 0.4,
    metalness: 0.58,
    flatShading: true,
  });
  const blasterMid = new THREE.MeshStandardMaterial({
    color: "#4d596d",
    roughness: 0.46,
    metalness: 0.52,
    flatShading: true,
  });
  const blasterDark = new THREE.MeshStandardMaterial({
    color: "#1a1f26",
    roughness: 0.65,
    metalness: 0.35,
    flatShading: true,
  });
  return { armor, frame, darkTrim, eye, blasterLight, blasterMid, blasterDark };
}

type RobotMaterials = ReturnType<typeof createRobotMaterials>;

function createRobotGeometries() {
  // Wide faceted low-poly dome-box head (matches RobotExpressive silhouette)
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

  // Dark underside bevel along the bottom jaw of the head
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

  // Faceted bell-shaped torso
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
        return {
          key: i,
          x: Math.sin(a) * radiusX,
          z: Math.cos(a) * radiusZ,
          rotY: a,
        };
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

/** Chunky low-poly dual-barrel sci-fi blaster matching the reference silhouette. */
function TwinBlaster({ mats }: { mats: RobotMaterials }) {
  return (
    <group>
      {/* Dark rear grip / handle */}
      <mesh position={[0, -0.07, -0.22]} rotation-x={0.42} material={mats.blasterDark} castShadow>
        <boxGeometry args={[0.1, 0.18, 0.16]} />
      </mesh>
      {/* Curved rear side-plates & main receiver drum */}
      <mesh position={[0, 0.02, -0.06]} rotation-x={Math.PI / 2} material={mats.blasterLight} castShadow receiveShadow>
        <cylinderGeometry args={[0.135, 0.145, 0.22, 8]} />
      </mesh>
      {/* Upper sight / lug rail on rear body */}
      <mesh position={[0, 0.145, -0.08]} material={mats.blasterMid} castShadow>
        <boxGeometry args={[0.07, 0.055, 0.16]} />
      </mesh>
      {/* Side mounting bolts on receiver */}
      <mesh position={[-0.13, 0.0, -0.1]} rotation-z={Math.PI / 2} material={mats.blasterMid}>
        <cylinderGeometry args={[0.032, 0.032, 0.03, 6]} />
      </mesh>
      <mesh position={[0.13, 0.0, -0.1]} rotation-z={Math.PI / 2} material={mats.blasterMid}>
        <cylinderGeometry args={[0.032, 0.032, 0.03, 6]} />
      </mesh>
      {/* Heavy mid barrel clamp collar */}
      <mesh position={[0, 0.025, 0.1]} rotation-x={Math.PI / 2} material={mats.blasterMid} castShadow>
        <cylinderGeometry args={[0.128, 0.132, 0.13, 8]} />
      </mesh>
      {/* Front stepped twin barrels (side-by-side) */}
      {([-0.062, 0.062] as const).map((x) => (
        <group key={x} position={[x, 0.035, 0.22]}>
          {/* Rear octagonal barrel sleeve */}
          <mesh rotation-x={Math.PI / 2} material={mats.blasterLight} castShadow>
            <cylinderGeometry args={[0.056, 0.062, 0.18, 6]} />
          </mesh>
          {/* Mid stepped ring */}
          <mesh position={[0, 0, 0.11]} rotation-x={Math.PI / 2} material={mats.blasterMid} castShadow>
            <cylinderGeometry args={[0.048, 0.054, 0.08, 6]} />
          </mesh>
          {/* Blocky square muzzle tip */}
          <mesh position={[0, 0, 0.19]} material={mats.blasterLight} castShadow>
            <boxGeometry args={[0.072, 0.072, 0.12]} />
          </mesh>
          {/* Dark recessed square bore */}
          <mesh position={[0, 0, 0.252]} material={mats.blasterDark}>
            <boxGeometry args={[0.036, 0.036, 0.015]} />
          </mesh>
        </group>
      ))}
      {/* Lower reinforcement strut beneath barrels */}
      <mesh position={[0, -0.045, 0.2]} material={mats.blasterDark} castShadow>
        <boxGeometry args={[0.12, 0.05, 0.22]} />
      </mesh>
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
      {/* Main faceted dome-box head shell */}
      <mesh geometry={geos.headShell} scale={[1.18, 1.0, 0.92]} material={mats.armor} castShadow receiveShadow />

      {/* Dark lower jaw chamfer */}
      <mesh geometry={geos.headJaw} scale={[1.18, 1.0, 0.92]} material={mats.darkTrim} castShadow />

      {/* Lower dark riveted band */}
      <mesh position={[0, 0.175, 0]} scale={[1.18, 1.0, 0.92]} material={mats.frame} castShadow>
        <cylinderGeometry args={[0.525, 0.528, 0.078, HEAD_SEGMENTS]} />
      </mesh>
      <RivetRing radiusX={0.625} radiusZ={0.488} y={0.175} count={10} offsetAngle={0} mats={mats} />

      {/* Upper eye-level dark riveted band */}
      <mesh position={[0, 0.455, 0]} scale={[1.18, 1.0, 0.92]} material={mats.frame} castShadow>
        <cylinderGeometry args={[0.506, 0.518, 0.086, HEAD_SEGMENTS]} />
      </mesh>
      <RivetRing radiusX={0.612} radiusZ={0.478} y={0.455} count={10} offsetAngle={0} mats={mats} />

      {/* Huge bulging low-poly faceted dark eyes */}
      <mesh position={[-0.27, 0.415, 0.42]} material={mats.eye} castShadow>
        <icosahedronGeometry args={[0.178, 1]} />
      </mesh>
      <mesh position={[0.27, 0.415, 0.42]} material={mats.eye} castShadow>
        <icosahedronGeometry args={[0.178, 1]} />
      </mesh>

      {/* Chunky expressive dark rectangular eyebrows */}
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

      {/* Tiny top antenna nub */}
      <mesh position={[0, 0.775, -0.02]} material={mats.frame} castShadow>
        <cylinderGeometry args={[0.011, 0.02, 0.12, 6]} />
      </mesh>
    </group>
  );
}

function RobotLeg({ side, mats }: { side: -1 | 1; mats: RobotMaterials }) {
  return (
    <group position={[side * 0.21, 0, 0]}>
      {/* Small pyramidal wedge foot sitting flush at y = 0 */}
      <mesh
        position={[side * 0.025, 0.055, 0.01]}
        rotation-y={Math.PI / 4}
        scale={[1.05, 1.0, 1.18]}
        material={mats.armor}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.048, 0.125, 0.11, 4]} />
      </mesh>
      {/* Faceted ankle ball joint */}
      <mesh position={[side * 0.02, 0.145, 0]} material={mats.armor} castShadow>
        <icosahedronGeometry args={[0.06, 1]} />
      </mesh>
      {/* Skinny leg strut rising to torso underside */}
      <mesh position={[side * 0.005, 0.315, 0]} rotation-z={side * 0.07} material={mats.armor} castShadow>
        <cylinderGeometry args={[0.026, 0.024, 0.34, 6]} />
      </mesh>
    </group>
  );
}

function RobotArm({
  side,
  mats,
  withBlaster,
  armRef,
}: {
  side: -1 | 1;
  mats: RobotMaterials;
  withBlaster: boolean;
  armRef: RefObject<THREE.Group | null>;
}) {
  const isRight = side === -1;
  return (
    <group
      ref={armRef}
      position={[side * 0.31, 0.46, 0.01]}
      rotation={isRight ? [0.16, 0.18, -0.18] : [0.22, -0.18, 0.24]}
    >
      {/* Dark shoulder socket ring */}
      <mesh position={[side * -0.01, 0, 0]} rotation-z={Math.PI / 2} material={mats.darkTrim} castShadow>
        <cylinderGeometry args={[0.105, 0.105, 0.055, 8]} />
      </mesh>
      {/* Shoulder hexagonal hinge peg */}
      <mesh position={[side * 0.045, 0, 0]} rotation-z={Math.PI / 2} material={mats.armor} castShadow>
        <cylinderGeometry args={[0.062, 0.062, 0.095, 6]} />
      </mesh>
      {/* Skinny upper arm rod */}
      <mesh
        position={[side * 0.105, -0.135, 0.01]}
        rotation-z={side * 0.24}
        material={mats.armor}
        castShadow
      >
        <cylinderGeometry args={[0.024, 0.022, 0.29, 6]} />
      </mesh>

      {/* Elbow & Oversized Gorilla Forearm Gauntlet */}
      <group
        position={[side * 0.15, -0.27, 0.025]}
        rotation={isRight ? [-0.42, 0.22, 0.14] : [-0.5, -0.25, -0.32]}
      >
        {/* Faceted elbow ball joint */}
        <mesh material={mats.armor} castShadow>
          <icosahedronGeometry args={[0.072, 1]} />
        </mesh>

        {/* Narrow upper forearm sleeve expanding into gauntlet */}
        <mesh position={[0, -0.1, 0.015]} material={mats.armor} castShadow receiveShadow>
          <cylinderGeometry args={[0.066, 0.102, 0.18, 8]} />
        </mesh>

        {/* Thick dark flared gauntlet cuff rim */}
        <mesh position={[0, -0.185, 0.02]} rotation-y={Math.PI / 8} material={mats.darkTrim} castShadow>
          <cylinderGeometry args={[0.175, 0.155, 0.065, 8]} />
        </mesh>

        {/* Giant chunky faceted forearm gauntlet */}
        <mesh position={[0, -0.345, 0.025]} rotation-y={Math.PI / 8} material={mats.armor} castShadow receiveShadow>
          <cylinderGeometry args={[0.156, 0.178, 0.3, 8]} />
        </mesh>

        {/* Oversized mechanical hand / curled dark claw */}
        <group position={[0, -0.5, 0.03]}>
          {/* Armored back of hand */}
          <mesh position={[side * 0.03, -0.035, 0.02]} rotation-z={side * -0.18} material={mats.armor} castShadow>
            <boxGeometry args={[0.155, 0.145, 0.2]} />
          </mesh>
          {/* Curled dark blocky fingers (3 chunky segments) */}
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
          {/* Opposing blocky thumb */}
          <mesh position={[side * -0.08, -0.015, 0.1]} rotation-z={side * 0.35} material={mats.darkTrim} castShadow>
            <boxGeometry args={[0.082, 0.068, 0.062]} />
          </mesh>

          {/* Dual-barrel blaster gripped in the right hand */}
          {withBlaster ? (
            <group position={[0.04, -0.02, 0.14]} rotation={[-0.36, 0.42, -0.12]} scale={0.95}>
              <TwinBlaster mats={mats} />
            </group>
          ) : null}
        </group>
      </group>
    </group>
  );
}

export function Hero() {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftBrow = useRef<THREE.Mesh>(null);
  const rightBrow = useRef<THREE.Mesh>(null);

  const mats = useMemo(() => createRobotMaterials(), []);
  const geos = useMemo(() => createRobotGeometries(), []);
  const skin = useGame((s) => SKINS[s.skinIndex] ?? SKINS[0]);
  const setSceneReady = useGame((s) => s.setSceneReady);

  useEffect(() => {
    setSceneReady();
    return () => {
      mats.armor.dispose();
      mats.frame.dispose();
      mats.darkTrim.dispose();
      mats.eye.dispose();
      mats.blasterLight.dispose();
      mats.blasterMid.dispose();
      mats.blasterDark.dispose();
      geos.headShell.dispose();
      geos.headJaw.dispose();
      geos.torsoShell.dispose();
    };
  }, [mats, geos, setSceneReady]);

  useEffect(() => {
    if (!skin) return;
    mats.armor.color.set(skin.armor);
    mats.frame.color.set(skin.frame);
  }, [skin, mats]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const bounce = Math.sin(t * 2.1);

    if (body.current) {
      body.current.position.y = 0.48 + bounce * 0.018;
      body.current.rotation.z = Math.sin(t * 1.05) * 0.025;
      body.current.rotation.x = bounce * 0.015;
    }

    if (head.current) {
      head.current.rotation.y = -0.08 + Math.sin(t * 0.72) * 0.16;
      head.current.rotation.z = Math.sin(t * 0.55) * 0.055;
      head.current.rotation.x = 0.04 + Math.sin(t * 1.4) * 0.03;
    }

    // Subtle expressive eyebrow motion
    const browLift = Math.max(0, Math.sin(t * 0.85)) * 0.022;
    if (rightBrow.current) {
      rightBrow.current.position.y = 0.635 + browLift;
      rightBrow.current.rotation.z = 0.06 + browLift * 1.4;
    }
    if (leftBrow.current) {
      leftBrow.current.position.y = 0.635 + browLift * 0.7;
      leftBrow.current.rotation.z = -0.04 - browLift * 1.1;
    }

    if (rightArm.current) {
      rightArm.current.rotation.x = 0.16 + Math.sin(t * 2.1 - 0.4) * 0.035;
      rightArm.current.rotation.z = -0.18 + Math.sin(t * 1.05) * 0.025;
    }
    if (leftArm.current) {
      leftArm.current.rotation.x = 0.22 + Math.sin(t * 2.1 + 0.5) * 0.045;
      leftArm.current.rotation.z = 0.24 - Math.sin(t * 1.05) * 0.03;
    }
  });

  return (
    <group ref={root} rotation-y={0.22}>
      {/* Grounded skinny legs & pyramidal feet */}
      <RobotLeg side={-1} mats={mats} />
      <RobotLeg side={1} mats={mats} />

      {/* Animated bell-shaped torso, massive gorilla arms & big faceted head */}
      <group ref={body} position={[0, 0.48, 0]}>
        {/* Main octagonal bell torso */}
        <mesh
          geometry={geos.torsoShell}
          rotation-y={Math.PI / TORSO_SEGMENTS}
          scale={[1.08, 1.0, 0.94]}
          material={mats.armor}
          castShadow
          receiveShadow
        />

        {/* Dark riveted bottom waist rim */}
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

        {/* Short faceted neck */}
        <mesh position={[0, 0.64, 0]} rotation-y={Math.PI / 8} material={mats.armor} castShadow>
          <cylinderGeometry args={[0.095, 0.125, 0.09, 8]} />
        </mesh>

        {/* Massive iconic faceted robot head */}
        <group ref={head} position={[0, 0.675, 0.02]}>
          <RobotHead geos={geos} mats={mats} leftBrow={leftBrow} rightBrow={rightBrow} />
        </group>

        {/* Right arm (viewer's left) holding the chunky dual-barrel blaster */}
        <RobotArm side={-1} mats={mats} withBlaster={true} armRef={rightArm} />

        {/* Left arm (viewer's right) with giant gauntlet & curled dark claw */}
        <RobotArm side={1} mats={mats} withBlaster={false} armRef={leftArm} />
      </group>
    </group>
  );
}
