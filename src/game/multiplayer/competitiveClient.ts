import type { Socket } from "socket.io-client";

import type { GameMode } from "../data";
import { useEnvironment } from "../environment/weatherState";
import type { CosmeticLoadout } from "../progression/cosmeticsCatalog";
import { useProgression } from "../progression/progressionStore";
import { useGame } from "../store";
import { useMultiplayer } from "./multiplayerStore";
import {
  clampSkinIndex,
  type ActionAck,
  type AdminOverviewPayload,
  type ClientToServerEvents,
  type MatchmakingStatusPayload,
  type PlayerReportRecord,
  type ReportCategory,
  type RoomState,
  type ServerToClientEvents,
  type TournamentRecord,
} from "./protocol";
import {
  disableTeamVoiceChat,
  handleIncomingVoiceSignal,
  registerVoiceTransport,
} from "./voiceChat";

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let getSocketRef: () => GameSocket | null = () => null;

export function bindCompetitiveSocketEvents(
  client: GameSocket,
  getSocket: () => GameSocket | null,
) {
  getSocketRef = getSocket;

  registerVoiceTransport(
    (payload) => {
      getSocket()?.emit("voice:signal", payload);
    },
    (enabled, muted) => {
      getSocket()?.emit("voice:state", { enabled, muted });
    },
  );

  client.on("world:env", (env) => {
    useEnvironment.getState().setServerEnvironment(env);
  });

  client.on("matchmaking:status", (status) => {
    useMultiplayer.getState().setMatchmaking(status.searching ? status : null);
  });

  client.on("voice:signal", (payload) => {
    void handleIncomingVoiceSignal(payload);
  });

  client.on("voice:state", ({ playerId, enabled, muted }) => {
    useMultiplayer.getState().setVoicePeer(playerId, { enabled, muted });
  });

  client.on("tournaments:list", (list) => {
    useMultiplayer.getState().setTournaments(list);
  });

  client.on("connect", () => {
    client.emit("player:cosmetics", { cosmetics: useProgression.getState().loadout });
    client.emit("tournament:list", (ack) => {
      if (ack?.ok) useMultiplayer.getState().setTournaments(ack.data);
    });
  });

  client.on("disconnect", () => {
    disableTeamVoiceChat();
  });
}

export function syncCosmeticsToServer(cosmetics: CosmeticLoadout) {
  const s = getSocketRef();
  if (s?.connected) {
    s.emit("player:cosmetics", { cosmetics });
  }
}

export function kickRoomPlayer(targetId: string): Promise<ActionAck<RoomState>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to server." });
  return new Promise((resolve) => {
    s.emit("room:kick", { targetId }, (ack) => {
      if (ack.ok) useMultiplayer.getState().setRoom(ack.data);
      else useMultiplayer.getState().setNetworkError(ack.error);
      resolve(ack);
    });
  });
}

export function transferRoomHost(targetId: string): Promise<ActionAck<RoomState>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to server." });
  return new Promise((resolve) => {
    s.emit("room:transferHost", { targetId }, (ack) => {
      if (ack.ok) useMultiplayer.getState().setRoom(ack.data);
      else useMultiplayer.getState().setNetworkError(ack.error);
      resolve(ack);
    });
  });
}

export function joinMatchmakingQueue(mode: GameMode): Promise<ActionAck<MatchmakingStatusPayload>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to server." });
  const skinIndex = clampSkinIndex(useGame.getState().skinIndex);
  return new Promise((resolve) => {
    s.emit("matchmaking:join", { mode, skinIndex }, (ack) => {
      if (ack.ok) {
        useMultiplayer.getState().setMatchmaking(ack.data.searching ? ack.data : null);
      } else {
        useMultiplayer.getState().setNetworkError(ack.error);
      }
      resolve(ack);
    });
  });
}

export function cancelMatchmakingQueue(): Promise<ActionAck<null>> {
  const s = getSocketRef();
  useMultiplayer.getState().setMatchmaking(null);
  if (!s?.connected) return Promise.resolve({ ok: true, data: null });
  return new Promise((resolve) => {
    s.emit("matchmaking:cancel", (ack) => resolve(ack));
  });
}

export function submitPlayerReport(
  targetId: string,
  targetName: string,
  category: ReportCategory,
  description: string,
): Promise<ActionAck<{ reportId: string }>> {
  const s = getSocketRef();
  if (!s?.connected) {
    return Promise.resolve({ ok: true, data: { reportId: `local-${Date.now()}` } });
  }
  return new Promise((resolve) => {
    s.emit("report:submit", { targetId, targetName, category, description }, (ack) => resolve(ack));
  });
}

export function fetchAdminOverview(): Promise<ActionAck<AdminOverviewPayload>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  return new Promise((resolve) => {
    s.emit("admin:overview", (ack) => {
      if (ack.ok) useMultiplayer.getState().setAdminOverview(ack.data);
      resolve(ack);
    });
  });
}

export function resolveAdminReport(
  reportId: string,
  status: "reviewed" | "dismissed",
): Promise<ActionAck<PlayerReportRecord[]>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to multiplayer server." });
  return new Promise((resolve) => {
    s.emit("admin:resolveReport", { reportId, status }, (ack) => {
      if (ack.ok) {
        const cur = useMultiplayer.getState().adminOverview;
        if (cur) useMultiplayer.getState().setAdminOverview({ ...cur, reports: ack.data });
      }
      resolve(ack);
    });
  });
}

export function refreshTournaments(): Promise<ActionAck<TournamentRecord[]>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to server." });
  return new Promise((resolve) => {
    s.emit("tournament:list", (ack) => {
      if (ack.ok) useMultiplayer.getState().setTournaments(ack.data);
      resolve(ack);
    });
  });
}

export function registerTournamentTeam(
  tournamentId: string,
  teamName: string,
  members: string[],
): Promise<ActionAck<TournamentRecord[]>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to server." });
  return new Promise((resolve) => {
    s.emit("tournament:register", { tournamentId, teamName, members }, (ack) => {
      if (ack.ok) useMultiplayer.getState().setTournaments(ack.data);
      resolve(ack);
    });
  });
}

export function saveAdminTournament(payload: {
  id?: string;
  title: string;
  mode: GameMode;
  status: TournamentRecord["status"];
  startTimeIso: string;
  prizeCoins: number;
  prizeGems: number;
  maxTeams: number;
  rules: string[];
}): Promise<ActionAck<TournamentRecord[]>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to server." });
  return new Promise((resolve) => {
    s.emit("tournament:adminSave", payload, (ack) => {
      if (ack.ok) useMultiplayer.getState().setTournaments(ack.data);
      resolve(ack);
    });
  });
}

export function recordAdminTournamentScore(payload: {
  tournamentId: string;
  teamName: string;
  placement: number;
  eliminations: number;
}): Promise<ActionAck<TournamentRecord[]>> {
  const s = getSocketRef();
  if (!s?.connected) return Promise.resolve({ ok: false, error: "Not connected to server." });
  return new Promise((resolve) => {
    s.emit("tournament:adminScore", payload, (ack) => {
      if (ack.ok) useMultiplayer.getState().setTournaments(ack.data);
      resolve(ack);
    });
  });
}
