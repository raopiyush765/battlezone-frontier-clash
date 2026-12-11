import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { useMatch } from "./matchStore";

function createZoneWallTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "rgba(14, 165, 233, 0.04)");
    grad.addColorStop(0.55, "rgba(56, 189, 248, 0.24)");
    grad.addColorStop(0.88, "rgba(59, 130, 246, 0.48)");
    grad.addColorStop(1, "rgba(186, 230, 253, 0.78)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle hexagonal / scanline energy grid
    ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
    for (let x = 0; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Visible 3D blue electric energy wall marking the shrinking Safe Zone boundary.
 * Reads safeZone directly from Zustand getState() inside useFrame for zero per-frame React overhead.
 */
export function SafeZoneDome() {
  const wallRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);

  const wallTexture = useMemo(() => createZoneWallTexture(), []);

  useEffect(() => {
    return () => {
      wallTexture.dispose();
    };
  }, [wallTexture]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const zone = useMatch.getState().safeZone;
    const radius = Math.max(0.8, zone.currentRadius);

    const tex = matRef.current?.map;
    if (tex) {
      tex.offset.x = (tex.offset.x + dt * 0.14) % 1;
      tex.offset.y = (tex.offset.y - dt * 0.22) % 1;
    }

    if (wallRef.current) {
      wallRef.current.position.set(zone.currentX, 115, zone.currentZ);
      wallRef.current.scale.set(radius, 1, radius);
      wallRef.current.visible = zone.currentRadius > 0.6;
    }

    if (ringRef.current) {
      ringRef.current.position.set(zone.currentX, 1.8, zone.currentZ);
      ringRef.current.scale.set(radius, radius, 1);
      ringRef.current.visible = zone.currentRadius > 0.6;
    }

    if (matRef.current) {
      const pulse = 0.72 + Math.sin(state.clock.elapsedTime * 3.4) * 0.14;
      matRef.current.opacity = zone.phase === "shrinking" ? Math.min(0.92, pulse + 0.14) : pulse;
    }
  });

  return (
    <group name="safe-zone-dome">
      <mesh ref={wallRef} renderOrder={4}>
        <cylinderGeometry args={[1, 1, 290, 72, 1, true]} />
        <meshBasicMaterial
          ref={matRef}
          map={wallTexture}
          color="#38bdf8"
          transparent
          opacity={0.78}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
        <ringGeometry args={[0.985, 1.005, 80]} />
        <meshBasicMaterial
          color="#7dd3fc"
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
