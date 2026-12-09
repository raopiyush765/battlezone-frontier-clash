import * as THREE from "three";

import { seededRandom } from "./terrain";

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  return ctx ? { canvas, ctx } : null;
}

/** Soft blob used for clouds and smoke. */
export function makePuffTexture(): THREE.Texture {
  const made = makeCanvas(256);
  if (!made) return new THREE.Texture();
  const { canvas, ctx } = made;
  const rand = seededRandom(7);
  for (let i = 0; i < 26; i++) {
    const x = 60 + rand() * 136;
    const y = 100 + rand() * 56;
    const r = 24 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.32)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Round glowing dot for the floating embers. */
export function makeDotTexture(): THREE.Texture {
  const made = makeCanvas(32);
  if (!made) return new THREE.Texture();
  const { canvas, ctx } = made;
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Greyscale grain multiplied over the terrain and rock so they do not read as flat colour. */
export function makeGrainTexture(): THREE.Texture {
  const made = makeCanvas(256);
  if (!made) return new THREE.Texture();
  const { canvas, ctx } = made;
  const rand = seededRandom(21);
  ctx.fillStyle = "#d8d8d8";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const v = 150 + Math.floor(rand() * 105);
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    const s = 1 + rand() * 3;
    ctx.fillRect(rand() * 256, rand() * 256, s, s);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Concrete landing pad with a hazard ring and deployment marking. */
export function makePadTexture(): THREE.Texture {
  const made = makeCanvas(512);
  if (!made) return new THREE.Texture();
  const { canvas, ctx } = made;
  const rand = seededRandom(5);
  ctx.fillStyle = "#4b4e50";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 50 + Math.floor(rand() * 60);
    ctx.fillStyle = `rgba(${v},${v},${v + 4},0.35)`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  ctx.strokeStyle = "rgba(20,20,20,0.5)";
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 128, 0);
    ctx.lineTo(i * 128, 512);
    ctx.moveTo(0, i * 128);
    ctx.lineTo(512, i * 128);
    ctx.stroke();
  }
  ctx.translate(256, 256);
  // Hazard ring: alternating orange and dark segments.
  for (let i = 0; i < 36; i++) {
    ctx.beginPath();
    ctx.strokeStyle = i % 2 === 0 ? "#e8872b" : "#1d1d1d";
    ctx.lineWidth = 18;
    ctx.arc(0, 0, 226, (i / 36) * Math.PI * 2, ((i + 1) / 36) * Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(236,232,220,0.75)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 150, 0, Math.PI * 2);
  ctx.stroke();
  // Chevron marking in the centre.
  ctx.lineWidth = 16;
  ctx.lineJoin = "miter";
  for (const y of [-34, 22]) {
    ctx.beginPath();
    ctx.moveTo(-70, y + 40);
    ctx.lineTo(0, y - 20);
    ctx.lineTo(70, y + 40);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
