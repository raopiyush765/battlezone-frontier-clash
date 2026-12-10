import { create } from "zustand";

import {
  playDryFire,
  playEquipSound,
  playHealSound,
  playPickupSound,
  playReloadSound,
  playWeaponShot,
} from "../audio";
import { playerRuntime } from "../map/playerState";
import { generateIslandLoot } from "./lootGenerator";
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
} from "./inventoryLogic";
import {
  WEAPON_CATALOG,
  createStarterInventory,
  getActiveWeapon,
  type AmmoType,
  type HealingId,
  type PlayerInventory,
  type WeaponSlotKey,
  type WorldLootItem,
} from "./weaponData";

export type PickupNotice = {
  id: string;
  text: string;
  color: string;
};

type MultiplayerHandlers = {
  isMultiplayer: () => boolean;
  sendPickup: (lootId: string) => void;
  sendEquip: (slot: WeaponSlotKey) => void;
  sendSwapPrimary: () => void;
  sendDrop: (payload: { kind: "weapon"; slot: WeaponSlotKey } | { kind: "ammo"; ammoType: AmmoType } | { kind: "healing"; healingId: HealingId }) => void;
  sendUseHealing: (healingId: HealingId) => void;
  sendFire: (slot: WeaponSlotKey) => void;
  sendReload: (slot: WeaponSlotKey) => void;
};

let mpHandlers: MultiplayerHandlers | null = null;

export function registerInventoryMultiplayerHandlers(handlers: MultiplayerHandlers) {
  mpHandlers = handlers;
}

type InventoryState = {
  inventory: PlayerInventory;
  lootItems: WorldLootItem[];
  nearbyLootId: string | null;
  reloading: boolean;
  reloadProgress: number;
  reloadDurationSec: number;
  equipProgress: number;
  aiming: boolean;
  lastShotAtMs: number;
  firingTimer: number;
  notices: PickupNotice[];

  // Lifecycle & sync
  resetForSoloMatch: () => void;
  applyServerState: (inv: PlayerInventory) => void;
  applyServerLootSnapshot: (items: WorldLootItem[]) => void;
  applyServerLootDelta: (delta: {
    removedIds: string[];
    added: WorldLootItem[];
    updated: WorldLootItem[];
  }) => void;
  setNearbyLootId: (id: string | null) => void;
  setAiming: (aiming: boolean) => void;
  pushNotice: (text: string, color?: string) => void;

  // Player actions
  equipSlot: (slot: WeaponSlotKey) => void;
  cycleWeapon: (dir: 1 | -1) => void;
  swapPrimarySlots: () => void;
  pickupLoot: (lootId: string) => void;
  dropWeapon: (slot: WeaponSlotKey) => void;
  dropAmmo: (ammoType: AmmoType) => void;
  dropHealing: (healingId: HealingId) => void;
  useHealing: (healingId: HealingId) => void;
  triggerFire: () => boolean;
  startReload: () => void;
  tickWeaponTimers: (dt: number) => void;
};

const SLOT_ORDER: readonly WeaponSlotKey[] = ["primary1", "primary2", "pistol"];

let noticeSeq = 1;

