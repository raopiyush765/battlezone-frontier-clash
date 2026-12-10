import crypto from "node:crypto";

import {
  clampSkinIndex,
  isValidUsername,
  sanitizeUsername,
  type FriendEntry,
  type FriendStatus,
} from "../src/game/multiplayer/protocol";
import type { EngineContext, GameSocket, PendingInvite, PlayerSession } from "./engineTypes";

export function computeFriendStatus(
  ctx: EngineContext,
  targetLower: string,
): { status: FriendStatus; roomCode: string | null } {
  const sid = ctx.usernameToSocket.get(targetLower);
  if (!sid) return { status: "offline", roomCode: null };
  const session = ctx.sessions.get(sid);
  if (!session) return { status: "offline", roomCode: null };
  if (!session.roomCode) return { status: "online", roomCode: null };
  const room = ctx.rooms.get(session.roomCode);
  if (!room) return { status: "online", roomCode: null };
  return {
    status: room.status === "in-match" ? "in-match" : "in-room",
    roomCode: room.isPrivate ? null : room.code,
  };
}

export function buildFriendEntries(ctx: EngineContext, session: PlayerSession): FriendEntry[] {
  return Array.from(session.friends, (friendName) => {
    const info = computeFriendStatus(ctx, friendName.toLowerCase());
    return { username: friendName, status: info.status, roomCode: info.roomCode };
  });
}

export function pushFriends(ctx: EngineContext, session: PlayerSession) {
  ctx.io.to(session.socketId).emit("friends:update", buildFriendEntries(ctx, session));
}

export function notifyWatchers(ctx: EngineContext, username: string) {
  const lower = username.toLowerCase();
  for (const s of ctx.sessions.values()) {
    for (const f of s.friends) {
      if (f.toLowerCase() === lower) {
        pushFriends(ctx, s);
        break;
      }
    }
  }
}

export function registerFriendEvents(ctx: EngineContext, socket: GameSocket, session: PlayerSession) {
  socket.on("friend:add", (payload, ack) => {
    if (!ctx.limiter.allow(socket.id, "friend", 12, 10_000)) {
      ack?.({ ok: false, error: "Too many friend requests. Wait a moment." });
      return;
    }
    const clean = sanitizeUsername(payload?.username ?? "");
    if (!isValidUsername(clean)) {
      ack?.({ ok: false, error: "Enter a valid username (3-16 characters)." });
      return;
    }
    if (clean.toLowerCase() === session.username.toLowerCase()) {
      ack?.({ ok: false, error: "You cannot add yourself as a friend." });
      return;
    }
    for (const existing of session.friends) {
      if (existing.toLowerCase() === clean.toLowerCase()) {
        ack?.({ ok: true, data: buildFriendEntries(ctx, session) });
        return;
      }
    }
    if (session.friends.size >= 40) {
      ack?.({ ok: false, error: "Friend list limit reached (40)." });
      return;
    }
    const targetSid = ctx.usernameToSocket.get(clean.toLowerCase());
    const canonical = targetSid ? (ctx.sessions.get(targetSid)?.username ?? clean) : clean;
    session.friends.add(canonical);
    const entries = buildFriendEntries(ctx, session);
    socket.emit("friends:update", entries);
    ack?.({ ok: true, data: entries });
  });

  socket.on("friend:remove", (payload, ack) => {
    const targetLower = sanitizeUsername(payload?.username ?? "").toLowerCase();
    for (const f of Array.from(session.friends)) {
      if (f.toLowerCase() === targetLower) session.friends.delete(f);
    }
    const entries = buildFriendEntries(ctx, session);
    socket.emit("friends:update", entries);
    ack?.({ ok: true, data: entries });
  });

  socket.on("friend:invite", (payload, ack) => {
    if (!ctx.limiter.allow(socket.id, "invite", 8, 10_000)) {
      ack?.({ ok: false, error: "Too many invites sent. Please wait." });
      return;
    }
    if (!session.roomCode) {
      ack?.({ ok: false, error: "Create or join a room before inviting friends." });
      return;
    }
    const room = ctx.rooms.get(session.roomCode);
    if (!room || room.players.size >= room.maxPlayers) {
      ack?.({ ok: false, error: "Your room is full or unavailable." });
      return;
    }
    const targetLower = sanitizeUsername(payload?.targetUsername ?? "").toLowerCase();
    const targetSid = ctx.usernameToSocket.get(targetLower);
    const targetSession = targetSid ? ctx.sessions.get(targetSid) : undefined;
    if (!targetSession) {
      ack?.({ ok: false, error: "That player is currently offline." });
      return;
    }

    const inviteId = crypto.randomUUID();
    const timer = setTimeout(() => {
      if (ctx.invites.delete(inviteId)) {
        ctx.io.to(targetSession.socketId).emit("invite:expired", { inviteId });
      }
    }, 60_000);
    timer.unref();

    const invite: PendingInvite = {
      id: inviteId,
      fromUsername: session.username,
      toUsername: targetSession.username,
      roomCode: room.code,
      roomName: room.name,
      createdAt: Date.now(),
      timer,
    };
    ctx.invites.set(invite.id, invite);
    ctx.io.to(targetSession.socketId).emit("invite:received", {
      id: invite.id,
      fromUsername: invite.fromUsername,
      roomCode: invite.roomCode,
      roomName: invite.roomName,
      createdAt: invite.createdAt,
    });
    ack?.({ ok: true, data: null });
  });

  socket.on("friend:invite:respond", (payload, ack) => {
    const invite = ctx.invites.get(payload?.inviteId ?? "");
    if (!invite || invite.toUsername.toLowerCase() !== session.username.toLowerCase()) {
      ack?.({ ok: false, error: "Invitation expired or no longer valid." });
      return;
    }
    clearTimeout(invite.timer);
    ctx.invites.delete(invite.id);
    if (!payload?.accept) {
      ack?.({ ok: true, data: null });
      return;
    }
    const room = ctx.rooms.get(invite.roomCode);
    if (!room) {
      ack?.({ ok: false, error: "That room has already closed." });
      return;
    }
    ack?.(ctx.joinExistingRoom(socket, session, room, clampSkinIndex(payload.skinIndex ?? session.skinIndex)));
  });
}
