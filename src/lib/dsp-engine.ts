import { fftRadix2, hannWindow, measureIntegratedLufs } from "./audio-analysis";

export interface StereoPcm {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
}

export type FadeCurve = "linear" | "cosine" | "exponential";
export type SignalKind =
  | "sine"
  | "square"
  | "sawtooth"
  | "white"
  | "pink"
  | "chirp"
  | "silence";

export interface NoiseProfile {
  fftSize: number;
  magnitudes: Float64Array;
}

export interface EqPreset {
  id: string;
  label: string;
  gains: number[]; // 10 ISO bands
}

export const EQ_BANDS_HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS: EqPreset[] = [
  { id: "flat", label: "Flat", gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: "vocal", label: "Vocal Presence", gains: [-3, -2, -1, -1, 0, 1.5, 3, 2.5, 1.5, 1] },
  { id: "warm", label: "Warm Master", gains: [1, 1.5, 1.5, 0.5, 0, -0.5, 0, 0.5, 1, 0.5] },
  { id: "air", label: "Air & Clarity", gains: [0, 0, -0.5, -1, 0, 0.5, 1.5, 2.5, 3, 3.5] },
  { id: "demud", label: "De-Mud", gains: [-2, -1, -1.5, -3, -2, 0.5, 1, 1, 0.5, 0] },
  { id: "basstight", label: "Bass Tight", gains: [-1, 2.5, 2, -1, -1, 0, 0.5, 1, 0.5, 0] },
];

export function clonePcm(pcm: StereoPcm): StereoPcm {
  return {
    left: new Float32Array(pcm.left),
    right: new Float32Array(pcm.right),
    sampleRate: pcm.sampleRate,
  };
}

function clampRange(
  len: number,
  startSample?: number,
  endSample?: number
): [number, number] {
  const s = startSample === undefined ? 0 : Math.max(0, Math.min(len, Math.floor(startSample)));
  const e = endSample === undefined ? len : Math.max(s, Math.min(len, Math.floor(endSample)));
  return [s, e];
}

// Region & Utility Edits

export function trimSelection(
  pcm: StereoPcm,
  startSample: number,
  endSample: number
): StereoPcm {
  const [s, e] = clampRange(pcm.left.length, startSample, endSample);
  if (e <= s) return clonePcm(pcm);
  return {
    left: pcm.left.slice(s, e),
    right: pcm.right.slice(s, e),
    sampleRate: pcm.sampleRate,
  };
}

export function copySelection(
  pcm: StereoPcm,
  startSample: number,
  endSample: number
): StereoPcm {
  return trimSelection(pcm, startSample, endSample);
}

export function cutSelection(
  pcm: StereoPcm,
  startSample: number,
  endSample: number
): { pcm: StereoPcm; clipboard: StereoPcm } {
  const len = pcm.left.length;
  const [s, e] = clampRange(len, startSample, endSample);
  if (e <= s) {
    return {
      pcm: clonePcm(pcm),
      clipboard: { left: new Float32Array(0), right: new Float32Array(0), sampleRate: pcm.sampleRate },
    };
  }
  const clipboard = copySelection(pcm, s, e);
  const outLen = len - (e - s);
  const left = new Float32Array(outLen);
  const right = new Float32Array(outLen);
  left.set(pcm.left.subarray(0, s), 0);
  right.set(pcm.right.subarray(0, s), 0);
  left.set(pcm.left.subarray(e), s);
  right.set(pcm.right.subarray(e), s);

  // 3 ms click-free micro-fade across splice point
  const fade = Math.min(Math.floor(0.003 * pcm.sampleRate), s, outLen - s);
  for (let i = 0; i < fade; i++) {
    const g = i / Math.max(1, fade);
    left[s - fade + i] *= 1 - g;
    right[s - fade + i] *= 1 - g;
    left[s + i] *= g;
    right[s + i] *= g;
  }

  return {
    pcm: { left, right, sampleRate: pcm.sampleRate },
    clipboard,
  };
}

export function pasteAtCursor(
  pcm: StereoPcm,
  clip: StereoPcm,
  cursorSample: number
): StereoPcm {
  if (clip.left.length === 0) return clonePcm(pcm);
  const len = pcm.left.length;
  const pos = Math.max(0, Math.min(len, Math.floor(cursorSample)));
  const clipLen = clip.left.length;
  const left = new Float32Array(len + clipLen);
  const right = new Float32Array(len + clipLen);
  left.set(pcm.left.subarray(0, pos), 0);
  right.set(pcm.right.subarray(0, pos), 0);
  left.set(clip.left, pos);
  right.set(clip.right, pos);
  left.set(pcm.left.subarray(pos), pos + clipLen);
  right.set(pcm.right.subarray(pos), pos + clipLen);
  return { left, right, sampleRate: pcm.sampleRate };
}

export function duplicateSelection(
  pcm: StereoPcm,
  startSample: number,
  endSample: number
): StereoPcm {
  const clip = copySelection(pcm, startSample, endSample);
  const [, e] = clampRange(pcm.left.length, startSample, endSample);
  return pasteAtCursor(pcm, clip, e);
}

export function silenceSelection(
  pcm: StereoPcm,
  startSample?: number,
  endSample?: number
): StereoPcm {
  const out = clonePcm(pcm);
  const [s, e] = clampRange(out.left.length, startSample, endSample);
  for (let i = s; i < e; i++) {
    out.left[i] = 0;
    out.right[i] = 0;
  }
  return out;
}

export function reverseRegion(
  pcm: StereoPcm,
  startSample?: number,
  endSample?: number
): StereoPcm {
  const out = clonePcm(pcm);
  const [s, e] = clampRange(out.left.length, startSample, endSample);
  let i = s;
  let j = e - 1;
  while (i < j) {
    const tl = out.left[i];
    out.left[i] = out.left[j];
    out.left[j] = tl;
    const tr = out.right[i];
    out.right[i] = out.right[j];
    out.right[j] = tr;
    i += 1;
    j -= 1;
  }
  return out;
}

export function invertPhase(
  pcm: StereoPcm,
  startSample?: number,
  endSample?: number
): StereoPcm {
  const out = clonePcm(pcm);
  const [s, e] = clampRange(out.left.length, startSample, endSample);
  for (let i = s; i < e; i++) {
    out.left[i] = -out.left[i];
    out.right[i] = -out.right[i];
  }
  return out;
}

export function deClipRepair(
  pcm: StereoPcm,
  threshold = 0.995
): StereoPcm {
  const out = clonePcm(pcm);
  const repairChannel = (ch: Float32Array) => {
    const n = ch.length;
    let i = 0;
    while (i < n) {
      if (Math.abs(ch[i]) >= threshold) {
        const start = i;
        while (i < n && Math.abs(ch[i]) >= threshold) i += 1;
        const end = i;
        const runLen = end - start;
        if (runLen <= 64 && start > 0 && end < n) {
          const y0 = ch[start - 1];
          const y1 = ch[end];
          const sign = ch[start] >= 0 ? 1 : -1;
          for (let k = 0; k < runLen; k++) {
            const t = (k + 1) / (runLen + 1);
            const lin = y0 + (y1 - y0) * t;
            const arch = Math.sin(Math.PI * t) * 0.04 * sign;
            ch[start + k] = lin + arch;
          }
        }
      } else {
        i += 1;
      }
    }
  };
  repairChannel(out.left);
  repairChannel(out.right);
  // Subtle safety scaling to restore headroom after reconstruction
  let peak = 0;
  for (let i = 0; i < out.left.length; i++) {
    const m = Math.max(Math.abs(out.left[i]), Math.abs(out.right[i]));
    if (m > peak) peak = m;
  }
  if (peak > 0.98) {
    const scale = 0.98 / peak;
    for (let i = 0; i < out.left.length; i++) {
      out.left[i] *= scale;
      out.right[i] *= scale;
    }
  }
  return out;
}

