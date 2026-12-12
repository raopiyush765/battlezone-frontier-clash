// One Web Audio graph: sources -> bus (sfx | music | ambient) -> master -> limiter -> speakers.
// The context only starts after a user gesture, respecting browser autoplay restrictions.

import {
  playDamageImpactOn,
  playDefeatStingOn,
  playDryFireOn,
  playEquipSoundOn,
  playHealSoundOn,
  playHitMarkerOn,
  playLandThudOn,
  playPickupSoundOn,
  playReloadSoundOn,
  playRewardChimeOn,
  playVictoryFanfareOn,
  updateVehicleEngineSoundOn,
} from "./audioSfx";

export type AudioLevels = {
  soundOn: boolean;
  master?: number;
  sfx: number;
  music: number;
};

export type MusicTrack = "lobby" | "match" | "victory" | "defeat";

export type WeatherAudioKind =
  | "sunny"
  | "cloudy"
  | "rain"
  | "heavy-rain"
  | "fog"
  | "thunderstorm";

type Graph = {
  ctx: AudioContext;
  master: GainNode;
  sfxBus: GainNode;
  musicBus: GainNode;
  ambientBus: GainNode;
  click: AudioBuffer | null;
  noiseBuffer: AudioBuffer;
  oceanGain: GainNode;
  windGain: GainNode;
  windFilter: BiquadFilterNode;
  rainGain: GainNode;
  rainFilter: BiquadFilterNode;
  droneGain: GainNode;
};

