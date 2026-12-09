import { BRIDGES, LAKE_CENTER, LAKE_Y, ROAD_PATHS, WATER_Y, WORLD_SIZE } from "./mapData";
import { getIslandHeight, getRiverDistance, getTerrainColorRgb } from "./mapTerrain";

const MAP_TEX_SIZE = 512;
let cachedMapCanvas: HTMLCanvasElement | null = null;

export function worldToMapNorm(x: number, z: number): { u: number; v: number } {
  return {
    u: (x + WORLD_SIZE * 0.5) / WORLD_SIZE,
    v: (z + WORLD_SIZE * 0.5) / WORLD_SIZE,
  };
}

export function mapNormToWorld(u: number, v: number): { x: number; z: number } {
  return {
    x: u * WORLD_SIZE - WORLD_SIZE * 0.5,
    z: v * WORLD_SIZE - WORLD_SIZE * 0.5,
  };
}

/**
 * Generates and caches a crisp 512x512 hill-shaded top-down topographic map of the 3D island
 * directly from the shared terrain heightfield, river/lake water, roads, and bridges.
 */
export function getBakedIslandMap(): HTMLCanvasElement {
  if (cachedMapCanvas) return cachedMapCanvas;

  const canvas = document.createElement("canvas");
  canvas.width = MAP_TEX_SIZE;
  canvas.height = MAP_TEX_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const img = ctx.createImageData(MAP_TEX_SIZE, MAP_TEX_SIZE);
  const data = img.data;
  const step = WORLD_SIZE / MAP_TEX_SIZE;

  for (let py = 0; py < MAP_TEX_SIZE; py++) {
    const z = (py + 0.5) * step - WORLD_SIZE * 0.5;
    for (let px = 0; px < MAP_TEX_SIZE; px++) {
      const x = (px + 0.5) * step - WORLD_SIZE * 0.5;
      const h = getIslandHeight(x, z);
      const hx = getIslandHeight(x + step, z);
      const hz = getIslandHeight(x, z + step);
      const dx = (hx - h) / step;
      const dz = (hz - h) / step;
      const slope = Math.min(1, Math.hypot(dx, dz) * 0.55);

      const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
      const riverDist = getRiverDistance(x, z);
      const inLake = lakeDist < LAKE_CENTER.radius + 4 && h < LAKE_Y;
      const inRiver = riverDist < 12 && h < (z > 195 ? WATER_Y + 0.2 : LAKE_Y);

      let r = 0;
      let g = 0;
      let b = 0;

      if (h <= WATER_Y) {
        // Ocean bathymetry shading: shallow turquoise near beach, deep azure offshore
        const depth = Math.min(1, -h / 10);
        r = Math.round(42 * (1 - depth) + 14 * depth);
        g = Math.round(145 * (1 - depth) + 54 * depth);
        b = Math.round(176 * (1 - depth) + 96 * depth);
        // Subtle foam shoreline ring
        if (h > -0.45) {
          r = Math.min(255, r + 58);
          g = Math.min(255, g + 58);
          b = Math.min(255, b + 52);
        }
      } else if (inLake || inRiver) {
        r = 46;
        g = 152;
        b = 176;
      } else {
        const [cr, cg, cb] = getTerrainColorRgb(x, z, h, slope);
        // Sun-angled topographic hill-shade (sun from NE/NW)
        const shade = Math.max(0.62, Math.min(1.22, 0.96 - dx * 0.34 - dz * 0.28));
        // Subtle elevation contour rings every 10m
        const contour = Math.abs((h % 10) - 5) > 4.65 ? 0.91 : 1;
        r = Math.min(255, Math.round(cr * 255 * shade * contour));
        g = Math.min(255, Math.round(cg * 255 * shade * contour));
        b = Math.min(255, Math.round(cb * 255 * shade * contour));
      }

      const idx = (py * MAP_TEX_SIZE + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Crisp road network overlay
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const path of ROAD_PATHS) {
    ctx.beginPath();
    path.forEach(([x, z], idx) => {
      const { u, v } = worldToMapNorm(x, z);
      const cx = u * MAP_TEX_SIZE;
      const cy = v * MAP_TEX_SIZE;
      if (idx === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.strokeStyle = "rgba(35, 38, 42, 0.85)";
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.strokeStyle = "rgba(218, 206, 182, 0.7)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Highlight bridges
  for (const b of BRIDGES) {
    const { u, v } = worldToMapNorm(b.x, b.z);
    ctx.save();
    ctx.translate(u * MAP_TEX_SIZE, v * MAP_TEX_SIZE);
    ctx.rotate(-b.rotY);
    ctx.fillStyle = "#d97706";
    ctx.fillRect(-3, -7, 6, 14);
    ctx.restore();
  }

  // Subtle tactical grid lines
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1;
  const gridSteps = 8;
  for (let i = 1; i < gridSteps; i++) {
    const p = (i / gridSteps) * MAP_TEX_SIZE;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, MAP_TEX_SIZE);
    ctx.moveTo(0, p);
    ctx.lineTo(MAP_TEX_SIZE, p);
    ctx.stroke();
  }
  ctx.restore();

  cachedMapCanvas = canvas;
  return canvas;
}
