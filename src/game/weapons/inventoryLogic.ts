import { makeLootItem } from "./lootGenerator";
import {
  AMMO_META,
  EQUIPMENT_CATALOG,
  HEALING_CATALOG,
  WEAPON_CATALOG,
  getAmmoCap,
  isAmmoType,
  isEquipmentId,
  isHealingId,
  isWeaponId,
  type AmmoType,
  type HealingId,
  type PlayerInventory,
  type WeaponId,
  type WeaponSlotKey,
  type WorldLootItem,
} from "./weaponData";

export type InventoryMutationResult = {
  ok: boolean;
  message: string;
  inventory: PlayerInventory;
  removedLootIds: string[];
  addedLoot: WorldLootItem[];
  updatedLoot: WorldLootItem[];
};

export function cloneInventory(inv: PlayerInventory): PlayerInventory {
  return {
    slots: {
      primary1: inv.slots.primary1 ? { ...inv.slots.primary1 } : null,
      primary2: inv.slots.primary2 ? { ...inv.slots.primary2 } : null,
      pistol: inv.slots.pistol ? { ...inv.slots.pistol } : null,
    },
    activeSlot: inv.activeSlot,
    ammo: { ...inv.ammo },
    healing: { ...inv.healing },
    equipment: { ...inv.equipment },
    health: inv.health,
    armor: inv.armor,
  };
}

