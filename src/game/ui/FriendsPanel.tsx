import { Check, Send, Trash2, UserPlus, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { cn } from "@/lib/utils";

import { useT } from "../i18n";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import type { FriendStatus } from "../multiplayer/protocol";
import {
  addFriend,
  connectMultiplayer,
  inviteFriend,
  removeFriend,
  respondToInvite,
} from "../multiplayer/socketClient";

function statusDotClass(status: FriendStatus): string {
  if (status === "online") return "bg-emerald-400";
  if (status === "in-room") return "bg-amber-400";
  if (status === "in-match") return "bg-sky-400";
  return "bg-zinc-500";
}

export function FriendsPanel({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const friends = useMultiplayer((s) => s.friends);
  const recentPlayers = useMultiplayer((s) => s.recentPlayers);
  const invites = useMultiplayer((s) => s.invites);
  const room = useMultiplayer((s) => s.room);
  const connectionStatus = useMultiplayer((s) => s.connectionStatus);
  const [inputName, setInputName] = useState("");
  const [busy, setBusy] = useState(false);
  const [invitedSet, setInvitedSet] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    connectMultiplayer();
  }, []);

  async function handleAddFriend(e: FormEvent) {
    e.preventDefault();
    if (!inputName.trim() || busy) return;
    setBusy(true);
    setFeedback(null);
    const res = await addFriend(inputName);
    setBusy(false);
    if (res.ok) {
      setInputName("");
    } else {
      setFeedback(res.error);
    }
  }

  async function handleInvite(username: string) {
    setFeedback(null);
    const res = await inviteFriend(username);
    if (res.ok) {
      setInvitedSet((prev) => ({ ...prev, [username]: true }));
      setTimeout(() => {
        setInvitedSet((prev) => ({ ...prev, [username]: false }));
      }, 4000);
    } else {
      setFeedback(res.error);
    }
  }

  function statusLabel(status: FriendStatus): string {
    if (status === "online") return t("online");
    if (status === "in-room") return t("inRoom");
    if (status === "in-match") return t("inMatch");
    return t("offline");
  }

  return (
    <div className={cn("flex flex-col gap-3", compact ? "text-sm" : "text-base")}>
      {/* Add friend form */}
      <form onSubmit={(e) => void handleAddFriend(e)} className="flex gap-2">
        <input
          type="text"
          value={inputName}
          onChange={(e) => setInputName(e.target.value)}
          placeholder={t("friendPlaceholder")}
          maxLength={16}
          className="min-w-0 flex-1 border border-border bg-secondary/70 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || connectionStatus !== "connected" || inputName.trim().length < 3}
          className="hud-button flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-bold tracking-wider uppercase disabled:opacity-50"
        >
          <UserPlus className="size-4 text-primary" />
          <span>{t("addFriend")}</span>
        </button>
      </form>

      {feedback ? (
        <p className="border border-destructive/40 bg-destructive/15 px-3 py-1.5 text-xs text-destructive-foreground">
          {feedback}
        </p>
      ) : null}

      {/* Incoming invitations */}
      {invites.length > 0 ? (
        <div className="grid gap-2">
          <span className="text-xs font-bold tracking-widest text-primary-glow uppercase">
            {t("invitations")} ({invites.length})
          </span>
          {invites.map((inv) => (
            <div
              key={inv.id}
              className="flex flex-wrap items-center justify-between gap-2 border border-primary/50 bg-primary/10 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-foreground">
                  {inv.fromUsername} <span className="font-normal text-muted-foreground">{t("invitedYou")}</span>{" "}
                  {inv.roomName}
                </p>
                <p className="font-mono text-xs text-primary-glow">{inv.roomCode}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void respondToInvite(inv.id, true)}
                  className="flex items-center gap-1 bg-primary px-2.5 py-1 text-xs font-bold tracking-wider text-primary-foreground uppercase hover:brightness-110"
                >
                  <Check className="size-3.5" />
                  <span>{t("accept")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void respondToInvite(inv.id, false)}
                  className="hud-button flex items-center gap-1 px-2.5 py-1 text-xs font-bold tracking-wider uppercase"
                >
                  <X className="size-3.5" />
                  <span>{t("reject")}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Friend list */}
      <div className="grid max-h-60 gap-1.5 overflow-y-auto pr-0.5">
        {friends.length === 0 ? (
          <div className="border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
            {t("noFriends")}
          </div>
        ) : (
          friends.map((friend) => {
            const canInvite = room !== null && friend.status !== "offline";
            const wasInvited = Boolean(invitedSet[friend.username]);
            return (
              <div
                key={friend.username}
                className="flex items-center justify-between gap-2 border border-border bg-secondary/45 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={cn("size-2.5 shrink-0 rounded-full", statusDotClass(friend.status))} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">{friend.username}</p>
                    <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {statusLabel(friend.status)}
                      {friend.roomCode ? ` · ${friend.roomCode}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {canInvite ? (
                    <button
                      type="button"
                      disabled={wasInvited}
                      onClick={() => void handleInvite(friend.username)}
                      className="flex items-center gap-1 bg-primary px-2.5 py-1 text-xs font-bold tracking-wider text-primary-foreground uppercase hover:brightness-110 disabled:opacity-60"
                    >
                      <Send className="size-3" />
                      <span>{wasInvited ? t("invited") : t("invite")}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`${t("remove")} ${friend.username}`}
                    onClick={() => void removeFriend(friend.username)}
                    className="hud-button grid size-7 place-items-center text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Recent Players Quick Add */}
      {recentPlayers.length > 0 ? (
        <div className="grid gap-1.5 border-t border-border/70 pt-2">
          <span className="text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
            {t("recentPlayers")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {recentPlayers
              .filter((name) => !friends.some((f) => f.username === name))
              .slice(0, 6)
              .map((name) => (
                <button
                  key={name}
                  type="button"
                  disabled={connectionStatus !== "connected"}
                  onClick={() => void addFriend(name)}
                  className="hud-button flex items-center gap-1 px-2 py-1 text-[11px] font-bold disabled:opacity-50"
                >
                  <UserPlus className="size-3 text-primary" />
                  <span>{name}</span>
                </button>
              ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