export function truncateSilence(
  pcm: StereoPcm,
  thresholdDb = -50,
  minDurationMs = 400,
  keepMs = 150
): StereoPcm {
  const thresh = Math.pow(10, thresholdDb / 20);
  const minFrames = Math.max(1, Math.round((minDurationMs / 1000) * pcm.sampleRate));
  const keepFrames = Math.max(0, Math.round((keepMs / 1000) * pcm.sampleRate));
  const n = pcm.left.length;
  const keepL: number[] = [];
  const keepR: number[] = [];

  let i = 0;
  while (i < n) {
    const amp = Math.max(Math.abs(pcm.left[i]), Math.abs(pcm.right[i]));
    if (amp <= thresh) {
      const start = i;
      while (
        i < n &&
        Math.max(Math.abs(pcm.left[i]), Math.abs(pcm.right[i])) <= thresh
      ) {
        i += 1;
      }
      const runLen = i - start;
      const take = runLen > minFrames ? Math.min(runLen, keepFrames) : runLen;
      for (let k = 0; k < take; k++) {
        keepL.push(pcm.left[start + k]);
        keepR.push(pcm.right[start + k]);
      }
    } else {
      keepL.push(pcm.left[i]);
      keepR.push(pcm.right[i]);
      i += 1;
    }
  }

  return {
    left: Float32Array.from(keepL),
    right: Float32Array.from(keepR),
    sampleRate: pcm.sampleRate,
  };
}

// Fades & Gain / Loudness

export function applyFade(
  pcm: StereoPcm,
  direction: "in" | "out",
  curve: FadeCurve = "cosine",
  startSample?: number,
  endSample?: number
): StereoPcm {
  const out = clonePcm(pcm);
  const [s, e] = clampRange(out.left.length, startSample, endSample);
  const span = Math.max(1, e - s);
  for (let i = 0; i < span; i++) {
    const u = span === 1 ? 1 : i / (span - 1);
    const t = direction === "in" ? u : 1 - u;
    let gain = t;
    if (curve === "cosine") {
      gain = Math.sin((t * Math.PI) / 2);
    } else if (curve === "exponential") {
      gain = t * t;
    }
    out.left[s + i] *= gain;
    out.right[s + i] *= gain;
  }
  return out;
}

export function applyAmplify(
  pcm: StereoPcm,
  gainDb: number,
  startSample?: number,
  endSample?: number
): StereoPcm {
  const out = clonePcm(pcm);
  const [s, e] = clampRange(out.left.length, startSample, endSample);
  const lin = Math.pow(10, gainDb / 20);
  for (let i = s; i < e; i++) {
    out.left[i] *= lin;
    out.right[i] *= lin;
  }
  return out;
}

export function applyPeakNormalize(
  pcm: StereoPcm,
  targetDb = -1.0,
  removeDcOffset = true
): StereoPcm {
  const out = clonePcm(pcm);
  const n = out.left.length;
  if (n === 0) return out;

  if (removeDcOffset) {
    let sumL = 0;
    let sumR = 0;
    for (let i = 0; i < n; i++) {
      sumL += out.left[i];
      sumR += out.right[i];
    }
    const dcL = sumL / n;
    const dcR = sumR / n;
    for (let i = 0; i < n; i++) {
      out.left[i] -= dcL;
      out.right[i] -= dcR;
    }
  }

  let peak = 0;
  for (let i = 0; i < n; i++) {
    const m = Math.max(Math.abs(out.left[i]), Math.abs(out.right[i]));
    if (m > peak) peak = m;
  }
  if (peak <= 1e-9) return out;

  const targetLin = Math.pow(10, targetDb / 20);
  const gain = targetLin / peak;
  for (let i = 0; i < n; i++) {
    out.left[i] *= gain;
    out.right[i] *= gain;
  }
  return out;
}

export function applyBrickwallLimiter(
  pcm: StereoPcm,
  ceilingDb = -1.0,
  releaseMs = 60
): StereoPcm {
  const out = clonePcm(pcm);
  const n = out.left.length;
  const ceiling = Math.pow(10, ceilingDb / 20);
  const releaseCoeff = Math.exp(-1 / Math.max(1, (releaseMs / 1000) * out.sampleRate));

  let envGain = 1.0;
  for (let i = 0; i < n; i++) {
    const peak = Math.max(Math.abs(out.left[i]), Math.abs(out.right[i]));
    const required = peak > ceiling ? ceiling / peak : 1.0;
    if (required < envGain) {
      envGain = required; // instantaneous attack to enforce ceiling strictly
    } else {
      envGain = required + (envGain - required) * releaseCoeff;
    }
    out.left[i] *= envGain;
    out.right[i] *= envGain;
    // Hard guard against tiny floating-point overshoot
    if (out.left[i] > ceiling) out.left[i] = ceiling;
    if (out.left[i] < -ceiling) out.left[i] = -ceiling;
    if (out.right[i] > ceiling) out.right[i] = ceiling;
    if (out.right[i] < -ceiling) out.right[i] = -ceiling;
  }
  return out;
}

export function applyLufsNormalize(
  pcm: StereoPcm,
  targetLufs = -14.0,
  ceilingDb = -1.0
): StereoPcm {
  const currentLufs = measureIntegratedLufs(pcm.left, pcm.right, pcm.sampleRate);
  if (currentLufs <= -100) return clonePcm(pcm);
  const deltaDb = Math.max(-24, Math.min(24, targetLufs - currentLufs));
  const boosted = applyAmplify(pcm, deltaDb);
  return applyBrickwallLimiter(boosted, ceilingDb, 50);
}

// Dynamics

export interface CompressorParams {
  thresholdDb: number;
  ratio: number;
  attackMs: number;
  releaseMs: number;
  makeupGainDb: number;
  kneeDb?: number;
}

export function applyCompressor(
  pcm: StereoPcm,
  params: CompressorParams
): StereoPcm {
  const out = clonePcm(pcm);
  const n = out.left.length;
  const { thresholdDb, ratio, attackMs, releaseMs, makeupGainDb } = params;
  const kneeDb = params.kneeDb ?? 6;
  const attackCoeff = Math.exp(-1 / Math.max(1, (attackMs / 1000) * out.sampleRate));
  const releaseCoeff = Math.exp(-1 / Math.max(1, (releaseMs / 1000) * out.sampleRate));
  const makeupLin = Math.pow(10, makeupGainDb / 20);
  const halfKnee = kneeDb * 0.5;

  let env = 0;
  for (let i = 0; i < n; i++) {
    const level = Math.max(Math.abs(out.left[i]), Math.abs(out.right[i]));
    env =
      level > env
        ? level + (env - level) * attackCoeff
        : level + (env - level) * releaseCoeff;
    const envDb = env > 1e-7 ? 20 * Math.log10(env) : -120;

    let gainDb = 0;
    if (kneeDb > 0 && envDb > thresholdDb - halfKnee && envDb < thresholdDb + halfKnee) {
      const x = envDb - thresholdDb + halfKnee;
      gainDb = ((1 / Math.max(1, ratio) - 1) * x * x) / (2 * kneeDb);
    } else if (envDb >= thresholdDb + halfKnee) {
      gainDb = (thresholdDb - envDb) * (1 - 1 / Math.max(1, ratio));
    }

    const lin = Math.pow(10, gainDb / 20) * makeupLin;
    out.left[i] *= lin;
    out.right[i] *= lin;
  }
  return out;
}

