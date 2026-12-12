import { Crown } from "lucide-react";

import { cn } from "@/lib/utils";

import { SKINS } from "../data";
import { useT } from "../i18n";
import { kickRoomPlayer, transferRoomHost } from "../multiplayer/competitiveClient";
import type { RoomState } from "../multiplayer/protocol";

export function RoomRosterGrid({
  room,
  playerId,
  isHost,
}: {
  room: RoomState;
  playerId: string | null;
  isHost: boolean;
}) {
  const t = useT();

  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {room.players.map((p) => {
        const skin = SKINS[p.skinIndex] ?? SKINS[0];
        const isSelf = p.id === playerId;
        return (
          <div
            key={p.id}
            className={cn(
              "flex items-center justify-between gap-3 border p-3",
              p.ready ? "border-emerald-500/55 bg-emerald-950/25" : "border-border bg-secondary/35",
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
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

            <div className="flex shrink-0 flex-col items-end gap-1">
              <span
                className={cn(
                  "px-2 py-1 text-[11px] font-bold tracking-wider uppercase",
                  p.ready ? "bg-emerald-500/20 text-emerald-300" : "bg-secondary text-muted-foreground",
                )}
              >
                {p.ready ? t("ready") : t("waiting")}
              </span>
              {isHost && !isSelf && room.status === "lobby" ? (
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => void transferRoomHost(p.id)}
                    className="border border-amber-500/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 uppercase"
                  >
                    {t("makeLeader")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void kickRoomPlayer(p.id)}
                    className="border border-rose-500/50 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 uppercase"
                  >
                    {t("kickPlayer")}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
