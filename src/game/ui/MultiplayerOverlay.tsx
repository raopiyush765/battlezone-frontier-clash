import {
  Check,
  Copy,
  Crown,
  Globe,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { cn } from "@/lib/utils";

import { MODES, SKINS } from "../data";
import { useT } from "../i18n";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import {
  connectMultiplayer,
  createRoom,
  identifyPlayer,
  joinRoom,
  leaveRoom,
  quickPlayRoom,
  refreshRooms,
  setReady,
  startMatch,
  syncSkinToServer,
} from "../multiplayer/socketClient";
import { useGame } from "../store";
import { FriendsPanel } from "./FriendsPanel";

function ConnectionBadge() {
  const t = useT();
  const status = useMultiplayer((s) => s.connectionStatus);
  const pingMs = useMultiplayer((s) => s.pingMs);

  const isOnline = status === "connected";
  const label =
    status === "connected"
      ? `${t("connected")}${pingMs !== null ? ` · ${pingMs}ms` : ""}`
      : status === "connecting"
        ? t("connecting")
        : status === "reconnecting"
          ? t("reconnecting")
          : t("offline");

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 border px-2.5 py-1 text-xs font-bold tracking-wider uppercase",
        isOnline
          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
          : status === "reconnecting" || status === "connecting"
            ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
            : "border-rose-500/40 bg-rose-500/15 text-rose-300",
      )}
    >
      {isOnline ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
      <span>{label}</span>
    </div>
  );
}

function RobotSkinSwatch({ skinIndex }: { skinIndex: number }) {
  const skin = SKINS[skinIndex] ?? SKINS[0];
  return (
    <div
      className="relative grid size-11 shrink-0 place-items-center border border-border"
      style={{ backgroundColor: skin?.frame ?? "#2e3328" }}
    >
      <span
        className="size-6 border border-black/40"
        style={{ backgroundColor: skin?.armor ?? "#5d6b3a" }}
      />
      <span className="absolute right-1 bottom-1 size-1.5 rounded-full bg-zinc-950" />
      <span className="absolute bottom-1 left-1 size-1.5 rounded-full bg-zinc-950" />
    </div>
  );
}