export interface NoiseGateParams {
  thresholdDb: number;
  attackMs: number;
  holdMs: number;
  releaseMs: number;
  floorDb: number;
}

export function applyNoiseGate(
  pcm: StereoPcm,
  params: NoiseGateParams
): StereoPcm {
  const out = clonePcm(pcm);
  const n = out.left.length;
  const thresh = Math.pow(10, params.thresholdDb / 20);
  const floor = Math.pow(10, params.floorDb / 20);
  const attackStep = 1 / Math.max(1, (params.attackMs / 1000) * out.sampleRate);
  const releaseStep = 1 / Math.max(1, (params.releaseMs / 1000) * out.sampleRate);
  const holdFrames = Math.max(0, Math.round((params.holdMs / 1000) * out.sampleRate));

  let gain = floor;
  let holdCounter = 0;
  for (let i = 0; i < n; i++) {
    const level = Math.max(Math.abs(out.left[i]), Math.abs(out.right[i]));
    if (level >= thresh) {
      holdCounter = holdFrames;
      gain = Math.min(1, gain + attackStep * (1 - floor));
    } else if (holdCounter > 0) {
      holdCounter -= 1;
      gain = Math.min(1, gain + attackStep * (1 - floor));
    } else {
      gain = Math.max(floor, gain - releaseStep * (1 - floor));
    }
    out.left[i] *= gain;
    out.right[i] *= gain;
  }
  return out;
}

// RBJ Biquad Filters & 10-Band ISO Graphic EQ

interface RbjCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function runBiquadStereo(pcm: StereoPcm, c: RbjCoeffs): StereoPcm {
  const n = pcm.left.length;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  let lx1 = 0, lx2 = 0, ly1 = 0, ly2 = 0;
  let rx1 = 0, rx2 = 0, ry1 = 0, ry2 = 0;

  for (let i = 0; i < n; i++) {
    const lx0 = pcm.left[i];
    const ly0 = c.b0 * lx0 + c.b1 * lx1 + c.b2 * lx2 - c.a1 * ly1 - c.a2 * ly2;
    left[i] = ly0;
    lx2 = lx1; lx1 = lx0; ly2 = ly1; ly1 = ly0;

    const rx0 = pcm.right[i];
    const ry0 = c.b0 * rx0 + c.b1 * rx1 + c.b2 * rx2 - c.a1 * ry1 - c.a2 * ry2;
    right[i] = ry0;
    rx2 = rx1; rx1 = rx0; ry2 = ry1; ry1 = ry0;
  }

  return { left, right, sampleRate: pcm.sampleRate };
}

function rbjHighPass(freq: number, fs: number, q = 0.7071): RbjCoeffs {
  const w0 = (2 * Math.PI * Math.min(freq, fs * 0.48)) / fs;
  const cosw = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: (1 + cosw) / 2 / a0,
    b1: -(1 + cosw) / a0,
    b2: (1 + cosw) / 2 / a0,
    a1: (-2 * cosw) / a0,
    a2: (1 - alpha) / a0,
  };
}

function rbjLowPass(freq: number, fs: number, q = 0.7071): RbjCoeffs {
  const w0 = (2 * Math.PI * Math.min(freq, fs * 0.48)) / fs;
  const cosw = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: (1 - cosw) / 2 / a0,
    b1: (1 - cosw) / a0,
    b2: (1 - cosw) / 2 / a0,
    a1: (-2 * cosw) / a0,
    a2: (1 - alpha) / a0,
  };
}

function rbjNotch(freq: number, fs: number, q = 18): RbjCoeffs {
  const w0 = (2 * Math.PI * Math.min(freq, fs * 0.48)) / fs;
  const cosw = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: 1 / a0,
    b1: (-2 * cosw) / a0,
    b2: 1 / a0,
    a1: (-2 * cosw) / a0,
    a2: (1 - alpha) / a0,
  };
}

function rbjPeakingEq(freq: number, gainDb: number, fs: number, q = 1.4): RbjCoeffs {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * Math.min(freq, fs * 0.45)) / fs;
  const cosw = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha / A;
  return {
    b0: (1 + alpha * A) / a0,
    b1: (-2 * cosw) / a0,
    b2: (1 - alpha * A) / a0,
    a1: (-2 * cosw) / a0,
    a2: (1 - alpha / A) / a0,
  };
}

function rbjBandPass(freq: number, fs: number, q = 1.6): RbjCoeffs {
  const w0 = (2 * Math.PI * Math.min(freq, fs * 0.45)) / fs;
  const cosw = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: alpha / a0,
    b1: 0,
    b2: -alpha / a0,
    a1: (-2 * cosw) / a0,
    a2: (1 - alpha) / a0,
  };
}

export function applyHighPass(pcm: StereoPcm, freqHz: number, q = 0.7071): StereoPcm {
  return runBiquadStereo(pcm, rbjHighPass(freqHz, pcm.sampleRate, q));
}

export function applyLowPass(pcm: StereoPcm, freqHz: number, q = 0.7071): StereoPcm {
  return runBiquadStereo(pcm, rbjLowPass(freqHz, pcm.sampleRate, q));
}

export function applyDeHumNotch(pcm: StereoPcm, mainsHz: 50 | 60 = 50): StereoPcm {
  let out = clonePcm(pcm);
  for (let h = 1; h <= 3; h++) {
    out = runBiquadStereo(out, rbjNotch(mainsHz * h, pcm.sampleRate, 18));
  }
  return out;
}

export function applyGraphicEq(pcm: StereoPcm, gainsDb: number[]): StereoPcm {
  let out = clonePcm(pcm);
  for (let i = 0; i < EQ_BANDS_HZ.length; i++) {
    const g = gainsDb[i] ?? 0;
    if (Math.abs(g) < 0.05) continue;
    if (EQ_BANDS_HZ[i] >= pcm.sampleRate * 0.46) continue;
    out = runBiquadStereo(out, rbjPeakingEq(EQ_BANDS_HZ[i], g, pcm.sampleRate, 1.4));
  }
  return out;
}

// 2-Step Spectral Noise Reduction (STFT Overlap-Add)

export function captureNoiseProfile(
  pcm: StereoPcm,
  startSample: number,
  endSample: number,
  fftSize = 2048
): NoiseProfile {
  const [s, e] = clampRange(pcm.left.length, startSample, endSample);
  const hop = fftSize >> 2;
  const win = hannWindow(fftSize);
  const bins = (fftSize >> 1) + 1;
  const mags = new Float64Array(bins);
  const real = new Float64Array(fftSize);
  const imag = new Float64Array(fftSize);

  let frames = 0;
  for (let pos = s; pos + fftSize <= e || (frames === 0 && pos < e); pos += hop) {
    for (let i = 0; i < fftSize; i++) {
      const idx = pos + i;
      const sample = idx < e ? 0.5 * (pcm.left[idx] + pcm.right[idx]) : 0;
      real[i] = sample * win[i];
      imag[i] = 0;
    }
    fftRadix2(real, imag, false);
    for (let k = 0; k < bins; k++) {
      mags[k] += Math.hypot(real[k], imag[k]);
    }
    frames += 1;
    if (pos + fftSize >= e) break;
  }

  if (frames > 0) {
    for (let k = 0; k < bins; k++) {
      mags[k] /= frames;
    }
  }
  return { fftSize, magnitudes: mags };
}

