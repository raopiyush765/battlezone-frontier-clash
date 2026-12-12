export type MissionMetric =
  | "matchesPlayed"
  | "matchesCompleted"
  | "wins"
  | "eliminations"
  | "damageDealt"
  | "distanceMeters"
  | "driveMeters"
  | "locationsVisited"
  | "itemsCollected"
  | "friendMatches"
  | "levelReached";

export type MissionDef = {
  readonly id: string;
  readonly scope: "daily" | "weekly" | "event";
  readonly title: string;
  readonly description: string;
  readonly metric: MissionMetric;
  readonly target: number;
  readonly rewardXp: number;
  readonly rewardCoins: number;
  readonly rewardGems?: number;
  readonly rewardCosmeticId?: string;
  readonly eventId?: string;
};

export type AchievementCategory =
  | "combat"
  | "exploration"
  | "survival"
  | "teamwork"
  | "driving"
  | "progression";

export type AchievementDef = {
  readonly id: string;
  readonly category: AchievementCategory;
  readonly name: string;
  readonly description: string;
  readonly metric: MissionMetric;
  readonly target: number;
  readonly rewardXp: number;
  readonly rewardCoins: number;
  readonly rewardGems: number;
};

export type BattlePassReward = {
  readonly level: number;
  readonly freeLabel: string;
  readonly freeCoins?: number;
  readonly freeGems?: number;
  readonly freeCosmeticId?: string;
  readonly premiumLabel: string;
  readonly premiumCoins?: number;
  readonly premiumGems?: number;
  readonly premiumCosmeticId?: string;
};

export type SeasonalEventDef = {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly bannerTone: string;
  readonly endsInDays: number;
  readonly grandRewardCosmeticId: string;
  readonly grandRewardLabel: string;
};

export const DAILY_MISSIONS: readonly MissionDef[] = [
  {
    id: "daily-play-2",
    scope: "daily",
    title: "Island Deployment",
    description: "Drop into 2 matches on Ember Isle.",
    metric: "matchesPlayed",
    target: 2,
    rewardXp: 200,
    rewardCoins: 180,
  },
  {
    id: "daily-travel-500",
    scope: "daily",
    title: "Recon Patrol",
    description: "Travel 500 meters across the island.",
    metric: "distanceMeters",
    target: 500,
    rewardXp: 150,
    rewardCoins: 140,
  },
  {
    id: "daily-locations-3",
    scope: "daily",
    title: "Sector Scout",
    description: "Visit 3 distinct map locations in matches.",
    metric: "locationsVisited",
    target: 3,
    rewardXp: 180,
    rewardCoins: 160,
  },
  {
    id: "daily-complete-1",
    scope: "daily",
    title: "Finish the Fight",
    description: "Complete 1 match to final placement.",
    metric: "matchesCompleted",
    target: 1,
    rewardXp: 160,
    rewardCoins: 150,
  },
  {
    id: "daily-friends-1",
    scope: "daily",
    title: "Squad Up",
    description: "Play 1 multiplayer or squad match.",
    metric: "friendMatches",
    target: 1,
    rewardXp: 240,
    rewardCoins: 220,
  },
  {
    id: "daily-loot-5",
    scope: "daily",
    title: "Supply Scavenger",
    description: "Collect 5 weapons, ammo packs, or medkits.",
    metric: "itemsCollected",
    target: 5,
    rewardXp: 150,
    rewardCoins: 150,
  },
];

