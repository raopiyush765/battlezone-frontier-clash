// One Web Audio graph: sources -> bus (sfx | music) -> master -> limiter -> speakers.
// The context only starts after a user gesture, so everything here is lazy.

type Levels = { soundOn: boolean; sfx: number; music: number };

type Graph = {
  ctx: AudioContext;
  master: GainNode;
  sfxBus: GainNode;
  musicBus: GainNode;
  click: AudioBuffer | null;
};

let graph: Graph | null = null;
let levels: Levels = { soundOn: true, sfx: 0.8, music: 0.6 };

function applyLevels(g: Graph) {
  const now = g.ctx.currentTime;
  g.master.gain.setTargetAtTime(levels.soundOn ? 1 : 0, now, 0.05);
  g.sfxBus.gain.setTargetAtTime(levels.sfx, now, 0.05);
  g.musicBus.gain.setTargetAtTime(levels.music, now, 0.05);
}

function startAmbience(ctx: AudioContext, out: AudioNode) {
  // Ocean wash: looped noise through a low-pass, swelling slowly like waves.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = noise.getChannelData(0);
  let seed = 1337;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  const wash = ctx.createBufferSource();
  wash.buffer = noise;
  wash.loop = true;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 520;
  const washGain = ctx.createGain();
  washGain.gain.value = 0.22;
  const swell = ctx.createOscillator();
  swell.frequency.value = 0.11;
  const swellDepth = ctx.createGain();
  swellDepth.gain.value = 0.12;
  swell.connect(swellDepth).connect(washGain.gain);
  wash.connect(lowpass).connect(washGain).connect(out);
  wash.start();
  swell.start();

  // Low cinematic drone under it.
  const droneFilter = ctx.createBiquadFilter();
  droneFilter.type = "lowpass";
  droneFilter.frequency.value = 170;
  const droneGain = ctx.createGain();
  droneGain.gain.value = 0.16;
  for (const freq of [55, 55.4, 82.4]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    osc.connect(droneFilter);
    osc.start();
  }
  droneFilter.connect(droneGain).connect(out);
}

async function loadClick(g: Graph) {
  const res = await fetch("/audio/ui-click.ogg");
  if (!res.ok) return;
  g.click = await g.ctx.decodeAudioData(await res.arrayBuffer());
}

/** Call from a user gesture. Creates the audio graph once and resumes it. */
export function unlockAudio() {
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
    graph = { ctx, master, sfxBus, musicBus, click: null };
    master.gain.value = levels.soundOn ? 1 : 0;
    sfxBus.gain.value = levels.sfx;
    musicBus.gain.value = levels.music;
    startAmbience(ctx, musicBus);
    loadClick(graph).catch(() => {
      // Buttons simply stay silent when the click sound cannot load.
    });
  }
  if (graph.ctx.state === "suspended") {
    graph.ctx.resume().catch(() => {
      // The next gesture retries.
    });
  }
}

export function setAudioLevels(next: Levels) {
  levels = next;
  if (graph) applyLevels(graph);
}

export function playClick() {
  if (!graph?.click) return;
  const src = graph.ctx.createBufferSource();
  src.buffer = graph.click;
  src.playbackRate.value = 1.15;
  const gain = graph.ctx.createGain();
  gain.gain.value = 0.5;
  src.connect(gain).connect(graph.sfxBus);
  src.start();
}

function getNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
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

