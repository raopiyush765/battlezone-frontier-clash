import type { SafeZoneState } from "../battle/safeZone";
import type { GameMode } from "../data";
import type { LocomotionState } from "../map/characterAnim";
import type { VehicleSnapshot } from "../vehicles/vehicleData";
import type {
  AmmoType,
  HealingId,
  PlayerInventory,
  WeaponId,
  WeaponSlotKey,
  WorldLootItem,
} from "../weapons/weaponData";

export const MAX_ROOM_PLAYERS = 20;
export const COUNTDOWN_SECONDS = 5;
export const SKIN_COUNT = 4;

export type RoomStatus = "lobby" | "countdown" | "in-match";

export type RoomPlayer = {
  id: string;
  username: string;
  skinIndex: number;
  ready: boolean;
  isHost: boolean;
  health: number;
  connected: boolean;
};

export type RoomSummary = {
  code: string;
  name: string;
  mode: GameMode;
  isPrivate: boolean;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
  hostName: string;
};

export type RoomState = {
  code: string;
  name: string;
  mode: GameMode;
  isPrivate: boolean;
  hostId: string;
  maxPlayers: number;
  status: RoomStatus;
  countdown: number | null;
  players: RoomPlayer[];
};

export type PlayerSnapshot = {
  id: string;
  username: string;
  skinIndex: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  charYaw: number;
  moving: boolean;
  sprinting: boolean;
  jumping: boolean;
  grounded: boolean;
  locomotion: LocomotionState;
  equippedWeapon: WeaponId | null;
  aiming: boolean;
  aimPitch?: number;
  reloading: boolean;
  health: number;
  armor: number;
  alive: boolean;
  vehicleId: string | null;
  ts: number;
};

export type PlayerStateInput = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  charYaw: number;
  moving: boolean;
  sprinting: boolean;
  jumping: boolean;
  grounded: boolean;
  locomotion?: LocomotionState;
  aiming?: boolean;
  aimPitch?: number;
};

export type VehicleDriveInput = {
  vehicleId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steer: number;
  fuel: number;
  braking: boolean;
  headlights: boolean;
};

export type DropItemPayload =
  | { kind: "weapon"; slot: WeaponSlotKey }
  | { kind: "ammo"; ammoType: AmmoType }
  | { kind: "healing"; healingId: HealingId };

export type LootDelta = {
  removedIds: string[];
  added: WorldLootItem[];
  updated: WorldLootItem[];
};

export type FriendStatus = "offline" | "online" | "in-room" | "in-match";

export type FriendEntry = {
  username: string;
  status: FriendStatus;
  roomCode: string | null;
};

export type RoomInvite = {
  id: string;
  fromUsername: string;
  roomCode: string;
  roomName: string;
  createdAt: number;
};

export type ActionAck<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type ServerToClientEvents = {
  "session:ready": (payload: { playerId: string; username: string; serverTime: number }) => void;
  "rooms:list": (rooms: RoomSummary[]) => void;
  "room:update": (room: RoomState | null) => void;
  "match:started": (payload: {
    roomCode: string;
    mode: GameMode;
    spawn: { x: number; y: number; z: number; yaw: number };
    players: PlayerSnapshot[];
    inventory: PlayerInventory;
    loot: WorldLootItem[];
    safeZone: SafeZoneState;
    vehicles: VehicleSnapshot[];
  }) => void;
  "world:snapshot": (payload: { serverTime: number; players: PlayerSnapshot[] }) => void;
  "vehicles:snapshot": (payload: { vehicles: VehicleSnapshot[] }) => void;
  "zone:update": (payload: {
    safeZone: SafeZoneState;
    aliveCount: number;
    matchDurationSec: number;
  }) => void;
  "combat:damage": (payload: {
    targetId: string;
    attackerId: string | null;
    attackerName: string;
    weapon: string;
    hpDamage: number;
    armorDamage: number;
    remainingHealth: number;
    remainingArmor: number;
    attackerX?: number;
    attackerZ?: number;
    eliminated: boolean;
  }) => void;
  "combat:eliminated": (payload: {
    victimId: string;
    victimName: string;
    killerId: string | null;
    killerName: string;
    weapon: string;
    isZone: boolean;
    placement: number;
    aliveCount: number;
  }) => void;
  "match:ended": (payload: {
    winnerId: string | null;
    winnerName: string;
    totalPlayers: number;
  }) => void;
  "player:correction": (payload: { x: number; y: number; z: number; reason: string }) => void;
  "player:left": (payload: { playerId: string; username: string }) => void;
  "inventory:sync": (inventory: PlayerInventory) => void;
  "loot:update": (delta: LootDelta) => void;
  "weapon:event": (payload: {
    playerId: string;
    type: "fire" | "reload" | "equip";
    weaponId: WeaponId | null;
  }) => void;
  "friends:update": (friends: FriendEntry[]) => void;
  "invite:received": (invite: RoomInvite) => void;
  "invite:expired": (payload: { inviteId: string }) => void;
  "network:error": (payload: { message: string }) => void;
  "pong:check": (sentAt: number) => void;
};

