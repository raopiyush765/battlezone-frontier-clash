import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { WEAPON_CATALOG, type WeaponId } from "./weaponData";

/**
 * Original stylized low-poly 3D models for all 5 BATTLEZONE weapon categories:
 * Assault Rifle, SMG, Shotgun, Sniper Rifle, and Pistol — plus an animated muzzle flash.
 */
export function WeaponModel3D({
  weaponId,
  showMuzzleFlash = false,
}: {
  weaponId: WeaponId;
  showMuzzleFlash?: boolean;
}) {
  const spec = WEAPON_CATALOG[weaponId];

  const mats = useMemo(() => {
    const body = new THREE.MeshStandardMaterial({
      color: spec.bodyColor,
      roughness: 0.42,
      metalness: 0.56,
      flatShading: true,
    });
    const trim = new THREE.MeshStandardMaterial({
      color: spec.trimColor,
      roughness: 0.58,
      metalness: 0.36,
      flatShading: true,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: spec.accent,
      roughness: 0.35,
      metalness: 0.4,
      emissive: spec.accent,
      emissiveIntensity: 0.32,
      flatShading: true,
    });
    const metal = new THREE.MeshStandardMaterial({
      color: "#8fa0b5",
      roughness: 0.34,
      metalness: 0.72,
      flatShading: true,
    });
    const flash = new THREE.MeshBasicMaterial({
      color: "#ffdd66",
      transparent: true,
      opacity: 0.92,
    });
    return { body, trim, accent, metal, flash };
  }, [spec.accent, spec.bodyColor, spec.trimColor]);

  useEffect(() => {
    return () => {
      mats.body.dispose();
      mats.trim.dispose();
      mats.accent.dispose();
      mats.metal.dispose();
      mats.flash.dispose();
    };
  }, [mats]);

  if (weaponId === "vanguard-ar") {
    return (
      <group>
        {/* Stock */}
        <mesh position={[0, -0.02, -0.32]} material={mats.trim} castShadow>
          <boxGeometry args={[0.075, 0.12, 0.22]} />
        </mesh>
        {/* Main receiver */}
        <mesh position={[0, 0.02, -0.02]} material={mats.body} castShadow>
          <boxGeometry args={[0.095, 0.13, 0.42]} />
        </mesh>
        {/* Top optic rail & glowing reflex sight */}
        <mesh position={[0, 0.105, -0.04]} material={mats.trim} castShadow>
          <boxGeometry args={[0.055, 0.055, 0.16]} />
        </mesh>
        <mesh position={[0, 0.11, -0.04]} material={mats.accent}>
          <boxGeometry args={[0.06, 0.018, 0.09]} />
        </mesh>
        {/* Curved magazine */}
        <mesh position={[0, -0.14, 0.05]} rotation-x={0.22} material={mats.trim} castShadow>
          <boxGeometry args={[0.06, 0.22, 0.09]} />
        </mesh>
        {/* Grip */}
        <mesh position={[0, -0.11, -0.15]} rotation-x={0.35} material={mats.trim} castShadow>
          <boxGeometry args={[0.06, 0.16, 0.07]} />
        </mesh>
        {/* Shrouded handguard + long barrel */}
        <mesh position={[0, 0.02, 0.28]} material={mats.body} castShadow>
          <boxGeometry args={[0.08, 0.095, 0.22]} />
        </mesh>
        <mesh position={[0, 0.03, 0.48]} rotation-x={Math.PI / 2} material={mats.metal} castShadow>
          <cylinderGeometry args={[0.026, 0.03, 0.26, 6]} />
        </mesh>
        {showMuzzleFlash ? (
          <mesh position={[0, 0.03, 0.68]} rotation-x={Math.PI / 2} material={mats.flash}>
            <coneGeometry args={[0.11, 0.26, 5]} />
          </mesh>
        ) : null}
      </group>
    );
  }

  if (weaponId === "viper-smg") {
    return (
      <group>
        {/* Compact wire stock */}
        <mesh position={[0, 0.01, -0.22]} material={mats.trim} castShadow>
          <boxGeometry args={[0.065, 0.09, 0.14]} />
        </mesh>
        {/* Compact blocky receiver */}
        <mesh position={[0, 0.02, 0.02]} material={mats.body} castShadow>
          <boxGeometry args={[0.095, 0.135, 0.34]} />
        </mesh>
        {/* Cyan energy strip */}
        <mesh position={[0, 0.055, 0.06]} material={mats.accent}>
          <boxGeometry args={[0.102, 0.022, 0.2]} />
        </mesh>
        {/* Extended stick magazine */}
        <mesh position={[0, -0.16, 0.07]} rotation-x={0.14} material={mats.trim} castShadow>
          <boxGeometry args={[0.052, 0.26, 0.065]} />
        </mesh>
        {/* Rear pistol grip */}
        <mesh position={[0, -0.1, -0.1]} rotation-x={0.28} material={mats.trim} castShadow>
          <boxGeometry args={[0.055, 0.15, 0.065]} />
        </mesh>
        {/* Suppressor-style thick barrel */}
        <mesh position={[0, 0.025, 0.27]} rotation-x={Math.PI / 2} material={mats.metal} castShadow>
          <cylinderGeometry args={[0.038, 0.04, 0.2, 8]} />
        </mesh>
        {showMuzzleFlash ? (
          <mesh position={[0, 0.025, 0.44]} rotation-x={Math.PI / 2} material={mats.flash}>
            <coneGeometry args={[0.1, 0.22, 5]} />
          </mesh>
        ) : null}
      </group>
    );
  }

  if (weaponId === "breacher-sg") {
    return (
      <group>
        {/* Heavy angled stock */}
        <mesh position={[0, -0.04, -0.3]} rotation-x={0.18} material={mats.body} castShadow>
          <boxGeometry args={[0.085, 0.13, 0.26]} />
        </mesh>
        {/* Receiver */}
        <mesh position={[0, 0.02, -0.02]} material={mats.trim} castShadow>
          <boxGeometry args={[0.105, 0.135, 0.34]} />
        </mesh>
        {/* Wide upper & under-barrel tube */}
        <mesh position={[0, 0.055, 0.32]} rotation-x={Math.PI / 2} material={mats.metal} castShadow>
          <cylinderGeometry args={[0.04, 0.044, 0.44, 8]} />
        </mesh>
        <mesh position={[0, -0.015, 0.29]} rotation-x={Math.PI / 2} material={mats.trim} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 0.38, 8]} />
        </mesh>
        {/* Chunky red-striped pump forend */}
        <mesh position={[0, -0.02, 0.28]} material={mats.body} castShadow>
          <boxGeometry args={[0.115, 0.09, 0.2]} />
        </mesh>
        <mesh position={[0, 0.035, 0.05]} material={mats.accent}>
          <boxGeometry args={[0.11, 0.022, 0.12]} />
        </mesh>
        {showMuzzleFlash ? (
          <mesh position={[0, 0.04, 0.64]} rotation-x={Math.PI / 2} material={mats.flash}>
            <coneGeometry args={[0.17, 0.32, 6]} />
          </mesh>
        ) : null}
      </group>
    );
  }

  if (weaponId === "longshot-sr") {
    return (
      <group>
        {/* Precision stock */}
        <mesh position={[0, -0.02, -0.34]} material={mats.body} castShadow>
          <boxGeometry args={[0.08, 0.13, 0.28]} />
        </mesh>
        {/* Long chassis */}
        <mesh position={[0, 0.02, 0.04]} material={mats.body} castShadow>
          <boxGeometry args={[0.09, 0.115, 0.54]} />
        </mesh>
        {/* Elevated telescopic scope */}
        <mesh position={[0, 0.145, 0.0]} rotation-x={Math.PI / 2} material={mats.trim} castShadow>
          <cylinderGeometry args={[0.042, 0.038, 0.32, 8]} />
        </mesh>
        <mesh position={[0, 0.145, 0.17]} rotation-x={Math.PI / 2} material={mats.accent}>
          <cylinderGeometry args={[0.048, 0.044, 0.03, 8]} />
        </mesh>
        {/* Box sniper mag + grip */}
        <mesh position={[0, -0.11, 0.05]} material={mats.trim} castShadow>
          <boxGeometry args={[0.06, 0.16, 0.1]} />
        </mesh>
        <mesh position={[0, -0.1, -0.15]} rotation-x={0.32} material={mats.trim} castShadow>
          <boxGeometry args={[0.055, 0.15, 0.065]} />
        </mesh>
        {/* Long precision fluted barrel + muzzle brake */}
        <mesh position={[0, 0.035, 0.56]} rotation-x={Math.PI / 2} material={mats.metal} castShadow>
          <cylinderGeometry args={[0.024, 0.03, 0.54, 6]} />
        </mesh>
        <mesh position={[0, 0.035, 0.84]} material={mats.trim} castShadow>
          <boxGeometry args={[0.065, 0.065, 0.1]} />
        </mesh>
        {showMuzzleFlash ? (
          <mesh position={[0, 0.035, 0.98]} rotation-x={Math.PI / 2} material={mats.flash}>
            <coneGeometry args={[0.14, 0.34, 5]} />
          </mesh>
        ) : null}
      </group>
    );
  }

  // Default: P-88 Sidearm Pistol (compact twin-rail sci-fi pistol)
  return (
    <group>
      {/* Angled pistol grip */}
      <mesh position={[0, -0.09, -0.08]} rotation-x={0.34} material={mats.trim} castShadow>
        <boxGeometry args={[0.065, 0.18, 0.09]} />
      </mesh>
      {/* Slide & upper receiver */}
      <mesh position={[0, 0.03, 0.04]} material={mats.body} castShadow>
        <boxGeometry args={[0.082, 0.1, 0.3]} />
      </mesh>
      {/* Lower rail */}
      <mesh position={[0, -0.02, 0.07]} material={mats.trim} castShadow>
        <boxGeometry args={[0.068, 0.05, 0.22]} />
      </mesh>
      {/* Muzzle barrel */}
      <mesh position={[0, 0.035, 0.22]} rotation-x={Math.PI / 2} material={mats.metal} castShadow>
        <cylinderGeometry args={[0.026, 0.028, 0.09, 6]} />
      </mesh>
      {/* Glowing iron sight */}
      <mesh position={[0, 0.088, 0.14]} material={mats.accent}>
        <boxGeometry args={[0.032, 0.02, 0.04]} />
      </mesh>
      {showMuzzleFlash ? (
        <mesh position={[0, 0.035, 0.34]} rotation-x={Math.PI / 2} material={mats.flash}>
          <coneGeometry args={[0.085, 0.18, 5]} />
        </mesh>
      ) : null}
    </group>
  );
}
