import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { registerBoxCollider, registerFloorSlab, registerHollowBuilding } from "../mapCollision";
import { getIslandHeight } from "../mapTerrain";
import { DetailLod, WalkableStructure, Watchtower } from "./shared";

// ---------------------------------------------------------------------------
// 5. MILITARY BASE (205, -145, padY = 11.5)
// 6. SKY MOUNTAIN (5, -245, summit ~64m)
// 7. HARBOR (205, 185, padY = 2.2)
// 8. POWER PLANT (220, 10, padY = 8.0)
// ---------------------------------------------------------------------------

const HARBOR_CONTAINERS = [
  { x: 186, z: 162, w: 3.2, h: 3.0, d: 8.5, color: "#dc2626" },
  { x: 190.5, z: 162, w: 3.2, h: 3.0, d: 8.5, color: "#2563eb" },
  { x: 188, z: 162, w: 3.2, h: 3.0, d: 8.5, color: "#f59e0b", stackY: 3.0 },
  { x: 204, z: 158, w: 8.5, h: 3.0, d: 3.2, color: "#0d9488" },
  { x: 204, z: 162.5, w: 8.5, h: 3.0, d: 3.2, color: "#ea580c" },
  { x: 222, z: 186, w: 3.2, h: 3.0, d: 8.5, color: "#1d4ed8" },
  { x: 226.5, z: 186, w: 3.2, h: 3.0, d: 8.5, color: "#b91c1c" },
] as const;

export function registerEastLocationColliders() {
  // Military Base: 2 walk-through hangars + command HQ + barracks + perimeter wall segments
  const milY = 11.5;
  registerHollowBuilding(186, milY, -158, 18, 8.2, 22, 0.7, 9.5, "through-z");
  registerHollowBuilding(218, milY, -158, 18, 8.2, 22, 0.7, 9.5, "through-z");
  registerHollowBuilding(202, milY, -124, 14, 5.8, 10, 0.6, 3.6, "north");
  registerBoxCollider(232, milY + 4.5, -132, 12, 9, 12);

  // Sky Mountain: summit shelter bunker + tower base
  const mtnY = getIslandHeight(5, -245);
  registerHollowBuilding(13, mtnY - 0.5, -242, 9, 4.4, 8, 0.55, 2.8, "west");
  registerBoxCollider(-4, mtnY + 2, -248, 2.2, 4, 2.2);

  // Harbor: concrete pier floor + port warehouse (walkable) + containers
  const harbY = 2.2;
  registerFloorSlab(225, 191, 74, 42, 2.25);
  registerHollowBuilding(182, harbY, 184, 18, 7.6, 20, 0.65, 7.5, "through-z");
  for (const c of HARBOR_CONTAINERS) {
    const sy = "stackY" in c ? c.stackY : 0;
    registerBoxCollider(c.x, harbY + sy + c.h * 0.5, c.z, c.w, c.h, c.d);
  }

  // Power Plant: 2 giant cooling towers + walkable turbine hall + substation
  const powY = 8.0;
  registerBoxCollider(238, powY + 16, -6, 20, 32, 20);
  registerBoxCollider(238, powY + 16, 24, 20, 32, 20);
  registerHollowBuilding(204, powY, 10, 22, 10.5, 28, 0.75, 8.5, "through-z");
  registerBoxCollider(184, powY + 3, 28, 10, 6, 8);
}