function reduceNoiseChannel(
  input: Float32Array,
  profile: NoiseProfile,
  strength01: number
): Float32Array {
  const n = input.length;
  const fftSize = profile.fftSize;
  const hop = fftSize >> 2;
  const win = hannWindow(fftSize);
  const out = new Float64Array(n);
  const norm = new Float64Array(n);
  const real = new Float64Array(fftSize);
  const imag = new Float64Array(fftSize);
  const strength = Math.max(0, Math.min(1, strength01)) * 2.4;
  const floor = 0.04;
  const half = fftSize >> 1;

  for (let pos = 0; pos < n; pos += hop) {
    for (let i = 0; i < fftSize; i++) {
      const idx = pos + i;
      real[i] = (idx < n ? input[idx] : 0) * win[i];
      imag[i] = 0;
    }
    fftRadix2(real, imag, false);

    for (let k = 0; k <= half; k++) {
      const mag = Math.hypot(real[k], imag[k]);
      const noise = profile.magnitudes[k] || 0;
      const scale =
        mag > 1e-12 ? Math.max(floor, 1 - (strength * noise) / mag) : floor;
      real[k] *= scale;
      imag[k] *= scale;
      if (k > 0 && k < half) {
        const mirror = fftSize - k;
        real[mirror] *= scale;
        imag[mirror] *= scale;
      }
    }

    fftRadix2(real, imag, true);
    for (let i = 0; i < fftSize; i++) {
      const idx = pos + i;
      if (idx >= n) break;
      out[idx] += real[i] * win[i];
      norm[idx] += win[i] * win[i];
    }
  }

  const res = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    res[i] = norm[i] > 1e-6 ? out[i] / norm[i] : input[i];
  }
  return res;
}

export function applySpectralNoiseReduction(
  pcm: StereoPcm,
  profile: NoiseProfile,
  strength01 = 0.65
): StereoPcm {
  return {
    left: reduceNoiseChannel(pcm.left, profile, strength01),
    right: reduceNoiseChannel(pcm.right, profile, strength01),
    sampleRate: pcm.sampleRate,
  };
}

// Spatial & Speed

export function applyStereoWidth(pcm: StereoPcm, widthPercent: number): StereoPcm {
  const out = clonePcm(pcm);
  const sideGain = Math.max(0, Math.min(2, widthPercent / 100));
  for (let i = 0; i < out.left.length; i++) {
    const mid = 0.5 * (out.left[i] + out.right[i]);
    const side = 0.5 * (out.left[i] - out.right[i]) * sideGain;
    out.left[i] = mid + side;
    out.right[i] = mid - side;
  }
  return out;
}

export function applyPan(pcm: StereoPcm, pan: number): StereoPcm {
  const out = clonePcm(pcm);
  const p = Math.max(-1, Math.min(1, pan));
  const angle = ((p + 1) * Math.PI) / 4;
  const gL = Math.cos(angle);
  const gR = Math.sin(angle);
  for (let i = 0; i < out.left.length; i++) {
    out.left[i] *= gL * Math.SQRT2;
    out.right[i] *= gR * Math.SQRT2;
  }
  return out;
}

export function swapChannels(pcm: StereoPcm): StereoPcm {
  return {
    left: new Float32Array(pcm.right),
    right: new Float32Array(pcm.left),
    sampleRate: pcm.sampleRate,
  };
}

function cubicHermite(y0: number, y1: number, y2: number, y3: number, t: number): number {
  const c0 = y1;
  const c1 = 0.5 * (y2 - y0);
  const c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3;
  const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
  return ((c3 * t + c2) * t + c1) * t + c0;
}

export function applySpeedChange(pcm: StereoPcm, speedFactor: number): StereoPcm {
  const factor = Math.max(0.5, Math.min(2.0, speedFactor));
  if (Math.abs(factor - 1.0) < 0.001) return clonePcm(pcm);
  const srcLen = pcm.left.length;
  const outLen = Math.max(1, Math.round(srcLen / factor));
  const left = new Float32Array(outLen);
  const right = new Float32Array(outLen);

  const sampleAt = (ch: Float32Array, idx: number) =>
    ch[Math.max(0, Math.min(srcLen - 1, idx))];

  for (let i = 0; i < outLen; i++) {
    const pos = i * factor;
    const base = Math.floor(pos);
    const t = pos - base;
    left[i] = cubicHermite(
      sampleAt(pcm.left, base - 1),
      sampleAt(pcm.left, base),
      sampleAt(pcm.left, base + 1),
      sampleAt(pcm.left, base + 2),
      t
    );
    right[i] = cubicHermite(
      sampleAt(pcm.right, base - 1),
      sampleAt(pcm.right, base),
      sampleAt(pcm.right, base + 1),
      sampleAt(pcm.right, base + 2),
      t
    );
  }

  return { left, right, sampleRate: pcm.sampleRate };
}

// Signal Generator

export interface GenerateSignalOptions {
  durationSec: number;
  freqHz: number;
  endFreqHz?: number;
  amplitudeDb: number;
  sampleRate: number;
}

export function generateSignal(
  kind: SignalKind,
  opts: GenerateSignalOptions
): StereoPcm {
  const sr = opts.sampleRate;
  const len = Math.max(1, Math.round(opts.durationSec * sr));
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  const amp = Math.pow(10, opts.amplitudeDb / 20);
  const f0 = Math.max(20, opts.freqHz);
  const f1 = Math.max(20, opts.endFreqHz ?? Math.min(sr * 0.4, f0 * 8));

  let seed = 0x51a7b3c9;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0x100000000) * 2 - 1;
  };

  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    let val = 0;
    if (kind === "sine") {
      val = Math.sin(2 * Math.PI * f0 * t) * amp;
    } else if (kind === "square") {
      val = (Math.sin(2 * Math.PI * f0 * t) >= 0 ? 1 : -1) * amp;
    } else if (kind === "sawtooth") {
      const cyc = (f0 * t) % 1;
      val = (2 * cyc - 1) * amp;
    } else if (kind === "white") {
      val = rand() * amp;
    } else if (kind === "pink") {
      const white = rand();
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      val = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11 * amp;
      b6 = white * 0.115926;
    } else if (kind === "chirp") {
      const ratio = t / Math.max(0.001, opts.durationSec);
      const instFreq = f0 * Math.pow(f1 / f0, ratio);
      phase += (2 * Math.PI * instFreq) / sr;
      val = Math.sin(phase) * amp;
    }
    left[i] = val;
    right[i] = val;
  }

  return { left, right, sampleRate: sr };
}

// Multi-Track Mixer

export interface MixTrackInput {
  pcm: StereoPcm;
  gainDb: number;
  pan: number; // -1..1
  offsetSec: number;
  muted: boolean;
  solo: boolean;
}

