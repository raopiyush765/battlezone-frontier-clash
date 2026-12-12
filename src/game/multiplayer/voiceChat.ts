import { useMultiplayer } from "./multiplayerStore";
import type { VoiceSignalPayload } from "./protocol";

type SignalSender = (payload: VoiceSignalPayload) => void;
type StateSender = (enabled: boolean, muted: boolean) => void;

let localStream: MediaStream | null = null;
const peers = new Map<string, RTCPeerConnection>();
const remoteAudios = new Map<string, HTMLAudioElement>();
let sendSignalFn: SignalSender | null = null;
let sendStateFn: StateSender | null = null;

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export function registerVoiceTransport(sendSignal: SignalSender, sendState: StateSender) {
  sendSignalFn = sendSignal;
  sendStateFn = sendState;
}

function attachRemoteAudio(peerId: string, stream: MediaStream) {
  let audio = remoteAudios.get(peerId);
  if (!audio) {
    audio = new Audio();
    audio.autoplay = true;
    remoteAudios.set(peerId, audio);
  }
  audio.srcObject = stream;
  audio.muted = useMultiplayer.getState().speakerMuted;
  void audio.play().catch(() => {
    // Autoplay may wait for next click; muted toggle re-triggers playback.
  });
}

function getOrCreatePeer(peerId: string): RTCPeerConnection {
  const existing = peers.get(peerId);
  if (existing) return existing;

  const pc = new RTCPeerConnection(RTC_CONFIG);
  if (localStream) {
    for (const track of localStream.getAudioTracks()) {
      pc.addTrack(track, localStream);
    }
  }

  pc.onicecandidate = (ev) => {
    if (!ev.candidate || !sendSignalFn) return;
    sendSignalFn({
      targetId: peerId,
      kind: "ice",
      candidate: {
        candidate: ev.candidate.candidate,
        sdpMid: ev.candidate.sdpMid,
        sdpMLineIndex: ev.candidate.sdpMLineIndex,
      },
    });
  };

  pc.ontrack = (ev) => {
    const stream = ev.streams[0];
    if (stream) attachRemoteAudio(peerId, stream);
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed" || pc.connectionState === "closed") {
      closeVoicePeer(peerId);
    }
  };

  peers.set(peerId, pc);
  return pc;
}

export function closeVoicePeer(peerId: string) {
  const pc = peers.get(peerId);
  if (pc) {
    pc.close();
    peers.delete(peerId);
  }
  const audio = remoteAudios.get(peerId);
  if (audio) {
    audio.pause();
    audio.srcObject = null;
    remoteAudios.delete(peerId);
  }
}

/** Explicitly requests microphone permission and connects to current squad peers. */
export async function enableTeamVoiceChat(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    useMultiplayer.getState().setVoiceState({
      voiceEnabled: false,
      voiceError: "Voice chat requires a browser with WebRTC microphone support.",
    });
    return false;
  }

  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
    const muted = useMultiplayer.getState().micMuted;
    for (const track of localStream.getAudioTracks()) {
      track.enabled = !muted;
    }
    useMultiplayer.getState().setVoiceState({ voiceEnabled: true, voiceError: null });
    sendStateFn?.(true, muted);

    // Initiate offers to other members already in the squad room
    const mp = useMultiplayer.getState();
    const selfId = mp.playerId;
    if (mp.room && selfId && sendSignalFn) {
      for (const member of mp.room.players) {
        if (member.id === selfId || !member.connected) continue;
        const pc = getOrCreatePeer(member.id);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (offer.sdp) {
          sendSignalFn({ targetId: member.id, kind: "offer", sdp: offer.sdp });
        }
      }
    }
    return true;
  } catch {
    useMultiplayer.getState().setVoiceState({
      voiceEnabled: false,
      voiceError: "Microphone permission was denied or no microphone was found.",
    });
    return false;
  }
}

export function disableTeamVoiceChat() {
  for (const peerId of Array.from(peers.keys())) {
    closeVoicePeer(peerId);
  }
  if (localStream) {
    for (const track of localStream.getTracks()) track.stop();
    localStream = null;
  }
  useMultiplayer.getState().setVoiceState({ voiceEnabled: false, voiceError: null });
  useMultiplayer.getState().clearVoicePeers();
  sendStateFn?.(false, true);
}

export function toggleVoiceMicMute() {
  const nextMuted = !useMultiplayer.getState().micMuted;
  if (localStream) {
    for (const track of localStream.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
  }
  useMultiplayer.getState().setVoiceState({ micMuted: nextMuted });
  if (useMultiplayer.getState().voiceEnabled) {
    sendStateFn?.(true, nextMuted);
  }
}

export function toggleVoiceSpeakerMute() {
  const nextMuted = !useMultiplayer.getState().speakerMuted;
  for (const audio of remoteAudios.values()) {
    audio.muted = nextMuted;
    if (!nextMuted) {
      void audio.play().catch(() => {});
    }
  }
  useMultiplayer.getState().setVoiceState({ speakerMuted: nextMuted });
}

export async function handleIncomingVoiceSignal(payload: VoiceSignalPayload) {
  const fromId = payload.fromId;
  if (!fromId || !useMultiplayer.getState().voiceEnabled) return;

  try {
    const pc = getOrCreatePeer(fromId);
    if (payload.kind === "offer" && payload.sdp) {
      await pc.setRemoteDescription({ type: "offer", sdp: payload.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (answer.sdp && sendSignalFn) {
        sendSignalFn({ targetId: fromId, kind: "answer", sdp: answer.sdp });
      }
    } else if (payload.kind === "answer" && payload.sdp) {
      await pc.setRemoteDescription({ type: "answer", sdp: payload.sdp });
    } else if (payload.kind === "ice" && payload.candidate) {
      await pc.addIceCandidate(payload.candidate);
    }
  } catch {
    // Gracefully ignore stale ICE/SDP messages during room transitions.
  }
}
