import { WORLD_RADIUS } from "../src/game/map/mapData";
import {
  isValidLocomotion,
  isWeaponSlotKey,
  type DropItemPayload,
  type LootDelta,
  type PlayerSnapshot,
  type PlayerStateInput,
} from "../src/game/multiplayer/protocol";
import {
  applyDropAmmo,
  applyDropHealing,
  applyDropWeapon,
  applyFireShot,
  applyLootPickup,
  applyReload,
  applySwapPrimarySlots,
  applyUseHealing,
  cloneInventory,
} from "../src/game/weapons/inventoryLogic";
import { generateIslandLoot } from "../src/game/weapons/lootGenerator";
import {
  WEAPON_CATALOG,
  createStarterInventory,
  getActiveWeapon,
  isAmmoType,
  isHealingId,
  type PlayerInventory,
  type WeaponId,
  type WeaponSlotKey,
  type WorldLootItem,
} from "../src/game/weapons/weaponData";

export type ServerRoomPlayer = {
  id: string;
  socketId: string;
  username: string;
  skinIndex: number;
  ready: boolean;
  health: number;
  alive: boolean;
  eliminations: number;
  vehicleId: string | null;
  connected: boolean;
  spawnIndex: number;
  inventory: PlayerInventory;
  lastShotAt: number;
  lastHitClaimAt: number;
  reloadCompleteAt: number;
  zoneDmgAccum: number;
  state: PlayerSnapshot;
  lastStateAt: number;
};

const MAX_WORLD_Y = 120;
const MIN_WORLD_Y = -3;
const MAX_SPEED_MPS = 27;
const MAX_PICKUP_DIST = 6.5;

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function createMatchLootMap(): Map<string, WorldLootItem> {
  const map = new Map<string, WorldLootItem>();
  for (const item of generateIslandLoot()) {
    map.set(item.id, item);
  }
  return map;
}

export function createInitialServerPlayer(params: {
  id: string;
  socketId: string;
  username: string;
  skinIndex: number;
  spawnIndex: number;
  spawn: { x: number; y: number; z: number; yaw: number };
}): ServerRoomPlayer {
  const inventory = createStarterInventory();
  const equippedWeapon = getActiveWeapon(inventory)?.weaponId ?? null;
  const now = Date.now();
  return {
    id: params.id,
    socketId: params.socketId,
    username: params.username,
    skinIndex: params.skinIndex,
    ready: false,
    health: inventory.health,
    alive: true,
    eliminations: 0,
    vehicleId: null,
    connected: true,
    spawnIndex: params.spawnIndex,
    inventory,
    lastShotAt: 0,
    lastHitClaimAt: 0,
    reloadCompleteAt: 0,
    zoneDmgAccum: 0,
    lastStateAt: now,
    state: {
      id: params.id,
      username: params.username,
      skinIndex: params.skinIndex,
      x: params.spawn.x,
      y: params.spawn.y,
      z: params.spawn.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: params.spawn.yaw,
      charYaw: params.spawn.yaw,
      moving: false,
      sprinting: false,
      jumping: false,
      grounded: true,
      locomotion: "idle",
      equippedWeapon,
      aiming: false,
      aimPitch: 0,
      reloading: false,
      health: inventory.health,
      armor: inventory.armor,
      alive: true,
      vehicleId: null,
      ts: now,
    },
  };
}

