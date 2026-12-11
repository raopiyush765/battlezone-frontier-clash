import type { RefObject } from "react";
import type * as THREE from "three";

import type { WeaponId } from "../weapons/weaponData";
import { WEAPON_GRIPS } from "../weapons/weaponGrips";
import { WeaponModel3D } from "../weapons/WeaponModels";
import { ARM, RIGHT_PALM } from "./holdPose";

export type RobotMaterials = {
  armor: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  darkTrim: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
};

const FINGER_Z_OFFSETS: readonly number[] = [-0.048, 0, 0.048];
const FINGER_Y_OFFSETS: readonly number[] = [-0.036, 0.008, 0.05];

/**
 * Articulated 3-joint robotic arm bone chain:
 * Shoulder Socket (fixed to chest) -> UpperArmBone (-Y = 0..0.36) -> ElbowBone (-Y = 0..0.52) -> WristBone (Hand + Weapon Socket).
 * Driven every frame by two-bone Inverse Kinematics so both hands physically grip every weapon's handle and foregrip.
 */
export function ArticulatedRobotArm({
  side,
  mats,
  displayedWeapon,
  upperRef,
  elbowRef,
  wristRef,
  weaponRecoilRef,
  muzzleFlashRef,
}: {
  side: -1 | 1;
  mats: RobotMaterials;
  displayedWeapon: WeaponId | null;
  upperRef: RefObject<THREE.Group | null>;
  elbowRef: RefObject<THREE.Group | null>;
  wristRef: RefObject<THREE.Group | null>;
  weaponRecoilRef?: RefObject<THREE.Group | null>;
  muzzleFlashRef?: RefObject<THREE.Group | null>;
}) {
  const isRight = side === -1;
  const shoulder = isRight ? ARM.shoulderRight : ARM.shoulderLeft;
  const grips = displayedWeapon ? WEAPON_GRIPS[displayedWeapon] : null;

  return (
    <group name={isRight ? "RightShoulderMount" : "LeftShoulderMount"} position={[shoulder[0], shoulder[1], shoulder[2]]}>
      {/* Fixed dark torso socket collar so shoulder stays seated across all arm angles */}
      <mesh position={[side * -0.012, 0, 0]} rotation-z={Math.PI / 2} material={mats.darkTrim} castShadow>
        <cylinderGeometry args={[0.105, 0.105, 0.056, 8]} />
      </mesh>
      <mesh position={[side * 0.038, 0, 0]} rotation-z={Math.PI / 2} material={mats.armor} castShadow>
        <cylinderGeometry args={[0.062, 0.062, 0.085, 6]} />
      </mesh>

      {/* Upper-Arm Bone: local -Y runs exact ARM.upper (0.36) from shoulder to elbow */}
      <group ref={upperRef} name={isRight ? "RightUpperArmBone" : "LeftUpperArmBone"}>
        <mesh material={mats.armor} castShadow>
          <icosahedronGeometry args={[0.064, 1]} />
        </mesh>
        <mesh position={[0, -ARM.upper * 0.5, 0]} material={mats.armor} castShadow>
          <cylinderGeometry args={[0.025, 0.023, ARM.upper, 6]} />
        </mesh>

        {/* Elbow / Forearm Bone: anchored at [0, -ARM.upper, 0]; local -Y runs exact ARM.fore (0.52) to wrist */}
        <group
          ref={elbowRef}
          name={isRight ? "RightForearmBone" : "LeftForearmBone"}
          position={[0, -ARM.upper, 0]}
        >
          <mesh material={mats.armor} castShadow>
            <icosahedronGeometry args={[0.072, 1]} />
          </mesh>
          <mesh position={[0, -0.1, 0]} material={mats.armor} castShadow receiveShadow>
            <cylinderGeometry args={[0.064, 0.1, 0.18, 8]} />
          </mesh>
          <mesh position={[0, -0.19, 0]} rotation-y={Math.PI / 8} material={mats.darkTrim} castShadow>
            <cylinderGeometry args={[0.17, 0.15, 0.064, 8]} />
          </mesh>
          <mesh position={[0, -0.355, 0]} rotation-y={Math.PI / 8} material={mats.armor} castShadow receiveShadow>
            <cylinderGeometry args={[0.15, 0.172, 0.3, 8]} />
          </mesh>

          {/* Wrist / Hand Bone: anchored at [0, -ARM.fore, 0] */}
          <group
            ref={wristRef}
            name={isRight ? "RightHandBone" : "LeftHandBone"}
            position={[0, -ARM.fore, 0]}
          >
            {isRight ? (
              <>
                {/* Right hand sculpted to close firmly around the weapon pistol grip */}
                <mesh position={[-0.028, 0.018, 0.048]} material={mats.armor} castShadow>
                  <boxGeometry args={[0.13, 0.135, 0.145]} />
                </mesh>
                {FINGER_Y_OFFSETS.map((yOff) => (
                  <group key={yOff} position={[0.008, yOff, 0.118]}>
                    <mesh position={[-0.015, 0, 0.018]} material={mats.darkTrim} castShadow>
                      <boxGeometry args={[0.095, 0.036, 0.056]} />
                    </mesh>
                    <mesh position={[0.032, 0, -0.004]} material={mats.darkTrim} castShadow>
                      <boxGeometry args={[0.042, 0.034, 0.068]} />
                    </mesh>
                  </group>
                ))}
                {/* Opposable right thumb bracing upper grip */}
                <mesh position={[0.042, 0.066, 0.075]} rotation={[0.25, -0.3, 0.45]} material={mats.darkTrim} castShadow>
                  <boxGeometry args={[0.055, 0.048, 0.085]} />
                </mesh>

                {/* Right-Hand Bone Weapon Attachment Socket aligned at RIGHT_PALM */}
                {displayedWeapon && grips ? (
                  <group
                    name="WeaponHandSocket"
                    position={[RIGHT_PALM[0], RIGHT_PALM[1], RIGHT_PALM[2]]}
                  >
                    <group ref={weaponRecoilRef ?? null}>
                      <group position={[-grips.grip[0], -grips.grip[1], -grips.grip[2]]}>
                        <WeaponModel3D weaponId={displayedWeapon} showMuzzleFlash={false} />
                        <group
                          ref={muzzleFlashRef ?? null}
                          visible={false}
                          position={[grips.muzzle[0], grips.muzzle[1], grips.muzzle[2]]}
                        >
                          <mesh rotation-x={Math.PI / 2}>
                            <coneGeometry args={[0.12, 0.28, 5]} />
                            <meshBasicMaterial color="#ffe066" transparent opacity={0.92} />
                          </mesh>
                        </group>
                      </group>
                    </group>
                  </group>
                ) : null}
              </>
            ) : (
              <>
                {/* Left support hand sculpted to cradle underneath the front handguard / foregrip */}
                <mesh position={[-0.008, 0.008, 0.048]} material={mats.armor} castShadow>
                  <boxGeometry args={[0.14, 0.11, 0.16]} />
                </mesh>
                {FINGER_Z_OFFSETS.map((zOff) => (
                  <group key={zOff} position={[-0.068, 0.042, 0.062 + zOff]}>
                    <mesh rotation-z={0.35} material={mats.darkTrim} castShadow>
                      <boxGeometry args={[0.046, 0.09, 0.038]} />
                    </mesh>
                  </group>
                ))}
                {/* Left thumb wrapping along near side of foregrip */}
                <mesh position={[0.038, 0.056, 0.068]} rotation={[0.15, 0.25, -0.45]} material={mats.darkTrim} castShadow>
                  <boxGeometry args={[0.048, 0.068, 0.075]} />
                </mesh>
              </>
            )}
          </group>
        </group>
      </group>
    </group>
  );
}
