import { create } from "zustand";

import { playDamageImpact, playHitMarker, playVictoryFanfare } from "../audio";
import { useAuth } from "../auth/authStore";
import type { GameMode } from "../data";
import { playerRuntime } from "../map/playerState";
import { useInventory } from "../weapons/inventoryStore";
import {
  advanceSafeZone,
  createInitialSafeZone,
  distanceOutsideSafeZone,
  isOutsideSafeZone,
  type SafeZoneState,
} from "./safeZone";

export type MatchPhase = "active" | "eliminated" | "victory";

export type KillFeedEntry = {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  isZone: boolean;
  ts: number;
};

export type TeammateStatus = {
  id: string;
  name: string;
  health: number;
  armor: number;
  alive: boolean;
};

type MatchStoreState = {
  matchPhase: MatchPhase;
  matchMode: GameMode;
  matchDurationSec: number;
  aliveCount: number;
  totalCombatants: number;
  eliminations: number;
  damageDealt: number;
  placement: number;
  xpEarned: number;
  goldEarned: number;
  safeZone: SafeZoneState;
  outsideZone: boolean;
  distanceToSafe: number;
  zoneBanner: string | null;
  damageFlash: number;
  damageArmorFlash: number;
  damageSourceYaw: number | null;
  hitMarkerTimer: number;
  hitMarkerElim: boolean;
  killFeed: KillFeedEntry[];
  teammates: TeammateStatus[];
  spectatingId: string | null;
  statsRecorded: boolean;

  startSoloMatch: (mode: GameMode, totalCombatants: number, teammates: TeammateStatus[]) => void;
  startMultiplayerMatch: (mode: GameMode, totalPlayers: number, safeZone?: SafeZoneState) => void;
  syncServerSafeZone: (zone: SafeZoneState, aliveCount: number, matchDurationSec: number) => void;
  setTeammates: (teammates: TeammateStatus[]) => void;
  setAliveCount: (count: number) => void;
  setSpectatingId: (id: string | null) => void;
  pushKillFeed: (killer: string, victim: string, weapon: string, isZone?: boolean) => void;
  triggerHitMarker: (damage: number, eliminated: boolean) => void;
  receiveDamageFeedback: (
    hpDamage: number,
    armorDamage: number,
    attackerX?: number,
    attackerZ?: number,
  ) => void;
  applyLocalPlayerDamage: (
    rawDamage: number,
    attackerName: string,
    weaponLabel: string,
    ignoreArmor: boolean,
    attackerX?: number,
    attackerZ?: number,
  ) => void;
  finishMatch: (won: boolean, finalPlacement?: number) => void;
  respawnLocalPractice: () => void;
  tickBattleHud: (dt: number, isMultiplayer: boolean) => void;
};

let killSeq = 1;
let zoneDmgAccum = 0;

