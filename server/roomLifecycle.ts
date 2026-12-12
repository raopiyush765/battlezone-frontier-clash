import { createInitialSafeZone } from "../src/game/battle/safeZone";
import type { PlayerSnapshot } from "../src/game/multiplayer/protocol";
import { cloneInventory } from "../src/game/weapons/inventoryLogic";
import { tickRoomBattleSimulation } from "./battleTick";
import { tickRoomEnvironment } from "./competitiveHandlers";
import type { EngineContext, ServerRoom } from "./engineTypes";
import { createMatchLootMap, tickPlayerReload } from "./matchState";
import { notifyWatchers } from "./friendHandlers";
import { getSpawnPointForSlot } from "./spawnPoints";
import { collectVehicleSnapshots, createMatchVehiclesMap } from "./vehicleHandlers";

export function collectRoomSnapshots(room: ServerRoom): PlayerSnapshot[] {
  return Array.from(room.players.values(), (rp) => ({ ...rp.state }));
}

export function launchServerMatch(
  ctx: EngineContext,
  room: ServerRoom,
  broadcastRoomState: (room: ServerRoom) => void,
  broadcastRoomList: () => void,
) {
  room.status = "in-match";
  room.loot = createMatchLootMap();
  room.vehicles = createMatchVehiclesMap();
  room.safeZone = createInitialSafeZone();
  room.matchStartedAt = Date.now();
  room.matchEnded = false;
  room.zoneTickAccum = 0;
  const lootArray = Array.from(room.loot.values());
  const vehicleArray = collectVehicleSnapshots(room);

  let idx = 0;
  const spawns = new Map<string, { x: number; y: number; z: number; yaw: number }>();
  for (const rp of room.players.values()) {
    const sp = getSpawnPointForSlot(idx++);
    spawns.set(rp.id, sp);
    rp.alive = true;
    rp.health = rp.inventory.health;
    rp.vehicleId = null;
    rp.zoneDmgAccum = 0;
    rp.state.x = sp.x;
    rp.state.y = sp.y;
    rp.state.z = sp.z;
    rp.state.yaw = sp.yaw;
    rp.state.charYaw = sp.yaw;
    rp.state.vx = 0;
    rp.state.vy = 0;
    rp.state.vz = 0;
    rp.state.alive = true;
    rp.state.vehicleId = null;
    rp.state.ts = Date.now();
    rp.lastStateAt = Date.now();
  }

  const snapshots = collectRoomSnapshots(room);
  for (const rp of room.players.values()) {
    const sp = spawns.get(rp.id) ?? getSpawnPointForSlot(0);
    ctx.io.to(rp.socketId).emit("match:started", {
      roomCode: room.code,
      mode: room.mode,
      spawn: sp,
      players: snapshots,
      inventory: cloneInventory(rp.inventory),
      loot: lootArray,
      safeZone: room.safeZone,
      vehicles: vehicleArray,
    });
  }
  broadcastRoomState(room);
  broadcastRoomList();
  for (const rp of room.players.values()) notifyWatchers(ctx, rp.username);
}

export function tickServerWorldSnapshots(ctx: EngineContext, snapshotIntervalMs: number) {
  const now = Date.now();
  const dtSec = snapshotIntervalMs / 1000;
  for (const room of ctx.rooms.values()) {
    if (room.status !== "in-match" || room.players.size === 0) continue;
    for (const rp of room.players.values()) {
      if (tickPlayerReload(rp, now)) {
        ctx.io.to(rp.socketId).emit("inventory:sync", cloneInventory(rp.inventory));
      }
    }
    tickRoomBattleSimulation(ctx, room, dtSec, now);
    tickRoomEnvironment(ctx, room, dtSec);
    ctx.io.to(room.code).emit("world:snapshot", {
      serverTime: now,
      players: collectRoomSnapshots(room),
    });
  }
}
