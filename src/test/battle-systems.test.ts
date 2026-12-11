import { describe, expect, it } from "vitest";

import { deriveSafeUsername, sanitizePhotoUrl } from "../game/auth/profileService";
import {
  advanceSafeZone,
  createInitialSafeZone,
  distanceOutsideSafeZone,
  isOutsideSafeZone,
  SAFE_ZONE_STAGES,
} from "../game/battle/safeZone";
import { playerRuntime } from "../game/map/playerState";
import { VEHICLE_SPAWN_POINTS, VEHICLE_SPECS, type VehicleKind } from "../game/vehicles/vehicleData";
import {
  clearVehicles,
  getVehicleRuntime,
  initSoloVehicles,
  useVehicles,
} from "../game/vehicles/vehicleStore";
import {
  applyIncomingDamage,
  applyUseHealing,
  getArmorLevel,
  getArmorProtectionRatio,
} from "../game/weapons/inventoryLogic";
import {
  createStarterInventory,
  EQUIPMENT_CATALOG,
  HEALING_CATALOG,
  type PlayerInventory,
} from "../game/weapons/weaponData";

const fixedRng = () => 0.5;

describe("Phase 8-11 Battle Royale Core Systems", () => {
  it("sanitizes player profile usernames and blocks unsafe avatar URLs", () => {
    expect(deriveSafeUsername("  Nova<script>99  ", null, false, "u1")).toBe("Novascript99");
    expect(deriveSafeUsername("a", null, true, "abcdef12")).toMatch(/^Guest_/);
    expect(deriveSafeUsername("a", null, false, "abcdef12")).toMatch(/^Unit_/);
    expect(sanitizePhotoUrl("https://lh3.googleusercontent.com/avatar.png")).toBe(
      "https://lh3.googleusercontent.com/avatar.png",
    );
    expect(sanitizePhotoUrl("/assets/aistudio/image_e5b99248.png")).toBe(
      "/assets/aistudio/image_e5b99248.png",
    );
    expect(sanitizePhotoUrl("javascript:alert(1)")).toBe("");
    expect(sanitizePhotoUrl("data:text/html;base64,PHNjcmlwdD4=")).toBe("");
  });

  it("applies Level 1, 2, and 3 armor protection, durability, and armor-piercing zone damage", () => {
    const base = createStarterInventory();
    expect(getArmorLevel(base)).toBe(0);
    expect(getArmorProtectionRatio(base)).toBe(0);
    expect(EQUIPMENT_CATALOG["vest-1"].protection).toBe(0.3);
    expect(EQUIPMENT_CATALOG["vest-3"].protection).toBe(0.6);

    // Level 1 Vest (30% protection)
    const lv1: PlayerInventory = {
      ...base,
      armor: 50,
      equipment: { ...base.equipment, vest: "vest-1" },
    };
    expect(getArmorLevel(lv1)).toBe(1);
    const dmg1 = applyIncomingDamage(lv1, 40, false);
    expect(dmg1.armorDamage).toBe(12);
    expect(dmg1.hpDamage).toBe(28);
    expect(dmg1.inventory.health).toBe(72);
    expect(dmg1.inventory.armor).toBe(38);

    // Level 3 Vest (60% protection)
    const lv3: PlayerInventory = {
      ...base,
      armor: 100,
      equipment: { ...base.equipment, vest: "vest-3" },
    };
    expect(getArmorLevel(lv3)).toBe(3);
    const dmg3 = applyIncomingDamage(lv3, 50, false);
    expect(dmg3.armorDamage).toBe(30);
    expect(dmg3.hpDamage).toBe(20);
    expect(dmg3.inventory.health).toBe(80);

    // Zone storm damage ignores armor
    const storm = applyIncomingDamage(lv3, 15, true);
    expect(storm.armorDamage).toBe(0);
    expect(storm.hpDamage).toBe(15);
    expect(storm.inventory.armor).toBe(100);
    expect(storm.inventory.health).toBe(85);
  });

  it("restores health and armor using Small Medkit, Large Medkit, and First-Aid Supplies", () => {
    expect(HEALING_CATALOG.bandage.name).toBe("SMALL MEDKIT");
    expect(HEALING_CATALOG.medkit.name).toBe("LARGE MEDKIT");
    expect(HEALING_CATALOG["shield-cell"].name).toBe("FIRST-AID SUPPLIES");

    const injured = {
      ...createStarterInventory(),
      health: 35,
      armor: 10,
      healing: { bandage: 2, medkit: 1, "shield-cell": 1 },
    };

    const res1 = applyUseHealing(injured, "bandage");
    expect(res1.ok).toBe(true);
    expect(res1.inventory.health).toBe(65);
    expect(res1.inventory.healing.bandage).toBe(1);

    const res2 = applyUseHealing(res1.inventory, "shield-cell");
    expect(res2.ok).toBe(true);
    expect(res2.inventory.health).toBe(100);
    expect(res2.inventory.armor).toBe(45);

    const critical = { ...injured, health: 20 };
    const res3 = applyUseHealing(critical, "medkit");
    expect(res3.ok).toBe(true);
    expect(res3.inventory.health).toBe(95);
  });

  it("shrinks the Safe Zone smoothly across stages and detects players outside the boundary", () => {
    let zone = createInitialSafeZone(fixedRng);
    expect(zone.stage).toBe(1);
    expect(zone.phase).toBe("waiting");
    expect(isOutsideSafeZone(0, 0, zone)).toBe(false);
    expect(isOutsideSafeZone(zone.currentRadius + 40, 0, zone)).toBe(true);
    expect(distanceOutsideSafeZone(zone.currentRadius + 40, 0, zone)).toBeCloseTo(40, 1);

    // Advance past stage 1 wait into shrinking
    const stage1 = SAFE_ZONE_STAGES[0];
    zone = advanceSafeZone(zone, (stage1?.waitSec ?? 38) + 0.1, fixedRng);
    expect(zone.phase).toBe("shrinking");
    const startR = zone.currentRadius;

    // Halfway through shrink
    zone = advanceSafeZone(zone, (stage1?.shrinkSec ?? 32) * 0.5, fixedRng);
    expect(zone.currentRadius).toBeLessThan(startR);
    expect(zone.currentRadius).toBeGreaterThan(zone.nextRadius);

    // Complete stage 1 shrink -> transitions to stage 2 waiting
    zone = advanceSafeZone(zone, (stage1?.shrinkSec ?? 32) * 0.6, fixedRng);
    expect(zone.stage).toBe(2);
    expect(zone.phase).toBe("waiting");
    expect(zone.currentRadius).toBeCloseTo(stage1?.targetRadius ?? 235, 1);
  });

  it("spawns all 6 vehicle classes and enforces enter, occupancy lock, and exit rules", () => {
    const kinds: VehicleKind[] = ["jeep", "sports", "buggy", "moto", "pickup", "armored"];
    for (const k of kinds) {
      expect(VEHICLE_SPECS[k].maxSpeed).toBeGreaterThan(15);
      expect(VEHICLE_SPECS[k].maxHealth).toBeGreaterThan(150);
    }
    expect(VEHICLE_SPAWN_POINTS.length).toBeGreaterThanOrEqual(12);

    initSoloVehicles();
    const jeep = getVehicleRuntime("veh-sunset-jeep");
    expect(jeep).toBeDefined();
    if (!jeep) return;

    // Move player next to jeep and enter
    playerRuntime.x = jeep.x + 1;
    playerRuntime.z = jeep.z + 1;
    expect(useVehicles.getState().tryEnterVehicle(jeep.id)).toBe(true);
    expect(useVehicles.getState().activeVehicleId).toBe(jeep.id);
    expect(jeep.driverId).toBe("local");

    // Exit cleanly beside vehicle
    useVehicles.getState().exitCurrentVehicle();
    expect(useVehicles.getState().activeVehicleId).toBeNull();
    expect(jeep.driverId).toBeNull();

    // Occupied vehicle cannot be entered
    jeep.driverId = "other-player";
    expect(useVehicles.getState().tryEnterVehicle(jeep.id)).toBe(false);

    clearVehicles();
  });
});
