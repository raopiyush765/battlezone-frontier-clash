import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { FriendEntry, RoomInvite, RoomState, RoomSummary } from "./protocol";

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

type MultiplayerState = {
  // Persisted locally
  username: string;
  savedFriends: string[];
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

  // Actions
  setUsername: (name: string) => void;
  setSavedFriends: (friends: string[]) => void;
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
  resetSessionOnDisconnect: () => void;
};

export const useMultiplayer = create<MultiplayerState>()(
  persist(
    (set) => ({
      username: createDefaultCallsign(),
      savedFriends: [],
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

      setUsername: (username) => set({ username }),
      setSavedFriends: (savedFriends) => set({ savedFriends }),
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
      setRoom: (room) => set({ room }),
      setInMultiplayerMatch: (inMultiplayerMatch) => set({ inMultiplayerMatch }),
      setMultiplayerOpen: (multiplayerOpen) => set({ multiplayerOpen }),
      setNetworkError: (networkError) => set({ networkError }),
      setRemotePlayerCount: (remotePlayerCount) => set({ remotePlayerCount }),
      resetSessionOnDisconnect: () =>
        set({
          pingMs: null,
          room: null,
          inMultiplayerMatch: false,
          remotePlayerCount: 0,
        }),
    }),
    {
      name: "battlezone-multiplayer",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        username: s.username,
        savedFriends: s.savedFriends,
      }),
    },
  ),
);
