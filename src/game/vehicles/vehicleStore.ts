import { create } from "zustand";

import { WATER_Y } from "../map/mapData";
import { getWalkableSurfaceHeight } from "../map/mapTerrain";
import { playerRuntime } from "../map/playerState";
import {
  VEHICLE_SPAWN_POINTS,
  VEHICLE_SPECS,
  type VehicleKind,
  type VehicleSnapshot,
} from "./vehicleData";

export type VehicleRuntime = {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steer: number;
  wheelSpin: number;
  fuel: number;
  health: number;
  driverId: string | null;
  passengerIds: string[];
  braking: boolean;
  headlights: boolean;
  // Multiplayer interpolation targets
  tx: number;
  ty: number;
  tz: number;
  tYaw: number;
  tSpeed: number;
  tSteer: number;
};

export type TouchDriveInput = {
  accel: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  handbrake: boolean;
};

export const touchDriveInput: TouchDriveInput = {
  accel: false,
  brake: false,
  steerLeft: false,
  steerRight: false,
  handbrake: false,
};

const vehicleMap = new Map<string, VehicleRuntime>();
const idListeners = new Set<(ids: string[]) => void>();

function notifyVehicleIds() {
  const ids = Array.from(vehicleMap.keys());
  for (const fn of idListeners) fn(ids);
}

export function subscribeVehicleIds(fn: (ids: string[]) => void): () => void {
  idListeners.add(fn);
  fn(Array.from(vehicleMap.keys()));
  return () => {
    idListeners.delete(fn);
  };
}

export function getVehicleRuntime(id: string): VehicleRuntime | undefined {
  return vehicleMap.get(id);
}

export function getVehiclesIterable(): IterableIterator<VehicleRuntime> {
  return vehicleMap.values();
}

export function clearVehicles() {
  vehicleMap.clear();
  notifyVehicleIds();
  useVehicles.setState({
    activeVehicleId: null,
    nearbyVehicleId: null,
    hudSpeedKmh: 0,
    hudFuel: 100,
    hudHealth: 100,
    hudMaxHealth: 100,
    hudVehicleName: "",
    hudSeatsUsed: 0,
    hudSeatsMax: 4,
    hudHeadlights: true,
  });
}

type VehicleMultiplayerHandlers = {
  isMultiplayer: () => boolean;
  sendEnter: (vehicleId: string) => void;
  sendExit: (vehicleId: string) => void;
  sendState: (payload: {
    vehicleId: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    steer: number;
    fuel: number;
    braking: boolean;
    headlights: boolean;
  }) => void;
};

let mpVehicleHandlers: VehicleMultiplayerHandlers | null = null;

export function registerVehicleMultiplayerHandlers(handlers: VehicleMultiplayerHandlers) {
  mpVehicleHandlers = handlers;
}

export function initSoloVehicles() {
  vehicleMap.clear();
  for (const sp of VEHICLE_SPAWN_POINTS) {
    const spec = VEHICLE_SPECS[sp.kind];
    const y = Math.max(WATER_Y + 0.15, getWalkableSurfaceHeight(sp.x, sp.z));
    vehicleMap.set(sp.id, {
      id: sp.id,
      kind: sp.kind,
      x: sp.x,
      y,
      z: sp.z,
      yaw: sp.yaw,
      pitch: 0,
      roll: 0,
      speed: 0,
      steer: 0,
      wheelSpin: 0,
      fuel: spec.maxFuel,
      health: spec.maxHealth,
      driverId: null,
      passengerIds: [],
      braking: false,
      headlights: true,
      tx: sp.x,
      ty: y,
      tz: sp.z,
      tYaw: sp.yaw,
      tSpeed: 0,
      tSteer: 0,
    });
  }
  notifyVehicleIds();
  useVehicles.setState({ activeVehicleId: null, nearbyVehicleId: null });
}

export function applyServerVehiclesSnapshot(snaps: VehicleSnapshot[], selfPlayerId: string | null) {
  let membershipChanged = false;
  const seen = new Set<string>();
  let myVehicleId: string | null = null;

  for (const snap of snaps) {
    seen.add(snap.id);
    if (
      selfPlayerId !== null &&
      (snap.driverId === selfPlayerId || snap.passengerIds.includes(selfPlayerId))
    ) {
      myVehicleId = snap.id;
    }
    const existing = vehicleMap.get(snap.id);
    if (!existing) {
      vehicleMap.set(snap.id, {
        id: snap.id,
        kind: snap.kind,
        x: snap.x,
        y: snap.y,
        z: snap.z,
        yaw: snap.yaw,
        pitch: 0,
        roll: 0,
        speed: snap.speed,
        steer: snap.steer,
        wheelSpin: 0,
        fuel: snap.fuel,
        health: snap.health,
        driverId: snap.driverId,
        passengerIds: [...snap.passengerIds],
        braking: snap.braking,
        headlights: snap.headlights,
        tx: snap.x,
        ty: snap.y,
        tz: snap.z,
        tYaw: snap.yaw,
        tSpeed: snap.speed,
        tSteer: snap.steer,
      });
      membershipChanged = true;
    } else {
      const iAmDriver = selfPlayerId !== null && snap.driverId === selfPlayerId;
      existing.driverId = snap.driverId;
      existing.passengerIds = [...snap.passengerIds];
      existing.health = snap.health;
      if (!iAmDriver) {
        existing.tx = snap.x;
        existing.ty = snap.y;
        existing.tz = snap.z;
        existing.tYaw = snap.yaw;
        existing.tSpeed = snap.speed;
        existing.tSteer = snap.steer;
        existing.fuel = snap.fuel;
        existing.braking = snap.braking;
        existing.headlights = snap.headlights;
      }
    }
  }

  for (const id of Array.from(vehicleMap.keys())) {
    if (!seen.has(id)) {
      vehicleMap.delete(id);
      membershipChanged = true;
    }
  }

  if (membershipChanged) notifyVehicleIds();

  if (useVehicles.getState().activeVehicleId !== myVehicleId) {
    useVehicles.setState({ activeVehicleId: myVehicleId });
  }
}

