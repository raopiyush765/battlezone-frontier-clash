import crypto from "node:crypto";
import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";

import { createInitialSafeZone } from "../src/game/battle/safeZone";
import type { GameMode } from "../src/game/data";
import {
  COUNTDOWN_SECONDS,
  MAX_ROOM_PLAYERS,
  clampSkinIndex,
  isValidRoomCode,
  isValidUsername,
  normalizeGameMode,
  normalizeRoomCode,
  sanitizeUsername,
  type ClientToServerEvents,
  type PlayerSnapshot,
  type RoomPlayer,
  type RoomState,
  type RoomSummary,
  type ServerToClientEvents,
} from "../src/game/multiplayer/protocol";
import { cloneInventory } from "../src/game/weapons/inventoryLogic";
import { evaluateRoomMatchEnd, tickRoomBattleSimulation } from "./battleTick";
import type { EngineContext, GameIO, GameSocket, PendingInvite, PlayerSession, ServerRoom } from "./engineTypes";
import { verifyFirebaseIdToken } from "./firebaseTokenVerifier";
import { notifyWatchers, pushFriends, registerFriendEvents } from "./friendHandlers";
import { registerGameplayEvents } from "./gameplayHandlers";
import { createInitialServerPlayer, createMatchLootMap, tickPlayerReload, type ServerRoomPlayer } from "./matchState";
import { SocketRateLimiter } from "./rateLimiter";
import { getSpawnPointForSlot } from "./spawnPoints";
import {
  collectVehicleSnapshots,
  createMatchVehiclesMap,
  registerVehicleEvents,
  removePlayerFromVehicles,
} from "./vehicleHandlers";

const SNAPSHOT_INTERVAL_MS = 50;

function generateRoomCode(existing: Map<string, ServerRoom>): string {
  for (let i = 0; i < 40; i++) {
    const code = `BZ${crypto.randomInt(1000, 9999)}`;
    if (!existing.has(code)) return code;
  }
  return `BZ${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function generateDefaultUsername(taken: Set<string>): string {
  for (let i = 0; i < 30; i++) {
    const candidate = `Survivor_${crypto.randomInt(100, 999)}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `Survivor_${Date.now().toString(36).slice(-4)}`;
}

export class MultiplayerEngine {
  private readonly io: GameIO;
  private readonly sessions = new Map<string, PlayerSession>();
  private readonly usernameToSocket = new Map<string, string>();
  private readonly rooms = new Map<string, ServerRoom>();
  private readonly invites = new Map<string, PendingInvite>();
  private readonly limiter = new SocketRateLimiter();
  private readonly ctx: EngineContext;
  private snapshotTimer: ReturnType<typeof setInterval> | null = null;

