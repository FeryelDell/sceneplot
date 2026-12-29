/**
 * Opt-in "Writing Room" ambient audio manager.
 * - Zero network requests and zero AudioContext creation until user explicitly enables sound.
 * - Default state is always OFF.
 * - Checks for /audio/ambient.mp3 on first activation; falls back to a warm Web Audio
 *   minor-9th pad + soft filtered room/rain texture when no custom file is present.
 * - Smooth 1.2s fade-in on enable and 0.5s fade-out + suspend on disable.
 */

let audioCtx = null;
let masterGain = null;
let customAudioEl = null;
let synthNodes = null;
let enabled = false;
let initialized = false;
let initPromise = null;
let suspendTimer = null;

const listeners = new Set();

function notifyListeners() {
  listeners.forEach((fn) => fn(enabled));
}

export function getAmbientAudioEnabled() {
  return enabled;
}

export function subscribeAmbientAudio(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function checkCustomTrackExists() {
  try {
    const res = await fetch("/audio/ambient.mp3", { method: "HEAD" });
    if (!res.ok) return false;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    // Guard against SPA HTML fallback returning 200 text/html
    return ct.startsWith("audio/") || ct.includes("octet-stream");
  } catch {
    return false;
  }
}

function buildWarmStudioSynth(ctx, destination) {
  const padBus = ctx.createGain();
  padBus.gain.value = 0.055;

  const padFilter = ctx.createBiquadFilter();
  padFilter.type = "lowpass";
  padFilter.frequency.value = 460;
  padFilter.Q.value = 0.65;

  // Gentle slow filter & volume drift so the pad breathes subtly
  const lfo = ctx.createOscillator();
  lfo.type = "sine";
  lfo.frequency.value = 0.075;
  const lfoFilterGain = ctx.createGain();
  lfoFilterGain.gain.value = 110;
  lfo.connect(lfoFilterGain);
  lfoFilterGain.connect(padFilter.frequency);
  lfo.start();

  // Warm D minor-9th voicing (D2, A2, F3, C4, E4)
  const voices = [
    { freq: 73.42, type: "sine", gain: 0.36, detune: -2 },
    { freq: 110.0, type: "triangle", gain: 0.22, detune: 2.5 },
    { freq: 174.61, type: "sine", gain: 0.24, detune: -3 },
    { freq: 261.63, type: "sine", gain: 0.16, detune: 3 },
    { freq: 329.63, type: "sine", gain: 0.11, detune: -1.5 },
  ];

  const oscs = voices.map((v) => {
    const osc = ctx.createOscillator();
    osc.type = v.type;
    osc.frequency.value = v.freq;
    osc.detune.value = v.detune;
    const g = ctx.createGain();
    g.gain.value = v.gain;
    osc.connect(g);
    g.connect(padFilter);
    osc.start();
    return osc;
  });

  padFilter.connect(padBus);
  padBus.connect(destination);

  // Ultra-gentle filtered room / soft rain texture (4s seamless looping brownian buffer)
  const sampleRate = ctx.sampleRate || 44100;
  const length = sampleRate * 4;
  const noiseBuffer = ctx.createBuffer(1, length, sampleRate);
  const data = noiseBuffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    lastOut = (lastOut + 0.02 * white) / 1.02;
    data[i] = lastOut * 2.2;
  }
  // Crossfade loop ends (first/last 2048 samples) for zero click on loop boundary
  const fadeSamples = Math.min(2048, Math.floor(length / 8));
  for (let i = 0; i < fadeSamples; i += 1) {
    const t = i / fadeSamples;
    data[length - fadeSamples + i] = data[length - fadeSamples + i] * (1 - t) + data[i] * t;
  }

  const noiseSource = ctx.createBufferSource();
  noiseSource.buffer = noiseBuffer;
  noiseSource.loop = true;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 580;
  noiseFilter.Q.value = 0.5;

  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.022;

  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(destination);
  noiseSource.start();

  return { oscs, lfo, noiseSource };
}

async function ensureInitialized() {
  if (initialized && audioCtx && masterGain) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    audioCtx = new AudioCtx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(audioCtx.destination);

    const hasCustomTrack = await checkCustomTrackExists();
    if (hasCustomTrack) {
      customAudioEl = new Audio("/audio/ambient.mp3");
      customAudioEl.loop = true;
      customAudioEl.preload = "auto";
      customAudioEl.crossOrigin = "anonymous";
      const source = audioCtx.createMediaElementSource(customAudioEl);
      const trackGain = audioCtx.createGain();
      trackGain.gain.value = 0.45;
      source.connect(trackGain);
      trackGain.connect(masterGain);
    } else {
      synthNodes = buildWarmStudioSynth(audioCtx, masterGain);
    }

    initialized = true;
  })();

  try {
    await initPromise;
  } finally {
    initPromise = null;
  }
}

export async function enableAmbientAudio() {
  if (typeof window === "undefined") return false;
  clearTimeout(suspendTimer);
  suspendTimer = null;

  enabled = true;
  notifyListeners();

  try {
    await ensureInitialized();
    if (!enabled || !audioCtx || !masterGain) return enabled;

    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    if (customAudioEl) {
      await customAudioEl.play().catch(() => {});
    }

    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(1, now + 1.2);
  } catch {
    enabled = false;
    notifyListeners();
  }

  return enabled;
}

export function disableAmbientAudio() {
  enabled = false;
  notifyListeners();

  if (!audioCtx || !masterGain) return;

  const now = audioCtx.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(masterGain.gain.value, now);
  masterGain.gain.linearRampToValueAtTime(0, now + 0.5);

  clearTimeout(suspendTimer);
  suspendTimer = setTimeout(() => {
    if (enabled) return;
    if (customAudioEl) {
      customAudioEl.pause();
    }
    if (audioCtx && audioCtx.state === "running") {
      audioCtx.suspend().catch(() => {});
    }
  }, 540);
}

export function toggleAmbientAudio() {
  if (enabled) {
    disableAmbientAudio();
    return false;
  }
  enableAmbientAudio();
  return true;
}

/**
 * Subtle tactile click played ONLY when ambient sound is actively enabled.
 */
export function playSoftTick() {
  if (!enabled || !audioCtx || audioCtx.state !== "running") return;

  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.024);

    filter.type = "lowpass";
    filter.frequency.value = 1200;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.032);
  } catch {
    // Ignore transient audio scheduling errors
  }
}

export function teardownAmbientAudio() {
  clearTimeout(suspendTimer);
  enabled = false;
  if (customAudioEl) {
    customAudioEl.pause();
    customAudioEl = null;
  }
  if (synthNodes) {
    synthNodes.oscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // Ignore already stopped oscillators
      }
    });
    try {
      synthNodes.lfo.stop();
      synthNodes.noiseSource.stop();
    } catch {
      // Ignore already stopped nodes
    }
    synthNodes = null;
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
  masterGain = null;
  initialized = false;
}