let graph: Graph | null = null;
let levels: Required<AudioLevels> = { soundOn: true, master: 1, sfx: 0.8, music: 0.6 };
let activeTrack: MusicTrack = "lobby";
let musicStep = 0;
let musicIntervalId: number | null = null;
let bioIntervalId: number | null = null;
let currentWeather: WeatherAudioKind = "sunny";
let currentTimeOfDay = 10;

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 7919;
  for (let i = 0; i < len; i++) {
    seed = (seed * 48271) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

function applyLevels(g: Graph) {
  const now = g.ctx.currentTime;
  const masterGain = levels.soundOn ? levels.master : 0;
  g.master.gain.setTargetAtTime(masterGain, now, 0.05);
  g.sfxBus.gain.setTargetAtTime(levels.sfx, now, 0.05);
  g.musicBus.gain.setTargetAtTime(levels.music, now, 0.05);
  g.ambientBus.gain.setTargetAtTime(levels.sfx * 0.72, now, 0.08);
}

/** Computes 3D distance attenuation and stereo pan (-1 left .. +1 right) relative to the listener. */
export function computeSpatialAudio(
  srcX: number,
  srcZ: number,
  listenerX: number,
  listenerZ: number,
  listenerYaw: number,
  maxRange = 110,
): { gain: number; pan: number } {
  const dx = srcX - listenerX;
  const dz = srcZ - listenerZ;
  const dist = Math.hypot(dx, dz);
  if (dist >= maxRange) return { gain: 0, pan: 0 };
  const norm = 1 - dist / maxRange;
  const gain = norm * norm;
  // Listener right vector in Three.js yaw space
  const rightX = Math.cos(listenerYaw);
  const rightZ = -Math.sin(listenerYaw);
  const panRaw = dist > 0.01 ? (dx * rightX + dz * rightZ) / dist : 0;
  const pan = Math.max(-0.92, Math.min(0.92, panRaw));
  return { gain, pan };
}

function routeWithPan(g: Graph, node: AudioNode, pan: number, dest: AudioNode) {
  if (typeof g.ctx.createStereoPanner === "function" && Math.abs(pan) > 0.02) {
    const panner = g.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(panner).connect(dest);
  } else {
    node.connect(dest);
  }
}

function startAmbientLayers(
  ctx: AudioContext,
  noiseBuffer: AudioBuffer,
  musicBus: GainNode,
  ambientBus: GainNode,
) {
  // 1. Ocean surf wash
  const wash = ctx.createBufferSource();
  wash.buffer = noiseBuffer;
  wash.loop = true;
  const washFilter = ctx.createBiquadFilter();
  washFilter.type = "lowpass";
  washFilter.frequency.value = 480;
  const oceanGain = ctx.createGain();
  oceanGain.gain.value = 0.14;
  const swell = ctx.createOscillator();
  swell.frequency.value = 0.11;
  const swellDepth = ctx.createGain();
  swellDepth.gain.value = 0.05;
  swell.connect(swellDepth).connect(oceanGain.gain);
  wash.connect(washFilter).connect(oceanGain).connect(ambientBus);
  wash.start();
  swell.start();

  // 2. Island wind layer
  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuffer;
  wind.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = "bandpass";
  windFilter.frequency.value = 340;
  windFilter.Q.value = 1.8;
  const windGain = ctx.createGain();
  windGain.gain.value = 0.05;
  wind.connect(windFilter).connect(windGain).connect(ambientBus);
  wind.start();

  // 3. Dynamic rain patter layer (silent during sunny weather)
  const rain = ctx.createBufferSource();
  rain.buffer = noiseBuffer;
  rain.loop = true;
  const rainFilter = ctx.createBiquadFilter();
  rainFilter.type = "bandpass";
  rainFilter.frequency.value = 1650;
  rainFilter.Q.value = 0.65;
  const rainGain = ctx.createGain();
  rainGain.gain.value = 0.0001;
  rain.connect(rainFilter).connect(rainGain).connect(ambientBus);
  rain.start();

  // 4. Warm cinematic lobby/match drone
  const droneFilter = ctx.createBiquadFilter();
  droneFilter.type = "lowpass";
  droneFilter.frequency.value = 180;
  const droneGain = ctx.createGain();
  droneGain.gain.value = 0.12;
  for (const freq of [55, 55.35, 82.41]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    osc.connect(droneFilter);
    osc.start();
  }
  droneFilter.connect(droneGain).connect(musicBus);

  return { oceanGain, windGain, windFilter, rainGain, rainFilter, droneGain };
}

function tickProceduralMusic() {
  if (!graph || graph.ctx.state !== "running") return;
  const { ctx, musicBus } = graph;
  const now = ctx.currentTime;

  if (activeTrack === "lobby") {
    // Tactical sunset pulse: A minor cinematic arpeggio + soft pulse bass
    const lobbyNotes = [220, 261.63, 329.63, 392, 329.63, 293.66, 261.63, 246.94];
    const hz = lobbyNotes[musicStep % lobbyNotes.length] ?? 220;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, now);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 920;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
    osc.connect(filter).connect(g).connect(musicBus);
    osc.start(now);
    osc.stop(now + 0.58);
  } else if (activeTrack === "match") {
    // Low-key rhythmic tactical tension pulse that stays clear of SFX
    const matchBass = [73.42, 73.42, 87.31, 73.42, 65.41, 73.42, 98, 82.41];
    const hz = matchBass[musicStep % matchBass.length] ?? 73.42;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
    osc.connect(g).connect(musicBus);
    osc.start(now);
    osc.stop(now + 0.36);

    if (musicStep % 4 === 0) {
      const tick = ctx.createOscillator();
      tick.type = "triangle";
      tick.frequency.setValueAtTime(110, now);
      tick.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.055, now);
      tg.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);
      tick.connect(tg).connect(musicBus);
      tick.start(now);
      tick.stop(now + 0.11);
    }
  }
  musicStep = (musicStep + 1) % 64;
}

function tickWildlifeAmbience() {
  if (!graph || graph.ctx.state !== "running") return;
  if (currentWeather === "heavy-rain" || currentWeather === "thunderstorm") return;
  const { ctx, ambientBus } = graph;
  const now = ctx.currentTime;
  const isNight = currentTimeOfDay < 5.5 || currentTimeOfDay > 19.5;

  if (isNight) {
    // Subtle nighttime cricket chirp pair
    for (let i = 0; i < 2; i++) {
      const start = now + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(4150 + i * 120, start);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.014, start);
      g.gain.exponentialRampToValueAtTime(0.0005, start + 0.055);
      routeWithPan(graph, g, (musicStep % 2 === 0 ? -0.45 : 0.45), ambientBus);
      osc.connect(g);
      osc.start(start);
      osc.stop(start + 0.06);
    }
  } else {
    // Daytime tropical island bird call
    const base = 1850 + ((musicStep * 271) % 650);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.32, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.19);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.21);
    routeWithPan(graph, g, Math.sin(musicStep * 1.7) * 0.65, ambientBus);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}

async function loadClick(g: Graph) {
  const res = await fetch("/audio/ui-click.ogg");
  if (!res.ok) return;
  g.click = await g.ctx.decodeAudioData(await res.arrayBuffer());
}