function getNextId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 10000)}`;
}

/** Pure inventory pickup & crate-open logic shared between solo mode and authoritative server. */
export function applyLootPickup(
  current: PlayerInventory,
  loot: WorldLootItem,
  dropX: number,
  dropZ: number,
): InventoryMutationResult {
  const next = cloneInventory(current);
  const removedLootIds: string[] = [];
  const addedLoot: WorldLootItem[] = [];
  const updatedLoot: WorldLootItem[] = [];

  if (loot.kind === "crate") {
    if (loot.opened) {
      return {
        ok: false,
        message: "Supply crate already opened.",
        inventory: current,
        removedLootIds,
        addedLoot,
        updatedLoot,
      };
    }
    const crateWeapons: readonly WeaponId[] = ["vanguard-ar", "breacher-sg", "longshot-sr", "viper-smg"];
    const pickIdx = Math.abs(Math.round(loot.x + loot.z)) % crateWeapons.length;
    const bonusWeapon = crateWeapons[pickIdx] ?? "vanguard-ar";
    const ammoType = WEAPON_CATALOG[bonusWeapon].ammoType;

    updatedLoot.push({
      ...loot,
      opened: true,
      subtitle: "Opened",
    });
    addedLoot.push(
      makeLootItem(getNextId("crate-w"), "weapon", bonusWeapon, loot.x + 1.5, loot.z + 0.8),
      makeLootItem(getNextId("crate-a"), "ammo", ammoType, loot.x - 1.4, loot.z + 1.1),
      makeLootItem(getNextId("crate-h"), "healing", "medkit", loot.x + 0.4, loot.z - 1.5),
    );
    return {
      ok: true,
      message: "Opened Tactical Supply Crate",
      inventory: next,
      removedLootIds,
      addedLoot,
      updatedLoot,
    };
  }

  if (loot.kind === "weapon") {
    if (!isWeaponId(loot.itemId)) {
      return { ok: false, message: "Invalid weapon.", inventory: current, removedLootIds, addedLoot, updatedLoot };
    }
    const spec = WEAPON_CATALOG[loot.itemId];
    const picked = { weaponId: spec.id, magAmmo: Math.max(0, Math.min(spec.magSize, loot.amount)) };
    let targetSlot: WeaponSlotKey;

    if (spec.slotGroup === "pistol") {
      targetSlot = "pistol";
    } else if (next.slots.primary1 === null) {
      targetSlot = "primary1";
    } else if (next.slots.primary2 === null) {
      targetSlot = "primary2";
    } else if (next.activeSlot === "primary1" || next.activeSlot === "primary2") {
      targetSlot = next.activeSlot;
    } else {
      targetSlot = "primary1";
    }

    const displaced = next.slots[targetSlot];
    if (displaced) {
      addedLoot.push(
        makeLootItem(getNextId("drop-w"), "weapon", displaced.weaponId, dropX + 0.9, dropZ + 0.6, displaced.magAmmo),
      );
    }

    next.slots[targetSlot] = picked;
    next.activeSlot = targetSlot;
    // Also grant a small starter mag of matching reserve ammo if reserve is zero
    if (next.ammo[spec.ammoType] < spec.magSize) {
      next.ammo[spec.ammoType] = Math.min(
        getAmmoCap(next),
        next.ammo[spec.ammoType] + Math.ceil(spec.magSize * 0.5),
      );
    }
    removedLootIds.push(loot.id);
    return {
      ok: true,
      message: `Equipped ${spec.name}`,
      inventory: next,
      removedLootIds,
      addedLoot,
      updatedLoot,
    };
  }

  if (loot.kind === "ammo") {
    if (!isAmmoType(loot.itemId)) {
      return { ok: false, message: "Invalid ammo.", inventory: current, removedLootIds, addedLoot, updatedLoot };
    }
    const cap = getAmmoCap(next);
    const before = next.ammo[loot.itemId];
    const after = Math.min(cap, before + loot.amount);
    if (after === before) {
      return {
        ok: false,
        message: "Ammo storage full — upgrade backpack.",
        inventory: current,
        removedLootIds,
        addedLoot,
        updatedLoot,
      };
    }
    next.ammo[loot.itemId] = after;
    removedLootIds.push(loot.id);
    return {
      ok: true,
      message: `+${after - before} ${AMMO_META[loot.itemId].label}`,
      inventory: next,
      removedLootIds,
      addedLoot,
      updatedLoot,
    };
  }

  if (loot.kind === "healing") {
    if (!isHealingId(loot.itemId)) {
      return { ok: false, message: "Invalid supply.", inventory: current, removedLootIds, addedLoot, updatedLoot };
    }
    next.healing[loot.itemId] = Math.min(12, next.healing[loot.itemId] + loot.amount);
    removedLootIds.push(loot.id);
    return {
      ok: true,
      message: `+${loot.amount} ${HEALING_CATALOG[loot.itemId].name}`,
      inventory: next,
      removedLootIds,
      addedLoot,
      updatedLoot,
    };
  }

  if (loot.kind === "equipment") {
    if (!isEquipmentId(loot.itemId)) {
      return { ok: false, message: "Invalid equipment.", inventory: current, removedLootIds, addedLoot, updatedLoot };
    }
    const eq = EQUIPMENT_CATALOG[loot.itemId];
    const prev = next.equipment[eq.slot];
    if (prev) {
      addedLoot.push(makeLootItem(getNextId("drop-eq"), "equipment", prev, dropX - 0.8, dropZ + 0.8));
    }
    next.equipment[eq.slot] = eq.id;
    if (eq.armorBonus > 0) {
      next.armor = Math.min(100, Math.max(next.armor, next.armor + eq.armorBonus));
    }
    removedLootIds.push(loot.id);
    return {
      ok: true,
      message: `Equipped ${eq.name}`,
      inventory: next,
      removedLootIds,
      addedLoot,
      updatedLoot,
    };
  }

  return { ok: false, message: "Unsupported loot item.", inventory: current, removedLootIds, addedLoot, updatedLoot };
}

export function applyReload(current: PlayerInventory): { ok: boolean; inventory: PlayerInventory; loaded: number } {
  const next = cloneInventory(current);
  const active = next.slots[next.activeSlot];
  if (!active) return { ok: false, inventory: current, loaded: 0 };
  const spec = WEAPON_CATALOG[active.weaponId];
  const needed = spec.magSize - active.magAmmo;
  if (needed <= 0) return { ok: false, inventory: current, loaded: 0 };
  const avail = next.ammo[spec.ammoType];
  if (avail <= 0) return { ok: false, inventory: current, loaded: 0 };
  const take = Math.min(needed, avail);
  active.magAmmo += take;
  next.ammo[spec.ammoType] -= take;
  return { ok: true, inventory: next, loaded: take };
}

export function applyFireShot(current: PlayerInventory): {
  ok: boolean;
  inventory: PlayerInventory;
  weaponId: WeaponId | null;
} {
  const next = cloneInventory(current);
  const active = next.slots[next.activeSlot];
  if (!active || active.magAmmo <= 0) {
    return { ok: false, inventory: current, weaponId: active?.weaponId ?? null };
  }
  active.magAmmo -= 1;
  return { ok: true, inventory: next, weaponId: active.weaponId };
}

export function applyDropWeapon(
  current: PlayerInventory,
  slot: WeaponSlotKey,
  dropX: number,
  dropZ: number,
): InventoryMutationResult {
  const next = cloneInventory(current);
  const item = next.slots[slot];
  if (!item) {
    return { ok: false, message: "Slot is empty.", inventory: current, removedLootIds: [], addedLoot: [], updatedLoot: [] };
  }
  next.slots[slot] = null;
  if (next.activeSlot === slot) {
    if (next.slots.primary1) next.activeSlot = "primary1";
    else if (next.slots.primary2) next.activeSlot = "primary2";
    else if (next.slots.pistol) next.activeSlot = "pistol";
  }
  const dropped = makeLootItem(getNextId("drop-w"), "weapon", item.weaponId, dropX + 1.1, dropZ + 0.5, item.magAmmo);
  return {
    ok: true,
    message: `Dropped ${WEAPON_CATALOG[item.weaponId].name}`,
    inventory: next,
    removedLootIds: [],
    addedLoot: [dropped],
    updatedLoot: [],
  };
}

export function applyDropAmmo(
  current: PlayerInventory,
  ammoType: AmmoType,
  dropX: number,
  dropZ: number,
): InventoryMutationResult {
  const next = cloneInventory(current);
  const count = next.ammo[ammoType];
  if (count <= 0) {
    return { ok: false, message: "No ammo to drop.", inventory: current, removedLootIds: [], addedLoot: [], updatedLoot: [] };
  }
  const dropAmt = Math.min(count, AMMO_META[ammoType].pickupAmount);
  next.ammo[ammoType] = count - dropAmt;
  const dropped = makeLootItem(getNextId("drop-a"), "ammo", ammoType, dropX - 1.0, dropZ + 0.7, dropAmt);
  return {
    ok: true,
    message: `Dropped ${dropAmt} ${AMMO_META[ammoType].label}`,
    inventory: next,
    removedLootIds: [],
    addedLoot: [dropped],
    updatedLoot: [],
  };
}

export function applyDropHealing(
  current: PlayerInventory,
  healingId: HealingId,
  dropX: number,
  dropZ: number,
): InventoryMutationResult {
  const next = cloneInventory(current);
  if (next.healing[healingId] <= 0) {
    return { ok: false, message: "None in inventory.", inventory: current, removedLootIds: [], addedLoot: [], updatedLoot: [] };
  }
  next.healing[healingId] -= 1;
  const dropped = makeLootItem(getNextId("drop-h"), "healing", healingId, dropX + 0.8, dropZ - 0.9, 1);
  return {
    ok: true,
    message: `Dropped ${HEALING_CATALOG[healingId].name}`,
    inventory: next,
    removedLootIds: [],
    addedLoot: [dropped],
    updatedLoot: [],
  };
}

export function getArmorLevel(inv: PlayerInventory): 0 | 1 | 2 | 3 {
  if (inv.armor <= 0) return 0;
  const vestTier = inv.equipment.vest ? EQUIPMENT_CATALOG[inv.equipment.vest].tier : 0;
  const helmTier = inv.equipment.helmet ? EQUIPMENT_CATALOG[inv.equipment.helmet].tier : 0;
  const top = Math.max(vestTier, helmTier);
  if (top >= 3) return 3;
  if (top === 2) return 2;
  if (top === 1) return 1;
  return inv.armor > 0 ? 1 : 0;
}

export function getArmorProtectionRatio(inv: PlayerInventory): number {
  const tier = getArmorLevel(inv);
  if (tier === 3) return 0.6;
  if (tier === 2) return 0.45;
  if (tier === 1) return 0.3;
  return 0;
}

/** Calculates authoritative armor absorption, armor durability depletion, and health damage. */
export function applyIncomingDamage(
  current: PlayerInventory,
  rawDamage: number,
  ignoreArmor = false,
): {
  inventory: PlayerInventory;
  hpDamage: number;
  armorDamage: number;
  eliminated: boolean;
} {
  const next = cloneInventory(current);
  const clampedRaw = Math.max(0, Math.min(200, rawDamage));
  let armorDamage = 0;
  let hpDamage = clampedRaw;

  if (!ignoreArmor && next.armor > 0) {
    const protection = getArmorProtectionRatio(next);
    const absorbed = Math.min(next.armor, Math.round(clampedRaw * protection));
    armorDamage = absorbed;
    next.armor = Math.max(0, Math.round(next.armor - absorbed));
    hpDamage = Math.max(1, Math.round(clampedRaw - absorbed));
  } else {
    hpDamage = Math.round(clampedRaw);
  }

  next.health = Math.max(0, Math.round(next.health - hpDamage));
  return {
    inventory: next,
    hpDamage,
    armorDamage,
    eliminated: next.health <= 0,
  };
}

export function applyUseHealing(current: PlayerInventory, healingId: HealingId): {
  ok: boolean;
  message: string;
  inventory: PlayerInventory;
} {
  const next = cloneInventory(current);
  if (next.healing[healingId] <= 0) {
    return { ok: false, message: "No supply remaining.", inventory: current };
  }
  const spec = HEALING_CATALOG[healingId];
  const needsHealth = spec.healthGain > 0 && next.health < 100;
  const needsArmor = spec.armorGain > 0 && next.armor < 100;
  if (!needsHealth && !needsArmor) {
    return { ok: false, message: "Health and armor are already full.", inventory: current };
  }
  next.healing[healingId] -= 1;
  next.health = Math.min(100, next.health + spec.healthGain);
  next.armor = Math.min(100, next.armor + spec.armorGain);
  return { ok: true, message: `Used ${spec.name}`, inventory: next };
}

export function applySwapPrimarySlots(current: PlayerInventory): PlayerInventory {
  const next = cloneInventory(current);
  const temp = next.slots.primary1;
  next.slots.primary1 = next.slots.primary2;
  next.slots.primary2 = temp;
  return next;
}
