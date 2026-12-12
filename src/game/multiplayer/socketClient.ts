import { io, type Socket } from "socket.io-client";

import { getFirebaseIdToken, useAuth } from "../auth/authStore";
import { clearAiCombatants } from "../battle/aiOpponents";
import { useMatch } from "../battle/matchStore";
import type { GameMode } from "../data";
import { applyServerCorrection, playerRuntime, setPlayerSpawn } from "../map/playerState";
import { useGame } from "../store";
import { applyServerVehiclesSnapshot } from "../vehicles/vehicleStore";
import { registerInventoryMultiplayerHandlers, useInventory } from "../weapons/inventoryStore";
import { useMultiplayer } from "./multiplayerStore";
import {
  clampSkinIndex,
  normalizeRoomCode,
  sanitizeUsername,
  type ActionAck,
  type ClientToServerEvents,
  type FriendEntry,
  type RoomState,
  type ServerToClientEvents,
} from "./protocol";
import {
  applyWorldSnapshot,
  clearRemotePlayers,
  removeRemotePlayer,
  triggerRemoteWeaponEvent,
} from "./remotePlayers";
import { bindCompetitiveSocketEvents } from "./competitiveClient";
import { bindBattleAndVehicleSocketEvents, resetMultiplayerBattleState } from "./socketBattleBindings";

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: GameSocket | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let lastStateEmitMs = 0;
let lastKnownSkin = -1;
let lastSentKey = "";

const ACTIVE_EMIT_MS = 50; // 20Hz while moving / airborne / aiming
const IDLE_HEARTBEAT_MS = 500; // 2Hz lightweight heartbeat when stationary