export function MilitaryBase() {
  const y = 11.5;
  const radarRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (radarRef.current) radarRef.current.rotation.y += Math.min(delta, 0.05) * 0.9;
  });

  return (
    <group>
      {/* Twin Walk-Through Aircraft Hangars */}
      {([186, 218] as const).map((hx) => (
        <group key={hx}>
          <WalkableStructure
            x={hx}
            y={y}
            z={-158}
            w={18}
            h={7.6}
            d={22}
            wallThick={0.7}
            doorWidth={9.5}
            doorHeight={6.0}
            doorSide="through-z"
            wallColor="#5e6653"
            roofColor="#3f4539"
            floorColor="#4b4e50"
            trimColor="#2a2e28"
          >
            {/* Interior supply crates */}
            <mesh position={[-6.4, 0.85, -3]} castShadow>
              <boxGeometry args={[2.2, 1.5, 3.6]} />
              <meshStandardMaterial color="#4a523c" roughness={0.85} />
            </mesh>
            <mesh position={[6.4, 0.85, 4]} castShadow>
              <boxGeometry args={[2.2, 1.5, 3.6]} />
              <meshStandardMaterial color="#656d54" roughness={0.85} />
            </mesh>
          </WalkableStructure>
          {/* Arched hangar roof shell */}
          <mesh position={[hx, y + 8.0, -158]} rotation-x={Math.PI / 2} scale={[1, 1, 0.36]} castShadow>
            <cylinderGeometry args={[9.2, 9.2, 22.4, 12, 1, false, -Math.PI * 0.5, Math.PI]} />
            <meshStandardMaterial color="#464d40" roughness={0.78} metalness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Walkable Barracks Block */}
      <WalkableStructure
        x={202}
        y={y}
        z={-124}
        w={14}
        h={5.8}
        d={10}
        doorWidth={3.6}
        doorHeight={3.2}
        doorSide="north"
        wallColor="#68705c"
        roofColor="#3d4238"
        floorColor="#525558"
        trimColor="#262924"
      />

      {/* Command HQ with Spinning Radar Dish */}
      <group position={[232, y, -132]}>
        <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[12, 9, 12]} />
          <meshStandardMaterial color="#58604f" roughness={0.85} />
        </mesh>
        <mesh position={[0, 7.2, 6.1]}>
          <boxGeometry args={[9.5, 1.8, 0.2]} />
          <meshStandardMaterial color="#1e293b" emissive="#f59e0b" emissiveIntensity={0.22} roughness={0.2} />
        </mesh>
        <mesh position={[0, 10.6, 0]} castShadow>
          <cylinderGeometry args={[0.5, 0.7, 3.2, 8]} />
          <meshStandardMaterial color="#333832" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh ref={radarRef} position={[0, 12.6, 0]} rotation-x={0.35} castShadow>
          <cylinderGeometry args={[3.2, 0.6, 1.0, 14]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.5} metalness={0.45} />
        </mesh>
      </group>

      {/* Corner Military Guard Watchtowers */}
      <Watchtower x={164} y={y} z={-172} height={11} frameColor="#3e4439" cabColor="#565e4e" roofColor="#2b3028" />
      <Watchtower x={242} y={y} z={-172} height={11} frameColor="#3e4439" cabColor="#565e4e" roofColor="#2b3028" />
      <Watchtower x={164} y={y} z={-114} height={11} frameColor="#3e4439" cabColor="#565e4e" roofColor="#2b3028" />

      {/* Parked Tactical Helicopter on Helipad (Distance LOD) */}
      <DetailLod x={205} z={-145} maxDist={260}>
        <group position={[180, y + 0.1, -126]}>
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <circleGeometry args={[7.2, 24]} />
            <meshStandardMaterial color="#374151" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.05, 0]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[5.8, 6.5, 24]} />
            <meshStandardMaterial color="#eab308" roughness={0.8} />
          </mesh>
          {/* Parked helicopter body */}
          <group position={[0, 1.7, 0]} rotation-y={0.6}>
            <mesh scale={[1.1, 0.9, 2.2]} castShadow>
              <sphereGeometry args={[1.4, 12, 10]} />
              <meshStandardMaterial color="#36402e" roughness={0.65} metalness={0.35} />
            </mesh>
            <mesh position={[0, 0.3, -4.2]} castShadow>
              <boxGeometry args={[0.45, 0.55, 5.0]} />
              <meshStandardMaterial color="#36402e" roughness={0.65} />
            </mesh>
            <mesh position={[0, 1.5, 0]} castShadow>
              <boxGeometry args={[10.5, 0.09, 0.42]} />
              <meshStandardMaterial color="#1f2421" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.5, 0]} rotation-y={Math.PI / 2} castShadow>
              <boxGeometry args={[10.5, 0.09, 0.42]} />
              <meshStandardMaterial color="#1f2421" roughness={0.5} />
            </mesh>
          </group>
        </group>
      </DetailLod>
    </group>
  );
}