export type ClientToServerEvents = {
  "player:identify": (
    payload: { username: string; skinIndex: number; savedFriends?: string[]; idToken?: string },
    ack?: (res: ActionAck<{ playerId: string; username: string }>) => void,
  ) => void;
  "player:skin": (payload: { skinIndex: number }) => void;
  "rooms:refresh": () => void;
  "room:create": (
    payload: { name: string; isPrivate: boolean; skinIndex: number; mode?: GameMode },
    ack?: (res: ActionAck<RoomState>) => void,
  ) => void;
  "room:join": (
    payload: { code: string; skinIndex: number },
    ack?: (res: ActionAck<RoomState>) => void,
  ) => void;
  "room:quickplay": (
    payload: { skinIndex: number; mode?: GameMode },
    ack?: (res: ActionAck<RoomState>) => void,
  ) => void;
  "room:ready": (payload: { ready: boolean }, ack?: (res: ActionAck<RoomState>) => void) => void;
  "room:start": (ack?: (res: ActionAck<RoomState>) => void) => void;
  "room:leave": (ack?: (res: ActionAck<null>) => void) => void;
  "player:state": (state: PlayerStateInput) => void;
  "loot:pickup": (
    payload: { lootId: string },
    ack?: (res: ActionAck<{ message: string; inventory: PlayerInventory }>) => void,
  ) => void;
  "inventory:equip": (payload: { slot: WeaponSlotKey }) => void;
  "inventory:swap": () => void;
  "inventory:drop": (payload: DropItemPayload) => void;
  "inventory:use": (
    payload: { healingId: HealingId },
    ack?: (res: ActionAck<{ message: string; inventory: PlayerInventory }>) => void,
  ) => void;
  "weapon:fire": (payload: { slot: WeaponSlotKey }) => void;
  "weapon:reload": (payload: { slot: WeaponSlotKey }) => void;
  "combat:hit": (payload: { targetId: string; headshot?: boolean }) => void;
  "vehicle:enter": (
    payload: { vehicleId: string },
    ack?: (res: ActionAck<{ vehicleId: string; seat: "driver" | "passenger" }>) => void,
  ) => void;
  "vehicle:exit": (
    payload: { vehicleId: string },
    ack?: (res: ActionAck<null>) => void,
  ) => void;
  "vehicle:state": (payload: VehicleDriveInput) => void;
  "friend:add": (
    payload: { username: string },
    ack?: (res: ActionAck<FriendEntry[]>) => void,
  ) => void;
  "friend:remove": (
    payload: { username: string },
    ack?: (res: ActionAck<FriendEntry[]>) => void,
  ) => void;
  "friend:invite": (
    payload: { targetUsername: string },
    ack?: (res: ActionAck<null>) => void,
  ) => void;
  "friend:invite:respond": (
    payload: { inviteId: string; accept: boolean; skinIndex: number },
    ack?: (res: ActionAck<RoomState | null>) => void,
  ) => void;
  "ping:check": (sentAt: number) => void;
};

const USERNAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;
const VALID_LOCOMOTIONS = new Set<string>([
  "idle",
  "walk",
  "run",
  "sprint",
  "jump",
  "fall",
  "land",
]);

export function sanitizeUsername(raw: string): string {
  return raw.trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 16);
}

export function isValidUsername(name: string): boolean {
  return USERNAME_RE.test(name);
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_RE.test(code);
}

export function clampSkinIndex(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  const i = Math.floor(value);
  return ((i % SKIN_COUNT) + SKIN_COUNT) % SKIN_COUNT;
}

export function isValidLocomotion(value: unknown): value is LocomotionState {
  return typeof value === "string" && VALID_LOCOMOTIONS.has(value);
}

export function isWeaponSlotKey(value: unknown): value is WeaponSlotKey {
  return value === "primary1" || value === "primary2" || value === "pistol";
}

export function normalizeGameMode(value: unknown): GameMode {
  if (value === "duo" || value === "squad") return value;
  return "solo";
}
