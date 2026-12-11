import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { playWeaponShot } from "../audio";
import { useAuth } from "../auth/authStore";
import { createDefaultAnimRuntime } from "../map/characterAnim";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { getRemotePlayersIterable } from "../multiplayer/remotePlayers";
import { RobotModel } from "../scene/Hero";
import { registerOnShotFiredHook } from "../weapons/inventoryStore";
import { WEAPON_CATALOG, type WeaponId } from "../weapons/weaponData";
import {
  countAliveCombatants,
  damageAiCombatant,
  findHitAiTarget,
  getAiCombatant,
  getAiCombatantsIterable,
  stepAiCombatants,
  subscribeAiCombatantIds,
} from "./aiOpponents";
import { useMatch } from "./matchStore";

let mpCombatHitSender: ((targetId: string, headshot: boolean) => void) | null = null;

export function registerMultiplayerHitSender(fn: ((targetId: string, headshot: boolean) => void) | null) {
  mpCombatHitSender = fn;
}

function drawBotPlate(canvas: HTMLCanvasElement, name: string, health: number, isAlly: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = "rgba(8, 12, 18, 0.84)";
  ctx.strokeStyle = isAlly ? "rgba(56, 189, 248, 0.75)" : "rgba(248, 113, 113, 0.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(10, 8, w - 20, h - 16, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = "700 26px Rajdhani, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isAlly ? "#bae6fd" : "#fecaca";
  ctx.fillText(name, w / 2, 32);

  const bx = 26;
  const by = 54;
  const bw = w - 52;
  const bh = 12;
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 5);
  ctx.fill();

  const ratio = Math.max(0, Math.min(1, health / 100));
  ctx.fillStyle = isAlly ? "#38bdf8" : ratio > 0.45 ? "#f97316" : "#ef4444";
  ctx.beginPath();
  ctx.roundRect(bx, by, Math.max(4, bw * ratio), bh, 5);
  ctx.fill();
}

function AiRobotUnit({ botId }: { botId: string }) {
  const groupRef = useRef<THREE.Group>(null);
  const animRef = useRef(createDefaultAnimRuntime());
  const initial = getAiCombatant(botId);

  const [meta, setMeta] = useState<{
    name: string;
    skinIndex: number;
    health: number;
    weaponId: WeaponId;
    isAlly: boolean;
  }>(() => ({
    name: initial?.name ?? "BOT",
    skinIndex: initial?.skinIndex ?? 0,
    health: initial?.health ?? 100,
    weaponId: initial?.weaponId ?? "vanguard-ar",
    isAlly: initial?.team === "ally",
  }));
  const lastHealthRef = useRef(meta.health);

  const plateTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 300;
    c.height = 80;
    drawBotPlate(c, meta.name, meta.health, meta.isAlly);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [meta.name, meta.health, meta.isAlly]);

  useEffect(() => {
    return () => {
      plateTex.dispose();
    };
  }, [plateTex]);

  useFrame(() => {
    const bot = getAiCombatant(botId);
    if (!bot || !bot.alive) return;
    if (groupRef.current) {
      groupRef.current.position.set(bot.x, bot.y, bot.z);
      groupRef.current.rotation.y = bot.yaw;
    }
    const anim = animRef.current;
    anim.locomotion = bot.locomotion;
    anim.speed = Math.hypot(bot.vx, bot.vz);
    anim.grounded = true;
    anim.vy = 0;
    anim.weaponId = bot.weaponId;
    anim.firingTimer = bot.firingTimer;
    anim.aiming = bot.firingTimer > 0;

    if (bot.health !== lastHealthRef.current) {
      lastHealthRef.current = bot.health;
      setMeta((prev) => ({ ...prev, health: bot.health }));
    }
  });

  return (
    <group ref={groupRef}>
      <RobotModel
        skinIndex={meta.skinIndex}
        equippedWeapon={meta.weaponId}
        animRef={animRef}
      />
      <sprite position={[0, 2.55, 0]} scale={[2.2, 0.58, 1]}>
        <spriteMaterial map={plateTex} transparent depthTest={true} depthWrite={false} />
      </sprite>
    </group>
  );
}

const rayDirVec = new THREE.Vector3();

function isWeaponIdKey(id: string): id is WeaponId {
  return (
    id === "vanguard-ar" ||
    id === "viper-smg" ||
    id === "breacher-sg" ||
    id === "longshot-sr" ||
    id === "pulse-pistol"
  );
}

/**
 * Steps battle royale match HUD timers, AI opponents/squadmates, and ray-hit weapon combat
 * for both solo matches and multiplayer remote targets.
 */