export function SkyMountainSummit() {
  const y = getIslandHeight(5, -245);
  return (
    <group>
      {/* Summit Lookout Watchtower */}
      <Watchtower x={-4} y={y - 0.5} z={-248} height={12} frameColor="#64748b" cabColor="#475569" roofColor="#b91c1c" />

      {/* Tall Red-and-White Alpine Radio Mast */}
      <group position={[4, y - 0.5, -254]}>
        <mesh position={[0, 13, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.95, 26, 8]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.5} metalness={0.55} />
        </mesh>
        <mesh position={[0, 18, 0]}>
          <cylinderGeometry args={[0.48, 0.62, 5, 8]} />
          <meshStandardMaterial color="#dc2626" roughness={0.55} />
        </mesh>
        <mesh position={[0, 26.5, 0]}>
          <sphereGeometry args={[0.65, 10, 10]} />
          <meshStandardMaterial color="#ff4d4d" emissive="#ef4444" emissiveIntensity={1.6} />
        </mesh>
      </group>

      {/* Accessible Mountain Shelter Bunker */}
      <WalkableStructure
        x={13}
        y={y - 0.5}
        z={-242}
        w={9}
        h={4.4}
        d={8}
        doorWidth={2.8}
        doorHeight={2.8}
        doorSide="west"
        wallColor="#78716c"
        roofColor="#44403c"
        floorColor="#57534e"
        trimColor="#f97316"
      >
        <mesh position={[2.2, 0.8, 0]} castShadow>
          <boxGeometry args={[1.4, 1.4, 3.6]} />
          <meshStandardMaterial color="#334155" roughness={0.6} />
        </mesh>
      </WalkableStructure>
    </group>
  );
}

