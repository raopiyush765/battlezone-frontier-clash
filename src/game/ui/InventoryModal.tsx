import { ArrowLeftRight, Backpack, Hand, Heart, Shield, Trash2, X } from "lucide-react";

import { cn } from "@/lib/utils";

import { useT } from "../i18n";
import { playerRuntime } from "../map/playerState";
import { useGame } from "../store";
import { useInventory } from "../weapons/inventoryStore";
import {
  AMMO_META,
  EQUIPMENT_CATALOG,
  HEALING_CATALOG,
  WEAPON_CATALOG,
  getAmmoCap,
  type AmmoType,
  type HealingId,
  type WeaponSlotKey,
} from "../weapons/weaponData";
import { WeaponIcon } from "./WeaponHud";

const AMMO_KEYS: readonly AmmoType[] = ["5.56mm", "9mm", "12G", "7.62mm"];
const HEALING_KEYS: readonly HealingId[] = ["medkit", "bandage", "shield-cell"];

export function InventoryModal() {
  const t = useT();
  const open = useGame((s) => s.inventoryOpen);
  const setOpen = useGame((s) => s.setInventoryOpen);

  const inventory = useInventory((s) => s.inventory);
  const lootItems = useInventory((s) => s.lootItems);
  const pickupLoot = useInventory((s) => s.pickupLoot);
  const equipSlot = useInventory((s) => s.equipSlot);
  const swapPrimarySlots = useInventory((s) => s.swapPrimarySlots);
  const dropWeapon = useInventory((s) => s.dropWeapon);
  const dropAmmo = useInventory((s) => s.dropAmmo);
  const dropHealing = useInventory((s) => s.dropHealing);
  const consumeHealing = useInventory((s) => s.useHealing);

  if (!open) return null;

  const ammoCap = getAmmoCap(inventory);
  const nearbyItems = lootItems.filter((item) => {
    if (item.kind === "crate" && item.opened) return false;
    return Math.hypot(item.x - playerRuntime.x, item.z - playerRuntime.z) <= 5.8;
  });

  const weaponSlots: readonly { key: WeaponSlotKey; title: string; keyNum: string }[] = [
    { key: "primary1", title: t("primarySlot1"), keyNum: "1" },
    { key: "primary2", title: t("primarySlot2"), keyNum: "2" },
    { key: "pistol", title: t("sidearmSlot"), keyNum: "3" },
  ];

  const equipRows = [
    { label: t("helmet"), item: inventory.equipment.helmet ? EQUIPMENT_CATALOG[inventory.equipment.helmet] : null },
    { label: t("vest"), item: inventory.equipment.vest ? EQUIPMENT_CATALOG[inventory.equipment.vest] : null },
    { label: t("backpack"), item: inventory.equipment.backpack ? EQUIPMENT_CATALOG[inventory.equipment.backpack] : null },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("inventory")}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="hud-panel flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden border border-border bg-card/95 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Backpack className="size-6 text-primary" />
            <h2 className="font-display text-3xl leading-none tracking-wider text-foreground sm:text-4xl">
              {t("inventory")}
            </h2>
            <div className="hidden items-center gap-3 text-xs font-bold tracking-wider uppercase sm:flex">
              <span className="flex items-center gap-1 text-emerald-300">
                <Heart className="size-3.5" /> {inventory.health}/100
              </span>
              <span className="flex items-center gap-1 text-sky-300">
                <Shield className="size-3.5" /> {inventory.armor}/100
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="hud-button flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider uppercase"
          >
            <X className="size-4" />
            <span>{t("close")}</span>
          </button>
        </div>

        {/* 3-Column Battle Royale Inventory Layout */}
        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[16.5rem_minmax(0,1fr)_21rem] sm:p-6">
          {/* Column 1: Nearby Ground Loot */}
          <section className="flex flex-col gap-2.5 border border-border bg-secondary/25 p-3.5">
            <h3 className="font-display text-2xl leading-none tracking-wider text-primary-glow">
              {t("nearbyLoot")} ({nearbyItems.length})
            </h3>
            {nearbyItems.length === 0 ? (
              <div className="border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                {t("noNearbyLoot")}
              </div>
            ) : (
              <div className="grid max-h-[58vh] gap-2 overflow-y-auto pr-0.5">
                {nearbyItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 border-l-4 border border-border bg-secondary/50 px-3 py-2"
                    style={{ borderLeftColor: item.color }}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-foreground">{item.label}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{item.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => pickupLoot(item.id)}
                      className="flex shrink-0 items-center gap-1 bg-primary px-2.5 py-1.5 text-[11px] font-bold tracking-wider text-primary-foreground uppercase hover:brightness-110"
                    >
                      <Hand className="size-3" />
                      <span>{item.kind === "crate" ? t("openCrate") : t("pickup")}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Column 2: Equipment + Ammo Storage + Healing Supplies */}
          <section className="flex flex-col gap-4">
            {/* Equipment Slots */}
            <div className="grid gap-2.5 border border-border bg-secondary/25 p-3.5">
              <h3 className="font-display text-2xl leading-none tracking-wider text-foreground">
                {t("equipment")}
              </h3>
              <div className="grid gap-2 sm:grid-cols-3">
                {equipRows.map((row) => (
                  <div
                    key={row.label}
                    className="border border-border bg-secondary/45 p-2.5"
                    style={row.item ? { borderColor: row.item.color } : undefined}
                  >
                    <p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                      {row.label}
                    </p>
                    <p className="mt-1 truncate text-sm font-bold text-foreground">
                      {row.item ? row.item.name : t("emptySlot")}
                    </p>
                    {row.item ? (
                      <p className="text-[11px] font-semibold text-primary-glow">
                        {row.item.armorBonus > 0
                          ? `+${row.item.armorBonus} ${t("armor")}`
                          : `+${row.item.capacityBonus} CAP`}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            {/* Ammunition Storage */}
            <div className="grid gap-2.5 border border-border bg-secondary/25 p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl leading-none tracking-wider text-foreground">
                  {t("ammoStorage")}
                </h3>
                <span className="font-mono text-xs text-muted-foreground">MAX {ammoCap}/TYPE</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {AMMO_KEYS.map((key) => {
                  const meta = AMMO_META[key];
                  const count = inventory.ammo[key];
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 border border-border bg-secondary/45 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span style={{ color: meta.color }}>{meta.label}</span>
                          <span className="font-mono text-foreground">{count}</span>
                        </div>
                        <div className="mt-1 h-1.5 bg-muted">
                          <div
                            className="h-full"
                            style={{
                              width: `${Math.min(100, (count / ammoCap) * 100)}%`,
                              backgroundColor: meta.color,
                            }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={count <= 0}
                        onClick={() => dropAmmo(key)}
                        aria-label={`${t("drop")} ${meta.label}`}
                        className="hud-button grid size-8 shrink-0 place-items-center text-muted-foreground hover:text-rose-300 disabled:opacity-35"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Healing Supplies */}
            <div className="grid gap-2.5 border border-border bg-secondary/25 p-3.5">
              <h3 className="font-display text-2xl leading-none tracking-wider text-foreground">
                {t("healingSupplies")}
              </h3>
              <div className="grid gap-2 sm:grid-cols-3">
                {HEALING_KEYS.map((hid) => {
                  const spec = HEALING_CATALOG[hid];
                  const qty = inventory.healing[hid];
                  return (
                    <div
                      key={hid}
                      className="flex flex-col justify-between gap-2 border border-border bg-secondary/45 p-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-foreground">{spec.name}</span>
                          <span className="font-mono text-sm font-bold text-primary-glow">×{qty}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {spec.healthGain > 0 ? `+${spec.healthGain} HP` : `+${spec.armorGain} ARMOR`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={qty <= 0}
                          onClick={() => consumeHealing(hid)}
                          className="flex-1 bg-emerald-600 py-1 text-[11px] font-bold tracking-wider text-white uppercase hover:bg-emerald-500 disabled:opacity-40"
                        >
                          {t("useItem")}
                        </button>
                        <button
                          type="button"
                          disabled={qty <= 0}
                          onClick={() => dropHealing(hid)}
                          aria-label={`${t("drop")} ${spec.name}`}
                          className="hud-button grid size-7 place-items-center text-muted-foreground hover:text-rose-300 disabled:opacity-35"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Column 3: Equipped Weapon Loadout (2 Primary + 1 Secondary Pistol) */}
          <section className="flex flex-col gap-3 border border-border bg-secondary/25 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl leading-none tracking-wider text-foreground">
                {t("weapons")}
              </h3>
              <button
                type="button"
                disabled={!inventory.slots.primary1 && !inventory.slots.primary2}
                onClick={() => swapPrimarySlots()}
                className="hud-button flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase disabled:opacity-40"
              >
                <ArrowLeftRight className="size-3.5 text-primary" />
                <span>{t("swapSlots")}</span>
              </button>
            </div>

            {weaponSlots.map(({ key, title, keyNum }) => {
              const w = inventory.slots[key];
              const spec = w ? WEAPON_CATALOG[w.weaponId] : null;
              const isActive = inventory.activeSlot === key;
              return (
                <div
                  key={key}
                  className={cn(
                    "grid gap-2 border p-3",
                    isActive && w ? "border-primary bg-primary/10" : "border-border bg-secondary/45",
                  )}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold tracking-widest uppercase">
                    <span className="text-primary-glow">
                      [{keyNum}] {title}
                    </span>
                    <span className="text-muted-foreground">{spec ? spec.categoryLabel : t("emptySlot")}</span>
                  </div>

                  {w && spec ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <WeaponIcon category={spec.category} className="h-7 w-20 text-foreground" />
                        <div className="text-right">
                          <p className="font-display text-2xl leading-none tracking-wide text-foreground">
                            {spec.name}
                          </p>
                          <p className="font-mono text-xs text-primary-glow">
                            {w.magAmmo} / {spec.magSize} · {spec.ammoType}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        <span>
                          {t("damage")}: <strong className="text-foreground">{spec.damage}</strong>
                        </span>
                        <span>
                          {t("fireRate")}: <strong className="text-foreground">{spec.fireRateRpm} RPM</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={isActive}
                          onClick={() => equipSlot(key)}
                          className={cn(
                            "flex-1 py-1.5 text-xs font-bold tracking-wider uppercase",
                            isActive
                              ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                              : "bg-primary text-primary-foreground hover:brightness-110",
                          )}
                        >
                          {isActive ? t("equipped") : t("equip")}
                        </button>
                        <button
                          type="button"
                          onClick={() => dropWeapon(key)}
                          className="hud-button flex items-center gap-1 border-rose-500/40 px-2.5 py-1.5 text-xs font-bold tracking-wider text-rose-300 uppercase hover:border-rose-400"
                        >
                          <Trash2 className="size-3.5" />
                          <span>{t("drop")}</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
                      {t("emptySlot")}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
