import { useEffect } from "react";

import { clearMapColliders } from "./mapCollision";
import {
  HarborPort,
  MilitaryBase,
  PowerPlant,
  SkyMountainSummit,
  registerEastLocationColliders,
} from "./locations/EastLocations";
import {
  CoastalVillage,
  DesertOutpost,
  GreenForestOutpost,
  SunsetCity,
  registerWestLocationColliders,
} from "./locations/WestLocations";

export function WorldLocations() {
  useEffect(() => {
    clearMapColliders();
    registerWestLocationColliders();
    registerEastLocationColliders();
    return () => {
      clearMapColliders();
    };
  }, []);

  return (
    <group>
      <SunsetCity />
      <DesertOutpost />
      <GreenForestOutpost />
      <CoastalVillage />
      <MilitaryBase />
      <SkyMountainSummit />
      <HarborPort />
      <PowerPlant />
    </group>
  );
}
