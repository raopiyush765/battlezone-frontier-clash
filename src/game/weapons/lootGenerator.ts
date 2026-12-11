import { MAP_LOCATIONS } from "../map/mapData";
import { getWalkableSurfaceHeight } from "../map/mapTerrain";
import {
  AMMO_META,
  EQUIPMENT_CATALOG,
  HEALING_CATALOG,
  WEAPON_CATALOG,
  isAmmoType,
  isEquipmentId,
  isHealingId,
  isWeaponId,
  type EquipmentId,
  type WeaponId,
  type WorldLootItem,
} from "./weaponData";

type LootBlueprint = {
  kind: WorldLootItem["kind"];
  itemId: string;
  dx: number;
  dz: number;
};

const LOCATION_LOOT_LAYOUT: readonly LootBlueprint[] = [
  { kind: "weapon", itemId: "vanguard-ar", dx: 6, dz: 14 },
  { kind: "ammo", itemId: "5.56mm", dx: 9, dz: 14 },
  { kind: "weapon", itemId: "viper-smg", dx: -12, dz: 11 },
  { kind: "ammo", itemId: "9mm", dx: -9, dz: 12 },
  { kind: "healing", itemId: "medkit", dx: 14, dz: -8 },
  { kind: "healing", itemId: "bandage", dx: -14, dz: -9 },
  { kind: "equipment", itemId: "vest-1", dx: 4, dz: -15 },
  { kind: "crate", itemId: "supply-crate", dx: -6, dz: -14 },
];

const SPECIALTY_WEAPON_BY_INDEX: readonly WeaponId[] = [
  "vanguard-ar", // Sunset City
  "longshot-sr", // Military Base
  "viper-smg", // Green Forest
  "breacher-sg", // Desert Outpost
  "breacher-sg", // Coastal Village
  "longshot-sr", // Sky Mountain
  "vanguard-ar", // Harbor
  "viper-smg", // Power Plant
];

const SPECIALTY_EQUIP_BY_INDEX: readonly EquipmentId[] = [
  "vest-1",
  "vest-3", // Military Base Lv.3 Armor
  "pack-1",
  "helmet-2",
  "vest-2",
  "helmet-3", // Sky Mountain Lv.3 Helmet
  "pack-3", // Harbor Lv.3 Pack
  "vest-3", // Power Plant Lv.3 Armor
];

export function makeLootItem(
  id: string,
  kind: WorldLootItem["kind"],
  itemId: string,
  x: number,
  z: number,
  amountOverride?: number,
): WorldLootItem {
  const y = Math.max(0.25, getWalkableSurfaceHeight(x, z));

  if (kind === "weapon") {
    const wid = isWeaponId(itemId) ? itemId : "vanguard-ar";
    const spec = WEAPON_CATALOG[wid];
    return {
      id,
      kind,
      itemId: spec.id,
      label: spec.name,
      subtitle: `${spec.categoryLabel} · ${spec.ammoType}`,
      amount: amountOverride ?? spec.magSize,
      color: spec.accent,
      x,
      y,
      z,
    };
  }

  if (kind === "ammo") {
    const aid = isAmmoType(itemId) ? itemId : "5.56mm";
    const meta = AMMO_META[aid];
    const amt = amountOverride ?? meta.pickupAmount;
    return {
      id,
      kind,
      itemId: aid,
      label: `${meta.label} AMMO`,
      subtitle: `×${amt} Rounds`,
      amount: amt,
      color: meta.color,
      x,
      y,
      z,
    };
  }

  if (kind === "healing") {
    const hid = isHealingId(itemId) ? itemId : "bandage";
    const h = HEALING_CATALOG[hid];
    const amt = amountOverride ?? (hid === "bandage" ? 2 : 1);
    return {
      id,
      kind,
      itemId: h.id,
      label: h.name,
      subtitle: h.healthGain > 0 ? `+${h.healthGain} HP` : `+${h.armorGain} ARMOR`,
      amount: amt,
      color: h.color,
      x,
      y,
      z,
    };
  }

  if (kind === "equipment") {
    const eid = isEquipmentId(itemId) ? itemId : "helmet-1";
    const eq = EQUIPMENT_CATALOG[eid];
    return {
      id,
      kind,
      itemId: eq.id,
      label: eq.name,
      subtitle: eq.armorBonus > 0 ? `+${eq.armorBonus} ARMOR` : `+${eq.capacityBonus} CAPACITY`,
      amount: 1,
      color: eq.color,
      x,
      y,
      z,
    };
  }

  // Interactive Tactical Loot Container (spawns bonus items when opened!)
  return {
    id,
    kind: "crate",
    itemId: "supply-crate",
    label: "TACTICAL SUPPLY CRATE",
    subtitle: "Open for weapon, ammo & gear",
    amount: 1,
    color: "#f59e0b",
    x,
    y,
    z,
    opened: false,
  };
}

