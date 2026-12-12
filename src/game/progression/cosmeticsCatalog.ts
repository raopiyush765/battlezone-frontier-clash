export type CosmeticSlot = "outfit" | "headwear" | "mask" | "gloves" | "boots" | "backpack";
export type CosmeticRarity = "common" | "rare" | "epic" | "legendary";

export type CosmeticItem = {
  readonly id: string;
  readonly name: string;
  readonly slot: CosmeticSlot;
  readonly rarity: CosmeticRarity;
  readonly description: string;
  readonly priceCoins: number;
  readonly priceGems: number;
  readonly unlockLevel?: number;
  readonly primaryColor: string;
  readonly accentColor: string;
  readonly styleVariant: string;
};

export type CosmeticLoadout = {
  outfit: string | null;
  headwear: string | null;
  mask: string | null;
  gloves: string | null;
  boots: string | null;
  backpack: string | null;
  armorTint: string | null;
  accentTint: string | null;
};

export const DEFAULT_LOADOUT: CosmeticLoadout = {
  outfit: "outfit-ranger-std",
  headwear: null,
  mask: null,
  gloves: "gloves-tactical",
  boots: "boots-field",
  backpack: null,
  armorTint: null,
  accentTint: null,
};

export const RARITY_META: Record<
  CosmeticRarity,
  { label: string; border: string; badge: string; text: string }
> = {
  common: {
    label: "COMMON",
    border: "border-slate-500/60",
    badge: "bg-slate-600/30 text-slate-200",
    text: "text-slate-300",
  },
  rare: {
    label: "RARE",
    border: "border-sky-400/70",
    badge: "bg-sky-500/25 text-sky-200",
    text: "text-sky-300",
  },
  epic: {
    label: "EPIC",
    border: "border-purple-400/75",
    badge: "bg-purple-500/25 text-purple-200",
    text: "text-purple-300",
  },
  legendary: {
    label: "LEGENDARY",
    border: "border-amber-400/85",
    badge: "bg-amber-500/25 text-amber-200",
    text: "text-amber-300",
  },
};

export const COLOR_SWATCHES: readonly { id: string; name: string; hex: string }[] = [
  { id: "olive", name: "Jungle Olive", hex: "#5d6b3a" },
  { id: "sand", name: "Desert Sand", hex: "#b08a55" },
  { id: "obsidian", name: "Obsidian Stealth", hex: "#282e38" },
  { id: "frost", name: "Arctic Alloy", hex: "#c7d3db" },
  { id: "crimson", name: "Ember Crimson", hex: "#9e2d2d" },
  { id: "cobalt", name: "Tactical Cobalt", hex: "#2a568f" },
  { id: "gold", name: "Apex Gold", hex: "#c9972c" },
  { id: "emerald", name: "Viper Emerald", hex: "#2c7a5b" },
];

