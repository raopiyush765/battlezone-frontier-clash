import { Environment, Lightformer } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

import { AiOpponentsLayer } from "../battle/AiOpponentsLayer";
import { SafeZoneDome } from "../battle/SafeZoneDome";
import { GRAPHICS_PRESETS } from "../data";
import { DynamicWeatherLayer } from "../environment/DynamicWeatherLayer";
import { RemotePlayersLayer } from "../multiplayer/RemotePlayersLayer";
import { useGame } from "../store";
import { VehiclesLayer } from "../vehicles/VehiclesLayer";
import { WorldLootLayer } from "../weapons/WorldLootLayer";
import { PlayerController } from "./PlayerController";
import {
  DAY_PALETTE,
  DynamicClouds,
  RiverAndLake,
  SkyBirds,
  TropicalOcean,
} from "./WorldEnvironment";
import { WorldLocations } from "./WorldLocations";
import { WorldTerrain } from "./WorldTerrain";
import { WorldVegetation } from "./WorldVegetation";

function IslandWorld() {
  const quality = useGame((s) => s.quality);
  const envDetail = useGame((s) => s.envDetail);
  const preset = GRAPHICS_PRESETS[quality];

  return (
    <>
      <color attach="background" args={[DAY_PALETTE.fog]} />
      <fogExp2 attach="fog" args={[DAY_PALETTE.fog, 0.00145]} />
      <DynamicWeatherLayer />
      <Environment resolution={preset.envResolution}>
        <Lightformer intensity={1.8} color="#fff3d6" position={[10, 12, -10]} scale={[20, 10, 1]} />
        <Lightformer intensity={1.0} color="#8dc5f0" position={[0, 14, 0]} rotation-x={Math.PI / 2} scale={[22, 22, 1]} />
        <Lightformer intensity={0.5} color="#7e9470" position={[0, -8, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
      </Environment>

      <TropicalOcean />
      <RiverAndLake />
      <WorldTerrain />
      <WorldLocations />
      <WorldVegetation />
      <WorldLootLayer />
      <VehiclesLayer />
      <SafeZoneDome />
      <AiOpponentsLayer />
      {envDetail !== "low" ? <DynamicClouds /> : null}
      {envDetail !== "low" ? <SkyBirds /> : null}
      <PlayerController />
      <RemotePlayersLayer />
    </>
  );
}

export function IslandWorldScene() {
  const quality = useGame((s) => s.quality);
  const shadowsEnabled = useGame((s) => s.shadowsEnabled);
  const resolutionScale = useGame((s) => s.resolutionScale);
  const preset = GRAPHICS_PRESETS[quality];
  const dprMax = Math.max(0.5, Number((preset.dprMax * (resolutionScale / 100)).toFixed(2)));

  return (
    <Canvas
      shadows={shadowsEnabled}
      dpr={[0.5, dprMax]}
      camera={{ fov: 55, near: 0.25, far: 2400, position: [-160, 16, 138] }}
      gl={{ antialias: quality !== "low", powerPreference: "high-performance" }}
    >
      <IslandWorld />
    </Canvas>
  );
}
