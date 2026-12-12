import {
  Award,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Crown,
  Film,
  Gem,
  Gift,
  HelpCircle,
  Map as MapIcon,
  ShieldAlert,
  Shirt,
  ShoppingBag,
  Target,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { useAuth } from "../auth/authStore";
import { MAPS, MODES, PLAYER, SKINS } from "../data";
import { useT } from "../i18n";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { levelFromXp, xpForLevel } from "../progression/cosmeticsCatalog";
import { useMissions } from "../progression/missionsStore";
import { useProgression } from "../progression/progressionStore";
import { useGame, type HubModal, type MissionsTab } from "../store";
import { IconButton, SettingsButton } from "./controls";
import { LogoMark, Wordmark } from "./Logo";

const ADMIN_EMAIL = "raopiyush765@gmail.com";

function Currency({
  icon: Icon,
  amount,
  tone,
  label,
  onClick,
}: {
  icon: LucideIcon;
  amount: number;
  tone: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${amount}`}
      onClick={onClick}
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
  const setActiveModal = useGame((s) => s.setActiveModal);
  const setTutorialOpen = useGame((s) => s.setTutorialOpen);
  const profile = useAuth((s) => s.profile);
  const setAccountSettingsOpen = useAuth((s) => s.setAccountSettingsOpen);
  const battleCoins = useProgression((s) => s.battleCoins);
  const battleGems = useProgression((s) => s.battleGems);
  const xp = useProgression((s) => s.xp);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const level = levelFromXp(xp);
  const curBase = xpForLevel(level);
  const nextBase = xpForLevel(level + 1);
  const displayName = profile?.username ?? PLAYER.name;
  const xpPct = Math.min(100, Math.round(((xp - curBase) / Math.max(1, nextBase - curBase)) * 100));
  const photoUrl = !avatarBroken && profile?.photoURL ? profile.photoURL : "";
  const isAdmin = Boolean(profile?.email && profile.email.toLowerCase() === ADMIN_EMAIL);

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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveModal("profile")}
            aria-label={t("profile")}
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
                {t("level")} {level}
                <span className="h-1 w-16 bg-muted">
                  <span className="block h-full bg-primary" style={{ width: `${Math.max(8, xpPct)}%` }} />
                </span>
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => (profile ? setAccountSettingsOpen(true) : setScreen("login"))}
            className="hud-button px-2.5 py-2 text-[11px] font-bold tracking-wider uppercase"
          >
            {profile ? t("account") : t("signIn")}
          </button>
        </div>
      </div>

      <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
        <Currency
          icon={Coins}
          amount={battleCoins}
          tone="text-gold"
          label={t("battleCoins")}
          onClick={() => setActiveModal("customize")}
        />
        <Currency
          icon={Gem}
          amount={battleGems}
          tone="text-diamond"
          label={t("battleGems")}
          onClick={() => setActiveModal("customize")}
        />
        {isAdmin ? (
          <IconButton
            icon={ShieldAlert}
            label={t("adminDashboard")}
            onClick={() => setActiveModal("admin")}
            className="border-rose-500/70 text-rose-300"
          />
        ) : null}
        <IconButton icon={HelpCircle} label={t("tutorial")} onClick={() => setTutorialOpen(true)} />
        <IconButton icon={Users} label={t("friends")} onClick={() => setPanel("friends")} />
        <SettingsButton />
      </div>
    </div>
  );
}

interface SideAction {
  id: string;
  labelKey:
    | "customize"
    | "store"
    | "weapons"
    | "missions"
    | "achievements"
    | "battlePass"
    | "events"
    | "rewards"
    | "tournaments"
    | "replays";
  icon: LucideIcon;
  modal?: HubModal;
  missionsTab?: MissionsTab;
  panel?: "weapons";
  badge?: boolean;
}

const LEFT_MENU: readonly SideAction[] = [
  { id: "customize", labelKey: "customize", icon: Shirt, modal: "customize" },
  { id: "store", labelKey: "store", icon: ShoppingBag, modal: "customize" },
  { id: "weapons", labelKey: "weapons", icon: Crosshair, panel: "weapons" },
  { id: "tournaments", labelKey: "tournaments", icon: Trophy, modal: "tournaments" },
  { id: "replays", labelKey: "replays", icon: Film, modal: "replays" },
];

const RIGHT_MENU: readonly SideAction[] = [
  { id: "missions", labelKey: "missions", icon: Target, missionsTab: "daily" },
  { id: "achievements", labelKey: "achievements", icon: Award, missionsTab: "achievements" },
  { id: "battlePass", labelKey: "battlePass", icon: Crown, missionsTab: "battlepass" },
  { id: "events", labelKey: "events", icon: CalendarDays, missionsTab: "events" },
  { id: "rewards", labelKey: "rewards", icon: Gift, missionsTab: "rewards", badge: true },
];

function SideMenus() {
  const t = useT();
  const setPanel = useGame((s) => s.setPanel);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const openMissionsTab = useGame((s) => s.openMissionsTab);
  const unclaimedCount = useMissions((s) => s.getUnclaimedCount());

  function trigger(item: SideAction) {
    if (item.missionsTab) openMissionsTab(item.missionsTab);
    else if (item.modal) setActiveModal(item.modal);
    else if (item.panel) setPanel(item.panel);
  }

  return (
    <div className="flex min-h-0 flex-1 items-center justify-between gap-2">
      <nav className="pointer-events-auto flex w-fit flex-col gap-1.5">
        {LEFT_MENU.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={t(item.labelKey)}
              onClick={() => trigger(item)}
              className="hud-button hud-cut flex items-center gap-2.5 p-2 font-display text-xl leading-none tracking-wide uppercase md:w-44 md:px-3.5 md:text-2xl"
            >
              <Icon className="size-4 shrink-0 text-primary md:size-5" strokeWidth={2.2} />
              <span className="hidden pt-1 md:block">{t(item.labelKey)}</span>
            </button>
          );
        })}
      </nav>

      <nav className="pointer-events-auto flex w-fit flex-col gap-1.5">
        {RIGHT_MENU.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={t(item.labelKey)}
              onClick={() => trigger(item)}
              className="hud-button hud-cut relative flex items-center justify-end gap-2.5 p-2 font-display text-xl leading-none tracking-wide uppercase md:w-44 md:px-3.5 md:text-2xl"
            >
              <span className="hidden pt-1 md:block">{t(item.labelKey)}</span>
              <Icon className="size-4 shrink-0 text-primary md:size-5" strokeWidth={2.2} />
              {item.badge && unclaimedCount > 0 ? (
                <span className="absolute -top-1.5 -left-1.5 grid size-5 place-items-center bg-primary font-sans text-[10px] font-black text-primary-foreground">
                  {unclaimedCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function CharacterPicker() {
  const t = useT();
  const cycleSkin = useGame((s) => s.cycleSkin);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-center gap-[min(46vw,22rem)]">
      <IconButton
        icon={ChevronLeft}
        label={t("previous")}
        onClick={() => cycleSkin(-1)}
        className="pointer-events-auto"
      />
      <IconButton
        icon={ChevronRight}
        label={t("next")}
        onClick={() => cycleSkin(1)}
        className="pointer-events-auto"
      />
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
    <div className="absolute inset-0 flex flex-col gap-3 p-3 duration-700 animate-in fade-in sm:p-6">
      <TopBar />
      <SideMenus />
      <CharacterPicker />
      <BottomBar />
    </div>
  );
}
