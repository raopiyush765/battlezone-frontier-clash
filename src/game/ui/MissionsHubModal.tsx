import { Award, Calendar, Check, Clock, Coins, Crown, Flame, Gem, Gift, Lock, Star, Trophy, X } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { useT } from "../i18n";
import {
  ACHIEVEMENTS,
  BATTLE_PASS_MAX_LEVEL,
  BATTLE_PASS_PREMIUM_GEM_COST,
  BATTLE_PASS_TRACK,
  BATTLE_PASS_XP_PER_LEVEL,
  DAILY_MISSIONS,
  EVENT_MISSIONS,
  SEASONAL_EVENTS,
  WEEKLY_MISSIONS,
  type AchievementCategory,
  type MissionDef,
} from "../progression/missionsData";
import { getBattlePassLevel, useMissions } from "../progression/missionsStore";
import { useProgression } from "../progression/progressionStore";
import { useGame, type MissionsTab } from "../store";

const TABS: readonly { id: MissionsTab; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "achievements", label: "Achievements" },
  { id: "battlepass", label: "Battle Pass" },
  { id: "events", label: "Events" },
  { id: "rewards", label: "Rewards" },
];

const ACH_CATS: readonly ("all" | AchievementCategory)[] = [
  "all",
  "combat",
  "exploration",
  "survival",
  "teamwork",
  "driving",
  "progression",
];

function MissionCard({
  mission,
  progress,
  claimed,
  onClaim,
}: {
  mission: MissionDef;
  progress: number;
  claimed: boolean;
  onClaim: () => void;
}) {
  const pct = Math.min(100, Math.round((progress / mission.target) * 100));
  const done = progress >= mission.target;

  return (
    <div className="flex flex-col justify-between gap-2.5 border border-border bg-black/35 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-display text-2xl leading-none tracking-wide">{mission.title}</h4>
          <p className="mt-1 text-xs text-muted-foreground">{mission.description}</p>
        </div>
        <div className="flex flex-col items-end font-mono text-[11px] font-bold">
          <span className="text-amber-300">+{mission.rewardCoins} COINS</span>
          <span className="text-orange-300">+{mission.rewardXp} XP</span>
          {mission.rewardGems ? <span className="text-sky-300">+{mission.rewardGems} GEMS</span> : null}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="mb-1 flex justify-between font-mono text-[10px] text-muted-foreground">
            <span>PROGRESS</span>
            <span>
              {Math.min(progress, mission.target)} / {mission.target}
            </span>
          </div>
          <div className="h-2 bg-muted">
            <div
              className={cn("h-full transition-all", done ? "bg-emerald-400" : "bg-primary")}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        {claimed ? (
          <span className="flex items-center gap-1 border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-300 uppercase">
            <Check className="size-3.5" />
            Claimed
          </span>
        ) : (
          <button
            type="button"
            disabled={!done}
            onClick={onClaim}
            className="bg-primary px-3.5 py-1.5 text-xs font-black tracking-wider text-primary-foreground uppercase disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          >
            Claim
          </button>
        )}
      </div>
    </div>
  );
}