export const WEEKLY_MISSIONS: readonly MissionDef[] = [
  {
    id: "weekly-win-1",
    scope: "weekly",
    title: "Last Survivor Standing",
    description: "Claim 1 Booyah Victory in any mode.",
    metric: "wins",
    target: 1,
    rewardXp: 700,
    rewardCoins: 600,
    rewardGems: 25,
  },
  {
    id: "weekly-elims-10",
    scope: "weekly",
    title: "Frontline Marksman",
    description: "Score 10 opponent eliminations.",
    metric: "eliminations",
    target: 10,
    rewardXp: 650,
    rewardCoins: 550,
    rewardGems: 15,
  },
  {
    id: "weekly-damage-1500",
    scope: "weekly",
    title: "Heavy Firepower",
    description: "Deal 1,500 total combat damage.",
    metric: "damageDealt",
    target: 1500,
    rewardXp: 550,
    rewardCoins: 450,
  },
  {
    id: "weekly-drive-800",
    scope: "weekly",
    title: "Island Convoy",
    description: "Drive 800 meters in vehicles.",
    metric: "driveMeters",
    target: 800,
    rewardXp: 500,
    rewardCoins: 420,
  },
  {
    id: "weekly-loot-25",
    scope: "weekly",
    title: "Quartermaster",
    description: "Collect 25 loot items across matches.",
    metric: "itemsCollected",
    target: 25,
    rewardXp: 480,
    rewardCoins: 400,
  },
];

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: "ach-first-elim",
    category: "combat",
    name: "First Contact",
    description: "Eliminate your first opponent on Ember Isle.",
    metric: "eliminations",
    target: 1,
    rewardXp: 150,
    rewardCoins: 200,
    rewardGems: 10,
  },
  {
    id: "ach-veteran-slayer",
    category: "combat",
    name: "Apex Hunter",
    description: "Reach 25 lifetime eliminations.",
    metric: "eliminations",
    target: 25,
    rewardXp: 500,
    rewardCoins: 600,
    rewardGems: 30,
  },
  {
    id: "ach-explorer",
    category: "exploration",
    name: "Cartographer",
    description: "Visit 8 named locations across Ember Isle.",
    metric: "locationsVisited",
    target: 8,
    rewardXp: 300,
    rewardCoins: 350,
    rewardGems: 15,
  },
  {
    id: "ach-marathon",
    category: "exploration",
    name: "Island Marathon",
    description: "Travel 3,000 meters total across matches.",
    metric: "distanceMeters",
    target: 3000,
    rewardXp: 350,
    rewardCoins: 400,
    rewardGems: 15,
  },
  {
    id: "ach-first-win",
    category: "survival",
    name: "Booyah Champion",
    description: "Win your first Battlezone match.",
    metric: "wins",
    target: 1,
    rewardXp: 600,
    rewardCoins: 750,
    rewardGems: 35,
  },
  {
    id: "ach-five-matches",
    category: "survival",
    name: "Storm Hardened",
    description: "Complete 5 matches to final placement.",
    metric: "matchesCompleted",
    target: 5,
    rewardXp: 400,
    rewardCoins: 450,
    rewardGems: 20,
  },
  {
    id: "ach-squad-player",
    category: "teamwork",
    name: "Brotherhood of Steel",
    description: "Deploy in 3 multiplayer or squad matches.",
    metric: "friendMatches",
    target: 3,
    rewardXp: 400,
    rewardCoins: 450,
    rewardGems: 25,
  },
  {
    id: "ach-driver",
    category: "driving",
    name: "Road Warrior",
    description: "Drive 1,500 meters across island roads and trails.",
    metric: "driveMeters",
    target: 1500,
    rewardXp: 350,
    rewardCoins: 400,
    rewardGems: 20,
  },
  {
    id: "ach-level-5",
    category: "progression",
    name: "Rising Commander",
    description: "Reach Player Level 5.",
    metric: "levelReached",
    target: 5,
    rewardXp: 300,
    rewardCoins: 500,
    rewardGems: 25,
  },
  {
    id: "ach-level-15",
    category: "progression",
    name: "Island Legend",
    description: "Reach Player Level 15.",
    metric: "levelReached",
    target: 15,
    rewardXp: 800,
    rewardCoins: 1200,
    rewardGems: 50,
  },
];

export const SEASONAL_EVENTS: readonly SeasonalEventDef[] = [
  {
    id: "evt-monsoon-drop",
    title: "OPERATION MONSOON",
    subtitle: "SEASON 1 LIMITED EVENT",
    description:
      "Survive dynamic tropical storms on Ember Isle, drive convoys, and unlock the Storm Breather Mask.",
    bannerTone: "from-sky-900/90 via-slate-900/95 to-orange-950/90",
    endsInDays: 14,
    grandRewardCosmeticId: "mask-breather",
    grandRewardLabel: "Storm Breather Mask",
  },
  {
    id: "evt-apex-trials",
    title: "SOLAR APEX TRIALS",
    subtitle: "COMPETITIVE SHOWDOWN",
    description:
      "Rack up eliminations and vehicle mileage during weekend trials to earn bonus Battle Gems and Heavy Ordnance gear.",
    bannerTone: "from-amber-950/90 via-stone-900/95 to-rose-950/90",
    endsInDays: 9,
    grandRewardCosmeticId: "pack-supply",
    grandRewardLabel: "Heavy Ordnance Rig",
  },
];

