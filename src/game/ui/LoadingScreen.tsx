import { useEffect, useState } from "react";

import { MAPS } from "../data";
import { useT } from "../i18n";
import { getBakedIslandMap } from "../map/mapCanvas";
import { useGame } from "../store";
import { LogoMark, Wordmark } from "./Logo";

const LOAD_MS = 1800;

export function LoadingScreen() {
  const t = useT();
  const setScreen = useGame((s) => s.setScreen);
  const mode = useGame((s) => s.mode);
  const map = useGame((s) => MAPS.find((m) => m.id === s.mapId) ?? MAPS[0]);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Pre-bake the topographic island map canvas during the loading screen so the minimap is instant.
    const prebakeTimer = window.setTimeout(() => {
      getBakedIslandMap();
    }, 120);

    const started = performance.now();
    const timer = window.setInterval(() => {
      const next = Math.min(100, Math.round(((performance.now() - started) / LOAD_MS) * 100));
      setProgress(next);
      if (next >= 100) {
        window.clearInterval(timer);
        setScreen("playing");
      }
    }, 60);

    return () => {
      window.clearTimeout(prebakeTimer);
      window.clearInterval(timer);
    };
  }, [setScreen]);

  return (
    <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-6 bg-background/88 p-6 text-center duration-500 animate-in fade-in">
      <LogoMark className="size-16" />
      <Wordmark className="text-6xl" />
      <p className="text-base font-semibold tracking-widest text-muted-foreground uppercase">
        {t("deploying")} {map?.name} · {t(mode)}
      </p>
      <div className="w-full max-w-md">
        <div
          role="progressbar"
          aria-label={t("loading")}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 bg-muted"
        >
          <div
            className="h-full bg-primary shadow-[var(--shadow-glow)] transition-[width] duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between font-display text-2xl leading-none tracking-widest text-primary-glow">
          <span>{t("loading")}</span>
          <span>{progress}%</span>
        </div>
      </div>
      <div className="min-h-14">
        <button
          type="button"
          onClick={() => setScreen("lobby")}
          className="hud-button hud-cut px-6 py-2 font-display text-2xl leading-none tracking-widest uppercase"
        >
          <span className="block pt-1">{t("backToLobby")}</span>
        </button>
      </div>
    </div>
  );
}
