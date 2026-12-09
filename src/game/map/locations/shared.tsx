import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import * as THREE from "three";

import { playerRuntime } from "../playerState";

export type DoorSide = "south" | "north" | "east" | "west" | "through-z";

type WalkableStructureProps = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  wallThick?: number;
  doorWidth?: number;
  doorHeight?: number;
  doorSide: DoorSide;
  wallColor: string;
  roofColor: string;
  floorColor?: string;
  trimColor?: string;
  pitchedRoof?: boolean;
  children?: ReactNode;
};

/**
 * Renders a hollow 3D building with a real open doorway and walkable interior floor,
 * matching `registerHollowBuilding` colliders 1-to-1.
 */
export function WalkableStructure({
  x,
  y,
  z,
  w,
  h,
  d,
  wallThick = 0.55,
  doorWidth = 3.2,
  doorHeight = 3.1,
  doorSide,
  wallColor,
  roofColor,
  floorColor = "#55585c",
  trimColor = "#2f3338",
  pitchedRoof = false,
  children,
}: WalkableStructureProps) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const headerH = Math.max(0.5, h - doorHeight);

  const renderDoorWallZ = (zPos: number) => {
    const seg = Math.max(0.5, (w - doorWidth) * 0.5);
    return (
      <>
        <mesh position={[-hw + seg * 0.5, h * 0.5, zPos]} castShadow receiveShadow>
          <boxGeometry args={[seg, h, wallThick]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
        <mesh position={[hw - seg * 0.5, h * 0.5, zPos]} castShadow receiveShadow>
          <boxGeometry args={[seg, h, wallThick]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
        <mesh position={[0, doorHeight + headerH * 0.5, zPos]} castShadow>
          <boxGeometry args={[doorWidth, headerH, wallThick]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
        {/* Door lintel trim */}
        <mesh position={[0, doorHeight, zPos]}>
          <boxGeometry args={[doorWidth + 0.3, 0.22, wallThick + 0.14]} />
          <meshStandardMaterial color={trimColor} roughness={0.6} />
        </mesh>
      </>
    );
  };

  const renderDoorWallX = (xPos: number) => {
    const seg = Math.max(0.5, (d - doorWidth) * 0.5);
    return (
      <>
        <mesh position={[xPos, h * 0.5, -hd + seg * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[wallThick, h, seg]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
        <mesh position={[xPos, h * 0.5, hd - seg * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[wallThick, h, seg]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
        <mesh position={[xPos, doorHeight + headerH * 0.5, 0]} castShadow>
          <boxGeometry args={[wallThick, headerH, doorWidth]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
        <mesh position={[xPos, doorHeight, 0]}>
          <boxGeometry args={[wallThick + 0.14, 0.22, doorWidth + 0.3]} />
          <meshStandardMaterial color={trimColor} roughness={0.6} />
        </mesh>
      </>
    );
  };

  return (
    <group position={[x, y, z]}>
      {/* Walkable interior floor slab */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[w, 0.12, d]} />
        <meshStandardMaterial color={floorColor} roughness={0.9} />
      </mesh>

      {/* West Wall (-X) */}
      {doorSide === "west" ? (
        renderDoorWallX(-hw + wallThick * 0.5)
      ) : (
        <mesh position={[-hw + wallThick * 0.5, h * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[wallThick, h, d]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
      )}

      {/* East Wall (+X) */}
      {doorSide === "east" ? (
        renderDoorWallX(hw - wallThick * 0.5)
      ) : (
        <mesh position={[hw - wallThick * 0.5, h * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[wallThick, h, d]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
      )}

      {/* North Wall (-Z) */}
      {doorSide === "north" || doorSide === "through-z" ? (
        renderDoorWallZ(-hd + wallThick * 0.5)
      ) : (
        <mesh position={[0, h * 0.5, -hd + wallThick * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[w, h, wallThick]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
      )}

      {/* South Wall (+Z) */}
      {doorSide === "south" || doorSide === "through-z" ? (
        renderDoorWallZ(hd - wallThick * 0.5)
      ) : (
        <mesh position={[0, h * 0.5, hd - wallThick * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[w, h, wallThick]} />
          <meshStandardMaterial color={wallColor} roughness={0.86} />
        </mesh>
      )}

      {/* Roof */}
      {pitchedRoof ? (
        <mesh position={[0, h + 1.5, 0]} rotation-y={Math.PI / 4} castShadow receiveShadow>
          <coneGeometry args={[Math.hypot(w, d) * 0.55, 3.1, 4]} />
          <meshStandardMaterial color={roofColor} roughness={0.84} />
        </mesh>
      ) : (
        <>
          <mesh position={[0, h + 0.22, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.5, 0.44, d + 0.5]} />
            <meshStandardMaterial color={roofColor} roughness={0.82} />
          </mesh>
          <mesh position={[0, h + 0.5, 0]}>
            <boxGeometry args={[w + 0.6, 0.16, d + 0.6]} />
            <meshStandardMaterial color={trimColor} roughness={0.65} />
          </mesh>
        </>
      )}

      {children}
    </group>
  );
}

/** Tall framed watchtower reused with theme tints across Military Base, Green Forest, and Sky Mountain. */
export function Watchtower({
  x,
  y,
  z,
  height = 11,
  frameColor = "#5a4632",
  cabColor = "#6b553d",
  roofColor = "#3f3830",
}: {
  x: number;
  y: number;
  z: number;
  height?: number;
  frameColor?: string;
  cabColor?: string;
  roofColor?: string;
}) {
  const spread = 1.85;
  return (
    <group position={[x, y, z]}>
      {/* 4 corner stilts */}
      {([-spread, spread] as const).map((lx) =>
        ([-spread, spread] as const).map((lz) => (
          <mesh key={`${lx}:${lz}`} position={[lx, height * 0.5, lz]} castShadow>
            <boxGeometry args={[0.38, height, 0.38]} />
            <meshStandardMaterial color={frameColor} roughness={0.85} />
          </mesh>
        )),
      )}
      {/* Mid platform & cross braces */}
      <mesh position={[0, height * 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[spread * 2.2, 0.26, spread * 2.2]} />
        <meshStandardMaterial color={frameColor} roughness={0.88} />
      </mesh>
      {/* Top observation deck */}
      <mesh position={[0, height, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.2, 0.38, 5.2]} />
        <meshStandardMaterial color={cabColor} roughness={0.85} />
      </mesh>
      {/* Parapet walls */}
      <mesh position={[0, height + 0.75, 2.45]} castShadow>
        <boxGeometry args={[5.2, 1.2, 0.24]} />
        <meshStandardMaterial color={cabColor} roughness={0.84} />
      </mesh>
      <mesh position={[0, height + 0.75, -2.45]} castShadow>
        <boxGeometry args={[5.2, 1.2, 0.24]} />
        <meshStandardMaterial color={cabColor} roughness={0.84} />
      </mesh>
      <mesh position={[2.45, height + 0.75, 0]} castShadow>
        <boxGeometry args={[0.24, 1.2, 4.8]} />
        <meshStandardMaterial color={cabColor} roughness={0.84} />
      </mesh>
      <mesh position={[-2.45, height + 0.75, 0]} castShadow>
        <boxGeometry args={[0.24, 1.2, 4.8]} />
        <meshStandardMaterial color={cabColor} roughness={0.84} />
      </mesh>
      {/* Corner canopy posts */}
      {([-2.2, 2.2] as const).map((lx) =>
        ([-2.2, 2.2] as const).map((lz) => (
          <mesh key={`p:${lx}:${lz}`} position={[lx, height + 2.2, lz]} castShadow>
            <boxGeometry args={[0.22, 2.6, 0.22]} />
            <meshStandardMaterial color={frameColor} roughness={0.82} />
          </mesh>
        )),
      )}
      {/* Sloped lookout roof */}
      <mesh position={[0, height + 4.1, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[4.2, 1.8, 4]} />
        <meshStandardMaterial color={roofColor} roughness={0.8} />
      </mesh>
    </group>
  );
}

/** Distance-based LOD group: renders fine secondary props only when player is within maxDist. */
export function DetailLod({
  x,
  z,
  maxDist = 270,
  children,
}: {
  x: number;
  z: number;
  maxDist?: number;
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const maxDist2 = maxDist * maxDist;
  useFrame(() => {
    if (!ref.current) return;
    const dx = playerRuntime.x - x;
    const dz = playerRuntime.z - z;
    ref.current.visible = dx * dx + dz * dz <= maxDist2;
  });
  return <group ref={ref}>{children}</group>;
}
