import { ChevronsRight } from "lucide-react";

import { useAuth } from "../auth/authStore";
import { GAME_VERSION } from "../data";
import { useT } from "../i18n";
import { useGame } from "../store";
import { FullscreenButton, SettingsButton, SoundButton } from "./controls";
import { LogoMark } from "./Logo";

export function TitleScreen() {
  const t = useT();
  const setScreen = useGame((s) => s.setScreen);
  const ready = useGame((s) => s.sceneReady);
  return (
    <div className="absolute inset-0 flex flex-col p-4 duration-1000 animate-in fade-in sm:p-8">
      <div className="pointer-events-auto flex justify-end gap-2">
        <SettingsButton />
        <SoundButton />
        <FullscreenButton />
      </div>

      <div className="mt-[6vh] flex flex-col items-center text-center lg:mt-[10vh] lg:items-start lg:pl-[4vw] lg:text-left">
        <LogoMark className="size-12 sm:size-16" />
        <h1 className="title-glow mt-3 font-display text-[clamp(4rem,12vw,9.5rem)] font-bold leading-[0.8] tracking-wide text-foreground">
          BATTLE<span className="text-primary">ZONE</span>
        </h1>
        <p className="mt-2 flex items-center gap-3 font-display text-[clamp(1.4rem,3.4vw,2.8rem)] font-medium leading-none tracking-[0.42em] text-primary-glow">
          <span className="hidden h-px w-12 bg-primary sm:block" />
          {t("tagline")}
        </p>
      </div>

      <div className="mt-auto flex flex-col items-center gap-6 pb-8 sm:pb-10">
        <button
          type="button"
          onClick={() => setScreen(useAuth.getState().profile ? "lobby" : "login")}
          className="play-button hud-cut pointer-events-auto flex items-center gap-3 px-10 py-3 font-display text-4xl font-bold leading-none tracking-widest sm:px-16 sm:py-4 sm:text-5xl"
        >
          <span className="pt-1">{t("startGame")}</span>
          <ChevronsRight className="size-8" strokeWidth={3} />
        </button>
        <p className="h-5 text-sm font-semibold tracking-widest text-muted-foreground uppercase">
          {ready ? "" : t("loadingWorld")}
        </p>
      </div>

      <div className="flex items-end justify-between gap-4 text-xs font-semibold tracking-wider text-muted-foreground">
        <span>© 2026 BATTLEZONE. All rights reserved.</span>
        <span>{GAME_VERSION}</span>
      </div>
    </div>
  );
}
