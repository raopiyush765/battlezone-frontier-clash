import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { useAuth } from "../auth/authStore";
import { db } from "../auth/firebase";
import {
  ACHIEVEMENTS,
  BATTLE_PASS_MAX_LEVEL,
  BATTLE_PASS_PREMIUM_GEM_COST,
  BATTLE_PASS_TRACK,
  BATTLE_PASS_XP_PER_LEVEL,
  DAILY_MISSIONS,
  EVENT_MISSIONS,
  WEEKLY_MISSIONS,
  getUtcDayKey,
  getUtcWeekKey,
  type MissionMetric,
} from "./missionsData";
import { useProgression } from "./progressionStore";

type MetricCounters = Record<MissionMetric, number>;

const EMPTY_COUNTERS: MetricCounters = {
  matchesPlayed: 0,
  matchesCompleted: 0,
  wins: 0,
  eliminations: 0,
  damageDealt: 0,
  distanceMeters: 0,
  driveMeters: 0,
  locationsVisited: 0,
  itemsCollected: 0,
  friendMatches: 0,
  levelReached: 1,
};

type MissionsState = {
  dayKey: string;
  weekKey: string;
  dailyProgress: MetricCounters;
  weeklyProgress: MetricCounters;
  lifetimeProgress: MetricCounters;
  battlePassXp: number;
  premiumPassUnlocked: boolean;
  claimedKeys: string[];
  toast: { title: string; subtitle: string } | null;
  loadedUid: string | null;

  ensureResetPeriods: (serverTimeMs?: number) => void;
  recordMetric: (metric: MissionMetric, delta: number) => void;
  setLevelMetric: (level: number) => void;
  claimMission: (missionId: string) => { ok: boolean; error?: string };
  claimWeeklyBonus: () => { ok: boolean; error?: string };
  claimAchievement: (achievementId: string) => { ok: boolean; error?: string };
  unlockPremiumPass: () => { ok: boolean; error?: string };
  claimBattlePassLevel: (level: number, track: "free" | "premium") => { ok: boolean; error?: string };
  getUnclaimedCount: () => number;
  dismissToast: () => void;
  loadFromCloud: (uid: string) => Promise<void>;
};

