import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { seededRandom } from "../scene/terrain";
import { useGame } from "../store";
import { LAKE_CENTER, LAKE_Y, MAP_LOCATIONS, WATER_Y } from "./mapData";
import { getDesertFactor, getIslandHeight, getMountainFactor, getRiverDistance, getRoadDistance } from "./mapTerrain";

type InstanceSpot = {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  lean: number;
  tint: number;
};

function isInsideBuiltPad(x: number, z: number): boolean {
  for (const loc of MAP_LOCATIONS) {
    if (loc.id === "green-forest") {
      // Only keep immediate cabin & tower clear inside Green Forest
      if (Math.hypot(x + 15, z + 35) < 13) return true;
      if (Math.hypot(x - 4, z + 46) < 8) return true;
      continue;
    }
    if (loc.id === "sky-mountain") {
      if (Math.hypot(x - 5, z + 245) < 22) return true;
      continue;
    }
    if (Math.hypot(x - loc.x, z - loc.z) < loc.padRadius + 5) return true;
  }
  return false;
}

function buildPalmFrondCrown(): THREE.BufferGeometry {
  const fronds: THREE.BufferGeometry[] = [];
  const count = 8;
  for (let f = 0; f < count; f++) {
    const g = new THREE.PlaneGeometry(0.95, 3.6, 1, 5);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 1.8) / 3.6;
      const x = p.getX(i) * (1 - t * 0.78);
      p.setXYZ(i, x, Math.sin(t * 2.5) * 0.9 - t * t * 1.7, t * 3.1);
    }
    g.rotateY((f / count) * Math.PI * 2 + (f % 2) * 0.25);
    fronds.push(g);
  }
  const merged = mergeGeometries(fronds);
  for (const g of fronds) g.dispose();
  merged.computeVertexNormals();
  return merged;
}

function buildPineCanopy(): THREE.BufferGeometry {
  const c1 = new THREE.ConeGeometry(2.3, 4.4, 7);
  c1.translate(0, 4.0, 0);
  const c2 = new THREE.ConeGeometry(1.75, 3.8, 7);
  c2.translate(0, 6.2, 0);
  const c3 = new THREE.ConeGeometry(1.15, 2.8, 7);
  c3.translate(0, 8.1, 0);
  const merged = mergeGeometries([c1, c2, c3]);
  c1.dispose();
  c2.dispose();
  c3.dispose();
  merged.computeVertexNormals();
  return merged;
}

function buildJungleCanopy(): THREE.BufferGeometry {
  const a = new THREE.IcosahedronGeometry(2.6, 1);
  a.scale(1.15, 0.78, 1.15);
  a.translate(0, 6.2, 0);
  const b = new THREE.IcosahedronGeometry(1.85, 1);
  b.translate(1.2, 5.4, 0.8);
  const c = new THREE.IcosahedronGeometry(1.75, 1);
  c.translate(-1.1, 5.5, -0.7);
  const merged = mergeGeometries([a, b, c]);
  a.dispose();
  b.dispose();
  c.dispose();
  merged.computeVertexNormals();
  return merged;
}

function buildCactusGeo(): THREE.BufferGeometry {
  const main = new THREE.CylinderGeometry(0.24, 0.28, 3.2, 7);
  main.translate(0, 1.6, 0);
  const armL = new THREE.CylinderGeometry(0.18, 0.2, 1.4, 6);
  armL.rotateZ(0.45);
  armL.translate(-0.52, 1.9, 0);
  const armR = new THREE.CylinderGeometry(0.18, 0.2, 1.2, 6);
  armR.rotateZ(-0.45);
  armR.translate(0.48, 2.25, 0);
  const merged = mergeGeometries([main, armL, armR]);
  main.dispose();
  armL.dispose();
  armR.dispose();
  merged.computeVertexNormals();
  return merged;
}

