import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";

import { VEHICLE_SPECS, type VehicleKind } from "./vehicleData";
import { getVehicleRuntime, useVehicles } from "./vehicleStore";

function shortestAngle(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function WheelMesh({
  radius,
  width,
  assignRef,
}: {
  radius: number;
  width: number;
  assignRef: (el: THREE.Group | null) => void;
}) {
  return (
    <group ref={assignRef}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[radius, radius, width, 14]} />
        <meshStandardMaterial color="#181c24" roughness={0.88} metalness={0.12} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius * 0.54, radius * 0.54, width + 0.03, 10]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.75} />
      </mesh>
      <mesh position={[0, radius * 0.25, 0]}>
        <boxGeometry args={[width + 0.04, radius * 0.14, radius * 0.5]} />
        <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.7} />
      </mesh>
    </group>
  );
}

/** Compact seated robot silhouette visible through cabin / open buggy / motorcycle saddle. */
function SeatedDriverFigure({
  position,
  assignRef,
}: {
  position: [number, number, number];
  assignRef: (el: THREE.Group | null) => void;
}) {
  return (
    <group ref={assignRef} position={position} visible={false}>
      <mesh position={[0, 0.36, 0]} castShadow>
        <boxGeometry args={[0.42, 0.48, 0.26]} />
        <meshStandardMaterial color="#d4cfc4" roughness={0.45} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0.76, 0]} castShadow>
        <boxGeometry args={[0.3, 0.28, 0.28]} />
        <meshStandardMaterial color="#e2ddd2" roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.77, 0.14]}>
        <boxGeometry args={[0.24, 0.1, 0.04]} />
        <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[-0.24, 0.42, 0.22]} rotation={[0.9, 0, 0]}>
        <boxGeometry args={[0.11, 0.38, 0.11]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[0.24, 0.42, 0.22]} rotation={[0.9, 0, 0]}>
        <boxGeometry args={[0.11, 0.38, 0.11]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.5} />
      </mesh>
    </group>
  );
}

/**
 * Self-contained animated 3D vehicle entity for all 6 BATTLEZONE vehicle classes.
 * Keeps all per-frame wheel spin, steering, suspension, and light updates inside local refs.
 */
