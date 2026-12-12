import { computeSpatialAudio, playWeaponShot } from "../audio";
import type { LocomotionState } from "../map/characterAnim";
import { playerRuntime } from "../map/playerState";
import type { CosmeticLoadout } from "../progression/cosmeticsCatalog";
import { WEAPON_CATALOG, type WeaponId } from "../weapons/weaponData";
import type { PlayerSnapshot } from "./protocol";

export type RemotePlayerRuntime = {
  id: string;
  username: string;
  skinIndex: number;
  cosmetics?: CosmeticLoadout;
  // Server-authoritative target state
  tx: number;
  ty: number;
  tz: number;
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
  aimPitch: number;
  reloading: boolean;
  health: number;
  armor: number;
  alive: boolean;
  vehicleId: string | null;
  lastServerTs: number;
  lastReceivedMs: number;
  // Smoothly interpolated render & weapon animation state (updated in useFrame)
  rx: number;
  ry: number;
  rz: number;
  rYaw: number;
  rAimPitch: number;
  firingTimer: number;
  reloadProgress: number;
  equipProgress: number;
  landTimer: number;
  wasGrounded: boolean;
};

type MembershipListener = (ids: string[]) => void;

const remotePlayersMap = new Map<string, RemotePlayerRuntime>();
const membershipListeners = new Set<MembershipListener>();

function emitMembershipChange() {
  const ids = Array.from(remotePlayersMap.keys());
  for (const listener of membershipListeners) {
    listener(ids);
  }
}

export function subscribeRemotePlayerIds(listener: MembershipListener): () => void {
  membershipListeners.add(listener);
  listener(Array.from(remotePlayersMap.keys()));
  return () => {
    membershipListeners.delete(listener);
  };
}

export function applyWorldSnapshot(players: PlayerSnapshot[], selfId: string | null): number {
  const now = performance.now();
  const presentIds = new Set<string>();
  let membershipChanged = false;

  for (const snap of players) {
    if (selfId !== null && snap.id === selfId) continue;
    presentIds.add(snap.id);
    const existing = remotePlayersMap.get(snap.id);
    if (!existing) {
      remotePlayersMap.set(snap.id, {
        id: snap.id,
        username: snap.username,
        skinIndex: snap.skinIndex,
        ...(snap.cosmetics ? { cosmetics: snap.cosmetics } : {}),
        tx: snap.x,
        ty: snap.y,
        tz: snap.z,
        vx: snap.vx,
        vy: snap.vy,
        vz: snap.vz,
        yaw: snap.yaw,
        charYaw: snap.charYaw,
        moving: snap.moving,
        sprinting: snap.sprinting,
        jumping: snap.jumping,
        grounded: snap.grounded,
        locomotion: snap.locomotion,
        equippedWeapon: snap.equippedWeapon,
        aiming: snap.aiming,
        aimPitch: snap.aimPitch ?? 0,
        reloading: snap.reloading,
        health: snap.health,
        armor: snap.armor ?? 0,
        alive: snap.alive !== false,
        vehicleId: snap.vehicleId ?? null,
        lastServerTs: snap.ts,
        lastReceivedMs: now,
        rx: snap.x,
        ry: snap.y,
        rz: snap.z,
        rYaw: snap.charYaw,
        rAimPitch: snap.aimPitch ?? 0,
        firingTimer: 0,
        reloadProgress: 0,
        equipProgress: 1,
        landTimer: 0,
        wasGrounded: snap.grounded,
      });
      membershipChanged = true;
    } else {
      if (!existing.wasGrounded && snap.grounded) {
        existing.landTimer = 0.22;
      }
      if (existing.equippedWeapon !== snap.equippedWeapon) {
        existing.equipProgress = 0.1;
      }
      existing.wasGrounded = snap.grounded;
      existing.username = snap.username;
      existing.skinIndex = snap.skinIndex;
      if (snap.cosmetics) existing.cosmetics = snap.cosmetics;
      existing.tx = snap.x;
      existing.ty = snap.y;
      existing.tz = snap.z;
      existing.vx = snap.vx;
      existing.vy = snap.vy;
      existing.vz = snap.vz;
      existing.yaw = snap.yaw;
      existing.charYaw = snap.charYaw;
      existing.moving = snap.moving;
      existing.sprinting = snap.sprinting;
      existing.jumping = snap.jumping;
      existing.grounded = snap.grounded;
      existing.locomotion = snap.locomotion;
      existing.equippedWeapon = snap.equippedWeapon;
      existing.aiming = snap.aiming;
      existing.aimPitch = snap.aimPitch ?? 0;
      existing.reloading = snap.reloading;
      existing.health = snap.health;
      existing.armor = snap.armor ?? 0;
      existing.alive = snap.alive !== false;
      existing.vehicleId = snap.vehicleId ?? null;
      existing.lastServerTs = snap.ts;
      existing.lastReceivedMs = now;
    }
  }

  for (const id of Array.from(remotePlayersMap.keys())) {
    if (!presentIds.has(id)) {
      remotePlayersMap.delete(id);
      membershipChanged = true;
    }
  }

  if (membershipChanged) {
    emitMembershipChange();
  }

  return remotePlayersMap.size;
}

export function triggerRemoteWeaponEvent(
  playerId: string,
  type: "fire" | "reload" | "equip",
  weaponId: WeaponId | null,
) {
  const rp = remotePlayersMap.get(playerId);
  if (!rp) return;
  if (type === "equip" || weaponId !== null) {
    rp.equippedWeapon = weaponId;
  }
  if (type === "fire") {
    rp.firingTimer = 0.12;
    if (weaponId) {
      const spatial = computeSpatialAudio(
        rp.rx,
        rp.rz,
        playerRuntime.x,
        playerRuntime.z,
        playerRuntime.yaw,
        150,
      );
      if (spatial.gain > 0.02) {
        playWeaponShot(WEAPON_CATALOG[weaponId].category, spatial.gain * 0.85);
      }
    }
  } else if (type === "reload") {
    rp.reloading = true;
    rp.reloadProgress = 0.02;
  } else if (type === "equip") {
    rp.equipProgress = 0.08;
    rp.reloading = false;
    rp.reloadProgress = 0;
  }
}

export function removeRemotePlayer(playerId: string): number {
  if (remotePlayersMap.delete(playerId)) {
    emitMembershipChange();
  }
  return remotePlayersMap.size;
}

export function clearRemotePlayers(): void {
  if (remotePlayersMap.size > 0) {
    remotePlayersMap.clear();
    emitMembershipChange();
  }
}

export function getRemotePlayer(playerId: string): RemotePlayerRuntime | undefined {
  return remotePlayersMap.get(playerId);
}

export function getRemotePlayersIterable(): IterableIterator<RemotePlayerRuntime> {
  return remotePlayersMap.values();
}

export function getRemotePlayerCount(): number {
  return remotePlayersMap.size;
}