export function MissionsHubModal() {
  const t = useT();
  const activeModal = useGame((s) => s.activeModal);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const missionsTab = useGame((s) => s.missionsTab);
  const openMissionsTab = useGame((s) => s.openMissionsTab);

  const dayKey = useMissions((s) => s.dayKey);
  const weekKey = useMissions((s) => s.weekKey);
  const dailyProgress = useMissions((s) => s.dailyProgress);
  const weeklyProgress = useMissions((s) => s.weeklyProgress);
  const lifetimeProgress = useMissions((s) => s.lifetimeProgress);
  const battlePassXp = useMissions((s) => s.battlePassXp);
  const premiumPassUnlocked = useMissions((s) => s.premiumPassUnlocked);
  const claimedKeys = useMissions((s) => s.claimedKeys);
  const claimMission = useMissions((s) => s.claimMission);
  const claimWeeklyBonus = useMissions((s) => s.claimWeeklyBonus);
  const claimAchievement = useMissions((s) => s.claimAchievement);
  const unlockPremiumPass = useMissions((s) => s.unlockPremiumPass);
  const claimBattlePassLevel = useMissions((s) => s.claimBattlePassLevel);

  const battleCoins = useProgression((s) => s.battleCoins);
  const battleGems = useProgression((s) => s.battleGems);
  const rewardHistory = useProgression((s) => s.rewardHistory);

  const [achCat, setAchCat] = useState<"all" | AchievementCategory>("all");
  const [notice, setNotice] = useState<string | null>(null);

  if (activeModal !== "missions") return null;

  const bpLevel = getBattlePassLevel(battlePassXp);
  const bpStepPct = Math.round(((battlePassXp % BATTLE_PASS_XP_PER_LEVEL) / BATTLE_PASS_XP_PER_LEVEL) * 100);
  const weeklyDoneCount = WEEKLY_MISSIONS.filter((m) => (weeklyProgress[m.metric] ?? 0) >= m.target).length;
  const weeklyBonusClaimed = claimedKeys.includes(`weekly-bonus:${weekKey}`);

  const runAction = (res: { ok: boolean; error?: string }, successMsg: string) => {
    setNotice(res.ok ? successMsg : (res.error ?? "Unable to claim."));
  };

  // Build available claimable queue for Rewards Center tab
  const availableRewards: { key: string; label: string; category: string; claim: () => void }[] = [];
  for (const m of DAILY_MISSIONS) {
    if ((dailyProgress[m.metric] ?? 0) >= m.target && !claimedKeys.includes(`${m.id}:${dayKey}`)) {
      availableRewards.push({
        key: `${m.id}:${dayKey}`,
        label: `${m.title} (+${m.rewardCoins} Coins, +${m.rewardXp} XP)`,
        category: "Daily Mission",
        claim: () => runAction(claimMission(m.id), `Claimed ${m.title}`),
      });
    }
  }
  for (const m of WEEKLY_MISSIONS) {
    if ((weeklyProgress[m.metric] ?? 0) >= m.target && !claimedKeys.includes(`${m.id}:${weekKey}`)) {
      availableRewards.push({
        key: `${m.id}:${weekKey}`,
        label: `${m.title} (+${m.rewardCoins} Coins)`,
        category: "Weekly Mission",
        claim: () => runAction(claimMission(m.id), `Claimed ${m.title}`),
      });
    }
  }
  for (const a of ACHIEVEMENTS) {
    if ((lifetimeProgress[a.metric] ?? 0) >= a.target && !claimedKeys.includes(`ach:${a.id}`)) {
      availableRewards.push({
        key: `ach:${a.id}`,
        label: `${a.name} (+${a.rewardCoins} Coins, +${a.rewardGems} Gems)`,
        category: "Achievement",
        claim: () => runAction(claimAchievement(a.id), `Claimed ${a.name}`),
      });
    }
  }
  for (let lv = 1; lv <= bpLevel; lv++) {
    const tier = BATTLE_PASS_TRACK[lv - 1];
    if (!tier) continue;
    if (!claimedKeys.includes(`bp:${lv}:free`)) {
      availableRewards.push({
        key: `bp:${lv}:free`,
        label: `Battle Pass Lv.${lv} Free: ${tier.freeLabel}`,
        category: "Battle Pass",
        claim: () => runAction(claimBattlePassLevel(lv, "free"), `Claimed Lv.${lv}`),
      });
    }
    if (premiumPassUnlocked && !claimedKeys.includes(`bp:${lv}:premium`)) {
      availableRewards.push({
        key: `bp:${lv}:premium`,
        label: `Battle Pass Lv.${lv} Premium: ${tier.premiumLabel}`,
        category: "Battle Pass",
        claim: () => runAction(claimBattlePassLevel(lv, "premium"), `Claimed Lv.${lv} Premium`),
      });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2 sm:p-5">
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-black/45 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="size-5 text-primary" />
            <h2 className="font-display text-3xl leading-none tracking-wider uppercase">
              OPERATIONS & BATTLE PASS
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
              <Coins className="size-3.5" />
              {battleCoins.toLocaleString("en-US")}
            </span>
            <span className="flex items-center gap-1.5 border border-sky-400/40 bg-sky-500/10 px-2.5 py-1 font-mono text-xs font-bold text-sky-300">
              <Gem className="size-3.5" />
              {battleGems.toLocaleString("en-US")}
            </span>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              aria-label={t("close")}
              className="hud-button p-2"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Nav Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-border bg-black/30 px-4 py-2">
          {TABS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => openMissionsTab(tb.id)}
              className={cn(
                "relative px-3.5 py-1.5 text-xs font-bold tracking-wider uppercase transition",
                missionsTab === tb.id
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-black/25 text-muted-foreground hover:text-white",
              )}
            >
              {tb.label}
              {tb.id === "rewards" && availableRewards.length > 0 ? (
                <span className="ml-1.5 bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-black text-black">
                  {availableRewards.length}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {notice ? (
          <div className="flex items-center justify-between border-b border-primary/40 bg-primary/15 px-4 py-2 text-xs font-bold text-primary-glow">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)}>
              <X className="size-3.5" />
            </button>
          </div>
        ) : null}

        {/* Content Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {missionsTab === "daily" ? (
            <div className="grid gap-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5 font-bold uppercase">
                  <Clock className="size-3.5 text-primary" />
                  Daily Cycle: {dayKey} (Resets 00:00 UTC)
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {DAILY_MISSIONS.map((m) => (
                  <MissionCard
                    key={m.id}
                    mission={m}
                    progress={dailyProgress[m.metric] ?? 0}
                    claimed={claimedKeys.includes(`${m.id}:${dayKey}`)}
                    onClaim={() => runAction(claimMission(m.id), `Claimed ${m.title}!`)}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {missionsTab === "weekly" ? (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-400/45 bg-amber-500/10 p-4">
                <div>
                  <div className="text-[11px] font-bold tracking-widest text-amber-300 uppercase">
                    WEEKLY COMPLETION BONUS ({weekKey})
                  </div>
                  <p className="text-sm font-bold text-foreground">
                    Complete 3 Weekly Missions ({weeklyDoneCount}/3) for +1,000 Coins, +40 Gems & +900 XP
                  </p>
                </div>
                {weeklyBonusClaimed ? (
                  <span className="text-xs font-bold text-emerald-300 uppercase">Claimed</span>
                ) : (
                  <button
                    type="button"
                    disabled={weeklyDoneCount < 3}
                    onClick={() => runAction(claimWeeklyBonus(), "Weekly Bonus claimed!")}
                    className="bg-amber-400 px-4 py-2 text-xs font-black text-black uppercase disabled:opacity-40"
                  >
                    Claim Bonus
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {WEEKLY_MISSIONS.map((m) => (
                  <MissionCard
                    key={m.id}
                    mission={m}
                    progress={weeklyProgress[m.metric] ?? 0}
                    claimed={claimedKeys.includes(`${m.id}:${weekKey}`)}
                    onClaim={() => runAction(claimMission(m.id), `Claimed ${m.title}!`)}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {missionsTab === "achievements" ? (
            <div className="grid gap-4">
              <div className="flex flex-wrap gap-1.5">
                {ACH_CATS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAchCat(cat)}
                    className={cn(
                      "px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase",
                      achCat === cat
                        ? "bg-white/15 text-white"
                        : "border border-border text-muted-foreground hover:text-white",
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {ACHIEVEMENTS.filter((a) => achCat === "all" || a.category === achCat).map((ach) => {
                  const prog = lifetimeProgress[ach.metric] ?? 0;
                  const unlocked = prog >= ach.target;
                  const claimed = claimedKeys.includes(`ach:${ach.id}`);
                  const pct = Math.min(100, Math.round((prog / ach.target) * 100));
                  return (
                    <div
                      key={ach.id}
                      className={cn(
                        "flex flex-col justify-between gap-2.5 border p-3.5",
                        unlocked ? "border-amber-400/50 bg-amber-500/8" : "border-border bg-black/30",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold tracking-widest text-primary uppercase">
                            {ach.category}
                          </span>
                          <h4 className="flex items-center gap-1.5 font-display text-2xl leading-none">
                            {unlocked ? (
                              <Award className="size-4 text-amber-300" />
                            ) : (
                              <Lock className="size-4 text-muted-foreground" />
                            )}
                            {ach.name}
                          </h4>
                          <p className="mt-1 text-xs text-muted-foreground">{ach.description}</p>
                        </div>
                        <div className="text-right font-mono text-[11px] font-bold">
                          <div className="text-amber-300">+{ach.rewardCoins} C</div>
                          <div className="text-sky-300">+{ach.rewardGems} G</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex-1">
                          <div className="h-1.5 bg-muted">
                            <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                            {Math.min(prog, ach.target)} / {ach.target}
                          </div>
                        </div>
                        {claimed ? (
                          <span className="text-xs font-bold text-emerald-300 uppercase">Claimed</span>
                        ) : (
                          <button
                            type="button"
                            disabled={!unlocked}
                            onClick={() => runAction(claimAchievement(ach.id), `Claimed ${ach.name}!`)}
                            className="bg-primary px-3 py-1.5 text-xs font-black text-primary-foreground uppercase disabled:bg-muted disabled:text-muted-foreground"
                          >
                            Claim
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {missionsTab === "battlepass" ? (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border border-amber-400/50 bg-gradient-to-r from-orange-950/60 via-card to-amber-950/50 p-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-amber-300 uppercase">
                    <Crown className="size-4" />
                    SEASON 1 BATTLE PASS — 30 TIERS
                  </div>
                  <div className="mt-1 font-display text-4xl leading-none">
                    LEVEL {bpLevel} / {BATTLE_PASS_MAX_LEVEL}
                  </div>
                  <div className="mt-2 h-2 w-60 bg-black/50">
                    <div className="h-full bg-amber-400" style={{ width: `${bpStepPct}%` }} />
                  </div>
                </div>
                {premiumPassUnlocked ? (
                  <div className="border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-xs font-black text-emerald-300 uppercase">
                    Premium Demo Track Active
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => runAction(unlockPremiumPass(), "Unlocked Premium Battle Pass (Demo Gems)!")}
                    className="flex items-center gap-2 bg-amber-400 px-4 py-2.5 text-xs font-black tracking-wider text-black uppercase hover:brightness-110"
                  >
                    <Star className="size-4" />
                    Unlock Premium ({BATTLE_PASS_PREMIUM_GEM_COST} Demo Gems)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {BATTLE_PASS_TRACK.map((tier) => {
                  const reached = bpLevel >= tier.level;
                  const freeClaimed = claimedKeys.includes(`bp:${tier.level}:free`);
                  const premClaimed = claimedKeys.includes(`bp:${tier.level}:premium`);
                  return (
                    <div
                      key={tier.level}
                      className={cn(
                        "border p-3 text-xs",
                        reached ? "border-primary/60 bg-black/40" : "border-border bg-black/25 opacity-75",
                      )}
                    >
                      <div className="mb-2 flex items-center justify-between font-mono font-bold">
                        <span className="text-primary-glow">TIER {tier.level}</span>
                        <span className={reached ? "text-emerald-300" : "text-muted-foreground"}>
                          {reached ? "UNLOCKED" : "LOCKED"}
                        </span>
                      </div>
                      <div className="grid gap-2">
                        <div className="flex items-center justify-between border border-white/10 bg-black/30 p-2">
                          <div>
                            <div className="text-[9px] font-bold text-slate-400 uppercase">FREE TRACK</div>
                            <div className="font-bold text-foreground">{tier.freeLabel}</div>
                          </div>
                          {freeClaimed ? (
                            <Check className="size-4 text-emerald-400" />
                          ) : (
                            <button
                              type="button"
                              disabled={!reached}
                              onClick={() =>
                                runAction(claimBattlePassLevel(tier.level, "free"), `Claimed Tier ${tier.level} Free!`)
                              }
                              className="bg-primary px-2 py-1 text-[10px] font-black text-primary-foreground uppercase disabled:bg-muted disabled:text-muted-foreground"
                            >
                              Claim
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between border border-amber-400/30 bg-amber-500/8 p-2">
                          <div>
                            <div className="text-[9px] font-bold text-amber-300 uppercase">PREMIUM TRACK</div>
                            <div className="font-bold text-amber-100">{tier.premiumLabel}</div>
                          </div>
                          {premClaimed ? (
                            <Check className="size-4 text-emerald-400" />
                          ) : (
                            <button
                              type="button"
                              disabled={!reached || !premiumPassUnlocked}
                              onClick={() =>
                                runAction(
                                  claimBattlePassLevel(tier.level, "premium"),
                                  `Claimed Tier ${tier.level} Premium!`,
                                )
                              }
                              className="bg-amber-400 px-2 py-1 text-[10px] font-black text-black uppercase disabled:bg-muted disabled:text-muted-foreground"
                            >
                              {premiumPassUnlocked ? "Claim" : "Locked"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {missionsTab === "events" ? (
            <div className="grid gap-5">
              {SEASONAL_EVENTS.map((ev) => {
                const missions = EVENT_MISSIONS.filter((m) => m.eventId === ev.id);
                return (
                  <div key={ev.id} className="overflow-hidden border border-border bg-black/35">
                    <div className={cn("bg-gradient-to-r p-5", ev.bannerTone)}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-widest text-amber-300 uppercase">
                          <Flame className="size-3.5" />
                          {ev.subtitle}
                        </span>
                        <span className="flex items-center gap-1 border border-white/20 bg-black/40 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                          <Calendar className="size-3.5" />
                          Ends in {ev.endsInDays}d 12h
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-4xl leading-none tracking-wider">{ev.title}</h3>
                      <p className="mt-1.5 max-w-2xl text-xs text-slate-200">{ev.description}</p>
                      <div className="mt-3 inline-flex items-center gap-2 border border-amber-400/40 bg-black/40 px-3 py-1 text-xs font-bold text-amber-200">
                        <Gift className="size-3.5" />
                        Featured Cosmetic: {ev.grandRewardLabel}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
                      {missions.map((m) => (
                        <MissionCard
                          key={m.id}
                          mission={m}
                          progress={lifetimeProgress[m.metric] ?? 0}
                          claimed={claimedKeys.includes(m.id)}
                          onClaim={() => runAction(claimMission(m.id), `Claimed ${m.title}!`)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {missionsTab === "rewards" ? (
            <div className="grid gap-5">
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="font-display text-2xl tracking-wider uppercase">
                    Available Rewards ({availableRewards.length})
                  </h3>
                  {availableRewards.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        for (const r of availableRewards) r.claim();
                      }}
                      className="bg-amber-400 px-3.5 py-1.5 text-xs font-black text-black uppercase"
                    >
                      Claim All
                    </button>
                  ) : null}
                </div>
                {availableRewards.length === 0 ? (
                  <div className="border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    All completed rewards have been claimed. Complete missions or Battle Pass tiers to unlock more!
                  </div>
                ) : (
                  <div className="grid gap-2">
                    {availableRewards.map((r) => (
                      <div
                        key={r.key}
                        className="flex items-center justify-between border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <span className="text-[10px] font-bold tracking-wider text-primary uppercase">
                            {r.category}
                          </span>
                          <div className="font-bold text-foreground">{r.label}</div>
                        </div>
                        <button
                          type="button"
                          onClick={r.claim}
                          className="bg-primary px-3 py-1.5 font-black text-primary-foreground uppercase"
                        >
                          Claim
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-2 font-display text-2xl tracking-wider uppercase">Claim History</h3>
                <div className="grid gap-1.5">
                  {rewardHistory.slice(0, 15).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between border border-border bg-black/25 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-foreground">{entry.source}</span>
                      <span className="font-mono text-amber-300">
                        {entry.coins > 0 ? `+${entry.coins} C ` : ""}
                        {entry.gems > 0 ? `+${entry.gems} G ` : ""}
                        {entry.xp > 0 ? `+${entry.xp} XP` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
