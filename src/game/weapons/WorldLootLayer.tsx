import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

import { playerRuntime } from "../map/playerState";
import { useInventory } from "./inventoryStore";
import { isWeaponId, type WorldLootItem } from "./weaponData";
import { WeaponModel3D } from "./WeaponModels";

const PICKUP_RANGE = 4.6;
const VISIBLE_LOOT_DIST_SQ = 140 * 140;

function LootMesh({ item }: { item: WorldLootItem }) {
  const spinRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const rootRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const dx = item.x - playerRuntime.x;
    const dz = item.z - playerRuntime.z;
    const distSq = dx * dx + dz * dz;
    const visible = distSq < VISIBLE_LOOT_DIST_SQ;

    if (rootRef.current) {
      rootRef.current.visible = visible;
    }
    if (!visible) return;

    const t = clock.elapsedTime;
    if (spinRef.current && item.kind !== "crate") {
      spinRef.current.rotation.y = t * 1.45 + item.x * 0.1;
      spinRef.current.position.y = 0.56 + Math.sin(t * 2.6 + item.z * 0.2) * 0.1;
    }
    if (ringRef.current) {
      const pulse = 1 + Math.sin(t * 3.4 + item.x) * 0.14;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  const isCrate = item.kind === "crate";
  const isOpened = Boolean(item.opened);

  return (
    <group ref={rootRef} position={[item.x, item.y, item.z]}>
      {/* Glowing ground pickup beacon ring */}
      {!isOpened ? (
        <mesh ref={ringRef} position={[0, 0.08, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[isCrate ? 0.95 : 0.45, isCrate ? 1.2 : 0.62, 16]} />
          <meshBasicMaterial color={item.color} transparent opacity={0.72} side={THREE.DoubleSide} />
        </mesh>
      ) : null}

      {/* Subtle vertical light shaft for uncollected items */}
      {!isOpened ? (
        <mesh position={[0, isCrate ? 1.1 : 0.85, 0]}>
          <cylinderGeometry args={[0.04, 0.18, isCrate ? 1.8 : 1.3, 8, 1, true]} />
          <meshBasicMaterial color={item.color} transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ) : null}

      {isCrate ? (
        /* Tactical Loot Container / Supply Crate */
        <group position={[0, 0.42, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.45, 0.82, 0.95]} />
            <meshStandardMaterial color="#3c4637" roughness={0.62} metalness={0.35} flatShading />
          </mesh>
          <mesh position={[0, 0.43, isOpened ? -0.34 : 0]} rotation-x={isOpened ? -1.15 : 0} castShadow>
            <boxGeometry args={[1.5, 0.14, 0.98]} />
            <meshStandardMaterial color={isOpened ? "#262d24" : "#d97706"} roughness={0.48} metalness={0.42} flatShading />
          </mesh>
          {!isOpened ? (
            <mesh position={[0, 0.12, 0.49]}>
              <boxGeometry args={[0.32, 0.14, 0.04]} />
              <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.6} />
            </mesh>
          ) : null}
        </group>
      ) : (
        <group ref={spinRef} position={[0, 0.56, 0]}>
          {item.kind === "weapon" && isWeaponId(item.itemId) ? (
            <group scale={1.15} rotation-z={0.18}>
              <WeaponModel3D weaponId={item.itemId} />
            </group>
          ) : item.kind === "ammo" ? (
            <group>
              <mesh castShadow>
                <boxGeometry args={[0.42, 0.28, 0.28]} />
                <meshStandardMaterial color="#27313d" roughness={0.55} metalness={0.45} flatShading />
              </mesh>
              <mesh position={[0, 0.04, 0]}>
                <boxGeometry args={[0.45, 0.08, 0.31]} />
                <meshStandardMaterial color={item.color} emissive={item.color} emissiveIntensity={0.35} />
              </mesh>
            </group>
          ) : item.kind === "healing" ? (
            <group>
              <mesh castShadow>
                <boxGeometry args={[0.44, 0.34, 0.24]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.45} metalness={0.15} flatShading />
              </mesh>
              <mesh position={[0, 0, 0.126]}>
                <boxGeometry args={[0.2, 0.07, 0.02]} />
                <meshStandardMaterial color={item.color} emissive={item.color} emissiveIntensity={0.5} />
              </mesh>
              <mesh position={[0, 0, 0.126]}>
                <boxGeometry args={[0.07, 0.2, 0.02]} />
                <meshStandardMaterial color={item.color} emissive={item.color} emissiveIntensity={0.5} />
              </mesh>
            </group>
          ) : (
            /* Equipment: Helmet / Vest / Backpack silhouette */
            <group>
              <mesh castShadow>
                <dodecahedronGeometry args={[0.28, 0]} />
                <meshStandardMaterial color={item.color} roughness={0.4} metalness={0.45} flatShading />
              </mesh>
              <mesh position={[0, -0.14, 0]}>
                <cylinderGeometry args={[0.24, 0.28, 0.14, 6]} />
                <meshStandardMaterial color="#1e293b" roughness={0.55} metalness={0.4} flatShading />
              </mesh>
            </group>
          )}
        </group>
      )}
    </group>
  );
}

/** Renders all collectible loot on the 3D island and tracks the nearest pickup item efficiently. */
export function WorldLootLayer() {
  const lootItems = useInventory((s) => s.lootItems);
  const scanTimerRef = useRef(0);

  useFrame((_, rawDelta) => {
    scanTimerRef.current += Math.min(rawDelta, 0.05);
    if (scanTimerRef.current < 0.12) return;
    scanTimerRef.current = 0;

    const state = useInventory.getState();
    let bestId: string | null = null;
    let bestDistSq = PICKUP_RANGE * PICKUP_RANGE;

    for (const item of state.lootItems) {
      if (item.kind === "crate" && item.opened) continue;
      const dx = item.x - playerRuntime.x;
      const dz = item.z - playerRuntime.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestId = item.id;
      }
    }

    if (bestId !== state.nearbyLootId) {
      state.setNearbyLootId(bestId);
    }
  });

  return (
    <group name="world-loot">
      {lootItems.map((item) => (
        <LootMesh key={item.id} item={item} />
      ))}
    </group>
  );
}
