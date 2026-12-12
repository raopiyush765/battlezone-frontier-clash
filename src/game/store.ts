import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  GRAPHICS_PRESETS,
  MAPS,
  SKINS,
  detectRecommendedQuality,
  type DetailLevel,
  type GameMode,
  type Quality,
} from "./data";
import type { Language } from "./i18n";
import type { LocationId } from "./map/mapData";

export type Screen = "title" | "login" | "lobby" | "loading" | "playing";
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

export type HubModal =
  | "customize"
  | "profile"
  | "missions"
  | "tournaments"
  | "replays"
  | "admin"
  | "report"
  | null;

export type MissionsTab = "daily" | "weekly" | "achievements" | "battlepass" | "events" | "rewards";

type GameState = {
  screen: Screen;
  settingsOpen: boolean;
  panel: Panel | null;
  activeModal: HubModal;
  missionsTab: MissionsTab;
  reportTarget: string | null;
  sceneReady: boolean;
  // Island exploration HUD state (session-only)
  currentLocation: LocationId | null;
  fullMapOpen: boolean;
  paused: boolean;
  inventoryOpen: boolean;
  statsPanelOpen: boolean;
  cameraMode: CameraMode;
  minimapZoom: number;
  spectatorFreeCam: boolean;
  tutorialOpen: boolean;
  // Saved on this device
  soundOn: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  mouseSensitivity: number;
  cameraDistance: number;
  quality: Quality;
  shadowsEnabled: boolean;
  resolutionScale: number;
  showFps: boolean;
  weatherEffects: boolean;
  reflectionQuality: DetailLevel;
  envDetail: DetailLevel;
  hudScale: number;
  hudBottomOffset: number;
  tutorialCompleted: boolean;
  language: Language;
  skinIndex: number;
  mode: GameMode;
  mapId: string;

  setScreen: (screen: Screen) => void;
  setSettingsOpen: (open: boolean) => void;
  setPanel: (panel: Panel | null) => void;
  setActiveModal: (modal: HubModal) => void;
  openMissionsTab: (tab: MissionsTab) => void;
  openReportModal: (targetName: string | null) => void;
  setSceneReady: () => void;
  setCurrentLocation: (loc: LocationId | null) => void;
  setFullMapOpen: (open: boolean) => void;
  toggleFullMap: () => void;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setInventoryOpen: (open: boolean) => void;
  toggleInventoryOpen: () => void;
  toggleStatsPanel: () => void;
  toggleCameraMode: () => void;
  setSpectatorFreeCam: (free: boolean) => void;
  adjustMinimapZoom: (delta: number) => void;
  toggleSound: () => void;
  setMasterVolume: (v: number) => void;
  setSfxVolume: (v: number) => void;
  setMusicVolume: (v: number) => void;
  resetAudioSettings: () => void;
  setMouseSensitivity: (v: number) => void;
  setCameraDistance: (v: number) => void;
  setQuality: (q: Quality) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  setResolutionScale: (pct: number) => void;
  setShowFps: (show: boolean) => void;
  setWeatherEffects: (enabled: boolean) => void;
  setReflectionQuality: (lvl: DetailLevel) => void;
  setEnvDetail: (lvl: DetailLevel) => void;
  setHudScale: (scale: number) => void;
  setHudBottomOffset: (px: number) => void;
  resetGraphicsSettings: () => void;
  setTutorialOpen: (open: boolean) => void;
  markTutorialCompleted: () => void;
  setLanguage: (l: Language) => void;
  cycleSkin: (step: number) => void;
  setSkinIndex: (i: number) => void;
  setMode: (m: GameMode) => void;
  setMapId: (id: string) => void;
};

const DEFAULT_QUALITY = detectRecommendedQuality();
const DEFAULT_PRESET = GRAPHICS_PRESETS[DEFAULT_QUALITY];