export function AnimatedVehicleModel({
  vehicleId,
  kind,
}: {
  vehicleId: string;
  kind: VehicleKind;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const frontLeftPivotRef = useRef<THREE.Group>(null);
  const frontRightPivotRef = useRef<THREE.Group>(null);
  const wheelMeshesRef = useRef<(THREE.Object3D | null)[]>([]);
  const brakeLightLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const brakeLightRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const headLightLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const headLightRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const driverSeatedRef = useRef<THREE.Group | null>(null);

  const spec = VEHICLE_SPECS[kind];

  const assignWheel = (idx: number) => (el: THREE.Group | null) => {
    wheelMeshesRef.current[idx] = el;
  };
  const assignDriver = (el: THREE.Group | null) => {
    driverSeatedRef.current = el;
  };

  useFrame((state, rawDelta) => {
    const v = getVehicleRuntime(vehicleId);
    if (!v || !rootRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const isControlled = useVehicles.getState().activeVehicleId === vehicleId;

    if (!isControlled && v.driverId !== null && v.driverId !== "local") {
      const alpha = 1 - Math.exp(-12 * dt);
      v.x += (v.tx - v.x) * alpha;
      v.y += (v.ty - v.y) * alpha;
      v.z += (v.tz - v.z) * alpha;
      v.yaw += shortestAngle(v.yaw, v.tYaw) * Math.min(1, dt * 12);
      v.speed += (v.tSpeed - v.speed) * alpha;
      v.steer += (v.tSteer - v.steer) * alpha;
    }

    const wheelR =
      v.kind === "armored" ? 0.62 : v.kind === "sports" || v.kind === "moto" ? 0.42 : 0.5;
    v.wheelSpin += (v.speed / Math.max(0.3, wheelR)) * dt;

    for (const wm of wheelMeshesRef.current) {
      if (wm) wm.rotation.x = v.wheelSpin;
    }
    if (frontLeftPivotRef.current) frontLeftPivotRef.current.rotation.y = v.steer * 0.48;
    if (frontRightPivotRef.current) frontRightPivotRef.current.rotation.y = v.steer * 0.48;

    if (bodyGroupRef.current) {
      const speedNorm = Math.min(1, Math.abs(v.speed) / 28);
      const bob =
        v.driverId !== null
          ? Math.sin(state.clock.elapsedTime * (8 + speedNorm * 14)) * (0.015 + speedNorm * 0.035)
          : 0;
      bodyGroupRef.current.position.y = bob;
      const targetRoll =
        v.kind === "moto" ? -v.steer * speedNorm * 0.42 : v.steer * speedNorm * 0.085;
      v.roll += (targetRoll - v.roll) * Math.min(1, dt * 9);
      bodyGroupRef.current.rotation.z = v.roll;
      bodyGroupRef.current.rotation.x = v.braking && Math.abs(v.speed) > 2 ? 0.045 : 0;
    }

    const headIntensity = v.headlights ? 2.4 : 0.05;
    if (headLightLeftRef.current) headLightLeftRef.current.emissiveIntensity = headIntensity;
    if (headLightRightRef.current) headLightRightRef.current.emissiveIntensity = headIntensity;

    const brakeIntensity = v.braking ? 3.2 : 0.35;
    if (brakeLightLeftRef.current) brakeLightLeftRef.current.emissiveIntensity = brakeIntensity;
    if (brakeLightRightRef.current) brakeLightRightRef.current.emissiveIntensity = brakeIntensity;

    if (driverSeatedRef.current) {
      driverSeatedRef.current.visible = v.driverId !== null;
    }

    rootRef.current.position.set(v.x, v.y, v.z);
    rootRef.current.rotation.set(v.pitch, v.yaw, 0, "YXZ");
  });

  if (kind === "moto") {
    return (
      <group ref={rootRef} name={`vehicle-${vehicleId}`}>
        <group ref={frontLeftPivotRef} position={[0, 0.42, 1.05]}>
          <WheelMesh radius={0.42} width={0.22} assignRef={assignWheel(0)} />
        </group>
        <group position={[0, 0.42, -1.0]}>
          <WheelMesh radius={0.44} width={0.26} assignRef={assignWheel(1)} />
        </group>

        <group ref={bodyGroupRef}>
          <mesh position={[0, 0.78, 0.12]} castShadow>
            <boxGeometry args={[0.42, 0.42, 1.5]} />
            <meshStandardMaterial color={spec.bodyColor} roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={[0, 1.02, 0.32]} castShadow>
            <boxGeometry args={[0.46, 0.24, 0.65]} />
            <meshStandardMaterial color={spec.accentColor} roughness={0.3} metalness={0.45} />
          </mesh>
          <mesh position={[0, 1.08, 0.85]} rotation={[-0.4, 0, 0]} castShadow>
            <boxGeometry args={[0.38, 0.46, 0.32]} />
            <meshStandardMaterial color={spec.bodyColor} roughness={0.35} metalness={0.6} />
          </mesh>
          <mesh position={[0, 1.24, 0.68]}>
            <boxGeometry args={[0.88, 0.06, 0.08]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.94, -0.35]}>
            <boxGeometry args={[0.38, 0.14, 0.85]} />
            <meshStandardMaterial color="#111827" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.08, 1.04]}>
            <boxGeometry args={[0.24, 0.14, 0.06]} />
            <meshStandardMaterial
              ref={headLightLeftRef}
              color="#fef08a"
              emissive="#fef08a"
              emissiveIntensity={2.2}
            />
          </mesh>
          <mesh position={[0, 0.96, -0.84]}>
            <boxGeometry args={[0.26, 0.1, 0.06]} />
            <meshStandardMaterial
              ref={brakeLightLeftRef}
              color="#7f1d1d"
              emissive="#ef4444"
              emissiveIntensity={0.4}
            />
          </mesh>
          <SeatedDriverFigure position={[0, 0.95, -0.25]} assignRef={assignDriver} />
        </group>
      </group>
    );
  }

  const isSports = kind === "sports";
  const isArmored = kind === "armored";
  const isPickup = kind === "pickup";
  const isBuggy = kind === "buggy";

  const wheelRadius = isSports ? 0.42 : isArmored ? 0.62 : isBuggy ? 0.52 : 0.5;
  const wheelWidth = isSports ? 0.3 : isArmored ? 0.42 : 0.34;
  const trackX = isArmored ? 1.38 : isSports ? 1.08 : 1.15;
  const frontZ = isArmored ? 2.05 : isPickup ? 1.75 : isSports ? 1.55 : 1.48;
  const rearZ = isArmored ? -2.0 : isPickup ? -1.65 : isSports ? -1.48 : -1.42;
  const bodyY = isSports ? 0.68 : isArmored ? 1.18 : 0.88;
  const bodyW = isArmored ? 2.55 : isSports ? 2.05 : isBuggy ? 1.78 : 2.12;
  const bodyL = isArmored ? 5.6 : isPickup ? 4.9 : isSports ? 4.55 : isBuggy ? 3.8 : 4.25;

  return (
    <group ref={rootRef} name={`vehicle-${vehicleId}`}>
      <group ref={frontLeftPivotRef} position={[-trackX, wheelRadius, frontZ]}>
        <WheelMesh radius={wheelRadius} width={wheelWidth} assignRef={assignWheel(0)} />
      </group>
      <group ref={frontRightPivotRef} position={[trackX, wheelRadius, frontZ]}>
        <WheelMesh radius={wheelRadius} width={wheelWidth} assignRef={assignWheel(1)} />
      </group>
      <group position={[-trackX, wheelRadius, rearZ]}>
        <WheelMesh radius={wheelRadius} width={wheelWidth} assignRef={assignWheel(2)} />
      </group>
      <group position={[trackX, wheelRadius, rearZ]}>
        <WheelMesh radius={wheelRadius} width={wheelWidth} assignRef={assignWheel(3)} />
      </group>
      {isArmored ? (
        <>
          <group position={[-trackX, wheelRadius, 0.05]}>
            <WheelMesh radius={wheelRadius} width={wheelWidth} assignRef={assignWheel(4)} />
          </group>
          <group position={[trackX, wheelRadius, 0.05]}>
            <WheelMesh radius={wheelRadius} width={wheelWidth} assignRef={assignWheel(5)} />
          </group>
        </>
      ) : null}

      <group ref={bodyGroupRef}>
        <mesh position={[0, bodyY, 0]} castShadow receiveShadow>
          <boxGeometry args={[bodyW, isSports ? 0.56 : isArmored ? 0.92 : 0.72, bodyL]} />
          <meshStandardMaterial
            color={spec.bodyColor}
            roughness={isSports ? 0.25 : 0.58}
            metalness={isSports ? 0.72 : 0.35}
          />
        </mesh>

        <mesh position={[0, bodyY - 0.16, bodyL * 0.5 + 0.06]} castShadow>
          <boxGeometry args={[bodyW * 0.94, 0.24, 0.22]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.5} />
        </mesh>

        {isBuggy ? (
          <>
            <mesh position={[-0.74, 1.62, -0.15]} castShadow>
              <boxGeometry args={[0.1, 0.92, 0.1]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
            </mesh>
            <mesh position={[0.74, 1.62, -0.15]} castShadow>
              <boxGeometry args={[0.1, 0.92, 0.1]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
            </mesh>
            <mesh position={[0, 2.04, -0.25]} castShadow>
              <boxGeometry args={[1.58, 0.1, 1.75]} />
              <meshStandardMaterial color={spec.accentColor} metalness={0.45} roughness={0.4} />
            </mesh>
          </>
        ) : isPickup ? (
          <>
            <mesh position={[0, 1.66, 0.45]} castShadow>
              <boxGeometry args={[1.96, 0.88, 1.95]} />
              <meshStandardMaterial color={spec.bodyColor} roughness={0.5} metalness={0.35} />
            </mesh>
            <mesh position={[0, 1.68, 1.43]}>
              <boxGeometry args={[1.72, 0.62, 0.08]} />
              <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.85} />
            </mesh>
            <mesh position={[-0.96, 1.38, -1.42]} castShadow>
              <boxGeometry args={[0.18, 0.42, 1.9]} />
              <meshStandardMaterial color={spec.bodyColor} roughness={0.55} />
            </mesh>
            <mesh position={[0.96, 1.38, -1.42]} castShadow>
              <boxGeometry args={[0.18, 0.42, 1.9]} />
              <meshStandardMaterial color={spec.bodyColor} roughness={0.55} />
            </mesh>
            <mesh position={[0, 1.38, -2.35]} castShadow>
              <boxGeometry args={[2.08, 0.42, 0.18]} />
              <meshStandardMaterial color={spec.bodyColor} roughness={0.55} />
            </mesh>
          </>
        ) : isArmored ? (
          <>
            <mesh position={[0, 1.95, -0.15]} castShadow>
              <boxGeometry args={[2.22, 0.72, 3.85]} />
              <meshStandardMaterial color="#1e293b" roughness={0.62} metalness={0.55} />
            </mesh>
            <mesh position={[0, 2.52, -0.3]} castShadow>
              <cylinderGeometry args={[0.68, 0.82, 0.46, 8]} />
              <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.6} />
            </mesh>
            <mesh position={[0, 2.55, 0.72]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.11, 1.55, 8]} />
              <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.98, 1.79]}>
              <boxGeometry args={[1.6, 0.24, 0.08]} />
              <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.6} />
            </mesh>
          </>
        ) : isSports ? (
          <>
            <mesh position={[0, 1.24, -0.12]} castShadow>
              <boxGeometry args={[1.68, 0.56, 2.15]} />
              <meshStandardMaterial color="#0f172a" roughness={0.12} metalness={0.9} />
            </mesh>
            <mesh position={[0, 1.28, -2.05]} castShadow>
              <boxGeometry args={[1.98, 0.09, 0.36]} />
              <meshStandardMaterial color="#111827" roughness={0.35} metalness={0.65} />
            </mesh>
            <mesh position={[-0.72, 1.1, -2.05]}>
              <boxGeometry args={[0.1, 0.32, 0.18]} />
              <meshStandardMaterial color="#111827" />
            </mesh>
            <mesh position={[0.72, 1.1, -2.05]}>
              <boxGeometry args={[0.1, 0.32, 0.18]} />
              <meshStandardMaterial color="#111827" />
            </mesh>
          </>
        ) : (
          <>
            <mesh position={[0, 1.68, -0.22]} castShadow>
              <boxGeometry args={[1.9, 0.86, 2.25]} />
              <meshStandardMaterial color="#273222" roughness={0.75} metalness={0.2} />
            </mesh>
            <mesh position={[0, 1.66, 0.92]}>
              <boxGeometry args={[1.68, 0.58, 0.08]} />
              <meshStandardMaterial color="#0f172a" roughness={0.18} metalness={0.85} />
            </mesh>
            <mesh position={[0, 1.15, -bodyL * 0.5 - 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.24, 12]} />
              <meshStandardMaterial color="#181c24" roughness={0.88} />
            </mesh>
          </>
        )}

        <mesh position={[-bodyW * 0.34, bodyY + 0.06, bodyL * 0.5 + 0.02]}>
          <boxGeometry args={[0.34, 0.18, 0.06]} />
          <meshStandardMaterial
            ref={headLightLeftRef}
            color="#fef08a"
            emissive="#fef08a"
            emissiveIntensity={2.2}
          />
        </mesh>
        <mesh position={[bodyW * 0.34, bodyY + 0.06, bodyL * 0.5 + 0.02]}>
          <boxGeometry args={[0.34, 0.18, 0.06]} />
          <meshStandardMaterial
            ref={headLightRightRef}
            color="#fef08a"
            emissive="#fef08a"
            emissiveIntensity={2.2}
          />
        </mesh>

        <mesh position={[-bodyW * 0.36, bodyY + 0.08, -bodyL * 0.5 - 0.02]}>
          <boxGeometry args={[0.38, 0.16, 0.06]} />
          <meshStandardMaterial
            ref={brakeLightLeftRef}
            color="#7f1d1d"
            emissive="#ef4444"
            emissiveIntensity={0.4}
          />
        </mesh>
        <mesh position={[bodyW * 0.36, bodyY + 0.08, -bodyL * 0.5 - 0.02]}>
          <boxGeometry args={[0.38, 0.16, 0.06]} />
          <meshStandardMaterial
            ref={brakeLightRightRef}
            color="#7f1d1d"
            emissive="#ef4444"
            emissiveIntensity={0.4}
          />
        </mesh>

        <SeatedDriverFigure
          position={[isBuggy ? 0 : -0.42, bodyY + 0.18, 0.15]}
          assignRef={assignDriver}
        />
      </group>
    </group>
  );
}
