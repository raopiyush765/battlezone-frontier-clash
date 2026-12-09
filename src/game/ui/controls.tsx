import { Maximize, Minimize, Settings, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useT } from "../i18n";
import { useGame } from "../store";

type IconButtonProps = {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  className?: string;
  children?: ReactNode;
};

export function IconButton({ icon: Icon, label, onClick, className, children }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "hud-button hud-cut relative grid size-10 shrink-0 place-items-center text-foreground sm:size-11",
        className,
      )}
    >
      <Icon className="size-5" strokeWidth={2.2} />
      {children}
    </button>
  );
}

function toggleFullscreen() {
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  change.catch(() => {
    // Some browsers (iPhone Safari) refuse fullscreen; the game still plays windowed.
  });
}

export function useFullscreen() {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const sync = () => setActive(document.fullscreenElement !== null);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  return { active, toggle: toggleFullscreen };
}

export function SettingsButton() {
  const t = useT();
  const open = useGame((s) => s.setSettingsOpen);
  return <IconButton icon={Settings} label={t("settings")} onClick={() => open(true)} />;
}

export function SoundButton() {
  const t = useT();
  const soundOn = useGame((s) => s.soundOn);
  const toggle = useGame((s) => s.toggleSound);
  return (
    <IconButton
      icon={soundOn ? Volume2 : VolumeX}
      label={soundOn ? t("soundOn") : t("soundOff")}
      onClick={toggle}
      className={soundOn ? "" : "text-muted-foreground"}
    />
  );
}

export function FullscreenButton() {
  const t = useT();
  const { active, toggle } = useFullscreen();
  return (
    <IconButton
      icon={active ? Minimize : Maximize}
      label={active ? t("exitFullscreen") : t("fullscreen")}
      onClick={toggle}
    />
  );
}
