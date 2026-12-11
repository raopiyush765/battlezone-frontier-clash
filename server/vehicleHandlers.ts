import { WATER_Y, WORLD_RADIUS } from "../src/game/map/mapData";
import { getWalkableSurfaceHeight } from "../src/game/map/mapTerrain";
import {
  VEHICLE_SPAWN_POINTS,
  VEHICLE_SPECS,
  type VehicleSnapshot,
} from "../src/game/vehicles/vehicleData";
import type { EngineContext, GameSocket, PlayerSession, ServerRoom } from "./engineTypes";

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function createMatchVehiclesMap(): Map<string, VehicleSnapshot> {
  const map = new Map<string, VehicleSnapshot>();
  for (const sp of VEHICLE_SPAWN_POINTS) {
    const spec = VEHICLE_SPECS[sp.kind];
    const y = Math.max(WATER_Y + 0.15, getWalkableSurfaceHeight(sp.x, sp.z));
    map.set(sp.id, {
      id: sp.id,
      kind: sp.kind,
      x: sp.x,
      y,
      z: sp.z,
      yaw: sp.yaw,
      speed: 0,
      steer: 0,
      fuel: spec.maxFuel,
      health: spec.maxHealth,
      driverId: null,
      passengerIds: [],
      braking: false,
      headlights: true,
    });
  }
  return map;
}

export function collectVehicleSnapshots(room: ServerRoom): VehicleSnapshot[] {
  return Array.from(room.vehicles.values(), (v) => ({
    ...v,
    passengerIds: [...v.passengerIds],
  }));
}

export function removePlayerFromVehicles(room: ServerRoom, playerId: string) {
  for (const v of room.vehicles.values()) {
    if (v.driverId === playerId) {
      v.driverId = v.passengerIds.shift() ?? null;
      v.braking = v.driverId === null;
      if (v.driverId === null) v.speed = 0;
    } else if (v.passengerIds.includes(playerId)) {
      v.passengerIds = v.passengerIds.filter((id) => id !== playerId);
    }
  }
  const rp = room.players.get(playerId);
  if (rp) {
    rp.vehicleId = null;
    rp.state.vehicleId = null;
  }
}

