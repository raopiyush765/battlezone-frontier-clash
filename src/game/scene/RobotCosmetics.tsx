import { getCosmeticById, type CosmeticLoadout } from "../progression/cosmeticsCatalog";

/** 3D procedural headwear and facial mask attachments mounted directly onto RobotHead. */
export function RobotHeadCosmetics({ loadout }: { loadout: CosmeticLoadout }) {
  const headwear = getCosmeticById(loadout.headwear);
  const mask = getCosmeticById(loadout.mask);

  return (
    <>
      {headwear?.styleVariant === "cap" ? (
        <group position={[0, 0.64, 0.04]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.42, 0.48, 0.16, 10]} />
            <meshStandardMaterial color={headwear.primaryColor} roughness={0.75} flatShading />
          </mesh>
          <mesh position={[0, -0.05, 0.44]} rotation-x={0.14} castShadow>
            <boxGeometry args={[0.64, 0.04, 0.42]} />
            <meshStandardMaterial color={headwear.accentColor} roughness={0.68} flatShading />
          </mesh>
        </group>
      ) : null}

      {headwear?.styleVariant === "helmet" ? (
        <group position={[0, 0.56, 0]}>
          <mesh scale={[1.24, 0.72, 1.02]} castShadow>
            <sphereGeometry args={[0.5, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial
              color={headwear.primaryColor}
              roughness={0.45}
              metalness={0.4}
              flatShading
            />
          </mesh>
          {/* NVG front mount */}
          <mesh position={[0, 0.22, 0.48]} castShadow>
            <boxGeometry args={[0.18, 0.12, 0.12]} />
            <meshStandardMaterial color={headwear.accentColor} roughness={0.35} metalness={0.6} />
          </mesh>
          {/* Side tactical rails */}
          <mesh position={[-0.6, 0.04, 0.02]}>
            <boxGeometry args={[0.06, 0.08, 0.44]} />
            <meshStandardMaterial color="#1d2228" roughness={0.5} metalness={0.6} />
          </mesh>
          <mesh position={[0.6, 0.04, 0.02]}>
            <boxGeometry args={[0.06, 0.08, 0.44]} />
            <meshStandardMaterial color="#1d2228" roughness={0.5} metalness={0.6} />
          </mesh>
        </group>
      ) : null}

      {headwear?.styleVariant === "hood" ? (
        <group position={[0, 0.38, -0.05]}>
          <mesh scale={[1.32, 1.05, 1.08]} castShadow>
            <cylinderGeometry args={[0.42, 0.54, 0.82, 8, 1, true, Math.PI * 0.25, Math.PI * 1.5]} />
            <meshStandardMaterial
              color={headwear.primaryColor}
              roughness={0.9}
              side={2}
              flatShading
            />
          </mesh>
          <mesh position={[0, 0.42, 0.02]} castShadow>
            <cylinderGeometry args={[0.25, 0.54, 0.16, 8]} />
            <meshStandardMaterial color={headwear.accentColor} roughness={0.85} flatShading />
          </mesh>
        </group>
      ) : null}

      {headwear?.styleVariant === "crown" ? (
        <group position={[0, 0.72, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.45, 0.43, 0.1, 8]} />
            <meshStandardMaterial
              color={headwear.primaryColor}
              roughness={0.25}
              metalness={0.85}
              flatShading
            />
          </mesh>
          {[-0.28, 0, 0.28].map((x) => (
            <mesh key={x} position={[x, 0.12, 0.34]} castShadow>
              <coneGeometry args={[0.075, 0.22, 4]} />
              <meshStandardMaterial
                color={headwear.primaryColor}
                emissive={headwear.accentColor}
                emissiveIntensity={0.9}
                roughness={0.2}
                metalness={0.8}
              />
            </mesh>
          ))}
        </group>
      ) : null}

      {mask?.styleVariant === "halfmask" ? (
        <group position={[0, 0.16, 0.48]}>
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.2, 0.14]} />
            <meshStandardMaterial color={mask.primaryColor} roughness={0.55} metalness={0.4} flatShading />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <boxGeometry args={[0.26, 0.1, 0.04]} />
            <meshStandardMaterial color={mask.accentColor} roughness={0.4} metalness={0.6} />
          </mesh>
        </group>
      ) : null}

      {mask?.styleVariant === "breather" ? (
        <group position={[0, 0.17, 0.49]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.2, 0.14]} />
            <meshStandardMaterial color={mask.primaryColor} roughness={0.5} metalness={0.45} />
          </mesh>
          <mesh position={[-0.24, -0.02, 0.06]} rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 0.12, 8]} />
            <meshStandardMaterial color={mask.accentColor} roughness={0.35} metalness={0.7} />
          </mesh>
          <mesh position={[0.24, -0.02, 0.06]} rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 0.12, 8]} />
            <meshStandardMaterial color={mask.accentColor} roughness={0.35} metalness={0.7} />
          </mesh>
        </group>
      ) : null}

      {mask?.styleVariant === "visor" ? (
        <group position={[0, 0.42, 0.49]}>
          <mesh castShadow>
            <boxGeometry args={[0.92, 0.22, 0.14]} />
            <meshStandardMaterial color={mask.primaryColor} roughness={0.18} metalness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.075]}>
            <boxGeometry args={[0.78, 0.055, 0.02]} />
            <meshStandardMaterial
              color={mask.accentColor}
              emissive={mask.accentColor}
              emissiveIntensity={2.2}
              roughness={0.2}
            />
          </mesh>
        </group>
      ) : null}
    </>
  );
}

