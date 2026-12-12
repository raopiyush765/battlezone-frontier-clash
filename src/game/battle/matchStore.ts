import { create } from "zustand";

import { playDamageImpact, playDefeatSting, playHitMarker, playVictoryFanfare } from "../audio";
import { useAuth } from "../auth/authStore";
import type { GameMode } from "../data";
import { playerRuntime } from "../map/playerState";
import { useMissions } from "../progression/missionsStore";
import { useProgression } from "../progression/progressionStore";
import { getVehiclesIterable } from "../vehicles/vehicleStore";
import { useInventory } from "../weapons/inventoryStore";
import { getAiCombatantsIterable } from "./aiOpponents";
import {
  recordReplayElimination,
  recordReplaySnapshot,
  startReplayRecording,
  useReplayStore,
} from "./replaySystem";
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
  distanceTravelled: number;
  driveDistance: number;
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
  addTravelDistance: (meters: number, inVehicle: boolean) => void;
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
let lastPosX = 0;
let lastPosZ = 0;
let posInitialized = false;

export const useMatch = create<MatchStoreState>()((set, get) => ({
  matchPhase: "active",
  matchMode: "solo",
  matchDurationSec: 0,
  aliveCount: 16,
  totalCombatants: 16,
  eliminations: 0,
  damageDealt: 0,
  distanceTravelled: 0,
  driveDistance: 0,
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
    posInitialized = false;
    startReplayRecording(mode);
    useMissions.getState().recordMetric("matchesPlayed", 1);
    set({
      matchPhase: "active",
      matchMode: mode,
      matchDurationSec: 0,
      aliveCount: totalCombatants,
      totalCombatants,
      eliminations: 0,
      damageDealt: 0,
      distanceTravelled: 0,
      driveDistance: 0,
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
    posInitialized = false;
    startReplayRecording(mode);
    useMissions.getState().recordMetric("matchesPlayed", 1);
    useMissions.getState().recordMetric("friendMatches", 1);
    set({
      matchPhase: "active",
      matchMode: mode,
      matchDurationSec: 0,
      aliveCount: Math.max(1, totalPlayers),
      totalCombatants: Math.max(1, totalPlayers),
      eliminations: 0,
      damageDealt: 0,
      distanceTravelled: 0,
      driveDistance: 0,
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

  addTravelDistance: (meters, inVehicle) => {
    if (!Number.isFinite(meters) || meters <= 0 || meters > 60) return;
    set((s) => ({
      distanceTravelled: s.distanceTravelled + meters,
      driveDistance: s.driveDistance + (inVehicle ? meters : 0),
    }));
  },

  pushKillFeed: (killer, victim, weapon, isZone = false) => {
    const id = `kf-${killSeq++}`;
    recordReplayElimination(get().matchDurationSec, killer, victim, weapon);
    set((s) => ({
      killFeed: [{ id, killer, victim, weapon, isZone, ts: Date.now() }, ...s.killFeed].slice(0, 6),
    }));
  },

  triggerHitMarker: (damage, eliminated) => {
    playHitMarker(eliminated);
    const rounded = Math.round(damage);
    if (rounded > 0) useMissions.getState().recordMetric("damageDealt", rounded);
    if (eliminated) useMissions.getState().recordMetric("eliminations", 1);
    set((s) => ({
      hitMarkerTimer: eliminated ? 0.36 : 0.2,
      hitMarkerElim: eliminated,
      damageDealt: s.damageDealt + rounded,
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
    else playDefeatSting();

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
      useProgression.getState().recordMatchProgression({
        mode: s.matchMode,
        won,
        eliminations: s.eliminations,
        distanceMeters: s.distanceTravelled,
        xpEarned,
        coinsEarned: goldEarned,
      });
      const missions = useMissions.getState();
      missions.recordMetric("matchesCompleted", 1);
      if (won) missions.recordMetric("wins", 1);
      if (s.distanceTravelled > 1) missions.recordMetric("distanceMeters", Math.round(s.distanceTravelled));
      if (s.driveDistance > 1) missions.recordMetric("driveMeters", Math.round(s.driveDistance));
      missions.setLevelMetric(useProgression.getState().level);

      useReplayStore.getState().finalizeRecording({
        mode: s.matchMode,
        durationSec: s.matchDurationSec,
        won,
        placement,
        totalCombatants: s.totalCombatants,
        eliminations: s.eliminations,
        damageDealt: s.damageDealt,
        distanceMeters: s.distanceTravelled,
        xpEarned,
        coinsEarned: goldEarned,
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
    posInitialized = false;
    set({
      matchPhase: "active",
      spectatingId: null,
      damageFlash: 0,
      damageArmorFlash: 0,
      statsRecorded: false,
    });
  },

  tickBattleHud: (dt, isMultiplayer) => {
    const s = get();
    const now = Date.now();

    // Auto-expire old kill feed messages after 7 seconds
    const freshFeed = s.killFeed.filter((k) => now - k.ts < 7000);
    const feedChanged = freshFeed.length !== s.killFeed.length;

    const nextFlash = Math.max(0, s.damageFlash - dt * 2.2);
    const nextArmorFlash = Math.max(0, s.damageArmorFlash - dt * 2.4);
    const nextHit = Math.max(0, s.hitMarkerTimer - dt);

    if (s.matchPhase !== "active") {
      if (
        feedChanged ||
        nextFlash !== s.damageFlash ||
        nextArmorFlash !== s.damageArmorFlash ||
        nextHit !== s.hitMarkerTimer
      ) {
        set({
          ...(feedChanged ? { killFeed: freshFeed } : {}),
          damageFlash: nextFlash,
          damageArmorFlash: nextArmorFlash,
          hitMarkerTimer: nextHit,
        });
      }
      return;
    }

    // Track distance travelled + vehicle mileage smoothly
    let stepDist = 0;
    if (posInitialized) {
      stepDist = Math.hypot(playerRuntime.x - lastPosX, playerRuntime.z - lastPosZ);
      if (stepDist > 30) stepDist = 0; // Ignore spawn teleport
    }
    lastPosX = playerRuntime.x;
    lastPosZ = playerRuntime.z;
    posInitialized = true;

    // Sample compact replay snapshot every 1.5s
    const myName = useAuth.getState().profile?.username ?? "YOU";
    const actors = [
      {
        id: "local",
        name: myName,
        x: Math.round(playerRuntime.x),
        z: Math.round(playerRuntime.z),
        isLocal: true,
        alive: true,
      },
      ...Array.from(getAiCombatantsIterable(), (a) => ({
        id: a.id,
        name: a.name,
        x: Math.round(a.x),
        z: Math.round(a.z),
        isLocal: false,
        alive: a.alive,
      })),
    ];
    const vehicles = Array.from(getVehiclesIterable(), (v) => ({
      id: v.id,
      x: Math.round(v.x),
      z: Math.round(v.z),
      occupied: v.driverId !== null,
    }));
    recordReplaySnapshot(
      s.matchDurationSec,
      s.safeZone.currentX,
      s.safeZone.currentZ,
      s.safeZone.currentRadius,
      actors,
      vehicles,
    );

    if (isMultiplayer) {
      const outside = isOutsideSafeZone(playerRuntime.x, playerRuntime.z, s.safeZone);
      const dist = distanceOutsideSafeZone(playerRuntime.x, playerRuntime.z, s.safeZone);
      set({
        ...(feedChanged ? { killFeed: freshFeed } : {}),
        distanceTravelled: s.distanceTravelled + stepDist,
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
      ...(feedChanged ? { killFeed: freshFeed } : {}),
      safeZone: nextZone,
      matchDurationSec: s.matchDurationSec + dt,
      distanceTravelled: s.distanceTravelled + stepDist,
      outsideZone: outside,
      distanceToSafe: dist,
      zoneBanner: nextZone.announcement ?? (s.matchDurationSec > 4 ? null : s.zoneBanner),
      damageFlash: nextFlash,
      damageArmorFlash: nextArmorFlash,
      hitMarkerTimer: nextHit,
    });
  },
}));