  constructor(httpServer: HttpServer, allowedOrigins: string[] | true) {
    this.io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
      path: "/socket.io",
      cors: { origin: allowedOrigins, methods: ["GET", "POST"] },
      pingTimeout: 20000,
      pingInterval: 10000,
      maxHttpBufferSize: 16 * 1024,
    });

    this.ctx = {
      io: this.io,
      sessions: this.sessions,
      usernameToSocket: this.usernameToSocket,
      rooms: this.rooms,
      invites: this.invites,
      limiter: this.limiter,
      getMatchContext: (session) => this.getMatchContext(session),
      joinExistingRoom: (socket, session, room, skinIndex) => this.joinExistingRoom(socket, session, room, skinIndex),
    };

    this.io.on("connection", (socket) => this.handleConnection(socket));
    this.snapshotTimer = setInterval(() => this.tickWorldSnapshots(), SNAPSHOT_INTERVAL_MS);
    this.snapshotTimer.unref();
  }

  getPublicRooms(): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPrivate || room.players.size === 0) continue;
      list.push({
        code: room.code,
        name: room.name,
        mode: room.mode,
        isPrivate: room.isPrivate,
        playerCount: room.players.size,
        maxPlayers: room.maxPlayers,
        status: room.status,
        hostName: room.players.get(room.hostId)?.username ?? "Host",
      });
    }
    return list;
  }

  getStats() {
    return {
      onlinePlayers: this.sessions.size,
      activeRooms: this.rooms.size,
      publicRooms: this.getPublicRooms().length,
    };
  }

  close(): Promise<void> {
    if (this.snapshotTimer) {
      clearInterval(this.snapshotTimer);
      this.snapshotTimer = null;
    }
    for (const room of this.rooms.values()) {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
    }
    for (const inv of this.invites.values()) {
      clearTimeout(inv.timer);
    }
    this.invites.clear();
    return new Promise((resolve) => {
      void this.io.close(() => resolve());
    });
  }

  private toRoomState(room: ServerRoom): RoomState {
    const players: RoomPlayer[] = [];
    for (const p of room.players.values()) {
      players.push({
        id: p.id,
        username: p.username,
        skinIndex: p.skinIndex,
        ready: p.ready,
        isHost: p.id === room.hostId,
        health: p.health,
        connected: p.connected,
      });
    }
    return {
      code: room.code,
      name: room.name,
      mode: room.mode,
      isPrivate: room.isPrivate,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      status: room.status,
      countdown: room.countdown,
      players,
    };
  }

  private broadcastRoomList() {
    this.io.emit("rooms:list", this.getPublicRooms());
  }

  private broadcastRoomState(room: ServerRoom) {
    this.io.to(room.code).emit("room:update", this.toRoomState(room));
  }

  private getMatchContext(session: PlayerSession): { room: ServerRoom; rp: ServerRoomPlayer } | null {
    if (!session.roomCode) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room || room.status !== "in-match") return null;
    const rp = room.players.get(session.id);
    if (!rp) return null;
    return { room, rp };
  }

  private handleConnection(socket: GameSocket) {
    const session: PlayerSession = {
      id: crypto.randomUUID(),
      socketId: socket.id,
      username: generateDefaultUsername(new Set(this.usernameToSocket.keys())),
      verifiedUid: null,
      skinIndex: 0,
      roomCode: null,
      friends: new Set(),
    };
    this.sessions.set(socket.id, session);
    this.usernameToSocket.set(session.username.toLowerCase(), socket.id);

    socket.emit("session:ready", { playerId: session.id, username: session.username, serverTime: Date.now() });
    socket.emit("rooms:list", this.getPublicRooms());

    this.registerSessionEvents(socket, session);
    this.registerRoomEvents(socket, session);
    registerGameplayEvents(this.ctx, socket, session);
    registerVehicleEvents(this.ctx, socket, session);
    registerFriendEvents(this.ctx, socket, session);

    socket.on("ping:check", (sentAt) => {
      if (typeof sentAt === "number" && Number.isFinite(sentAt)) socket.emit("pong:check", sentAt);
    });

    socket.on("disconnect", () => {
      this.leaveCurrentRoom(socket, session);
      this.sessions.delete(socket.id);
      if (this.usernameToSocket.get(session.username.toLowerCase()) === socket.id) {
        this.usernameToSocket.delete(session.username.toLowerCase());
      }
      this.limiter.clearSocket(socket.id);
      notifyWatchers(this.ctx, session.username);
    });
  }

  private registerSessionEvents(socket: GameSocket, session: PlayerSession) {
    socket.on("player:identify", (payload, ack) => {
      if (!this.limiter.allow(socket.id, "identify", 10, 10_000)) {
        ack?.({ ok: false, error: "Too many profile updates. Wait a moment." });
        return;
      }
      const clean = sanitizeUsername(payload?.username ?? "");
      if (!isValidUsername(clean)) {
        ack?.({ ok: false, error: "Username must be 3-16 letters, numbers, _ or -." });
        return;
      }
      const lower = clean.toLowerCase();
      const existingSid = this.usernameToSocket.get(lower);
      if (existingSid && existingSid !== socket.id) {
        ack?.({ ok: false, error: "That username is currently online. Choose another." });
        return;
      }

      const prevName = session.username;
      this.usernameToSocket.delete(prevName.toLowerCase());
      session.username = clean;
      session.skinIndex = clampSkinIndex(payload?.skinIndex);
      this.usernameToSocket.set(lower, socket.id);

      if (typeof payload?.idToken === "string" && payload.idToken.length > 20) {
        void verifyFirebaseIdToken(payload.idToken)
          .then((verified) => {
            if (verified) session.verifiedUid = verified.uid;
          })
          .catch(() => {
            // Keep unverified guest/session state if token cannot be checked offline
          });
      }

      if (Array.isArray(payload?.savedFriends)) {
        for (const raw of payload.savedFriends.slice(0, 40)) {
          if (typeof raw !== "string") continue;
          const fname = sanitizeUsername(raw);
          if (isValidUsername(fname) && fname.toLowerCase() !== lower) session.friends.add(fname);
        }
      }

      if (session.roomCode) {
        const room = this.rooms.get(session.roomCode);
        const rp = room?.players.get(session.id);
        if (room && rp) {
          rp.username = clean;
          rp.skinIndex = session.skinIndex;
          rp.state.username = clean;
          rp.state.skinIndex = session.skinIndex;
          this.broadcastRoomState(room);
        }
      }

      pushFriends(this.ctx, session);
      notifyWatchers(this.ctx, prevName);
      notifyWatchers(this.ctx, clean);
      ack?.({ ok: true, data: { playerId: session.id, username: session.username } });
    });

    socket.on("player:skin", (payload) => {
      session.skinIndex = clampSkinIndex(payload?.skinIndex);
      if (session.roomCode) {
        const room = this.rooms.get(session.roomCode);
        const rp = room?.players.get(session.id);
        if (room && rp) {
          rp.skinIndex = session.skinIndex;
          rp.state.skinIndex = session.skinIndex;
          this.broadcastRoomState(room);
        }
      }
    });
  }

  private registerRoomEvents(socket: GameSocket, session: PlayerSession) {
    socket.on("rooms:refresh", () => {
      if (this.limiter.allow(socket.id, "refresh", 12, 5_000)) {
        socket.emit("rooms:list", this.getPublicRooms());
      }
    });

    socket.on("room:create", (payload, ack) => {
      if (!this.limiter.allow(socket.id, "room:create", 5, 15_000)) {
        ack?.({ ok: false, error: "Slow down before creating another room." });
        return;
      }
      this.leaveCurrentRoom(socket, session);
      session.skinIndex = clampSkinIndex(payload?.skinIndex ?? session.skinIndex);
      const safeName =
        (payload?.name ?? "").trim().replace(/[^\w\s-]/g, "").slice(0, 28) || `${session.username}'s Squad`;
      const mode = normalizeGameMode(payload?.mode);
      const room = this.createNewRoom(socket, session, safeName, payload?.isPrivate === true, mode);
      ack?.({ ok: true, data: this.toRoomState(room) });
    });

    socket.on("room:join", (payload, ack) => {
      if (!this.limiter.allow(socket.id, "room:join", 10, 10_000)) {
        ack?.({ ok: false, error: "Too many join attempts. Please wait." });
        return;
      }
      const code = normalizeRoomCode(payload?.code ?? "");
      if (!isValidRoomCode(code)) {
        ack?.({ ok: false, error: "Enter a valid room code (e.g. BZ2027)." });
        return;
      }
      const room = this.rooms.get(code);
      if (!room) {
        ack?.({ ok: false, error: `Room ${code} was not found.` });
        return;
      }
      const joined = this.joinExistingRoom(socket, session, room, clampSkinIndex(payload?.skinIndex ?? session.skinIndex));
      ack?.(joined);
    });

    socket.on("room:quickplay", (payload, ack) => {
      if (!this.limiter.allow(socket.id, "room:join", 8, 10_000)) {
        ack?.({ ok: false, error: "Please wait before matchmaking again." });
        return;
      }
      const skin = clampSkinIndex(payload?.skinIndex ?? session.skinIndex);
      const mode = normalizeGameMode(payload?.mode);
      let candidate: ServerRoom | null = null;
      for (const r of this.rooms.values()) {
        if (!r.isPrivate && r.mode === mode && r.players.size < r.maxPlayers && r.status !== "in-match") {
          candidate = r;
          break;
        }
      }
      if (candidate) {
        ack?.(this.joinExistingRoom(socket, session, candidate, skin));
        return;
      }
      this.leaveCurrentRoom(socket, session);
      session.skinIndex = skin;
      const room = this.createNewRoom(socket, session, `${mode.toUpperCase()} Public Match`, false, mode);
      ack?.({ ok: true, data: this.toRoomState(room) });
    });

    socket.on("room:ready", (payload, ack) => {
      if (!session.roomCode) {
        ack?.({ ok: false, error: "Not inside a room." });
        return;
      }
      const room = this.rooms.get(session.roomCode);
      const rp = room?.players.get(session.id);
      if (!room || !rp) {
        ack?.({ ok: false, error: "Room not found." });
        return;
      }
      if (room.status === "in-match") {
        ack?.({ ok: false, error: "Match is already in progress." });
        return;
      }
      rp.ready = payload?.ready === true;
      this.evaluateCountdown(room);
      const state = this.toRoomState(room);
      this.broadcastRoomState(room);
      ack?.({ ok: true, data: state });
    });

    socket.on("room:start", (ack) => {
      if (!session.roomCode) {
        ack?.({ ok: false, error: "Not inside a room." });
        return;
      }
      const room = this.rooms.get(session.roomCode);
      if (!room) {
        ack?.({ ok: false, error: "Room not found." });
        return;
      }
      if (room.hostId !== session.id) {
        ack?.({ ok: false, error: "Only the room host can start the match." });
        return;
      }
      if (room.status === "in-match") {
        ack?.({ ok: false, error: "Match already started." });
        return;
      }
      this.launchMatch(room);
      ack?.({ ok: true, data: this.toRoomState(room) });
    });

    socket.on("room:leave", (ack) => {
      this.leaveCurrentRoom(socket, session);
      ack?.({ ok: true, data: null });
    });
  }

  private createNewRoom(
    socket: GameSocket,
    session: PlayerSession,
    name: string,
    isPrivate: boolean,
    mode: GameMode,
  ): ServerRoom {
    const code = generateRoomCode(this.rooms);
    const spawn = getSpawnPointForSlot(0);
    const hostPlayer = createInitialServerPlayer({
      id: session.id,
      socketId: socket.id,
      username: session.username,
      skinIndex: session.skinIndex,
      spawnIndex: 0,
      spawn,
    });
    const room: ServerRoom = {
      code,
      name,
      mode,
      isPrivate,
      hostId: session.id,
      maxPlayers: MAX_ROOM_PLAYERS,
      status: "lobby",
      countdown: null,
      countdownTimer: null,
      players: new Map([[session.id, hostPlayer]]),
      loot: createMatchLootMap(),
      vehicles: createMatchVehiclesMap(),
      safeZone: createInitialSafeZone(),
      matchStartedAt: Date.now(),
      matchEnded: false,
      zoneTickAccum: 0,
      nextSpawnSlot: 1,
    };
    this.rooms.set(code, room);
    session.roomCode = code;
    void socket.join(code);
    this.broadcastRoomState(room);
    this.broadcastRoomList();
    notifyWatchers(this.ctx, session.username);
    return room;
  }

  private joinExistingRoom(
    socket: GameSocket,
    session: PlayerSession,
    room: ServerRoom,
    skinIndex: number,
  ): { ok: true; data: RoomState } | { ok: false; error: string } {
    if (session.roomCode === room.code && room.players.has(session.id)) {
      return { ok: true, data: this.toRoomState(room) };
    }
    if (room.players.size >= room.maxPlayers) {
      return { ok: false, error: `Room is full (${room.maxPlayers}/${room.maxPlayers}).` };
    }
    this.leaveCurrentRoom(socket, session);
    session.skinIndex = skinIndex;
    const slot = room.nextSpawnSlot++;
    const spawn = getSpawnPointForSlot(slot);
    const rp = createInitialServerPlayer({
      id: session.id,
      socketId: socket.id,
      username: session.username,
      skinIndex,
      spawnIndex: slot,
      spawn,
    });
    room.players.set(session.id, rp);
    session.roomCode = room.code;
    void socket.join(room.code);

    if (room.status === "countdown") this.cancelCountdown(room);

    const state = this.toRoomState(room);
    this.broadcastRoomState(room);
    this.broadcastRoomList();
    notifyWatchers(this.ctx, session.username);

    if (room.status === "in-match") {
      socket.emit("match:started", {
        roomCode: room.code,
        mode: room.mode,
        spawn,
        players: this.collectRoomSnapshots(room),
        inventory: cloneInventory(rp.inventory),
        loot: Array.from(room.loot.values()),
        safeZone: room.safeZone,
        vehicles: collectVehicleSnapshots(room),
      });
    }
    return { ok: true, data: state };
  }

  private leaveCurrentRoom(socket: GameSocket, session: PlayerSession) {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    const prevCode = session.roomCode;
    session.roomCode = null;
    void socket.leave(prevCode);
    if (!room) return;

    const removed = room.players.get(session.id);
    removePlayerFromVehicles(room, session.id);
    room.players.delete(session.id);
    if (removed && room.status === "in-match") {
      this.io.to(room.code).emit("player:left", { playerId: removed.id, username: removed.username });
      evaluateRoomMatchEnd(this.ctx, room);
    }

    if (room.players.size === 0) {
      this.cancelCountdown(room);
      this.rooms.delete(room.code);
    } else {
      if (room.hostId === session.id) {
        const nextHost = room.players.values().next().value;
        if (nextHost) room.hostId = nextHost.id;
      }
      if (room.status === "countdown") this.evaluateCountdown(room);
      this.broadcastRoomState(room);
    }
    this.broadcastRoomList();
    notifyWatchers(this.ctx, session.username);
  }

  private cancelCountdown(room: ServerRoom) {
    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
    }
    room.countdown = null;
    if (room.status === "countdown") room.status = "lobby";
  }

  private evaluateCountdown(room: ServerRoom) {
    if (room.status === "in-match") return;
    const allReady = room.players.size >= 2 && Array.from(room.players.values()).every((p) => p.ready);
    if (!allReady) {
      if (room.status === "countdown") this.cancelCountdown(room);
      return;
    }
    if (room.status === "countdown") return;
    room.status = "countdown";
    room.countdown = COUNTDOWN_SECONDS;
    room.countdownTimer = setInterval(() => {
      if (room.countdown === null) return;
      room.countdown -= 1;
      if (room.countdown <= 0) {
        this.cancelCountdown(room);
        this.launchMatch(room);
      } else {
        this.broadcastRoomState(room);
      }
    }, 1000);
    room.countdownTimer.unref();
  }

  private launchMatch(room: ServerRoom) {
    this.cancelCountdown(room);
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

    const snapshots = this.collectRoomSnapshots(room);
    for (const rp of room.players.values()) {
      const sp = spawns.get(rp.id) ?? getSpawnPointForSlot(0);
      this.io.to(rp.socketId).emit("match:started", {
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
    this.broadcastRoomState(room);
    this.broadcastRoomList();
    for (const rp of room.players.values()) notifyWatchers(this.ctx, rp.username);
  }

  private collectRoomSnapshots(room: ServerRoom): PlayerSnapshot[] {
    return Array.from(room.players.values(), (rp) => ({ ...rp.state }));
  }

  private tickWorldSnapshots() {
    const now = Date.now();
    const dtSec = SNAPSHOT_INTERVAL_MS / 1000;
    for (const room of this.rooms.values()) {
      if (room.status !== "in-match" || room.players.size === 0) continue;
      for (const rp of room.players.values()) {
        if (tickPlayerReload(rp, now)) {
          this.io.to(rp.socketId).emit("inventory:sync", cloneInventory(rp.inventory));
        }
      }
      tickRoomBattleSimulation(this.ctx, room, dtSec, now);
      this.io.to(room.code).emit("world:snapshot", {
        serverTime: now,
        players: this.collectRoomSnapshots(room),
      });
    }
  }
}

export function attachMultiplayerEngine(
  httpServer: HttpServer,
  allowedOrigins: string[] | true,
): MultiplayerEngine {
  return new MultiplayerEngine(httpServer, allowedOrigins);
}
