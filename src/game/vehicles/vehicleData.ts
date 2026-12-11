export type VehicleKind = "jeep" | "sports" | "buggy" | "moto" | "pickup" | "armored";

export type VehicleSpec = {
  kind: VehicleKind;
  name: string;
  shortName: string;
  seats: number;
  maxSpeed: number; // m/s
  reverseSpeed: number; // m/s
  acceleration: number; // m/s^2
  brakeDecel: number; // m/s^2
  turnRate: number; // rad/s
  maxHealth: number;
  maxFuel: number;
  fuelBurnPerSec: number; // at full throttle
  radius: number; // collision radius
  cameraDist: number;
  cameraHeight: number;
  bodyColor: string;
  accentColor: string;
  enginePitch: number;
};

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  jeep: {
    kind: "jeep",
    name: "IRON TRAIL JEEP",
    shortName: "JEEP",
    seats: 4,
    maxSpeed: 28,
    reverseSpeed: 10,
    acceleration: 16,
    brakeDecel: 24,
    turnRate: 2.15,
    maxHealth: 440,
    maxFuel: 100,
    fuelBurnPerSec: 1.15,
    radius: 2.2,
    cameraDist: 8.6,
    cameraHeight: 3.4,
    bodyColor: "#4b5e3c",
    accentColor: "#f97316",
    enginePitch: 1.0,
  },
  sports: {
    kind: "sports",
    name: "APEX GT COUPE",
    shortName: "SPORTS CAR",
    seats: 2,
    maxSpeed: 39,
    reverseSpeed: 13,
    acceleration: 24,
    brakeDecel: 32,
    turnRate: 2.45,
    maxHealth: 280,
    maxFuel: 100,
    fuelBurnPerSec: 1.65,
    radius: 2.1,
    cameraDist: 8.2,
    cameraHeight: 2.9,
    bodyColor: "#ea580c",
    accentColor: "#fbbf24",
    enginePitch: 1.45,
  },
  buggy: {
    kind: "buggy",
    name: "DUNE VIPER BUGGY",
    shortName: "BUGGY",
    seats: 2,
    maxSpeed: 32,
    reverseSpeed: 11,
    acceleration: 20,
    brakeDecel: 26,
    turnRate: 2.65,
    maxHealth: 310,
    maxFuel: 100,
    fuelBurnPerSec: 1.25,
    radius: 1.9,
    cameraDist: 7.8,
    cameraHeight: 3.0,
    bodyColor: "#b48a4c",
    accentColor: "#facc15",
    enginePitch: 1.25,
  },
  moto: {
    kind: "moto",
    name: "NIGHTRUNNER BIKE",
    shortName: "MOTORCYCLE",
    seats: 2,
    maxSpeed: 36,
    reverseSpeed: 7,
    acceleration: 23,
    brakeDecel: 28,
    turnRate: 3.05,
    maxHealth: 220,
    maxFuel: 100,
    fuelBurnPerSec: 0.95,
    radius: 1.35,
    cameraDist: 6.8,
    cameraHeight: 2.6,
    bodyColor: "#1f2937",
    accentColor: "#fb923c",
    enginePitch: 1.75,
  },
  pickup: {
    kind: "pickup",
    name: "FRONTIER 4X4 PICKUP",
    shortName: "PICKUP",
    seats: 4,
    maxSpeed: 29,
    reverseSpeed: 10,
    acceleration: 15,
    brakeDecel: 23,
    turnRate: 1.95,
    maxHealth: 480,
    maxFuel: 100,
    fuelBurnPerSec: 1.3,
    radius: 2.4,
    cameraDist: 9.2,
    cameraHeight: 3.5,
    bodyColor: "#991b1b",
    accentColor: "#cbd5e1",
    enginePitch: 0.92,
  },
  armored: {
    kind: "armored",
    name: "AEGIS APC TRANSPORT",
    shortName: "ARMORED APC",
    seats: 4,
    maxSpeed: 23,
    reverseSpeed: 9,
    acceleration: 11,
    brakeDecel: 20,
    turnRate: 1.55,
    maxHealth: 760,
    maxFuel: 100,
    fuelBurnPerSec: 1.45,
    radius: 2.8,
    cameraDist: 10.6,
    cameraHeight: 4.1,
    bodyColor: "#334155",
    accentColor: "#38bdf8",
    enginePitch: 0.72,
  },
};

export type VehicleSpawnPoint = {
  id: string;
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
  area: string;
};

/**
 * Configurable vehicle spawn points across Roads, Garages, Military Base, Villages,
 * Harbor, Desert Outpost, Power Plant, and right beside Sunset City spawn for immediate driving.
 */
export const VEHICLE_SPAWN_POINTS: readonly VehicleSpawnPoint[] = [
  // Immediate access near default Sunset City drop (-160, 130)
  { id: "veh-sunset-jeep", kind: "jeep", x: -151, z: 121, yaw: 0.65, area: "Sunset City" },
  { id: "veh-sunset-sports", kind: "sports", x: -169, z: 116, yaw: 0.3, area: "Sunset City Garage" },
  { id: "veh-sunset-moto", kind: "moto", x: -195, z: 128, yaw: 1.2, area: "Sunset Boulevard" },
  // Military Base
  { id: "veh-mil-armored", kind: "armored", x: 174, z: -120, yaw: -1.4, area: "Military Base Hangar" },
  { id: "veh-mil-jeep", kind: "jeep", x: 215, z: -112, yaw: -2.2, area: "Military Base Gate" },
  // Desert Outpost
  { id: "veh-desert-buggy", kind: "buggy", x: -188, z: -125, yaw: 1.1, area: "Desert Outpost" },
  { id: "veh-desert-pickup", kind: "pickup", x: -212, z: -98, yaw: 0.1, area: "Desert Canyon Road" },
  // Coastal Village
  { id: "veh-coast-moto", kind: "moto", x: -58, z: 216, yaw: -0.9, area: "Coastal Village" },
  { id: "veh-coast-buggy", kind: "buggy", x: -25, z: 224, yaw: 0.5, area: "Beach Road" },
  // Harbor
  { id: "veh-harbor-pickup", kind: "pickup", x: 175, z: 162, yaw: -1.8, area: "Harbor Docks" },
  { id: "veh-harbor-sports", kind: "sports", x: 145, z: 192, yaw: -1.2, area: "Harbor Ring Road" },
  // Power Plant
  { id: "veh-power-armored", kind: "armored", x: 185, z: 22, yaw: -2.5, area: "Power Plant Yard" },
  // Green Forest & Central Highway
  { id: "veh-forest-jeep", kind: "jeep", x: -10, z: -18, yaw: 0.4, area: "Green Forest Crossroads" },
  // Sky Mountain Foothills
  { id: "veh-mountain-buggy", kind: "buggy", x: 8, z: -182, yaw: 2.4, area: "Sky Mountain Trailhead" },
];

export type VehicleSnapshot = {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steer: number;
  fuel: number;
  health: number;
  driverId: string | null;
  passengerIds: string[];
  braking: boolean;
  headlights: boolean;
};

export function isVehicleKind(v: unknown): v is VehicleKind {
  return (
    v === "jeep" ||
    v === "sports" ||
    v === "buggy" ||
    v === "moto" ||
    v === "pickup" ||
    v === "armored"
  );
}
