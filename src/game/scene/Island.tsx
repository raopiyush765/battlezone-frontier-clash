import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { BASE, islandHeight, seededRandom } from "./terrain";
import { ISLAND_ORIGIN, SEA_Y } from "./world";

const SAND = new THREE.Color("#b9a06c");
const JUNGLE = new THREE.Color("#3c5527");
const JUNGLE_DARK = new THREE.Color("#263a1c");
const ROCK = new THREE.Color("#6a5f55");
const ROCK_LIGHT = new THREE.Color("#93857a");

function buildTerrain(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(250, 190, 125, 95);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, islandHeight(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();
  const normal = geo.getAttribute("normal");
  const colors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();
  const rand = seededRandom(3);
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i);
    const steep = 1 - normal.getY(i);
    if (h < 1.3) color.copy(SAND);
    else if (h < 15) color.copy(JUNGLE).lerp(JUNGLE_DARK, rand());
    else color.copy(ROCK).lerp(ROCK_LIGHT, Math.min(1, (h - 15) / 22));
    if (h >= 1.3 && steep > 0.32) color.lerp(ROCK, Math.min(1, (steep - 0.32) * 3));
    color.toArray(colors, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

function buildFronds(): THREE.BufferGeometry {
  const fronds: THREE.BufferGeometry[] = [];
  const count = 8;
  for (let f = 0; f < count; f++) {
    const g = new THREE.PlaneGeometry(0.8, 3, 1, 5);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 1.5) / 3;
      const x = p.getX(i) * (1 - t * 0.75);
      p.setXYZ(i, x, Math.sin(t * 2.6) * 0.8 - t * t * 1.5, t * 2.7);
    }
    g.rotateY((f / count) * Math.PI * 2 + (f % 2) * 0.2);
    fronds.push(g);
  }
  const merged = mergeGeometries(fronds);
  merged.computeVertexNormals();
  return merged;
}

type PalmSpot = { x: number; y: number; z: number; scale: number; lean: number; turn: number };

// Hand-placed palms on the islets that frame the character.
const FOREGROUND_PALMS: readonly PalmSpot[] = [
  { x: -14, y: -0.5, z: -13, scale: 1.25, lean: 0.16, turn: 0.4 },
  { x: -16, y: -0.7, z: -15.5, scale: 1.05, lean: -0.12, turn: 2.1 },
  { x: 17, y: -0.6, z: -15, scale: 1.3, lean: -0.18, turn: 4 },
];

function islandPalms(): PalmSpot[] {
  const rand = seededRandom(11);
  const spots: PalmSpot[] = [];
  for (let tries = 0; tries < 900 && spots.length < 80; tries++) {
    const x = (rand() - 0.5) * 215;
    const z = (rand() - 0.5) * 160;
    const h = islandHeight(x, z);
    if (h < 0.7 || h > 8) continue;
    if (Math.hypot(x - BASE.x, z - BASE.z) < 13) continue;
    spots.push({
      x: ISLAND_ORIGIN.x + x,
      y: ISLAND_ORIGIN.y + h - 0.2,
      z: ISLAND_ORIGIN.z + z,
      scale: 1.3 + rand() * 0.9,
      lean: (rand() - 0.5) * 0.3,
      turn: rand() * Math.PI * 2,
    });
  }
  return spots;
}

