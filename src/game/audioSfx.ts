// Combat, UI feedback, victory/defeat, and continuous vehicle engine sound synthesizers.
// All nodes route through the central sfxBus in audio.ts so master/SFX/mute sliders apply.

export interface AudioBusAccess {
  ctx: AudioContext;
  sfxBus: GainNode;
}

export function playDryFireOn(g: AudioBusAccess | null) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(920, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.035);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
  osc.connect(gain).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.045);
}

export function playReloadSoundOn(g: AudioBusAccess | null, stage: "start" | "complete") {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const tones = stage === "start" ? [380, 260] : [480, 740];
  tones.forEach((hz, idx) => {
    const start = now + idx * 0.08;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.07);
    osc.connect(gain).connect(sfxBus);
    osc.start(start);
    osc.stop(start + 0.075);
  });
}

export function playEquipSoundOn(g: AudioBusAccess | null) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(460, now + 0.08);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.15, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.095);
}

export function playPickupSoundOn(g: AudioBusAccess | null) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const notes = [520, 780];
  notes.forEach((hz, i) => {
    const t = now + i * 0.06;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(sfxBus);
    osc.start(t);
    osc.stop(t + 0.12);
  });
}

export function playHealSoundOn(g: AudioBusAccess | null) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(360, now);
  osc.frequency.exponentialRampToValueAtTime(720, now + 0.24);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
  osc.connect(gain).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.3);
}

export function playLandThudOn(g: AudioBusAccess | null, impactStrength = 0.5) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.35, 0.12 + impactStrength * 0.2), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  osc.connect(gain).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.14);
}

export function playHitMarkerOn(g: AudioBusAccess | null, eliminated = false) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = eliminated ? "sawtooth" : "triangle";
  osc.frequency.setValueAtTime(eliminated ? 1280 : 940, now);
  osc.frequency.exponentialRampToValueAtTime(eliminated ? 620 : 520, now + 0.06);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(eliminated ? 0.24 : 0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  osc.connect(gain).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.075);
}

export function playDamageImpactOn(g: AudioBusAccess | null, armorHit: boolean) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = armorHit ? "square" : "sawtooth";
  osc.frequency.setValueAtTime(armorHit ? 420 : 165, now);
  osc.frequency.exponentialRampToValueAtTime(armorHit ? 140 : 48, now + 0.14);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.24, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain).connect(sfxBus);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playVictoryFanfareOn(g: AudioBusAccess | null) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const chord = [440, 554.37, 659.25, 880];
  chord.forEach((hz, idx) => {
    const start = now + idx * 0.09;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.65);
    osc.connect(gain).connect(sfxBus);
    osc.start(start);
    osc.stop(start + 0.68);
  });
}

export function playDefeatStingOn(g: AudioBusAccess | null) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const notes = [293.66, 261.63, 220];
  notes.forEach((hz, idx) => {
    const start = now + idx * 0.14;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(hz, start);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 620;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
    osc.connect(filter).connect(gain).connect(sfxBus);
    osc.start(start);
    osc.stop(start + 0.45);
  });
}

export function playRewardChimeOn(g: AudioBusAccess | null) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;
  const notes = [587.33, 739.99, 880, 1174.66];
  notes.forEach((hz, idx) => {
    const start = now + idx * 0.065;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
    osc.connect(gain).connect(sfxBus);
    osc.start(start);
    osc.stop(start + 0.32);
  });
}

let engineNodes: {
  osc: OscillatorNode;
  sub: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
} | null = null;

export function updateVehicleEngineSoundOn(
  g: AudioBusAccess | null,
  active: boolean,
  speedRatio: number,
  pitchScale = 1,
  distanceScale = 1,
) {
  if (!g) return;
  const { ctx, sfxBus } = g;
  const now = ctx.currentTime;

  if (!active || distanceScale <= 0.04) {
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
  engineNodes.gain.gain.setTargetAtTime((0.065 + clamped * 0.09) * Math.min(1, distanceScale), now, 0.08);
}