export function playWeaponShot(
  category: "assault" | "smg" | "shotgun" | "sniper" | "pistol",
  distanceScale = 1,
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

  // Crisp transient noise crack
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx, p.dur);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(p.filter, now);
  filter.Q.value = category === "sniper" ? 1.4 : 0.85;
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(p.gain * vol, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + p.dur);
  noise.connect(filter).connect(nGain).connect(sfxBus);
  noise.start(now);

  // Low punch body thump
  const osc = ctx.createOscillator();
  osc.type = category === "shotgun" ? "sawtooth" : "triangle";
  osc.frequency.setValueAtTime(p.freq, now);
  osc.frequency.exponentialRampToValueAtTime(p.endFreq, now + p.dur * 0.75);
  const oGain = ctx.createGain();
  oGain.gain.setValueAtTime(p.gain * 0.65 * vol, now);
  oGain.gain.exponentialRampToValueAtTime(0.001, now + p.dur * 0.8);
  osc.connect(oGain).connect(sfxBus);
  osc.start(now);
  osc.stop(now + p.dur);
}

export function playDryFire() {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(920, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.035);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.16, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.045);
}

export function playReloadSound(stage: "start" | "complete") {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const tones = stage === "start" ? [380, 260] : [480, 740];
  tones.forEach((hz, idx) => {
    const start = now + idx * 0.08;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, start);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.07);
    osc.connect(g).connect(sfxBus);
    osc.start(start);
    osc.stop(start + 0.075);
  });
}

export function playEquipSound() {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(460, now + 0.08);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.15, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.095);
}

export function playPickupSound() {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const notes = [520, 780];
  notes.forEach((hz, i) => {
    const t = now + i * 0.06;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g).connect(sfxBus);
    osc.start(t);
    osc.stop(t + 0.12);
  });
}

export function playHealSound() {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(360, now);
  osc.frequency.exponentialRampToValueAtTime(720, now + 0.24);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.22, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.3);
}

export function playLandThud(impactStrength = 0.5) {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.min(0.35, 0.12 + impactStrength * 0.2), now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.14);
}

export function playHitMarker(eliminated = false) {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = eliminated ? "sawtooth" : "triangle";
  osc.frequency.setValueAtTime(eliminated ? 1280 : 940, now);
  osc.frequency.exponentialRampToValueAtTime(eliminated ? 620 : 520, now + 0.06);
  const g = ctx.createGain();
  g.gain.setValueAtTime(eliminated ? 0.24 : 0.16, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.075);
}

export function playDamageImpact(armorHit: boolean) {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = armorHit ? "square" : "sawtooth";
  osc.frequency.setValueAtTime(armorHit ? 420 : 165, now);
  osc.frequency.exponentialRampToValueAtTime(armorHit ? 140 : 48, now + 0.14);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.24, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(g).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playVictoryFanfare() {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;
  const chord = [440, 554.37, 659.25, 880];
  chord.forEach((hz, idx) => {
    const start = now + idx * 0.09;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, start);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
    osc.connect(g).connect(sfxBus);
    osc.start(start);
    osc.stop(start + 0.58);
  });
}

// Continuous vehicle engine oscillator routed through sfxBus so mute/SFX sliders always apply
let engineNodes: { osc: OscillatorNode; sub: OscillatorNode; filter: BiquadFilterNode; gain: GainNode } | null = null;

export function updateVehicleEngineSound(
  active: boolean,
  speedRatio: number,
  pitchScale = 1,
) {
  if (!graph) return;
  const { ctx, sfxBus } = graph;
  const now = ctx.currentTime;

  if (!active) {
    if (engineNodes) {
      engineNodes.gain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
    return;
  }

  if (!engineNodes) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    const sub = ctx.createOscillator();
    sub.type = "triangle";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 260;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain).connect(sfxBus);
    osc.start();
    sub.start();
    engineNodes = { osc, sub, filter, gain };
  }

  const clamped = Math.max(0, Math.min(1.2, speedRatio));
  const baseHz = (46 + clamped * 118) * pitchScale;
  engineNodes.osc.frequency.setTargetAtTime(baseHz, now, 0.06);
  engineNodes.sub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.06);
  engineNodes.filter.frequency.setTargetAtTime(220 + clamped * 680, now, 0.08);
  engineNodes.gain.gain.setTargetAtTime(0.065 + clamped * 0.09, now, 0.08);
}

