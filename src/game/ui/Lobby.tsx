import {
  Backpack,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Gem,
  Mail,
  Map as MapIcon,
  ShoppingBag,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

import { useState } from "react";

import { useAuth } from "../auth/authStore";
import { MAPS, MODES, PLAYER, SKINS } from "../data";
import { useT } from "../i18n";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { useGame, type Panel } from "../store";
import { IconButton, SettingsButton } from "./controls";
import { LogoMark, Wordmark } from "./Logo";

const MENU: readonly { panel: Panel; icon: LucideIcon }[] = [
  { panel: "store", icon: ShoppingBag },
  { panel: "characters", icon: UsersRound },
  { panel: "weapons", icon: Crosshair },
  { panel: "inventory", icon: Backpack },
  { panel: "events", icon: CalendarDays },
];

function Currency({ icon: Icon, amount, tone, label }: { icon: LucideIcon; amount: number; tone: string; label: string }) {
  const setPanel = useGame((s) => s.setPanel);
  return (
    <button
      type="button"
      aria-label={`${label}: ${amount}`}
      onClick={() => setPanel("store")}
      className="hud-button hud-cut flex h-10 items-center gap-1.5 px-2.5 font-display text-2xl leading-none sm:h-11 sm:px-3"
    >
      <Icon className={cn("size-5 shrink-0", tone)} strokeWidth={2.4} />
      <span className="pt-1">{amount.toLocaleString("en-US")}</span>
    </button>
  );
}

function TopBar() {
  const t = useT();
  const setPanel = useGame((s) => s.setPanel);
  const setScreen = useGame((s) => s.setScreen);
  const profile = useAuth((s) => s.profile);
  const setAccountSettingsOpen = useAuth((s) => s.setAccountSettingsOpen);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const displayName = profile?.username ?? PLAYER.name;
  const displayLevel = profile?.level ?? PLAYER.level;
  const xpPct = profile ? Math.min(100, Math.round(((profile.xp % 1000) / 1000) * 100)) : 20;
  const photoUrl = !avatarBroken && profile?.photoURL ? profile.photoURL : "";

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="pointer-events-auto grid gap-2">
        <button
          type="button"
          aria-label={t("backToTitle")}
          title={t("backToTitle")}
          onClick={() => setScreen("title")}
          className="flex items-center gap-2 text-left"
        >
          <LogoMark className="size-9 sm:size-10" />
          <Wordmark className="pt-1 text-3xl sm:text-4xl" />
        </button>
        <button
          type="button"
          onClick={() => (profile ? setAccountSettingsOpen(true) : setScreen("login"))}
          aria-label={t("account")}
          className="hud-panel hud-cut flex items-center gap-3 py-1.5 pr-4 pl-1.5 text-left transition hover:border-primary"
        >
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden bg-secondary text-primary-glow">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className="size-full object-cover"
              />
            ) : (
              <UserRound className="size-7" />
            )}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 truncate text-base leading-tight font-bold">
              {displayName}
              {profile?.isGuest ? (
                <span className="bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300 uppercase">
                  GUEST
                </span>
              ) : null}
            </span>
            <span className="flex items-center gap-2 text-xs font-bold tracking-wider text-primary-glow">
              {t("level")} {displayLevel}
              <span className="h-1 w-16 bg-muted">
                <span className="block h-full bg-primary" style={{ width: `${Math.max(8, xpPct)}%` }} />
              </span>
            </span>
          </span>
        </button>
      </div>

      <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
        <Currency icon={Coins} amount={PLAYER.gold} tone="text-gold" label="Gold" />
        <Currency icon={Gem} amount={PLAYER.diamonds} tone="text-diamond" label="Diamonds" />
        <IconButton icon={Mail} label={t("mail")} onClick={() => setPanel("mail")} />
        <IconButton icon={Users} label={t("friends")} onClick={() => setPanel("friends")} />
        <SettingsButton />
      </div>
    </div>
  );
}

