import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { playThunderClap, updateEnvironmentAudio } from "../audio";
import { GRAPHICS_PRESETS } from "../data";
import { MAP_LOCATIONS } from "../map/mapData";
import { getIslandHeight } from "../map/mapTerrain";
import { playerRuntime } from "../map/playerState";
import { useGame } from "../store";
import {
  advanceEnvironmentCycle,
  sampleEnvironmentLighting,
  useEnvironment,
} from "./weatherState";

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uHorizon;
uniform vec3 uMid;
uniform vec3 uZenith;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform float uNight;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
  col = mix(col, uZenith, smoothstep(0.18, 0.82, h));
  float s = max(dot(dir, uSunDir), 0.0);
  col += uSun * (pow(s, 520.0) * 3.6 + pow(s, 42.0) * 0.42 + pow(s, 6.0) * 0.16) * (1.0 - uNight * 0.85);
  float m = max(dot(dir, uMoonDir), 0.0);
  col += vec3(0.75, 0.86, 1.0) * (pow(m, 640.0) * 2.4 + pow(m, 40.0) * 0.18) * uNight;
  col = mix(col, uHorizon * 0.82, smoothstep(0.0, -0.2, h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const _dummy = new THREE.Object3D();
const _bgColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();

type RainDrop = {
  ox: number;
  oy: number;
  oz: number;
  speed: number;
  len: number;
};

function createRainDrops(count: number): RainDrop[] {
  let seed = 918273;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: Math.max(1, count) }, () => ({
    ox: (rand() - 0.5) * 76,
    oy: rand() * 34,
    oz: (rand() - 0.5) * 76,
    speed: 24 + rand() * 14,
    len: 0.65 + rand() * 0.55,
  }));
}

function applySceneAtmosphere(sceneObj: THREE.Scene, color: THREE.Color, fogDensity: number) {
  if (sceneObj.background instanceof THREE.Color) {
    sceneObj.background.copy(color);
  }
  if (sceneObj.fog instanceof THREE.FogExp2) {
    sceneObj.fog.color.copy(color);
    sceneObj.fog.density = fogDensity;
  }
}

/**
 * Dynamic sky, sun/moon arc, directional shadows, fog, instanced rain + puddles,
 * lightning flashes + thunder audio, and nighttime compound/street beacons.
 */