/** Generates deterministic island-wide loot across all 8 named locations + starter spawn area. */
export function generateIslandLoot(): WorldLootItem[] {
  const items: WorldLootItem[] = [];
  let seq = 1;

  // Guaranteed starter cache right near default Sunset City spawn so players can immediately pick up & test all 5 categories!
  const starterSpot = [
    { kind: "weapon" as const, itemId: "vanguard-ar", x: -168, z: 126 },
    { kind: "ammo" as const, itemId: "5.56mm", x: -165, z: 125 },
    { kind: "weapon" as const, itemId: "breacher-sg", x: -171, z: 122 },
    { kind: "ammo" as const, itemId: "12G", x: -174, z: 122 },
    { kind: "weapon" as const, itemId: "longshot-sr", x: -163, z: 118 },
    { kind: "ammo" as const, itemId: "7.62mm", x: -160, z: 118 },
    { kind: "weapon" as const, itemId: "viper-smg", x: -176, z: 128 },
    { kind: "healing" as const, itemId: "medkit", x: -169, z: 115 },
    { kind: "healing" as const, itemId: "shield-cell", x: -166, z: 115 },
    { kind: "equipment" as const, itemId: "vest-2", x: -173, z: 116 },
    { kind: "equipment" as const, itemId: "pack-1", x: -176, z: 118 },
    { kind: "crate" as const, itemId: "supply-crate", x: -162, z: 129 },
  ];
  for (const s of starterSpot) {
    items.push(makeLootItem(`loot-${seq++}`, s.kind, s.itemId, s.x, s.z));
  }

  // Distribute rich loot around all 8 named locations
  MAP_LOCATIONS.forEach((loc, idx) => {
    const specWeapon = SPECIALTY_WEAPON_BY_INDEX[idx] ?? "vanguard-ar";
    const specEquip = SPECIALTY_EQUIP_BY_INDEX[idx] ?? "helmet-1";

    for (let i = 0; i < LOCATION_LOOT_LAYOUT.length; i++) {
      const bp = LOCATION_LOOT_LAYOUT[i];
      if (!bp) continue;
      let chosenKind = bp.kind;
      let chosenId = bp.itemId;
      if (i === 0) {
        chosenKind = "weapon";
        chosenId = specWeapon;
      } else if (i === 1) {
        chosenKind = "ammo";
        chosenId = WEAPON_CATALOG[specWeapon].ammoType;
      } else if (i === 6) {
        chosenKind = "equipment";
        chosenId = specEquip;
      } else if (i === 5 && idx % 2 === 1) {
        chosenKind = "healing";
        chosenId = "shield-cell";
      }

      const lx = loc.x + loc.spawnOffset[0] * 0.5 + bp.dx;
      const lz = loc.z + loc.spawnOffset[1] * 0.5 + bp.dz;
      items.push(makeLootItem(`loot-${seq++}`, chosenKind, chosenId, lx, lz));
    }
  });

  return items;
}