export function mixTracks(
  tracks: MixTrackInput[],
  targetSampleRate = 44100
): StereoPcm {
  const anySolo = tracks.some((t) => t.solo);
  const active = tracks.filter((t) => (anySolo ? t.solo : !t.muted));
  if (active.length === 0) {
    return {
      left: new Float32Array(targetSampleRate),
      right: new Float32Array(targetSampleRate),
      sampleRate: targetSampleRate,
    };
  }

  let totalFrames = 0;
  for (const tr of active) {
    const startFrame = Math.max(0, Math.round(tr.offsetSec * targetSampleRate));
    const resampledLen = Math.round(
      (tr.pcm.left.length * targetSampleRate) / tr.pcm.sampleRate
    );
    if (startFrame + resampledLen > totalFrames) {
      totalFrames = startFrame + resampledLen;
    }
  }

  const outL = new Float32Array(Math.max(1, totalFrames));
  const outR = new Float32Array(Math.max(1, totalFrames));

  for (const tr of active) {
    const gain = Math.pow(10, tr.gainDb / 20);
    const p = Math.max(-1, Math.min(1, tr.pan));
    const gL = (p > 0 ? Math.cos((p * Math.PI) / 2) : 1) * gain;
    const gR = (p < 0 ? Math.cos((-p * Math.PI) / 2) : 1) * gain;

    const startFrame = Math.max(0, Math.round(tr.offsetSec * targetSampleRate));
    const srcRate = tr.pcm.sampleRate;
    const srcLen = tr.pcm.left.length;
    const resampledLen = Math.round((srcLen * targetSampleRate) / srcRate);

    if (srcRate === targetSampleRate) {
      for (let i = 0; i < srcLen; i++) {
        outL[startFrame + i] += tr.pcm.left[i] * gL;
        outR[startFrame + i] += tr.pcm.right[i] * gR;
      }
    } else {
      const ratio = srcRate / targetSampleRate;
      for (let i = 0; i < resampledLen; i++) {
        const pos = i * ratio;
        const idx = Math.floor(pos);
        const frac = pos - idx;
        const nextIdx = Math.min(srcLen - 1, idx + 1);
        const sL = tr.pcm.left[idx] * (1 - frac) + tr.pcm.left[nextIdx] * frac;
        const sR = tr.pcm.right[idx] * (1 - frac) + tr.pcm.right[nextIdx] * frac;
        outL[startFrame + i] += sL * gL;
        outR[startFrame + i] += sR * gR;
      }
    }
  }

  return { left: outL, right: outR, sampleRate: targetSampleRate };
}

// Split, Auto-Trim Silence, Vocal Processing, De-Esser, Multiband, Space, Pitch & Quick Recipes

export function splitAtCursor(
  pcm: StereoPcm,
  splitSample: number
): [StereoPcm, StereoPcm] {
  const len = pcm.left.length;
  if (len <= 1) {
    return [clonePcm(pcm), { left: new Float32Array(0), right: new Float32Array(0), sampleRate: pcm.sampleRate }];
  }
  const s = Math.max(1, Math.min(len - 1, Math.floor(splitSample)));
  const a: StereoPcm = {
    left: pcm.left.slice(0, s),
    right: pcm.right.slice(0, s),
    sampleRate: pcm.sampleRate,
  };
  const b: StereoPcm = {
    left: pcm.left.slice(s),
    right: pcm.right.slice(s),
    sampleRate: pcm.sampleRate,
  };
  const fade = Math.min(Math.floor(0.002 * pcm.sampleRate), a.left.length, b.left.length);
  for (let i = 0; i < fade; i++) {
    const gOut = 1 - i / Math.max(1, fade);
    const gIn = i / Math.max(1, fade);
    a.left[a.left.length - fade + i] *= gOut;
    a.right[a.right.length - fade + i] *= gOut;
    b.left[i] *= gIn;
    b.right[i] *= gIn;
  }
  return [a, b];
}

export function autoTrimSilenceEdges(
  pcm: StereoPcm,
  thresholdDb = -48,
  padMs = 250
): StereoPcm {
  const n = pcm.left.length;
  if (n === 0) return clonePcm(pcm);
  const thresh = Math.pow(10, thresholdDb / 20);
  const padFrames = Math.max(0, Math.round((padMs / 1000) * pcm.sampleRate));

  let first = -1;
  let last = -1;
  for (let i = 0; i < n; i++) {
    if (Math.max(Math.abs(pcm.left[i]), Math.abs(pcm.right[i])) > thresh) {
      first = i;
      break;
    }
  }
  if (first === -1) return clonePcm(pcm);

  for (let i = n - 1; i >= first; i--) {
    if (Math.max(Math.abs(pcm.left[i]), Math.abs(pcm.right[i])) > thresh) {
      last = i;
      break;
    }
  }

  const start = Math.max(0, first - padFrames);
  const end = Math.min(n, last + 1 + padFrames);
  if (end - start < Math.floor(0.2 * pcm.sampleRate)) {
    return clonePcm(pcm);
  }

  const out: StereoPcm = {
    left: pcm.left.slice(start, end),
    right: pcm.right.slice(start, end),
    sampleRate: pcm.sampleRate,
  };
  const fadeLen = Math.min(Math.floor(0.015 * pcm.sampleRate), out.left.length >> 2);
  if (fadeLen > 1) {
    for (let i = 0; i < fadeLen; i++) {
      const g = Math.sin((i / (fadeLen - 1)) * (Math.PI / 2));
      out.left[i] *= g;
      out.right[i] *= g;
      const tail = out.left.length - 1 - i;
      out.left[tail] *= g;
      out.right[tail] *= g;
    }
  }
  return out;
}

export function applyVocalIsolator(
  pcm: StereoPcm,
  mode: "remove" | "isolate",
  lowCutHz = 120,
  highCutHz = 8000
): StereoPcm {
  const n = pcm.left.length;
  if (n === 0) return clonePcm(pcm);

  if (mode === "remove") {
    // Band-limited M/S cancellation preserving bass punch and airy stereo highs
    const low = runBiquadStereo(
      runBiquadStereo(pcm, rbjLowPass(lowCutHz, pcm.sampleRate, 0.7071)),
      rbjLowPass(lowCutHz, pcm.sampleRate, 0.7071)
    );
    const high = runBiquadStereo(
      runBiquadStereo(pcm, rbjHighPass(highCutHz, pcm.sampleRate, 0.7071)),
      rbjHighPass(highCutHz, pcm.sampleRate, 0.7071)
    );
    const left = new Float32Array(n);
    const right = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const midL = pcm.left[i] - low.left[i] - high.left[i];
      const midR = pcm.right[i] - low.right[i] - high.right[i];
      const side = 0.5 * (midL - midR);
      left[i] = low.left[i] + side + high.left[i] * 0.65;
      right[i] = low.right[i] - side + high.right[i] * 0.65;
    }
    return { left, right, sampleRate: pcm.sampleRate };
  }

  // Isolate centered vocal via STFT Mid/Side Wiener-like mask
  const fftSize = 2048;
  const hop = fftSize >> 2;
  const half = fftSize >> 1;
  const win = hannWindow(fftSize);
  const midReal = new Float64Array(fftSize);
  const midImag = new Float64Array(fftSize);
  const sideReal = new Float64Array(fftSize);
  const sideImag = new Float64Array(fftSize);
  const outAcc = new Float64Array(n);
  const norm = new Float64Array(n);

  for (let pos = 0; pos < n; pos += hop) {
    for (let i = 0; i < fftSize; i++) {
      const idx = pos + i;
      const l = idx < n ? pcm.left[idx] : 0;
      const r = idx < n ? pcm.right[idx] : 0;
      midReal[i] = 0.5 * (l + r) * win[i];
      midImag[i] = 0;
      sideReal[i] = 0.5 * (l - r) * win[i];
      sideImag[i] = 0;
    }
    fftRadix2(midReal, midImag, false);
    fftRadix2(sideReal, sideImag, false);

    for (let k = 0; k <= half; k++) {
      const freq = (k * pcm.sampleRate) / fftSize;
      const mSq = midReal[k] * midReal[k] + midImag[k] * midImag[k];
      const sSq = sideReal[k] * sideReal[k] + sideImag[k] * sideImag[k];
      let weight = 0.06;
      if (freq >= lowCutHz && freq <= highCutHz) {
        const ratio = mSq / (mSq + 2.5 * sSq + 1e-12);
        weight = Math.max(0.06, Math.pow(ratio, 1.5));
      }
      midReal[k] *= weight;
      midImag[k] *= weight;
      if (k > 0 && k < half) {
        const mirror = fftSize - k;
        midReal[mirror] *= weight;
        midImag[mirror] *= weight;
      }
    }

    fftRadix2(midReal, midImag, true);
    for (let i = 0; i < fftSize; i++) {
      const idx = pos + i;
      if (idx >= n) break;
      outAcc[idx] += midReal[i] * win[i];
      norm[idx] += win[i] * win[i];
    }
  }

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = norm[i] > 1e-6 ? outAcc[i] / norm[i] : 0;
  }
  return { left: out, right: new Float32Array(out), sampleRate: pcm.sampleRate };
}

