import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { makeGrainTexture } from "../scene/textures";
import { BRIDGES, WORLD_SIZE } from "./mapData";
import { getIslandHeight, getTerrainColorRgb } from "./mapTerrain";

const TERRAIN_SEGMENTS = 196;

function buildIslandTerrainGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getIslandHeight(x, z));
  }
  geo.computeVertexNormals();

  const normal = geo.getAttribute("normal");
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slope = 1 - normal.getY(i);
    const [r, g, b] = getTerrainColorRgb(x, z, y, slope);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingSphere();
  return geo;
}

/** Arch truss bridges connecting roads cleanly across the island river. */
function RoadBridges() {
  return (
    <group>
      {BRIDGES.map((b) => (
        <group key={b.id} position={[b.x, b.deckY, b.z]} rotation-y={b.rotY}>
          {/* Main asphalt bridge deck */}
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.width, 0.7, b.length]} />
            <meshStandardMaterial color="#3c4043" roughness={0.9} />
          </mesh>
          {/* Yellow center road dash stripes */}
          {([-9, -3, 3, 9] as const).map((zOff) => (
            <mesh key={zOff} position={[0, 0.72, zOff]}>
              <boxGeometry args={[0.25, 0.04, 3.2]} />
              <meshStandardMaterial color="#eab308" roughness={0.7} />
            </mesh>
          ))}
          {/* Side steel trusses & guardrails */}
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * (b.width * 0.5 - 0.25), 0.7, 0]}>
              <mesh position={[0, 0.65, 0]} castShadow>
                <boxGeometry args={[0.35, 1.3, b.length]} />
                <meshStandardMaterial color="#64748b" roughness={0.55} metalness={0.55} />
              </mesh>
              <mesh position={[0, 2.35, 0]} castShadow>
                <boxGeometry args={[0.32, 0.35, b.length * 0.62]} />
                <meshStandardMaterial color="#b45309" roughness={0.5} metalness={0.5} />
              </mesh>
              {([-b.length * 0.3, 0, b.length * 0.3] as const).map((zPost) => (
                <mesh key={zPost} position={[0, 1.4, zPost]} castShadow>
                  <boxGeometry args={[0.38, 2.2, 0.38]} />
                  <meshStandardMaterial color="#b45309" roughness={0.5} metalness={0.5} />
                </mesh>
              ))}
            </group>
          ))}
          {/* Concrete support piers going into riverbed */}
          {([-b.length * 0.36, b.length * 0.36] as const).map((zPier) => (
            <mesh key={zPier} position={[0, -3.4, zPier]} castShadow receiveShadow>
              <boxGeometry args={[b.width * 0.88, 7.2, 2.2]} />
              <meshStandardMaterial color="#6b7280" roughness={0.92} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function WorldTerrain() {
  const terrainGeo = useMemo(() => buildIslandTerrainGeometry(), []);
  const grainTex = useMemo(() => {
    const t = makeGrainTexture();
    t.repeat.set(90, 90);
    t.needsUpdate = true;
    return t;
  }, []);

  useEffect(() => {
    return () => {
      terrainGeo.dispose();
      grainTex.dispose();
    };
  }, [terrainGeo, grainTex]);

  return (
    <group>
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial vertexColors map={grainTex} roughness={0.96} metalness={0.02} />
      </mesh>
      <RoadBridges />
    </group>
  );
}