export function MultiplayerOverlay() {
  const t = useT();
  const open = useMultiplayer((s) => s.multiplayerOpen);
  const setOpen = useMultiplayer((s) => s.setMultiplayerOpen);
  const connectionStatus = useMultiplayer((s) => s.connectionStatus);
  const playerId = useMultiplayer((s) => s.playerId);
  const username = useMultiplayer((s) => s.username);
  const publicRooms = useMultiplayer((s) => s.publicRooms);
  const room = useMultiplayer((s) => s.room);
  const networkError = useMultiplayer((s) => s.networkError);
  const setNetworkError = useMultiplayer((s) => s.setNetworkError);
  const skinIndex = useGame((s) => s.skinIndex);
  const mode = useGame((s) => s.mode);
  const setMode = useGame((s) => s.setMode);

  const [nameInput, setNameInput] = useState(username);
  const [roomName, setRoomName] = useState("Ember Squad");
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showInviteDrawer, setShowInviteDrawer] = useState(false);

  useEffect(() => {
    setNameInput(username);
  }, [username]);

  useEffect(() => {
    if (!open) return;
    connectMultiplayer();
    refreshRooms();
  }, [open]);

  useEffect(() => {
    if (open && connectionStatus === "connected") {
      syncSkinToServer(skinIndex);
    }
  }, [open, connectionStatus, skinIndex]);

  if (!open) return null;

  const isConnected = connectionStatus === "connected";
  const selfInRoom = room?.players.find((p) => p.id === playerId) ?? null;
  const isHost = room !== null && room.hostId === playerId;

  async function handleSaveName(e: FormEvent) {
    e.preventDefault();
    if (!nameInput.trim() || busy) return;
    setBusy(true);
    await identifyPlayer(nameInput);
    setBusy(false);
  }

  async function handleCreateRoom(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    await createRoom(roomName, isPrivate);
    setBusy(false);
  }

  async function handleJoinRoom(e: FormEvent) {
    e.preventDefault();
    if (!joinCode.trim() || busy) return;
    setBusy(true);
    await joinRoom(joinCode);
    setBusy(false);
  }

  async function handleQuickMatch() {
    if (busy) return;
    setBusy(true);
    await quickPlayRoom();
    setBusy(false);
  }

  async function handleToggleReady() {
    if (!selfInRoom || busy) return;
    setBusy(true);
    await setReady(!selfInRoom.ready);
    setBusy(false);
  }

  async function handleStartMatch() {
    if (!isHost || busy) return;
    setBusy(true);
    await startMatch();
    setBusy(false);
  }

  async function handleLeaveRoom() {
    if (busy) return;
    setBusy(true);
    setShowInviteDrawer(false);
    await leaveRoom();
    setBusy(false);
  }

  function handleCopyCode() {
    if (!room) return;
    void navigator.clipboard.writeText(room.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("multiplayer")}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="hud-panel flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-border bg-card/95 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <Users className="size-6 text-primary" />
            <h2 className="font-display text-3xl leading-none tracking-wider text-foreground sm:text-4xl">
              {t("multiplayer")}
            </h2>
            <ConnectionBadge />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={(e) => void handleSaveName(e)} className="flex items-center gap-1.5">
              <label htmlFor="mp-callsign" className="sr-only">
                {t("callsign")}
              </label>
              <input
                id="mp-callsign"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={16}
                disabled={room !== null}
                className="w-36 border border-border bg-secondary/75 px-2.5 py-1.5 text-xs font-bold tracking-wider text-foreground focus:border-primary focus:outline-none disabled:opacity-60"
              />
              {room === null ? (
                <button
                  type="submit"
                  disabled={!isConnected || busy || nameInput.trim() === username}
                  className="hud-button px-2.5 py-1.5 text-xs font-bold tracking-wider uppercase disabled:opacity-50"
                >
                  {t("save")}
                </button>
              ) : null}
            </form>
            <button
              type="button"
              aria-label={t("close")}
              onClick={() => setOpen(false)}
              className="hud-button grid size-9 place-items-center"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Network error banner */}
        {networkError ? (
          <div className="flex items-center justify-between gap-3 border-b border-rose-500/40 bg-rose-950/70 px-4 py-2 text-xs font-semibold text-rose-200 sm:px-6">
            <span>{networkError}</span>
            <button
              type="button"
              onClick={() => setNetworkError(null)}
              className="text-rose-200 hover:text-white"
              aria-label={t("close")}
            >
              <X className="size-4" />
            </button>
          </div>
        ) : null}

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {room === null ? (
            /* ROOM BROWSER + CREATE / JOIN + FRIENDS */
            <div className="grid gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
              {/* Left actions: Create Room + Join Room + Quick Match */}
              <div className="flex flex-col gap-4">
                {/* Create Room */}
                <form
                  onSubmit={(e) => void handleCreateRoom(e)}
                  className="grid gap-3 border border-border bg-secondary/35 p-4"
                >
                  <div className="flex items-center gap-2 font-display text-2xl leading-none tracking-wide text-primary-glow">
                    <Plus className="size-5 text-primary" />
                    <span>{t("createRoom")}</span>
                  </div>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder={t("roomName")}
                    maxLength={28}
                    className="border border-border bg-background/70 px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                  <div className="grid grid-cols-3 gap-1">
                    {MODES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={mode === m}
                        onClick={() => setMode(m)}
                        className={cn(
                          "border py-1 text-[11px] font-bold tracking-wider uppercase",
                          mode === m
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-secondary/60 text-muted-foreground",
                        )}
                      >
                        {t(m)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      aria-pressed={!isPrivate}
                      onClick={() => setIsPrivate(false)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 border py-1.5 text-xs font-bold tracking-wider uppercase",
                        !isPrivate
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-secondary/60 text-muted-foreground",
                      )}
                    >
                      <Globe className="size-3.5" />
                      <span>{t("publicRoom")}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={isPrivate}
                      onClick={() => setIsPrivate(true)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 border py-1.5 text-xs font-bold tracking-wider uppercase",
                        isPrivate
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-secondary/60 text-muted-foreground",
                      )}
                    >
                      <Lock className="size-3.5" />
                      <span>{t("privateRoom")}</span>
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={!isConnected || busy}
                    className="play-button hud-cut py-2.5 font-display text-2xl leading-none tracking-widest uppercase disabled:opacity-50"
                  >
                    {t("createRoom")}
                  </button>
                </form>

                {/* Join Room by Code */}
                <form
                  onSubmit={(e) => void handleJoinRoom(e)}
                  className="grid gap-3 border border-border bg-secondary/35 p-4"
                >
                  <div className="font-display text-2xl leading-none tracking-wide text-foreground">
                    {t("joinRoom")}
                  </div>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder={t("enterCode")}
                    maxLength={8}
                    className="border border-border bg-background/70 px-3 py-2 font-mono text-sm tracking-widest text-foreground uppercase focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!isConnected || busy || joinCode.trim().length < 4}
                    className="hud-button py-2 font-display text-2xl leading-none tracking-wider uppercase disabled:opacity-50"
                  >
                    {t("joinRoom")}
                  </button>
                </form>

                {/* Public Matchmaking Quick Play */}
                <button
                  type="button"
                  disabled={!isConnected || busy}
                  onClick={() => void handleQuickMatch()}
                  className="hud-button flex items-center justify-center gap-2 border-primary/60 py-3 font-display text-2xl leading-none tracking-wider text-primary-glow uppercase disabled:opacity-50"
                >
                  <Zap className="size-5 text-primary" />
                  <span>{t("quickMatch")}</span>
                </button>
              </div>

              {/* Right column: Public Matchmaking Rooms + Friends */}
              <div className="grid gap-5">
                {/* Public Rooms */}
                <div className="grid gap-3 border border-border bg-secondary/25 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-2xl leading-none tracking-wider text-foreground">
                      {t("publicRooms")} ({publicRooms.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => refreshRooms()}
                      className="hud-button flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold tracking-wider uppercase"
                    >
                      <RefreshCw className="size-3.5" />
                      <span>{t("refresh")}</span>
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <div className="border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                      {t("noPublicRooms")}
                    </div>
                  ) : (
                    <div className="grid max-h-52 gap-2 overflow-y-auto pr-0.5">
                      {publicRooms.map((item) => (
                        <div
                          key={item.code}
                          className="flex flex-wrap items-center justify-between gap-3 border border-border bg-secondary/50 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-display text-2xl leading-none tracking-wide text-foreground">
                                {item.name}
                              </span>
                              <span className="border border-border bg-background/70 px-1.5 py-0.5 font-mono text-[11px] text-primary-glow">
                                {item.code}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {item.mode.toUpperCase()} · {t("host")}: {item.hostName} · {item.status.toUpperCase()}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-sm font-bold text-foreground">
                              {item.playerCount}/{item.maxPlayers}
                            </span>
                            <button
                              type="button"
                              disabled={!isConnected || busy || item.playerCount >= item.maxPlayers}
                              onClick={() => void joinRoom(item.code)}
                              className="bg-primary px-3.5 py-1.5 font-display text-xl leading-none tracking-wider text-primary-foreground uppercase hover:brightness-110 disabled:opacity-50"
                            >
                              {t("joinRoom")}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Friend System */}
                <div className="grid gap-3 border border-border bg-secondary/25 p-4">
                  <h3 className="font-display text-2xl leading-none tracking-wider text-foreground">
                    {t("friends")}
                  </h3>
                  <FriendsPanel compact />
                </div>
              </div>
            </div>
          ) : (
            /* ACTIVE MULTIPLAYER ROOM LOBBY */
            <div className="grid gap-5">
              {/* Room status header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border border-border bg-secondary/40 p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-display text-3xl leading-none tracking-wide text-foreground">
                      {room.name}
                    </h3>
                    <span className="border border-primary/50 bg-primary/15 px-2 py-0.5 text-[11px] font-bold tracking-wider text-primary-glow uppercase">
                      {room.mode.toUpperCase()}
                    </span>
                    <span className="flex items-center gap-1 border border-border bg-background/70 px-2 py-0.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                      {room.isPrivate ? <Lock className="size-3" /> : <Globe className="size-3" />}
                      {room.isPrivate ? t("privateRoom") : t("publicRoom")}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
                      {t("roomCode")}:
                    </span>
                    <span className="border border-primary/50 bg-primary/15 px-2.5 py-0.5 font-mono text-sm font-bold tracking-widest text-primary-glow">
                      {room.code}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="hud-button flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold tracking-wider uppercase"
                    >
                      {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                      <span>{copied ? t("copied") : t("copyCode")}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
                      {t("players")}
                    </p>
                    <p className="font-display text-3xl leading-none text-foreground">
                      {room.players.length} / {room.maxPlayers}
                    </p>
                  </div>
                </div>
              </div>

              {/* Match countdown banner */}
              {room.status === "countdown" && room.countdown !== null ? (
                <div className="flex items-center justify-center gap-3 border border-primary bg-primary/20 px-4 py-3 text-center">
                  <span className="font-display text-2xl tracking-widest text-foreground uppercase">
                    {t("countdownTitle")}
                  </span>
                  <span className="font-display text-4xl leading-none text-primary-glow">
                    {room.countdown}s
                  </span>
                </div>
              ) : null}

              {/* Player Roster Grid */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {room.players.map((p) => {
                  const skin = SKINS[p.skinIndex] ?? SKINS[0];
                  const isSelf = p.id === playerId;
                  return (
                    <div
                      key={p.id}
                      className={cn(
                        "flex items-center justify-between gap-3 border p-3",
                        p.ready
                          ? "border-emerald-500/55 bg-emerald-950/25"
                          : "border-border bg-secondary/35",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <RobotSkinSwatch skinIndex={p.skinIndex} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-bold text-foreground">{p.username}</span>
                            {p.isHost ? (
                              <Crown className="size-3.5 shrink-0 text-amber-400" aria-label={t("host")} />
                            ) : null}
                            {isSelf ? (
                              <span className="bg-primary/25 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-primary-glow uppercase">
                                {t("you")}
                              </span>
                            ) : null}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {skin?.name} · {skin?.role}
                          </p>
                        </div>
                      </div>

                      <span
                        className={cn(
                          "shrink-0 px-2 py-1 text-[11px] font-bold tracking-wider uppercase",
                          p.ready
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-secondary text-muted-foreground",
                        )}
                      >
                        {p.ready ? t("ready") : t("waiting")}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Invite Friends Drawer */}
              {showInviteDrawer ? (
                <div className="grid gap-3 border border-primary/40 bg-secondary/35 p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-2xl leading-none tracking-wider text-primary-glow">
                      {t("inviteFriends")}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowInviteDrawer(false)}
                      className="hud-button grid size-7 place-items-center"
                      aria-label={t("close")}
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <FriendsPanel compact />
                </div>
              ) : null}

              {/* Room Actions Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleLeaveRoom()}
                    className="hud-button flex items-center gap-2 border-rose-500/40 px-4 py-2.5 font-display text-2xl leading-none tracking-wider text-rose-300 uppercase hover:border-rose-400"
                  >
                    <LogOut className="size-4" />
                    <span>{t("leaveRoom")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInviteDrawer((v) => !v)}
                    className="hud-button flex items-center gap-2 px-4 py-2.5 font-display text-2xl leading-none tracking-wider uppercase"
                  >
                    <UserPlus className="size-4 text-primary" />
                    <span>{t("inviteFriends")}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={busy || room.status === "in-match"}
                    onClick={() => void handleToggleReady()}
                    className={cn(
                      "hud-cut flex items-center gap-2 px-6 py-2.5 font-display text-2xl leading-none tracking-widest uppercase transition-all",
                      selfInRoom?.ready
                        ? "border border-emerald-400 bg-emerald-600 text-white"
                        : "hud-button border-primary/70 text-primary-glow",
                    )}
                  >
                    <ShieldCheck className="size-5" />
                    <span>{selfInRoom?.ready ? t("notReady") : t("ready")}</span>
                  </button>

                  {isHost ? (
                    <button
                      type="button"
                      disabled={busy || room.status === "in-match"}
                      onClick={() => void handleStartMatch()}
                      className="play-button hud-cut flex items-center gap-2 px-7 py-2.5 font-display text-2xl leading-none font-bold tracking-widest uppercase disabled:opacity-50"
                    >
                      <Play className="size-5 fill-current" />
                      <span>{t("startMatch")}</span>
                    </button>
                  ) : null}
                </div>
              </div>

              <p className="text-xs text-muted-foreground">{t("readyHint")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
