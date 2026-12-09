// Pure maths for the island shape: no React, no three.js.

function hash(ix: number, iz: number): number {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 100000) / 100000;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash(ix, iz);
  const b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1);
  const d = hash(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function fbm(x: number, z: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += valueNoise(x * freq, z * freq) * amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / 0.9375;
}

export function smoothstep(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return smooth(t);
}

function peak(x: number, z: number, px: number, pz: number, radius: number, height: number) {
  const d2 = ((x - px) ** 2 + (z - pz) ** 2) / (radius * radius);
  return Math.exp(-d2) * height;
}

/** Where the military compound sits, in island-local coordinates. */
export const BASE = { x: 8, z: 38, radius: 20, height: 2.4 };

/** Height of the island above sea level (0) at an island-local position. */
export function islandHeight(x: number, z: number): number {
  const d = Math.hypot(x / 112, z / 82);
  const mask = smoothstep(1, 0.3, d + (fbm(x * 0.03 + 9, z * 0.03) - 0.5) * 0.25);
  const rolling = 1.6 + fbm(x * 0.045, z * 0.045) * 6;
  const back = smoothstep(30, -25, z);
  const ridges = Math.pow(fbm(x * 0.022 + 4, z * 0.022 + 2), 1.5) * 26 * back;
  const peaks = peak(x, z, -38, -18, 30, 40) + peak(x, z, 36, -30, 26, 30) + peak(x, z, 2, -42, 22, 22);
  let h = mask * (rolling + ridges + peaks) - (1 - mask) * 5;
  const flat = smoothstep(BASE.radius, BASE.radius * 0.55, Math.hypot(x - BASE.x, z - BASE.z));
  h = h + (BASE.height - h) * flat;
  return h;
}

/** Deterministic random numbers, so the island looks the same on every load. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