function Palms() {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const fronds = useMemo(() => buildFronds(), []);
  const trunk = useMemo(() => new THREE.CylinderGeometry(0.11, 0.2, 5, 6).translate(0, 2.5, 0), []);
  const spots = useMemo(() => [...FOREGROUND_PALMS, ...islandPalms()], []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const top = new THREE.Vector3();
    spots.forEach((spot, i) => {
      dummy.position.set(spot.x, spot.y, spot.z);
      dummy.rotation.set(spot.lean, spot.turn, spot.lean * 0.6);
      dummy.scale.setScalar(spot.scale);
      dummy.updateMatrix();
      trunks.current?.setMatrixAt(i, dummy.matrix);
      top.set(0, 5, 0).applyMatrix4(dummy.matrix);
      dummy.position.copy(top);
      dummy.rotation.set(0, spot.turn, 0);
      dummy.updateMatrix();
      crowns.current?.setMatrixAt(i, dummy.matrix);
    });
    if (trunks.current) trunks.current.instanceMatrix.needsUpdate = true;
    if (crowns.current) crowns.current.instanceMatrix.needsUpdate = true;
  }, [spots]);

  return (
    <>
      <instancedMesh ref={trunks} args={[trunk, undefined, spots.length]} frustumCulled={false}>
        <meshStandardMaterial color="#5a4a36" roughness={1} />
      </instancedMesh>
      <instancedMesh
        ref={crowns}
        args={[fronds, undefined, spots.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#3f6a2a" roughness={0.9} side={THREE.DoubleSide} />
      </instancedMesh>
    </>
  );
}

type BuildingKind = "garage" | "command" | "barracks" | "depot";

function createCompoundMaterials() {
  return {
    wall: new THREE.MeshStandardMaterial({ color: "#6e7462", roughness: 0.88, metalness: 0.08 }),
    wallDark: new THREE.MeshStandardMaterial({ color: "#525749", roughness: 0.9, metalness: 0.1 }),
    concrete: new THREE.MeshStandardMaterial({ color: "#4e514d", roughness: 0.94, metalness: 0.05 }),
    steel: new THREE.MeshStandardMaterial({ color: "#2d322e", roughness: 0.45, metalness: 0.65 }),
    shutter: new THREE.MeshStandardMaterial({ color: "#3b403a", roughness: 0.55, metalness: 0.5 }),
    window: new THREE.MeshStandardMaterial({
      color: "#1b2024",
      emissive: "#d9883a",
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.7,
    }),
    beacon: new THREE.MeshStandardMaterial({
      color: "#ff9b42",
      emissive: "#ff6e1a",
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  };
}

type CompoundMaterials = ReturnType<typeof createCompoundMaterials>;

type BuildingProps = {
  kind: BuildingKind;
  size: number;
  position: [number, number, number];
  turn: number;
  mats: CompoundMaterials;
};

/** Procedural military compound structure scaled to a footprint and seated flush at y = 0. */
function Building({ kind, size, position, turn, mats }: BuildingProps) {
  return (
    <group position={position} rotation-y={turn} scale={size}>
      {kind === "garage" ? (
        <>
          {/* Concrete apron plinth */}
          <mesh position={[0, 0.03, 0]} material={mats.concrete} receiveShadow>
            <boxGeometry args={[1.04, 0.06, 0.74]} />
          </mesh>
          {/* Main hangar body */}
          <mesh position={[0, 0.24, 0]} material={mats.wall} castShadow receiveShadow>
            <boxGeometry args={[0.96, 0.36, 0.66]} />
          </mesh>
          {/* Reinforced roof parapet */}
          <mesh position={[0, 0.435, 0]} material={mats.wallDark} castShadow>
            <boxGeometry args={[1.0, 0.05, 0.7]} />
          </mesh>
          {/* Twin vehicle bay shutter doors */}
          <mesh position={[-0.24, 0.18, 0.335]} material={mats.shutter}>
            <boxGeometry args={[0.34, 0.28, 0.02]} />
          </mesh>
          <mesh position={[0.24, 0.18, 0.335]} material={mats.shutter}>
            <boxGeometry args={[0.34, 0.28, 0.02]} />
          </mesh>
          {/* Front loading awning */}
          <mesh position={[0, 0.35, 0.38]} rotation-x={0.18} material={mats.steel} castShadow>
            <boxGeometry args={[0.88, 0.025, 0.14]} />
          </mesh>
          {/* Rooftop ventilation ducts */}
          <mesh position={[-0.26, 0.5, -0.08]} material={mats.steel} castShadow>
            <boxGeometry args={[0.24, 0.09, 0.22]} />
          </mesh>
          <mesh position={[0.22, 0.49, 0.06]} material={mats.concrete} castShadow>
            <boxGeometry args={[0.18, 0.07, 0.18]} />
          </mesh>
        </>
      ) : null}

      {kind === "command" ? (
        <>
          {/* Reinforced foundation */}
          <mesh position={[0, 0.04, 0]} material={mats.concrete} receiveShadow>
            <boxGeometry args={[0.92, 0.08, 0.86]} />
          </mesh>
          {/* Lower operations block */}
          <mesh position={[0, 0.28, 0]} material={mats.wall} castShadow receiveShadow>
            <boxGeometry args={[0.84, 0.4, 0.78]} />
          </mesh>
          {/* Upper watchtower cab */}
          <mesh position={[-0.1, 0.6, -0.06]} material={mats.wallDark} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.26, 0.48]} />
          </mesh>
          {/* Observation window band */}
          <mesh position={[-0.1, 0.62, 0.185]} material={mats.window}>
            <boxGeometry args={[0.36, 0.08, 0.02]} />
          </mesh>
          <mesh position={[0.145, 0.62, -0.06]} material={mats.window}>
            <boxGeometry args={[0.02, 0.08, 0.32]} />
          </mesh>
          {/* Roof cap */}
          <mesh position={[-0.1, 0.745, -0.06]} material={mats.steel} castShadow>
            <boxGeometry args={[0.54, 0.04, 0.54]} />
          </mesh>
          {/* Comms mast & aviation beacon */}
          <mesh position={[0.24, 0.74, -0.18]} material={mats.steel} castShadow>
            <cylinderGeometry args={[0.016, 0.032, 0.54, 8]} />
          </mesh>
          <mesh position={[0.24, 1.02, -0.18]} material={mats.beacon}>
            <sphereGeometry args={[0.032, 8, 8]} />
          </mesh>
          {/* Angled radar dish */}
          <mesh position={[-0.1, 0.84, -0.06]} rotation={[0.45, 0.4, 0]} material={mats.concrete} castShadow>
            <cylinderGeometry args={[0.14, 0.04, 0.06, 12]} />
          </mesh>
        </>
      ) : null}

      {kind === "barracks" ? (
        <>
          {/* Concrete base */}
          <mesh position={[0, 0.035, 0]} material={mats.concrete} receiveShadow>
            <boxGeometry args={[0.98, 0.07, 0.68]} />
          </mesh>
          {/* Two-story main quarters */}
          <mesh position={[0, 0.34, 0]} material={mats.wall} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.54, 0.6]} />
          </mesh>
          {/* Corner armor buttresses */}
          {([-0.44, 0.44] as const).map((x) =>
            ([-0.29, 0.29] as const).map((z) => (
              <mesh key={`${x}:${z}`} position={[x, 0.34, z]} material={mats.wallDark} castShadow>
                <boxGeometry args={[0.08, 0.56, 0.08]} />
              </mesh>
            )),
          )}
          {/* Recessed barrack windows */}
          {[-0.26, 0, 0.26].map((x) => (
            <group key={x}>
              <mesh position={[x, 0.24, 0.305]} material={mats.window}>
                <boxGeometry args={[0.14, 0.09, 0.02]} />
              </mesh>
              <mesh position={[x, 0.44, 0.305]} material={mats.window}>
                <boxGeometry args={[0.14, 0.09, 0.02]} />
              </mesh>
            </group>
          ))}
          {/* Roof parapet & AC unit */}
          <mesh position={[0, 0.63, 0]} material={mats.steel} castShadow>
            <boxGeometry args={[0.94, 0.05, 0.64]} />
          </mesh>
          <mesh position={[0.2, 0.7, 0]} material={mats.concrete} castShadow>
            <boxGeometry args={[0.22, 0.1, 0.2]} />
          </mesh>
        </>
      ) : null}

      {kind === "depot" ? (
        <>
          {/* Concrete slab */}
          <mesh position={[0, 0.035, 0]} material={mats.concrete} receiveShadow>
            <boxGeometry args={[0.92, 0.07, 0.88]} />
          </mesh>
          {/* Bunker storage core */}
          <mesh position={[0, 0.23, 0]} material={mats.wallDark} castShadow receiveShadow>
            <boxGeometry args={[0.8, 0.32, 0.74]} />
          </mesh>
          {/* Heavy armored loading door */}
          <mesh position={[0, 0.18, 0.375]} material={mats.steel}>
            <boxGeometry args={[0.32, 0.24, 0.03]} />
          </mesh>
          {/* Twin rooftop fuel silos */}
          <mesh position={[-0.18, 0.49, -0.04]} rotation-z={Math.PI / 2} material={mats.wall} castShadow>
            <cylinderGeometry args={[0.11, 0.11, 0.42, 12]} />
          </mesh>
          <mesh position={[0.22, 0.49, -0.04]} rotation-z={Math.PI / 2} material={mats.wall} castShadow>
            <cylinderGeometry args={[0.11, 0.11, 0.32, 12]} />
          </mesh>
          {/* Supply crates beside bunker */}
          <mesh position={[0.36, 0.13, 0.26]} material={mats.shutter} castShadow>
            <boxGeometry args={[0.16, 0.14, 0.16]} />
          </mesh>
        </>
      ) : null}
    </group>
  );
}

