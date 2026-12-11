import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

import { playLandThud, unlockAudio } from "../audio";
import { handleInteractKey, initSoloMatchSession } from "../battle/matchSession";
import { useMatch } from "../battle/matchStore";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { emitPlayerStateIfDue } from "../multiplayer/socketClient";
import { RobotModel } from "../scene/Hero";
import { useGame } from "../store";
import { useVehicles } from "../vehicles/vehicleStore";
import { useInventory } from "../weapons/inventoryStore";
import { getActiveWeapon, WEAPON_CATALOG } from "../weapons/weaponData";
import { computeLocomotionState, createDefaultAnimRuntime } from "./characterAnim";
import { getFloorSlabHeight, resolveCameraCollision, resolvePlayerCollisions } from "./mapCollision";
import { WATER_Y, WORLD_RADIUS } from "./mapData";
import { getNearestLocation, getWalkableSurfaceHeight } from "./mapTerrain";
import { playerRuntime } from "./playerState";
import { ISLAND_SUN_DIR } from "./WorldEnvironment";

const WALK_SPEED = 5.4;
const RUN_SPEED = 10.8;
const SPRINT_SPEED = 18.8;
const JUMP_VELOCITY = 10.4;
const GRAVITY = 25.0;
const PLAYER_RADIUS = 0.65;
const PLAYER_HEIGHT = 1.95;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER_TIME = 0.12;

// Reusable scratch vectors outside useFrame to keep zero GC allocations in render loop
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _sunTarget = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function isGameplayBlocked(): boolean {
  const g = useGame.getState();
  return (
    g.fullMapOpen ||
    g.paused ||
    g.inventoryOpen ||
    g.settingsOpen ||
    useMultiplayer.getState().multiplayerOpen ||
    useMatch.getState().matchPhase !== "active"
  );
}

