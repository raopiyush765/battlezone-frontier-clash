import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { playRewardChime } from "../audio";
import { useAuth } from "../auth/authStore";
import { db } from "../auth/firebase";
import type { GameMode } from "../data";
import {
  DEFAULT_LOADOUT,
  MAX_PLAYER_LEVEL,
  getCosmeticById,
  levelFromXp,
  type CosmeticLoadout,
  type CosmeticSlot,
} from "./cosmeticsCatalog";

export type RewardLogEntry = {
  id: string;
  source: string;
  coins: number;
  gems: number;
  xp: number;
  itemName?: string;
  ts: number;
};

type ProgressionState = {
  battleCoins: number;
  battleGems: number;
  xp: number;
  level: number;
  unlockedIds: string[];
  loadout: CosmeticLoadout;
  favoriteMode: GameMode;
  totalDistanceMeters: number;
  rewardHistory: RewardLogEntry[];
  levelUpNotice: { level: number; bonusCoins: number } | null;
  loadedUid: string | null;

  equipCosmetic: (itemId: string) => void;
  unequipSlot: (slot: CosmeticSlot) => void;
  setArmorTint: (hex: string | null) => void;
  setAccentTint: (hex: string | null) => void;
  purchaseCosmetic: (itemId: string) => { ok: boolean; error?: string };
  unlockCosmeticReward: (itemId: string, source: string) => void;
  grantCurrencyAndXp: (opts: {
    source: string;
    coins?: number;
    gems?: number;
    xp?: number;
    itemName?: string;
  }) => void;
  recordMatchProgression: (opts: {
    mode: GameMode;
    won: boolean;
    eliminations: number;
    distanceMeters: number;
    xpEarned: number;
    coinsEarned: number;
  }) => void;
  dismissLevelUp: () => void;
  loadFromCloud: (uid: string) => Promise<void>;
  saveToCloud: (uid: string) => Promise<void>;
};

const STARTER_UNLOCKS = ["outfit-ranger-std", "gloves-tactical", "boots-field"];