const COMPOUND: readonly { kind: BuildingKind; dx: number; dz: number; size: number; turn: number }[] = [
  { kind: "garage", dx: -9, dz: 4, size: 11, turn: 0.2 },
  { kind: "command", dx: 2, dz: -3, size: 8, turn: -0.1 },
  { kind: "barracks", dx: 11, dz: 3, size: 8, turn: 0.35 },
  { kind: "depot", dx: -2, dz: 9, size: 7, turn: 1.6 },
  { kind: "command", dx: 9, dz: -8, size: 7, turn: 1.2 },
];

export function Compound() {
  const mats = useMemo(() => createCompoundMaterials(), []);
  useEffect(() => {
    return () => {
      mats.wall.dispose();
      mats.wallDark.dispose();
      mats.concrete.dispose();
      mats.steel.dispose();
      mats.shutter.dispose();
      mats.window.dispose();
      mats.beacon.dispose();
    };
  }, [mats]);
  return (
    <group position={ISLAND_ORIGIN}>
      {COMPOUND.map((b) => (
        <Building
          key={`${b.dx}:${b.dz}`}
          kind={b.kind}
          size={b.size}
          turn={b.turn}
          position={[BASE.x + b.dx, BASE.height, BASE.z + b.dz]}
          mats={mats}
        />
      ))}
    </group>
  );
}