export const useGame = create<GameState>()(
  persist(
    (set) => ({
      screen: "title",
      settingsOpen: false,
      panel: null,
      activeModal: null,
      missionsTab: "daily",
      reportTarget: null,
      sceneReady: false,
      currentLocation: null,
      fullMapOpen: false,
      paused: false,
      inventoryOpen: false,
      statsPanelOpen: false,
      cameraMode: "third-person",
      minimapZoom: 2.2,
      spectatorFreeCam: false,
      tutorialOpen: false,
      soundOn: true,
      masterVolume: 100,
      sfxVolume: 80,
      musicVolume: 60,
      mouseSensitivity: 1.0,
      cameraDistance: 6.4,
      quality: DEFAULT_QUALITY,
      shadowsEnabled: DEFAULT_PRESET.shadowsDefault,
      resolutionScale: 100,
      showFps: false,
      weatherEffects: true,
      reflectionQuality: DEFAULT_PRESET.reflectionQuality,
      envDetail: DEFAULT_PRESET.envDetail,
      hudScale: 1.0,
      hudBottomOffset: 0,
      tutorialCompleted: false,
      language: "en",
      skinIndex: 0,
      mode: "solo",
      mapId: MAPS[0]?.id ?? "",

      setScreen: (screen) =>
        set({
          screen,
          fullMapOpen: false,
          paused: false,
          inventoryOpen: false,
          statsPanelOpen: false,
          spectatorFreeCam: false,
        }),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      setPanel: (panel) => set({ panel }),
      setActiveModal: (activeModal) => set({ activeModal }),
      openMissionsTab: (missionsTab) => set({ missionsTab, activeModal: "missions" }),
      openReportModal: (reportTarget) => set({ reportTarget, activeModal: "report" }),
      setSceneReady: () => set({ sceneReady: true }),
      setCurrentLocation: (currentLocation) => set({ currentLocation }),
      setFullMapOpen: (fullMapOpen) => set({ fullMapOpen, paused: false, inventoryOpen: false }),
      toggleFullMap: () =>
        set((s) => ({
          fullMapOpen: !s.fullMapOpen,
          paused: false,
          inventoryOpen: false,
        })),
      setPaused: (paused) => set({ paused, fullMapOpen: false, inventoryOpen: false }),
      togglePaused: () =>
        set((s) => ({
          paused: !s.paused,
          fullMapOpen: false,
          inventoryOpen: false,
        })),
      setInventoryOpen: (inventoryOpen) => set({ inventoryOpen, paused: false, fullMapOpen: false }),
      toggleInventoryOpen: () =>
        set((s) => ({
          inventoryOpen: !s.inventoryOpen,
          paused: false,
          fullMapOpen: false,
        })),
      toggleStatsPanel: () => set((s) => ({ statsPanelOpen: !s.statsPanelOpen })),
      toggleCameraMode: () =>
        set((s) => ({ cameraMode: s.cameraMode === "third-person" ? "first-person" : "third-person" })),
      setSpectatorFreeCam: (spectatorFreeCam) => set({ spectatorFreeCam }),
      adjustMinimapZoom: (delta) =>
        set((s) => ({ minimapZoom: Math.max(1.2, Math.min(4.2, Number((s.minimapZoom + delta).toFixed(2)))) })),
      toggleSound: () => set((s) => ({ soundOn: !s.soundOn })),
      setMasterVolume: (masterVolume) => set({ masterVolume: Math.max(0, Math.min(100, masterVolume)) }),
      setSfxVolume: (sfxVolume) => set({ sfxVolume: Math.max(0, Math.min(100, sfxVolume)) }),
      setMusicVolume: (musicVolume) => set({ musicVolume: Math.max(0, Math.min(100, musicVolume)) }),
      resetAudioSettings: () => set({ soundOn: true, masterVolume: 100, sfxVolume: 80, musicVolume: 60 }),
      setMouseSensitivity: (v) =>
        set({ mouseSensitivity: Math.max(0.25, Math.min(2.5, Number(v.toFixed(2)))) }),
      setCameraDistance: (v) =>
        set({ cameraDistance: Math.max(3.5, Math.min(11.5, Number(v.toFixed(2)))) }),
      setQuality: (quality) => {
        const preset = GRAPHICS_PRESETS[quality];
        set({
          quality,
          shadowsEnabled: preset.shadowsDefault,
          reflectionQuality: preset.reflectionQuality,
          envDetail: preset.envDetail,
        });
      },
      setShadowsEnabled: (shadowsEnabled) => set({ shadowsEnabled }),
      setResolutionScale: (pct) => set({ resolutionScale: Math.max(50, Math.min(100, Math.round(pct))) }),
      setShowFps: (showFps) => set({ showFps }),
      setWeatherEffects: (weatherEffects) => set({ weatherEffects }),
      setReflectionQuality: (reflectionQuality) => set({ reflectionQuality }),
      setEnvDetail: (envDetail) => set({ envDetail }),
      setHudScale: (scale) => set({ hudScale: Math.max(0.85, Math.min(1.25, Number(scale.toFixed(2)))) }),
      setHudBottomOffset: (px) => set({ hudBottomOffset: Math.max(0, Math.min(40, Math.round(px))) }),
      resetGraphicsSettings: () => {
        const rec = detectRecommendedQuality();
        const preset = GRAPHICS_PRESETS[rec];
        set({
          quality: rec,
          shadowsEnabled: preset.shadowsDefault,
          resolutionScale: 100,
          showFps: false,
          weatherEffects: true,
          reflectionQuality: preset.reflectionQuality,
          envDetail: preset.envDetail,
        });
      },
      setTutorialOpen: (tutorialOpen) => set({ tutorialOpen }),
      markTutorialCompleted: () => set({ tutorialCompleted: true, tutorialOpen: false }),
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
        masterVolume: s.masterVolume,
        sfxVolume: s.sfxVolume,
        musicVolume: s.musicVolume,
        mouseSensitivity: s.mouseSensitivity,
        cameraDistance: s.cameraDistance,
        quality: s.quality,
        shadowsEnabled: s.shadowsEnabled,
        resolutionScale: s.resolutionScale,
        showFps: s.showFps,
        weatherEffects: s.weatherEffects,
        reflectionQuality: s.reflectionQuality,
        envDetail: s.envDetail,
        hudScale: s.hudScale,
        hudBottomOffset: s.hudBottomOffset,
        tutorialCompleted: s.tutorialCompleted,
        language: s.language,
        skinIndex: s.skinIndex,
        mode: s.mode,
        mapId: s.mapId,
      }),
    },
  ),
);
