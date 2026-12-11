import http from "node:http";
import type { AddressInfo } from "node:net";

import { io as createClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { attachMultiplayerEngine, type MultiplayerEngine } from "../../server/multiplayerEngine";
import { SocketRateLimiter } from "../../server/rateLimiter";
import {
  clampSkinIndex,
  isValidRoomCode,
  isValidUsername,
  normalizeRoomCode,
  sanitizeUsername,
  type ActionAck,
  type ClientToServerEvents,
  type RoomInvite,
  type RoomState,
  type ServerToClientEvents,
} from "../game/multiplayer/protocol";

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function connectTestClient(port: number): Promise<TestSocket> {
  return new Promise((resolve, reject) => {
    const client: TestSocket = createClient(`http://127.0.0.1:${port}`, {
      path: "/socket.io",
      transports: ["websocket"],
      reconnection: false,
    });
    client.once("connect", () => resolve(client));
    client.once("connect_error", reject);
  });
}

describe("Multiplayer protocol & rate limiter", () => {
  it("sanitizes and validates usernames, room codes, and skin indices", () => {
    expect(sanitizeUsername("  Alpha_99!@# ")).toBe("Alpha_99");
    expect(isValidUsername("Alpha_99")).toBe(true);
    expect(isValidUsername("ab")).toBe(false);
    expect(normalizeRoomCode(" bz-2027 ")).toBe("BZ2027");
    expect(isValidRoomCode("BZ2027")).toBe(true);
    expect(isValidRoomCode("A")).toBe(false);
    expect(clampSkinIndex(-1)).toBe(3);
    expect(clampSkinIndex(5)).toBe(1);
    expect(clampSkinIndex(Number.NaN)).toBe(0);
  });

  it("enforces sliding-window per-socket rate limits", () => {
    const limiter = new SocketRateLimiter();
    expect(limiter.allow("s1", "room:create", 2, 1000, 100)).toBe(true);
    expect(limiter.allow("s1", "room:create", 2, 1000, 200)).toBe(true);
    expect(limiter.allow("s1", "room:create", 2, 1000, 300)).toBe(false);
    // Window expires after 1000ms
    expect(limiter.allow("s1", "room:create", 2, 1000, 1150)).toBe(true);
    limiter.clearSocket("s1");
    expect(limiter.allow("s1", "room:create", 1, 1000, 1150)).toBe(true);
  });
});

describe("Authoritative Socket.IO multiplayer engine", () => {
  let httpServer: http.Server;
  let engine: MultiplayerEngine;
  let port = 0;

  beforeAll(async () => {
    httpServer = http.createServer();
    engine = attachMultiplayerEngine(httpServer, true);
    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", () => {
        const addr = httpServer.address();
        if (addr && typeof addr !== "string") {
          const info: AddressInfo = addr;
          port = info.port;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await engine.close();
    httpServer.closeAllConnections?.();
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  });

  it("supports private rooms, friend invites, distinct spawns, movement sync, and anti-teleport validation", async () => {
    const c1 = await connectTestClient(port);
    const c2 = await connectTestClient(port);

    try {
      // 1. Identify both players
      const id1 = await new Promise<ActionAck<{ playerId: string; username: string }>>((resolve) => {
        c1.emit("player:identify", { username: "ALPHA_ONE", skinIndex: 0 }, resolve);
      });
      const id2 = await new Promise<ActionAck<{ playerId: string; username: string }>>((resolve) => {
        c2.emit("player:identify", { username: "BRAVO_TWO", skinIndex: 2 }, resolve);
      });
      expect(id1.ok).toBe(true);
      expect(id2.ok).toBe(true);

      // 2. Player 1 creates a private room
      const created = await new Promise<ActionAck<RoomState>>((resolve) => {
        c1.emit("room:create", { name: "Alpha Squad", isPrivate: true, skinIndex: 0 }, resolve);
      });
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      expect(created.data.isPrivate).toBe(true);
      expect(created.data.players).toHaveLength(1);

      // 3. Player 1 adds Player 2 as friend & invites them to the private room
      const friendRes = await new Promise<ActionAck<unknown>>((resolve) => {
        c1.emit("friend:add", { username: "BRAVO_TWO" }, resolve);
      });
      expect(friendRes.ok).toBe(true);

      const invitePromise = new Promise<RoomInvite>((resolve) => {
        c2.once("invite:received", resolve);
      });
      const inviteAck = await new Promise<ActionAck<null>>((resolve) => {
        c1.emit("friend:invite", { targetUsername: "BRAVO_TWO" }, resolve);
      });
      expect(inviteAck.ok).toBe(true);
      const invite = await invitePromise;
      expect(invite.roomCode).toBe(created.data.code);

      // 4. Player 2 accepts the invitation and joins the room
      const acceptRes = await new Promise<ActionAck<RoomState | null>>((resolve) => {
        c2.emit("friend:invite:respond", { inviteId: invite.id, accept: true, skinIndex: 2 }, resolve);
      });
      expect(acceptRes.ok).toBe(true);
      if (!acceptRes.ok || !acceptRes.data) return;
      expect(acceptRes.data.players).toHaveLength(2);

      // 5. Host starts match; both receive match:started with distinct spawn points, starter inventory & island loot
      const start1 = new Promise<{
        spawn: { x: number; y: number; z: number; yaw: number };
        loot: { id: string; x: number; z: number; kind: string }[];
      }>((resolve) => {
        c1.once("match:started", resolve);
      });
      const start2 = new Promise<{
        spawn: { x: number; y: number; z: number; yaw: number };
        loot: { id: string; x: number; z: number; kind: string }[];
      }>((resolve) => {
        c2.once("match:started", resolve);
      });

      const startAck = await new Promise<ActionAck<RoomState>>((resolve) => {
        c1.emit("room:start", resolve);
      });
      expect(startAck.ok).toBe(true);

      const [m1, m2] = await Promise.all([start1, start2]);
      const spawnDist = Math.hypot(m1.spawn.x - m2.spawn.x, m1.spawn.z - m2.spawn.z);
      expect(spawnDist).toBeGreaterThan(5);
      expect(m1.loot.length).toBeGreaterThan(20);

      // 6. Server rejects/clamps an illegal cross-map teleport from Player 1
      const correctionPromise = new Promise<{ x: number; y: number; z: number; reason: string }>((resolve) => {
        c1.once("player:correction", resolve);
      });
      c1.emit("player:state", {
        x: m1.spawn.x + 350,
        y: m1.spawn.y,
        z: m1.spawn.z + 350,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        charYaw: 0,
        moving: true,
        sprinting: true,
        jumping: false,
        grounded: true,
        locomotion: "sprint",
      });
      const correction = await correctionPromise;
      expect(correction.reason).toBe("speed-limit");
      expect(Math.hypot(correction.x - m1.spawn.x, correction.z - m1.spawn.z)).toBeLessThan(1);

      // 7. Server-authoritative weapon firing broadcasts weapon:event to Player 2 and decrements mag ammo
      const fireEventPromise = new Promise<{ playerId: string; type: string; weaponId: string | null }>(
        (resolve) => {
          c2.once("weapon:event", resolve);
        },
      );
      const invSyncPromise = new Promise<{ slots: { pistol: { magAmmo: number } | null } }>((resolve) => {
        c1.once("inventory:sync", resolve);
      });
      c1.emit("weapon:fire", { slot: "pistol" });
      const [fireEvt, syncedInv] = await Promise.all([fireEventPromise, invSyncPromise]);
      expect(fireEvt.type).toBe("fire");
      expect(fireEvt.weaponId).toBe("pulse-pistol");
      expect(syncedInv.slots.pistol?.magAmmo).toBe(14);

      // 8. Server rejects picking up a distant loot item (anti-cheat range validation)
      const farLoot = m1.loot.find((l) => Math.hypot(l.x - m1.spawn.x, l.z - m1.spawn.z) > 25);
      expect(farLoot).toBeDefined();
      if (farLoot) {
        const pickupRes = await new Promise<ActionAck<unknown>>((resolve) => {
          c1.emit("loot:pickup", { lootId: farLoot.id }, resolve);
        });
        expect(pickupRes.ok).toBe(false);
      }

      // 9. Dropping starter pistol spawns a world loot delta visible to Player 2
      const lootDeltaPromise = new Promise<{ added: { id: string; itemId: string }[] }>((resolve) => {
        c2.once("loot:update", resolve);
      });
      c1.emit("inventory:drop", { kind: "weapon", slot: "pistol" });
      const delta = await lootDeltaPromise;
      expect(delta.added.some((a) => a.itemId === "pulse-pistol")).toBe(true);
    } finally {
      c1.disconnect();
      c2.disconnect();
    }
  });

  it("broadcasts safe zone, vehicles, and server-authoritative combat damage in squad matches", async () => {
    const c1 = await connectTestClient(port);
    const c2 = await connectTestClient(port);

    try {
      const id1 = await new Promise<ActionAck<{ playerId: string; username: string }>>((resolve) => {
        c1.emit("player:identify", { username: "SQUAD_A", skinIndex: 0 }, resolve);
      });
      const id2 = await new Promise<ActionAck<{ playerId: string; username: string }>>((resolve) => {
        c2.emit("player:identify", { username: "SQUAD_B", skinIndex: 1 }, resolve);
      });
      expect(id1.ok).toBe(true);
      expect(id2.ok).toBe(true);
      if (!id1.ok || !id2.ok) return;

      const created = await new Promise<ActionAck<RoomState>>((resolve) => {
        c1.emit("room:create", { name: "Zone Squad", isPrivate: false, skinIndex: 0, mode: "squad" }, resolve);
      });
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      expect(created.data.mode).toBe("squad");

      const joined = await new Promise<ActionAck<RoomState>>((resolve) => {
        c2.emit("room:join", { code: created.data.code, skinIndex: 1 }, resolve);
      });
      expect(joined.ok).toBe(true);

      const start1 = new Promise<{
        mode: string;
        safeZone: { stage: number; currentRadius: number };
        vehicles: { id: string; x: number; z: number }[];
      }>((resolve) => {
        c1.once("match:started", resolve);
      });
      await new Promise<ActionAck<RoomState>>((resolve) => {
        c1.emit("room:start", resolve);
      });
      const m1 = await start1;
      expect(m1.mode).toBe("squad");
      expect(m1.safeZone.stage).toBe(1);
      expect(m1.safeZone.currentRadius).toBeGreaterThan(200);
      expect(m1.vehicles.length).toBeGreaterThanOrEqual(12);

      // Server rejects entering a distant vehicle
      const farVeh = m1.vehicles[m1.vehicles.length - 1];
      if (farVeh) {
        const enterRes = await new Promise<ActionAck<unknown>>((resolve) => {
          c1.emit("vehicle:enter", { vehicleId: farVeh.id }, resolve);
        });
        expect(enterRes.ok).toBe(false);
      }

      // Server validates combat:hit after firing starter pistol & emits combat:damage to both clients
      const dmgPromise = new Promise<{ targetId: string; hpDamage: number; remainingHealth: number }>(
        (resolve) => {
          c2.once("combat:damage", resolve);
        },
      );
      c1.emit("weapon:fire", { slot: "pistol" });
      c1.emit("combat:hit", { targetId: id2.data.playerId, headshot: false });
      const dmgEvt = await dmgPromise;
      expect(dmgEvt.targetId).toBe(id2.data.playerId);
      expect(dmgEvt.hpDamage).toBeGreaterThan(0);
      expect(dmgEvt.remainingHealth).toBeLessThan(100);
    } finally {
      c1.disconnect();
      c2.disconnect();
    }
  });
});

