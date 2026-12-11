import { Backpack, Crosshair, Hand, RotateCw, Shield, Heart } from "lucide-react";

import { cn } from "@/lib/utils";

import { useMatch } from "../battle/matchStore";
import { useT } from "../i18n";
import { playerRuntime } from "../map/playerState";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { useGame } from "../store";
import { useVehicles } from "../vehicles/vehicleStore";
import { getArmorLevel } from "../weapons/inventoryLogic";
import { useInventory } from "../weapons/inventoryStore";
import {
  WEAPON_CATALOG,
  getActiveWeapon,
  type WeaponCategory,
  type WeaponSlotKey,
} from "../weapons/weaponData";

/** Crisp original vector silhouettes for all 5 weapon categories. */
export function WeaponIcon({ category, className }: { category: WeaponCategory; className?: string }) {
  if (category === "assault") {
    return (
      <svg viewBox="0 0 64 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M4 9h10l3-3h22l2 2h17v4H43l-2 2h-6l2 7h-6l-2-7h-6l-3 5h-5l2-5H4V9z" />
      </svg>
    );
  }
  if (category === "smg") {
    return (
      <svg viewBox="0 0 64 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M12 8h28l3 2h11v4H43l-3 2h-4l1 7h-5l-1-7h-7l-2 6h-5l2-6h-7V8z" />
      </svg>
    );
  }
  if (category === "shotgun") {
    return (
      <svg viewBox="0 0 64 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M3 13l11-5h46v3H37v3h14v2H22l-5 4H3v-7z" />
      </svg>
    );
  }
  if (category === "sniper") {
    return (
      <svg viewBox="0 0 64 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M2 12l10-3h10V5h15v4h25v3H37l-2 3h-5l1 5h-5l-1-5h-8l-3 4H2v-7z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16 6h30v6H33l-4 9h-7l3-9h-9V6z" />
    </svg>
  );
}

const SLOTS: readonly { key: WeaponSlotKey; num: string }[] = [
  { key: "primary1", num: "1" },
  { key: "primary2", num: "2" },
  { key: "pistol", num: "3" },
];

export function WeaponHud() {
  const t = useT();
  const fullMapOpen = useGame((s) => s.fullMapOpen);
  const paused = useGame((s) => s.paused);
  const inventoryOpen = useGame((s) => s.inventoryOpen);
  const toggleInventoryOpen = useGame((s) => s.toggleInventoryOpen);
  const multiplayerOpen = useMultiplayer((s) => s.multiplayerOpen);

  const inventory = useInventory((s) => s.inventory);
  const lootItems = useInventory((s) => s.lootItems);
  const nearbyLootId = useInventory((s) => s.nearbyLootId);
  const reloading = useInventory((s) => s.reloading);
  const reloadProgress = useInventory((s) => s.reloadProgress);
  const aiming = useInventory((s) => s.aiming);
  const firingTimer = useInventory((s) => s.firingTimer);
  const notices = useInventory((s) => s.notices);
  const equipSlot = useInventory((s) => s.equipSlot);
  const startReload = useInventory((s) => s.startReload);
  const pickupLoot = useInventory((s) => s.pickupLoot);
  const setAiming = useInventory((s) => s.setAiming);

  const activeVehicleId = useVehicles((s) => s.activeVehicleId);
  const matchPhase = useMatch((s) => s.matchPhase);
  if (activeVehicleId !== null || matchPhase !== "active") return null;

  const modalBlocking = fullMapOpen || paused || inventoryOpen || multiplayerOpen;
  const activeWeapon = getActiveWeapon(inventory);
  const activeSpec = activeWeapon ? WEAPON_CATALOG[activeWeapon.weaponId] : null;
  const reserveAmmo = activeSpec ? inventory.ammo[activeSpec.ammoType] : 0;
  const nearbyLoot = nearbyLootId ? lootItems.find((i) => i.id === nearbyLootId) ?? null : null;
  const armorLevel = getArmorLevel(inventory);

  const gap = aiming ? 4 : firingTimer > 0 ? 14 : 8;

  return (
    <div className="pointer-events-none fixed inset-0 z-15">
      {/* Center Dynamic Tactical Crosshair */}
      {!modalBlocking ? (
        <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative size-10">
            <span
              className="absolute left-1/2 h-2.5 w-0.5 -translate-x-1/2 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)] transition-all duration-75"
              style={{ bottom: `calc(50% + ${gap}px)` }}
            />
            <span
              className="absolute left-1/2 h-2.5 w-0.5 -translate-x-1/2 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)] transition-all duration-75"
              style={{ top: `calc(50% + ${gap}px)` }}
            />
            <span
              className="absolute top-1/2 h-0.5 w-2.5 -translate-y-1/2 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)] transition-all duration-75"
              style={{ right: `calc(50% + ${gap}px)` }}
            />
            <span
              className="absolute top-1/2 h-0.5 w-2.5 -translate-y-1/2 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)] transition-all duration-75"
              style={{ left: `calc(50% + ${gap}px)` }}
            />
            <span className="absolute top-1/2 left-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow" />
          </div>

          {reloading ? (
            <div className="mt-3 flex flex-col items-center gap-1">
              <span className="font-display text-sm tracking-widest text-primary-glow uppercase drop-shadow">
                {t("reloading")}
              </span>
              <div className="h-1.5 w-28 overflow-hidden border border-border bg-black/75">
                <div
                  className="h-full bg-primary transition-[width] duration-75"
                  style={{ width: `${Math.round(reloadProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Pickup Notifications Stack */}
      {notices.length > 0 ? (
        <div className="pointer-events-none fixed top-24 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
          {notices.map((n) => (
            <div
              key={n.id}
              className="border-l-4 bg-card/90 px-3.5 py-1 text-xs font-bold tracking-wider text-foreground uppercase shadow-lg backdrop-blur-sm"
              style={{ borderLeftColor: n.color }}
            >
              {n.text}
            </div>
          ))}
        </div>
      ) : null}

      {/* Floating Nearby Loot Info & Pickup Prompt */}
      {!modalBlocking && nearbyLoot ? (
        <div className="pointer-events-auto fixed bottom-36 left-1/2 -translate-x-1/2 lg:bottom-44">
          <button
            type="button"
            onClick={() => pickupLoot(nearbyLoot.id)}
            className="flex items-center gap-3 border-2 bg-card/92 px-4 py-2 text-left shadow-xl backdrop-blur-sm transition-transform hover:scale-[1.02]"
            style={{ borderColor: nearbyLoot.color }}
          >
            <span className="grid size-8 shrink-0 place-items-center bg-primary font-display text-2xl leading-none font-bold text-primary-foreground">
              E
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold tracking-widest uppercase" style={{ color: nearbyLoot.color }}>
                {nearbyLoot.kind === "crate" ? t("openCrate") : t("pickup")}
              </div>
              <div className="truncate font-display text-2xl leading-none tracking-wide text-foreground">
                {nearbyLoot.label}
              </div>
              <div className="text-[11px] text-muted-foreground">{nearbyLoot.subtitle}</div>
            </div>
          </button>
        </div>
      ) : null}

      {/* Desktop Battle Royale Weapon, Health/Armor & Quick-Switch HUD (Bottom Right + Bottom Center) */}
      <div className="pointer-events-auto fixed right-3 bottom-12 hidden flex-col items-end gap-2 lg:flex sm:right-5">
        {/* 3 Weapon Slot Cards */}
        <div className="flex items-stretch gap-1.5">
          {SLOTS.map(({ key, num }) => {
            const w = inventory.slots[key];
            const spec = w ? WEAPON_CATALOG[w.weaponId] : null;
            const isActive = inventory.activeSlot === key;
            return (
              <button
                key={key}
                type="button"
                disabled={!w}
                onClick={() => equipSlot(key)}
                className={cn(
                  "flex w-32 flex-col justify-between border px-2.5 py-1.5 text-left transition-all",
                  isActive && w
                    ? "border-primary bg-card/95 shadow-lg"
                    : "border-border bg-card/75 opacity-80 hover:border-primary/60",
                  !w && "opacity-45",
                )}
              >
                <div className="flex items-center justify-between text-[10px] font-bold tracking-widest uppercase">
                  <span className={isActive ? "text-primary-glow" : "text-muted-foreground"}>[{num}]</span>
                  <span className="truncate text-muted-foreground">{spec ? spec.ammoType : t("emptySlot")}</span>
                </div>
                <div className="my-1 flex items-center justify-between gap-1">
                  {spec ? (
                    <WeaponIcon category={spec.category} className="h-5 w-14 text-foreground" />
                  ) : (
                    <span className="h-5 text-xs text-muted-foreground">—</span>
                  )}
                  {w ? <span className="font-mono text-xs font-bold text-foreground">{w.magAmmo}</span> : null}
                </div>
                <div className="truncate font-display text-base leading-none tracking-wide text-foreground">
                  {spec ? spec.shortName : "—"}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Weapon Telemetry + Health/Armor + Inventory & Reload Buttons */}
        <div className="flex items-center gap-3 border border-border bg-card/92 px-4 py-2.5 shadow-xl backdrop-blur-sm">
          {/* Health & Armor Bars */}
          <div className="grid w-36 gap-1.5">
            <div className="grid gap-0.5">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                <span className="flex items-center gap-1 text-emerald-300">
                  <Heart className="size-3" /> {t("health")}
                </span>
                <span className="font-mono text-foreground">{inventory.health}</span>
              </div>
              <div className="h-1.5 bg-muted">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${inventory.health}%` }} />
              </div>
            </div>
            <div className="grid gap-0.5">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                <span className="flex items-center gap-1 text-sky-300">
                  <Shield className="size-3" /> {t("armor")}
                  {armorLevel > 0 ? <span className="text-[9px] text-amber-300">LV.{armorLevel}</span> : null}
                </span>
                <span className="font-mono text-foreground">{inventory.armor}</span>
              </div>
              <div className="h-1.5 bg-muted">
                <div className="h-full bg-sky-400 transition-all" style={{ width: `${inventory.armor}%` }} />
              </div>
            </div>
          </div>

          <div className="h-11 w-px bg-border" />

          {/* Current Weapon Name & Large Ammo Counter */}
          <div className="min-w-40">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-2xl leading-none tracking-wider text-foreground">
                {activeSpec ? activeSpec.name : t("emptySlot")}
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className={cn(
                  "font-display text-4xl leading-none font-bold",
                  activeWeapon && activeWeapon.magAmmo === 0 ? "text-rose-400" : "text-primary-glow",
                )}
              >
                {activeWeapon ? activeWeapon.magAmmo : 0}
              </span>
              <span className="font-mono text-sm font-semibold text-muted-foreground">/ {reserveAmmo}</span>
              {activeSpec ? (
                <span className="ml-auto text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                  {activeSpec.ammoType}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => startReload()}
              title={`${t("reload")} (R)`}
              aria-label={t("reload")}
              className="hud-button flex h-10 items-center gap-1.5 px-2.5 text-xs font-bold tracking-wider uppercase"
            >
              <RotateCw className={cn("size-4 text-primary", reloading && "animate-spin")} />
              <span>R</span>
            </button>
            <button
              type="button"
              onClick={() => toggleInventoryOpen()}
              title={`${t("inventory")} (Tab)`}
              aria-label={t("inventory")}
              className="hud-button flex h-10 items-center gap-1.5 border-primary/60 px-3 text-xs font-bold tracking-wider uppercase"
            >
              <Backpack className="size-4 text-primary" />
              <span>TAB</span>
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Mobile Weapon & Combat Controls (< lg) */}
      {!modalBlocking ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-25 lg:hidden">
          {/* Compact Mobile Weapon Strip (Bottom Center) */}
          <div className="pointer-events-auto fixed bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 border border-border bg-card/90 px-2.5 py-1.5 shadow-lg">
            {SLOTS.map(({ key, num }) => {
              const w = inventory.slots[key];
              const spec = w ? WEAPON_CATALOG[w.weaponId] : null;
              const isActive = inventory.activeSlot === key;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!w}
                  onClick={() => equipSlot(key)}
                  className={cn(
                    "border px-2 py-1 text-left",
                    isActive && w ? "border-primary bg-primary/20" : "border-border bg-secondary/40 opacity-75",
                    !w && "opacity-40",
                  )}
                >
                  <div className="text-[9px] font-bold text-primary-glow">
                    [{num}] {spec ? spec.shortName : "—"}
                  </div>
                  <div className="font-mono text-xs font-bold text-foreground">
                    {w ? `${w.magAmmo}/${spec ? inventory.ammo[spec.ammoType] : 0}` : "—"}
                  </div>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => toggleInventoryOpen()}
              aria-label={t("inventory")}
              className="hud-button grid size-9 place-items-center"
            >
              <Backpack className="size-4 text-primary" />
            </button>
          </div>

          {/* Mobile Combat Action Cluster (Right Side above Jump/Sprint) */}
          <div className="pointer-events-auto fixed right-4 bottom-24 flex flex-col items-end gap-2">
            {nearbyLoot ? (
              <button
                type="button"
                onClick={() => pickupLoot(nearbyLoot.id)}
                className="flex items-center gap-1.5 border border-primary bg-primary px-3 py-2 font-display text-lg leading-none font-bold tracking-wider text-primary-foreground uppercase shadow-lg"
              >
                <Hand className="size-4" />
                <span>{t("pickup")}</span>
              </button>
            ) : null}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !aiming;
                  setAiming(next);
                  playerRuntime.touchAim = next;
                }}
                aria-pressed={aiming}
                className={cn(
                  "hud-button flex h-11 items-center gap-1 px-3 font-display text-lg leading-none tracking-wider uppercase",
                  aiming && "border-primary bg-primary text-primary-foreground",
                )}
              >
                <Crosshair className="size-4" />
                <span>{t("aim")}</span>
              </button>
              <button
                type="button"
                onClick={() => startReload()}
                className="hud-button grid size-11 place-items-center"
                aria-label={t("reload")}
              >
                <RotateCw className={cn("size-5 text-primary", reloading && "animate-spin")} />
              </button>
              <button
                type="button"
                onPointerDown={() => {
                  playerRuntime.touchFire = true;
                }}
                onPointerUp={() => {
                  playerRuntime.touchFire = false;
                }}
                onPointerCancel={() => {
                  playerRuntime.touchFire = false;
                }}
                className="play-button grid size-16 place-items-center rounded-full border-2 border-white/60 font-display text-2xl leading-none font-bold tracking-wider uppercase shadow-xl"
              >
                {t("fire")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
