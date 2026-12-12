// Static game content. Colours here feed three.js materials, so they are hex, not CSS tokens.

export const GAME_VERSION = "v1.0.0";

export type Skin = {
  id: string;
  name: string;
  role: string;
  armor: string;
  frame: string;
};

export const SKINS: readonly Skin[] = [
  { id: "ranger", name: "RANGER", role: "Jungle recon unit", armor: "#5d6b3a", frame: "#2e3328" },
  { id: "dune", name: "DUNE", role: "Desert assault unit", armor: "#b08a55", frame: "#4a3f30" },
  { id: "nightops", name: "NIGHT OPS", role: "Stealth infiltrator", armor: "#2b3038", frame: "#15171b" },
  { id: "arctic", name: "ARCTIC", role: "Cold-zone sniper", armor: "#c9d2d6", frame: "#5b6670" },
];

export type GameMode = "solo" | "duo" | "squad";
export const MODES: readonly GameMode[] = ["solo", "duo", "squad"];

export type GameMap = { id: string; name: string; detail: string; available: boolean };

export const MAPS: readonly GameMap[] = [
  { id: "ember-isle", name: "EMBER ISLE", detail: "Tropical island · 8 × 8 km", available: true },
  { id: "frost-ridge", name: "FROST RIDGE", detail: "Mountain range", available: false },
  { id: "dust-canyon", name: "DUST CANYON", detail: "Desert canyon", available: false },
];

export const WEAPONS = [
  { name: "VANGUARD AR-15", type: "Assault Rifle", damage: 64, rate: 82 },
  { name: "VIPER PDW-9", type: "Submachine Gun", damage: 46, rate: 96 },
  { name: "BREACHER M870", type: "Pump Shotgun", damage: 94, rate: 34 },
  { name: "LONGSHOT X-50", type: "Bolt Sniper", damage: 98, rate: 24 },
  { name: "PULSE M9 SIDEARM", type: "Tactical Pistol", damage: 42, rate: 62 },
] as const;

export const PLAYER = { name: "Guest_Player", level: 1, gold: 1200, diamonds: 150 };

export type Quality = "low" | "medium" | "high" | "ultra";
export const QUALITIES: readonly Quality[] = ["low", "medium", "high", "ultra"];

export type DetailLevel = "low" | "medium" | "high";

export type GraphicsPreset = {
  readonly dprMax: number;
  readonly shadowMapSize: number;
  readonly rainCount: number;
  readonly foliageRatio: number;
  readonly envResolution: number;
  readonly reflectionQuality: DetailLevel;
  readonly envDetail: DetailLevel;
  readonly shadowsDefault: boolean;
};

export const GRAPHICS_PRESETS: Record<Quality, GraphicsPreset> = {
  low: {
    dprMax: 1.0,
    shadowMapSize: 512,
    rainCount: 160,
    foliageRatio: 0.45,
    envResolution: 32,
    reflectionQuality: "low",
    envDetail: "low",
    shadowsDefault: false,
  },
  medium: {
    dprMax: 1.35,
    shadowMapSize: 1024,
    rainCount: 360,
    foliageRatio: 0.72,
    envResolution: 64,
    reflectionQuality: "medium",
    envDetail: "medium",
    shadowsDefault: true,
  },
  high: {
    dprMax: 1.75,
    shadowMapSize: 2048,
    rainCount: 620,
    foliageRatio: 0.9,
    envResolution: 64,
    reflectionQuality: "high",
    envDetail: "high",
    shadowsDefault: true,
  },
  ultra: {
    dprMax: 2.0,
    shadowMapSize: 2048,
    rainCount: 900,
    foliageRatio: 1.0,
    envResolution: 128,
    reflectionQuality: "high",
    envDetail: "high",
    shadowsDefault: true,
  },
};

/** Detects hardware capabilities and suggests a safe fallback quality for weaker or software-GL devices. */
export function detectRecommendedQuality(): Quality {
  if (typeof window === "undefined" || typeof document === "undefined") return "medium";
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) return "medium";
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return "low";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer)) return "low";
    const cores = navigator.hardwareConcurrency ?? 4;
    if (cores <= 2) return "low";
    if (cores <= 4) return "medium";
    return "high";
  } catch {
    return "medium";
  }
}
