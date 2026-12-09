import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import { BASE, seededRandom } from "./terrain";
import { ISLAND_ORIGIN } from "./world";

const CLOUD_SPAN = 520;

export function Clouds({ puff }: { puff: THREE.Texture }) {
  const group = useRef<THREE.Group>(null);
  const clouds = useMemo(() => {
    const rand = seededRandom(42);
    return Array.from({ length: 14 }, (_, i) => ({
      id: i,
      x: (rand() - 0.5) * 2 * CLOUD_SPAN,
      y: 70 + rand() * 90,
      z: -260 - rand() * 380,
      w: 190 + rand() * 200,
      opacity: 0.45 + rand() * 0.4,
    }));
  }, []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    for (const cloud of group.current?.children ?? []) {
      cloud.position.x += dt * 2.2;
      if (cloud.position.x > CLOUD_SPAN) cloud.position.x = -CLOUD_SPAN;
    }
  });
  return (
    <group ref={group}>
      {clouds.map((c) => (
        <sprite key={c.id} position={[c.x, c.y, c.z]} scale={[c.w, c.w * 0.42, 1]}>
          <spriteMaterial
            map={puff}
            color="#ffd9b8"
            opacity={c.opacity}
            transparent
            depthWrite={false}
            fog={false}
          />
        </sprite>
      ))}
    </group>
  );
}

const SMOKE_PUFFS = 9;
const SMOKE_HEIGHT = 46;

export function Smoke({ puff }: { puff: THREE.Texture }) {
  const group = useRef<THREE.Group>(null);
  const ids = useMemo(() => Array.from({ length: SMOKE_PUFFS }, (_, i) => i), []);
  useFrame(({ clock }) => {
    const puffs = group.current?.children ?? [];
    puffs.forEach((child, i) => {
      if (!(child instanceof THREE.Sprite)) return;
      const t = (clock.elapsedTime * 0.045 + i / SMOKE_PUFFS) % 1;
      child.position.set(t * 22 + Math.sin(i * 2.1) * 2, t * SMOKE_HEIGHT, Math.cos(i * 1.7) * 2);
      const size = 7 + t * 30;
      child.scale.set(size, size * 0.8, 1);
      child.material.opacity = Math.sin(t * Math.PI) * 0.55;
    });
  });
  return (
    <group
      ref={group}
      position={[ISLAND_ORIGIN.x + BASE.x + 24, ISLAND_ORIGIN.y + 5, ISLAND_ORIGIN.z + BASE.z - 16]}
    >
      {ids.map((id) => (
        <sprite key={id}>
          <spriteMaterial map={puff} color="#2c2724" transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

/** Built from simple shapes: it only ever appears as a distant silhouette. */
export function Helicopter() {
  const body = useRef<THREE.Group>(null);
  const rotor = useRef<THREE.Mesh>(null);
  const tailRotor = useRef<THREE.Mesh>(null);
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const a = clock.elapsedTime * 0.09;
    if (body.current) {
      body.current.position.set(Math.sin(a) * 120, 44 + Math.sin(a * 2.3) * 5, -150 + Math.cos(a) * 70);
      body.current.rotation.set(0, a + Math.PI / 2, -0.22);
    }
    if (rotor.current) rotor.current.rotation.y += dt * 28;
    if (tailRotor.current) tailRotor.current.rotation.x += dt * 34;
  });
  return (
    <group ref={body} scale={1.6}>
      <mesh scale={[1, 0.85, 1.9]}>
        <sphereGeometry args={[1.3, 12, 10]} />
        <meshStandardMaterial color="#2b3126" roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.25, -3.6]}>
        <boxGeometry args={[0.35, 0.45, 4.4]} />
        <meshStandardMaterial color="#2b3126" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.9, -5.6]}>
        <boxGeometry args={[0.12, 1.5, 0.7]} />
        <meshStandardMaterial color="#23281f" />
      </mesh>
      <mesh ref={rotor} position={[0, 1.35, 0]}>
        <boxGeometry args={[9, 0.06, 0.34]} />
        <meshStandardMaterial color="#15171a" />
      </mesh>
      <mesh ref={tailRotor} position={[0.25, 0.9, -5.6]}>
        <boxGeometry args={[0.05, 1.6, 0.14]} />
        <meshStandardMaterial color="#15171a" />
      </mesh>
      <mesh position={[0, -1.35, 0.2]}>
        <boxGeometry args={[1.9, 0.1, 3.2]} />
        <meshStandardMaterial color="#15171a" />
      </mesh>
    </group>
  );
}

const EMBERS = 180;

export function Embers({ dot }: { dot: THREE.Texture }) {
  const points = useRef<THREE.Points>(null);
  const { positions, speeds } = useMemo(() => {
    const rand = seededRandom(99);
    const positions = new Float32Array(EMBERS * 3);
    const speeds = new Float32Array(EMBERS);
    for (let i = 0; i < EMBERS; i++) {
      positions[i * 3] = (rand() - 0.5) * 18;
      positions[i * 3 + 1] = rand() * 7;
      positions[i * 3 + 2] = (rand() - 0.6) * 12;
      speeds[i] = 0.08 + rand() * 0.25;
    }
    return { positions, speeds };
  }, []);
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const attr = points.current?.geometry.getAttribute("position");
    if (!attr) return;
    for (let i = 0; i < EMBERS; i++) {
      const speed = speeds[i] ?? 0.1;
      let y = attr.getY(i) + speed * dt;
      if (y > 7) y = 0;
      attr.setY(i, y);
      attr.setX(i, attr.getX(i) + Math.sin(clock.elapsedTime * 0.6 + i) * 0.12 * dt);
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#ffb061"
        map={dot}
        size={0.09}
        sizeAttenuation
        transparent
        opacity={0.8}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