export function AiOpponentsLayer() {
  const camera = useThree((s) => s.camera);
  const [botIds, setBotIds] = useState<string[]>([]);
  const syncAccumRef = useRef(0);

  useEffect(() => {
    return subscribeAiCombatantIds(setBotIds);
  }, []);

  // Register weapon hit-detection hook whenever the player fires a shot
  useEffect(() => {
    registerOnShotFiredHook((rawWeaponId) => {
      const weaponId: WeaponId = isWeaponIdKey(rawWeaponId) ? rawWeaponId : "vanguard-ar";
      const spec = WEAPON_CATALOG[weaponId];
      camera.getWorldDirection(rayDirVec);
      const ox = camera.position.x;
      const oy = camera.position.y;
      const oz = camera.position.z;
      const dx = rayDirVec.x;
      const dy = rayDirVec.y;
      const dz = rayDirVec.z;

      if (useMultiplayer.getState().inMultiplayerMatch) {
        // Find closest live remote player along aim ray and send authoritative hit claim
        let bestId: string | null = null;
        let bestDist = spec.rangeMeters;
        let bestHeadshot = false;
        for (const rp of getRemotePlayersIterable()) {
          if (rp.health <= 0) continue;
          const tx = rp.rx - ox;
          const ty = rp.ry + 1.15 - oy;
          const tz = rp.rz - oz;
          const proj = tx * dx + ty * dy + tz * dz;
          if (proj <= 0.6 || proj > bestDist) continue;
          const px = ox + dx * proj;
          const py = oy + dy * proj;
          const pz = oz + dz * proj;
          const horizErr = Math.hypot(px - rp.rx, pz - rp.rz);
          const vertErr = py - (rp.ry + 1.1);
          const hitRadius = 1.1 + proj * 0.012;
          if (horizErr <= hitRadius && vertErr >= -1.2 && vertErr <= 1.25) {
            bestId = rp.id;
            bestDist = proj;
            bestHeadshot = vertErr > 0.45;
          }
        }
        if (bestId && mpCombatHitSender) {
          mpCombatHitSender(bestId, bestHeadshot);
        }
        return;
      }

      // Solo / AI battle royale hit resolution
      const hit = findHitAiTarget(ox, oy, oz, dx, dy, dz, spec.rangeMeters);
      if (!hit) return;
      const rawDmg = hit.headshot ? Math.round(spec.damage * 1.45) : spec.damage;
      const res = damageAiCombatant(hit.bot.id, rawDmg, false);
      if (!res.hit) return;

      const match = useMatch.getState();
      match.triggerHitMarker(res.actualDamage, res.eliminated);
      if (res.eliminated) {
        const myName = useAuth.getState().profile?.username ?? useMultiplayer.getState().username;
        match.pushKillFeed(myName, res.name, spec.shortName, false);
      }
    });

    return () => {
      registerOnShotFiredHook(null);
    };
  }, [camera]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const inMultiplayer = useMultiplayer.getState().inMultiplayerMatch;
    const match = useMatch.getState();

    match.tickBattleHud(dt, inMultiplayer);

    if (inMultiplayer) return;

    stepAiCombatants(dt, match.safeZone, match.matchPhase === "active", {
      onPlayerDamaged: (damage, attackerName, weaponName, ax, az) => {
        useMatch.getState().applyLocalPlayerDamage(damage, attackerName, weaponName, false, ax, az);
      },
      onBotEliminated: (killer, victim, weapon, isZone) => {
        useMatch.getState().pushKillFeed(killer, victim, weapon, isZone);
      },
      onShotSound: (category, dist) => {
        const atten = Math.max(0, 1 - dist / 120);
        if (atten > 0.06) playWeaponShot(category, atten * 0.65);
      },
    });

    syncAccumRef.current += dt;
    if (syncAccumRef.current >= 0.25) {
      syncAccumRef.current = 0;
      const curMatch = useMatch.getState();
      const { aliveTotal, aliveEnemies } = countAliveCombatants(curMatch.matchPhase === "active");
      if (aliveTotal !== curMatch.aliveCount) {
        curMatch.setAliveCount(aliveTotal);
      }

      // Update Duo/Squad ally HUD bars
      if (curMatch.teammates.length > 0) {
        const nextAllies = curMatch.teammates.map((tm) => {
          const live = getAiCombatant(tm.id);
          return live
            ? { id: tm.id, name: live.name, health: live.health, armor: live.armor, alive: live.alive }
            : tm;
        });
        curMatch.setTeammates(nextAllies);
      }

      // Victory Royale when all hostile AI opponents are eliminated!
      if (curMatch.matchPhase === "active" && aliveEnemies === 0) {
        // Verify at least one enemy existed in this match before awarding victory
        let hadBots = false;
        for (const c of getAiCombatantsIterable()) {
          if (c.team === "enemy") {
            hadBots = true;
            break;
          }
        }
        if (hadBots) {
          curMatch.finishMatch(true, 1);
        }
      }
    }
  });

  if (botIds.length === 0) return null;

  return (
    <group name="ai-combatants">
      {botIds.map((id) => (
        <AiRobotUnit key={id} botId={id} />
      ))}
    </group>
  );
}
