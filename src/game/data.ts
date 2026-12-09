// Static game content. Colours here feed three.js materials, so they are hex, not CSS tokens.

export const GAME_VERSION = "v0.1.0";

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
  { name: "HAILSTORM REPEATER", type: "Assault blaster", damage: 62, rate: 85 },
  { name: "VX-9 SIDEARM", type: "Pistol", damage: 38, rate: 55 },
] as const;

export const PLAYER = { name: "Guest_Player", level: 1, gold: 1000, diamonds: 50 };

export type Quality = "low" | "medium" | "high";
export const QUALITIES: readonly Quality[] = ["low", "medium", "high"];
