import { Compass, Shield, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { MAPS } from "../data";
import { useT } from "../i18n";
import { getBakedIslandMap } from "../map/mapCanvas";
import { useGame } from "../store";
import { LogoMark, Wordmark } from "./Logo";

const TIPS: readonly string[] = [
  "TIP: Watch the top Safe Zone timer and use vehicles along main roads to outrun the shrinking storm.",
  "TIP: Press V to toggle between tactical over-the-shoulder 3rd-person and precision 1st-person aim.",
  "TIP: Heavy rain and thunderstorms reduce visibility—listen closely to directional 3D footsteps and gunfire.",
  "TIP: Press E near crates, weapons, or vehicles to loot quickly or hop into the driver's seat.",
  "TIP: Complete Daily & Weekly Missions to level up your 30-tier Season 1 Battle Pass.",
];

const STAGES: readonly { pct: number; label: string }[] = [
  { pct: 24, label: "Baking Ember Isle elevation & roads..." },
  { pct: 52, label: "Calibrating dynamic weather & lighting..." },
  { pct: 78, label: "Initializing vehicles, loot crates & audio..." },
  { pct: 100, label: "Drop zone cleared — deploying survivor!" },
];

export function LoadingScreen() {
  const t = useT();
  const setScreen = useGame((s) => s.setScreen);
  const mode = useGame((s) => s.mode);
  const quality = useGame((s) => s.quality);
  const map = useGame((s) => MAPS.find((m) => m.id === s.mapId) ?? MAPS[0]);
  const [progress, setProgress] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);
  const [mapThumb, setMapThumb] = useState<string | null>(null);

  useEffect(() => {
    setTipIndex(Math.floor(Date.now() / 1000) % TIPS.length);

    let cancelled = false;
    const prebakeTimer = window.setTimeout(() => {
      try {
        const baked = getBakedIslandMap();
        if (!cancelled && baked) {
          setMapThumb(baked.toDataURL("image/jpeg", 0.72));
        }
      } catch {
        // Canvas preview optional on constrained devices
      }
    }, 80);

    const started = performance.now();
    const totalMs = 1550;
    const timer = window.setInterval(() => {
      const next = Math.min(100, Math.round(((performance.now() - started) / totalMs) * 100));
      setProgress(next);
      if (next >= 100) {
        window.clearInterval(timer);
        setScreen("playing");
      }
    }, 50);

    return () => {
      cancelled = true;
      window.clearTimeout(prebakeTimer);
      window.clearInterval(timer);
    };
  }, [setScreen]);

  const currentStage =
    STAGES.find((st) => progress <= st.pct)?.label ?? STAGES[STAGES.length - 1]?.label ?? "";

  return (
    <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-6 bg-background/94 p-6 text-center duration-500 animate-in fade-in">
      <div className="flex flex-col items-center gap-3">
        <div className="animate-bounce">
          <LogoMark className="size-16" />
        </div>
        <Wordmark className="text-5xl sm:text-6xl" />
        <p className="flex items-center gap-2 text-sm font-bold tracking-[0.26em] text-muted-foreground uppercase">
          <Compass className="size-4 text-primary" />
          {t("deploying")} {map?.name} · {t(mode)} · {quality.toUpperCase()}
        </p>
      </div>

      {/* Map Artwork & Briefing Card */}
      <div className="flex w-full max-w-lg items-center gap-4 border border-border bg-card/85 p-3.5 text-left">
        <div className="size-20 shrink-0 overflow-hidden border border-primary/40 bg-slate-900">
          {mapThumb ? (
            <img src={mapThumb} alt="Ember Isle Map" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-primary">
              <Shield className="size-8" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.24em] text-primary uppercase">
            <Sparkles className="size-3.5" />
            TACTICAL BRIEFING
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-200">{TIPS[tipIndex]}</p>
        </div>
      </div>

      {/* Real Progress Bar */}
      <div className="w-full max-w-lg">
        <div
          role="progressbar"
          aria-label={t("loading")}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 overflow-hidden bg-muted"
        >
          <div
            className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-orange-400 shadow-[var(--shadow-glow)] transition-[width] duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs">
          <span className="font-semibold tracking-wider text-muted-foreground">{currentStage}</span>
          <span className="font-display text-2xl leading-none tracking-widest text-primary-glow">
            {progress}%
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setScreen("lobby")}
        className="hud-button hud-cut px-6 py-2 font-display text-2xl leading-none tracking-widest uppercase"
      >
        <span className="block pt-1">{t("backToLobby")}</span>
      </button>
    </div>
  );
}
