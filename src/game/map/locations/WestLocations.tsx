import { registerBoxCollider, registerFloorSlab, registerHollowBuilding } from "../mapCollision";
import { getIslandHeight } from "../mapTerrain";
import { DetailLod, WalkableStructure, Watchtower } from "./shared";

// ---------------------------------------------------------------------------
// 1. SUNSET CITY (-205, 90, padY = 7.5) — Modern skyline + walkable arcades
// ---------------------------------------------------------------------------
const CITY_TOWERS = [
  { x: -232, z: 68, w: 14, h: 28, d: 14, body: "#cbd5e1", glass: "#38bdf8" },
  { x: -182, z: 64, w: 16, h: 34, d: 14, body: "#94a3b8", glass: "#0ea5e9" },
  { x: -234, z: 112, w: 15, h: 22, d: 13, body: "#e2e8f0", glass: "#0284c7" },
  { x: -176, z: 116, w: 13, h: 25, d: 15, body: "#b8c4d4", glass: "#38bdf8" },
  { x: -205, z: 54, w: 18, h: 19, d: 12, body: "#d6dce5", glass: "#60a5fa" },
] as const;

// ---------------------------------------------------------------------------
// 2. DESERT OUTPOST (-215, -145, padY = 12.5) — Arid adobe houses & water tower
// ---------------------------------------------------------------------------
const DESERT_HOUSES = [
  { x: -232, z: -158, w: 10, h: 4.6, d: 9, door: "east" as const },
  { x: -196, z: -156, w: 11, h: 4.8, d: 9, door: "west" as const },
  { x: -214, z: -124, w: 12, h: 4.4, d: 8, door: "north" as const },
] as const;

// ---------------------------------------------------------------------------
// 3. COASTAL VILLAGE (-55, 245, padY = 2.6) — Beach cottages & fishing pier
// ---------------------------------------------------------------------------
const VILLAGE_HOUSES = [
  { x: -78, z: 244, w: 9, h: 4.2, d: 8, wall: "#f5e6cc", roof: "#c2410c", door: "south" as const },
  { x: -55, z: 232, w: 10, h: 4.4, d: 8, wall: "#e0f2fe", roof: "#0f766e", door: "south" as const },
  { x: -32, z: 246, w: 9, h: 4.2, d: 8, wall: "#fef3c7", roof: "#b45309", door: "west" as const },
  { x: -74, z: 262, w: 8, h: 3.9, d: 7, wall: "#fde68a", roof: "#9a3412", door: "east" as const },
] as const;

export function registerWestLocationColliders() {
  // Sunset City towers + 2 accessible ground-floor lobbies
  const cityY = 7.5;
  for (const t of CITY_TOWERS) {
    registerBoxCollider(t.x, cityY + t.h * 0.5, t.z, t.w, t.h, t.d);
  }
  registerHollowBuilding(-205, cityY, 90, 16, 6.2, 12, 0.55, 4.4, "through-z");
  registerHollowBuilding(-224, cityY, 90, 10, 5.2, 10, 0.5, 3.2, "east");
  // Fountain basin
  registerBoxCollider(-186, cityY + 0.7, 92, 6, 1.4, 6);

  // Desert Outpost walkable adobe buildings + water tower legs
  const desertY = 12.5;
  for (const h of DESERT_HOUSES) {
    registerHollowBuilding(h.x, desertY, h.z, h.w, h.h, h.d, 0.55, 3.0, h.door);
  }
  registerBoxCollider(-214, desertY + 2.2, -166, 5.5, 4.4, 5.5);

  // Green Forest ranger cabin (walkable) + watchtower stilts
  const cabinY = getIslandHeight(-15, -35);
  registerHollowBuilding(-15, cabinY, -35, 10, 4.5, 8.5, 0.48, 3.0, "south");
  const forestTowerY = getIslandHeight(4, -46);
  registerBoxCollider(4, forestTowerY + 2, -46, 1.4, 4, 1.4);

  // Coastal Village walkable beach cottages + pier floor slab
  const villageY = 2.6;
  for (const h of VILLAGE_HOUSES) {
    registerHollowBuilding(h.x, villageY, h.z, h.w, h.h, h.d, 0.48, 2.9, h.door);
  }
  registerFloorSlab(-55, 290, 12, 52, 1.55);
}

