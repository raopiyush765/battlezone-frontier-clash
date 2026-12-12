import {
  Car,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Footprints,
  Gift,
  Map as MapIcon,
  Package,
  ShieldAlert,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { useT } from "../i18n";
import { useProgression } from "../progression/progressionStore";
import { useGame } from "../store";

type TutorialStep = {
  title: string;
  keybind: string;
  body: string;
  icon: LucideIcon;
};

const STEPS: readonly TutorialStep[] = [
  {
    title: "1. Character Movement",
    keybind: "W A S D / Touch Joystick",
    body: "Move across Ember Isle using W, A, S, D on PC or the left virtual thumbstick on mobile devices.",
    icon: Footprints,
  },
  {
    title: "2. Camera & Perspective",
    keybind: "Mouse Look · V Toggle View",
    body: "Click the viewport to aim smoothly with the mouse, or drag on touchscreens. Press V anytime to switch between over-the-shoulder 3rd-person and 1st-person.",
    icon: Compass,
  },
  {
    title: "3. Jumping & Sprinting",
    keybind: "Shift Sprint · Space Jump",
    body: "Hold Shift to sprint across open fields and press Space to vault obstacles, climb stairs, or evade enemy fire.",
    icon: Footprints,
  },
  {
    title: "4. Weapons & Inventory",
    keybind: "1 / 2 / 3 Switch · R Reload · Tab Bag",
    body: "Switch between your two primary rifles and tactical sidearm using 1, 2, 3 or the HUD slots. Left-click fires, right-click aims down sights, R reloads, and Tab opens your backpack.",
    icon: Crosshair,
  },
  {
    title: "5. Collecting Loot & Healing",
    keybind: "E Pickup · H Quick Heal",
    body: "Search buildings and supply crates for weapons, armor vests, helmets, ammo, and medkits. Press E near items to loot and H to heal safely.",
    icon: Package,
  },
  {
    title: "6. Vehicles & Transportation",
    keybind: "E Enter/Exit · WASD Drive · Space Handbrake · L Lights",
    body: "Find Jeeps, Sports Cars, Buggies, Motorcycles, Pickups, and Armored Transports along roads and compounds. Press E to drive or ride with teammates!",
    icon: Car,
  },
  {
    title: "7. Tactical Minimap & Full Map",
    keybind: "M Full Map · +/- Minimap Zoom",
    body: "Track your heading, teammates, vehicles, and named locations on the top-right minimap. Press M to open the full island map and set tactical waypoints.",
    icon: MapIcon,
  },
  {
    title: "8. Safe Zone Survival",
    keybind: "Stay Inside the Blue Ring",
    body: "The energy storm shrinks in stages throughout the match. Watch the top timer and rotate early before taking storm damage.",
    icon: ShieldAlert,
  },
  {
    title: "9. Squads, Missions & Multiplayer",
    keybind: "Lobby -> Multiplayer · Friends · Battle Pass",
    body: "Form Solo, Duo, or 4-player Squads, use team voice chat, complete Daily/Weekly missions for Battle Coins, and compete in island tournaments!",
    icon: Users,
  },
];

const TUTORIAL_REWARD_KEY = "battlezone-tutorial-reward-claimed";

export function TutorialModal() {
  const t = useT();
  const tutorialOpen = useGame((s) => s.tutorialOpen);
  const setTutorialOpen = useGame((s) => s.setTutorialOpen);
  const markTutorialCompleted = useGame((s) => s.markTutorialCompleted);
  const grantCurrencyAndXp = useProgression((s) => s.grantCurrencyAndXp);

  const [stepIdx, setStepIdx] = useState(0);

  if (!tutorialOpen) return null;

  const step = STEPS[stepIdx] ?? STEPS[0];
  if (!step) return null;
  const Icon = step.icon;
  const isLast = stepIdx === STEPS.length - 1;
  const rewardAlreadyClaimed =
    typeof localStorage !== "undefined" && localStorage.getItem(TUTORIAL_REWARD_KEY) === "1";

  const handleFinish = () => {
    if (!rewardAlreadyClaimed) {
      try {
        localStorage.setItem(TUTORIAL_REWARD_KEY, "1");
      } catch {
        // ignore storage quota
      }
      grantCurrencyAndXp({
        source: "Field Training Tutorial Completed",
        coins: 300,
        gems: 15,
        xp: 250,
      });
    }
    markTutorialCompleted();
    setStepIdx(0);
  };

  return (
    <div className="fixed inset-0 z-55 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg border border-primary/60 bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <span className="text-[10px] font-bold tracking-[0.26em] text-primary uppercase">
              BATTLEZONE FIELD TRAINING · {stepIdx + 1} / {STEPS.length}
            </span>
            <h2 className="font-display text-3xl leading-none tracking-wide uppercase">{step.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              markTutorialCompleted();
              setTutorialOpen(false);
            }}
            aria-label={t("close")}
            className="hud-button p-1.5"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center gap-4 text-center">
          <div className="grid size-16 place-items-center border border-primary/50 bg-primary/15 text-primary">
            <Icon className="size-8" />
          </div>
          <div className="border border-white/15 bg-black/40 px-3.5 py-1.5 font-mono text-xs font-bold text-amber-300">
            {step.keybind}
          </div>
          <p className="text-sm leading-relaxed text-slate-200">{step.body}</p>
        </div>

        {/* Step Progress Dots */}
        <div className="mt-5 flex justify-center gap-1.5">
          {STEPS.map((st, idx) => (
            <button
              key={st.title}
              type="button"
              aria-label={st.title}
              onClick={() => setStepIdx(idx)}
              className={
                idx === stepIdx
                  ? "h-1.5 w-6 bg-primary transition-all"
                  : idx < stepIdx
                    ? "h-1.5 w-3 bg-emerald-400/70"
                    : "h-1.5 w-3 bg-muted"
              }
            />
          ))}
        </div>

        {isLast && !rewardAlreadyClaimed ? (
          <div className="mt-4 flex items-center justify-center gap-2 border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-xs font-bold text-amber-200">
            <Gift className="size-4 text-amber-300" />
            Completion Reward: +300 Battle Coins, +15 Gems & +250 XP!
          </div>
        ) : null}

        <div className="mt-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              markTutorialCompleted();
              setStepIdx(0);
            }}
            className="text-xs font-bold tracking-wider text-muted-foreground uppercase hover:text-white"
          >
            {t("skipTutorial")}
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="hud-button flex items-center gap-1 px-3 py-2 text-xs font-bold uppercase"
              >
                <ChevronLeft className="size-4" />
                Back
              </button>
            ) : null}

            {isLast ? (
              <button
                type="button"
                onClick={handleFinish}
                className="bg-primary px-5 py-2 text-xs font-black tracking-wider text-primary-foreground uppercase"
              >
                {rewardAlreadyClaimed ? "Finish Training" : "Complete & Claim Reward"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
                className="flex items-center gap-1 bg-primary px-5 py-2 text-xs font-black tracking-wider text-primary-foreground uppercase"
              >
                Next
                <ChevronRight className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
