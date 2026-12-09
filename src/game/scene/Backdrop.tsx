import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import { SEA_Y, SKY, SUN_DIR } from "./world";

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uHorizon; uniform vec3 uMid; uniform vec3 uZenith; uniform vec3 uSun; uniform vec3 uSunDir;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.2, h));
  col = mix(col, uZenith, smoothstep(0.12, 0.75, h));
  float s = max(dot(dir, uSunDir), 0.0);
  col += uSun * (pow(s, 400.0) * 4.0 + pow(s, 30.0) * 0.5 + pow(s, 5.0) * 0.22);
  col = mix(col, uHorizon * 0.55, smoothstep(0.0, -0.25, h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SEA_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const SEA_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uDeep; uniform vec3 uSky; uniform vec3 uFog; uniform vec3 uSun; uniform vec3 uSunDir;
varying vec3 vWorld;
void main() {
  vec2 p = vWorld.xz;
  float t = uTime;
  float dist = length(cameraPosition - vWorld);
  float calm = 1.0 / (1.0 + dist * 0.015);
  float dx = cos(p.x * 0.9 + t * 1.1) * 0.07 + cos((p.x + p.y) * 0.37 + t * 0.8) * 0.08 + cos(p.x * 2.7 - t * 1.7) * 0.03;
  float dz = cos(p.y * 1.1 + t * 0.9) * 0.07 + cos((p.x + p.y) * 0.37 + t * 0.8) * 0.08 + cos(p.y * 3.1 + t * 1.4) * 0.03;
  vec3 n = normalize(vec3(-dx * calm, 1.0, -dz * calm));
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 col = mix(uDeep, uSky, clamp(fres, 0.0, 1.0) * 0.72);
  vec3 r = reflect(-uSunDir, n);
  float spec = pow(max(dot(r, v), 0.0), 90.0);
  col += uSun * spec * 1.6;
  float fog = 1.0 - exp(-dist * dist * 0.0000205);
  col = mix(col, uFog, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function SkyDome() {
  const uniforms = useMemo(
    () => ({
      uHorizon: { value: new THREE.Color(SKY.horizon) },
      uMid: { value: new THREE.Color(SKY.mid) },
      uZenith: { value: new THREE.Color(SKY.zenith) },
      uSun: { value: new THREE.Color(SKY.sun) },
      uSunDir: { value: SUN_DIR },
    }),
    [],
  );
  return (
    <mesh frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[900, 32, 16]} />
      <shaderMaterial
        vertexShader={SKY_VERT}
        fragmentShader={SKY_FRAG}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  );
}

export function Ocean() {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(SKY.seaDeep) },
      uSky: { value: new THREE.Color(SKY.seaSky) },
      uFog: { value: new THREE.Color(SKY.fog) },
      uSun: { value: new THREE.Color(SKY.sun) },
      uSunDir: { value: SUN_DIR },
    }),
    [],
  );
  useFrame(({ clock }) => {
    const time = material.current?.uniforms["uTime"];
    if (time) time.value = clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={SEA_Y}>
      <planeGeometry args={[1800, 1800]} />
      <shaderMaterial
        ref={material}
        vertexShader={SEA_VERT}
        fragmentShader={SEA_FRAG}
        uniforms={uniforms}
        fog={false}
      />
    </mesh>
  );
}
