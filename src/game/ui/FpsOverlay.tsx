import { useEffect, useState } from "react";

import { useGame } from "../store";

/** Lightweight FPS counter displayed when Graphics -> Show FPS is enabled. */
export function FpsOverlay() {
  const showFps = useGame((s) => s.showFps);
  const quality = useGame((s) => s.quality);
  const resolutionScale = useGame((s) => s.resolutionScale);
  const [fps, setFps] = useState(60);

  useEffect(() => {
    if (!showFps) return;
    let rafId = 0;
    let frames = 0;
    let lastSample = performance.now();

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - lastSample;
      if (elapsed >= 500) {
        setFps(Math.round((frames * 1000) / elapsed));
        frames = 0;
        lastSample = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [showFps]);

  if (!showFps) return null;

  const tone = fps >= 50 ? "text-emerald-300" : fps >= 30 ? "text-amber-300" : "text-rose-400";

  return (
    <div className="pointer-events-none fixed top-2 right-2 z-50 flex items-center gap-2 border border-white/15 bg-black/75 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider uppercase">
      <span className={tone}>{fps} FPS</span>
      <span className="text-white/30">|</span>
      <span className="text-slate-300">{quality}</span>
      <span className="text-slate-400">{resolutionScale}%</span>
    </div>
  );
}