export interface DeEsserParams {
  freqHz?: number;
  thresholdDb?: number;
  maxReductionDb?: number;
}

export function applyDeEsser(
  pcm: StereoPcm,
  params: DeEsserParams = {}
): StereoPcm {
  const n = pcm.left.length;
  if (n === 0) return clonePcm(pcm);
  const freqHz = Math.max(2500, Math.min(12000, params.freqHz ?? 6500));
  const thresholdDb = params.thresholdDb ?? -24;
  const maxReductionDb = Math.max(0, Math.min(20, params.maxReductionDb ?? 8));

  const band = runBiquadStereo(pcm, rbjBandPass(freqHz, pcm.sampleRate, 1.6));
  const attackCoeff = Math.exp(-1 / Math.max(1, 0.002 * pcm.sampleRate));
  const releaseCoeff = Math.exp(-1 / Math.max(1, 0.045 * pcm.sampleRate));

  const left = new Float32Array(n);
  const right = new Float32Array(n);
  let env = 0;

  for (let i = 0; i < n; i++) {
    const det = Math.max(Math.abs(band.left[i]), Math.abs(band.right[i]));
    env =
      det > env
        ? det + (env - det) * attackCoeff
        : det + (env - det) * releaseCoeff;
    const envDb = env > 1e-7 ? 20 * Math.log10(env) : -120;
    let redDb = 0;
    if (envDb > thresholdDb) {
      redDb = Math.min(maxReductionDb, (envDb - thresholdDb) * 0.85);
    }
    const g = Math.pow(10, -redDb / 20);
    const sub = 1 - g;
    left[i] = pcm.left[i] - sub * band.left[i];
    right[i] = pcm.right[i] - sub * band.right[i];
  }

  return { left, right, sampleRate: pcm.sampleRate };
}

export interface MultibandParams {
  lowCrossoverHz?: number;
  highCrossoverHz?: number;
  lowGainDb?: number;
  midGainDb?: number;
  highGainDb?: number;
  amount?: number; // 0..1
  ceilingDb?: number;
}

export function applyMultibandCompressor(
  pcm: StereoPcm,
  params: MultibandParams = {}
): StereoPcm {
  const n = pcm.left.length;
  if (n === 0) return clonePcm(pcm);
  const lowX = Math.max(60, Math.min(500, params.lowCrossoverHz ?? 200));
  const highX = Math.max(1200, Math.min(8000, params.highCrossoverHz ?? 3000));
  const a = Math.max(0, Math.min(1, params.amount ?? 0.5));
  const lowLin = Math.pow(10, (params.lowGainDb ?? 0) / 20);
  const midLin = Math.pow(10, (params.midGainDb ?? 0) / 20);
  const highLin = Math.pow(10, (params.highGainDb ?? 0) / 20);

  // Linkwitz-Riley 4th-order split (cascaded 2nd-order Butterworth)
  const low = runBiquadStereo(
    runBiquadStereo(pcm, rbjLowPass(lowX, pcm.sampleRate, 0.7071)),
    rbjLowPass(lowX, pcm.sampleRate, 0.7071)
  );
  const midHigh = runBiquadStereo(
    runBiquadStereo(pcm, rbjHighPass(lowX, pcm.sampleRate, 0.7071)),
    rbjHighPass(lowX, pcm.sampleRate, 0.7071)
  );
  const mid = runBiquadStereo(
    runBiquadStereo(midHigh, rbjLowPass(highX, pcm.sampleRate, 0.7071)),
    rbjLowPass(highX, pcm.sampleRate, 0.7071)
  );
  const high = runBiquadStereo(
    runBiquadStereo(midHigh, rbjHighPass(highX, pcm.sampleRate, 0.7071)),
    rbjHighPass(highX, pcm.sampleRate, 0.7071)
  );

  const compLow = applyCompressor(low, {
    thresholdDb: -18 - 6 * a,
    ratio: 1 + 2.5 * a,
    attackMs: 18,
    releaseMs: 160,
    makeupGainDb: 1.5 * a,
  });
  const compMid = applyCompressor(mid, {
    thresholdDb: -18 - 6 * a,
    ratio: 1 + 3.0 * a,
    attackMs: 10,
    releaseMs: 110,
    makeupGainDb: 1.5 * a,
  });
  const compHigh = applyCompressor(high, {
    thresholdDb: -20 - 6 * a,
    ratio: 1 + 3.5 * a,
    attackMs: 5,
    releaseMs: 80,
    makeupGainDb: 1.2 * a,
  });

  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    left[i] =
      compLow.left[i] * lowLin +
      compMid.left[i] * midLin +
      compHigh.left[i] * highLin;
    right[i] =
      compLow.right[i] * lowLin +
      compMid.right[i] * midLin +
      compHigh.right[i] * highLin;
  }

  return applyBrickwallLimiter(
    { left, right, sampleRate: pcm.sampleRate },
    params.ceilingDb ?? -1.0,
    50
  );
}

export interface ReverbParams {
  roomSize?: number; // 0..1
  damping?: number; // 0..1
  preDelayMs?: number;
  wetMix?: number; // 0..1
}