export const COSMETICS_CATALOG: readonly CosmeticItem[] = [
  // Outfits
  {
    id: "outfit-ranger-std",
    name: "Ranger Standard",
    slot: "outfit",
    rarity: "common",
    description: "Field-issued jungle alloy plating built for all-weather drops.",
    priceCoins: 0,
    priceGems: 0,
    primaryColor: "#5d6b3a",
    accentColor: "#2e3328",
    styleVariant: "ranger",
  },
  {
    id: "outfit-dune-raider",
    name: "Dune Raider",
    slot: "outfit",
    rarity: "rare",
    description: "Heat-reflective desert chassis favored by convoy scouts.",
    priceCoins: 600,
    priceGems: 0,
    primaryColor: "#b89056",
    accentColor: "#4f3e2b",
    styleVariant: "dune",
  },
  {
    id: "outfit-cobalt-vanguard",
    name: "Cobalt Vanguard",
    slot: "outfit",
    rarity: "epic",
    description: "Reinforced naval-ops armor with titanium trim.",
    priceCoins: 1400,
    priceGems: 0,
    primaryColor: "#2e5485",
    accentColor: "#17263d",
    styleVariant: "cobalt",
  },
  {
    id: "outfit-solar-apex",
    name: "Solar Apex Sovereign",
    slot: "outfit",
    rarity: "legendary",
    description: "Gilded prototype exo-frame forged for island champions.",
    priceCoins: 0,
    priceGems: 180,
    primaryColor: "#c8962a",
    accentColor: "#1f1d1b",
    styleVariant: "apex",
  },

  // Headwear
  {
    id: "head-recon-cap",
    name: "Recon Visor Cap",
    slot: "headwear",
    rarity: "common",
    description: "Low-profile brimmed tactical cap with comm clip.",
    priceCoins: 350,
    priceGems: 0,
    primaryColor: "#3a4533",
    accentColor: "#1f241c",
    styleVariant: "cap",
  },
  {
    id: "head-combat-helmet",
    name: "Ballistic Ops Helmet",
    slot: "headwear",
    rarity: "rare",
    description: "Composite helmet with side rail mount and NVG bracket.",
    priceCoins: 750,
    priceGems: 0,
    primaryColor: "#40484f",
    accentColor: "#f59e0b",
    styleVariant: "helmet",
  },
  {
    id: "head-desert-hood",
    name: "Nomad Tactical Hood",
    slot: "headwear",
    rarity: "epic",
    description: "Layered desert shroud shielding optics from dust storms.",
    priceCoins: 1200,
    priceGems: 0,
    primaryColor: "#9c7c54",
    accentColor: "#3b2f21",
    styleVariant: "hood",
  },
  {
    id: "head-cyber-crown",
    name: "Aegis Command Crest",
    slot: "headwear",
    rarity: "legendary",
    description: "Illuminated holographic crest worn by ranked tournament winners.",
    priceCoins: 0,
    priceGems: 140,
    primaryColor: "#e6b44c",
    accentColor: "#38bdf8",
    styleVariant: "crown",
  },

  // Masks
  {
    id: "mask-ballistic",
    name: "Ballistic Half-Mask",
    slot: "mask",
    rarity: "common",
    description: "Carbon-mesh lower faceplate for close-quarters breaches.",
    priceCoins: 400,
    priceGems: 0,
    primaryColor: "#272b30",
    accentColor: "#64748b",
    styleVariant: "halfmask",
  },
  {
    id: "mask-breather",
    name: "Storm Breather Mask",
    slot: "mask",
    rarity: "rare",
    description: "Dual-canister respirator engineered for safe-zone storms.",
    priceCoins: 850,
    priceGems: 0,
    primaryColor: "#2f3a36",
    accentColor: "#38bdf8",
    styleVariant: "breather",
  },
  {
    id: "mask-oni-visor",
    name: "Ember Cyber Visor",
    slot: "mask",
    rarity: "epic",
    description: "Tinted tactical optical visor with glowing HUD telemetry strip.",
    priceCoins: 0,
    priceGems: 95,
    primaryColor: "#14181f",
    accentColor: "#f97316",
    styleVariant: "visor",
  },

  // Gloves
  {
    id: "gloves-tactical",
    name: "Standard Grips",
    slot: "gloves",
    rarity: "common",
    description: "Textured combat grips for steady weapon control.",
    priceCoins: 0,
    priceGems: 0,
    primaryColor: "#2c3138",
    accentColor: "#1a1d21",
    styleVariant: "std",
  },
  {
    id: "gloves-ember-gauntlets",
    name: "Ember Alloy Gauntlets",
    slot: "gloves",
    rarity: "rare",
    description: "Reinforced orange-trimmed knuckles with recoil dampers.",
    priceCoins: 550,
    priceGems: 0,
    primaryColor: "#c2591d",
    accentColor: "#1c1f24",
    styleVariant: "alloy",
  },
  {
    id: "gloves-titan-cyber",
    name: "Titan Servo Gloves",
    slot: "gloves",
    rarity: "epic",
    description: "Servo-assisted precision gauntlets in stealth titanium.",
    priceCoins: 1100,
    priceGems: 0,
    primaryColor: "#38bdf8",
    accentColor: "#16202c",
    styleVariant: "servo",
  },

  // Boots
  {
    id: "boots-field",
    name: "Field Stompers",
    slot: "boots",
    rarity: "common",
    description: "All-terrain armored treads built for jungle mud and rock.",
    priceCoins: 0,
    priceGems: 0,
    primaryColor: "#464d3b",
    accentColor: "#20241d",
    styleVariant: "field",
  },
  {
    id: "boots-strider",
    name: "Strider Exo-Boots",
    slot: "boots",
    rarity: "rare",
    description: "Shock-absorbing sprint frames with tungsten toe caps.",
    priceCoins: 650,
    priceGems: 0,
    primaryColor: "#334155",
    accentColor: "#f59e0b",
    styleVariant: "strider",
  },
  {
    id: "boots-apex",
    name: "Valkyrie Thruster Boots",
    slot: "boots",
    rarity: "legendary",
    description: "Gold-trimmed high-impact drop boots with glowing heel vents.",
    priceCoins: 0,
    priceGems: 110,
    primaryColor: "#d4a038",
    accentColor: "#38bdf8",
    styleVariant: "apex",
  },

  // Backpacks
  {
    id: "pack-field",
    name: "Tactical Field Pack",
    slot: "backpack",
    rarity: "common",
    description: "Compact modular pack with canteen and ammo pouches.",
    priceCoins: 450,
    priceGems: 0,
    primaryColor: "#4f593b",
    accentColor: "#262b1f",
    styleVariant: "rucksack",
  },
  {
    id: "pack-medic",
    name: "Combat Medic Rig",
    slot: "backpack",
    rarity: "rare",
    description: "High-visibility emergency triage pack with cryo-cells.",
    priceCoins: 900,
    priceGems: 0,
    primaryColor: "#d9e2ec",
    accentColor: "#ef4444",
    styleVariant: "medic",
  },
  {
    id: "pack-supply",
    name: "Heavy Ordnance Rig",
    slot: "backpack",
    rarity: "epic",
    description: "Twin-canister armored carrier with radio whip antenna.",
    priceCoins: 1500,
    priceGems: 0,
    primaryColor: "#39414a",
    accentColor: "#f59e0b",
    styleVariant: "ordnance",
  },
  {
    id: "pack-jet",
    name: "Nova Thruster Pack",
    slot: "backpack",
    rarity: "legendary",
    description: "Twin-nozzle drop-jet chassis with glowing ion cores.",
    priceCoins: 0,
    priceGems: 160,
    primaryColor: "#262d38",
    accentColor: "#38bdf8",
    styleVariant: "jetpack",
  },
];

export function getCosmeticById(id: string | null | undefined): CosmeticItem | null {
  if (!id) return null;
  return COSMETICS_CATALOG.find((c) => c.id === id) ?? null;
}

export const MAX_PLAYER_LEVEL = 100;

export function xpForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_PLAYER_LEVEL, level));
  return (clamped - 1) * 1000;
}

export function levelFromXp(xp: number): number {
  return Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Math.max(0, xp) / 1000) + 1));
}