export function getMultiplayerServerUrl(): string {
  const configured = import.meta.env["VITE_MULTIPLAYER_SERVER_URL"];
  if (typeof configured === "string" && configured.trim().length > 0) {
    return configured.trim();
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "http://localhost:3001";
}

// Wire inventory store actions to route through the authoritative Socket.IO server during multiplayer matches
registerInventoryMultiplayerHandlers({
  isMultiplayer: () => useMultiplayer.getState().inMultiplayerMatch && Boolean(socket?.connected),
  sendPickup: (lootId) => {
    socket?.emit("loot:pickup", { lootId }, (ack) => {
      if (!ack) return;
      if (ack.ok) {
        useInventory.getState().applyServerState(ack.data.inventory);
        useInventory.getState().pushNotice(ack.data.message, "#34d399");
      } else {
        useInventory.getState().pushNotice(ack.error, "#f87171");
      }
    });
  },
  sendEquip: (slot) => {
    socket?.emit("inventory:equip", { slot });
  },
  sendSwapPrimary: () => {
    socket?.emit("inventory:swap");
  },
  sendDrop: (payload) => {
    socket?.emit("inventory:drop", payload);
  },
  sendUseHealing: (healingId) => {
    socket?.emit("inventory:use", { healingId }, (ack) => {
      if (!ack) return;
      if (ack.ok) {
        useInventory.getState().applyServerState(ack.data.inventory);
        useInventory.getState().pushNotice(ack.data.message, "#34d399");
      } else {
        useInventory.getState().pushNotice(ack.error, "#fbbf24");
      }
    });
  },
  sendFire: (slot) => {
    socket?.emit("weapon:fire", { slot });
  },
  sendReload: (slot) => {
    socket?.emit("weapon:reload", { slot });
  },
});

function sendIdentify(target: GameSocket) {
  const mp = useMultiplayer.getState();
  const game = useGame.getState();
  const authProfile = useAuth.getState().profile;
  const preferredName = authProfile?.username ?? mp.username;
  const cleanName = sanitizeUsername(preferredName) || `UNIT_${Math.floor(1000 + Math.random() * 9000)}`;
  const skinIndex = clampSkinIndex(game.skinIndex);
  lastKnownSkin = skinIndex;

  void getFirebaseIdToken().then((token) => {
      const payload = token
        ? { username: cleanName, skinIndex, savedFriends: mp.savedFriends, idToken: token }
        : { username: cleanName, skinIndex, savedFriends: mp.savedFriends };
      target.emit("player:identify", payload, (ack) => {
        if (!ack) return;
        if (ack.ok) {
          useMultiplayer.getState().setSession(ack.data.playerId, ack.data.username);
          useMultiplayer.getState().setNetworkError(null);
        } else {
          useMultiplayer.getState().setNetworkError(ack.error);
        }
      });
    });
}

function startPingLoop(target: GameSocket) {
  if (pingTimer !== null) clearInterval(pingTimer);
  pingTimer = setInterval(() => {
    if (target.connected) target.emit("ping:check", Date.now());
  }, 5000);
}

function stopPingLoop() {
  if (pingTimer !== null) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
}

export function connectMultiplayer(): GameSocket {
  if (socket) {
    if (!socket.connected) {
      useMultiplayer.getState().setConnectionStatus("connecting");
      socket.connect();
    }
    return socket;
  }

  const url = getMultiplayerServerUrl();
  useMultiplayer.getState().setConnectionStatus("connecting");
  useMultiplayer.getState().setNetworkError(null);

  const client: GameSocket = io(url, {
    path: "/socket.io",
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  });

  socket = client;

  client.on("connect", () => {
    useMultiplayer.getState().setConnectionStatus("connected");
    useMultiplayer.getState().setNetworkError(null);
    sendIdentify(client);
    client.emit("ping:check", Date.now());
    startPingLoop(client);
  });

  client.on("disconnect", (reason) => {
    stopPingLoop();
    clearRemotePlayers();
    const mp = useMultiplayer.getState();
    const wasInMatch = mp.inMultiplayerMatch;
    mp.resetSessionOnDisconnect();

    if (reason === "io client disconnect") {
      mp.setConnectionStatus("disconnected");
    } else {
      mp.setConnectionStatus("reconnecting");
      if (wasInMatch) {
        mp.setNetworkError("Connection lost. Reconnecting to multiplayer server...");
      }
    }
  });

  client.on("connect_error", (err) => {
    useMultiplayer.getState().setConnectionStatus("error");
    useMultiplayer.getState().setNetworkError(err.message || "Unable to reach the multiplayer server.");
  });

  client.io.on("reconnect_attempt", () => {
    useMultiplayer.getState().setConnectionStatus("reconnecting");
  });

  client.on("session:ready", ({ playerId, username }) => {
    useMultiplayer.getState().setSession(playerId, username);
    client.emit("rooms:refresh");
  });

  client.on("rooms:list", (rooms) => {
    useMultiplayer.getState().setPublicRooms(rooms);
  });

  client.on("room:update", (room) => {
    const mp = useMultiplayer.getState();
    mp.setRoom(room);
    if (!room && mp.inMultiplayerMatch) {
      clearRemotePlayers();
      mp.setInMultiplayerMatch(false);
      mp.setRemotePlayerCount(0);
    }
  });

  client.on("match:started", ({ mode, spawn, players, inventory, loot, safeZone, vehicles }) => {
    clearRemotePlayers();
    clearAiCombatants();
    setPlayerSpawn(spawn.x, spawn.y, spawn.z, spawn.yaw);
    const invStore = useInventory.getState();
    invStore.applyServerState(inventory);
    invStore.applyServerLootSnapshot(loot);

    const mp = useMultiplayer.getState();
    const count = applyWorldSnapshot(players, mp.playerId);
    applyServerVehiclesSnapshot(vehicles ?? [], mp.playerId);
    useMatch.getState().startMultiplayerMatch(mode ?? "solo", Math.max(1, players.length), safeZone);
    mp.setRemotePlayerCount(count);
    mp.setInMultiplayerMatch(true);
    mp.setMultiplayerOpen(false);
    mp.setNetworkError(null);
    useGame.getState().setPanel(null);
    useGame.getState().setScreen("playing");
  });

  bindBattleAndVehicleSocketEvents(client, () => socket);
  bindCompetitiveSocketEvents(client, () => socket);

  client.on("world:snapshot", ({ players }) => {
    const mp = useMultiplayer.getState();
    const count = applyWorldSnapshot(players, mp.playerId);
    if (count !== mp.remotePlayerCount) mp.setRemotePlayerCount(count);
  });

  client.on("inventory:sync", (inventory) => {
    useInventory.getState().applyServerState(inventory);
  });

  client.on("loot:update", (delta) => {
    useInventory.getState().applyServerLootDelta(delta);
  });

  client.on("weapon:event", ({ playerId, type, weaponId }) => {
    if (playerId === useMultiplayer.getState().playerId) return;
    triggerRemoteWeaponEvent(playerId, type, weaponId);
  });

  client.on("player:correction", ({ x, y, z }) => {
    applyServerCorrection(x, y, z);
  });

  client.on("player:left", ({ playerId }) => {
    const count = removeRemotePlayer(playerId);
    useMultiplayer.getState().setRemotePlayerCount(count);
  });

  client.on("friends:update", (friends) => {
    useMultiplayer.getState().setFriends(friends);
  });

  client.on("invite:received", (invite) => {
    useMultiplayer.getState().addInvite(invite);
  });

  client.on("invite:expired", ({ inviteId }) => {
    useMultiplayer.getState().removeInvite(inviteId);
  });

  client.on("network:error", ({ message }) => {
    useMultiplayer.getState().setNetworkError(message);
  });

  client.on("pong:check", (sentAt) => {
    const rtt = Math.max(1, Math.min(999, Date.now() - sentAt));
    useMultiplayer.getState().setPingMs(rtt);
  });

  return client;
}

export function disconnectMultiplayer() {
  stopPingLoop();
  clearRemotePlayers();
  resetMultiplayerBattleState();
  if (socket) {
    socket.disconnect();
    socket.removeAllListeners();
    socket = null;
  }
  const mp = useMultiplayer.getState();
  mp.resetSessionOnDisconnect();
  mp.setConnectionStatus("disconnected");
}

function ensureConnectedSocket(): GameSocket | null {
  const client = connectMultiplayer();
  if (!client.connected) {
    useMultiplayer.getState().setNetworkError("Connecting to multiplayer server...");
    return null;
  }
  return client;
}

export function identifyPlayer(rawName: string): Promise<ActionAck<{ playerId: string; username: string }>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  const cleanName = sanitizeUsername(rawName);
  const skinIndex = clampSkinIndex(useGame.getState().skinIndex);
  const savedFriends = useMultiplayer.getState().savedFriends;

  return new Promise((resolve) => {
    client.emit("player:identify", { username: cleanName, skinIndex, savedFriends }, (ack) => {
      if (ack.ok) {
        useMultiplayer.getState().setSession(ack.data.playerId, ack.data.username);
        useMultiplayer.getState().setNetworkError(null);
      } else {
        useMultiplayer.getState().setNetworkError(ack.error);
      }
      resolve(ack);
    });
  });
}