function syncMissionsCloud(uid: string | undefined, s: MissionsState) {
  if (!uid || !db) return;
  const profile = useAuth.getState().profile;
  if (!profile || profile.uid !== uid || profile.isGuest) return;
  const ref = doc(db, "players", uid, "missions", "state");
  void setDoc(
    ref,
    {
      uid,
      dayKey: s.dayKey,
      weekKey: s.weekKey,
      dailyProgress: s.dailyProgress,
      weeklyProgress: s.weeklyProgress,
      lifetimeProgress: s.lifetimeProgress,
      battlePassXp: s.battlePassXp,
      premiumPassUnlocked: s.premiumPassUnlocked,
      claimedKeys: s.claimedKeys.slice(-150),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {
    // Offline fallback stays persisted locally
  });
}

export function getBattlePassLevel(xp: number): number {
  return Math.max(1, Math.min(BATTLE_PASS_MAX_LEVEL, Math.floor(Math.max(0, xp) / BATTLE_PASS_XP_PER_LEVEL) + 1));
}

export const useMissions = create<MissionsState>()(
  persist(
    (set, get) => ({
      dayKey: getUtcDayKey(),
      weekKey: getUtcWeekKey(),
      dailyProgress: { ...EMPTY_COUNTERS },
      weeklyProgress: { ...EMPTY_COUNTERS },
      lifetimeProgress: { ...EMPTY_COUNTERS },
      battlePassXp: 0,
      premiumPassUnlocked: false,
      claimedKeys: [],
      toast: null,
      loadedUid: null,

      ensureResetPeriods: (serverTimeMs) => {
        const nowDay = getUtcDayKey(serverTimeMs);
        const nowWeek = getUtcWeekKey(serverTimeMs);
        const s = get();
        if (s.dayKey === nowDay && s.weekKey === nowWeek) return;
        set({
          dayKey: nowDay,
          weekKey: nowWeek,
          dailyProgress: s.dayKey !== nowDay ? { ...EMPTY_COUNTERS } : s.dailyProgress,
          weeklyProgress: s.weekKey !== nowWeek ? { ...EMPTY_COUNTERS } : s.weeklyProgress,
        });
      },

      recordMetric: (metric, delta) => {
        if (!Number.isFinite(delta) || delta <= 0) return;
        get().ensureResetPeriods();
        const s = get();
        const nextDaily = { ...s.dailyProgress, [metric]: (s.dailyProgress[metric] ?? 0) + delta };
        const nextWeekly = { ...s.weeklyProgress, [metric]: (s.weeklyProgress[metric] ?? 0) + delta };
        const nextLifetime = { ...s.lifetimeProgress, [metric]: (s.lifetimeProgress[metric] ?? 0) + delta };

        // Detect freshly unlocked achievement for live toast feedback
        let nextToast = s.toast;
        for (const ach of ACHIEVEMENTS) {
          if (ach.metric !== metric) continue;
          const prevVal = s.lifetimeProgress[metric] ?? 0;
          const curVal = nextLifetime[metric] ?? 0;
          if (prevVal < ach.target && curVal >= ach.target) {
            nextToast = { title: `ACHIEVEMENT UNLOCKED`, subtitle: `${ach.name} — Claim in Rewards!` };
            break;
          }
        }

        // Award small Battle Pass XP on match/elim/loot progress
        const bpBonus =
          metric === "wins"
            ? 250
            : metric === "matchesCompleted"
              ? 140
              : metric === "eliminations"
                ? 45 * delta
                : 0;

        set({
          dailyProgress: nextDaily,
          weeklyProgress: nextWeekly,
          lifetimeProgress: nextLifetime,
          battlePassXp: Math.min(BATTLE_PASS_MAX_LEVEL * BATTLE_PASS_XP_PER_LEVEL, s.battlePassXp + bpBonus),
          toast: nextToast,
        });
        syncMissionsCloud(useAuth.getState().profile?.uid, get());
      },

      setLevelMetric: (level) => {
        const s = get();
        if (level <= (s.lifetimeProgress.levelReached ?? 1)) return;
        set({
          lifetimeProgress: { ...s.lifetimeProgress, levelReached: level },
        });
        syncMissionsCloud(useAuth.getState().profile?.uid, get());
      },

      claimMission: (missionId) => {
        get().ensureResetPeriods();
        const s = get();
        const all = [...DAILY_MISSIONS, ...WEEKLY_MISSIONS, ...EVENT_MISSIONS];
        const m = all.find((x) => x.id === missionId);
        if (!m) return { ok: false, error: "Mission not found." };

        const periodKey =
          m.scope === "daily" ? `${m.id}:${s.dayKey}` : m.scope === "weekly" ? `${m.id}:${s.weekKey}` : m.id;
        if (s.claimedKeys.includes(periodKey)) {
          return { ok: false, error: "Reward already claimed." };
        }
        const sourceMap =
          m.scope === "daily"
            ? s.dailyProgress
            : m.scope === "weekly"
              ? s.weeklyProgress
              : s.lifetimeProgress;
        if ((sourceMap[m.metric] ?? 0) < m.target) {
          return { ok: false, error: "Mission not yet complete." };
        }

        const prog = useProgression.getState();
        prog.grantCurrencyAndXp({
          source: `Mission: ${m.title}`,
          coins: m.rewardCoins,
          gems: m.rewardGems ?? 0,
          xp: m.rewardXp,
        });
        if (m.rewardCosmeticId) {
          prog.unlockCosmeticReward(m.rewardCosmeticId, `Event Mission: ${m.title}`);
        }

        set({
          claimedKeys: [...s.claimedKeys, periodKey],
          battlePassXp: Math.min(
            BATTLE_PASS_MAX_LEVEL * BATTLE_PASS_XP_PER_LEVEL,
            s.battlePassXp + m.rewardXp,
          ),
          toast: { title: "REWARD CLAIMED", subtitle: `${m.title} (+${m.rewardCoins} Coins, +${m.rewardXp} XP)` },
        });
        syncMissionsCloud(useAuth.getState().profile?.uid, get());
        return { ok: true };
      },

      claimWeeklyBonus: () => {
        get().ensureResetPeriods();
        const s = get();
        const key = `weekly-bonus:${s.weekKey}`;
        if (s.claimedKeys.includes(key)) return { ok: false, error: "Weekly bonus already claimed." };
        const completedCount = WEEKLY_MISSIONS.filter((m) => (s.weeklyProgress[m.metric] ?? 0) >= m.target).length;
        if (completedCount < 3) return { ok: false, error: "Complete at least 3 weekly missions first." };

        useProgression.getState().grantCurrencyAndXp({
          source: "Weekly Completion Bonus",
          coins: 1000,
          gems: 40,
          xp: 900,
        });
        set({
          claimedKeys: [...s.claimedKeys, key],
          battlePassXp: Math.min(BATTLE_PASS_MAX_LEVEL * BATTLE_PASS_XP_PER_LEVEL, s.battlePassXp + 600),
          toast: { title: "WEEKLY BONUS CLAIMED", subtitle: "+1,000 Coins, +40 Gems & +900 XP" },
        });
        syncMissionsCloud(useAuth.getState().profile?.uid, get());
        return { ok: true };
      },

      claimAchievement: (achievementId) => {
        const s = get();
        const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
        if (!ach) return { ok: false, error: "Achievement not found." };
        const key = `ach:${ach.id}`;
        if (s.claimedKeys.includes(key)) return { ok: false, error: "Already claimed." };
        if ((s.lifetimeProgress[ach.metric] ?? 0) < ach.target) {
          return { ok: false, error: "Achievement locked." };
        }
        useProgression.getState().grantCurrencyAndXp({
          source: `Achievement: ${ach.name}`,
          coins: ach.rewardCoins,
          gems: ach.rewardGems,
          xp: ach.rewardXp,
        });
        set({
          claimedKeys: [...s.claimedKeys, key],
          toast: { title: "ACHIEVEMENT CLAIMED", subtitle: `${ach.name} (+${ach.rewardGems} Gems)` },
        });
        syncMissionsCloud(useAuth.getState().profile?.uid, get());
        return { ok: true };
      },

      unlockPremiumPass: () => {
        const s = get();
        if (s.premiumPassUnlocked) return { ok: false, error: "Premium Demo Track already active." };
        const prog = useProgression.getState();
        if (prog.battleGems < BATTLE_PASS_PREMIUM_GEM_COST) {
          return { ok: false, error: `Requires ${BATTLE_PASS_PREMIUM_GEM_COST} Battle Gems (in-game currency).` };
        }
        prog.grantCurrencyAndXp({
          source: "Battle Pass Premium Track (Demo Gems)",
          gems: -BATTLE_PASS_PREMIUM_GEM_COST,
        });
        set({
          premiumPassUnlocked: true,
          toast: { title: "PREMIUM PASS UNLOCKED", subtitle: "All 30 Season 1 premium rewards enabled!" },
        });
        syncMissionsCloud(useAuth.getState().profile?.uid, get());
        return { ok: true };
      },

      claimBattlePassLevel: (level, track) => {
        const s = get();
        const curLevel = getBattlePassLevel(s.battlePassXp);
        if (level > curLevel) return { ok: false, error: `Reach Battle Pass level ${level} first.` };
        if (track === "premium" && !s.premiumPassUnlocked) {
          return { ok: false, error: "Unlock the Premium Track with demo Battle Gems first." };
        }
        const key = `bp:${level}:${track}`;
        if (s.claimedKeys.includes(key)) return { ok: false, error: "Already claimed." };
        const tier = BATTLE_PASS_TRACK.find((r) => r.level === level);
        if (!tier) return { ok: false, error: "Tier not found." };

        const prog = useProgression.getState();
        if (track === "free") {
          prog.grantCurrencyAndXp({
            source: `Battle Pass Lv.${level} (Free)`,
            coins: tier.freeCoins ?? 0,
            gems: tier.freeGems ?? 0,
            ...(tier.freeCosmeticId ? { itemName: tier.freeLabel } : {}),
          });
          if (tier.freeCosmeticId) {
            prog.unlockCosmeticReward(tier.freeCosmeticId, `Battle Pass Lv.${level}`);
          }
        } else {
          prog.grantCurrencyAndXp({
            source: `Battle Pass Lv.${level} (Premium)`,
            coins: tier.premiumCoins ?? 0,
            gems: tier.premiumGems ?? 0,
            ...(tier.premiumCosmeticId ? { itemName: tier.premiumLabel } : {}),
          });
          if (tier.premiumCosmeticId) {
            prog.unlockCosmeticReward(tier.premiumCosmeticId, `Battle Pass Lv.${level} Premium`);
          }
        }

        set({
          claimedKeys: [...s.claimedKeys, key],
          toast: { title: `BATTLE PASS LV.${level}`, subtitle: track === "free" ? tier.freeLabel : tier.premiumLabel },
        });
        syncMissionsCloud(useAuth.getState().profile?.uid, get());
        return { ok: true };
      },

      getUnclaimedCount: () => {
        const s = get();
        let count = 0;
        for (const m of DAILY_MISSIONS) {
          if ((s.dailyProgress[m.metric] ?? 0) >= m.target && !s.claimedKeys.includes(`${m.id}:${s.dayKey}`)) {
            count++;
          }
        }
        for (const m of WEEKLY_MISSIONS) {
          if ((s.weeklyProgress[m.metric] ?? 0) >= m.target && !s.claimedKeys.includes(`${m.id}:${s.weekKey}`)) {
            count++;
          }
        }
        for (const m of EVENT_MISSIONS) {
          if ((s.lifetimeProgress[m.metric] ?? 0) >= m.target && !s.claimedKeys.includes(m.id)) {
            count++;
          }
        }
        for (const a of ACHIEVEMENTS) {
          if ((s.lifetimeProgress[a.metric] ?? 0) >= a.target && !s.claimedKeys.includes(`ach:${a.id}`)) {
            count++;
          }
        }
        const bpLevel = getBattlePassLevel(s.battlePassXp);
        for (let lv = 1; lv <= bpLevel; lv++) {
          if (!s.claimedKeys.includes(`bp:${lv}:free`)) count++;
          if (s.premiumPassUnlocked && !s.claimedKeys.includes(`bp:${lv}:premium`)) count++;
        }
        return count;
      },

      dismissToast: () => set({ toast: null }),

      loadFromCloud: async (uid) => {
        if (!uid || !db || get().loadedUid === uid) return;
        try {
          const ref = doc(db, "players", uid, "missions", "state");
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            set({ loadedUid: uid });
            syncMissionsCloud(uid, get());
            return;
          }
          const d = snap.data();
          const claimed = Array.isArray(d["claimedKeys"])
            ? d["claimedKeys"].filter((k): k is string => typeof k === "string")
            : get().claimedKeys;
          set({
            battlePassXp: typeof d["battlePassXp"] === "number" ? d["battlePassXp"] : get().battlePassXp,
            premiumPassUnlocked:
              typeof d["premiumPassUnlocked"] === "boolean"
                ? d["premiumPassUnlocked"]
                : get().premiumPassUnlocked,
            claimedKeys: Array.from(new Set([...get().claimedKeys, ...claimed])),
            loadedUid: uid,
          });
          get().ensureResetPeriods();
        } catch {
          set({ loadedUid: uid });
        }
      },
    }),
    {
      name: "battlezone-missions",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        dayKey: s.dayKey,
        weekKey: s.weekKey,
        dailyProgress: s.dailyProgress,
        weeklyProgress: s.weeklyProgress,
        lifetimeProgress: s.lifetimeProgress,
        battlePassXp: s.battlePassXp,
        premiumPassUnlocked: s.premiumPassUnlocked,
        claimedKeys: s.claimedKeys,
      }),
    },
  ),
);