export function emitActiveVehicleState(v: VehicleRuntime) {
  if (!mpVehicleHandlers?.isMultiplayer()) return;
  mpVehicleHandlers.sendState({
    vehicleId: v.id,
    x: v.x,
    y: v.y,
    z: v.z,
    yaw: v.yaw,
    speed: v.speed,
    steer: v.steer,
    fuel: v.fuel,
    braking: v.braking,
    headlights: v.headlights,
  });
}

type VehiclesStoreState = {
  activeVehicleId: string | null;
  nearbyVehicleId: string | null;
  hudSpeedKmh: number;
  hudFuel: number;
  hudHealth: number;
  hudMaxHealth: number;
  hudVehicleName: string;
  hudSeatsUsed: number;
  hudSeatsMax: number;
  hudHeadlights: boolean;

  setNearbyVehicleId: (id: string | null) => void;
  setActiveVehicleId: (id: string | null) => void;
  syncHudFromRuntime: (v: VehicleRuntime) => void;
  toggleHeadlights: () => void;
  tryEnterVehicle: (vehicleId: string) => boolean;
  exitCurrentVehicle: () => void;
};

export const useVehicles = create<VehiclesStoreState>()((set, get) => ({
  activeVehicleId: null,
  nearbyVehicleId: null,
  hudSpeedKmh: 0,
  hudFuel: 100,
  hudHealth: 100,
  hudMaxHealth: 100,
  hudVehicleName: "",
  hudSeatsUsed: 0,
  hudSeatsMax: 4,
  hudHeadlights: true,

  setNearbyVehicleId: (nearbyVehicleId) => {
    if (get().nearbyVehicleId !== nearbyVehicleId) set({ nearbyVehicleId });
  },

  setActiveVehicleId: (activeVehicleId) => set({ activeVehicleId }),

  syncHudFromRuntime: (v) => {
    const spec = VEHICLE_SPECS[v.kind];
    const kmh = Math.round(Math.abs(v.speed) * 3.6);
    const fuel = Math.round(v.fuel);
    const health = Math.round(v.health);
    const seatsUsed = (v.driverId ? 1 : 0) + v.passengerIds.length;
    set({
      hudSpeedKmh: kmh,
      hudFuel: fuel,
      hudHealth: health,
      hudMaxHealth: spec.maxHealth,
      hudVehicleName: spec.name,
      hudSeatsUsed: seatsUsed,
      hudSeatsMax: spec.seats,
      hudHeadlights: v.headlights,
    });
  },

  toggleHeadlights: () => {
    const id = get().activeVehicleId;
    if (!id) return;
    const v = vehicleMap.get(id);
    if (!v) return;
    v.headlights = !v.headlights;
    set({ hudHeadlights: v.headlights });
  },

  tryEnterVehicle: (vehicleId) => {
    const s = get();
    if (s.activeVehicleId !== null) return false;
    const v = vehicleMap.get(vehicleId);
    if (!v || v.health <= 0) return false;
    const spec = VEHICLE_SPECS[v.kind];
    const dist = Math.hypot(v.x - playerRuntime.x, v.z - playerRuntime.z);
    if (dist > spec.radius + 4.2) return false;

    if (mpVehicleHandlers?.isMultiplayer()) {
      mpVehicleHandlers.sendEnter(vehicleId);
      return true;
    }

    // Prevent entering if vehicle is completely occupied
    const totalSeats = (v.driverId ? 1 : 0) + v.passengerIds.length;
    if (totalSeats >= spec.seats || (v.driverId !== null && v.driverId !== "local")) {
      return false;
    }

    v.driverId = "local";
    set({
      activeVehicleId: v.id,
      nearbyVehicleId: null,
      hudVehicleName: spec.name,
      hudSpeedKmh: 0,
      hudFuel: Math.round(v.fuel),
      hudHealth: Math.round(v.health),
      hudMaxHealth: spec.maxHealth,
      hudSeatsUsed: 1,
      hudSeatsMax: spec.seats,
      hudHeadlights: v.headlights,
    });
    return true;
  },

  exitCurrentVehicle: () => {
    const id = get().activeVehicleId;
    if (!id) return;
    const v = vehicleMap.get(id);

    if (mpVehicleHandlers?.isMultiplayer()) {
      mpVehicleHandlers.sendExit(id);
    }

    if (v) {
      if (v.driverId === "local") v.driverId = null;
      v.braking = true;
      // Place player cleanly beside the left side of the vehicle
      const spec = VEHICLE_SPECS[v.kind];
      const sideX = v.x - Math.cos(v.yaw) * (spec.radius + 1.15);
      const sideZ = v.z + Math.sin(v.yaw) * (spec.radius + 1.15);
      const sideY = Math.max(WATER_Y + 0.15, getWalkableSurfaceHeight(sideX, sideZ));
      playerRuntime.x = sideX;
      playerRuntime.y = sideY;
      playerRuntime.z = sideZ;
      playerRuntime.vx = 0;
      playerRuntime.vy = 0;
      playerRuntime.vz = 0;
      playerRuntime.grounded = true;
    }
    set({ activeVehicleId: null, hudSpeedKmh: 0 });
  },
}));