/** Call from a user gesture. Creates the audio graph once and resumes it. */
export function unlockAudio() {
  if (typeof window === "undefined" || typeof AudioContext === "undefined") return;
  if (!graph) {
    const ctx = new AudioContext();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.connect(ctx.destination);
    const master = ctx.createGain();
    master.connect(limiter);
    const sfxBus = ctx.createGain();
    sfxBus.connect(master);
    const musicBus = ctx.createGain();
    musicBus.connect(master);
    const ambientBus = ctx.createGain();
    ambientBus.connect(master);

    const noiseBuffer = createNoiseBuffer(ctx, 3);
    const amb = startAmbientLayers(ctx, noiseBuffer, musicBus, ambientBus);
    graph = {
      ctx,
      master,
      sfxBus,
      musicBus,
      ambientBus,
      click: null,
      noiseBuffer,
      ...amb,
    };
    applyLevels(graph);
    loadClick(graph).catch(() => {
      // Fallback click tone used if asset is unavailable.
    });

    if (musicIntervalId === null) {
      musicIntervalId = window.setInterval(tickProceduralMusic, 520);
    }
    if (bioIntervalId === null) {
      bioIntervalId = window.setInterval(tickWildlifeAmbience, 4200);
    }
  }
  if (graph.ctx.state === "suspended") {
    graph.ctx.resume().catch(() => {
      // The next gesture retries.
    });
  }
}

export function setAudioLevels(next: AudioLevels) {
  levels = {
    soundOn: next.soundOn,
    master: next.master ?? levels.master,
    sfx: next.sfx,
    music: next.music,
  };
  if (graph) applyLevels(graph);
}

export function setMusicTrack(track: MusicTrack) {
  activeTrack = track;
  if (!graph) return;
  const now = graph.ctx.currentTime;
  const droneLevel = track === "lobby" ? 0.14 : track === "match" ? 0.08 : 0.04;
  graph.droneGain.gain.setTargetAtTime(droneLevel, now, 0.35);
}

export function updateEnvironmentAudio(
  weather: WeatherAudioKind,
  timeOfDay: number,
  oceanProximity = 0.5,
) {
  currentWeather = weather;
  currentTimeOfDay = timeOfDay;
  if (!graph) return;
  const now = graph.ctx.currentTime;
  const rainLevel =
    weather === "thunderstorm"
      ? 0.24
      : weather === "heavy-rain"
        ? 0.19
        : weather === "rain"
          ? 0.11
          : 0.0001;
  const windLevel =
    weather === "thunderstorm"
      ? 0.16
      : weather === "heavy-rain" || weather === "fog"
        ? 0.1
        : weather === "cloudy"
          ? 0.065
          : 0.04;
  const oceanLevel = 0.05 + Math.max(0, Math.min(1, oceanProximity)) * 0.14;

  graph.rainGain.gain.setTargetAtTime(rainLevel, now, 0.45);
  graph.rainFilter.frequency.setTargetAtTime(weather === "heavy-rain" ? 2100 : 1450, now, 0.4);
  graph.windGain.gain.setTargetAtTime(windLevel, now, 0.45);
  graph.windFilter.frequency.setTargetAtTime(weather === "thunderstorm" ? 540 : 320, now, 0.4);
  graph.oceanGain.gain.setTargetAtTime(oceanLevel, now, 0.5);
}

export function playThunderClap(intensity = 0.85) {
  if (!graph) return;
  const { ctx, sfxBus, noiseBuffer } = graph;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(420, now);
  filter.frequency.exponentialRampToValueAtTime(85, now + 2.1);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.45 * Math.min(1, intensity), now + 0.06);
  g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
  src.connect(filter).connect(g).connect(sfxBus);
  src.start(now);
  src.stop(now + 2.4);
}

export function playClick() {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  if (graph.click) {
    const src = ctx.createBufferSource();
    src.buffer = graph.click;
    src.playbackRate.value = 1.15;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(gain).connect(sfxBus);
    src.start();
    return;
  }
  // Crisp procedural fallback click when audio file is still decoding
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(760, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.03);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.14, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.04);
}

