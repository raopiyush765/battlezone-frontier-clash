import { Loader2, Mic, MicOff, PhoneCall, PhoneOff, Search, Volume2, VolumeX, X } from "lucide-react";

import { useT } from "../i18n";
import { cancelMatchmakingQueue, joinMatchmakingQueue } from "../multiplayer/competitiveClient";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import {
  disableTeamVoiceChat,
  enableTeamVoiceChat,
  toggleVoiceMicMute,
  toggleVoiceSpeakerMute,
} from "../multiplayer/voiceChat";
import { useGame } from "../store";

/** Matchmaking queue panel for Solo, Duo & Squad automatic matching. */
export function MatchmakingQueuePanel({ disabled }: { disabled: boolean }) {
  const t = useT();
  const mode = useGame((s) => s.mode);
  const matchmaking = useMultiplayer((s) => s.matchmaking);

  return (
    <div className="grid gap-2.5 border border-primary/50 bg-primary/10 p-3.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-2xl leading-none tracking-wider text-primary-glow uppercase">
          {t("matchmaking")} · {t(mode)}
        </span>
        {matchmaking?.searching ? (
          <Loader2 className="size-4 animate-spin text-primary" />
        ) : (
          <Search className="size-4 text-primary" />
        )}
      </div>

      {matchmaking?.searching ? (
        <div className="grid gap-2">
          <div className="flex items-center justify-between text-xs font-bold text-foreground">
            <span>
              {t("searchingMatch")} ({matchmaking.queueCount}/{matchmaking.needed})
            </span>
            <span className="font-mono text-primary-glow">~{matchmaking.estimatedSec}s</span>
          </div>
          <button
            type="button"
            onClick={() => void cancelMatchmakingQueue()}
            className="hud-button flex items-center justify-center gap-1.5 border-rose-500/60 py-1.5 text-xs font-bold text-rose-300 uppercase"
          >
            <X className="size-3.5" />
            {t("cancelQueue")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => void joinMatchmakingQueue(mode)}
          className="play-button hud-cut py-2 font-display text-2xl leading-none tracking-wider uppercase disabled:opacity-50"
        >
          {t("findMatch")}
        </button>
      )}
    </div>
  );
}

/** Explicit-permission WebRTC Team Voice Chat control bar inside an active squad room. */
export function TeamVoiceChatBar() {
  const t = useT();
  const voiceEnabled = useMultiplayer((s) => s.voiceEnabled);
  const micMuted = useMultiplayer((s) => s.micMuted);
  const speakerMuted = useMultiplayer((s) => s.speakerMuted);
  const voiceError = useMultiplayer((s) => s.voiceError);
  const voicePeers = useMultiplayer((s) => s.voicePeers);

  const activePeers = Object.values(voicePeers).filter((p) => p.enabled).length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-secondary/45 px-3.5 py-2.5 text-xs">
      <div className="flex items-center gap-2">
        <span className="font-bold tracking-wider text-primary-glow uppercase">
          {t("voiceChat")}
        </span>
        <span className="text-muted-foreground">
          {voiceEnabled
            ? `Live · ${activePeers + 1} connected`
            : "Click Enable Voice to grant microphone permission"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {!voiceEnabled ? (
          <button
            type="button"
            onClick={() => void enableTeamVoiceChat()}
            className="flex items-center gap-1.5 bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white uppercase hover:bg-emerald-500"
          >
            <PhoneCall className="size-3.5" />
            {t("enableVoice")}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={toggleVoiceMicMute}
              className={`hud-button flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold uppercase ${
                micMuted ? "border-rose-500/70 text-rose-300" : "border-emerald-500/60 text-emerald-300"
              }`}
            >
              {micMuted ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
              {micMuted ? t("micMuted") : t("micOn")}
            </button>
            <button
              type="button"
              onClick={toggleVoiceSpeakerMute}
              className={`hud-button flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold uppercase ${
                speakerMuted ? "border-amber-500/70 text-amber-300" : "text-foreground"
              }`}
            >
              {speakerMuted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
              {speakerMuted ? t("speakerMuted") : t("speakerOn")}
            </button>
            <button
              type="button"
              onClick={disableTeamVoiceChat}
              className="hud-button flex items-center gap-1 border-rose-500/50 px-2.5 py-1.5 text-xs font-bold text-rose-300 uppercase"
            >
              <PhoneOff className="size-3.5" />
              {t("leaveVoice")}
            </button>
          </>
        )}
      </div>

      {voiceError ? (
        <div className="w-full text-[11px] font-semibold text-amber-300">{voiceError}</div>
      ) : null}
    </div>
  );
}
