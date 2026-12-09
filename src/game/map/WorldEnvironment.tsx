import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { seededRandom } from "../scene/terrain";
import { LAKE_CENTER, LAKE_Y, RIVER_POINTS, WATER_Y } from "./mapData";

export const ISLAND_SUN_DIR = new THREE.Vector3(0.55, 0.62, -0.56).normalize();

export const DAY_PALETTE = {
  horizon: "#c8e3f4",
  mid: "#5aa5e2",
  zenith: "#1c5da6",
  sun: "#fff2cc",
  fog: "#b9d9ec",
  seaDeep: "#0b4b7a",
  seaShallow: "#1fa3b8",
  seaSky: "#8cc7ee",
};

const DAY_SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const DAY_SKY_FRAG = /* glsl */ `
uniform vec3 uHorizon;
uniform vec3 uMid;
uniform vec3 uZenith;
uniform vec3 uSun;
uniform vec3 uSunDir;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
  col = mix(col, uZenith, smoothstep(0.18, 0.82, h));
  float s = max(dot(dir, uSunDir), 0.0);
  col += uSun * (pow(s, 600.0) * 3.8 + pow(s, 48.0) * 0.45 + pow(s, 7.0) * 0.18);
  col = mix(col, uHorizon * 0.85, smoothstep(0.0, -0.2, h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const TROPICAL_SEA_VERT = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;
varying float vWave;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float wave = sin(w.x * 0.09 + uTime * 1.4) * 0.16 + cos(w.z * 0.11 + uTime * 1.15) * 0.14;
  w.y += wave;
  vWorld = w.xyz;
  vWave = wave;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const TROPICAL_SEA_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSky;
uniform vec3 uFog;
uniform vec3 uSun;
uniform vec3 uSunDir;
varying vec3 vWorld;
varying float vWave;
void main() {
  vec2 p = vWorld.xz;
  float t = uTime;
  float dist = length(cameraPosition - vWorld);
  float calm = 1.0 / (1.0 + dist * 0.008);
  float dx = cos(p.x * 0.42 + t * 1.35) * 0.09 + cos((p.x + p.y) * 0.22 + t * 0.9) * 0.08 + cos(p.x * 1.3 - t * 1.9) * 0.04;
  float dz = cos(p.y * 0.48 + t * 1.15) * 0.09 + cos((p.x - p.y) * 0.24 + t * 0.8) * 0.08 + cos(p.y * 1.5 + t * 1.5) * 0.04;
  vec3 n = normalize(vec3(-dx * calm, 1.0, -dz * calm));
  vec3 v = normalize(cameraPosition - vWorld);

  float islandR = length(p / vec2(395.0, 380.0));
  float shallowMix = 1.0 - smoothstep(0.68, 1.06, islandR);
  vec3 baseWater = mix(uDeep, uShallow, shallowMix);

  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.2);
  vec3 col = mix(baseWater, uSky, clamp(fres, 0.0, 1.0) * 0.65);

  // Subtle animated whitecap foam near shoreline & wave crests
  float shoreBand = smoothstep(0.95, 0.8, islandR) * smoothstep(0.55, 0.78, islandR);
  float foam = smoothstep(0.16, 0.28, vWave + sin(p.x * 0.55 + p.y * 0.4 + t * 2.2) * 0.08) * shoreBand;
  col = mix(col, vec3(0.94, 0.98, 1.0), foam * 0.55);

  vec3 r = reflect(-uSunDir, n);
  float spec = pow(max(dot(r, v), 0.0), 110.0);
  col += uSun * spec * 1.35;

  float fogFactor = 1.0 - exp(-dist * dist * 0.0000018);
  col = mix(col, uFog, clamp(fogFactor, 0.0, 1.0));
  gl_FragColor = vec4(col, 0.96);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function TropicalSkyDome() {
  const uniforms = useMemo(
    () => ({
      uHorizon: { value: new THREE.Color(DAY_PALETTE.horizon) },
      uMid: { value: new THREE.Color(DAY_PALETTE.mid) },
      uZenith: { value: new THREE.Color(DAY_PALETTE.zenith) },
      uSun: { value: new THREE.Color(DAY_PALETTE.sun) },
      uSunDir: { value: ISLAND_SUN_DIR },
    }),
    [],
  );
  return (
    <mesh frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1800, 32, 16]} />
      <shaderMaterial
        vertexShader={DAY_SKY_VERT}
        fragmentShader={DAY_SKY_FRAG}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  );
}

export function TropicalOcean() {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(DAY_PALETTE.seaDeep) },
      uShallow: { value: new THREE.Color(DAY_PALETTE.seaShallow) },
      uSky: { value: new THREE.Color(DAY_PALETTE.seaSky) },
      uFog: { value: new THREE.Color(DAY_PALETTE.fog) },
      uSun: { value: new THREE.Color(DAY_PALETTE.sun) },
      uSunDir: { value: ISLAND_SUN_DIR },
    }),
    [],
  );
  useFrame(({ clock }) => {
    const t = matRef.current?.uniforms["uTime"];
    if (t) t.value = clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={WATER_Y}>
      <planeGeometry args={[3200, 3200, 96, 96]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={TROPICAL_SEA_VERT}
        fragmentShader={TROPICAL_SEA_FRAG}
        uniforms={uniforms}
        transparent
        fog={false}
      />
    </mesh>
  );
}

/** Emerald Lake and winding tropical river water surface. */
export function RiverAndLake() {
  const riverGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      RIVER_POINTS.map(([x, z], i) => {
        const y = i >= RIVER_POINTS.length - 2 ? WATER_Y + 0.35 : LAKE_Y;
        return new THREE.Vector3(x, y, z);
      }),
    );
    const segments = 64;
    const width = 17;
    const positions: number[] = [];
    const indices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const right = new THREE.Vector3();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pt = curve.getPoint(t);
      curve.getTangent(t, tangent).normalize();
      right.crossVectors(tangent, up).normalize();
      const halfW = width * (0.65 + t * 0.45);
      positions.push(
        pt.x - right.x * halfW,
        pt.y,
        pt.z - right.z * halfW,
        pt.x + right.x * halfW,
        pt.y,
        pt.z + right.z * halfW,
      );
      if (i < segments) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => riverGeo.dispose();
  }, [riverGeo]);

  return (
    <group>
      {/* Emerald Lake */}
      <mesh rotation-x={-Math.PI / 2} position={[LAKE_CENTER.x, LAKE_Y, LAKE_CENTER.z]}>
        <circleGeometry args={[LAKE_CENTER.radius + 7, 36]} />
        <meshStandardMaterial
          color="#249eb0"
          roughness={0.14}
          metalness={0.22}
          transparent
          opacity={0.86}
        />
      </mesh>
      {/* Winding River Channel */}
      <mesh geometry={riverGeo}>
        <meshStandardMaterial
          color="#25a2b4"
          roughness={0.16}
          metalness={0.2}
          transparent
          opacity={0.84}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

/** Volumetric-style drifting 3D tropical clouds across the sky. */
export function DynamicClouds() {
  const groupRef = useRef<THREE.Group>(null);
  const clouds = useMemo(() => {
    const rand = seededRandom(77);
    return Array.from({ length: 24 }, (_, i) => ({
      id: i,
      x: (rand() - 0.5) * 1400,
      y: 125 + rand() * 75,
      z: (rand() - 0.5) * 1400,
      scale: 12 + rand() * 18,
      speed: 1.8 + rand() * 2.2,
    }));
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const children = groupRef.current?.children;
    if (!children) return;
    for (let i = 0; i < children.length; i++) {
      const mesh = children[i];
      const info = clouds[i];
      if (!mesh || !info) continue;
      mesh.position.x += info.speed * dt;
      if (mesh.position.x > 740) mesh.position.x = -740;
    }
  });

  return (
    <group ref={groupRef}>
      {clouds.map((c) => (
        <group key={c.id} position={[c.x, c.y, c.z]} scale={c.scale}>
          <mesh position={[0, 0, 0]} scale={[2.2, 0.72, 1.3]}>
            <dodecahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color="#f6fbff" roughness={0.95} metalness={0} flatShading />
          </mesh>
          <mesh position={[-1.4, -0.15, 0.25]} scale={[1.45, 0.55, 1.05]}>
            <dodecahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color="#eef6fc" roughness={0.95} metalness={0} flatShading />
          </mesh>
          <mesh position={[1.45, -0.18, -0.2]} scale={[1.55, 0.58, 1.1]}>
            <dodecahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color="#eef6fc" roughness={0.95} metalness={0} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

type BirdSpec = {
  centerX: number;
  centerZ: number;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  flapSpeed: number;
};

/** Flocks of animated tropical birds soaring and flapping across the island sky. */
export function SkyBirds() {
  const flockRef = useRef<THREE.Group>(null);

  const birds = useMemo<BirdSpec[]>(() => {
    const rand = seededRandom(314);
    const hubs: readonly [number, number, number][] = [
      [-60, 220, 42], // Coastal Village bay
      [-20, -40, 56], // Green Forest canopy
      [15, -220, 92], // Sky Mountain peak
      [190, 175, 48], // Harbor docks
    ];
    const list: BirdSpec[] = [];
    for (const [hx, hz, hh] of hubs) {
      for (let i = 0; i < 8; i++) {
        list.push({
          centerX: hx + (rand() - 0.5) * 45,
          centerZ: hz + (rand() - 0.5) * 45,
          radius: 26 + rand() * 38,
          height: hh + (rand() - 0.5) * 14,
          speed: 0.22 + rand() * 0.14,
          phase: rand() * Math.PI * 2,
          flapSpeed: 5.5 + rand() * 2.5,
        });
      }
    }
    return list;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const children = flockRef.current?.children;
    if (!children) return;
    for (let i = 0; i < children.length; i++) {
      const bird = children[i];
      const spec = birds[i];
      if (!bird || !spec) continue;
      const a = t * spec.speed + spec.phase;
      const x = spec.centerX + Math.cos(a) * spec.radius;
      const z = spec.centerZ + Math.sin(a) * spec.radius;
      const y = spec.height + Math.sin(t * 0.9 + spec.phase) * 2.6;
      bird.position.set(x, y, z);
      bird.rotation.y = -a;
      const flap = Math.sin(t * spec.flapSpeed + spec.phase) * 0.65;
      const leftWing = bird.children[1];
      const rightWing = bird.children[2];
      if (leftWing) leftWing.rotation.z = flap;
      if (rightWing) rightWing.rotation.z = -flap;
    }
  });

  return (
    <group ref={flockRef}>
      {birds.map((b, idx) => (
        <group key={`${b.centerX}:${idx}`} scale={1.15}>
          <mesh>
            <boxGeometry args={[0.22, 0.14, 0.72]} />
            <meshStandardMaterial color="#f5f7fa" roughness={0.8} />
          </mesh>
          <mesh position={[-0.45, 0.04, 0]}>
            <boxGeometry args={[0.85, 0.05, 0.28]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
          </mesh>
          <mesh position={[0.45, 0.04, 0]}>
            <boxGeometry args={[0.85, 0.05, 0.28]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