export function HarborPort() {
  const y = 2.2;
  return (
    <group>
      {/* Concrete Port Quay extending into deep ocean */}
      <mesh position={[225, 0.25, 191]} receiveShadow castShadow>
        <boxGeometry args={[74, 4.0, 42]} />
        <meshStandardMaterial color="#6b7280" roughness={0.92} />
      </mesh>
      {/* Yellow safety edge strip along dock */}
      <mesh position={[225, 2.28, 211.4]}>
        <boxGeometry args={[74, 0.08, 1.0]} />
        <meshStandardMaterial color="#eab308" roughness={0.7} />
      </mesh>

      {/* Accessible Port Warehouse */}
      <WalkableStructure
        x={182}
        y={y}
        z={184}
        w={18}
        h={7.6}
        d={20}
        wallThick={0.65}
        doorWidth={7.5}
        doorHeight={5.4}
        doorSide="through-z"
        wallColor="#64748b"
        roofColor="#334155"
        floorColor="#475569"
        trimColor="#f59e0b"
      />

      {/* Multi-color Shipping Containers */}
      {HARBOR_CONTAINERS.map((c, idx) => {
        const sy = "stackY" in c ? c.stackY : 0;
        return (
          <mesh
            key={`${c.x}:${c.z}:${idx}`}
            position={[c.x, y + sy + c.h * 0.5, c.z]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[c.w, c.h, c.d]} />
            <meshStandardMaterial color={c.color} roughness={0.72} metalness={0.28} />
          </mesh>
        );
      })}

      {/* Twin Yellow Port Gantry Cranes */}
      {([210, 242] as const).map((cx) => (
        <group key={cx} position={[cx, y, 204]}>
          {([-4.5, 4.5] as const).map((lx) =>
            ([-3.2, 3.2] as const).map((lz) => (
              <mesh key={`${lx}:${lz}`} position={[lx, 11, lz]} castShadow>
                <boxGeometry args={[0.9, 22, 0.9]} />
                <meshStandardMaterial color="#eab308" roughness={0.55} metalness={0.45} />
              </mesh>
            )),
          )}
          {/* Horizontal boom reaching over cargo freighter */}
          <mesh position={[0, 22, 8]} castShadow>
            <boxGeometry args={[10.5, 1.8, 34]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.55} metalness={0.45} />
          </mesh>
          <mesh position={[0, 20.2, 14]}>
            <boxGeometry args={[3.4, 2.2, 3.4]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Moored Cargo Freighter Ship floating alongside pier */}
      <group position={[232, 0.6, 232]} rotation-y={0.05}>
        {/* Lower red anti-fouling hull */}
        <mesh position={[0, -0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[56, 3.6, 15]} />
          <meshStandardMaterial color="#991b1b" roughness={0.75} />
        </mesh>
        {/* Upper dark steel hull */}
        <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[58, 4.2, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.68} metalness={0.35} />
        </mesh>
        {/* Bow prow */}
        <mesh position={[32, 2.2, 0]} rotation-z={-0.15} rotation-y={Math.PI / 4} castShadow>
          <boxGeometry args={[10.5, 6.8, 10.5]} />
          <meshStandardMaterial color="#1e293b" roughness={0.68} metalness={0.35} />
        </mesh>
        {/* White bridge superstructure at stern */}
        <mesh position={[-20, 9.5, 0]} castShadow>
          <boxGeometry args={[11, 9.5, 13]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.72} />
        </mesh>
        <mesh position={[-18, 12.2, 0]}>
          <boxGeometry args={[8.5, 1.8, 13.6]} />
          <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.8} />
        </mesh>
        {/* Ship smokestack */}
        <mesh position={[-23, 15.8, 0]} castShadow>
          <cylinderGeometry args={[1.4, 1.8, 5.2, 10]} />
          <meshStandardMaterial color="#ea580c" roughness={0.65} />
        </mesh>
        {/* Stacked containers on cargo deck */}
        <DetailLod x={232} z={232} maxDist={340}>
          {([-6, 4, 14] as const).map((sx, i) => (
            <group key={sx} position={[sx, 6.8, 0]}>
              <mesh position={[0, 0, -3.5]} castShadow>
                <boxGeometry args={[8.2, 3.2, 5.2]} />
                <meshStandardMaterial color={i === 1 ? "#2563eb" : "#dc2626"} roughness={0.7} />
              </mesh>
              <mesh position={[0, 0, 3.5]} castShadow>
                <boxGeometry args={[8.2, 3.2, 5.2]} />
                <meshStandardMaterial color={i === 0 ? "#0d9488" : "#f59e0b"} roughness={0.7} />
              </mesh>
              <mesh position={[0, 3.2, 0]} castShadow>
                <boxGeometry args={[8.2, 3.2, 6.2]} />
                <meshStandardMaterial color={i === 2 ? "#1d4ed8" : "#ea580c"} roughness={0.7} />
              </mesh>
            </group>
          ))}
        </DetailLod>
      </group>
    </group>
  );
}

export function PowerPlant() {
  const y = 8.0;

  const coolingTowerGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(10.8, 0),
      new THREE.Vector2(8.8, 8),
      new THREE.Vector2(7.0, 17),
      new THREE.Vector2(6.6, 24),
      new THREE.Vector2(7.6, 32),
      new THREE.Vector2(7.0, 32),
      new THREE.Vector2(6.0, 24),
    ];
    const geo = new THREE.LatheGeometry(pts, 20);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => coolingTowerGeo.dispose();
  }, [coolingTowerGeo]);

  return (
    <group>
      {/* Twin Iconic Hyperbolic Concrete Cooling Towers */}
      {([-6, 24] as const).map((tz) => (
        <group key={tz} position={[238, y, tz]}>
          <mesh geometry={coolingTowerGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#9ca3af" roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
          {/* Hazard band around upper rim */}
          <mesh position={[0, 29.5, 0]}>
            <cylinderGeometry args={[7.45, 7.25, 2.2, 20, 1, true]} />
            <meshStandardMaterial color="#ea580c" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Walk-Through Turbine Hall Warehouse */}
      <WalkableStructure
        x={204}
        y={y}
        z={10}
        w={22}
        h={10.5}
        d={28}
        wallThick={0.75}
        doorWidth={8.5}
        doorHeight={6.2}
        doorSide="through-z"
        wallColor="#71717a"
        roofColor="#3f3f46"
        floorColor="#52525b"
        trimColor="#f97316"
      >
        {/* Interior industrial generator turbines */}
        {([-6.5, 6.5] as const).map((tx) => (
          <mesh key={tx} position={[tx, 2.2, 0]} rotation-x={Math.PI / 2} castShadow>
            <cylinderGeometry args={[2.1, 2.1, 12, 12]} />
            <meshStandardMaterial color="#0369a1" roughness={0.45} metalness={0.65} />
          </mesh>
        ))}
      </WalkableStructure>

      {/* Tall Industrial Smokestacks */}
      {([-10, 2] as const).map((sz) => (
        <group key={sz} position={[222, y, sz]}>
          <mesh position={[0, 18, 0]} castShadow>
            <cylinderGeometry args={[1.4, 2.2, 36, 12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
          </mesh>
          <mesh position={[0, 31, 0]}>
            <cylinderGeometry args={[1.55, 1.65, 5.2, 12]} />
            <meshStandardMaterial color="#dc2626" roughness={0.75} />
          </mesh>
        </group>
      ))}

      {/* Electrical Substation & Transformers (Distance LOD) */}
      <DetailLod x={220} z={10} maxDist={260}>
        <group position={[184, y, 28]}>
          <mesh position={[0, 2.4, 0]} castShadow>
            <boxGeometry args={[8.5, 4.8, 6.5]} />
            <meshStandardMaterial color="#475569" roughness={0.6} metalness={0.55} />
          </mesh>
          {([-2.5, 0, 2.5] as const).map((ix) => (
            <mesh key={ix} position={[ix, 6.2, 0]} castShadow>
              <cylinderGeometry args={[0.42, 0.55, 3.0, 8]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.4} />
            </mesh>
          ))}
        </group>
      </DetailLod>
    </group>
  );
}