export const useInventory = create<InventoryState>()((set, get) => ({
  inventory: createStarterInventory(),
  lootItems: [],
  nearbyLootId: null,
  reloading: false,
  reloadProgress: 0,
  reloadDurationSec: 1.5,
  equipProgress: 1,
  aiming: false,
  lastShotAtMs: 0,
  firingTimer: 0,
  notices: [],

  resetForSoloMatch: () =>
    set({
      inventory: createStarterInventory(),
      lootItems: generateIslandLoot(),
      nearbyLootId: null,
      reloading: false,
      reloadProgress: 0,
      equipProgress: 1,
      aiming: false,
      firingTimer: 0,
      notices: [],
    }),

  applyServerState: (inv) => set({ inventory: cloneInventory(inv) }),

  applyServerLootSnapshot: (items) => set({ lootItems: items, nearbyLootId: null }),

  applyServerLootDelta: ({ removedIds, added, updated }) =>
    set((s) => {
      const removed = new Set(removedIds);
      const updatedMap = new Map(updated.map((u) => [u.id, u]));
      const next = s.lootItems
        .filter((item) => !removed.has(item.id))
        .map((item) => updatedMap.get(item.id) ?? item);
      for (const item of added) {
        if (!next.some((existing) => existing.id === item.id)) {
          next.push(item);
        }
      }
      return {
        lootItems: next,
        nearbyLootId: s.nearbyLootId && removed.has(s.nearbyLootId) ? null : s.nearbyLootId,
      };
    }),

  setNearbyLootId: (nearbyLootId) => set({ nearbyLootId }),
  setAiming: (aiming) => set({ aiming }),

  pushNotice: (text, color = "#fb923c") => {
    const id = `n-${noticeSeq++}`;
    set((s) => ({ notices: [...s.notices.slice(-3), { id, text, color }] }));
    setTimeout(() => {
      set((s) => ({ notices: s.notices.filter((n) => n.id !== id) }));
    }, 2600);
  },

  equipSlot: (slot) => {
    const s = get();
    if (!s.inventory.slots[slot]) return;
    if (s.inventory.activeSlot === slot) return;
    playEquipSound();
    set({
      inventory: { ...s.inventory, activeSlot: slot },
      reloading: false,
      reloadProgress: 0,
      equipProgress: 0.05,
    });
    if (mpHandlers?.isMultiplayer()) {
      mpHandlers.sendEquip(slot);
    }
  },

  cycleWeapon: (dir) => {
    const s = get();
    const available = SLOT_ORDER.filter((slot) => s.inventory.slots[slot] !== null);
    if (available.length <= 1) return;
    const currentIdx = available.indexOf(s.inventory.activeSlot);
    const nextIdx = (currentIdx + dir + available.length) % available.length;
    const nextSlot = available[nextIdx];
    if (nextSlot) s.equipSlot(nextSlot);
  },

  swapPrimarySlots: () => {
    const s = get();
    playEquipSound();
    set({
      inventory: applySwapPrimarySlots(s.inventory),
      reloading: false,
      reloadProgress: 0,
      equipProgress: 0.2,
    });
    if (mpHandlers?.isMultiplayer()) {
      mpHandlers.sendSwapPrimary();
    }
  },

  pickupLoot: (lootId) => {
    const s = get();
    const loot = s.lootItems.find((item) => item.id === lootId);
    if (!loot) return;
    const dist = Math.hypot(loot.x - playerRuntime.x, loot.z - playerRuntime.z);
    if (dist > 5.8) {
      s.pushNotice("Move closer to pick up item", "#f87171");
      return;
    }

    if (mpHandlers?.isMultiplayer()) {
      playPickupSound();
      mpHandlers.sendPickup(lootId);
      return;
    }

    const res = applyLootPickup(s.inventory, loot, playerRuntime.x, playerRuntime.z);
    if (!res.ok) {
      s.pushNotice(res.message, "#f87171");
      return;
    }
    playPickupSound();
    set({
      inventory: res.inventory,
      reloading: false,
      reloadProgress: 0,
      equipProgress: loot.kind === "weapon" ? 0.1 : s.equipProgress,
    });
    s.applyServerLootDelta({
      removedIds: res.removedLootIds,
      added: res.addedLoot,
      updated: res.updatedLoot,
    });
    s.pushNotice(res.message, loot.color);
  },

  dropWeapon: (slot) => {
    const s = get();
    if (mpHandlers?.isMultiplayer()) {
      mpHandlers.sendDrop({ kind: "weapon", slot });
      return;
    }
    const res = applyDropWeapon(s.inventory, slot, playerRuntime.x, playerRuntime.z);
    if (!res.ok) return;
    set({ inventory: res.inventory, reloading: false, reloadProgress: 0 });
    s.applyServerLootDelta({ removedIds: [], added: res.addedLoot, updated: [] });
    s.pushNotice(res.message, "#94a3b8");
  },

  dropAmmo: (ammoType) => {
    const s = get();
    if (mpHandlers?.isMultiplayer()) {
      mpHandlers.sendDrop({ kind: "ammo", ammoType });
      return;
    }
    const res = applyDropAmmo(s.inventory, ammoType, playerRuntime.x, playerRuntime.z);
    if (!res.ok) return;
    set({ inventory: res.inventory });
    s.applyServerLootDelta({ removedIds: [], added: res.addedLoot, updated: [] });
    s.pushNotice(res.message, "#94a3b8");
  },

  dropHealing: (healingId) => {
    const s = get();
    if (mpHandlers?.isMultiplayer()) {
      mpHandlers.sendDrop({ kind: "healing", healingId });
      return;
    }
    const res = applyDropHealing(s.inventory, healingId, playerRuntime.x, playerRuntime.z);
    if (!res.ok) return;
    set({ inventory: res.inventory });
    s.applyServerLootDelta({ removedIds: [], added: res.addedLoot, updated: [] });
    s.pushNotice(res.message, "#94a3b8");
  },

  useHealing: (healingId) => {
    const s = get();
    if (mpHandlers?.isMultiplayer()) {
      playHealSound();
      mpHandlers.sendUseHealing(healingId);
      return;
    }
    const res = applyUseHealing(s.inventory, healingId);
    if (!res.ok) {
      s.pushNotice(res.message, "#fbbf24");
      return;
    }
    playHealSound();
    set({ inventory: res.inventory });
    s.pushNotice(res.message, "#34d399");
  },

  triggerFire: () => {
    const s = get();
    if (s.reloading || s.equipProgress < 0.75) return false;
    const active = getActiveWeapon(s.inventory);
    if (!active) return false;
    const spec = WEAPON_CATALOG[active.weaponId];
    const now = performance.now();
    if (now - s.lastShotAtMs < spec.fireIntervalSec * 1000) return false;

    if (active.magAmmo <= 0) {
      set({ lastShotAtMs: now });
      playDryFire();
      if (s.inventory.ammo[spec.ammoType] > 0) {
        s.startReload();
      }
      return false;
    }

    const res = applyFireShot(s.inventory);
    if (!res.ok) return false;

    playWeaponShot(spec.category, 1);
    set({
      inventory: res.inventory,
      lastShotAtMs: now,
      firingTimer: 0.11,
    });

    if (mpHandlers?.isMultiplayer()) {
      mpHandlers.sendFire(s.inventory.activeSlot);
    }
    return true;
  },

  startReload: () => {
    const s = get();
    if (s.reloading) return;
    const active = getActiveWeapon(s.inventory);
    if (!active) return;
    const spec = WEAPON_CATALOG[active.weaponId];
    if (active.magAmmo >= spec.magSize) return;
    if (s.inventory.ammo[spec.ammoType] <= 0) {
      s.pushNotice(`Out of ${spec.ammoType} ammo`, "#f87171");
      return;
    }

    playReloadSound("start");
    set({
      reloading: true,
      reloadProgress: 0.01,
      reloadDurationSec: spec.reloadSec,
    });
    if (mpHandlers?.isMultiplayer()) {
      mpHandlers.sendReload(s.inventory.activeSlot);
    }
  },

  tickWeaponTimers: (dt) => {
    const s = get();
    let nextFiring = s.firingTimer;
    let nextEquip = s.equipProgress;
    let changed = false;

    if (nextFiring > 0) {
      nextFiring = Math.max(0, nextFiring - dt);
      changed = true;
    }
    if (nextEquip < 1) {
      nextEquip = Math.min(1, nextEquip + dt * 3.4);
      changed = true;
    }

    if (s.reloading) {
      const nextProgress = s.reloadProgress + dt / Math.max(0.4, s.reloadDurationSec);
      if (nextProgress >= 1) {
        const res = applyReload(s.inventory);
        playReloadSound("complete");
        set({
          inventory: res.ok ? res.inventory : s.inventory,
          reloading: false,
          reloadProgress: 0,
          firingTimer: nextFiring,
          equipProgress: nextEquip,
        });
      } else {
        set({
          reloadProgress: nextProgress,
          firingTimer: nextFiring,
          equipProgress: nextEquip,
        });
      }
      return;
    }

    if (changed) {
      set({ firingTimer: nextFiring, equipProgress: nextEquip });
    }
  },
}));