export function Island({ grain }: { grain: THREE.Texture }) {
  const terrain = useMemo(() => buildTerrain(), []);
  const terrainGrain = useMemo(() => {
    const tex = grain.clone();
    tex.repeat.set(48, 36);
    tex.needsUpdate = true;
    return tex;
  }, [grain]);
  return (
    <>
      <mesh geometry={terrain} position={ISLAND_ORIGIN} receiveShadow>
        <meshStandardMaterial vertexColors map={terrainGrain} roughness={1} />
      </mesh>
      <Palms />
    </>
  );
}

/** The landing pad the character stands on, the rock under it and the islets beside it. */
export function Foreground({ grain, pad }: { grain: THREE.Texture; pad: THREE.Texture }) {
  const rockGrain = useMemo(() => {
    const tex = grain.clone();
    tex.repeat.set(3, 3);
    tex.needsUpdate = true;
    return tex;
  }, [grain]);
  const rocks: readonly { p: [number, number, number]; s: [number, number, number] }[] = [
    { p: [0, SEA_Y - 0.6, 0], s: [5.2, 2.2, 5.2] },
    { p: [-15, SEA_Y - 0.4, -14.5], s: [4.6, 1.7, 3.8] },
    { p: [17, SEA_Y - 0.5, -15], s: [4, 1.6, 4.4] },
    { p: [4.6, SEA_Y - 0.3, -2.4], s: [1.6, 1.1, 1.4] },
  ];
  return (
    <>
      <mesh position={[0, -0.2, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[3.3, 3.5, 0.4, 48]} />
        <meshStandardMaterial attach="material-0" color="#3b3d3f" roughness={0.9} />
        <meshStandardMaterial attach="material-1" map={pad} roughness={0.85} metalness={0.1} />
        <meshStandardMaterial attach="material-2" color="#2a2b2c" />
      </mesh>
      {rocks.map((rock) => (
        <mesh key={rock.p.join(":")} position={rock.p} scale={rock.s} receiveShadow>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#5d554c" map={rockGrain} roughness={1} flatShading />
        </mesh>
      ))}
    </>
  );
}
