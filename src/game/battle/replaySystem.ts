import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { useAuth } from "../auth/authStore";
import { db } from "../auth/firebase";
import type { GameMode } from "../data";

export type ReplayActorSnap = {
  id: string;
  name: string;
  x: number;
  z: number;
  isLocal: boolean;
  alive: boolean;
};

export type ReplayVehicleSnap = {
  id: string;
  x: number;
  z: number;
  occupied: boolean;
};

export type ReplayElimEvent = {
  t: number;
  killer: string;
  victim: string;
  weapon: string;
};

export type ReplayFrame = {
  t: number;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  actors: ReplayActorSnap[];
  vehicles: ReplayVehicleSnap[];
};

export type MatchReplayRecord = {
  id: string;
  mode: GameMode;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  won: boolean;
  placement: number;
  totalCombatants: number;
  eliminations: number;
  damageDealt: number;
  distanceMeters: number;
  xpEarned: number;
  coinsEarned: number;
  frames: ReplayFrame[];
  eliminationsLog: ReplayElimEvent[];
};

const MAX_FRAMES_PER_REPLAY = 120;
const MAX_HISTORY_RECORDS = 15;

let activeRecording: {
  id: string;
  mode: GameMode;
  startedAt: number;
  frames: ReplayFrame[];
  eliminationsLog: ReplayElimEvent[];
  lastSampleSec: number;
} | null = null;

/** Samples the nearest recorded replay frame at a given playback timestamp (pure, unit-testable). */
export function sampleReplayFrame(record: MatchReplayRecord, timeSec: number): ReplayFrame | null {
  if (record.frames.length === 0) return null;
  const clamped = Math.max(0, Math.min(record.durationSec, timeSec));
  let chosen = record.frames[0] ?? null;
  for (const f of record.frames) {
    if (f.t <= clamped) chosen = f;
    else break;
  }
  return chosen;
}

export function startReplayRecording(mode: GameMode) {
  activeRecording = {
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode,
    startedAt: Date.now(),
    frames: [],
    eliminationsLog: [],
    lastSampleSec: -10,
  };
}

export function recordReplaySnapshot(
  tSec: number,
  zoneX: number,
  zoneZ: number,
  zoneRadius: number,
  actors: ReplayActorSnap[],
  vehicles: ReplayVehicleSnap[],
) {
  if (!activeRecording) return;
  if (tSec - activeRecording.lastSampleSec < 1.5) return;
  if (activeRecording.frames.length >= MAX_FRAMES_PER_REPLAY) return;
  activeRecording.lastSampleSec = tSec;
  activeRecording.frames.push({
    t: Number(tSec.toFixed(1)),
    zoneX: Math.round(zoneX),
    zoneZ: Math.round(zoneZ),
    zoneRadius: Math.round(zoneRadius),
    actors: actors.slice(0, 18),
    vehicles: vehicles.slice(0, 14),
  });
}

export function recordReplayElimination(tSec: number, killer: string, victim: string, weapon: string) {
  if (!activeRecording) return;
  activeRecording.eliminationsLog.push({
    t: Number(tSec.toFixed(1)),
    killer: killer.slice(0, 24),
    victim: victim.slice(0, 24),
    weapon: weapon.slice(0, 24),
  });
}

type ReplayStoreState = {
  history: MatchReplayRecord[];
  activeReplayId: string | null;
  finalizeRecording: (summary: {
    mode: GameMode;
    durationSec: number;
    won: boolean;
    placement: number;
    totalCombatants: number;
    eliminations: number;
    damageDealt: number;
    distanceMeters: number;
    xpEarned: number;
    coinsEarned: number;
  }) => string;
  openReplay: (id: string | null) => void;
};

export const useReplayStore = create<ReplayStoreState>()(
  persist(
    (set, get) => ({
      history: [],
      activeReplayId: null,

      finalizeRecording: (summary) => {
        const rec = activeRecording;
        const id = rec?.id ?? `m-${Date.now()}`;
        const record: MatchReplayRecord = {
          id,
          mode: summary.mode,
          startedAt: rec?.startedAt ?? Date.now() - Math.round(summary.durationSec * 1000),
          endedAt: Date.now(),
          durationSec: Math.max(1, Math.round(summary.durationSec)),
          won: summary.won,
          placement: summary.placement,
          totalCombatants: summary.totalCombatants,
          eliminations: summary.eliminations,
          damageDealt: summary.damageDealt,
          distanceMeters: Math.round(summary.distanceMeters),
          xpEarned: summary.xpEarned,
          coinsEarned: summary.coinsEarned,
          frames: rec?.frames ?? [],
          eliminationsLog: rec?.eliminationsLog ?? [],
        };
        activeRecording = null;

        set({
          history: [record, ...get().history].slice(0, MAX_HISTORY_RECORDS),
          activeReplayId: id,
        });

        // Save compact match history metadata to Firestore for signed-in users
        const auth = useAuth.getState();
        const uid = auth.profile?.uid;
        if (db && uid && !auth.profile?.isGuest) {
          const docRef = doc(db, "players", uid, "matchHistory", id);
          void setDoc(docRef, {
            uid,
            matchId: id,
            mode: record.mode,
            won: record.won,
            placement: record.placement,
            totalCombatants: record.totalCombatants,
            durationSec: record.durationSec,
            eliminations: record.eliminations,
            damageDealt: record.damageDealt,
            distanceMeters: record.distanceMeters,
            xpEarned: record.xpEarned,
            coinsEarned: record.coinsEarned,
            frameCount: record.frames.length,
            createdAt: serverTimestamp(),
          }).catch(() => {
            // Keep local match history if offline
          });
        }

        return id;
      },

      openReplay: (activeReplayId) => set({ activeReplayId }),
    }),
    {
      name: "battlezone-replays",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        history: s.history.slice(0, 10),
      }),
    },
  ),
);
