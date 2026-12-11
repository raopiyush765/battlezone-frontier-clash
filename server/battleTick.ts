import { advanceSafeZone, isOutsideSafeZone } from "../src/game/battle/safeZone";
import { applyIncomingDamage, cloneInventory } from "../src/game/weapons/inventoryLogic";
import { WEAPON_CATALOG, getActiveWeapon } from "../src/game/weapons/weaponData";
import type { EngineContext, ServerRoom } from "./engineTypes";
import type { ServerRoomPlayer } from "./matchState";
import { collectVehicleSnapshots, removePlayerFromVehicles } from "./vehicleHandlers";

function countAlivePlayers(room: ServerRoom): number {
  let alive = 0;
  for (const p of room.players.values()) {
    if (p.alive) alive += 1;
  }
  return alive;
}

export function evaluateRoomMatchEnd(ctx: EngineContext, room: ServerRoom) {
  if (room.matchEnded || room.players.size < 2) return;
  let lastAlive: ServerRoomPlayer | null = null;
  let aliveCount = 0;
  for (const p of room.players.values()) {
    if (p.alive) {
      aliveCount += 1;
      lastAlive = p;
    }
  }
  if (aliveCount <= 1) {
    room.matchEnded = true;
    ctx.io.to(room.code).emit("match:ended", {
      winnerId: lastAlive?.id ?? null,
      winnerName: lastAlive?.username ?? "DRAW",
      totalPlayers: room.players.size,
    });
  }
}

/**
 * Authoritative combat hit verification: validates distance against equipped weapon range,
 * applies Level 1–3 armor protection & durability, updates health, and broadcasts elimination.
 */
export function serverHandleCombatHit(
  ctx: EngineContext,
  room: ServerRoom,
  attacker: ServerRoomPlayer,
  targetId: string,
  headshot: boolean,
  now: number,
) {
  if (!attacker.alive || room.matchEnded || attacker.id === targetId) return;
  const target = room.players.get(targetId);
  if (!target || !target.alive) return;

  const activeWeapon = getActiveWeapon(attacker.inventory);
  if (!activeWeapon) return;
  const spec = WEAPON_CATALOG[activeWeapon.weaponId];

  // Ensure hit claim aligns with a recent real shot & weapon fire interval
  if (now - attacker.lastHitClaimAt < spec.fireIntervalSec * 800) return;
  if (now - attacker.lastShotAt > 450) return;

  const dist = Math.hypot(target.state.x - attacker.state.x, target.state.z - attacker.state.z);
  if (dist > spec.rangeMeters + 8) return;

  attacker.lastHitClaimAt = now;
  const rawDamage = headshot ? Math.round(spec.damage * 1.45) : spec.damage;
  const dmgRes = applyIncomingDamage(target.inventory, rawDamage, false);

  target.inventory = dmgRes.inventory;
  target.health = target.inventory.health;
  target.state.health = target.health;
  target.state.armor = target.inventory.armor;

  if (dmgRes.eliminated) {
    const placement = countAlivePlayers(room);
    target.alive = false;
    target.state.alive = false;
    attacker.eliminations += 1;
    removePlayerFromVehicles(room, target.id);

    ctx.io.to(target.socketId).emit("inventory:sync", cloneInventory(target.inventory));
    ctx.io.to(room.code).emit("combat:damage", {
      targetId: target.id,
      attackerId: attacker.id,
      attackerName: attacker.username,
      weapon: spec.shortName,
      hpDamage: dmgRes.hpDamage,
      armorDamage: dmgRes.armorDamage,
      remainingHealth: target.health,
      remainingArmor: target.inventory.armor,
      attackerX: attacker.state.x,
      attackerZ: attacker.state.z,
      eliminated: true,
    });
    ctx.io.to(room.code).emit("combat:eliminated", {
      victimId: target.id,
      victimName: target.username,
      killerId: attacker.id,
      killerName: attacker.username,
      weapon: spec.shortName,
      isZone: false,
      placement,
      aliveCount: countAlivePlayers(room),
    });
    evaluateRoomMatchEnd(ctx, room);
    return;
  }

  ctx.io.to(target.socketId).emit("inventory:sync", cloneInventory(target.inventory));
  ctx.io.to(room.code).emit("combat:damage", {
    targetId: target.id,
    attackerId: attacker.id,
    attackerName: attacker.username,
    weapon: spec.shortName,
    hpDamage: dmgRes.hpDamage,
    armorDamage: dmgRes.armorDamage,
    remainingHealth: target.health,
    remainingArmor: target.inventory.armor,
    attackerX: attacker.state.x,
    attackerZ: attacker.state.z,
    eliminated: false,
  });
}

