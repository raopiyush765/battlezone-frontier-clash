import { Environment, Lightformer } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

import { AiOpponentsLayer } from "../battle/AiOpponentsLayer";
import { SafeZoneDome } from "../battle/SafeZoneDome";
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
  TropicalSkyDome,
} from "./WorldEnvironment";
import { WorldLocations } from "./WorldLocations";
import { WorldTerrain } from "./WorldTerrain";
import { WorldVegetation } from "./WorldVegetation";

const DPR = { low: 1, medium: 1.5, high: 2 } as const;

function IslandWorld() {
  return (
    <>
      <color attach="background" args={[DAY_PALETTE.fog]} />
      <fogExp2 attach="fog" args={[DAY_PALETTE.fog, 0.00145]} />
      <hemisphereLight args={["#b9ddf8", "#4d593e", 0.92]} />
      <directionalLight position={[-120, 65, 110]} color="#b9d6f4" intensity={0.65} />
      <Environment resolution={64}>
        <Lightformer intensity={1.8} color="#fff3d6" position={[10, 12, -10]} scale={[20, 10, 1]} />
        <Lightformer intensity={1.0} color="#8dc5f0" position={[0, 14, 0]} rotation-x={Math.PI / 2} scale={[22, 22, 1]} />
        <Lightformer intensity={0.5} color="#7e9470" position={[0, -8, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
      </Environment>

      <TropicalSkyDome />
      <TropicalOcean />
      <RiverAndLake />
      <WorldTerrain />
      <WorldLocations />
      <WorldVegetation />
      <WorldLootLayer />
      <VehiclesLayer />
      <SafeZoneDome />
      <AiOpponentsLayer />
      <DynamicClouds />
      <SkyBirds />
      <PlayerController />
      <RemotePlayersLayer />
    </>
  );
}

export function IslandWorldScene() {
  const quality = useGame((s) => s.quality);
  return (
    <Canvas
      shadows={quality !== "low"}
      dpr={[1, DPR[quality]]}
      camera={{ fov: 55, near: 0.25, far: 2400, position: [-160, 16, 138] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <IslandWorld />
    </Canvas>
  );
}