/** Validates player kinematics on the server, clamping speed/bounds to prevent teleport exploits. */
export function validateAndApplyPlayerMovement(
  rp: ServerRoomPlayer,
  input: PlayerStateInput,
  now: number,
): { ok: true } | { ok: false; x: number; y: number; z: number; reason: string } {
  if (
    !input ||
    !isFiniteNum(input.x) ||
    !isFiniteNum(input.y) ||
    !isFiniteNum(input.z) ||
    !isFiniteNum(input.vx) ||
    !isFiniteNum(input.vy) ||
    !isFiniteNum(input.vz) ||
    !isFiniteNum(input.yaw) ||
    !isFiniteNum(input.charYaw)
  ) {
    return { ok: false, x: rp.state.x, y: rp.state.y, z: rp.state.z, reason: "invalid-input" };
  }

  if (!rp.alive || rp.vehicleId !== null) {
    return { ok: true };
  }

  const dtSec = Math.max(0.03, Math.min(1.5, (now - rp.lastStateAt) / 1000));
  const distHoriz = Math.hypot(input.x - rp.state.x, input.z - rp.state.z);
  const maxAllowedDist = MAX_SPEED_MPS * dtSec + 3.2;

  if (distHoriz > maxAllowedDist) {
    return { ok: false, x: rp.state.x, y: rp.state.y, z: rp.state.z, reason: "speed-limit" };
  }

  let nx = input.x;
  let nz = input.z;
  const maxR = WORLD_RADIUS - 8;
  const r = Math.hypot(nx, nz);
  if (r > maxR) {
    const scale = maxR / r;
    nx *= scale;
    nz *= scale;
  }

  const ny = Math.max(MIN_WORLD_Y, Math.min(MAX_WORLD_Y, input.y));
  const loco = isValidLocomotion(input.locomotion)
    ? input.locomotion
    : !input.grounded
      ? input.jumping
        ? "jump"
        : "fall"
      : input.sprinting
        ? "sprint"
        : input.moving
          ? "run"
          : "idle";

  rp.lastStateAt = now;
  rp.state = {
    id: rp.id,
    username: rp.username,
    skinIndex: rp.skinIndex,
    x: nx,
    y: ny,
    z: nz,
    vx: Math.max(-30, Math.min(30, input.vx)),
    vy: Math.max(-35, Math.min(25, input.vy)),
    vz: Math.max(-30, Math.min(30, input.vz)),
    yaw: input.yaw,
    charYaw: input.charYaw,
    moving: input.moving === true,
    sprinting: input.sprinting === true,
    jumping: input.jumping === true,
    grounded: input.grounded === true,
    locomotion: loco,
    equippedWeapon: getActiveWeapon(rp.inventory)?.weaponId ?? null,
    aiming: Boolean(input.aiming),
    aimPitch: isFiniteNum(input.aimPitch) ? Math.max(-0.5, Math.min(0.65, input.aimPitch)) : 0,
    reloading: rp.reloadCompleteAt > now,
    health: rp.health,
    armor: rp.inventory.armor,
    alive: rp.alive,
    vehicleId: rp.vehicleId,
    ts: now,
  };

  return { ok: true };
}

/** Completes pending server-side reload timers cleanly. */
export function tickPlayerReload(rp: ServerRoomPlayer, now: number): boolean {
  if (rp.reloadCompleteAt > 0 && now >= rp.reloadCompleteAt) {
    rp.reloadCompleteAt = 0;
    const res = applyReload(rp.inventory);
    if (res.ok) {
      rp.inventory = res.inventory;
      rp.state.reloading = false;
      return true;
    }
    rp.state.reloading = false;
  }
  return false;
}

export function serverHandlePickup(
  rp: ServerRoomPlayer,
  lootMap: Map<string, WorldLootItem>,
  lootId: string,
): { ok: true; message: string; inventory: PlayerInventory; delta: LootDelta } | { ok: false; error: string } {
  const item = lootMap.get(lootId);
  if (!item) return { ok: false, error: "Item already taken." };

  const dist = Math.hypot(item.x - rp.state.x, item.z - rp.state.z);
  if (dist > MAX_PICKUP_DIST) {
    return { ok: false, error: "Move closer to pick up this item." };
  }

  const res = applyLootPickup(rp.inventory, item, rp.state.x, rp.state.z);
  if (!res.ok) return { ok: false, error: res.message };

  rp.inventory = res.inventory;
  rp.health = rp.inventory.health;
  rp.reloadCompleteAt = 0;
  rp.state.equippedWeapon = getActiveWeapon(rp.inventory)?.weaponId ?? null;
  rp.state.health = rp.health;

  for (const id of res.removedLootIds) lootMap.delete(id);
  for (const u of res.updatedLoot) lootMap.set(u.id, u);
  for (const a of res.addedLoot) lootMap.set(a.id, a);

  return {
    ok: true,
    message: res.message,
    inventory: cloneInventory(rp.inventory),
    delta: {
      removedIds: res.removedLootIds,
      added: res.addedLoot,
      updated: res.updatedLoot,
    },
  };
}

export function serverHandleEquip(rp: ServerRoomPlayer, slot: WeaponSlotKey): WeaponId | null {
  if (!isWeaponSlotKey(slot)) return null;
  if (!rp.inventory.slots[slot]) return null;
  rp.inventory.activeSlot = slot;
  rp.reloadCompleteAt = 0;
  const wid = rp.inventory.slots[slot]?.weaponId ?? null;
  rp.state.equippedWeapon = wid;
  rp.state.reloading = false;
  return wid;
}

