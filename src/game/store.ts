import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { MAPS, SKINS, type GameMode, type Quality } from "./data";
import type { Language } from "./i18n";
import type { LocationId } from "./map/mapData";

export type Screen = "title" | "lobby" | "loading" | "playing";
export type CameraMode = "third-person" | "first-person";
export type Panel =
  | "store"
  | "characters"
  | "weapons"
  | "inventory"
  | "events"
  | "mail"
  | "friends"
  | "maps";

type GameState = {
  screen: Screen;
  settingsOpen: boolean;
  panel: Panel | null;
  sceneReady: boolean;
  // Island exploration HUD state (session-only)
  currentLocation: LocationId | null;
  fullMapOpen: boolean;
  cameraMode: CameraMode;
  minimapZoom: number;
  // Saved on this device.
  soundOn: boolean;
  sfxVolume: number;
  musicVolume: number;
  quality: Quality;
  language: Language;
  skinIndex: number;
  mode: GameMode;
  mapId: string;
  setScreen: (screen: Screen) => void;
  setSettingsOpen: (open: boolean) => void;
  setPanel: (panel: Panel | null) => void;
  setSceneReady: () => void;
  setCurrentLocation: (loc: LocationId | null) => void;
  setFullMapOpen: (open: boolean) => void;
  toggleFullMap: () => void;
  toggleCameraMode: () => void;
  adjustMinimapZoom: (delta: number) => void;
  toggleSound: () => void;
  setSfxVolume: (v: number) => void;
  setMusicVolume: (v: number) => void;
  setQuality: (q: Quality) => void;
  setLanguage: (l: Language) => void;
  cycleSkin: (step: number) => void;
  setSkinIndex: (i: number) => void;
  setMode: (m: GameMode) => void;
  setMapId: (id: string) => void;
};

export const useGame = create<GameState>()(
  persist(
    (set) => ({
      screen: "title",
      settingsOpen: false,
      panel: null,
      sceneReady: false,
      currentLocation: null,
      fullMapOpen: false,
      cameraMode: "third-person",
      minimapZoom: 2.2,
      soundOn: true,
      sfxVolume: 80,
      musicVolume: 60,
      quality: "medium",
      language: "en",
      skinIndex: 0,
      mode: "solo",
      mapId: MAPS[0]?.id ?? "",
      setScreen: (screen) => set({ screen, fullMapOpen: false }),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      setPanel: (panel) => set({ panel }),
      setSceneReady: () => set({ sceneReady: true }),
      setCurrentLocation: (currentLocation) => set({ currentLocation }),
      setFullMapOpen: (fullMapOpen) => set({ fullMapOpen }),
      toggleFullMap: () => set((s) => ({ fullMapOpen: !s.fullMapOpen })),
      toggleCameraMode: () =>
        set((s) => ({ cameraMode: s.cameraMode === "third-person" ? "first-person" : "third-person" })),
      adjustMinimapZoom: (delta) =>
        set((s) => ({ minimapZoom: Math.max(1.2, Math.min(4.2, Number((s.minimapZoom + delta).toFixed(2)))) })),
      toggleSound: () => set((s) => ({ soundOn: !s.soundOn })),
      setSfxVolume: (sfxVolume) => set({ sfxVolume }),
      setMusicVolume: (musicVolume) => set({ musicVolume }),
      setQuality: (quality) => set({ quality }),
      setLanguage: (language) => set({ language }),
      cycleSkin: (step) =>
        set((s) => ({ skinIndex: (s.skinIndex + step + SKINS.length) % SKINS.length })),
      setSkinIndex: (skinIndex) => set({ skinIndex }),
      setMode: (mode) => set({ mode }),
      setMapId: (mapId) => set({ mapId }),
    }),
    {
      name: "battlezone-settings",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        soundOn: s.soundOn,
        sfxVolume: s.sfxVolume,
        musicVolume: s.musicVolume,
        quality: s.quality,
        language: s.language,
        skinIndex: s.skinIndex,
        mode: s.mode,
        mapId: s.mapId,
      }),
    },
  ),
);
