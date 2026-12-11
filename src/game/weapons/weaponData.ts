export type WeaponCategory = "assault" | "smg" | "shotgun" | "sniper" | "pistol";
export type AmmoType = "5.56mm" | "9mm" | "12G" | "7.62mm";
export type WeaponId =
  | "vanguard-ar"
  | "viper-smg"
  | "breacher-sg"
  | "longshot-sr"
  | "pulse-pistol";

export type HealingId = "medkit" | "bandage" | "shield-cell";
export type EquipmentSlot = "helmet" | "vest" | "backpack";
export type EquipmentId =
  | "helmet-1"
  | "helmet-2"
  | "helmet-3"
  | "vest-1"
  | "vest-2"
  | "vest-3"
  | "pack-1"
  | "pack-2"
  | "pack-3";

export type WeaponSlotKey = "primary1" | "primary2" | "pistol";

export type WeaponSpec = {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  categoryLabel: string;
  slotGroup: "primary" | "pistol";
  ammoType: AmmoType;
  magSize: number;
  damage: number;
  fireRateRpm: number; // rounds per minute
  fireIntervalSec: number;
  reloadSec: number;
  rangeMeters: number;
  spreadDeg: number;
  automatic: boolean;
  accent: string;
  bodyColor: string;
  trimColor: string;
  rarity: "common" | "rare" | "epic" | "legendary";
};

export const WEAPON_CATALOG: Record<WeaponId, WeaponSpec> = {
  "vanguard-ar": {
    id: "vanguard-ar",
    name: "VX-47 VANGUARD",
    shortName: "VX-47",
    category: "assault",
    categoryLabel: "ASSAULT RIFLE",
    slotGroup: "primary",
    ammoType: "5.56mm",
    magSize: 30,
    damage: 34,
    fireRateRpm: 600,
    fireIntervalSec: 0.1,
    reloadSec: 2.1,
    rangeMeters: 180,
    spreadDeg: 1.8,
    automatic: true,
    accent: "#f97316",
    bodyColor: "#485466",
    trimColor: "#1f252e",
    rarity: "rare",
  },
  "viper-smg": {
    id: "viper-smg",
    name: "K9 VIPER",
    shortName: "K9 VIPER",
    category: "smg",
    categoryLabel: "SMG",
    slotGroup: "primary",
    ammoType: "9mm",
    magSize: 36,
    damage: 22,
    fireRateRpm: 880,
    fireIntervalSec: 0.068,
    reloadSec: 1.7,
    rangeMeters: 95,
    spreadDeg: 3.1,
    automatic: true,
    accent: "#38bdf8",
    bodyColor: "#334155",
    trimColor: "#0f172a",
    rarity: "rare",
  },
  "breacher-sg": {
    id: "breacher-sg",
    name: "M12 BREACHER",
    shortName: "M12 SG",
    category: "shotgun",
    categoryLabel: "SHOTGUN",
    slotGroup: "primary",
    ammoType: "12G",
    magSize: 8,
    damage: 86,
    fireRateRpm: 85,
    fireIntervalSec: 0.72,
    reloadSec: 2.4,
    rangeMeters: 42,
    spreadDeg: 6.2,
    automatic: false,
    accent: "#ef4444",
    bodyColor: "#5c4b41",
    trimColor: "#1c1917",
    rarity: "epic",
  },
  "longshot-sr": {
    id: "longshot-sr",
    name: "XR-90 LONGSHOT",
    shortName: "XR-90",
    category: "sniper",
    categoryLabel: "SNIPER RIFLE",
    slotGroup: "primary",
    ammoType: "7.62mm",
    magSize: 6,
    damage: 98,
    fireRateRpm: 50,
    fireIntervalSec: 1.15,
    reloadSec: 2.8,
    rangeMeters: 340,
    spreadDeg: 0.35,
    automatic: false,
    accent: "#a855f7",
    bodyColor: "#3f4e45",
    trimColor: "#181f1b",
    rarity: "legendary",
  },
  "pulse-pistol": {
    id: "pulse-pistol",
    name: "P-88 SIDEARM",
    shortName: "P-88",
    category: "pistol",
    categoryLabel: "PISTOL",
    slotGroup: "pistol",
    ammoType: "9mm",
    magSize: 15,
    damage: 28,
    fireRateRpm: 360,
    fireIntervalSec: 0.17,
    reloadSec: 1.4,
    rangeMeters: 75,
    spreadDeg: 2.1,
    automatic: false,
    accent: "#94a3b8",
    bodyColor: "#64748b",
    trimColor: "#1e293b",
    rarity: "common",
  },
};

export const WEAPON_IDS: readonly WeaponId[] = [
  "vanguard-ar",
  "viper-smg",
  "breacher-sg",
  "longshot-sr",
  "pulse-pistol",
];

export const AMMO_META: Record<AmmoType, { label: string; color: string; pickupAmount: number }> = {
  "5.56mm": { label: "5.56MM", color: "#fb923c", pickupAmount: 30 },
  "9mm": { label: "9MM", color: "#38bdf8", pickupAmount: 36 },
  "12G": { label: "12 GAUGE", color: "#f87171", pickupAmount: 12 },
  "7.62mm": { label: "7.62MM", color: "#c084fc", pickupAmount: 10 },
};

export const HEALING_CATALOG: Record<
  HealingId,
  { id: HealingId; name: string; healthGain: number; armorGain: number; castSec: number; color: string }
