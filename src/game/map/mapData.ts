export const WORLD_RADIUS = 430;
export const WORLD_SIZE = 940;
export const WATER_Y = 0;
export const LAKE_Y = 3.2;

export type LocationId =
  | "sunset-city"
  | "military-base"
  | "green-forest"
  | "desert-outpost"
  | "coastal-village"
  | "sky-mountain"
  | "harbor"
  | "power-plant";

export type MapLocation = {
  id: LocationId;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  padRadius: number;
  padHeight: number | null;
  accent: string;
  spawnOffset: [number, number];
};

export const MAP_LOCATIONS: readonly MapLocation[] = [
  {
    id: "sunset-city",
    name: "SUNSET CITY",
    subtitle: "Modern coastal skyline",
    x: -205,
    z: 90,
    radius: 78,
    padRadius: 56,
    padHeight: 7.5,
    accent: "#38bdf8",
    spawnOffset: [0, 38],
  },
  {
    id: "military-base",
    name: "MILITARY BASE",
    subtitle: "Fortified hangars & radar",
    x: 205,
    z: -145,
    radius: 74,
    padRadius: 54,
    padHeight: 11.5,
    accent: "#a3e635",
    spawnOffset: [-34, 32],
  },
  {
    id: "green-forest",
    name: "GREEN FOREST",
    subtitle: "Dense tropical jungle",
    x: -15,
    z: -35,
    radius: 85,
    padRadius: 16,
    padHeight: null,
    accent: "#22c55e",
    spawnOffset: [16, 18],
  },
  {
    id: "desert-outpost",
    name: "DESERT OUTPOST",
    subtitle: "Arid canyon settlement",
    x: -215,
    z: -145,
    radius: 72,
    padRadius: 42,
    padHeight: 12.5,
    accent: "#f59e0b",
    spawnOffset: [22, 26],
  },
  {
    id: "coastal-village",
    name: "COASTAL VILLAGE",
    subtitle: "Palm-lined beach cove",
    x: -55,
    z: 245,
    radius: 68,
    padRadius: 34,
    padHeight: 2.6,
    accent: "#fb7185",
    spawnOffset: [0, -24],
  },
  {
    id: "sky-mountain",
    name: "SKY MOUNTAIN",
    subtitle: "Highland peak & lookout",
    x: 5,
    z: -245,
    radius: 88,
    padRadius: 16,
    padHeight: null,
    accent: "#e2e8f0",
    spawnOffset: [0, 56],
  },
  {
    id: "harbor",
    name: "HARBOR",
    subtitle: "Cargo docks & freighters",
    x: 205,
    z: 185,
    radius: 76,
    padRadius: 48,
    padHeight: 2.2,
    accent: "#60a5fa",
    spawnOffset: [-32, -26],
  },
  {
    id: "power-plant",
    name: "POWER PLANT",
    subtitle: "Cooling towers & turbines",
    x: 220,
    z: 10,
    radius: 72,
    padRadius: 48,
    padHeight: 8.0,
    accent: "#fb923c",
    spawnOffset: [-36, 10],
  },
];

export const LAKE_CENTER = { x: -45, z: 75, radius: 42 };

export type Vec2 = readonly [number, number];

/** River channel flowing from mountain foothills through Emerald Lake to the southeast coast. */
export const RIVER_POINTS: readonly Vec2[] = [
  [-55, -165],
  [-65, -95],
  [-75, -15],
  [-45, 75],
  [25, 118],
  [92, 152],
  [120, 235],
  [132, 340],
];

/** Connected road network linking all 8 island locations. */
export const ROAD_PATHS: readonly (readonly Vec2[])[] = [
  // Outer scenic ring road connecting all major zones
  [
    [-205, 90],
    [-215, -30],
    [-215, -145],
    [-115, -195],
    [5, -185],
    [125, -175],
    [205, -145],
    [225, -65],
    [220, 10],
    [215, 105],
    [175, 175],
    [80, 205],
    [-55, 220],
    [-155, 170],
    [-205, 90],
  ],
  // Central east-west avenue through Green Forest across the river
  [
    [-205, 90],
    [-115, 35],
    [-15, -20],
    [95, -5],
    [220, 10],
  ],
  // North-south central highway from Sky Mountain foothills through Green Forest to Coastal Village
  [
    [5, -185],
    [-10, -105],
    [-15, -20],
    [22, 72],
    [15, 155],
    [-55, 220],
  ],
  // Mountain switchback trail up to Sky Mountain summit
  [
    [5, -185],
    [36, -212],
    [28, -242],
    [5, -245],
  ],
];

export type BridgeDef = {
  id: string;
  x: number;
  z: number;
  length: number;
  width: number;
  rotY: number;
  deckY: number;
};

/** Bridges spanning the river along the connected roads. */
export const BRIDGES: readonly BridgeDef[] = [
  { id: "bridge-west", x: -73, z: 10, length: 28, width: 9, rotY: 0.56, deckY: 6.2 },
  { id: "bridge-central", x: 16, z: 112, length: 28, width: 9, rotY: -0.25, deckY: 5.8 },
  { id: "bridge-south", x: 114, z: 196, length: 30, width: 9, rotY: 1.32, deckY: 4.8 },
];

export const DEFAULT_SPAWN: readonly [number, number] = [-160, 130];

export function getLocationById(id: LocationId): MapLocation | undefined {
  return MAP_LOCATIONS.find((l) => l.id === id);
}