export function serverHandleSwapPrimary(rp: ServerRoomPlayer): WeaponId | null {
  rp.inventory = applySwapPrimarySlots(rp.inventory);
  rp.reloadCompleteAt = 0;
  const wid = getActiveWeapon(rp.inventory)?.weaponId ?? null;
  rp.state.equippedWeapon = wid;
  rp.state.reloading = false;
  return wid;
}

export function serverHandleDrop(
  rp: ServerRoomPlayer,
  lootMap: Map<string, WorldLootItem>,
  payload: DropItemPayload,
): { ok: true; inventory: PlayerInventory; delta: LootDelta } | { ok: false } {
  let res;
  if (payload.kind === "weapon" && isWeaponSlotKey(payload.slot)) {
    res = applyDropWeapon(rp.inventory, payload.slot, rp.state.x, rp.state.z);
  } else if (payload.kind === "ammo" && isAmmoType(payload.ammoType)) {
    res = applyDropAmmo(rp.inventory, payload.ammoType, rp.state.x, rp.state.z);
  } else if (payload.kind === "healing" && isHealingId(payload.healingId)) {
    res = applyDropHealing(rp.inventory, payload.healingId, rp.state.x, rp.state.z);
  } else {
    return { ok: false };
  }

  if (!res.ok) return { ok: false };
  rp.inventory = res.inventory;
  rp.reloadCompleteAt = 0;
  rp.state.equippedWeapon = getActiveWeapon(rp.inventory)?.weaponId ?? null;
  for (const a of res.addedLoot) lootMap.set(a.id, a);
  return {
    ok: true,
    inventory: cloneInventory(rp.inventory),
    delta: { removedIds: [], added: res.addedLoot, updated: [] },
  };
}

export function serverHandleUseHealing(
  rp: ServerRoomPlayer,
  healingId: string,
): { ok: true; message: string; inventory: PlayerInventory } | { ok: false; error: string } {
  if (!isHealingId(healingId)) return { ok: false, error: "Invalid healing supply." };
  const res = applyUseHealing(rp.inventory, healingId);
  if (!res.ok) return { ok: false, error: res.message };
  rp.inventory = res.inventory;
  rp.health = rp.inventory.health;
  rp.state.health = rp.health;
  return { ok: true, message: res.message, inventory: cloneInventory(rp.inventory) };
}

export function serverHandleFire(
  rp: ServerRoomPlayer,
  slot: WeaponSlotKey,
  now: number,
): { ok: true; weaponId: WeaponId; inventory: PlayerInventory } | { ok: false } {
  if (!isWeaponSlotKey(slot) || rp.inventory.activeSlot !== slot) return { ok: false };
  if (rp.reloadCompleteAt > now) return { ok: false };
  const active = rp.inventory.slots[slot];
  if (!active || active.magAmmo <= 0) return { ok: false };

  const spec = WEAPON_CATALOG[active.weaponId];
  // Allow slight 15% network jitter tolerance on fire interval
  if (now - rp.lastShotAt < spec.fireIntervalSec * 850) return { ok: false };

  const res = applyFireShot(rp.inventory);
  if (!res.ok || !res.weaponId) return { ok: false };
  rp.inventory = res.inventory;
  rp.lastShotAt = now;
  return { ok: true, weaponId: res.weaponId, inventory: cloneInventory(rp.inventory) };
}

export function serverHandleReload(
  rp: ServerRoomPlayer,
  slot: WeaponSlotKey,
  now: number,
): { ok: true; weaponId: WeaponId } | { ok: false } {
  if (!isWeaponSlotKey(slot) || rp.inventory.activeSlot !== slot) return { ok: false };
  if (rp.reloadCompleteAt > now) return { ok: false };
  const active = rp.inventory.slots[slot];
  if (!active) return { ok: false };
  const spec = WEAPON_CATALOG[active.weaponId];
  if (active.magAmmo >= spec.magSize || rp.inventory.ammo[spec.ammoType] <= 0) return { ok: false };
  rp.reloadCompleteAt = now + Math.round(spec.reloadSec * 1000);
  rp.state.reloading = true;
  return { ok: true, weaponId: active.weaponId };
}