export function SunsetCity() {
  const y = 7.5;
  return (
    <group>
      {/* Iconic modern glass skyscrapers */}
      {CITY_TOWERS.map((t) => (
        <group key={`${t.x}:${t.z}`} position={[t.x, y, t.z]}>
          <mesh position={[0, t.h * 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[t.w, t.h, t.d]} />
            <meshStandardMaterial color={t.body} roughness={0.58} metalness={0.18} />
          </mesh>
          {/* Curtain-wall glass facade strips */}
          <mesh position={[0, t.h * 0.52, 0]}>
            <boxGeometry args={[t.w + 0.25, t.h * 0.82, t.d - 2.2]} />
            <meshStandardMaterial color={t.glass} roughness={0.16} metalness={0.78} />
          </mesh>
          <mesh position={[0, t.h * 0.52, 0]}>
            <boxGeometry args={[t.w - 2.2, t.h * 0.82, t.d + 0.25]} />
            <meshStandardMaterial color={t.glass} roughness={0.16} metalness={0.78} />
          </mesh>
          {/* Stepped penthouse crown & spire */}
          <mesh position={[0, t.h + 1.6, 0]} castShadow>
            <boxGeometry args={[t.w * 0.58, 3.2, t.d * 0.58]} />
            <meshStandardMaterial color="#475569" roughness={0.6} metalness={0.35} />
          </mesh>
          <mesh position={[0, t.h + 5.8, 0]}>
            <cylinderGeometry args={[0.14, 0.26, 6, 8]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Accessible Walk-Through Modern Plaza Pavilion */}
      <WalkableStructure
        x={-205}
        y={y}
        z={90}
        w={16}
        h={6.2}
        d={12}
        doorWidth={4.4}
        doorHeight={3.8}
        doorSide="through-z"
        wallColor="#e2e8f0"
        roofColor="#334155"
        floorColor="#94a3b8"
        trimColor="#0ea5e9"
      >
        {/* Interior reception desk */}
        <mesh position={[-4.5, 0.7, 0]} castShadow>
          <boxGeometry args={[1.6, 1.2, 4.2]} />
          <meshStandardMaterial color="#334155" roughness={0.5} />
        </mesh>
        <mesh position={[4.5, 0.7, 0]} castShadow>
          <boxGeometry args={[1.6, 1.2, 4.2]} />
          <meshStandardMaterial color="#334155" roughness={0.5} />
        </mesh>
      </WalkableStructure>

      {/* Accessible Side Cafe / Boutique */}
      <WalkableStructure
        x={-224}
        y={y}
        z={90}
        w={10}
        h={5.2}
        d={10}
        doorWidth={3.2}
        doorHeight={3.2}
        doorSide="east"
        wallColor="#f1f5f9"
        roofColor="#475569"
        floorColor="#cbd5e1"
        trimColor="#f97316"
      />

      {/* Plaza Fountain & Street Details (Distance LOD) */}
      <DetailLod x={-205} z={90} maxDist={260}>
        <group position={[-186, y, 92]}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[3.4, 3.6, 0.9, 12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[2.9, 2.9, 0.25, 12]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.15} metalness={0.25} />
          </mesh>
          <mesh position={[0, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.5, 0.8, 2.1, 8]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.7} />
          </mesh>
        </group>
        {/* Streetlamp posts */}
        {([-214, -194] as const).map((lx) =>
          ([76, 104] as const).map((lz) => (
            <group key={`lamp:${lx}:${lz}`} position={[lx, y, lz]}>
              <mesh position={[0, 3.2, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.16, 6.4, 6]} />
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.4} />
              </mesh>
              <mesh position={[0, 6.5, 0]}>
                <sphereGeometry args={[0.35, 8, 8]} />
                <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.8} />
              </mesh>
            </group>
          )),
        )}
      </DetailLod>
    </group>
  );
}

export function DesertOutpost() {
  const y = 12.5;
  return (
    <group>
      {/* Walkable adobe desert outpost houses */}
      {DESERT_HOUSES.map((h) => (
        <WalkableStructure
          key={`${h.x}:${h.z}`}
          x={h.x}
          y={y}
          z={h.z}
          w={h.w}
          h={h.h}
          d={h.d}
          doorWidth={3.0}
          doorHeight={2.9}
          doorSide={h.door}
          wallColor="#d4a373"
          roofColor="#a47148"
          floorColor="#b08968"
          trimColor="#7f5539"
        >
          {/* Interior wooden crates */}
          <mesh position={[0, 0.65, -2.4]} castShadow>
            <boxGeometry args={[1.4, 1.1, 1.4]} />
            <meshStandardMaterial color="#8c5a32" roughness={0.9} />
          </mesh>
        </WalkableStructure>
      ))}

      {/* Elevated Rust-Steel Desert Water Tower */}
      <group position={[-214, y, -166]}>
        {([-1.8, 1.8] as const).map((lx) =>
          ([-1.8, 1.8] as const).map((lz) => (
            <mesh key={`${lx}:${lz}`} position={[lx, 5.2, lz]} castShadow>
              <boxGeometry args={[0.36, 10.4, 0.36]} />
              <meshStandardMaterial color="#6b4226" roughness={0.8} metalness={0.45} />
            </mesh>
          )),
        )}
        <mesh position={[0, 12.4, 0]} castShadow>
          <cylinderGeometry args={[3.2, 3.2, 4.4, 12]} />
          <meshStandardMaterial color="#b07d56" roughness={0.78} metalness={0.35} />
        </mesh>
        <mesh position={[0, 15.5, 0]} castShadow>
          <coneGeometry args={[3.5, 2.0, 12]} />
          <meshStandardMaterial color="#7c4a2b" roughness={0.78} />
        </mesh>
      </group>

      {/* Shade Canopy & Fuel Barrels (Distance LOD) */}
      <DetailLod x={-215} z={-145} maxDist={260}>
        <group position={[-214, y, -144]}>
          <mesh position={[0, 3.8, 0]} rotation-x={0.08} castShadow>
            <boxGeometry args={[9, 0.18, 6.5]} />
            <meshStandardMaterial color="#c28e5c" roughness={0.92} />
          </mesh>
          {([-4.1, 4.1] as const).map((px) =>
            ([-2.9, 2.9] as const).map((pz) => (
              <mesh key={`${px}:${pz}`} position={[px, 1.9, pz]} castShadow>
                <cylinderGeometry args={[0.14, 0.14, 3.8, 6]} />
                <meshStandardMaterial color="#5c4033" roughness={0.9} />
              </mesh>
            )),
          )}
          {/* Oil drums */}
          {([-1.5, -0.3, 0.9] as const).map((bx) => (
            <mesh key={bx} position={[bx, 0.65, -1.6]} castShadow>
              <cylinderGeometry args={[0.45, 0.45, 1.3, 10]} />
              <meshStandardMaterial color="#b91c1c" roughness={0.65} metalness={0.35} />
            </mesh>
          ))}
        </group>
      </DetailLod>
    </group>
  );
}

export function GreenForestOutpost() {
  const cabinY = getIslandHeight(-15, -35);
  const towerY = getIslandHeight(4, -46);
  return (
    <group>
      {/* Walkable Timber Ranger Cabin */}
      <WalkableStructure
        x={-15}
        y={cabinY}
        z={-35}
        w={10}
        h={4.5}
        d={8.5}
        doorWidth={3.0}
        doorHeight={2.9}
        doorSide="south"
        wallColor="#7c5434"
        roofColor="#3f5230"
        floorColor="#614228"
        trimColor="#4a321e"
        pitchedRoof
      >
        <mesh position={[-2.2, 0.55, -2.0]} castShadow>
          <boxGeometry args={[2.0, 0.9, 1.1]} />
          <meshStandardMaterial color="#5c3d22" roughness={0.9} />
        </mesh>
      </WalkableStructure>

      {/* Tall Jungle Canopy Watchtower */}
      <Watchtower
        x={4}
        y={towerY}
        z={-46}
        height={13}
        frameColor="#5c4028"
        cabColor="#704e32"
        roofColor="#354f2c"
      />

      {/* Forest Campfire & Log Benches */}
      <DetailLod x={-15} z={-35} maxDist={230}>
        <group position={[-15, cabinY, -26]}>
          <mesh position={[0, 0.2, 0]}>
            <torusGeometry args={[1.05, 0.24, 6, 10]} />
            <meshStandardMaterial color="#57534e" roughness={0.95} flatShading />
          </mesh>
          <mesh position={[0, 0.35, 0]}>
            <coneGeometry args={[0.55, 0.9, 6]} />
            <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={1.2} />
          </mesh>
        </group>
      </DetailLod>
    </group>
  );
}

export function CoastalVillage() {
  const y = 2.6;
  return (
    <group>
      {/* Colorful tropical beach cottages */}
      {VILLAGE_HOUSES.map((h) => (
        <WalkableStructure
          key={`${h.x}:${h.z}`}
          x={h.x}
          y={y}
          z={h.z}
          w={h.w}
          h={h.h}
          d={h.d}
          doorWidth={2.9}
          doorHeight={2.8}
          doorSide={h.door}
          wallColor={h.wall}
          roofColor={h.roof}
          floorColor="#9c7a54"
          trimColor="#78350f"
          pitchedRoof
        />
      ))}

      {/* Wooden Fishing Pier jutting out over turquoise bay */}
      <group position={[-55, 1.4, 290]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[12, 0.32, 52]} />
          <meshStandardMaterial color="#8a623c" roughness={0.92} />
        </mesh>
        {/* Pier support pilings */}
        {([-5.2, 5.2] as const).map((px) =>
          ([-22, -12, -2, 8, 18, 24] as const).map((pz) => (
            <mesh key={`${px}:${pz}`} position={[px, -2.0, pz]} castShadow>
              <cylinderGeometry args={[0.32, 0.36, 5.2, 8]} />
              <meshStandardMaterial color="#5c4028" roughness={0.95} />
            </mesh>
          )),
        )}
        {/* Wooden fishing boats moored beside pier */}
        <DetailLod x={-55} z={290} maxDist={260}>
          {([-9.5, 9.5] as const).map((bx) => (
            <group key={bx} position={[bx, -1.1, 12]} rotation-y={bx > 0 ? -0.2 : 0.25}>
              <mesh castShadow>
                <boxGeometry args={[2.6, 0.9, 6.4]} />
                <meshStandardMaterial color={bx > 0 ? "#0ea5e9" : "#ef4444"} roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.55, -0.8]}>
                <boxGeometry args={[2.1, 0.25, 1.2]} />
                <meshStandardMaterial color="#d6b48a" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </DetailLod>
      </group>
    </group>
  );
}
