import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

import { Hero } from "../scene/Hero";
import { useGame } from "../store";
import { getFloorSlabHeight, resolvePlayerCollisions } from "./mapCollision";
import { WATER_Y, WORLD_RADIUS } from "./mapData";
import { getNearestLocation, getWalkableSurfaceHeight } from "./mapTerrain";
import { playerRuntime, resetPlayerToDefault } from "./playerState";
import { ISLAND_SUN_DIR } from "./WorldEnvironment";

const WALK_SPEED = 10.5;
const SPRINT_SPEED = 19.5;
const JUMP_VELOCITY = 10.2;
const GRAVITY = 25.0;
const PLAYER_RADIUS = 0.65;
const PLAYER_HEIGHT = 1.95;

// Reusable scratch vectors outside useFrame to keep zero GC allocations in render loop
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _sunTarget = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function PlayerController() {
  const { gl } = useThree();
  const avatarRef = useRef<THREE.Group>(null);
  const avatarMeshRef = useRef<THREE.Group>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const camDistRef = useRef(7.2);
  const locTimerRef = useRef(0);
  const walkPhaseRef = useRef(0);

  const quality = useGame((s) => s.quality);
  const cameraMode = useGame((s) => s.cameraMode);
  const fullMapOpen = useGame((s) => s.fullMapOpen);
  const setCurrentLocation = useGame((s) => s.setCurrentLocation);
  const toggleFullMap = useGame((s) => s.toggleFullMap);
  const toggleCameraMode = useGame((s) => s.toggleCameraMode);

  useEffect(() => {
    resetPlayerToDefault();
    const initialLoc = getNearestLocation(playerRuntime.x, playerRuntime.z);
    setCurrentLocation(initialLoc?.id ?? null);
  }, [setCurrentLocation]);

  // Keyboard & mouse camera controls (pointer lock when available + seamless drag fallback)
  useEffect(() => {
    const canvas = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "KeyM" && !e.repeat) {
        toggleFullMap();
        return;
      }
      if (e.code === "KeyV" && !e.repeat) {
        toggleCameraMode();
        return;
      }
      if (e.code === "Escape" && useGame.getState().fullMapOpen) {
        useGame.getState().setFullMapOpen(false);
        return;
      }
      keysRef.current[e.code] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || useGame.getState().fullMapOpen) return;
      dragRef.current.active = true;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (useGame.getState().fullMapOpen) return;
      if (document.pointerLockElement === canvas) {
        playerRuntime.yaw -= e.movementX * 0.0028;
        playerRuntime.pitch = Math.max(-0.35, Math.min(1.05, playerRuntime.pitch + e.movementY * 0.0024));
        return;
      }
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      playerRuntime.yaw -= dx * 0.0052;
      playerRuntime.pitch = Math.max(-0.35, Math.min(1.05, playerRuntime.pitch + dy * 0.0044));
    };

    const onMouseUp = () => {
      dragRef.current.active = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (useGame.getState().fullMapOpen) return;
      camDistRef.current = Math.max(4.0, Math.min(13.5, camDistRef.current + e.deltaY * 0.004));
    };

    const onBlur = () => {
      keysRef.current = {};
      dragRef.current.active = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", onBlur);
    canvas.addEventListener("mousedown", onMouseDown);
    canvas.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [gl, toggleFullMap, toggleCameraMode]);

  useFrame(({ camera }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    // Apply touch look deltas
    if (playerRuntime.lookDeltaX !== 0 || playerRuntime.lookDeltaY !== 0) {
      playerRuntime.yaw -= playerRuntime.lookDeltaX * 0.0055;
      playerRuntime.pitch = Math.max(
        -0.35,
        Math.min(1.05, playerRuntime.pitch + playerRuntime.lookDeltaY * 0.0045),
      );
      playerRuntime.lookDeltaX = 0;
      playerRuntime.lookDeltaY = 0;
    }

    // Handle instant fast-deploy teleport from Full Map
    if (playerRuntime.pendingTeleport) {
      const { x, z } = playerRuntime.pendingTeleport;
      playerRuntime.x = x;
      playerRuntime.z = z;
      playerRuntime.y = Math.max(WATER_Y + 0.5, getWalkableSurfaceHeight(x, z)) + 0.25;
      playerRuntime.vy = 0;
      playerRuntime.grounded = true;
      playerRuntime.pendingTeleport = null;
      const loc = getNearestLocation(x, z);
      setCurrentLocation(loc?.id ?? null);
    }

    const keys = keysRef.current;
    const mapBlocked = useGame.getState().fullMapOpen;

    let inputForward = 0;
    let inputRight = 0;
    if (!mapBlocked) {
      if (keys["KeyW"] || keys["ArrowUp"]) inputForward += 1;
      if (keys["KeyS"] || keys["ArrowDown"]) inputForward -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) inputRight += 1;
      if (keys["KeyA"] || keys["ArrowLeft"]) inputRight -= 1;
      inputForward += playerRuntime.joyY;
      inputRight += playerRuntime.joyX;
    }

    const mag = Math.hypot(inputForward, inputRight);
    const sprinting =
      !mapBlocked &&
      (Boolean(keys["ShiftLeft"] || keys["ShiftRight"]) || playerRuntime.touchSprint || mag > 0.92);

    let vx = 0;
    let vz = 0;
    if (mag > 0.06) {
      const norm = Math.min(1, mag);
      const nf = inputForward / mag;
      const nr = inputRight / mag;
      // Camera forward on XZ from yaw: (-sin(yaw), -cos(yaw))
      const sinY = Math.sin(playerRuntime.yaw);
      const cosY = Math.cos(playerRuntime.yaw);
      const dirX = -sinY * nf + cosY * nr;
      const dirZ = -cosY * nf - sinY * nr;
      const moveSpeed = (sprinting ? SPRINT_SPEED : WALK_SPEED) * norm;
      vx = dirX * moveSpeed;
      vz = dirZ * moveSpeed;

      const targetYaw = Math.atan2(dirX, dirZ);
      playerRuntime.charYaw += shortestAngleDiff(playerRuntime.charYaw, targetYaw) * Math.min(1, dt * 11);
      playerRuntime.moving = true;
    } else {
      playerRuntime.moving = false;
    }

    playerRuntime.sprinting = sprinting && playerRuntime.moving;
    playerRuntime.vx = vx;
    playerRuntime.vz = vz;
    playerRuntime.speed = Math.hypot(vx, vz);

    // Jump input
    const wantJump = !mapBlocked && (Boolean(keys["Space"]) || playerRuntime.touchJumpQueued);
    playerRuntime.touchJumpQueued = false;
    if (wantJump && playerRuntime.grounded) {
      playerRuntime.vy = JUMP_VELOCITY;
      playerRuntime.grounded = false;
    }

    // Horizontal motion + natural ocean boundary + wall sliding collisions
    let nextX = playerRuntime.x + vx * dt;
    let nextZ = playerRuntime.z + vz * dt;

    // Keep player inside the natural island coastline / shallow wading zone
    const maxR = WORLD_RADIUS - 12;
    const distFromCenter = Math.hypot(nextX, nextZ);
    if (distFromCenter > maxR) {
      const pull = maxR / distFromCenter;
      nextX *= pull;
      nextZ *= pull;
    }

    const nextTerrainH = getWalkableSurfaceHeight(nextX, nextZ);
    // Natural deep-water shore boundary: allow shallow beach wading, block deep swimming off island
    if (nextTerrainH < WATER_Y - 1.15) {
      nextX = playerRuntime.x;
      nextZ = playerRuntime.z;
    }

    const resolved = resolvePlayerCollisions(
      nextX,
      playerRuntime.y,
      nextZ,
      PLAYER_RADIUS,
      PLAYER_HEIGHT,
    );
    playerRuntime.x = resolved.x;
    playerRuntime.z = resolved.z;

    // Vertical physics against terrain, bridges, piers, and interior floor slabs
    let groundY = getWalkableSurfaceHeight(playerRuntime.x, playerRuntime.z);
    const slabY = getFloorSlabHeight(playerRuntime.x, playerRuntime.z, playerRuntime.y);
    if (slabY !== null && slabY > groundY) groundY = slabY;
    groundY = Math.max(groundY, WATER_Y - 0.9);

    playerRuntime.vy -= GRAVITY * dt;
    playerRuntime.y += playerRuntime.vy * dt;
    if (playerRuntime.y <= groundY) {
      playerRuntime.y = groundY;
      playerRuntime.vy = 0;
      playerRuntime.grounded = true;
    } else if (playerRuntime.y > groundY + 0.35) {
      playerRuntime.grounded = false;
    }

    // Update Robot avatar transform & walk bob animation
    if (avatarRef.current) {
      avatarRef.current.position.set(playerRuntime.x, playerRuntime.y, playerRuntime.z);
      avatarRef.current.rotation.y = playerRuntime.charYaw;
      avatarRef.current.visible = cameraMode === "third-person";
    }
    if (avatarMeshRef.current) {
      if (playerRuntime.moving && playerRuntime.grounded) {
        walkPhaseRef.current += dt * (playerRuntime.sprinting ? 14 : 9);
        avatarMeshRef.current.position.y = Math.abs(Math.sin(walkPhaseRef.current)) * 0.12;
        avatarMeshRef.current.rotation.z = Math.sin(walkPhaseRef.current) * 0.055;
      } else {
        avatarMeshRef.current.position.y *= Math.max(0, 1 - dt * 10);
        avatarMeshRef.current.rotation.z *= Math.max(0, 1 - dt * 10);
      }
    }

    // Smooth 3rd-person or 1st-person camera positioning
    const sinY = Math.sin(playerRuntime.yaw);
    const cosY = Math.cos(playerRuntime.yaw);
    const cosP = Math.cos(playerRuntime.pitch);
    const sinP = Math.sin(playerRuntime.pitch);

    if (cameraMode === "first-person") {
      _camGoal.set(playerRuntime.x, playerRuntime.y + 1.72, playerRuntime.z);
      _lookGoal.set(
        playerRuntime.x - sinY * cosP * 12,
        playerRuntime.y + 1.72 - sinP * 12,
        playerRuntime.z - cosY * cosP * 12,
      );
      camera.position.lerp(_camGoal, 1 - Math.exp(-22 * dt));
      camera.lookAt(_lookGoal);
    } else {
      const dist = camDistRef.current;
      const desiredX = playerRuntime.x + sinY * cosP * dist;
      const desiredZ = playerRuntime.z + cosY * cosP * dist;
      const camGround = getWalkableSurfaceHeight(desiredX, desiredZ);
      const desiredY = Math.max(camGround + 0.9, playerRuntime.y + 2.1 + sinP * dist);
      _camGoal.set(desiredX, desiredY, desiredZ);
      _lookGoal.set(playerRuntime.x, playerRuntime.y + 1.65, playerRuntime.z);
      camera.position.lerp(_camGoal, 1 - Math.exp(-12 * dt));
      camera.lookAt(_lookGoal);
    }

    // Follow player with crisp directional shadow frustum
    if (sunLightRef.current) {
      _sunTarget.set(playerRuntime.x, playerRuntime.y, playerRuntime.z);
      sunLightRef.current.target.position.copy(_sunTarget);
      sunLightRef.current.target.updateMatrixWorld();
      sunLightRef.current.position.set(
        playerRuntime.x + ISLAND_SUN_DIR.x * 130,
        playerRuntime.y + ISLAND_SUN_DIR.y * 130,
        playerRuntime.z + ISLAND_SUN_DIR.z * 130,
      );
    }

    // Low-frequency named location zone check (avoids per-frame store writes)
    locTimerRef.current += dt;
    if (locTimerRef.current >= 0.25) {
      locTimerRef.current = 0;
      const loc = getNearestLocation(playerRuntime.x, playerRuntime.z);
      const nextId = loc?.id ?? null;
      if (nextId !== useGame.getState().currentLocation) {
        setCurrentLocation(nextId);
      }
    }
  });

  const shadowMapSize = quality === "high" ? 2048 : 1024;

  return (
    <>
      <directionalLight
        ref={sunLightRef}
        color="#fff0d4"
        intensity={2.9}
        castShadow={quality !== "low"}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-near={10}
        shadow-camera-far={340}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
      />

      {/* Playable Robot Explorer */}
      <group ref={avatarRef} visible={!fullMapOpen || cameraMode === "third-person"}>
        <group ref={avatarMeshRef}>
          <Hero />
        </group>
      </group>
    </>
  );
}