> = {
  bandage: {
    id: "bandage",
    name: "SMALL MEDKIT",
    healthGain: 30,
    armorGain: 0,
    castSec: 1.8,
    color: "#86efac",
  },
  medkit: {
    id: "medkit",
    name: "LARGE MEDKIT",
    healthGain: 75,
    armorGain: 0,
    castSec: 3.2,
    color: "#34d399",
  },
  "shield-cell": {
    id: "shield-cell",
    name: "FIRST-AID SUPPLIES",
    healthGain: 45,
    armorGain: 35,
    castSec: 2.5,
    color: "#38bdf8",
  },
};

export const EQUIPMENT_CATALOG: Record<
  EquipmentId,
  {
    id: EquipmentId;
    slot: EquipmentSlot;
    name: string;
    tier: 1 | 2 | 3;
    armorBonus: number;
    protection: number;
    capacityBonus: number;
    color: string;
  }
> = {
  "helmet-1": {
    id: "helmet-1",
    slot: "helmet",
    name: "RECON HELMET LV.1",
    tier: 1,
    armorBonus: 20,
    protection: 0.25,
    capacityBonus: 0,
    color: "#60a5fa",
  },
  "helmet-2": {
    id: "helmet-2",
    slot: "helmet",
    name: "AEGIS HELMET LV.2",
    tier: 2,
    armorBonus: 35,
    protection: 0.4,
    capacityBonus: 0,
    color: "#c084fc",
  },
  "helmet-3": {
    id: "helmet-3",
    slot: "helmet",
    name: "VALKYRIE HELMET LV.3",
    tier: 3,
    armorBonus: 50,
    protection: 0.55,
    capacityBonus: 0,
    color: "#f59e0b",
  },
  "vest-1": {
    id: "vest-1",
    slot: "vest",
    name: "ARMOR VEST LV.1",
    tier: 1,
    armorBonus: 50,
    protection: 0.3,
    capacityBonus: 0,
    color: "#60a5fa",
  },
  "vest-2": {
    id: "vest-2",
    slot: "vest",
    name: "ARMOR VEST LV.2",
    tier: 2,
    armorBonus: 75,
    protection: 0.45,
    capacityBonus: 0,
    color: "#c084fc",
  },
  "vest-3": {
    id: "vest-3",
    slot: "vest",
    name: "ARMOR VEST LV.3",
    tier: 3,
    armorBonus: 100,
    protection: 0.6,
    capacityBonus: 0,
    color: "#f59e0b",
  },
  "pack-1": {
    id: "pack-1",
    slot: "backpack",
    name: "FIELD PACK LV.1",
    tier: 1,
    armorBonus: 0,
    protection: 0,
    capacityBonus: 60,
    color: "#60a5fa",
  },
  "pack-2": {
    id: "pack-2",
    slot: "backpack",
    name: "COMMAND PACK LV.2",
    tier: 2,
    armorBonus: 0,
    protection: 0,
    capacityBonus: 140,
    color: "#c084fc",
  },
  "pack-3": {
    id: "pack-3",
    slot: "backpack",
    name: "APEX PACK LV.3",
    tier: 3,
    armorBonus: 0,
    protection: 0,
    capacityBonus: 220,
    color: "#f59e0b",
  },
};

export type EquippedWeapon = {
  weaponId: WeaponId;
  magAmmo: number;
};

export type PlayerInventory = {
  slots: {
    primary1: EquippedWeapon | null;
    primary2: EquippedWeapon | null;
    pistol: EquippedWeapon | null;
  };
  activeSlot: WeaponSlotKey;
  ammo: Record<AmmoType, number>;
  healing: Record<HealingId, number>;
  equipment: {
    helmet: EquipmentId | null;
    vest: EquipmentId | null;
    backpack: EquipmentId | null;
  };
  health: number;
  armor: number;
};

export type WorldLootKind = "weapon" | "ammo" | "healing" | "equipment" | "crate";

export type WorldLootItem = {
  id: string;
  kind: WorldLootKind;
  itemId: string; // WeaponId | AmmoType | HealingId | EquipmentId | "supply-crate"
  label: string;
  subtitle: string;
  amount: number;
  color: string;
  x: number;
  y: number;
  z: number;
  opened?: boolean;
};

export function createStarterInventory(): PlayerInventory {
  return {
    slots: {
      primary1: null,
      primary2: null,
      pistol: {
        weaponId: "pulse-pistol",
        magAmmo: WEAPON_CATALOG["pulse-pistol"].magSize,
      },
    },
    activeSlot: "pistol",
    ammo: {
      "5.56mm": 30,
      "9mm": 30,
      "12G": 0,
      "7.62mm": 0,
    },
    healing: {
      medkit: 0,
      bandage: 2,
      "shield-cell": 0,
    },
    equipment: {
      helmet: null,
      vest: null,
      backpack: null,
    },
    health: 100,
    armor: 0,
  };
}

export function getActiveWeapon(inv: PlayerInventory): EquippedWeapon | null {
  return inv.slots[inv.activeSlot];
}

export function getAmmoCap(inv: PlayerInventory): number {
  const base = 180;
  const pack = inv.equipment.backpack ? EQUIPMENT_CATALOG[inv.equipment.backpack] : null;
  return base + (pack?.capacityBonus ?? 0);
}

export function isWeaponId(value: string): value is WeaponId {
  return value in WEAPON_CATALOG;
}

export function isAmmoType(value: string): value is AmmoType {
  return value in AMMO_META;
}

export function isHealingId(value: string): value is HealingId {
  return value in HEALING_CATALOG;
}

export function isEquipmentId(value: string): value is EquipmentId {
  return value in EQUIPMENT_CATALOG;
}
