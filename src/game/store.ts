import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { MAPS, SKINS, type GameMode, type Quality } from "./data";
import type { Language } from "./i18n";

export type Screen = "title" | "lobby" | "loading";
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
      soundOn: true,
      sfxVolume: 80,
      musicVolume: 60,
      quality: "medium",
      language: "en",
      skinIndex: 0,
      mode: "solo",
      mapId: MAPS[0]?.id ?? "",
      setScreen: (screen) => set({ screen }),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      setPanel: (panel) => set({ panel }),
      setSceneReady: () => set({ sceneReady: true }),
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
