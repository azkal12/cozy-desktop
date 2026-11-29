import { useEffect } from 'react';
import type { SceneKey } from '../state/scene';

/**
 * Soft ambient sound per ambience mode, synthesised with WebAudio (no audio files):
 * morning breeze + birds, cloudy wind, sunset waves, rain, night crickets.
 * Nothing runs (no AudioContext at all) while the sound is off — the default.
 */

type Engine = { ctx: AudioContext; master: GainNode; stop: () => void };

let engine: Engine | null = null;
let current: { scene: SceneKey; volume: number } | null = null;

function noiseBuffer(ctx: AudioContext, seconds = 3) {
  const len = ctx.sampleRate * seconds;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  // pink-ish noise (Paul Kellet's economy filter)
  let b0 = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16;
  }
  return buf;
}

function build(scene: SceneKey, volume: number): Engine {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  master.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1.5);

  const timers: number[] = [];
  const nodes: AudioScheduledSourceNode[] = [];
  const buf = noiseBuffer(ctx);

  const noise = (type: BiquadFilterType, freq: number, q: number, gain: number) => {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(master);
    src.start();
    nodes.push(src);
    return g;
  };

  /** slow swell on a gain (waves / gusts) */
  const swell = (g: GainNode, rate: number, depth: number) => {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const amt = ctx.createGain();
    amt.gain.value = depth;
    lfo.connect(amt).connect(g.gain);
    lfo.start();
    nodes.push(lfo);
  };

  const every = (min: number, max: number, fn: () => void) => {
    const loop = () => {
      fn();
      timers.push(window.setTimeout(loop, min + Math.random() * (max - min)));
    };
    timers.push(window.setTimeout(loop, 800 + Math.random() * 1500));
  };

  const chirp = () => {
    const t = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 3);
    const base = 2600 + Math.random() * 1400;
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const at = t + i * 0.13;
      o.frequency.setValueAtTime(base, at);
      o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), at + 0.07);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.05, at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
      o.connect(g).connect(master);
      o.start(at);
      o.stop(at + 0.12);
    }
  };

  const cricket = () => {
    const t = ctx.currentTime;
    const f = 4300 + Math.random() * 500;
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const at = t + i * 0.09;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.018, at + 0.01);
      g.gain.linearRampToValueAtTime(0, at + 0.05);
      o.connect(g).connect(master);
      o.start(at);
      o.stop(at + 0.06);
    }
  };

  switch (scene) {
    case 'pagi':
      noise('lowpass', 700, 0.4, 0.25);
      every(2500, 7000, chirp);
      break;
    case 'mendung':
      swell(noise('bandpass', 420, 0.6, 0.5), 0.07, 0.3);
      break;
    case 'senja':
      swell(noise('lowpass', 900, 0.5, 0.45), 0.09, 0.4);
      break;
    case 'hujan':
      noise('highpass', 1400, 0.3, 0.55);
      noise('lowpass', 380, 0.5, 0.35);
      break;
    case 'malam':
      noise('lowpass', 420, 0.4, 0.12);
      every(900, 2600, cricket);
      break;
  }

  return {
    ctx,
    master,
    stop: () => {
      timers.forEach((t) => window.clearTimeout(t));
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      window.setTimeout(() => {
        nodes.forEach((n) => {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        });
        void ctx.close();
      }, 700);
    },
  };
}

function setAmbience(on: boolean, scene: SceneKey, volume: number) {
  try {
    if (!on) {
      engine?.stop();
      engine = null;
      current = null;
      return;
    }
    if (engine && current?.scene === scene) {
      engine.master.gain.setTargetAtTime(volume, engine.ctx.currentTime, 0.2);
      current = { scene, volume };
      return;
    }
    engine?.stop();
    engine = build(scene, volume);
    current = { scene, volume };
  } catch {
    /* audio unavailable */
  }
}

export function useAmbienceAudio(on: boolean, scene: SceneKey, volume: number) {
  useEffect(() => setAmbience(on, scene, volume), [on, scene, volume]);
  useEffect(() => () => setAmbience(false, scene, volume), []); // eslint-disable-line react-hooks/exhaustive-deps
}