export function registerVehicleEvents(
  ctx: EngineContext,
  socket: GameSocket,
  session: PlayerSession,
) {
  socket.on("vehicle:enter", (payload, ack) => {
    if (!ctx.limiter.allow(socket.id, "veh", 12, 3_000)) {
      ack?.({ ok: false, error: "Please wait before entering another vehicle." });
      return;
    }
    const match = ctx.getMatchContext(session);
    if (!match || !match.rp.alive || typeof payload?.vehicleId !== "string") {
      ack?.({ ok: false, error: "Cannot enter vehicle right now." });
      return;
    }
    if (match.rp.vehicleId !== null) {
      ack?.({ ok: false, error: "Exit your current vehicle first." });
      return;
    }

    const v = match.room.vehicles.get(payload.vehicleId);
    if (!v || v.health <= 0) {
      ack?.({ ok: false, error: "Vehicle is unavailable." });
      return;
    }

    const spec = VEHICLE_SPECS[v.kind];
    const dist = Math.hypot(v.x - match.rp.state.x, v.z - match.rp.state.z);
    if (dist > spec.radius + 6.5) {
      ack?.({ ok: false, error: "Move closer to enter this vehicle." });
      return;
    }

    const totalOccupied = (v.driverId ? 1 : 0) + v.passengerIds.length;
    if (totalOccupied >= spec.seats) {
      ack?.({ ok: false, error: "Vehicle is full." });
      return;
    }

    // Prevent entering if driver seat is occupied by another player (unless multi-seat passenger)
    let seat: "driver" | "passenger";
    if (v.driverId === null) {
      v.driverId = match.rp.id;
      seat = "driver";
    } else {
      v.passengerIds.push(match.rp.id);
      seat = "passenger";
    }

    match.rp.vehicleId = v.id;
    match.rp.state.vehicleId = v.id;
    match.rp.state.x = v.x;
    match.rp.state.y = v.y;
    match.rp.state.z = v.z;

    ctx.io.to(match.room.code).emit("vehicles:snapshot", {
      vehicles: collectVehicleSnapshots(match.room),
    });
    ack?.({ ok: true, data: { vehicleId: v.id, seat } });
  });

  socket.on("vehicle:exit", (payload, ack) => {
    const match = ctx.getMatchContext(session);
    if (!match) {
      ack?.({ ok: false, error: "Not in an active match." });
      return;
    }
    const vid = typeof payload?.vehicleId === "string" ? payload.vehicleId : match.rp.vehicleId;
    if (!vid || match.rp.vehicleId !== vid) {
      ack?.({ ok: false, error: "Not inside this vehicle." });
      return;
    }

    const v = match.room.vehicles.get(vid);
    removePlayerFromVehicles(match.room, match.rp.id);
    if (v) {
      const spec = VEHICLE_SPECS[v.kind];
      match.rp.state.x = v.x - Math.cos(v.yaw) * (spec.radius + 1.15);
      match.rp.state.z = v.z + Math.sin(v.yaw) * (spec.radius + 1.15);
      match.rp.state.y = Math.max(WATER_Y + 0.15, getWalkableSurfaceHeight(match.rp.state.x, match.rp.state.z));
      match.rp.lastStateAt = Date.now();
    }

    ctx.io.to(match.room.code).emit("vehicles:snapshot", {
      vehicles: collectVehicleSnapshots(match.room),
    });
    ack?.({ ok: true, data: null });
  });

  socket.on("vehicle:state", (input) => {
    if (!ctx.limiter.allow(socket.id, "vehState", 35, 1_000)) return;
    const match = ctx.getMatchContext(session);
    if (!match || !match.rp.alive || !input || typeof input.vehicleId !== "string") return;
    const v = match.room.vehicles.get(input.vehicleId);
    if (!v || v.driverId !== match.rp.id) return;

    if (
      !isFiniteNum(input.x) ||
      !isFiniteNum(input.y) ||
      !isFiniteNum(input.z) ||
      !isFiniteNum(input.yaw) ||
      !isFiniteNum(input.speed) ||
      !isFiniteNum(input.steer)
    ) {
      return;
    }

    const spec = VEHICLE_SPECS[v.kind];
    const dist = Math.hypot(input.x - v.x, input.z - v.z);
    if (dist > spec.maxSpeed * 0.65 + 4.5) return; // anti-teleport guard

    let nx = input.x;
    let nz = input.z;
    const r = Math.hypot(nx, nz);
    if (r > WORLD_RADIUS - 10) {
      const s = (WORLD_RADIUS - 10) / r;
      nx *= s;
      nz *= s;
    }

    v.x = nx;
    v.y = Math.max(-2, Math.min(120, input.y));
    v.z = nz;
    v.yaw = input.yaw;
    v.speed = Math.max(-spec.reverseSpeed - 2, Math.min(spec.maxSpeed + 2, input.speed));
    v.steer = Math.max(-1, Math.min(1, input.steer));
    v.fuel = isFiniteNum(input.fuel) ? Math.max(0, Math.min(spec.maxFuel, input.fuel)) : v.fuel;
    v.braking = input.braking === true;
    v.headlights = input.headlights !== false;

    // Sync driver and any passengers' authoritative positions with the vehicle
    match.rp.state.x = v.x;
    match.rp.state.y = v.y;
    match.rp.state.z = v.z;
    match.rp.state.charYaw = v.yaw;
    match.rp.lastStateAt = Date.now();
    for (const pid of v.passengerIds) {
      const passenger = match.room.players.get(pid);
      if (passenger) {
        passenger.state.x = v.x;
        passenger.state.y = v.y;
        passenger.state.z = v.z;
        passenger.lastStateAt = Date.now();
      }
    }
  });
}