export function syncSkinToServer(skinIndex: number) {
  const clamped = clampSkinIndex(skinIndex);
  if (clamped === lastKnownSkin) return;
  lastKnownSkin = clamped;
  if (socket?.connected) socket.emit("player:skin", { skinIndex: clamped });
}

export function refreshRooms() {
  if (socket?.connected) socket.emit("rooms:refresh");
}

export function createRoom(
  name: string,
  isPrivate: boolean,
  mode?: GameMode,
): Promise<ActionAck<RoomState>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  const skinIndex = clampSkinIndex(useGame.getState().skinIndex);
  const selectedMode = mode ?? useGame.getState().mode;
  return new Promise((resolve) => {
    client.emit("room:create", { name, isPrivate, skinIndex, mode: selectedMode }, (ack) => {
      if (ack.ok) {
        useMultiplayer.getState().setRoom(ack.data);
        useMultiplayer.getState().setNetworkError(null);
      } else {
        useMultiplayer.getState().setNetworkError(ack.error);
      }
      resolve(ack);
    });
  });
}

export function joinRoom(rawCode: string): Promise<ActionAck<RoomState>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  const code = normalizeRoomCode(rawCode);
  const skinIndex = clampSkinIndex(useGame.getState().skinIndex);
  return new Promise((resolve) => {
    client.emit("room:join", { code, skinIndex }, (ack) => {
      if (ack.ok) {
        useMultiplayer.getState().setRoom(ack.data);
        useMultiplayer.getState().setNetworkError(null);
      } else {
        useMultiplayer.getState().setNetworkError(ack.error);
      }
      resolve(ack);
    });
  });
}

export function quickPlayRoom(mode?: GameMode): Promise<ActionAck<RoomState>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  const skinIndex = clampSkinIndex(useGame.getState().skinIndex);
  const selectedMode = mode ?? useGame.getState().mode;
  return new Promise((resolve) => {
    client.emit("room:quickplay", { skinIndex, mode: selectedMode }, (ack) => {
      if (ack.ok) {
        useMultiplayer.getState().setRoom(ack.data);
        useMultiplayer.getState().setNetworkError(null);
      } else {
        useMultiplayer.getState().setNetworkError(ack.error);
      }
      resolve(ack);
    });
  });
}

export function setReady(ready: boolean): Promise<ActionAck<RoomState>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  return new Promise((resolve) => {
    client.emit("room:ready", { ready }, (ack) => {
      if (ack.ok) {
        useMultiplayer.getState().setRoom(ack.data);
        useMultiplayer.getState().setNetworkError(null);
      } else {
        useMultiplayer.getState().setNetworkError(ack.error);
      }
      resolve(ack);
    });
  });
}