export function applyReverb(
  pcm: StereoPcm,
  params: ReverbParams = {}
): StereoPcm {
  const n = pcm.left.length;
  if (n === 0) return clonePcm(pcm);
  const room = Math.max(0.05, Math.min(0.95, params.roomSize ?? 0.55));
  const damp = Math.max(0.05, Math.min(0.95, params.damping ?? 0.45));
  const wet = Math.max(0, Math.min(1, params.wetMix ?? 0.25));
  const dry = 1 - wet * 0.65;
  const feedback = 0.28 + room * 0.62;
  const scale = pcm.sampleRate / 44100;
  const spread = 23;

  const combBase = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const allpassBase = [556, 441, 341, 225];

  const makeCombs = (offset: number) =>
    combBase.map((len) => {
      const size = Math.max(16, Math.round((len + offset) * scale));
      return { buf: new Float32Array(size), idx: 0, filterStore: 0 };
    });

  const makeAllpasses = (offset: number) =>
    allpassBase.map((len) => {
      const size = Math.max(8, Math.round((len + offset) * scale));
      return { buf: new Float32Array(size), idx: 0 };
    });

  const combsL = makeCombs(0);
  const combsR = makeCombs(spread);
  const apL = makeAllpasses(0);
  const apR = makeAllpasses(spread);

  const preFrames = Math.max(
    0,
    Math.round((Math.max(0, Math.min(120, params.preDelayMs ?? 15)) / 1000) * pcm.sampleRate)
  );
  const preBuf = preFrames > 0 ? new Float32Array(preFrames) : null;
  let preIdx = 0;

  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const damp1 = damp * 0.4;
  const damp2 = 1 - damp1;

  for (let i = 0; i < n; i++) {
    const monoIn = (pcm.left[i] + pcm.right[i]) * 0.015;
    let inSample = monoIn;
    if (preBuf) {
      inSample = preBuf[preIdx];
      preBuf[preIdx] = monoIn;
      preIdx = (preIdx + 1) % preFrames;
    }

    let outL = 0;
    let outR = 0;
    for (let c = 0; c < combsL.length; c++) {
      const cl = combsL[c];
      const yl = cl.buf[cl.idx];
      cl.filterStore = yl * damp2 + cl.filterStore * damp1;
      cl.buf[cl.idx] = inSample + cl.filterStore * feedback;
      cl.idx = (cl.idx + 1) % cl.buf.length;
      outL += yl;

      const cr = combsR[c];
      const yr = cr.buf[cr.idx];
      cr.filterStore = yr * damp2 + cr.filterStore * damp1;
      cr.buf[cr.idx] = inSample + cr.filterStore * feedback;
      cr.idx = (cr.idx + 1) % cr.buf.length;
      outR += yr;
    }

    for (let a = 0; a < apL.length; a++) {
      const al = apL[a];
      const bOutL = al.buf[al.idx];
      const nextL = -outL + bOutL;
      al.buf[al.idx] = outL + bOutL * 0.5;
      al.idx = (al.idx + 1) % al.buf.length;
      outL = nextL;

      const ar = apR[a];
      const bOutR = ar.buf[ar.idx];
      const nextR = -outR + bOutR;
      ar.buf[ar.idx] = outR + bOutR * 0.5;
      ar.idx = (ar.idx + 1) % ar.buf.length;
      outR = nextR;
    }

    left[i] = pcm.left[i] * dry + outL * wet * 3.0;
    right[i] = pcm.right[i] * dry + outR * wet * 3.0;
  }

  return { left, right, sampleRate: pcm.sampleRate };
}

export interface DelayParams {
  delayMs?: number;
  feedback?: number; // 0..0.85
  dampHz?: number;
  pingPong?: boolean;
  wetMix?: number; // 0..1
}

export function applyDelay(
  pcm: StereoPcm,
  params: DelayParams = {}
): StereoPcm {
  const n = pcm.left.length;
  if (n === 0) return clonePcm(pcm);
  const delayMs = Math.max(20, Math.min(1500, params.delayMs ?? 320));
  const feedback = Math.max(0, Math.min(0.85, params.feedback ?? 0.38));
  const dampHz = Math.max(800, Math.min(16000, params.dampHz ?? 4500));
  const wet = Math.max(0, Math.min(1, params.wetMix ?? 0.25));
  const pingPong = params.pingPong ?? true;
  const delaySamples = Math.max(1, Math.round((delayMs / 1000) * pcm.sampleRate));

  const bufL = new Float32Array(delaySamples);
  const bufR = new Float32Array(delaySamples);
  let idx = 0;

  const dampAlpha = 1 - Math.exp((-2 * Math.PI * dampHz) / pcm.sampleRate);
  let lpL = 0;
  let lpR = 0;

  const left = new Float32Array(n);
  const right = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const dL = bufL[idx];
    const dR = bufR[idx];
    lpL += dampAlpha * (dL - lpL);
    lpR += dampAlpha * (dR - lpR);

    const inL = pcm.left[i];
    const inR = pcm.right[i];
    if (pingPong) {
      bufL[idx] = inL + lpR * feedback;
      bufR[idx] = inR + lpL * feedback;
    } else {
      bufL[idx] = inL + lpL * feedback;
      bufR[idx] = inR + lpR * feedback;
    }
    idx = (idx + 1) % delaySamples;

    left[i] = inL + dL * wet;
    right[i] = inR + dR * wet;
  }

  return { left, right, sampleRate: pcm.sampleRate };
}

export interface TapeSaturationParams {
  driveDb?: number; // 0..18
  warmth?: number; // 0..1
  mix?: number; // 0..1
}

export function applyTapeSaturation(
  pcm: StereoPcm,
  params: TapeSaturationParams = {}
): StereoPcm {
  const n = pcm.left.length;
  if (n === 0) return clonePcm(pcm);
  const drive = Math.pow(10, Math.max(0, Math.min(18, params.driveDb ?? 4)) / 20);
  const bias = 0.04 * Math.max(0, Math.min(1, params.warmth ?? 0.4));
  const mix = Math.max(0, Math.min(1, params.mix ?? 0.45));
  const normDrive = Math.tanh(drive);

  const satL = new Float32Array(n);
  const satR = new Float32Array(n);
  let dcPrevXL = 0, dcPrevYL = 0;
  let dcPrevXR = 0, dcPrevYR = 0;
  const r = Math.exp((-2 * Math.PI * 15) / pcm.sampleRate);

  let inEnergy = 0;
  let satEnergy = 0;

  for (let i = 0; i < n; i++) {
    const rawL = (Math.tanh(pcm.left[i] * drive + bias) - Math.tanh(bias)) / normDrive;
    const rawR = (Math.tanh(pcm.right[i] * drive + bias) - Math.tanh(bias)) / normDrive;
    // 1-pole DC blocker
    const yL = rawL - dcPrevXL + r * dcPrevYL;
    dcPrevXL = rawL; dcPrevYL = yL;
    const yR = rawR - dcPrevXR + r * dcPrevYR;
    dcPrevXR = rawR; dcPrevYR = yR;
    satL[i] = yL;
    satR[i] = yR;
    inEnergy += pcm.left[i] * pcm.left[i] + pcm.right[i] * pcm.right[i];
    satEnergy += yL * yL + yR * yR;
  }

  const rmsGain =
    satEnergy > 1e-12 && inEnergy > 1e-12
      ? Math.max(0.5, Math.min(2.0, Math.sqrt(inEnergy / satEnergy)))
      : 1.0;

  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    left[i] = pcm.left[i] * (1 - mix) + satL[i] * rmsGain * mix;
    right[i] = pcm.right[i] * (1 - mix) + satR[i] * rmsGain * mix;
  }

  return { left, right, sampleRate: pcm.sampleRate };
}

export interface ChorusParams {
  rateHz?: number;
  depthMs?: number;
  wetMix?: number;
}

export function applyChorus(
  pcm: StereoPcm,
  params: ChorusParams = {}
): StereoPcm {
  const n = pcm.left.length;
  if (n === 0) return clonePcm(pcm);
  const rateHz = Math.max(0.1, Math.min(6.0, params.rateHz ?? 1.2));
  const depthMs = Math.max(0.5, Math.min(8.0, params.depthMs ?? 3.5));
  const wet = Math.max(0, Math.min(1, params.wetMix ?? 0.35));
  const baseMs = 12;
  const maxDelay = Math.ceil(((baseMs + depthMs + 2) / 1000) * pcm.sampleRate);

  const bufL = new Float32Array(maxDelay);
  const bufR = new Float32Array(maxDelay);
  let writeIdx = 0;

  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const readInterp = (buf: Float32Array, delaySamples: number) => {
    let readPos = writeIdx - delaySamples;
    while (readPos < 0) readPos += maxDelay;
    const i0 = Math.floor(readPos) % maxDelay;
    const i1 = (i0 + 1) % maxDelay;
    const frac = readPos - Math.floor(readPos);
    return buf[i0] * (1 - frac) + buf[i1] * frac;
  };

  for (let i = 0; i < n; i++) {
    bufL[writeIdx] = pcm.left[i];
    bufR[writeIdx] = pcm.right[i];
    const phase = (2 * Math.PI * rateHz * i) / pcm.sampleRate;
    const dL = ((baseMs + Math.sin(phase) * depthMs) / 1000) * pcm.sampleRate;
    const dR = ((baseMs + Math.cos(phase) * depthMs) / 1000) * pcm.sampleRate;
    const wL = readInterp(bufL, dL);
    const wR = readInterp(bufR, dR);
    left[i] = pcm.left[i] * (1 - wet * 0.4) + wL * wet;
    right[i] = pcm.right[i] * (1 - wet * 0.4) + wR * wet;
    writeIdx = (writeIdx + 1) % maxDelay;
  }

  return { left, right, sampleRate: pcm.sampleRate };
}

