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