function scatterVegetation(density: number) {
  const rand = seededRandom(2026);
  const palms: InstanceSpot[] = [];
  const jungle: InstanceSpot[] = [];
  const pines: InstanceSpot[] = [];
  const cacti: InstanceSpot[] = [];
  const rocks: InstanceSpot[] = [];
  const bushes: InstanceSpot[] = [];

  const maxPalms = Math.round(240 * density);
  const maxJungle = Math.round(310 * density);
  const maxPines = Math.round(150 * density);
  const maxCacti = Math.round(110 * density);
  const maxRocks = Math.round(140 * density);
  const maxBushes = Math.round(240 * density);

  for (let i = 0; i < 6500; i++) {
    const x = (rand() - 0.5) * 820;
    const z = (rand() - 0.5) * 820;
    const h = getIslandHeight(x, z);
    if (h < WATER_Y + 0.65) continue;
    if (getRoadDistance(x, z) < 7.2) continue;
    if (getRiverDistance(x, z) < 13.5) continue;
    if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < LAKE_CENTER.radius + 6 && h < LAKE_Y + 1.2) continue;
    if (isInsideBuiltPad(x, z)) continue;

    const desert = getDesertFactor(x, z);
    const mountain = getMountainFactor(x, z);
    const inForest = Math.hypot(x + 15, z + 35) < 115;

    if (desert > 0.48) {
      if (cacti.length < maxCacti && rand() < 0.45) {
        cacti.push({ x, y: h - 0.1, z, scale: 0.8 + rand() * 0.7, rotY: rand() * Math.PI * 2, lean: 0, tint: rand() });
      } else if (rocks.length < maxRocks && rand() < 0.35) {
        rocks.push({ x, y: h - 0.25, z, scale: 1.0 + rand() * 2.2, rotY: rand() * Math.PI * 2, lean: 0, tint: rand() });
      }
      continue;
    }

    if (h > 19 || (mountain > 0.45 && h > 14)) {
      if (h < 52 && pines.length < maxPines && rand() < 0.65) {
        pines.push({ x, y: h - 0.2, z, scale: 0.85 + rand() * 0.75, rotY: rand() * Math.PI * 2, lean: 0, tint: rand() });
      } else if (rocks.length < maxRocks && rand() < 0.55) {
        rocks.push({ x, y: h - 0.3, z, scale: 1.2 + rand() * 2.6, rotY: rand() * Math.PI * 2, lean: 0, tint: rand() });
      }
      continue;
    }

    if (h < 5.2 && palms.length < maxPalms) {
      palms.push({
        x,
        y: h - 0.18,
        z,
        scale: 0.95 + rand() * 0.65,
        rotY: rand() * Math.PI * 2,
        lean: (rand() - 0.5) * 0.26,
        tint: rand(),
      });
      continue;
    }

    if (inForest || (h >= 4.8 && h <= 20)) {
      if (jungle.length < maxJungle && (inForest || rand() < 0.55)) {
        jungle.push({
          x,
          y: h - 0.22,
          z,
          scale: (inForest ? 1.05 : 0.85) + rand() * 0.7,
          rotY: rand() * Math.PI * 2,
          lean: (rand() - 0.5) * 0.1,
          tint: rand(),
        });
      } else if (bushes.length < maxBushes && rand() < 0.65) {
        bushes.push({ x, y: h - 0.1, z, scale: 0.8 + rand() * 0.9, rotY: rand() * Math.PI * 2, lean: 0, tint: rand() });
      }
    }
  }

  return { palms, jungle, pines, cacti, rocks, bushes };
}

