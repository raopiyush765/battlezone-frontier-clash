import { create } from "zustand";

export type WeatherCondition =
  | "sunny"
  | "cloudy"
  | "rain"
  | "heavy-rain"
  | "fog"
  | "thunderstorm";

export type DayPeriod = "sunrise" | "morning" | "afternoon" | "sunset" | "night";

export const WEATHER_CONDITIONS: readonly WeatherCondition[] = [
  "sunny",
  "cloudy",
  "rain",
  "heavy-rain",
  "fog",
  "thunderstorm",
];

export type EnvironmentSnapshot = {
  weather: WeatherCondition;
  nextWeather: WeatherCondition;
  weatherBlend: number;
  timeOfDay: number; // 0..24 hours
};

export type LightingSample = {
  period: DayPeriod;
  sunDir: [number, number, number];
  moonDir: [number, number, number];
  sunElevation: number;
  skyHorizon: string;
  skyMid: string;
  skyZenith: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  nightFactor: number;
  rainIntensity: number;
  wetness: number;
  stormIntensity: number;
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toByte(v: number): string {
  return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function mixHex(a: string, b: string, t: number): string {
  const k = clamp01(t);
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k);
}

export function getDayPeriod(timeOfDay: number): DayPeriod {
  const h = ((timeOfDay % 24) + 24) % 24;
  if (h >= 5.5 && h < 8) return "sunrise";
  if (h >= 8 && h < 12.5) return "morning";
  if (h >= 12.5 && h < 17) return "afternoon";
  if (h >= 17 && h < 20) return "sunset";
  return "night";
}

function weatherIntensityValues(w: WeatherCondition): {
  rain: number;
  cloudDarken: number;
  fogMult: number;
  storm: number;
} {
  switch (w) {
    case "sunny":
      return { rain: 0, cloudDarken: 0, fogMult: 1, storm: 0 };
    case "cloudy":
      return { rain: 0, cloudDarken: 0.35, fogMult: 1.45, storm: 0 };
    case "fog":
      return { rain: 0, cloudDarken: 0.4, fogMult: 3.6, storm: 0 };
    case "rain":
      return { rain: 0.55, cloudDarken: 0.52, fogMult: 2.1, storm: 0 };
    case "heavy-rain":
      return { rain: 0.9, cloudDarken: 0.68, fogMult: 2.65, storm: 0.15 };
    case "thunderstorm":
      return { rain: 1, cloudDarken: 0.82, fogMult: 2.95, storm: 1 };
  }
}

/** Pure deterministic lighting & atmosphere interpolator for any time of day + weather blend. */
export function sampleEnvironmentLighting(
  timeOfDay: number,
  weather: WeatherCondition,
  nextWeather: WeatherCondition,
  weatherBlend: number,
  playerY = 6,
  distFromCoast = 150,
): LightingSample {
  const h = ((timeOfDay % 24) + 24) % 24;
  const period = getDayPeriod(h);

  // Sun travels east -> overhead -> west; angle 0 at 06:00, PI/2 at 12:00, PI at 18:00
  const sunAngle = ((h - 6) / 24) * Math.PI * 2;
  const sunElevation = Math.sin(sunAngle);
  const sunCos = Math.cos(sunAngle);
  const sunDir: [number, number, number] = [sunCos * 0.86, sunElevation, -0.5];
  const sLen = Math.hypot(sunDir[0], sunDir[1], sunDir[2]) || 1;
  sunDir[0] /= sLen;
  sunDir[1] /= sLen;
  sunDir[2] /= sLen;
  const moonDir: [number, number, number] = [-sunDir[0], -sunDir[1], -sunDir[2]];

  const dayFactor = clamp01((sunElevation + 0.12) / 0.55);
  const nightFactor = 1 - dayFactor;
  const twilightFactor = clamp01(1 - Math.abs(sunElevation - 0.08) / 0.28);

  // Base sky colors across day -> sunset/sunrise -> night
  let skyHorizon = mixHex("#0f1a2d", "#c8e3f4", dayFactor);
  let skyMid = mixHex("#091122", "#5aa5e2", dayFactor);
  let skyZenith = mixHex("#040814", "#1c5da6", dayFactor);
  let sunColor = mixHex("#9ec5ff", "#fff2cc", dayFactor);

  skyHorizon = mixHex(skyHorizon, "#f29d5e", twilightFactor * 0.82);
  skyMid = mixHex(skyMid, "#755a7a", twilightFactor * 0.55);
  sunColor = mixHex(sunColor, "#ff9955", twilightFactor * 0.85);

  // Blend active weather -> target weather smoothly
  const wa = weatherIntensityValues(weather);
  const wb = weatherIntensityValues(nextWeather);
  const rainIntensity = lerpNum(wa.rain, wb.rain, weatherBlend);
  const cloudDarken = lerpNum(wa.cloudDarken, wb.cloudDarken, weatherBlend);
  const fogMult = lerpNum(wa.fogMult, wb.fogMult, weatherBlend);
  const stormIntensity = lerpNum(wa.storm, wb.storm, weatherBlend);

  const overcastTone = mixHex("#1b2330", "#7c8b99", dayFactor);
  skyHorizon = mixHex(skyHorizon, overcastTone, cloudDarken * 0.72);
  skyMid = mixHex(skyMid, mixHex("#111722", "#556473", dayFactor), cloudDarken * 0.78);
  skyZenith = mixHex(skyZenith, mixHex("#080c14", "#3b4754", dayFactor), cloudDarken * 0.7);

  // Coastal fog near shore + mountain mist at high altitude
  const mountainMist = clamp01((playerY - 26) / 36) * 0.35;
  const coastalFog = clamp01((80 - distFromCoast) / 80) * 0.22;
  const fogDensity = 0.00125 * (fogMult + mountainMist + coastalFog);
  const fogColor = mixHex(skyHorizon, overcastTone, Math.min(1, cloudDarken * 0.6 + 0.15));

  const sunIntensity =
    dayFactor > 0.05
      ? (0.45 + dayFactor * 2.1) * (1 - cloudDarken * 0.55)
      : 0.38 * (1 - cloudDarken * 0.35); // Moonlight at night
  const hemiSky = mixHex("#1e2d48", "#b9ddf8", dayFactor * (1 - cloudDarken * 0.45));
  const hemiGround = mixHex("#12171b", "#4d593e", dayFactor * (1 - cloudDarken * 0.35));
  const hemiIntensity = 0.38 + dayFactor * 0.56 * (1 - cloudDarken * 0.3);

  return {
    period,
    sunDir,
    moonDir,
    sunElevation,
    skyHorizon,
    skyMid,
    skyZenith,
    fogColor,
    fogDensity,
    sunColor,
    sunIntensity,
    hemiSky,
    hemiGround,
    hemiIntensity,
    nightFactor,
    rainIntensity,
    wetness: clamp01(rainIntensity * 1.15),
    stormIntensity,
  };
}

/** Deterministic weather rotation schedule used by solo matches and the multiplayer server. */
export function advanceEnvironmentCycle(
  env: EnvironmentSnapshot,
  dtSec: number,
  seedCounter: number,
): EnvironmentSnapshot {
  // Complete 24h cycle every 12 minutes of match time (0.0333 hours/sec)
  const timeOfDay = (env.timeOfDay + dtSec * 0.0333) % 24;
  let weather = env.weather;
  let nextWeather = env.nextWeather;
  let weatherBlend = env.weatherBlend;

  if (weather !== nextWeather) {
    weatherBlend = Math.min(1, weatherBlend + dtSec / 14);
    if (weatherBlend >= 1) {
      weather = nextWeather;
      weatherBlend = 0;
    }
  } else if (seedCounter > 0 && seedCounter % 65 < dtSec) {
    const idx = Math.floor(seedCounter / 65) % WEATHER_CONDITIONS.length;
    const candidate = WEATHER_CONDITIONS[idx] ?? "sunny";
    if (candidate !== weather) {
      nextWeather = candidate;
      weatherBlend = 0;
    }
  }

  return { weather, nextWeather, weatherBlend, timeOfDay };
}

type EnvironmentStore = EnvironmentSnapshot & {
  serverDriven: boolean;
  setServerEnvironment: (snap: EnvironmentSnapshot) => void;
  setLocalEnvironment: (snap: EnvironmentSnapshot) => void;
  setManualWeather: (weather: WeatherCondition) => void;
  setManualTime: (timeOfDay: number) => void;
  resetForMatch: (serverDriven: boolean) => void;
};

export const useEnvironment = create<EnvironmentStore>()((set) => ({
  weather: "sunny",
  nextWeather: "sunny",
  weatherBlend: 0,
  timeOfDay: 10.5,
  serverDriven: false,
  setServerEnvironment: (snap) => set({ ...snap, serverDriven: true }),
  setLocalEnvironment: (snap) => set(snap),
  setManualWeather: (weather) => set({ weather, nextWeather: weather, weatherBlend: 0 }),
  setManualTime: (timeOfDay) => set({ timeOfDay: ((timeOfDay % 24) + 24) % 24 }),
  resetForMatch: (serverDriven) =>
    set({
      weather: "sunny",
      nextWeather: "sunny",
      weatherBlend: 0,
      timeOfDay: 10.5,
      serverDriven,
    }),
}));