export function startMatch(): Promise<ActionAck<RoomState>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  return new Promise((resolve) => {
    client.emit("room:start", (ack) => {
      if (!ack.ok) useMultiplayer.getState().setNetworkError(ack.error);
      resolve(ack);
    });
  });
}

export function leaveRoom(): Promise<ActionAck<null>> {
  clearRemotePlayers();
  const mp = useMultiplayer.getState();
  mp.setInMultiplayerMatch(false);
  mp.setRemotePlayerCount(0);

  if (!socket?.connected) {
    mp.setRoom(null);
    return Promise.resolve({ ok: true, data: null });
  }
  const activeSocket = socket;
  return new Promise((resolve) => {
    activeSocket.emit("room:leave", (ack) => {
      useMultiplayer.getState().setRoom(null);
      resolve(ack);
    });
  });
}

export function addFriend(rawUsername: string): Promise<ActionAck<FriendEntry[]>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  return new Promise((resolve) => {
    client.emit("friend:add", { username: sanitizeUsername(rawUsername) }, (ack) => {
      if (ack.ok) {
        useMultiplayer.getState().setFriends(ack.data);
        useMultiplayer.getState().setNetworkError(null);
      } else {
        useMultiplayer.getState().setNetworkError(ack.error);
      }
      resolve(ack);
    });
  });
}

export function removeFriend(rawUsername: string): Promise<ActionAck<FriendEntry[]>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  return new Promise((resolve) => {
    client.emit("friend:remove", { username: sanitizeUsername(rawUsername) }, (ack) => {
      if (ack.ok) useMultiplayer.getState().setFriends(ack.data);
      else useMultiplayer.getState().setNetworkError(ack.error);
      resolve(ack);
    });
  });
}

export function inviteFriend(targetUsername: string): Promise<ActionAck<null>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  return new Promise((resolve) => {
    client.emit("friend:invite", { targetUsername }, (ack) => {
      if (!ack.ok) useMultiplayer.getState().setNetworkError(ack.error);
      else useMultiplayer.getState().setNetworkError(null);
      resolve(ack);
    });
  });
}

export function respondToInvite(inviteId: string, accept: boolean): Promise<ActionAck<RoomState | null>> {
  const client = ensureConnectedSocket();
  if (!client) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  const skinIndex = clampSkinIndex(useGame.getState().skinIndex);
  return new Promise((resolve) => {
    client.emit("friend:invite:respond", { inviteId, accept, skinIndex }, (ack) => {
      useMultiplayer.getState().removeInvite(inviteId);
      if (ack.ok) {
        if (ack.data) {
          useMultiplayer.getState().setRoom(ack.data);
          useMultiplayer.getState().setMultiplayerOpen(true);
        }
        useMultiplayer.getState().setNetworkError(null);
      } else {
        useMultiplayer.getState().setNetworkError(ack.error);
      }
      resolve(ack);
    });
  });
}

/**
 * Optimized network emitter: streams at 20Hz while moving/airborne/rotating/aiming,
 * and drops to a 2Hz heartbeat when stationary to avoid unnecessary network updates.
 */
export function emitPlayerStateIfDue(nowMs: number) {
  if (!socket?.connected) return;
  if (!useMultiplayer.getState().inMultiplayerMatch) return;

  const aiming = useInventory.getState().aiming || playerRuntime.touchAim;
  const aimPitchKey = aiming ? Math.round(playerRuntime.pitch * 15) : 0;
  const key = `${Math.round(playerRuntime.x * 20)}:${Math.round(playerRuntime.y * 20)}:${Math.round(playerRuntime.z * 20)}:${Math.round(playerRuntime.charYaw * 20)}:${playerRuntime.locomotion}:${aiming ? 1 : 0}:${aimPitchKey}`;
  const changed = key !== lastSentKey;
  const interval = changed ? ACTIVE_EMIT_MS : IDLE_HEARTBEAT_MS;
  if (nowMs - lastStateEmitMs < interval) return;

  lastStateEmitMs = nowMs;
  lastSentKey = key;

  socket.emit("player:state", {
    x: playerRuntime.x,
    y: playerRuntime.y,
    z: playerRuntime.z,
    vx: playerRuntime.vx,
    vy: playerRuntime.vy,
    vz: playerRuntime.vz,
    yaw: playerRuntime.yaw,
    charYaw: playerRuntime.charYaw,
    moving: playerRuntime.moving,
    sprinting: playerRuntime.sprinting,
    jumping: !playerRuntime.grounded && playerRuntime.vy > 0.2,
    grounded: playerRuntime.grounded,
    locomotion: playerRuntime.locomotion,
    aiming,
    aimPitch: playerRuntime.pitch,
  });
}
