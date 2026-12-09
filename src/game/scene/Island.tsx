import { useGLTF } from "@react-three/drei";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import garageModel from "@/assets/models/building-garage.glb.asset.json";
import buildingAModel from "@/assets/models/building-small-a.glb.asset.json";
import buildingBModel from "@/assets/models/building-small-b.glb.asset.json";
import buildingDModel from "@/assets/models/building-small-d.glb.asset.json";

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

type PropProps = {
  url: string;
  size: number;
  position: [number, number, number];
  turn: number;
};

/** A hosted model scaled to a footprint, tinted to military drab and set on the ground. */
function Building({ url, size, position, turn }: PropProps) {
  const { scene } = useGLTF(url);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        const tinted = child.material.clone();
        tinted.color.set("#6e7462");
        child.material = tinted;
      }
    });
    const box = new THREE.Box3().setFromObject(clone);
    const dims = box.getSize(new THREE.Vector3());
    const scale = size / Math.max(dims.x, dims.z, 0.001);
    const centre = box.getCenter(new THREE.Vector3());
    clone.scale.setScalar(scale);
    clone.position.set(-centre.x * scale, -box.min.y * scale, -centre.z * scale);
    return clone;
  }, [scene, size]);
  return (
    <group position={position} rotation-y={turn}>
      <primitive object={model} />
    </group>
  );
}

const COMPOUND: readonly { url: string; dx: number; dz: number; size: number; turn: number }[] = [
  { url: garageModel.url, dx: -9, dz: 4, size: 11, turn: 0.2 },
  { url: buildingAModel.url, dx: 2, dz: -3, size: 8, turn: -0.1 },
  { url: buildingBModel.url, dx: 11, dz: 3, size: 8, turn: 0.35 },
  { url: buildingDModel.url, dx: -2, dz: 9, size: 7, turn: 1.6 },
  { url: buildingAModel.url, dx: 9, dz: -8, size: 7, turn: 1.2 },
];

export function Compound() {
  return (
    <group position={ISLAND_ORIGIN}>
      {COMPOUND.map((b) => (
        <Building
          key={`${b.dx}:${b.dz}`}
          url={b.url}
          size={b.size}
          turn={b.turn}
          position={[BASE.x + b.dx, BASE.height, BASE.z + b.dz]}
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
