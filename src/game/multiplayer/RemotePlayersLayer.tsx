import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { computeSpatialAudio, playFootstep } from "../audio";
import { createDefaultAnimRuntime } from "../map/characterAnim";
import { playerRuntime } from "../map/playerState";
import type { CosmeticLoadout } from "../progression/cosmeticsCatalog";
import { RobotModel } from "../scene/Hero";
import { WEAPON_CATALOG, type WeaponId } from "../weapons/weaponData";
import { getRemotePlayer, subscribeRemotePlayerIds } from "./remotePlayers";

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function drawNameplateCanvas(canvas: HTMLCanvasElement, username: string, health: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = "rgba(8, 13, 18, 0.82)";
  ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(10, 8, w - 20, h - 16, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = "700 28px Rajdhani, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f4efe4";
  ctx.fillText(username, w / 2, 34);

  const barX = 28;
  const barY = 56;
  const barW = w - 56;
  const barH = 12;
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.fill();

  const ratio = Math.max(0, Math.min(1, health / 100));
  ctx.fillStyle = ratio > 0.5 ? "#34d399" : ratio > 0.25 ? "#fbbf24" : "#f87171";
  ctx.beginPath();
  ctx.roundRect(barX, barY, Math.max(4, barW * ratio), barH, 6);
  ctx.fill();
}

function RemotePlayerAvatar({ playerId }: { playerId: string }) {
  const rootRef = useRef<THREE.Group>(null);
  const animRef = useRef(createDefaultAnimRuntime());
  const stepTimerRef = useRef(0);

  const initial = getRemotePlayer(playerId);
  const [meta, setMeta] = useState<{
    username: string;
    skinIndex: number;
    health: number;
    equippedWeapon: WeaponId | null;
    cosmeticsKey: string;
    cosmetics: CosmeticLoadout | undefined;
  }>(() => ({
    username: initial?.username ?? "PLAYER",
    skinIndex: initial?.skinIndex ?? 0,
    health: initial?.health ?? 100,
    equippedWeapon: initial?.equippedWeapon ?? "pulse-pistol",
    cosmeticsKey: initial?.cosmetics ? JSON.stringify(initial.cosmetics) : "",
    cosmetics: initial?.cosmetics,
  }));
  const lastMetaRef = useRef(meta);

  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 84;
    drawNameplateCanvas(c, meta.username, meta.health);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [meta.username, meta.health]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useFrame((_, rawDelta) => {
    const p = getRemotePlayer(playerId);
    if (!p) return;

    const dt = Math.min(rawDelta, 0.05);
    const now = performance.now();

    // Smooth interpolation with short dead-reckoning lead
    const leadSec = Math.min(0.08, Math.max(0, (now - p.lastReceivedMs) / 1000));
    const goalX = p.tx + p.vx * leadSec;
    const goalY = p.ty + p.vy * leadSec * 0.4;
    const goalZ = p.tz + p.vz * leadSec;

    const distSq = (goalX - p.rx) ** 2 + (goalY - p.ry) ** 2 + (goalZ - p.rz) ** 2;
    if (distSq > 25 * 25) {
      p.rx = goalX;
      p.ry = goalY;
      p.rz = goalZ;
      p.rYaw = p.charYaw;
    } else {
      const alpha = 1 - Math.exp(-14 * dt);
      p.rx += (goalX - p.rx) * alpha;
      p.ry += (goalY - p.ry) * alpha;
      p.rz += (goalZ - p.rz) * alpha;
      p.rYaw += shortestAngleDiff(p.rYaw, p.charYaw) * Math.min(1, dt * 14);
    }
    p.rAimPitch += (p.aimPitch - p.rAimPitch) * Math.min(1, dt * 14);

    // Advance remote animation timers
    p.firingTimer = Math.max(0, p.firingTimer - dt);
    p.landTimer = Math.max(0, p.landTimer - dt);
    p.equipProgress = Math.min(1, p.equipProgress + dt * 3.4);
    if (p.reloading) {
      const reloadDur = p.equippedWeapon ? WEAPON_CATALOG[p.equippedWeapon].reloadSec : 1.6;
      p.reloadProgress += dt / reloadDur;
      if (p.reloadProgress >= 1) {
        p.reloading = false;
        p.reloadProgress = 0;
      }
    } else {
      p.reloadProgress = 0;
    }

    if (rootRef.current) {
      rootRef.current.visible = p.alive && p.vehicleId === null;
      rootRef.current.position.set(p.rx, p.ry, p.rz);
      rootRef.current.rotation.y = p.rYaw;
    }

    const anim = animRef.current;
    anim.locomotion = p.landTimer > 0.01 && !p.moving ? "land" : p.locomotion;
    anim.speed = Math.hypot(p.vx, p.vz);
    anim.grounded = p.grounded;
    anim.vy = p.vy;
    anim.landTimer = p.landTimer;
    anim.weaponId = p.equippedWeapon;
    anim.firingTimer = p.firingTimer;
    anim.reloadProgress = p.reloadProgress;
    anim.equipProgress = p.equipProgress;
    anim.aiming = p.aiming;
    anim.aimPitch = p.rAimPitch;

    // 3D spatial footsteps for nearby moving players
    if (p.alive && p.grounded && p.vehicleId === null && anim.speed > 1.4) {
      stepTimerRef.current += dt;
      const stepEvery = p.sprinting ? 0.29 : 0.42;
      if (stepTimerRef.current >= stepEvery) {
        stepTimerRef.current = 0;
        const spatial = computeSpatialAudio(
          p.rx,
          p.rz,
          playerRuntime.x,
          playerRuntime.z,
          playerRuntime.yaw,
          42,
        );
        if (spatial.gain > 0.04) {
          playFootstep("grass", spatial.gain * 0.75, spatial.pan);
        }
      }
    }

    const nextCosmeticsKey = p.cosmetics ? JSON.stringify(p.cosmetics) : "";
    if (
      p.username !== lastMetaRef.current.username ||
      p.skinIndex !== lastMetaRef.current.skinIndex ||
      p.health !== lastMetaRef.current.health ||
      p.equippedWeapon !== lastMetaRef.current.equippedWeapon ||
      nextCosmeticsKey !== lastMetaRef.current.cosmeticsKey
    ) {
      const next = {
        username: p.username,
        skinIndex: p.skinIndex,
        health: p.health,
        equippedWeapon: p.equippedWeapon,
        cosmeticsKey: nextCosmeticsKey,
        cosmetics: p.cosmetics,
      };
      lastMetaRef.current = next;
      setMeta(next);
    }
  });

  return (
    <group ref={rootRef}>
      <RobotModel
        skinIndex={meta.skinIndex}
        equippedWeapon={meta.equippedWeapon}
        animRef={animRef}
        {...(meta.cosmetics ? { cosmetics: meta.cosmetics } : {})}
      />
      <sprite position={[0, 2.55, 0]} scale={[2.3, 0.62, 1]}>
        <spriteMaterial map={texture} transparent depthTest={true} depthWrite={false} />
      </sprite>
    </group>
  );
}

export function RemotePlayersLayer() {
  const [playerIds, setPlayerIds] = useState<string[]>([]);

  useEffect(() => {
    return subscribeRemotePlayerIds(setPlayerIds);
  }, []);

  if (playerIds.length === 0) return null;

  return (
    <group name="remote-players">
      {playerIds.map((id) => (
        <RemotePlayerAvatar key={id} playerId={id} />
      ))}
    </group>
  );
}