export function DynamicWeatherLayer() {
  const quality = useGame((s) => s.quality);
  const shadowsEnabled = useGame((s) => s.shadowsEnabled);
  const weatherEffects = useGame((s) => s.weatherEffects);
  const reflectionQuality = useGame((s) => s.reflectionQuality);
  const envDetail = useGame((s) => s.envDetail);

  const preset = GRAPHICS_PRESETS[quality];
  const rainCount = weatherEffects ? preset.rainCount : 0;

  const skyMatRef = useRef<THREE.ShaderMaterial>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const rainMeshRef = useRef<THREE.InstancedMesh>(null);
  const puddleMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lampGroupRef = useRef<THREE.Group>(null);
  const flashIntensityRef = useRef(0);
  const nextLightningRef = useRef(9);
  const envTimerRef = useRef(0);
  const storeSyncAccumRef = useRef(0);
  const rainDropsRef = useRef<RainDrop[]>([]);

  const skyUniforms = useMemo(
    () => ({
      uHorizon: { value: new THREE.Color("#c8e3f4") },
      uMid: { value: new THREE.Color("#5aa5e2") },
      uZenith: { value: new THREE.Color("#1c5da6") },
      uSun: { value: new THREE.Color("#fff2cc") },
      uSunDir: { value: new THREE.Vector3(0.55, 0.62, -0.56).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.55, -0.62, 0.56).normalize() },
      uNight: { value: 0 },
    }),
    [],
  );

  // Streetlight & compound beacon posts placed across the 8 island locations
  const nightBeacons = useMemo(
    () =>
      MAP_LOCATIONS.map((loc) => ({
        id: loc.id,
        x: loc.x + 8,
        y: (loc.padHeight ?? 8) + 6.5,
        z: loc.z + 8,
      })),
    [],
  );

  const rainGeo = useMemo(() => new THREE.BoxGeometry(0.025, 1, 0.025), []);
  const rainMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#cfe7ff",
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      rainGeo.dispose();
      rainMat.dispose();
    };
  }, [rainGeo, rainMat]);

  useFrame((frameState, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    envTimerRef.current += dt;
    storeSyncAccumRef.current += dt;

    const env = useEnvironment.getState();
    let activeWeather = env.weather;
    let nextWeather = env.nextWeather;
    let weatherBlend = env.weatherBlend;
    let timeOfDay = env.timeOfDay;

    // Advance solo weather + day/night locally; in multiplayer the server broadcasts authoritative state
    if (!env.serverDriven) {
      const next = advanceEnvironmentCycle(env, dt, envTimerRef.current);
      activeWeather = next.weather;
      nextWeather = next.nextWeather;
      weatherBlend = next.weatherBlend;
      timeOfDay = next.timeOfDay;
      if (storeSyncAccumRef.current >= 0.4) {
        storeSyncAccumRef.current = 0;
        env.setLocalEnvironment(next);
      }
    }

    const px = playerRuntime.x;
    const py = playerRuntime.y;
    const pz = playerRuntime.z;
    const distToCoast = Math.max(0, 390 - Math.hypot(px, pz));

    const lit = sampleEnvironmentLighting(
      timeOfDay,
      activeWeather,
      nextWeather,
      weatherBlend,
      py,
      distToCoast,
    );

    // Sync environmental audio (rain, wind, ocean surf, birds/crickets)
    if (storeSyncAccumRef.current === 0 || env.serverDriven) {
      const oceanProx = Math.max(0, Math.min(1, 1 - distToCoast / 220));
      updateEnvironmentAudio(activeWeather, timeOfDay, oceanProx);
    }

    // Lightning flash during thunderstorms
    if (weatherEffects && lit.stormIntensity > 0.35) {
      nextLightningRef.current -= dt;
      if (nextLightningRef.current <= 0) {
        flashIntensityRef.current = 1;
        nextLightningRef.current = 7 + ((envTimerRef.current * 13) % 11);
        playThunderClap(lit.stormIntensity);
      }
    }
    flashIntensityRef.current = Math.max(0, flashIntensityRef.current - dt * 4.5);
    const flash = flashIntensityRef.current;

    // Update sky shader uniforms
    if (skyMatRef.current) {
      const u = skyMatRef.current.uniforms;
      u["uHorizon"]?.value.set(lit.skyHorizon);
      u["uMid"]?.value.set(lit.skyMid);
      u["uZenith"]?.value.set(lit.skyZenith);
      u["uSun"]?.value.set(lit.sunColor);
      u["uSunDir"]?.value.set(lit.sunDir[0], lit.sunDir[1], lit.sunDir[2]);
      u["uMoonDir"]?.value.set(lit.moonDir[0], lit.moonDir[1], lit.moonDir[2]);
      if (u["uNight"]) u["uNight"].value = lit.nightFactor;
    }

    // Update scene background & fog smoothly
    _bgColor.set(lit.fogColor);
    if (flash > 0.05) _bgColor.lerp(_fogColor.set("#dbeafe"), flash * 0.55);
    applySceneAtmosphere(
      frameState.scene,
      _bgColor,
      weatherEffects ? lit.fogDensity : 0.00125,
    );

    // Update directional sun/moon light anchored around the player so shadows stay razor-sharp
    if (sunLightRef.current) {
      const dir = lit.nightFactor > 0.72 ? lit.moonDir : lit.sunDir;
      sunLightRef.current.position.set(px + dir[0] * 120, py + Math.max(18, dir[1] * 120), pz + dir[2] * 120);
      sunLightRef.current.target.position.set(px, py, pz);
      sunLightRef.current.target.updateMatrixWorld();
      _sunColor.set(lit.nightFactor > 0.72 ? "#94b8ff" : lit.sunColor);
      sunLightRef.current.color.copy(_sunColor);
      sunLightRef.current.intensity = lit.sunIntensity + flash * 3.2;
    }

    if (hemiLightRef.current) {
      _hemiSky.set(lit.hemiSky);
      _hemiGround.set(lit.hemiGround);
      hemiLightRef.current.color.copy(_hemiSky);
      hemiLightRef.current.groundColor.copy(_hemiGround);
      hemiLightRef.current.intensity = lit.hemiIntensity + flash * 1.1;
    }

    // Toggle nighttime glowing lamps/beacons automatically at dusk & night
    if (lampGroupRef.current) {
      lampGroupRef.current.visible = lit.nightFactor > 0.35 && envDetail !== "low";
    }

    // Wet puddle reflection sheen around the player during rain
    if (puddleMatRef.current) {
      const puddleOpacity =
        weatherEffects && reflectionQuality !== "low" ? lit.wetness * (reflectionQuality === "high" ? 0.32 : 0.18) : 0;
      puddleMatRef.current.opacity = puddleOpacity;
    }

    // Instanced raindrops falling around player camera
    const rainMesh = rainMeshRef.current;
    if (rainMesh && rainCount > 0) {
      const showRain = weatherEffects && lit.rainIntensity > 0.08;
      rainMesh.visible = showRain;
      if (showRain) {
        if (rainDropsRef.current.length !== rainCount) {
          rainDropsRef.current = createRainDrops(rainCount);
        }
        const rainDrops = rainDropsRef.current;
        const activeCount = Math.floor(rainCount * Math.min(1, lit.rainIntensity));
        const windX = lit.stormIntensity * 4.5 + 1.2;
        for (let i = 0; i < rainCount; i++) {
          const d = rainDrops[i];
          if (!d) continue;
          if (i >= activeCount) {
            _dummy.scale.set(0, 0, 0);
            _dummy.updateMatrix();
            rainMesh.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          d.oy -= d.speed * dt;
          d.ox += windX * dt;
          if (d.oy < -2) {
            d.oy = 28 + (i % 7);
            d.ox = ((i * 37.3) % 76) - 38;
          }
          _dummy.position.set(px + d.ox, py + d.oy, pz + d.oz);
          _dummy.rotation.set(0, 0, -windX * 0.035);
          _dummy.scale.set(1, d.len * (0.8 + lit.rainIntensity * 0.6), 1);
          _dummy.updateMatrix();
          rainMesh.setMatrixAt(i, _dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }
    }
  });

  const groundYAtZero = getIslandHeight(0, 0);

  return (
    <>
      <hemisphereLight ref={hemiLightRef} args={["#b9ddf8", "#4d593e", 0.92]} />
      <directionalLight
        ref={sunLightRef}
        position={[110, 120, -110]}
        color="#fff2cc"
        intensity={2.1}
        castShadow={shadowsEnabled}
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
        shadow-camera-left={-65}
        shadow-camera-right={65}
        shadow-camera-top={65}
        shadow-camera-bottom={-65}
        shadow-camera-near={10}
        shadow-camera-far={260}
      />

      {/* Dynamic Day/Night Sky Dome with Sun & Moon */}
      <mesh frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[1800, 32, 16]} />
        <shaderMaterial
          ref={skyMatRef}
          vertexShader={SKY_VERT}
          fragmentShader={SKY_FRAG}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      {/* Instanced Rain Streaks */}
      {rainCount > 0 ? (
        <instancedMesh
          ref={rainMeshRef}
          args={[rainGeo, rainMat, rainCount]}
          frustumCulled={false}
          visible={false}
        />
      ) : null}

      {/* Wet Road / Puddle Specular Sheen near Center Crossroads */}
      <mesh rotation-x={-Math.PI / 2} position={[0, groundYAtZero + 0.08, 0]} receiveShadow>
        <circleGeometry args={[18, 24]} />
        <meshStandardMaterial
          ref={puddleMatRef}
          color="#7ba4c4"
          roughness={0.06}
          metalness={0.85}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {/* Nighttime Streetlights & Building Beacons */}
      <group ref={lampGroupRef} visible={false}>
        {nightBeacons.map((b) => (
          <group key={b.id} position={[b.x, b.y, b.z]}>
            <mesh position={[0, -3.2, 0]}>
              <cylinderGeometry args={[0.14, 0.2, 6.4, 6]} />
              <meshStandardMaterial color="#2a3038" roughness={0.6} metalness={0.6} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.45, 8, 8]} />
              <meshStandardMaterial
                color="#ffdf9e"
                emissive="#ffae42"
                emissiveIntensity={2.8}
                roughness={0.2}
              />
            </mesh>
            <pointLight color="#ffbe6b" intensity={18} distance={36} decay={2} />
          </group>
        ))}
      </group>
    </>
  );
}