export function PlayerController() {
  const { gl } = useThree();
  const avatarRef = useRef<THREE.Group>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const localAnimRef = useRef(createDefaultAnimRuntime());

  const keysRef = useRef<Record<string, boolean>>({});
  const mouseRef = useRef({
    dragLook: false,
    leftDown: false,
    rightDown: false,
    lastX: 0,
    lastY: 0,
    movedSinceDown: false,
  });
  const physicsRef = useRef({
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    wasGrounded: true,
    prevVy: 0,
    smoothVx: 0,
    smoothVz: 0,
  });
  const locTimerRef = useRef(0);
  const camSmoothRef = useRef({ shoulder: 0.86, dist: 5.8 });

  const quality = useGame((s) => s.quality);
  const skinIndex = useGame((s) => s.skinIndex);
  const cameraMode = useGame((s) => s.cameraMode);
  const setCurrentLocation = useGame((s) => s.setCurrentLocation);
  const toggleFullMap = useGame((s) => s.toggleFullMap);
  const toggleCameraMode = useGame((s) => s.toggleCameraMode);
  const togglePaused = useGame((s) => s.togglePaused);
  const toggleInventoryOpen = useGame((s) => s.toggleInventoryOpen);
  const activeWeaponId = useInventory((s) => getActiveWeapon(s.inventory)?.weaponId ?? null);

  // Initialize solo spawn, loot, AI opponents, safe zone & vehicles (preserving server state in multiplayer)
  useEffect(() => {
    if (!useMultiplayer.getState().inMultiplayerMatch) initSoloMatchSession();
    const initialLoc = getNearestLocation(playerRuntime.x, playerRuntime.z);
    setCurrentLocation(initialLoc?.id ?? null);
  }, [setCurrentLocation]);

  // PC keyboard, mouse camera, firing, aiming, weapon switch, pickup, inventory & pause controls
  useEffect(() => {
    const canvas = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;

      if (e.code === "Escape" && !e.repeat) {
        const g = useGame.getState();
        if (g.fullMapOpen) {
          g.setFullMapOpen(false);
        } else if (g.inventoryOpen) {
          g.setInventoryOpen(false);
        } else if (useMultiplayer.getState().multiplayerOpen) {
          useMultiplayer.getState().setMultiplayerOpen(false);
        } else {
          if (document.pointerLockElement === canvas) {
            document.exitPointerLock();
          }
          togglePaused();
        }
        return;
      }

      if (e.code === "Tab" || e.code === "KeyI") {
        e.preventDefault();
        if (!e.repeat && !useGame.getState().paused && !useMultiplayer.getState().multiplayerOpen) {
          if (document.pointerLockElement === canvas) document.exitPointerLock();
          toggleInventoryOpen();
        }
        return;
      }

      if (e.code === "KeyM" && !e.repeat && !useGame.getState().paused) {
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        toggleFullMap();
        return;
      }

      if (isGameplayBlocked()) return;

      if (e.code === "KeyV" && !e.repeat) {
        toggleCameraMode();
        return;
      }

      if (e.code === "Space" && !e.repeat) {
        physicsRef.current.jumpBufferTimer = JUMP_BUFFER_TIME;
      }

      // Weapon, Healing, Vehicle & Loot Controls
      if (!e.repeat) {
        const inv = useInventory.getState();
        if (e.code === "Digit1") inv.equipSlot("primary1");
        else if (e.code === "Digit2") inv.equipSlot("primary2");
        else if (e.code === "Digit3") inv.equipSlot("pistol");
        else if (e.code === "KeyR") inv.startReload();
        else if (e.code === "KeyH") inv.useBestHealing();
        else if (e.code === "KeyE") handleInteractKey();
      }

      keysRef.current[e.code] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (isGameplayBlocked() || useVehicles.getState().activeVehicleId !== null) return;
      unlockAudio();

      if (e.button === 2) {
        mouseRef.current.rightDown = true;
        useInventory.getState().setAiming(true);
        return;
      }
      if (e.button !== 0) return;

      mouseRef.current.leftDown = true;
      mouseRef.current.dragLook = true;
      mouseRef.current.lastX = e.clientX;
      mouseRef.current.lastY = e.clientY;
      mouseRef.current.movedSinceDown = false;

      // Fire immediately on left click when pointer-locked, or queue crisp click-fire on release if not dragging
      if (document.pointerLockElement === canvas) {
        useInventory.getState().triggerFire();
      } else {
        // Attempt pointer lock for seamless PC shooter mouse-look (gracefully falls back to drag-look if blocked)
        try {
          Promise.resolve(canvas.requestPointerLock?.()).catch(() => {
            // Drag-look fallback handles environments where pointer lock is restricted.
          });
        } catch {
          // Ignore pointer lock rejection.
        }
        useInventory.getState().triggerFire();
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (isGameplayBlocked()) return;
      const sens = useGame.getState().mouseSensitivity;

      if (document.pointerLockElement === canvas) {
        playerRuntime.yaw -= e.movementX * 0.0024 * sens;
        playerRuntime.pitch = Math.max(
          -0.42,
          Math.min(1.08, playerRuntime.pitch + e.movementY * 0.0021 * sens),
        );
        return;
      }

      if (!mouseRef.current.dragLook) return;
      const dx = e.clientX - mouseRef.current.lastX;
      const dy = e.clientY - mouseRef.current.lastY;
      if (Math.hypot(dx, dy) > 3) mouseRef.current.movedSinceDown = true;
      mouseRef.current.lastX = e.clientX;
      mouseRef.current.lastY = e.clientY;
      playerRuntime.yaw -= dx * 0.0046 * sens;
      playerRuntime.pitch = Math.max(
        -0.42,
        Math.min(1.08, playerRuntime.pitch + dy * 0.004 * sens),
      );
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        mouseRef.current.leftDown = false;
        mouseRef.current.dragLook = false;
      }
      if (e.button === 2) {
        mouseRef.current.rightDown = false;
        useInventory.getState().setAiming(false);
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      if (isGameplayBlocked()) return;
      if (e.shiftKey) {
        // Shift + Wheel adjusts third-person camera distance
        const cur = useGame.getState().cameraDistance;
        useGame.getState().setCameraDistance(cur + Math.sign(e.deltaY) * 0.5);
      } else if (Math.abs(e.deltaY) > 4) {
        // Mouse wheel switches weapons
        useInventory.getState().cycleWeapon(e.deltaY > 0 ? 1 : -1);
      }
    };

    const onBlur = () => {
      keysRef.current = {};
      mouseRef.current.dragLook = false;
      mouseRef.current.leftDown = false;
      mouseRef.current.rightDown = false;
      useInventory.getState().setAiming(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", onBlur);
    canvas.addEventListener("mousedown", onMouseDown);
    canvas.addEventListener("contextmenu", onContextMenu);
    canvas.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [gl, toggleFullMap, toggleCameraMode, togglePaused, toggleInventoryOpen]);

  useFrame(({ camera }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const blocked = isGameplayBlocked();
    const gState = useGame.getState();
    const invState = useInventory.getState();

    // Advance weapon reload, healing, recoil & equip timers
    invState.tickWeaponTimers(dt);

    // Yield movement & camera to VehiclesLayer while driving a vehicle
    if (useVehicles.getState().activeVehicleId !== null) {
      if (avatarRef.current) avatarRef.current.visible = false;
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
      emitPlayerStateIfDue(performance.now());
      return;
    }

    // Full-auto sustained fire (PC Left Mouse or Mobile Fire button)
    const activeWep = getActiveWeapon(invState.inventory);
    const isAuto = activeWep ? WEAPON_CATALOG[activeWep.weaponId].automatic : false;
    if (!blocked && ((mouseRef.current.leftDown && isAuto) || playerRuntime.touchFire)) {
      invState.triggerFire();
      if (!isAuto && playerRuntime.touchFire) playerRuntime.touchFire = false;
    }

    // Apply touch look deltas scaled by sensitivity
    if (!blocked && (playerRuntime.lookDeltaX !== 0 || playerRuntime.lookDeltaY !== 0)) {
      const sens = gState.mouseSensitivity;
      playerRuntime.yaw -= playerRuntime.lookDeltaX * 0.0052 * sens;
      playerRuntime.pitch = Math.max(
        -0.42,
        Math.min(1.08, playerRuntime.pitch + playerRuntime.lookDeltaY * 0.0044 * sens),
      );
      playerRuntime.lookDeltaX = 0;
      playerRuntime.lookDeltaY = 0;
    }

    // Solo-only fast-deploy teleport (disabled in server-authoritative multiplayer)
    if (playerRuntime.pendingTeleport) {
      if (!useMultiplayer.getState().inMultiplayerMatch) {
        const { x, z } = playerRuntime.pendingTeleport;
        playerRuntime.x = x;
        playerRuntime.z = z;
        playerRuntime.y = Math.max(WATER_Y + 0.5, getWalkableSurfaceHeight(x, z)) + 0.25;
        playerRuntime.vy = 0;
        playerRuntime.grounded = true;
        const loc = getNearestLocation(x, z);
        setCurrentLocation(loc?.id ?? null);
      }
      playerRuntime.pendingTeleport = null;
    }

    const keys = keysRef.current;
    const aiming = invState.aiming || playerRuntime.touchAim;

    let inputForward = 0;
    let inputRight = 0;
    if (!blocked) {
      if (keys["KeyW"] || keys["ArrowUp"]) inputForward += 1;
      if (keys["KeyS"] || keys["ArrowDown"]) inputForward -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) inputRight += 1;
      if (keys["KeyA"] || keys["ArrowLeft"]) inputRight -= 1;
      inputForward += playerRuntime.joyY;
      inputRight += playerRuntime.joyX;
    }

    const mag = Math.hypot(inputForward, inputRight);
    const slowWalk = !blocked && (Boolean(keys["AltLeft"] || keys["AltRight"] || keys["KeyC"]) || aiming || (mag > 0.06 && mag < 0.48));
    const wantSprint =
      !blocked &&
      !aiming &&
      !slowWalk &&
      (Boolean(keys["ShiftLeft"] || keys["ShiftRight"]) || playerRuntime.touchSprint);

    let targetVx = 0;
    let targetVz = 0;
    if (mag > 0.06) {
      const norm = Math.min(1, mag);
      const nf = inputForward / mag;
      const nr = inputRight / mag;
      const sinY = Math.sin(playerRuntime.yaw);
      const cosY = Math.cos(playerRuntime.yaw);
      const dirX = -sinY * nf + cosY * nr;
      const dirZ = -cosY * nf - sinY * nr;
      const maxSpeed = wantSprint ? SPRINT_SPEED : slowWalk ? WALK_SPEED : RUN_SPEED;
      const moveSpeed = maxSpeed * (slowWalk && mag < 0.48 ? Math.max(0.55, norm * 1.4) : norm);
      targetVx = dirX * moveSpeed;
      targetVz = dirZ * moveSpeed;

      // Rotate character smoothly toward movement direction (or toward camera forward when aiming/firing)
      const faceYaw = aiming || invState.firingTimer > 0 ? playerRuntime.yaw + Math.PI : Math.atan2(dirX, dirZ);
      playerRuntime.charYaw += shortestAngleDiff(playerRuntime.charYaw, faceYaw) * Math.min(1, dt * 13);
    } else if (aiming || invState.firingTimer > 0) {
      const aimYaw = playerRuntime.yaw + Math.PI;
      playerRuntime.charYaw += shortestAngleDiff(playerRuntime.charYaw, aimYaw) * Math.min(1, dt * 15);
    }

    // Smooth ground/air horizontal acceleration & braking
    const accelRate = playerRuntime.grounded ? (mag > 0.06 ? 13.5 : 15.0) : 4.2;
    const blend = 1 - Math.exp(-accelRate * dt);
    physicsRef.current.smoothVx += (targetVx - physicsRef.current.smoothVx) * blend;
    physicsRef.current.smoothVz += (targetVz - physicsRef.current.smoothVz) * blend;

    const vx = Math.abs(physicsRef.current.smoothVx) < 0.05 ? 0 : physicsRef.current.smoothVx;
    const vz = Math.abs(physicsRef.current.smoothVz) < 0.05 ? 0 : physicsRef.current.smoothVz;
    const horizSpeed = Math.hypot(vx, vz);

    playerRuntime.vx = vx;
    playerRuntime.vz = vz;
    playerRuntime.speed = horizSpeed;
    playerRuntime.moving = horizSpeed > 0.45;
    playerRuntime.sprinting = wantSprint && horizSpeed > 12.2;

    // Coyote time & jump buffering
    if (playerRuntime.grounded) {
      physicsRef.current.coyoteTimer = COYOTE_TIME;
    } else {
      physicsRef.current.coyoteTimer = Math.max(0, physicsRef.current.coyoteTimer - dt);
    }

    if (!blocked && playerRuntime.touchJumpQueued) {
      physicsRef.current.jumpBufferTimer = JUMP_BUFFER_TIME;
      playerRuntime.touchJumpQueued = false;
    } else {
      physicsRef.current.jumpBufferTimer = Math.max(0, physicsRef.current.jumpBufferTimer - dt);
    }

    if (!blocked && physicsRef.current.jumpBufferTimer > 0 && physicsRef.current.coyoteTimer > 0) {
      playerRuntime.vy = JUMP_VELOCITY;
      playerRuntime.grounded = false;
      physicsRef.current.coyoteTimer = 0;
      physicsRef.current.jumpBufferTimer = 0;
    }

    // Horizontal motion + coastline boundary + building wall-sliding collision
    let nextX = playerRuntime.x + vx * dt;
    let nextZ = playerRuntime.z + vz * dt;
    const maxR = WORLD_RADIUS - 12;
    const distFromCenter = Math.hypot(nextX, nextZ);
    if (distFromCenter > maxR) {
      const pull = maxR / distFromCenter;
      nextX *= pull;
      nextZ *= pull;
    }

    const nextTerrainH = getWalkableSurfaceHeight(nextX, nextZ);
    if (nextTerrainH < WATER_Y - 1.15) {
      nextX = playerRuntime.x;
      nextZ = playerRuntime.z;
    }

    const resolved = resolvePlayerCollisions(nextX, playerRuntime.y, nextZ, PLAYER_RADIUS, PLAYER_HEIGHT);
    playerRuntime.x = resolved.x;
    playerRuntime.z = resolved.z;

    // Vertical gravity & ground/floor-slab detection
    let groundY = getWalkableSurfaceHeight(playerRuntime.x, playerRuntime.z);
    const slabY = getFloorSlabHeight(playerRuntime.x, playerRuntime.z, playerRuntime.y);
    if (slabY !== null && slabY > groundY) groundY = slabY;
    groundY = Math.max(groundY, WATER_Y - 0.9);

    physicsRef.current.prevVy = playerRuntime.vy;
    playerRuntime.vy -= GRAVITY * dt;
    playerRuntime.y += playerRuntime.vy * dt;

    if (playerRuntime.y <= groundY) {
      playerRuntime.y = groundY;
      if (!physicsRef.current.wasGrounded && physicsRef.current.prevVy < -4.2) {
        playerRuntime.landTimer = 0.24;
        playLandThud(Math.min(1, Math.abs(physicsRef.current.prevVy) / 16));
      }
      playerRuntime.vy = 0;
      playerRuntime.grounded = true;
    } else if (playerRuntime.y > groundY + 0.32) {
      playerRuntime.grounded = false;
    }
    physicsRef.current.wasGrounded = playerRuntime.grounded;
    playerRuntime.landTimer = Math.max(0, playerRuntime.landTimer - dt);

    // Update character locomotion & weapon animation runtime
    const loco = computeLocomotionState(
      horizSpeed,
      playerRuntime.grounded,
      playerRuntime.vy,
      playerRuntime.sprinting,
      playerRuntime.landTimer,
    );
    playerRuntime.locomotion = loco;

    const anim = localAnimRef.current;
    anim.locomotion = loco;
    anim.speed = horizSpeed;
    anim.grounded = playerRuntime.grounded;
    anim.vy = playerRuntime.vy;
    anim.landTimer = playerRuntime.landTimer;
    anim.weaponId = activeWep?.weaponId ?? null;
    anim.firingTimer = invState.firingTimer;
    anim.reloadProgress = invState.reloading ? invState.reloadProgress : 0;
    anim.equipProgress = invState.equipProgress;
    anim.aiming = aiming;
    anim.aimPitch = playerRuntime.pitch;

    if (avatarRef.current) {
      avatarRef.current.position.set(playerRuntime.x, playerRuntime.y, playerRuntime.z);
      avatarRef.current.rotation.y = playerRuntime.charYaw;
      avatarRef.current.visible = cameraMode === "third-person";
    }

    // Smooth Over-the-Shoulder Third-Person Camera with Collision Detection & ADS Zoom
    const sinY = Math.sin(playerRuntime.yaw);
    const cosY = Math.cos(playerRuntime.yaw);
    const cosP = Math.cos(playerRuntime.pitch);
    const sinP = Math.sin(playerRuntime.pitch);

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = aiming
        ? activeWep?.weaponId === "longshot-sr"
          ? 26
          : 41
        : playerRuntime.sprinting
          ? 60
          : 55;
      if (Math.abs(camera.fov - targetFov) > 0.08) {
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-10 * dt));
        camera.updateProjectionMatrix();
      }
    }

    if (cameraMode === "first-person") {
      _camGoal.set(playerRuntime.x, playerRuntime.y + 1.72, playerRuntime.z);
      _lookGoal.set(
        playerRuntime.x - sinY * cosP * 14,
        playerRuntime.y + 1.72 - sinP * 14,
        playerRuntime.z - cosY * cosP * 14,
      );
      camera.position.lerp(_camGoal, 1 - Math.exp(-22 * dt));
      camera.lookAt(_lookGoal);
    } else {
      // Smoothly damped over-the-right-shoulder tactical camera keeping character & two-handed weapon clearly framed
      const targetShoulder = aiming ? 0.64 : 0.86;
      const targetDist = aiming ? Math.min(3.35, gState.cameraDistance * 0.56) : gState.cameraDistance;
      const camEase = 1 - Math.exp(-11 * dt);
      camSmoothRef.current.shoulder += (targetShoulder - camSmoothRef.current.shoulder) * camEase;
      camSmoothRef.current.dist += (targetDist - camSmoothRef.current.dist) * camEase;

      const shoulderOffset = camSmoothRef.current.shoulder;
      const boomDist = camSmoothRef.current.dist;

      const pivotX = playerRuntime.x + cosY * shoulderOffset;
      const pivotY = playerRuntime.y + (aiming ? 1.54 : 1.58);
      const pivotZ = playerRuntime.z - sinY * shoulderOffset;

      const desiredX = pivotX + sinY * cosP * boomDist;
      const desiredY = pivotY + 0.3 + sinP * boomDist;
      const desiredZ = pivotZ + cosY * cosP * boomDist;

      // Prevent camera from clipping inside buildings or under terrain
      const safeCam = resolveCameraCollision(
        pivotX,
        pivotY,
        pivotZ,
        desiredX,
        desiredY,
        desiredZ,
        getWalkableSurfaceHeight,
      );

      _camGoal.set(safeCam.x, safeCam.y, safeCam.z);
      _lookGoal.set(
        pivotX - sinY * cosP * 16,
        pivotY - sinP * 12,
        pivotZ - cosY * cosP * 16,
      );

      camera.position.lerp(_camGoal, 1 - Math.exp(-15 * dt));
      camera.lookAt(_lookGoal);
    }

    // Crisp directional shadow frustum centered on player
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

    // Low-frequency named location update
    locTimerRef.current += dt;
    if (locTimerRef.current >= 0.25) {
      locTimerRef.current = 0;
      const loc = getNearestLocation(playerRuntime.x, playerRuntime.z);
      const nextId = loc?.id ?? null;
      if (nextId !== gState.currentLocation) {
        setCurrentLocation(nextId);
      }
    }

    // Optimized authoritative Socket.IO sync (20Hz moving, 2Hz idle heartbeat)
    emitPlayerStateIfDue(performance.now());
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

      {/* Playable Articulated Robot Explorer with Equipped 3D Weapon */}
      <group ref={avatarRef}>
        <RobotModel
          skinIndex={skinIndex}
          equippedWeapon={activeWeaponId}
          animRef={localAnimRef}
        />
      </group>
    </>
  );
}