export const EVENT_MISSIONS: readonly MissionDef[] = [
  {
    id: "evt-monsoon-1",
    scope: "event",
    eventId: "evt-monsoon-drop",
    title: "Weather the Storm",
    description: "Complete 2 matches during Operation Monsoon.",
    metric: "matchesCompleted",
    target: 2,
    rewardXp: 350,
    rewardCoins: 300,
    rewardGems: 15,
  },
  {
    id: "evt-monsoon-2",
    scope: "event",
    eventId: "evt-monsoon-drop",
    title: "Monsoon Recon",
    description: "Visit 4 island sectors and gather 6 supply items.",
    metric: "itemsCollected",
    target: 6,
    rewardXp: 400,
    rewardCoins: 350,
    rewardCosmeticId: "mask-breather",
  },
  {
    id: "evt-apex-1",
    scope: "event",
    eventId: "evt-apex-trials",
    title: "Trial Eliminations",
    description: "Score 5 eliminations during Solar Apex Trials.",
    metric: "eliminations",
    target: 5,
    rewardXp: 450,
    rewardCoins: 400,
    rewardGems: 25,
    rewardCosmeticId: "pack-supply",
  },
];

export const BATTLE_PASS_MAX_LEVEL = 30;
export const BATTLE_PASS_XP_PER_LEVEL = 500;
export const BATTLE_PASS_PREMIUM_GEM_COST = 100;

/** 30-level Season 1 Battle Pass: Free track + Demo Premium track (Battle Gems only, zero real money). */
export const BATTLE_PASS_TRACK: readonly BattlePassReward[] = Array.from(
  { length: BATTLE_PASS_MAX_LEVEL },
  (_, idx) => {
    const level = idx + 1;
    const freeCosmetics: Record<number, { id: string; label: string }> = {
      5: { id: "head-recon-cap", label: "Recon Visor Cap" },
      12: { id: "pack-field", label: "Tactical Field Pack" },
      20: { id: "mask-ballistic", label: "Ballistic Half-Mask" },
      30: { id: "outfit-dune-raider", label: "Dune Raider Outfit" },
    };
    const premCosmetics: Record<number, { id: string; label: string }> = {
      1: { id: "gloves-ember-gauntlets", label: "Ember Alloy Gauntlets" },
      8: { id: "head-combat-helmet", label: "Ballistic Ops Helmet" },
      15: { id: "mask-oni-visor", label: "Ember Cyber Visor" },
      22: { id: "pack-jet", label: "Nova Thruster Pack" },
      26: { id: "boots-apex", label: "Valkyrie Thruster Boots" },
      30: { id: "outfit-solar-apex", label: "Solar Apex Sovereign" },
    };

    const fc = freeCosmetics[level];
    const pc = premCosmetics[level];

    return {
      level,
      freeLabel: fc
        ? fc.label
        : level % 3 === 0
          ? `${150 + level * 15} Battle Coins`
          : level % 5 === 0
            ? `${15 + level} Battle Gems`
            : `Tactical Avatar Badge #${level}`,
      ...(fc
        ? { freeCosmeticId: fc.id }
        : level % 5 === 0
          ? { freeGems: 15 + level }
          : { freeCoins: 120 + level * 12 }),
      premiumLabel: pc
        ? pc.label
        : level % 2 === 0
          ? `${20 + Math.floor(level * 1.5)} Battle Gems`
          : `${260 + level * 20} Battle Coins`,
      ...(pc
        ? { premiumCosmeticId: pc.id }
        : level % 2 === 0
          ? { premiumGems: 20 + Math.floor(level * 1.5) }
          : { premiumCoins: 260 + level * 20 }),
    };
  },
);

export function getUtcDayKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function getUtcWeekKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const days = Math.floor((d.getTime() - start.getTime()) / 86_400_000);
  const week = Math.floor((days + start.getUTCDay()) / 7) + 1;
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
