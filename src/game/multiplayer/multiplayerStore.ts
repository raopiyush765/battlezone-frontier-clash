import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type {
  AdminOverviewPayload,
  FriendEntry,
  MatchmakingStatusPayload,
  RoomInvite,
  RoomState,
  RoomSummary,
  TournamentRecord,
} from "./protocol";

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

function createDefaultCallsign(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `UNIT_${num}`;
}

export interface VoicePeerState {
  enabled: boolean;
  muted: boolean;
}

type MultiplayerState = {
  // Persisted locally
  username: string;
  savedFriends: string[];
  recentPlayers: string[];
  // Live session state
  connectionStatus: ConnectionStatus;
  pingMs: number | null;
  playerId: string | null;
  friends: FriendEntry[];
  invites: RoomInvite[];
  publicRooms: RoomSummary[];
  room: RoomState | null;
  inMultiplayerMatch: boolean;
  multiplayerOpen: boolean;
  networkError: string | null;
  remotePlayerCount: number;
  matchmaking: MatchmakingStatusPayload | null;
  voiceEnabled: boolean;
  micMuted: boolean;
  speakerMuted: boolean;
  voiceError: string | null;
  voicePeers: Record<string, VoicePeerState>;
  tournaments: TournamentRecord[];
  adminOverview: AdminOverviewPayload | null;

  // Actions
  setUsername: (name: string) => void;
  setSavedFriends: (friends: string[]) => void;
  addRecentPlayer: (username: string) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
  setPingMs: (ms: number | null) => void;
  setSession: (playerId: string, username: string) => void;
  setFriends: (friends: FriendEntry[]) => void;
  addInvite: (invite: RoomInvite) => void;
  removeInvite: (inviteId: string) => void;
  clearInvites: () => void;
  setPublicRooms: (rooms: RoomSummary[]) => void;
  setRoom: (room: RoomState | null) => void;
  setInMultiplayerMatch: (inMatch: boolean) => void;
  setMultiplayerOpen: (open: boolean) => void;
  setNetworkError: (err: string | null) => void;
  setRemotePlayerCount: (count: number) => void;
  setMatchmaking: (status: MatchmakingStatusPayload | null) => void;
  setVoiceState: (patch: Partial<{ voiceEnabled: boolean; micMuted: boolean; speakerMuted: boolean; voiceError: string | null }>) => void;
  setVoicePeer: (playerId: string, state: VoicePeerState) => void;
  clearVoicePeers: () => void;
  setTournaments: (list: TournamentRecord[]) => void;
  setAdminOverview: (overview: AdminOverviewPayload | null) => void;
  resetSessionOnDisconnect: () => void;
};

export const useMultiplayer = create<MultiplayerState>()(
  persist(
    (set) => ({
      username: createDefaultCallsign(),
      savedFriends: [],
      recentPlayers: [],
      connectionStatus: "disconnected",
      pingMs: null,
      playerId: null,
      friends: [],
      invites: [],
      publicRooms: [],
      room: null,
      inMultiplayerMatch: false,
      multiplayerOpen: false,
      networkError: null,
      remotePlayerCount: 0,
      matchmaking: null,
      voiceEnabled: false,
      micMuted: false,
      speakerMuted: false,
      voiceError: null,
      voicePeers: {},
      tournaments: [],
      adminOverview: null,

      setUsername: (username) => set({ username }),
      setSavedFriends: (savedFriends) => set({ savedFriends }),
      addRecentPlayer: (username) =>
        set((s) => {
          if (!username || username === s.username) return s;
          return {
            recentPlayers: [username, ...s.recentPlayers.filter((n) => n !== username)].slice(0, 12),
          };
        }),
      setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
      setPingMs: (pingMs) => set({ pingMs }),
      setSession: (playerId, username) => set({ playerId, username }),
      setFriends: (friends) =>
        set({
          friends,
          savedFriends: friends.map((f) => f.username),
        }),
      addInvite: (invite) =>
        set((s) => ({
          invites: [invite, ...s.invites.filter((i) => i.id !== invite.id)].slice(0, 6),
        })),
      removeInvite: (inviteId) =>
        set((s) => ({
          invites: s.invites.filter((i) => i.id !== inviteId),
        })),
      clearInvites: () => set({ invites: [] }),
      setPublicRooms: (publicRooms) => set({ publicRooms }),
      setRoom: (room) =>
        set((s) => {
          const recents = [...s.recentPlayers];
          if (room) {
            for (const p of room.players) {
              if (p.username !== s.username && !recents.includes(p.username)) {
                recents.unshift(p.username);
              }
            }
          }
          return { room, recentPlayers: recents.slice(0, 12) };
        }),
      setInMultiplayerMatch: (inMultiplayerMatch) => set({ inMultiplayerMatch }),
      setMultiplayerOpen: (multiplayerOpen) => set({ multiplayerOpen }),
      setNetworkError: (networkError) => set({ networkError }),
      setRemotePlayerCount: (remotePlayerCount) => set({ remotePlayerCount }),
      setMatchmaking: (matchmaking) => set({ matchmaking }),
      setVoiceState: (patch) => set((s) => ({ ...s, ...patch })),
      setVoicePeer: (playerId, state) =>
        set((s) => ({ voicePeers: { ...s.voicePeers, [playerId]: state } })),
      clearVoicePeers: () => set({ voicePeers: {} }),
      setTournaments: (tournaments) => set({ tournaments }),
      setAdminOverview: (adminOverview) => set({ adminOverview }),
      resetSessionOnDisconnect: () =>
        set({
          pingMs: null,
          room: null,
          inMultiplayerMatch: false,
          remotePlayerCount: 0,
          matchmaking: null,
          voicePeers: {},
        }),
    }),
    {
      name: "battlezone-multiplayer",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        username: s.username,
        savedFriends: s.savedFriends,
        recentPlayers: s.recentPlayers,
      }),
    },
  ),
);
