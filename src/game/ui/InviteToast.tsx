import { Check, UserPlus, X } from "lucide-react";

import { useT } from "../i18n";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { respondToInvite } from "../multiplayer/socketClient";

export function InviteToast() {
  const t = useT();
  const invites = useMultiplayer((s) => s.invites);
  const multiplayerOpen = useMultiplayer((s) => s.multiplayerOpen);

  if (multiplayerOpen || invites.length === 0) return null;

  const latest = invites[0];
  if (!latest) return null;

  return (
    <div
      role="status"
      className="pointer-events-auto fixed top-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] border border-primary/60 bg-card/95 p-3.5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start gap-2.5">
        <UserPlus className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-widest text-primary-glow uppercase">
            {t("invitations")}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-foreground">
            {latest.fromUsername}{" "}
            <span className="font-normal text-muted-foreground">{t("invitedYou")}</span>{" "}
            {latest.roomName}
          </p>
          <p className="font-mono text-xs text-muted-foreground">{latest.roomCode}</p>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void respondToInvite(latest.id, true)}
              className="flex flex-1 items-center justify-center gap-1 bg-primary py-1.5 text-xs font-bold tracking-wider text-primary-foreground uppercase hover:brightness-110"
            >
              <Check className="size-3.5" />
              <span>{t("accept")}</span>
            </button>
            <button
              type="button"
              onClick={() => void respondToInvite(latest.id, false)}
              className="hud-button flex flex-1 items-center justify-center gap-1 py-1.5 text-xs font-bold tracking-wider uppercase"
            >
              <X className="size-3.5" />
              <span>{t("reject")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