export function WorldVegetation() {
  const quality = useGame((s) => s.quality);
  const density = quality === "high" ? 1.0 : quality === "medium" ? 0.78 : 0.5;

  const spots = useMemo(() => scatterVegetation(density), [density]);

  const geos = useMemo(() => {
    const palmTrunk = new THREE.CylinderGeometry(0.14, 0.26, 6.2, 6);
    palmTrunk.translate(0, 3.1, 0);
    const palmCrown = buildPalmFrondCrown();
    const jungleTrunk = new THREE.CylinderGeometry(0.24, 0.38, 5.2, 6);
    jungleTrunk.translate(0, 2.6, 0);
    const jungleCrown = buildJungleCanopy();
    const pineTrunk = new THREE.CylinderGeometry(0.22, 0.32, 3.0, 6);
    pineTrunk.translate(0, 1.5, 0);
    const pineCrown = buildPineCanopy();
    const cactus = buildCactusGeo();
    const rock = new THREE.DodecahedronGeometry(1.0, 0);
    const bush = new THREE.IcosahedronGeometry(1.15, 1);
    bush.scale(1.25, 0.68, 1.25);
    bush.translate(0, 0.55, 0);
    return { palmTrunk, palmCrown, jungleTrunk, jungleCrown, pineTrunk, pineCrown, cactus, rock, bush };
  }, []);

  useEffect(() => {
    return () => {
      geos.palmTrunk.dispose();
      geos.palmCrown.dispose();
      geos.jungleTrunk.dispose();
      geos.jungleCrown.dispose();
      geos.pineTrunk.dispose();
      geos.pineCrown.dispose();
      geos.cactus.dispose();
      geos.rock.dispose();
      geos.bush.dispose();
    };
  }, [geos]);

  const palmTrunkRef = useRef<THREE.InstancedMesh>(null);
  const palmCrownRef = useRef<THREE.InstancedMesh>(null);
  const jungleTrunkRef = useRef<THREE.InstancedMesh>(null);
  const jungleCrownRef = useRef<THREE.InstancedMesh>(null);
  const pineTrunkRef = useRef<THREE.InstancedMesh>(null);
  const pineCrownRef = useRef<THREE.InstancedMesh>(null);
  const cactusRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const top = new THREE.Vector3();
    const color = new THREE.Color();

    // Palms
    spots.palms.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.lean, s.rotY, s.lean * 0.6);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      palmTrunkRef.current?.setMatrixAt(i, dummy.matrix);
      top.set(0, 6.1, 0).applyMatrix4(dummy.matrix);
      dummy.position.copy(top);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.updateMatrix();
      palmCrownRef.current?.setMatrixAt(i, dummy.matrix);
      color.set("#3a7228").lerp(new THREE.Color("#528e34"), s.tint);
      palmCrownRef.current?.setColorAt(i, color);
    });
    if (palmTrunkRef.current) palmTrunkRef.current.instanceMatrix.needsUpdate = true;
    if (palmCrownRef.current) {
      palmCrownRef.current.instanceMatrix.needsUpdate = true;
      if (palmCrownRef.current.instanceColor) palmCrownRef.current.instanceColor.needsUpdate = true;
    }

    // Jungle Trees
    spots.jungle.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.lean, s.rotY, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      jungleTrunkRef.current?.setMatrixAt(i, dummy.matrix);
      jungleCrownRef.current?.setMatrixAt(i, dummy.matrix);
      color.set("#1f4f1f").lerp(new THREE.Color("#3c7a2e"), s.tint);
      jungleCrownRef.current?.setColorAt(i, color);
    });
    if (jungleTrunkRef.current) jungleTrunkRef.current.instanceMatrix.needsUpdate = true;
    if (jungleCrownRef.current) {
      jungleCrownRef.current.instanceMatrix.needsUpdate = true;
      if (jungleCrownRef.current.instanceColor) jungleCrownRef.current.instanceColor.needsUpdate = true;
    }

    // Alpine Pines
    spots.pines.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      pineTrunkRef.current?.setMatrixAt(i, dummy.matrix);
      pineCrownRef.current?.setMatrixAt(i, dummy.matrix);
      color.set("#1d3f2a").lerp(new THREE.Color("#2f5c3a"), s.tint);
      pineCrownRef.current?.setColorAt(i, color);
    });
    if (pineTrunkRef.current) pineTrunkRef.current.instanceMatrix.needsUpdate = true;
    if (pineCrownRef.current) {
      pineCrownRef.current.instanceMatrix.needsUpdate = true;
      if (pineCrownRef.current.instanceColor) pineCrownRef.current.instanceColor.needsUpdate = true;
    }

    // Cacti
    spots.cacti.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      cactusRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (cactusRef.current) cactusRef.current.instanceMatrix.needsUpdate = true;

    // Rocks
    spots.rocks.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.tint * 2, s.rotY, 0);
      dummy.scale.set(s.scale * 1.15, s.scale * 0.72, s.scale);
      dummy.updateMatrix();
      rockRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (rockRef.current) rockRef.current.instanceMatrix.needsUpdate = true;

    // Bushes
    spots.bushes.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      bushRef.current?.setMatrixAt(i, dummy.matrix);
      color.set("#2c5e24").lerp(new THREE.Color("#498232"), s.tint);
      bushRef.current?.setColorAt(i, color);
    });
    if (bushRef.current) {
      bushRef.current.instanceMatrix.needsUpdate = true;
      if (bushRef.current.instanceColor) bushRef.current.instanceColor.needsUpdate = true;
    }
  }, [spots]);

  return (
    <group>
      <instancedMesh
        key={`pt:${spots.palms.length}`}
        ref={palmTrunkRef}
        args={[geos.palmTrunk, undefined, spots.palms.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#6e563c" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        key={`pc:${spots.palms.length}`}
        ref={palmCrownRef}
        args={[geos.palmCrown, undefined, spots.palms.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.85} side={THREE.DoubleSide} />
      </instancedMesh>

      <instancedMesh
        key={`jt:${spots.jungle.length}`}
        ref={jungleTrunkRef}
        args={[geos.jungleTrunk, undefined, spots.jungle.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#59422e" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        key={`jc:${spots.jungle.length}`}
        ref={jungleCrownRef}
        args={[geos.jungleCrown, undefined, spots.jungle.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.88} flatShading />
      </instancedMesh>

      <instancedMesh
        key={`at:${spots.pines.length}`}
        ref={pineTrunkRef}
        args={[geos.pineTrunk, undefined, spots.pines.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#4e3b2a" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        key={`ac:${spots.pines.length}`}
        ref={pineCrownRef}
        args={[geos.pineCrown, undefined, spots.pines.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.9} flatShading />
      </instancedMesh>

      <instancedMesh
        key={`ca:${spots.cacti.length}`}
        ref={cactusRef}
        args={[geos.cactus, undefined, spots.cacti.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#4d7c3f" roughness={0.85} flatShading />
      </instancedMesh>

      <instancedMesh
        key={`rk:${spots.rocks.length}`}
        ref={rockRef}
        args={[geos.rock, undefined, spots.rocks.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial color="#78716c" roughness={0.94} flatShading />
      </instancedMesh>

      <instancedMesh
        key={`bu:${spots.bushes.length}`}
        ref={bushRef}
        args={[geos.bush, undefined, spots.bushes.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.92} flatShading />
      </instancedMesh>
    </group>
  );
}
