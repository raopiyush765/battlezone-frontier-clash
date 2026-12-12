import crypto from "node:crypto";

import type { GameMode } from "../src/game/data";
import { advanceEnvironmentCycle } from "../src/game/environment/weatherState";
import {
  clampSkinIndex,
  normalizeGameMode,
  type RoomState,
  type TournamentRecord,
} from "../src/game/multiplayer/protocol";
import {
  listReportRecords,
  listSecurityEvents,
  recordSecurityEvent,
  resolveReportRecord,
  submitReportRecord,
} from "./antiCheat";
import type { EngineContext, GameSocket, PlayerSession, ServerRoom } from "./engineTypes";

const SERVER_STARTED_AT = Date.now();
const DEFAULT_ADMIN_EMAIL = "raopiyush765@gmail.com";

type QueueEntry = {
  socketId: string;
  playerId: string;
  mode: GameMode;
  skinIndex: number;
  joinedAt: number;
};

const matchmakingQueues: Record<GameMode, QueueEntry[]> = {
  solo: [],
  duo: [],
  squad: [],
};

const QUEUE_TARGET_SIZE: Record<GameMode, number> = {
  solo: 2,
  duo: 2,
  squad: 4,
};

const tournaments: TournamentRecord[] = [
  {
    id: "ember-cup-s1",
    title: "Ember Isle Open Cup — Season 1",
    mode: "squad",
    status: "registration",
    startTimeIso: new Date(Date.now() + 86_400_000).toISOString(),
    prizeCoins: 10000,
    prizeGems: 250,
    maxTeams: 16,
    rules: [
      "4-player Squads drop on Ember Isle with live weather & safe zone.",
      "Placement points: #1 = 12, #2 = 9, #3 = 7, #4 = 5, #5 = 3 + 1 pt per elimination.",
      "Server anti-cheat and verified score tracking enforced on every round.",
    ],
    teams: [
      {
        teamName: "Solar Vanguard",
        captainName: "KIRA_9",
        members: ["KIRA_9", "NOVA_4", "VOLT_2", "ECHO_7"],
        points: 28,
        eliminations: 11,
        wins: 1,
        bestPlacement: 1,
      },
      {
        teamName: "Obsidian Ridge",
        captainName: "APEX_8",
        members: ["APEX_8", "TALON_5", "PULSE_3"],
        points: 19,
        eliminations: 8,
        wins: 0,
        bestPlacement: 2,
      },
    ],
  },
  {
    id: "solo-gauntlet-s1",
    title: "Last Survivor Solo Gauntlet",
    mode: "solo",
    status: "live",
    startTimeIso: new Date(Date.now() + 3_600_000).toISOString(),
    prizeCoins: 5000,
    prizeGems: 120,
    maxTeams: 20,
    rules: [
      "Solo battle royale across dynamic weather & day/night transitions.",
      "No teaming; report suspicious players via the Match Statistics menu.",
      "Top 3 survivors earn Battle Coins and Battle Gems.",
    ],
    teams: [
      {
        teamName: "IRON_WOLF",
        captainName: "IRON_WOLF",
        members: ["IRON_WOLF"],
        points: 17,
        eliminations: 5,
        wins: 1,
        bestPlacement: 1,
      },
    ],
  },
];

