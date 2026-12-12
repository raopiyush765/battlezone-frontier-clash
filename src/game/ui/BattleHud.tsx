import {
  AlertTriangle,
  BarChart3,
  Clock,
  CloudRain,
  Crosshair,
  Flag,
  Heart,
  Shield,
  Skull,
  Sun,
  Users,
  X,
} from "lucide-react";

import { useMatch } from "../battle/matchStore";
import { getDayPeriod, useEnvironment } from "../environment/weatherState";
import { useT } from "../i18n";
import { playerRuntime } from "../map/playerState";
import { useGame } from "../store";
import { getArmorLevel } from "../weapons/inventoryLogic";
import { useInventory } from "../weapons/inventoryStore";
import { HEALING_CATALOG, type HealingId } from "../weapons/weaponData";

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

const HEAL_ITEMS: readonly { id: HealingId; short: string; color: string }[] = [
  { id: "bandage", short: "SM MED", color: "#34d399" },
  { id: "medkit", short: "LG MED", color: "#10b981" },
  { id: "shield-cell", short: "FIRST-AID", color: "#38bdf8" },
];

export function BattleHud() {
  const t = useT();
  const fullMapOpen = useGame((s) => s.fullMapOpen);
  const paused = useGame((s) => s.paused);
  const inventoryOpen = useGame((s) => s.inventoryOpen);
  const mode = useGame((s) => s.mode);
  const statsPanelOpen = useGame((s) => s.statsPanelOpen);
  const toggleStatsPanel = useGame((s) => s.toggleStatsPanel);
  const openReportModal = useGame((s) => s.openReportModal);

  const weather = useEnvironment((s) => s.weather);
  const timeOfDay = useEnvironment((s) => s.timeOfDay);
  const dayPeriod = getDayPeriod(timeOfDay);

  const matchPhase = useMatch((s) => s.matchPhase);
  const safeZone = useMatch((s) => s.safeZone);
  const matchDurationSec = useMatch((s) => s.matchDurationSec);
  const aliveCount = useMatch((s) => s.aliveCount);
  const totalCombatants = useMatch((s) => s.totalCombatants);
  const eliminations = useMatch((s) => s.eliminations);
  const damageDealt = useMatch((s) => s.damageDealt);
  const distanceTravelled = useMatch((s) => s.distanceTravelled);
  const outsideZone = useMatch((s) => s.outsideZone);
  const distanceToSafe = useMatch((s) => s.distanceToSafe);
  const zoneBanner = useMatch((s) => s.zoneBanner);
  const damageFlash = useMatch((s) => s.damageFlash);
  const damageArmorFlash = useMatch((s) => s.damageArmorFlash);
  const damageSourceYaw = useMatch((s) => s.damageSourceYaw);
  const hitMarkerTimer = useMatch((s) => s.hitMarkerTimer);
  const hitMarkerElim = useMatch((s) => s.hitMarkerElim);
  const killFeed = useMatch((s) => s.killFeed);
  const teammates = useMatch((s) => s.teammates);

  const inventory = useInventory((s) => s.inventory);
  const healingActive = useInventory((s) => s.healingActive);
  const healingItemId = useInventory((s) => s.healingItemId);
  const healingProgress = useInventory((s) => s.healingProgress);
  const triggerHealingItem = useInventory((s) => s.useHealing);
  const cancelHealing = useInventory((s) => s.cancelHealing);

  const armorLevel = getArmorLevel(inventory);
  const modalBlocking = fullMapOpen || paused || inventoryOpen || matchPhase !== "active";

  // Directional damage angle relative to current camera yaw
  const relDmgDeg =
    damageSourceYaw !== null ? ((damageSourceYaw - playerRuntime.yaw) * 180) / Math.PI : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-14 overflow-hidden">
      {/* Outside Safe Zone Blue Edge Vignette */}
      {outsideZone && matchPhase === "active" ? (
        <div
          className="pointer-events-none fixed inset-0 animate-pulse"
          style={{
            boxShadow: "inset 0 0 85px rgba(56, 189, 248, 0.55), inset 0 0 28px rgba(14, 165, 233, 0.65)",
          }}
        />
      ) : null}

      {/* Incoming Damage Flash Vignette (Crimson HP / Cyan Armor) */}
      {damageFlash > 0.01 ? (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-75"
          style={{
            opacity: damageFlash * 0.72,
            boxShadow:
              damageArmorFlash > 0.25
                ? "inset 0 0 110px rgba(56, 189, 248, 0.8), inset 0 0 42px rgba(239, 68, 68, 0.55)"
                : "inset 0 0 120px rgba(239, 68, 68, 0.88)",
          }}
        />
      ) : null}

      {/* Directional Damage Arc Indicator around Crosshair */}
      {!modalBlocking && damageFlash > 0.08 && relDmgDeg !== null ? (
        <div
          className="pointer-events-none fixed top-1/2 left-1/2 size-44 -translate-x-1/2 -translate-y-1/2"
          style={{
            transform: `translate(-50%, -50%) rotate(${relDmgDeg}deg)`,
            opacity: Math.min(1, damageFlash * 1.2),
          }}
        >
          <div className="mx-auto h-3 w-14 rounded-b-full bg-gradient-to-b from-rose-500 to-transparent shadow-[0_0_16px_rgba(244,63,94,0.9)]" />
        </div>
      ) : null}

      {/* Crisp Center Hitmarker X */}
      {!modalBlocking && hitMarkerTimer > 0 ? (
        <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative size-9">
            <span
              className="absolute top-1 left-1 h-0.5 w-3 origin-left rotate-45"
              style={{ backgroundColor: hitMarkerElim ? "#fb923c" : "#ffffff" }}
            />
            <span
              className="absolute top-1 right-1 h-0.5 w-3 origin-right -rotate-45"
              style={{ backgroundColor: hitMarkerElim ? "#fb923c" : "#ffffff" }}
            />
            <span
              className="absolute bottom-1 left-1 h-0.5 w-3 origin-left -rotate-45"
              style={{ backgroundColor: hitMarkerElim ? "#fb923c" : "#ffffff" }}
            />
            <span
              className="absolute right-1 bottom-1 h-0.5 w-3 origin-right rotate-45"
              style={{ backgroundColor: hitMarkerElim ? "#fb923c" : "#ffffff" }}
            />
          </div>
        </div>
      ) : null}

      {/* Top-Center Match & Safe Zone Status Bar (directly under Tactical Compass) */}
      <div className="pointer-events-none fixed top-14 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:top-16">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 border border-border bg-card/88 px-3 py-1 text-[11px] font-bold tracking-wider uppercase shadow-lg backdrop-blur-sm">
          <span className="bg-primary/20 px-1.5 py-0.5 text-[10px] text-primary-glow">
            {t(mode)}
          </span>
          <span className="h-3 w-px bg-border" />
          <span
            className={
              safeZone.phase === "shrinking"
                ? "animate-pulse text-sky-300"
                : safeZone.phase === "final"
                  ? "text-rose-400"
                  : "text-sky-200"
            }
          >
            {safeZone.phase === "final"
              ? t("zoneFinal")
              : safeZone.phase === "shrinking"
                ? `${t("zoneStage")} ${safeZone.stage} · ${t("zoneShrinking")}`
                : `${t("zoneStage")} ${safeZone.stage}`}
          </span>
          <span className="h-3 w-px bg-border" />
          <span className="flex items-center gap-1 font-mono text-sky-300">
            <Clock className="size-3" />
            {formatClock(safeZone.timerSec)}
          </span>
          <span className="h-3 w-px bg-border" />
          <span className="flex items-center gap-1 text-emerald-300">
            <Users className="size-3" />
            {aliveCount} {t("aliveLabel")}
          </span>
          <span className="h-3 w-px bg-border" />
          <span className="flex items-center gap-1 text-orange-300">
            <Crosshair className="size-3" />
            {eliminations}
          </span>
          <span className="hidden h-3 w-px bg-border sm:inline-block" />
          <span className="hidden font-mono text-muted-foreground sm:inline">
            {formatClock(matchDurationSec)}
          </span>
          <span className="hidden h-3 w-px bg-border md:inline-block" />
          <span className="hidden items-center gap-1 text-[10px] text-sky-200 md:flex">
            {weather === "rain" || weather === "heavy-rain" || weather === "thunderstorm" ? (
              <CloudRain className="size-3 text-sky-300" />
            ) : (
              <Sun className="size-3 text-amber-300" />
            )}
            {dayPeriod} · {weather}
          </span>
          <span className="h-3 w-px bg-border" />
          <button
            type="button"
            onClick={toggleStatsPanel}
            title={t("matchStats")}
            aria-label={t("matchStats")}
            className="flex items-center gap-1 text-foreground transition hover:text-primary-glow"
          >
            <BarChart3 className="size-3.5" />
          </button>
        </div>

        {/* Collapsible Live Match Statistics Panel */}
        {statsPanelOpen ? (
          <div className="pointer-events-auto w-72 border border-border bg-card/95 p-3 text-xs shadow-xl backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between border-b border-border pb-1.5">
              <span className="font-display text-xl tracking-wider text-primary-glow uppercase">
                {t("matchStats")}
              </span>
              <button
                type="button"
                onClick={toggleStatsPanel}
                aria-label={t("close")}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="border border-border/70 bg-secondary/40 p-1.5">
                <div className="text-muted-foreground uppercase">{t("eliminations")}</div>
                <div className="font-mono text-base font-bold text-orange-300">{eliminations}</div>
              </div>
              <div className="border border-border/70 bg-secondary/40 p-1.5">
                <div className="text-muted-foreground uppercase">{t("damageDealt")}</div>
                <div className="font-mono text-base font-bold text-amber-300">{Math.round(damageDealt)}</div>
              </div>
              <div className="border border-border/70 bg-secondary/40 p-1.5">
                <div className="text-muted-foreground uppercase">{t("survivalTime")}</div>
                <div className="font-mono text-base font-bold text-emerald-300">
                  {formatClock(matchDurationSec)}
                </div>
              </div>
              <div className="border border-border/70 bg-secondary/40 p-1.5">
                <div className="text-muted-foreground uppercase">{t("distanceTravelled")}</div>
                <div className="font-mono text-base font-bold text-sky-300">
                  {Math.round(distanceTravelled)}m
                </div>
              </div>
              <div className="border border-border/70 bg-secondary/40 p-1.5">
                <div className="text-muted-foreground uppercase">{t("playersRemaining")}</div>
                <div className="font-mono text-base font-bold text-foreground">
                  {aliveCount}/{totalCombatants}
                </div>
              </div>
              <div className="border border-border/70 bg-secondary/40 p-1.5">
                <div className="text-muted-foreground uppercase">{t("placement")}</div>
                <div className="font-mono text-base font-bold text-primary-glow">#{aliveCount}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openReportModal("Suspicious Player")}
              className="mt-2 flex w-full items-center justify-center gap-1.5 border border-rose-500/50 bg-rose-950/50 py-1.5 text-[11px] font-bold tracking-wider text-rose-200 uppercase hover:border-rose-400"
            >
              <Flag className="size-3.5" />
              {t("reportPlayer")}
            </button>
          </div>
        ) : null}

        {/* Outside Safe Zone Warning Banner */}
        {outsideZone && matchPhase === "active" ? (
          <div className="flex items-center gap-2 border border-sky-400/70 bg-sky-950/90 px-3.5 py-1 text-xs font-black tracking-widest text-sky-200 uppercase shadow-[0_0_24px_rgba(14,165,233,0.45)]">
            <AlertTriangle className="size-4 text-sky-300" />
            <span>
              {t("outsideZoneWarning")} · {Math.max(1, Math.round(distanceToSafe))}m
            </span>
          </div>
        ) : zoneBanner ? (
          <div className="border-x-2 border-primary bg-card/85 px-3 py-0.5 text-[10px] font-bold tracking-[0.22em] text-primary-glow uppercase">
            {zoneBanner}
          </div>
        ) : null}
      </div>

      {/* Duo / Squad Teammates Status Panel (Left Side under Location Badge) */}
      {teammates.length > 0 ? (
        <div className="pointer-events-none fixed top-44 left-3 hidden w-48 flex-col gap-1.5 sm:left-5 md:flex">
          <div className="text-[10px] font-bold tracking-[0.22em] text-sky-300 uppercase">
            {t("squadStatus")}
          </div>
          {teammates.map((ally) => (
            <div
              key={ally.id}
              className="border-l-2 border-sky-400 bg-card/82 px-2.5 py-1.5 backdrop-blur-sm"
            >
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className={ally.alive ? "text-foreground" : "text-muted-foreground line-through"}>
                  {ally.name}
                </span>
                <span className="font-mono text-[10px] text-emerald-300">
                  {ally.alive ? `${ally.health} HP` : "KO"}
                </span>
              </div>
              <div className="mt-1 h-1 w-full bg-muted">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${ally.alive ? ally.health : 0}%` }}
                />
              </div>
              {ally.alive && ally.armor > 0 ? (
                <div className="mt-0.5 h-1 w-full bg-muted">
                  <div
                    className="h-full bg-sky-400 transition-all"
                    style={{ width: `${ally.armor}%` }}
                  />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {/* Elimination Kill Feed (Right Side under Minimap) */}
      {killFeed.length > 0 ? (
        <div className="pointer-events-none fixed top-48 right-3 flex flex-col items-end gap-1 sm:top-52 sm:right-5">
          {killFeed.slice(0, 4).map((entry) => (
            <div
              key={entry.id}
              className="flex items-center gap-1.5 border-r-2 border-orange-500 bg-card/85 px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase shadow backdrop-blur-sm"
            >
              <span className={entry.isZone ? "text-sky-300" : "text-orange-300"}>{entry.killer}</span>
              <Skull className="size-3 text-muted-foreground" />
              <span className="text-muted-foreground">[{entry.weapon}]</span>
              <span className="text-foreground">{entry.victim}</span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Timed Healing Progress Overlay (Center-Bottom) */}
      {!modalBlocking && healingActive && healingItemId ? (
        <div className="pointer-events-auto fixed bottom-52 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 border border-emerald-400/60 bg-card/94 px-4 py-2.5 shadow-xl backdrop-blur-sm">
          <div className="flex w-52 items-center justify-between text-xs font-bold tracking-wider uppercase">
            <span className="flex items-center gap-1.5 text-emerald-300">
              <Heart className="size-3.5 animate-pulse" />
              {HEALING_CATALOG[healingItemId].name}
            </span>
            <button
              type="button"
              onClick={() => cancelHealing()}
              aria-label={t("cancel")}
              className="text-muted-foreground hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <div className="h-2 w-52 overflow-hidden bg-muted">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-[width] duration-75"
              style={{ width: `${Math.min(100, Math.round(healingProgress * 100))}%` }}
            />
          </div>
        </div>
      ) : null}

      {/* Quick-Heal Supplies & Armor Tier Badge (Bottom-Left Desktop) */}
      {!modalBlocking ? (
        <div className="pointer-events-auto fixed bottom-12 left-3 hidden flex-col items-start gap-1.5 lg:flex sm:left-5">
          <div className="flex items-center gap-1.5 border border-border bg-card/88 px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase">
            <Shield className="size-3.5 text-sky-400" />
            <span className="text-sky-300">
              {armorLevel > 0 ? `${t("armorLevel")} ${armorLevel}` : t("noArmor")}
            </span>
            <span className="text-muted-foreground">·</span>
            <span className="text-foreground">
              [H] {t("quickHeal")}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {HEAL_ITEMS.map((item) => {
              const count = inventory.healing[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={count <= 0 || healingActive}
                  onClick={() => triggerHealingItem(item.id)}
                  className="flex items-center gap-1.5 border border-border bg-card/88 px-2.5 py-1.5 text-[10px] font-bold tracking-wider uppercase transition hover:border-emerald-400 disabled:opacity-45"
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-foreground">{item.short}</span>
                  <span className="font-mono text-emerald-300">×{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