export function playFootstep(
  surface: "grass" | "sand" | "stone" | "water" = "grass",
  distanceScale = 1,
  pan = 0,
) {
  if (!graph || distanceScale <= 0.04) return;
  const { ctx, sfxBus, noiseBuffer } = graph;
  const now = ctx.currentTime;
  const vol = Math.min(1, distanceScale);

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value =
    surface === "stone" ? 1150 : surface === "water" ? 1650 : surface === "sand" ? 780 : 540;
  filter.Q.value = 1.1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.12 * vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
  src.connect(filter).connect(g);
  routeWithPan(graph, g, pan, sfxBus);
  src.start(now);
  src.stop(now + 0.08);
}

export function playJumpSound() {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(290, now + 0.09);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.12, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.11);
}

export function playVehicleCollision(intensity = 0.7, pan = 0) {
  if (!graph || intensity <= 0.05) return;
  const { ctx, sfxBus, noiseBuffer } = graph;
  const now = ctx.currentTime;
  const vol = Math.min(1, intensity);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(720, now);
  filter.frequency.exponentialRampToValueAtTime(140, now + 0.24);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.36 * vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  noise.connect(filter).connect(g);
  routeWithPan(graph, g, pan, sfxBus);
  noise.start(now);
  noise.stop(now + 0.28);

  const thud = ctx.createOscillator();
  thud.type = "sawtooth";
  thud.frequency.setValueAtTime(110, now);
  thud.frequency.exponentialRampToValueAtTime(34, now + 0.18);
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0.28 * vol, now);
  tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  thud.connect(tg);
  routeWithPan(graph, tg, pan, sfxBus);
  thud.start(now);
  thud.stop(now + 0.21);
}

export function playWeaponShot(
  category: "assault" | "smg" | "shotgun" | "sniper" | "pistol",
  distanceScale = 1,
  pan = 0,
) {
  if (!graph || distanceScale <= 0.04) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const vol = Math.min(1, distanceScale);

  const profiles = {
    assault: { dur: 0.14, freq: 185, endFreq: 52, filter: 1700, gain: 0.42 },
    smg: { dur: 0.085, freq: 260, endFreq: 85, filter: 2200, gain: 0.34 },
    shotgun: { dur: 0.28, freq: 115, endFreq: 32, filter: 980, gain: 0.62 },
    sniper: { dur: 0.34, freq: 150, endFreq: 38, filter: 2600, gain: 0.65 },
    pistol: { dur: 0.11, freq: 240, endFreq: 75, filter: 1950, gain: 0.36 },
  };
  const p = profiles[category];

  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, p.dur);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(p.filter, now);
  filter.Q.value = category === "sniper" ? 1.4 : 0.85;
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(p.gain * vol, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + p.dur);
  noise.connect(filter).connect(nGain);
  routeWithPan(graph, nGain, pan, sfxBus);
  noise.start(now);

  const osc = ctx.createOscillator();
  osc.type = category === "shotgun" ? "sawtooth" : "triangle";
  osc.frequency.setValueAtTime(p.freq, now);
  osc.frequency.exponentialRampToValueAtTime(p.endFreq, now + p.dur * 0.75);
  const oGain = ctx.createGain();
  oGain.gain.setValueAtTime(p.gain * 0.65 * vol, now);
  oGain.gain.exponentialRampToValueAtTime(0.001, now + p.dur * 0.8);
  osc.connect(oGain);
  routeWithPan(graph, oGain, pan, sfxBus);
  osc.start(now);
  osc.stop(now + p.dur);
}

export function playDryFire() {
  playDryFireOn(graph);
}

export function playReloadSound(stage: "start" | "complete") {
  playReloadSoundOn(graph, stage);
}

export function playEquipSound() {
  playEquipSoundOn(graph);
}

export function playPickupSound() {
  playPickupSoundOn(graph);
}

export function playHealSound() {
  playHealSoundOn(graph);
}

export function playLandThud(impactStrength = 0.5) {
  playLandThudOn(graph, impactStrength);
}

export function playHitMarker(eliminated = false) {
  playHitMarkerOn(graph, eliminated);
}

export function playDamageImpact(armorHit: boolean) {
  playDamageImpactOn(graph, armorHit);
}

export function playVictoryFanfare() {
  playVictoryFanfareOn(graph);
}

export function playDefeatSting() {
  playDefeatStingOn(graph);
}

export function playRewardChime() {
  playRewardChimeOn(graph);
}

export function updateVehicleEngineSound(
  active: boolean,
  speedRatio: number,
  pitchScale = 1,
  distanceScale = 1,
) {
  updateVehicleEngineSoundOn(graph, active, speedRatio, pitchScale, distanceScale);
}