/** 3D procedural backpack attachments mounted on the back of the robot torso. */
export function RobotBackCosmetics({ loadout }: { loadout: CosmeticLoadout }) {
  const pack = getCosmeticById(loadout.backpack);
  if (!pack) return null;

  return (
    <group position={[0, 0.34, -0.36]}>
      {pack.styleVariant === "rucksack" ? (
        <>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.46, 0.22]} />
            <meshStandardMaterial color={pack.primaryColor} roughness={0.82} flatShading />
          </mesh>
          <mesh position={[0, -0.1, -0.12]} castShadow>
            <boxGeometry args={[0.32, 0.18, 0.08]} />
            <meshStandardMaterial color={pack.accentColor} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.26, 0]} rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.075, 0.075, 0.4, 8]} />
            <meshStandardMaterial color={pack.accentColor} roughness={0.85} />
          </mesh>
        </>
      ) : null}

      {pack.styleVariant === "medic" ? (
        <>
          <mesh castShadow>
            <boxGeometry args={[0.44, 0.44, 0.2]} />
            <meshStandardMaterial color={pack.primaryColor} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.02, -0.11]}>
            <boxGeometry args={[0.2, 0.06, 0.03]} />
            <meshStandardMaterial color={pack.accentColor} emissive={pack.accentColor} emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, 0.02, -0.11]}>
            <boxGeometry args={[0.06, 0.2, 0.03]} />
            <meshStandardMaterial color={pack.accentColor} emissive={pack.accentColor} emissiveIntensity={0.4} />
          </mesh>
        </>
      ) : null}

      {pack.styleVariant === "ordnance" ? (
        <>
          <mesh position={[-0.13, 0, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.11, 0.5, 8]} />
            <meshStandardMaterial color={pack.primaryColor} roughness={0.45} metalness={0.55} />
          </mesh>
          <mesh position={[0.13, 0, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.11, 0.5, 8]} />
            <meshStandardMaterial color={pack.primaryColor} roughness={0.45} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.08, -0.05]}>
            <boxGeometry args={[0.44, 0.12, 0.14]} />
            <meshStandardMaterial color={pack.accentColor} roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={[0.2, 0.45, -0.02]}>
            <cylinderGeometry args={[0.012, 0.016, 0.52, 6]} />
            <meshStandardMaterial color="#1f2429" roughness={0.4} metalness={0.8} />
          </mesh>
        </>
      ) : null}

      {pack.styleVariant === "jetpack" ? (
        <>
          <mesh castShadow>
            <boxGeometry args={[0.46, 0.42, 0.18]} />
            <meshStandardMaterial color={pack.primaryColor} roughness={0.32} metalness={0.78} />
          </mesh>
          {[-0.17, 0.17].map((x) => (
            <group key={x} position={[x, -0.08, -0.08]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.075, 0.11, 0.42, 8]} />
                <meshStandardMaterial color="#1f252e" roughness={0.3} metalness={0.85} />
              </mesh>
              <mesh position={[0, -0.23, 0]}>
                <cylinderGeometry args={[0.085, 0.04, 0.08, 8]} />
                <meshStandardMaterial
                  color={pack.accentColor}
                  emissive={pack.accentColor}
                  emissiveIntensity={2.6}
                />
              </mesh>
            </group>
          ))}
        </>
      ) : null}
    </group>
  );
}