/**
 * Advances the server-authoritative Safe Zone, deals storm damage to players outside the zone,
 * and broadcasts zone + vehicle snapshots cleanly.
 */
export function tickRoomBattleSimulation(ctx: EngineContext, room: ServerRoom, dtSec: number, now: number) {
  if (room.matchEnded) return;

  room.safeZone = advanceSafeZone(room.safeZone, dtSec);
  room.zoneTickAccum += dtSec;

  // Apply authoritative storm damage to players outside the safe zone
  for (const rp of room.players.values()) {
    if (!rp.alive) continue;
    if (isOutsideSafeZone(rp.state.x, rp.state.z, room.safeZone)) {
      rp.zoneDmgAccum += room.safeZone.damagePerSec * dtSec;
      if (rp.zoneDmgAccum >= 1) {
        const whole = Math.floor(rp.zoneDmgAccum);
        rp.zoneDmgAccum -= whole;
        const dmgRes = applyIncomingDamage(rp.inventory, whole, true);
        rp.inventory = dmgRes.inventory;
        rp.health = rp.inventory.health;
        rp.state.health = rp.health;
        rp.state.armor = rp.inventory.armor;
        ctx.io.to(rp.socketId).emit("inventory:sync", cloneInventory(rp.inventory));

        if (dmgRes.eliminated) {
          const placement = countAlivePlayers(room);
          rp.alive = false;
          rp.state.alive = false;
          removePlayerFromVehicles(room, rp.id);
          ctx.io.to(room.code).emit("combat:damage", {
            targetId: rp.id,
            attackerId: null,
            attackerName: "SAFE ZONE",
            weapon: "ENERGY STORM",
            hpDamage: dmgRes.hpDamage,
            armorDamage: 0,
            remainingHealth: 0,
            remainingArmor: rp.inventory.armor,
            eliminated: true,
          });
          ctx.io.to(room.code).emit("combat:eliminated", {
            victimId: rp.id,
            victimName: rp.username,
            killerId: null,
            killerName: "SAFE ZONE",
            weapon: "ENERGY STORM",
            isZone: true,
            placement,
            aliveCount: countAlivePlayers(room),
          });
          evaluateRoomMatchEnd(ctx, room);
        } else {
          ctx.io.to(rp.socketId).emit("combat:damage", {
            targetId: rp.id,
            attackerId: null,
            attackerName: "SAFE ZONE",
            weapon: "ENERGY STORM",
            hpDamage: dmgRes.hpDamage,
            armorDamage: 0,
            remainingHealth: rp.health,
            remainingArmor: rp.inventory.armor,
            eliminated: false,
          });
        }
      }
    } else {
      rp.zoneDmgAccum = 0;
    }
  }

  // Broadcast vehicle states every tick (20Hz) if any vehicle has a driver
  let anyDriven = false;
  for (const v of room.vehicles.values()) {
    if (v.driverId !== null) {
      anyDriven = true;
      break;
    }
  }
  if (anyDriven) {
    ctx.io.to(room.code).emit("vehicles:snapshot", {
      vehicles: collectVehicleSnapshots(room),
    });
  }

  // Broadcast Safe Zone & alive count at ~4Hz (or immediately on stage announcements)
  if (room.zoneTickAccum >= 0.25 || room.safeZone.announcement !== null) {
    room.zoneTickAccum = 0;
    ctx.io.to(room.code).emit("zone:update", {
      safeZone: room.safeZone,
      aliveCount: countAlivePlayers(room),
      matchDurationSec: Math.max(0, (now - room.matchStartedAt) / 1000),
    });
  }
}