function SideMenu() {
  const t = useT();
  const setPanel = useGame((s) => s.setPanel);
  return (
    <nav className="pointer-events-auto flex w-fit flex-col gap-2">
      {MENU.map(({ panel, icon: Icon }) => (
        <button
          key={panel}
          type="button"
          aria-label={t(panel)}
          onClick={() => setPanel(panel)}
          className="hud-button hud-cut flex items-center gap-3 p-2.5 font-display text-2xl leading-none tracking-wide uppercase md:w-44 md:px-4"
        >
          <Icon className="size-5 shrink-0 text-primary" strokeWidth={2.2} />
          <span className="hidden pt-1 md:block">{t(panel)}</span>
        </button>
      ))}
    </nav>
  );
}

function CharacterPicker() {
  const t = useT();
  const cycleSkin = useGame((s) => s.cycleSkin);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-center gap-[min(52vw,26rem)]">
      <IconButton icon={ChevronLeft} label={t("previous")} onClick={() => cycleSkin(-1)} className="pointer-events-auto" />
      <IconButton icon={ChevronRight} label={t("next")} onClick={() => cycleSkin(1)} className="pointer-events-auto" />
    </div>
  );
}

function BottomBar() {
  const t = useT();
  const mode = useGame((s) => s.mode);
  const setMode = useGame((s) => s.setMode);
  const map = useGame((s) => MAPS.find((m) => m.id === s.mapId) ?? MAPS[0]);
  const setPanel = useGame((s) => s.setPanel);
  const setScreen = useGame((s) => s.setScreen);
  const skin = useGame((s) => SKINS[s.skinIndex] ?? SKINS[0]);
  const setMultiplayerOpen = useMultiplayer((s) => s.setMultiplayerOpen);
  const room = useMultiplayer((s) => s.room);
  const invitesCount = useMultiplayer((s) => s.invites.length);
  return (
    <div className="pointer-events-auto relative flex flex-wrap items-end justify-between gap-3">
      <div
        className="pointer-events-none w-full text-center lg:absolute lg:inset-x-0 lg:bottom-1"
        aria-live="polite"
      >
        <p className="font-display text-3xl leading-none tracking-widest text-foreground">{skin?.name}</p>
        <p className="text-sm font-semibold tracking-wider text-muted-foreground">{skin?.role}</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1">
          <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">{t("mode")}</span>
          <div className="hud-panel flex p-1" role="group" aria-label={t("mode")}>
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  "px-3 py-1.5 font-display text-2xl leading-none tracking-wide uppercase transition-colors hover:text-primary-glow sm:px-5",
                  mode === m && "bg-primary text-primary-foreground hover:text-primary-foreground",
                )}
              >
                <span className="block pt-1">{t(m)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-1">
          <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">{t("map")}</span>
          <button
            type="button"
            onClick={() => setPanel("maps")}
            className="hud-button flex items-center gap-2 px-3 py-2.5 font-display text-2xl leading-none tracking-wide"
          >
            <MapIcon className="size-5 shrink-0 text-primary" />
            <span className="pt-1">{map?.name}</span>
          </button>
        </div>
      </div>
      <div className="ml-auto flex flex-wrap items-end gap-2.5">
        <button
          type="button"
          onClick={() => setMultiplayerOpen(true)}
          className="hud-button hud-cut relative flex items-center gap-2.5 border-primary/70 px-5 py-3 font-display text-3xl leading-none tracking-widest uppercase sm:px-7 sm:py-4 sm:text-4xl"
        >
          <Users className="size-6 shrink-0 text-primary" />
          <span className="block pt-1">{t("multiplayer")}</span>
          {room ? (
            <span className="ml-1 bg-emerald-500/25 px-1.5 py-0.5 font-mono text-xs text-emerald-300">
              {room.players.length}/{room.maxPlayers}
            </span>
          ) : null}
          {invitesCount > 0 ? (
            <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center bg-primary font-sans text-[11px] font-bold text-primary-foreground">
              {invitesCount}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          onClick={() => setScreen("loading")}
          className="play-button hud-cut px-12 py-3 font-display text-5xl leading-none font-bold tracking-widest sm:px-16 sm:py-4 sm:text-6xl"
        >
          <span className="block pt-1.5">{t("play")}</span>
        </button>
      </div>
    </div>
  );
}

export function Lobby() {
  return (
    <div className="absolute inset-0 flex flex-col gap-4 p-3 duration-700 animate-in fade-in sm:p-6">
      <TopBar />
      <div className="flex min-h-0 flex-1 items-center">
        <SideMenu />
      </div>
      <CharacterPicker />
      <BottomBar />
    </div>
  );
}