function persistCloudProgression(uid: string | undefined, state: ProgressionState) {
  if (!uid || !db) return;
  const profile = useAuth.getState().profile;
  if (!profile || profile.uid !== uid || profile.isGuest) return;
  const ref = doc(db, "players", uid, "progression", "state");
  void setDoc(
    ref,
    {
      uid,
      battleCoins: state.battleCoins,
      battleGems: state.battleGems,
      xp: state.xp,
      level: state.level,
      unlockedIds: state.unlockedIds.slice(0, 80),
      loadout: state.loadout,
      favoriteMode: state.favoriteMode,
      totalDistanceMeters: Math.round(state.totalDistanceMeters),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {
    // Local persistence keeps progress intact even if offline
  });
}

export const useProgression = create<ProgressionState>()(
  persist(
    (set, get) => ({
      battleCoins: 1200,
      battleGems: 150,
      xp: 0,
      level: 1,
      unlockedIds: [...STARTER_UNLOCKS],
      loadout: { ...DEFAULT_LOADOUT },
      favoriteMode: "solo",
      totalDistanceMeters: 0,
      rewardHistory: [
        {
          id: "welcome-bonus",
          source: "Welcome Drop Package",
          coins: 1200,
          gems: 150,
          xp: 0,
          ts: Date.now(),
        },
      ],
      levelUpNotice: null,
      loadedUid: null,

      equipCosmetic: (itemId) => {
        const item = getCosmeticById(itemId);
        if (!item) return;
        const s = get();
        if (!s.unlockedIds.includes(itemId)) return;
        const nextLoadout: CosmeticLoadout = { ...s.loadout, [item.slot]: item.id };
        set({ loadout: nextLoadout });
        persistCloudProgression(useAuth.getState().profile?.uid, get());
      },

      unequipSlot: (slot) => {
        const s = get();
        const nextLoadout: CosmeticLoadout = { ...s.loadout, [slot]: null };
        set({ loadout: nextLoadout });
        persistCloudProgression(useAuth.getState().profile?.uid, get());
      },

      setArmorTint: (armorTint) => {
        set((s) => ({ loadout: { ...s.loadout, armorTint } }));
        persistCloudProgression(useAuth.getState().profile?.uid, get());
      },

      setAccentTint: (accentTint) => {
        set((s) => ({ loadout: { ...s.loadout, accentTint } }));
        persistCloudProgression(useAuth.getState().profile?.uid, get());
      },

      purchaseCosmetic: (itemId) => {
        const item = getCosmeticById(itemId);
        if (!item) return { ok: false, error: "Item not found." };
        const s = get();
        if (s.unlockedIds.includes(itemId)) {
          return { ok: false, error: "Item already owned." };
        }
        if (item.priceCoins > 0 && s.battleCoins < item.priceCoins) {
          return { ok: false, error: "Not enough Battle Coins." };
        }
        if (item.priceGems > 0 && s.battleGems < item.priceGems) {
          return { ok: false, error: "Not enough Battle Gems." };
        }
        playRewardChime();
        const entry: RewardLogEntry = {
          id: `buy-${Date.now()}-${item.id}`,
          source: `Purchased ${item.name}`,
          coins: -item.priceCoins,
          gems: -item.priceGems,
          xp: 0,
          itemName: item.name,
          ts: Date.now(),
        };
        set({
          battleCoins: s.battleCoins - item.priceCoins,
          battleGems: s.battleGems - item.priceGems,
          unlockedIds: [...s.unlockedIds, item.id],
          loadout: { ...s.loadout, [item.slot]: item.id },
          rewardHistory: [entry, ...s.rewardHistory].slice(0, 30),
        });
        persistCloudProgression(useAuth.getState().profile?.uid, get());
        return { ok: true };
      },

      unlockCosmeticReward: (itemId, source) => {
        const item = getCosmeticById(itemId);
        if (!item) return;
        const s = get();
        if (s.unlockedIds.includes(itemId)) return;
        playRewardChime();
        const entry: RewardLogEntry = {
          id: `unlock-${Date.now()}-${item.id}`,
          source,
          coins: 0,
          gems: 0,
          xp: 0,
          itemName: item.name,
          ts: Date.now(),
        };
        set({
          unlockedIds: [...s.unlockedIds, item.id],
          rewardHistory: [entry, ...s.rewardHistory].slice(0, 30),
        });
        persistCloudProgression(useAuth.getState().profile?.uid, get());
      },

      grantCurrencyAndXp: ({ source, coins = 0, gems = 0, xp = 0, itemName }) => {
        const s = get();
        const nextXp = Math.min(MAX_PLAYER_LEVEL * 1000, s.xp + Math.max(0, Math.round(xp)));
        const nextLevel = levelFromXp(nextXp);
        const leveledUp = nextLevel > s.level;
        const bonusCoins = leveledUp ? (nextLevel - s.level) * 200 : 0;

        if (coins > 0 || gems > 0 || xp > 0 || leveledUp) {
          playRewardChime();
        }

        const entry: RewardLogEntry = {
          id: `rew-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          source,
          coins: Math.round(coins) + bonusCoins,
          gems: Math.round(gems),
          xp: Math.round(xp),
          ...(itemName ? { itemName } : {}),
          ts: Date.now(),
        };
        set({
          battleCoins: Math.max(0, s.battleCoins + Math.round(coins) + bonusCoins),
          battleGems: Math.max(0, s.battleGems + Math.round(gems)),
          xp: nextXp,
          level: nextLevel,
          levelUpNotice: leveledUp ? { level: nextLevel, bonusCoins } : s.levelUpNotice,
          rewardHistory: [entry, ...s.rewardHistory].slice(0, 30),
        });
        persistCloudProgression(useAuth.getState().profile?.uid, get());
      },

      recordMatchProgression: ({ mode, won, distanceMeters, xpEarned, coinsEarned }) => {
        const s = get();
        const gemsEarned = won ? 25 : 5;
        set({
          favoriteMode: mode,
          totalDistanceMeters: s.totalDistanceMeters + Math.max(0, Math.round(distanceMeters)),
        });
        get().grantCurrencyAndXp({
          source: won ? "Match Victory Reward" : "Match Completion Reward",
          coins: coinsEarned,
          gems: gemsEarned,
          xp: xpEarned,
        });
      },

      dismissLevelUp: () => set({ levelUpNotice: null }),

      loadFromCloud: async (uid) => {
        if (!uid || !db || get().loadedUid === uid) return;
        try {
          const ref = doc(db, "players", uid, "progression", "state");
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            set({ loadedUid: uid });
            persistCloudProgression(uid, get());
            return;
          }
          const data = snap.data();
          const unlocked = Array.isArray(data["unlockedIds"])
            ? data["unlockedIds"].filter((v): v is string => typeof v === "string")
            : [...STARTER_UNLOCKS];
          const mergedUnlocked = Array.from(new Set([...STARTER_UNLOCKS, ...unlocked]));
          const rawLoadout = data["loadout"];
          const nextLoadout: CosmeticLoadout =
            rawLoadout && typeof rawLoadout === "object"
              ? {
                  outfit: typeof rawLoadout.outfit === "string" ? rawLoadout.outfit : DEFAULT_LOADOUT.outfit,
                  headwear: typeof rawLoadout.headwear === "string" ? rawLoadout.headwear : null,
                  mask: typeof rawLoadout.mask === "string" ? rawLoadout.mask : null,
                  gloves: typeof rawLoadout.gloves === "string" ? rawLoadout.gloves : DEFAULT_LOADOUT.gloves,
                  boots: typeof rawLoadout.boots === "string" ? rawLoadout.boots : DEFAULT_LOADOUT.boots,
                  backpack: typeof rawLoadout.backpack === "string" ? rawLoadout.backpack : null,
                  armorTint: typeof rawLoadout.armorTint === "string" ? rawLoadout.armorTint : null,
                  accentTint: typeof rawLoadout.accentTint === "string" ? rawLoadout.accentTint : null,
                }
              : { ...DEFAULT_LOADOUT };

          const xpVal = typeof data["xp"] === "number" ? data["xp"] : get().xp;
          set({
            battleCoins: typeof data["battleCoins"] === "number" ? data["battleCoins"] : get().battleCoins,
            battleGems: typeof data["battleGems"] === "number" ? data["battleGems"] : get().battleGems,
            xp: xpVal,
            level: levelFromXp(xpVal),
            unlockedIds: mergedUnlocked,
            loadout: nextLoadout,
            totalDistanceMeters:
              typeof data["totalDistanceMeters"] === "number"
                ? data["totalDistanceMeters"]
                : get().totalDistanceMeters,
            loadedUid: uid,
          });
        } catch {
          set({ loadedUid: uid });
        }
      },

      saveToCloud: async (uid) => {
        persistCloudProgression(uid, get());
      },
    }),
    {
      name: "battlezone-progression",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        battleCoins: s.battleCoins,
        battleGems: s.battleGems,
        xp: s.xp,
        level: s.level,
        unlockedIds: s.unlockedIds,
        loadout: s.loadout,
        favoriteMode: s.favoriteMode,
        totalDistanceMeters: s.totalDistanceMeters,
        rewardHistory: s.rewardHistory,
      }),
    },
  ),
);
