import { cloneInventory } from "../src/game/weapons/inventoryLogic";
import { recordSecurityEvent, validateMovementDelta } from "./antiCheat";
import { serverHandleCombatHit } from "./battleTick";
import type { EngineContext, GameSocket, PlayerSession } from "./engineTypes";
import {
  serverHandleDrop,
  serverHandleEquip,
  serverHandleFire,
  serverHandlePickup,
  serverHandleReload,
  serverHandleSwapPrimary,
  serverHandleUseHealing,
  validateAndApplyPlayerMovement,
} from "./matchState";

export function registerGameplayEvents(ctx: EngineContext, socket: GameSocket, session: PlayerSession) {
  socket.on("player:state", (input) => {
    if (!ctx.limiter.allow(socket.id, "state", 45, 1_000)) return;
    const match = ctx.getMatchContext(session);
    if (!match) return;
    const now = Date.now();
    const dtSec = Math.max(0.05, (now - match.rp.lastStateAt) / 1000);
    const check = validateMovementDelta(
      { x: match.rp.state.x, y: match.rp.state.y, z: match.rp.state.z },
      { x: input.x, y: input.y, z: input.z },
      dtSec,
      match.rp.vehicleId !== null,
    );
    if (!check.ok && check.reason) {
      recordSecurityEvent({
        playerId: match.rp.id,
        username: match.rp.username,
        type: check.reason,
        detail: `Speed ${check.horizontalSpeed.toFixed(1)} m/s rejected`,
        severity: check.reason === "teleport_anomaly" ? "high" : "medium",
      });
      socket.emit("player:correction", {
        x: match.rp.state.x,
        y: match.rp.state.y,
        z: match.rp.state.z,
        reason: "speed-limit",
      });
      return;
    }
    const res = validateAndApplyPlayerMovement(match.rp, input, now);
    if (!res.ok) {
      socket.emit("player:correction", { x: res.x, y: res.y, z: res.z, reason: res.reason });
    }
  });

  socket.on("loot:pickup", (payload, ack) => {
    if (!ctx.limiter.allow(socket.id, "loot", 15, 3_000)) {
      ack?.({ ok: false, error: "Slow down picking up items." });
      return;
    }
    const match = ctx.getMatchContext(session);
    if (!match || typeof payload?.lootId !== "string") {
      ack?.({ ok: false, error: "Not in an active match." });
      return;
    }
    const res = serverHandlePickup(match.rp, match.room.loot, payload.lootId);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    socket.emit("inventory:sync", res.inventory);
    ctx.io.to(match.room.code).emit("loot:update", res.delta);
    ctx.io.to(match.room.code).emit("weapon:event", {
      playerId: match.rp.id,
      type: "equip",
      weaponId: match.rp.state.equippedWeapon,
    });
    ack?.({ ok: true, data: { message: res.message, inventory: res.inventory } });
  });

  socket.on("inventory:equip", (payload) => {
    if (!ctx.limiter.allow(socket.id, "inv", 20, 2_000)) return;
    const match = ctx.getMatchContext(session);
    if (!match) return;
    const wid = serverHandleEquip(match.rp, payload?.slot);
    socket.emit("inventory:sync", cloneInventory(match.rp.inventory));
    ctx.io.to(match.room.code).emit("weapon:event", {
      playerId: match.rp.id,
      type: "equip",
      weaponId: wid,
    });
  });

  socket.on("inventory:swap", () => {
    if (!ctx.limiter.allow(socket.id, "inv", 15, 2_000)) return;
    const match = ctx.getMatchContext(session);
    if (!match) return;
    const wid = serverHandleSwapPrimary(match.rp);
    socket.emit("inventory:sync", cloneInventory(match.rp.inventory));
    ctx.io.to(match.room.code).emit("weapon:event", {
      playerId: match.rp.id,
      type: "equip",
      weaponId: wid,
    });
  });

  socket.on("inventory:drop", (payload) => {
    if (!ctx.limiter.allow(socket.id, "inv", 15, 3_000)) return;
    const match = ctx.getMatchContext(session);
    if (!match || !payload) return;
    const res = serverHandleDrop(match.rp, match.room.loot, payload);
    if (!res.ok) return;
    socket.emit("inventory:sync", res.inventory);
    ctx.io.to(match.room.code).emit("loot:update", res.delta);
    ctx.io.to(match.room.code).emit("weapon:event", {
      playerId: match.rp.id,
      type: "equip",
      weaponId: match.rp.state.equippedWeapon,
    });
  });

  socket.on("inventory:use", (payload, ack) => {
    if (!ctx.limiter.allow(socket.id, "inv", 10, 3_000)) {
      ack?.({ ok: false, error: "Too fast." });
      return;
    }
    const match = ctx.getMatchContext(session);
    if (!match) {
      ack?.({ ok: false, error: "Not in match." });
      return;
    }
    const res = serverHandleUseHealing(match.rp, payload?.healingId);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    socket.emit("inventory:sync", res.inventory);
    ack?.({ ok: true, data: { message: res.message, inventory: res.inventory } });
  });

  socket.on("weapon:fire", (payload) => {
    if (!ctx.limiter.allow(socket.id, "fire", 25, 1_000)) return;
    const match = ctx.getMatchContext(session);
    if (!match) return;
    const res = serverHandleFire(match.rp, payload?.slot, Date.now());
    if (!res.ok) {
      socket.emit("inventory:sync", cloneInventory(match.rp.inventory));
      return;
    }
    socket.emit("inventory:sync", res.inventory);
    socket.to(match.room.code).emit("weapon:event", {
      playerId: match.rp.id,
      type: "fire",
      weaponId: res.weaponId,
    });
  });

  socket.on("weapon:reload", (payload) => {
    if (!ctx.limiter.allow(socket.id, "reload", 6, 3_000)) return;
    const match = ctx.getMatchContext(session);
    if (!match) return;
    const res = serverHandleReload(match.rp, payload?.slot, Date.now());
    if (!res.ok) return;
    socket.to(match.room.code).emit("weapon:event", {
      playerId: match.rp.id,
      type: "reload",
      weaponId: res.weaponId,
    });
  });

  socket.on("combat:hit", (payload) => {
    if (!ctx.limiter.allow(socket.id, "hit", 25, 1_000)) return;
    const match = ctx.getMatchContext(session);
    if (!match || typeof payload?.targetId !== "string") return;
    serverHandleCombatHit(
      ctx,
      match.room,
      match.rp,
      payload.targetId,
      payload.headshot === true,
      Date.now(),
    );
  });
}
