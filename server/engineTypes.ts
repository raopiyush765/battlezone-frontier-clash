import type { Server, Socket } from "socket.io";

import type { SafeZoneState } from "../src/game/battle/safeZone";
import type { GameMode } from "../src/game/data";
import type { EnvironmentSnapshot } from "../src/game/environment/weatherState";
import type {
  ClientToServerEvents,
  RoomInvite,
  RoomState,
  RoomStatus,
  ServerToClientEvents,
} from "../src/game/multiplayer/protocol";
import type { CosmeticLoadout } from "../src/game/progression/cosmeticsCatalog";
import type { VehicleSnapshot } from "../src/game/vehicles/vehicleData";
import type { WorldLootItem } from "../src/game/weapons/weaponData";
import type { ServerRoomPlayer } from "./matchState";
import type { SocketRateLimiter } from "./rateLimiter";

export type GameIO = Server<ClientToServerEvents, ServerToClientEvents>;
export type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export type PlayerSession = {
  id: string;
  socketId: string;
  username: string;
  verifiedUid: string | null;
  verifiedEmail: string | null;
  emailVerified: boolean;
  skinIndex: number;
  cosmetics?: CosmeticLoadout;
  roomCode: string | null;
  friends: Set<string>;
};

export type ServerRoom = {
  code: string;
  name: string;
  mode: GameMode;
  isPrivate: boolean;
  hostId: string;
  maxPlayers: number;
  status: RoomStatus;
  countdown: number | null;
  countdownTimer: ReturnType<typeof setInterval> | null;
  players: Map<string, ServerRoomPlayer>;
  loot: Map<string, WorldLootItem>;
  vehicles: Map<string, VehicleSnapshot>;
  safeZone: SafeZoneState;
  envState: EnvironmentSnapshot;
  envBroadcastAccum: number;
  matchStartedAt: number;
  matchEnded: boolean;
  zoneTickAccum: number;
  nextSpawnSlot: number;
};

export type PendingInvite = RoomInvite & {
  toUsername: string;
  timer: ReturnType<typeof setTimeout>;
};

export type EngineContext = {
  io: GameIO;
  sessions: Map<string, PlayerSession>;
  usernameToSocket: Map<string, string>;
  rooms: Map<string, ServerRoom>;
  invites: Map<string, PendingInvite>;
  limiter: SocketRateLimiter;
  getMatchContext: (session: PlayerSession) => { room: ServerRoom; rp: ServerRoomPlayer } | null;
  joinExistingRoom: (
    socket: GameSocket,
    session: PlayerSession,
    room: ServerRoom,
    skinIndex: number,
  ) => { ok: true; data: RoomState } | { ok: false; error: string };
};