export const useMatch = create<MatchStoreState>()((set, get) => ({
  matchPhase: "active",
  matchMode: "solo",
  matchDurationSec: 0,
  aliveCount: 16,
  totalCombatants: 16,
  eliminations: 0,
  damageDealt: 0,
  placement: 1,
  xpEarned: 0,
  goldEarned: 0,
  safeZone: createInitialSafeZone(),
  outsideZone: false,
  distanceToSafe: 0,
  zoneBanner: null,
  damageFlash: 0,
  damageArmorFlash: 0,
  damageSourceYaw: null,
  hitMarkerTimer: 0,
  hitMarkerElim: false,
  killFeed: [],
  teammates: [],
  spectatingId: null,
  statsRecorded: false,

  startSoloMatch: (mode, totalCombatants, teammates) => {
    zoneDmgAccum = 0;
    set({
      matchPhase: "active",
      matchMode: mode,
      matchDurationSec: 0,
      aliveCount: totalCombatants,
      totalCombatants,
      eliminations: 0,
      damageDealt: 0,
      placement: totalCombatants,
      xpEarned: 0,
      goldEarned: 0,
      safeZone: createInitialSafeZone(),
      outsideZone: false,
      distanceToSafe: 0,
      zoneBanner: "SAFE ZONE ACTIVE — SURVIVE TO BE LAST STANDING",
      damageFlash: 0,
      damageArmorFlash: 0,
      damageSourceYaw: null,
      hitMarkerTimer: 0,
      hitMarkerElim: false,
      killFeed: [],
      teammates,
      spectatingId: null,
      statsRecorded: false,
    });
  },

  startMultiplayerMatch: (mode, totalPlayers, safeZone) => {
    zoneDmgAccum = 0;
    set({
      matchPhase: "active",
      matchMode: mode,
      matchDurationSec: 0,
      aliveCount: Math.max(1, totalPlayers),
      totalCombatants: Math.max(1, totalPlayers),
      eliminations: 0,
      damageDealt: 0,
      placement: Math.max(1, totalPlayers),
      xpEarned: 0,
      goldEarned: 0,
      safeZone: safeZone ?? createInitialSafeZone(),
      outsideZone: false,
      distanceToSafe: 0,
      zoneBanner: "LIVE MULTIPLAYER MATCH STARTED",
      damageFlash: 0,
      damageArmorFlash: 0,
      damageSourceYaw: null,
      hitMarkerTimer: 0,
      hitMarkerElim: false,
      killFeed: [],
      teammates: [],
      spectatingId: null,
      statsRecorded: false,
    });
  },

  syncServerSafeZone: (zone, aliveCount, matchDurationSec) => {
    const prev = get().safeZone;
    const banner =
      zone.announcement ??
      (zone.phase === "shrinking" && prev.phase !== "shrinking"
        ? `SAFE ZONE ${zone.stage} IS SHRINKING`
        : get().zoneBanner);
    const outside = isOutsideSafeZone(playerRuntime.x, playerRuntime.z, zone);
    const dist = distanceOutsideSafeZone(playerRuntime.x, playerRuntime.z, zone);
    set({
      safeZone: zone,
      aliveCount: Math.max(1, aliveCount),
      matchDurationSec,
      outsideZone: outside,
      distanceToSafe: dist,
      zoneBanner: banner,
    });
  },

  setTeammates: (teammates) => set({ teammates }),
  setAliveCount: (aliveCount) => set({ aliveCount: Math.max(1, aliveCount) }),
  setSpectatingId: (spectatingId) => set({ spectatingId }),

  pushKillFeed: (killer, victim, weapon, isZone = false) => {
    const id = `kf-${killSeq++}`;
    set((s) => ({
      killFeed: [{ id, killer, victim, weapon, isZone, ts: Date.now() }, ...s.killFeed].slice(0, 5),
    }));
  },

  triggerHitMarker: (damage, eliminated) => {
    playHitMarker(eliminated);
    set((s) => ({
      hitMarkerTimer: eliminated ? 0.36 : 0.2,
      hitMarkerElim: eliminated,
      damageDealt: s.damageDealt + Math.round(damage),
      eliminations: s.eliminations + (eliminated ? 1 : 0),
    }));
  },

  receiveDamageFeedback: (hpDamage, armorDamage, attackerX, attackerZ) => {
    playDamageImpact(armorDamage > 0 && hpDamage <= armorDamage);
    let sourceYaw: number | null = null;
    if (typeof attackerX === "number" && typeof attackerZ === "number") {
      sourceYaw = Math.atan2(attackerX - playerRuntime.x, attackerZ - playerRuntime.z);
    }
    set((s) => ({
      damageFlash: Math.min(1, Math.max(s.damageFlash, hpDamage > 0 ? 0.85 : 0.35)),
      damageArmorFlash: armorDamage > 0 ? 0.9 : s.damageArmorFlash,
      damageSourceYaw: sourceYaw ?? s.damageSourceYaw,
    }));
  },

  applyLocalPlayerDamage: (rawDamage, attackerName, weaponLabel, ignoreArmor, attackerX, attackerZ) => {
    const s = get();
    if (s.matchPhase !== "active") return;
    const invRes = useInventory.getState().applyLocalDamage(rawDamage, ignoreArmor);
    s.receiveDamageFeedback(invRes.hpDamage, invRes.armorDamage, attackerX, attackerZ);

    if (invRes.eliminated) {
      const myName = useAuth.getState().profile?.username ?? "YOU";
      s.pushKillFeed(attackerName, myName, weaponLabel, ignoreArmor);
      s.finishMatch(false, s.aliveCount);
    }
  },

  finishMatch: (won, finalPlacement) => {
    const s = get();
    if (s.matchPhase !== "active") return;
    const placement = won ? 1 : Math.max(2, finalPlacement ?? s.aliveCount);
    const survivalBonus = Math.min(500, Math.round(s.matchDurationSec * 2.2));
    const elimBonus = s.eliminations * 120;
    const winBonus = won ? 600 : Math.max(50, Math.round((s.totalCombatants - placement) * 25));
    const xpEarned = Math.min(2400, survivalBonus + elimBonus + winBonus);
    const goldEarned = Math.round(xpEarned * 0.45);

    if (won) playVictoryFanfare();

    set({
      matchPhase: won ? "victory" : "eliminated",
      placement,
      xpEarned,
      goldEarned,
      statsRecorded: true,
    });

    if (!s.statsRecorded) {
      void useAuth.getState().recordMatchStats({
        won,
        eliminations: s.eliminations,
        xpEarned,
      });
    }
  },

  respawnLocalPractice: () => {
    const inv = useInventory.getState();
    inv.applyServerState({
      ...inv.inventory,
      health: 100,
      armor: Math.max(50, inv.inventory.armor),
    });
    set({
      matchPhase: "active",
      spectatingId: null,
      damageFlash: 0,
      damageArmorFlash: 0,
    });
  },

  tickBattleHud: (dt, isMultiplayer) => {
    const s = get();

    // Decay HUD hit / damage flashes
    const nextFlash = Math.max(0, s.damageFlash - dt * 2.2);
    const nextArmorFlash = Math.max(0, s.damageArmorFlash - dt * 2.4);
    const nextHit = Math.max(0, s.hitMarkerTimer - dt);

    if (s.matchPhase !== "active") {
      if (nextFlash !== s.damageFlash || nextArmorFlash !== s.damageArmorFlash || nextHit !== s.hitMarkerTimer) {
        set({ damageFlash: nextFlash, damageArmorFlash: nextArmorFlash, hitMarkerTimer: nextHit });
      }
      return;
    }

    if (isMultiplayer) {
      const outside = isOutsideSafeZone(playerRuntime.x, playerRuntime.z, s.safeZone);
      const dist = distanceOutsideSafeZone(playerRuntime.x, playerRuntime.z, s.safeZone);
      set({
        damageFlash: nextFlash,
        damageArmorFlash: nextArmorFlash,
        hitMarkerTimer: nextHit,
        outsideZone: outside,
        distanceToSafe: dist,
      });
      return;
    }

    // Solo / AI battle match progression
    const nextZone = advanceSafeZone(s.safeZone, dt);
    const outside = isOutsideSafeZone(playerRuntime.x, playerRuntime.z, nextZone);
    const dist = distanceOutsideSafeZone(playerRuntime.x, playerRuntime.z, nextZone);

    if (outside) {
      zoneDmgAccum += nextZone.damagePerSec * dt;
      if (zoneDmgAccum >= 1) {
        const whole = Math.floor(zoneDmgAccum);
        zoneDmgAccum -= whole;
        s.applyLocalPlayerDamage(whole, "SAFE ZONE", "ENERGY STORM", true);
      }
    } else {
      zoneDmgAccum = 0;
    }

    set({
      safeZone: nextZone,
      matchDurationSec: s.matchDurationSec + dt,
      outsideZone: outside,
      distanceToSafe: dist,
      zoneBanner: nextZone.announcement ?? (s.matchDurationSec > 4 ? null : s.zoneBanner),
      damageFlash: nextFlash,
      damageArmorFlash: nextArmorFlash,
      hitMarkerTimer: nextHit,
    });
  },
}));