export function applyTimeStretch(pcm: StereoPcm, tempoFactor: number): StereoPcm {
  const factor = Math.max(0.5, Math.min(2.0, tempoFactor));
  if (Math.abs(factor - 1.0) < 0.002 || pcm.left.length < 256) {
    return clonePcm(pcm);
  }
  const sr = pcm.sampleRate;
  const srcLen = pcm.left.length;
  const outLen = Math.max(1, Math.round(srcLen / factor));

  let winSize = Math.round(0.04 * sr);
  if (winSize % 2 !== 0) winSize += 1;
  winSize = Math.max(256, Math.min(srcLen, winSize));
  const synHop = winSize >> 1;
  const anaHop = synHop * factor;
  const searchRadius = Math.min(Math.round(0.008 * sr), synHop >> 1);
  const win = hannWindow(winSize);

  const outL = new Float64Array(outLen + winSize);
  const outR = new Float64Array(outLen + winSize);
  const norm = new Float64Array(outLen + winSize);

  let prevStart = 0;
  let frameIdx = 0;
  for (let synPos = 0; synPos < outLen; synPos += synHop) {
    const nominal = Math.round(frameIdx * anaHop);
    let bestPos = Math.max(0, Math.min(srcLen - winSize, nominal));

    if (frameIdx > 0 && searchRadius > 0) {
      // Cross-correlate natural continuation after previous grain against candidates
      const natStart = prevStart + synHop;
      if (natStart + synHop <= srcLen) {
        let bestCorr = -Infinity;
        const lo = Math.max(0, nominal - searchRadius);
        const hi = Math.min(srcLen - winSize, nominal + searchRadius);
        // Step by 2 samples for fast deterministic alignment
        for (let cand = lo; cand <= hi; cand += 2) {
          let num = 0;
          let eA = 0;
          let eB = 0;
          for (let k = 0; k < synHop; k += 2) {
            const a = pcm.left[natStart + k] + pcm.right[natStart + k];
            const b = pcm.left[cand + k] + pcm.right[cand + k];
            num += a * b;
            eA += a * a;
            eB += b * b;
          }
          const denom = Math.sqrt(eA * eB);
          const score = denom > 1e-10 ? num / denom : 0;
          if (score > bestCorr) {
            bestCorr = score;
            bestPos = cand;
          }
        }
      }
    }

    for (let i = 0; i < winSize; i++) {
      const sIdx = bestPos + i;
      if (sIdx >= srcLen) break;
      const w = win[i];
      outL[synPos + i] += pcm.left[sIdx] * w;
      outR[synPos + i] += pcm.right[sIdx] * w;
      norm[synPos + i] += w * w;
    }

    prevStart = bestPos;
    frameIdx += 1;
  }

  const left = new Float32Array(outLen);
  const right = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const g = norm[i] > 1e-6 ? 1 / norm[i] : 0;
    left[i] = outL[i] * g;
    right[i] = outR[i] * g;
  }
  return { left, right, sampleRate: sr };
}

export function applyPitchShift(pcm: StereoPcm, semitones: number): StereoPcm {
  const st = Math.max(-12, Math.min(12, semitones));
  if (Math.abs(st) < 0.01 || pcm.left.length === 0) {
    return clonePcm(pcm);
  }
  const ratio = Math.pow(2, st / 12);
  // Stretch inversely, then resample by ratio to shift pitch while keeping duration constant
  const stretched = applyTimeStretch(pcm, 1 / ratio);
  const shifted = applySpeedChange(stretched, ratio);
  const targetLen = pcm.left.length;
  const left = new Float32Array(targetLen);
  const right = new Float32Array(targetLen);
  const copyLen = Math.min(targetLen, shifted.left.length);
  left.set(shifted.left.subarray(0, copyLen), 0);
  right.set(shifted.right.subarray(0, copyLen), 0);
  return { left, right, sampleRate: pcm.sampleRate };
}

export type QuickRecipeId =
  | "routenote"
  | "streaming"
  | "podcast"
  | "warm_master"
  | "karaoke"
  | "vocal_iso";

export function applyQuickRecipe(
  pcm: StereoPcm,
  recipe: QuickRecipeId
): StereoPcm {
  switch (recipe) {
    case "routenote": {
      const thresh = Math.pow(10, -48 / 20);
      let first = 0;
      let last = pcm.left.length - 1;
      for (let i = 0; i < pcm.left.length; i++) {
        if (Math.max(Math.abs(pcm.left[i]), Math.abs(pcm.right[i])) > thresh) {
          first = i;
          break;
        }
      }
      for (let i = pcm.left.length - 1; i >= first; i--) {
        if (Math.max(Math.abs(pcm.left[i]), Math.abs(pcm.right[i])) > thresh) {
          last = i;
          break;
        }
      }
      const leadSec = first / pcm.sampleRate;
      const trailSec = (pcm.left.length - 1 - last) / pcm.sampleRate;
      const trimmed =
        leadSec > 7.5 || trailSec > 7.5
          ? autoTrimSilenceEdges(pcm, -48, 400)
          : clonePcm(pcm);
      const hp = applyHighPass(trimmed, 28);
      return applyLufsNormalize(hp, -14, -0.5);
    }
    case "streaming": {
      const hp = applyHighPass(pcm, 30);
      const mb = applyMultibandCompressor(hp, { amount: 0.45, ceilingDb: -1.0 });
      const sat = applyTapeSaturation(mb, { driveDb: 1.5, warmth: 0.35, mix: 0.25 });
      return applyLufsNormalize(sat, -14, -1.0);
    }
    case "podcast": {
      const hp = applyHighPass(pcm, 85);
      const dehum = applyDeHumNotch(hp, 50);
      const deess = applyDeEsser(dehum, { freqHz: 6500, thresholdDb: -22, maxReductionDb: 6 });
      const comp = applyCompressor(deess, {
        thresholdDb: -20,
        ratio: 3.5,
        attackMs: 8,
        releaseMs: 110,
        makeupGainDb: 2.5,
      });
      return applyLufsNormalize(comp, -16, -1.0);
    }
    case "warm_master": {
      const eq = applyGraphicEq(pcm, EQ_PRESETS[2].gains);
      const sat = applyTapeSaturation(eq, { driveDb: 3, warmth: 0.5, mix: 0.35 });
      const mb = applyMultibandCompressor(sat, {
        lowGainDb: 0.8,
        highGainDb: 0.5,
        amount: 0.4,
        ceilingDb: -1.0,
      });
      return applyLufsNormalize(mb, -14, -1.0);
    }
    case "karaoke": {
      const rem = applyVocalIsolator(pcm, "remove");
      return applyPeakNormalize(rem, -1.0, true);
    }
    case "vocal_iso": {
      const iso = applyVocalIsolator(pcm, "isolate");
      const hp = applyHighPass(iso, 100);
      const deess = applyDeEsser(hp, { freqHz: 6500, thresholdDb: -24, maxReductionDb: 6 });
      return applyPeakNormalize(deess, -1.0, true);
    }
  }
}
