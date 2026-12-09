import { Environment, Lightformer } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useMemo } from "react";

import { useGame } from "../store";
import { Clouds, Embers, Helicopter, Smoke } from "./Atmosphere";
import { Ocean, SkyDome } from "./Backdrop";
import { CameraRig } from "./CameraRig";
import { Hero } from "./Hero";
import { Compound, Foreground, Island } from "./Island";
import { makeDotTexture, makeGrainTexture, makePadTexture, makePuffTexture } from "./textures";
import { SKY, SUN_DIR } from "./world";

const DPR = { low: 1, medium: 1.5, high: 2 } as const;

function World() {
  const quality = useGame((s) => s.quality);
  const textures = useMemo(
    () => ({
      puff: makePuffTexture(),
      grain: makeGrainTexture(),
      pad: makePadTexture(),
      dot: makeDotTexture(),
    }),
    [],
  );
  const shadowSize = quality === "high" ? 2048 : 1024;
  return (
    <>
      <color attach="background" args={[SKY.fog]} />
      <fogExp2 attach="fog" args={[SKY.fog, 0.0045]} />
      <hemisphereLight args={["#a9bdd0", "#3d3024", 0.75]} />
      <directionalLight
        position={[SUN_DIR.x * 40, SUN_DIR.y * 40 + 6, SUN_DIR.z * 40]}
        color="#ffb774"
        intensity={3.4}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0005}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-far={90}
      />
      <directionalLight position={[3, 4, 9]} color="#c9d8ea" intensity={1.8} />
      <Environment resolution={64}>
        <Lightformer intensity={1.6} color="#ffb070" position={[-6, 3, -8]} scale={[14, 6, 1]} />
        <Lightformer intensity={0.9} color="#9fb7d0" position={[0, 8, 4]} rotation-x={Math.PI / 2} scale={[14, 14, 1]} />
        <Lightformer intensity={0.5} color="#c8d4e0" position={[6, 2, 8]} rotation-y={Math.PI} scale={[10, 4, 1]} />
      </Environment>

      <SkyDome />
      <Ocean />
      <Island grain={textures.grain} />
      <Foreground grain={textures.grain} pad={textures.pad} />
      <Clouds puff={textures.puff} />
      <Smoke puff={textures.puff} />
      <Helicopter />
      <Embers dot={textures.dot} />
      <Suspense fallback={null}>
        <Compound />
      </Suspense>
      <Suspense fallback={null}>
        <Hero />
      </Suspense>
      <CameraRig />
    </>
  );
}

export function GameScene() {
  const quality = useGame((s) => s.quality);
  return (
    <Canvas
      shadows={quality !== "low"}
      dpr={[1, DPR[quality]]}
      camera={{ fov: 40, near: 0.1, far: 2200, position: [-1.5, 1.2, 7] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <World />
    </Canvas>
  );
}