/** Strictly validates server-verified Firebase email against ADMIN_EMAIL env or owner default. */
export function isAuthorizedAdmin(session: PlayerSession): boolean {
  const configured = (process.env["ADMIN_EMAIL"] ?? DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  if (!session.emailVerified || !session.verifiedEmail) return false;
  return session.verifiedEmail.trim().toLowerCase() === configured;
}

function removeSocketFromQueues(socketId: string) {
  for (const mode of ["solo", "duo", "squad"] as const) {
    const q = matchmakingQueues[mode];
    const idx = q.findIndex((e) => e.socketId === socketId);
    if (idx >= 0) q.splice(idx, 1);
  }
}

function broadcastQueueUpdates(ctx: EngineContext, mode: GameMode) {
  const q = matchmakingQueues[mode];
  const needed = QUEUE_TARGET_SIZE[mode];
  for (const entry of q) {
    ctx.io.to(entry.socketId).emit("matchmaking:status", {
      searching: true,
      mode,
      queueCount: q.length,
      needed,
      estimatedSec: Math.max(5, (needed - q.length) * 12),
    });
  }
}

function placementPoints(placement: number): number {
  if (placement === 1) return 12;
  if (placement === 2) return 9;
  if (placement === 3) return 7;
  if (placement === 4) return 5;
  if (placement === 5) return 3;
  return placement <= 10 ? 1 : 0;
}

export function createRoomEnvironment() {
  return {
    weather: "sunny" as const,
    nextWeather: "sunny" as const,
    weatherBlend: 0,
    timeOfDay: 10.5,
  };
}

export function tickRoomEnvironment(ctx: EngineContext, room: ServerRoom, dtSec: number) {
  const seedCounter = Math.floor((Date.now() - room.matchStartedAt) / 1000);
  room.envState = advanceEnvironmentCycle(room.envState, dtSec, seedCounter);
  room.envBroadcastAccum += dtSec;
  if (room.envBroadcastAccum >= 1.5) {
    room.envBroadcastAccum = 0;
    ctx.io.to(room.code).emit("world:env", { ...room.envState });
  }
}

export interface CompetitiveCallbacks {
  toRoomState: (room: ServerRoom) => RoomState;
  broadcastRoomState: (room: ServerRoom) => void;
  leaveCurrentRoom: (socket: GameSocket, session: PlayerSession) => void;
  createMatchmadeRoom: (mode: GameMode, entries: QueueEntry[]) => void;
}

export function registerCompetitiveEvents(
  ctx: EngineContext,
  socket: GameSocket,
  session: PlayerSession,
  cb: CompetitiveCallbacks,
) {
  socket.on("player:cosmetics", (payload) => {
    if (!ctx.limiter.allow(socket.id, "cosmetics", 15, 5_000)) return;
    if (!payload?.cosmetics || typeof payload.cosmetics !== "object") return;
    session.cosmetics = payload.cosmetics;
    if (session.roomCode) {
      const room = ctx.rooms.get(session.roomCode);
      const rp = room?.players.get(session.id);
      if (room && rp) {
        rp.state.cosmetics = payload.cosmetics;
        cb.broadcastRoomState(room);
      }
    }
  });

  // Squad Leader Kick
  socket.on("room:kick", (payload, ack) => {
    if (!session.roomCode) {
      ack?.({ ok: false, error: "Not inside a room." });
      return;
    }
    const room = ctx.rooms.get(session.roomCode);
    if (!room || room.hostId !== session.id) {
      ack?.({ ok: false, error: "Only the squad leader can kick players." });
      return;
    }
    if (payload.targetId === session.id || !room.players.has(payload.targetId)) {
      ack?.({ ok: false, error: "Player not found in squad." });
      return;
    }
    const targetRp = room.players.get(payload.targetId);
    if (targetRp) {
      const targetSocket = ctx.io.sockets.sockets.get(targetRp.socketId);
      const targetSession = ctx.sessions.get(targetRp.socketId);
      if (targetSocket && targetSession) {
        cb.leaveCurrentRoom(targetSocket, targetSession);
        targetSocket.emit("room:update", null);
        targetSocket.emit("network:error", { message: "You were removed from the squad." });
      }
    }
    ack?.({ ok: true, data: cb.toRoomState(room) });
  });

  // Squad Leader Transfer
  socket.on("room:transferHost", (payload, ack) => {
    if (!session.roomCode) {
      ack?.({ ok: false, error: "Not inside a room." });
      return;
    }
    const room = ctx.rooms.get(session.roomCode);
    if (!room || room.hostId !== session.id) {
      ack?.({ ok: false, error: "Only the squad leader can transfer leadership." });
      return;
    }
    if (!room.players.has(payload.targetId)) {
      ack?.({ ok: false, error: "Target player is not in the squad." });
      return;
    }
    room.hostId = payload.targetId;
    cb.broadcastRoomState(room);
    ack?.({ ok: true, data: cb.toRoomState(room) });
  });

  // Automatic Matchmaking Queue (with duplicate prevention)
  socket.on("matchmaking:join", (payload, ack) => {
    if (!ctx.limiter.allow(socket.id, "queue", 8, 10_000)) {
      ack?.({ ok: false, error: "Please wait before queueing again." });
      return;
    }
    const mode = normalizeGameMode(payload?.mode);
    removeSocketFromQueues(socket.id);
    const entry: QueueEntry = {
      socketId: socket.id,
      playerId: session.id,
      mode,
      skinIndex: clampSkinIndex(payload?.skinIndex ?? session.skinIndex),
      joinedAt: Date.now(),
    };
    const q = matchmakingQueues[mode];
    q.push(entry);
    const needed = QUEUE_TARGET_SIZE[mode];
    if (q.length >= needed) {
      const matched = q.splice(0, needed);
      for (const m of matched) {
        ctx.io.to(m.socketId).emit("matchmaking:status", {
          searching: false,
          mode,
          queueCount: needed,
          needed,
          estimatedSec: 0,
        });
      }
      cb.createMatchmadeRoom(mode, matched);
      ack?.({
        ok: true,
        data: { searching: false, mode, queueCount: needed, needed, estimatedSec: 0 },
      });
      return;
    }
    broadcastQueueUpdates(ctx, mode);
    ack?.({
      ok: true,
      data: {
        searching: true,
        mode,
        queueCount: q.length,
        needed,
        estimatedSec: Math.max(5, (needed - q.length) * 12),
      },
    });
  });

  socket.on("matchmaking:cancel", (ack) => {
    removeSocketFromQueues(socket.id);
    for (const mode of ["solo", "duo", "squad"] as const) {
      broadcastQueueUpdates(ctx, mode);
    }
    socket.emit("matchmaking:status", {
      searching: false,
      mode: "solo",
      queueCount: 0,
      needed: 2,
      estimatedSec: 0,
    });
    ack?.({ ok: true, data: null });
  });

  // WebRTC Team Voice Chat Signaling (scoped strictly to current squad room)
  socket.on("voice:signal", (payload) => {
    if (!ctx.limiter.allow(socket.id, "voice", 60, 5_000)) return;
    if (!session.roomCode) return;
    const room = ctx.rooms.get(session.roomCode);
    const targetRp = room?.players.get(payload.targetId);
    if (!room || !targetRp) return;
    ctx.io.to(targetRp.socketId).emit("voice:signal", {
      ...payload,
      fromId: session.id,
    });
  });

  socket.on("voice:state", (payload) => {
    if (!session.roomCode) return;
    socket.to(session.roomCode).emit("voice:state", {
      playerId: session.id,
      enabled: payload?.enabled === true,
      muted: payload?.muted === true,
    });
  });

  // Player Reporting (rate limited)
  socket.on("report:submit", (payload, ack) => {
    if (!ctx.limiter.allow(socket.id, "report", 4, 60_000)) {
      recordSecurityEvent({
        playerId: session.id,
        username: session.username,
        type: "rate_limit",
        detail: "Excessive report submission rate",
        severity: "low",
      });
      ack?.({ ok: false, error: "Too many reports submitted. Please wait a minute." });
      return;
    }
    const created = submitReportRecord({
      reporterName: session.username,
      targetId: payload?.targetId ?? "unknown",
      targetName: payload?.targetName ?? "Unknown Player",
      category: payload?.category ?? "other",
      description: payload?.description ?? "",
    });
    ack?.({ ok: true, data: { reportId: created.id } });
  });

  // Protected Admin Dashboard Endpoints (verified Firebase email check on server)
  socket.on("admin:overview", (ack) => {
    if (!isAuthorizedAdmin(session)) {
      ack?.({ ok: false, error: "Unauthorized: Admin verification required." });
      return;
    }
    const activeMatches = Array.from(ctx.rooms.values()).filter((r) => r.status === "in-match").length;
    const queuedPlayers =
      matchmakingQueues.solo.length +
      matchmakingQueues.duo.length +
      matchmakingQueues.squad.length;
    ack?.({
      ok: true,
      data: {
        activeMatches,
        connectedPlayers: ctx.sessions.size,
        queuedPlayers,
        uptimeSec: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
        reports: listReportRecords(),
        securityEvents: listSecurityEvents(),
      },
    });
  });

  socket.on("admin:resolveReport", (payload, ack) => {
    if (!isAuthorizedAdmin(session)) {
      ack?.({ ok: false, error: "Unauthorized: Admin verification required." });
      return;
    }
    const status = payload?.status === "dismissed" ? "dismissed" : "reviewed";
    const updated = resolveReportRecord(payload?.reportId ?? "", status);
    ack?.({ ok: true, data: updated });
  });

  // Tournament Lobby, Registration & Server-Computed Scoring
  socket.on("tournament:list", (ack) => {
    ack?.({ ok: true, data: tournaments });
  });

  socket.on("tournament:register", (payload, ack) => {
    if (!ctx.limiter.allow(socket.id, "tourney", 5, 30_000)) {
      ack?.({ ok: false, error: "Please wait before registering again." });
      return;
    }
    const tourney = tournaments.find((t) => t.id === payload?.tournamentId);
    if (!tourney) {
      ack?.({ ok: false, error: "Tournament not found." });
      return;
    }
    if (tourney.status === "completed") {
      ack?.({ ok: false, error: "Tournament registration is closed." });
      return;
    }
    if (tourney.teams.length >= tourney.maxTeams) {
      ack?.({ ok: false, error: "Tournament is full." });
      return;
    }
    const teamName = (payload?.teamName ?? "").trim().replace(/[^\w\s-]/g, "").slice(0, 24);
    if (teamName.length < 2) {
      ack?.({ ok: false, error: "Team name must be at least 2 characters." });
      return;
    }
    if (tourney.teams.some((tm) => tm.teamName.toLowerCase() === teamName.toLowerCase())) {
      ack?.({ ok: false, error: "That team name is already registered." });
      return;
    }
    const members = Array.isArray(payload?.members)
      ? payload.members
          .filter((m): m is string => typeof m === "string")
          .map((m) => m.trim().slice(0, 18))
          .filter((m) => m.length > 0)
          .slice(0, 4)
      : [session.username];
    tourney.teams.push({
      teamName,
      captainName: session.username,
      members: members.length > 0 ? members : [session.username],
      points: 0,
      eliminations: 0,
      wins: 0,
      bestPlacement: 0,
    });
    ctx.io.emit("tournaments:list", tournaments);
    ack?.({ ok: true, data: tournaments });
  });

  socket.on("tournament:adminSave", (payload, ack) => {
    if (!isAuthorizedAdmin(session)) {
      ack?.({ ok: false, error: "Unauthorized: Admin verification required." });
      return;
    }
    const title = (payload?.title ?? "").trim().slice(0, 48);
    if (title.length < 3) {
      ack?.({ ok: false, error: "Tournament title must be at least 3 characters." });
      return;
    }
    const existing = payload?.id ? tournaments.find((t) => t.id === payload.id) : undefined;
    if (existing) {
      existing.title = title;
      existing.mode = normalizeGameMode(payload.mode);
      existing.status = payload.status;
      existing.startTimeIso = payload.startTimeIso;
      existing.prizeCoins = Math.max(0, Math.min(100_000, Math.floor(payload.prizeCoins)));
      existing.prizeGems = Math.max(0, Math.min(10_000, Math.floor(payload.prizeGems)));
      existing.maxTeams = Math.max(2, Math.min(32, Math.floor(payload.maxTeams)));
    } else {
      tournaments.unshift({
        id: `tourn_${crypto.randomUUID().slice(0, 8)}`,
        title,
        mode: normalizeGameMode(payload.mode),
        status: payload.status,
        startTimeIso: payload.startTimeIso,
        prizeCoins: Math.max(0, Math.min(100_000, Math.floor(payload.prizeCoins))),
        prizeGems: Math.max(0, Math.min(10_000, Math.floor(payload.prizeGems))),
        maxTeams: Math.max(2, Math.min(32, Math.floor(payload.maxTeams))),
        rules: payload.rules.slice(0, 6),
        teams: [],
      });
    }
    ctx.io.emit("tournaments:list", tournaments);
    ack?.({ ok: true, data: tournaments });
  });

  socket.on("tournament:adminScore", (payload, ack) => {
    if (!isAuthorizedAdmin(session)) {
      ack?.({ ok: false, error: "Unauthorized: Admin verification required." });
      return;
    }
    const tourney = tournaments.find((t) => t.id === payload?.tournamentId);
    const team = tourney?.teams.find((tm) => tm.teamName === payload?.teamName);
    if (!tourney || !team) {
      ack?.({ ok: false, error: "Tournament or team not found." });
      return;
    }
    const placement = Math.max(1, Math.min(20, Math.floor(payload.placement)));
    const elims = Math.max(0, Math.min(40, Math.floor(payload.eliminations)));
    team.points += placementPoints(placement) + elims;
    team.eliminations += elims;
    if (placement === 1) team.wins += 1;
    team.bestPlacement = team.bestPlacement === 0 ? placement : Math.min(team.bestPlacement, placement);
    ctx.io.emit("tournaments:list", tournaments);
    ack?.({ ok: true, data: tournaments });
  });

  socket.on("disconnect", () => {
    removeSocketFromQueues(socket.id);
  });
}
