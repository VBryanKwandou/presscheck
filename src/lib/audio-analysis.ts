// Pure TypeScript FFT, STFT Spectrogram, ITU-R BS.1770-4 LUFS, True Peak, LRA, BPM/Key detection, and stereo audio statistics

export interface AudioStats {
  peakLeftDb: number;
  peakRightDb: number;
  peakDb: number;
  truePeakDb: number;
  rmsDb: number;
  lufs: number;
  lraLu: number;
  crestFactorDb: number;
  dcOffsetLeft: number;
  dcOffsetRight: number;
  correlation: number;
  clippedSamples: number;
  durationSec: number;
}

export interface BpmKeyEstimate {
  bpm: number | null;
  bpmConfidence: number;
  key: string | null;
  keyConfidence: number;
}

export interface SpectrogramData {
  bins: number;
  cols: number;
  sampleRate: number;
  durationSec: number;
  magnitudes: Float32Array; // row-major [col * bins + bin], normalized 0..1
}

export function fftRadix2(
  real: Float64Array,
  imag: Float64Array,
  inverse = false
): void {
  const n = real.length;
  if (n <= 1 || (n & (n - 1)) !== 0) {
    throw new Error("FFT length must be a power of 2.");
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
  }

  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (sign * 2 * Math.PI) / len;
    const wLenR = Math.cos(angle);
    const wLenI = Math.sin(angle);

    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      for (let k = 0; k < half; k++) {
        const uIdx = i + k;
        const vIdx = uIdx + half;
        const vr = real[vIdx] * wr - imag[vIdx] * wi;
        const vi = real[vIdx] * wi + imag[vIdx] * wr;
        real[vIdx] = real[uIdx] - vr;
        imag[vIdx] = imag[uIdx] - vi;
        real[uIdx] += vr;
        imag[uIdx] += vi;
        const nextWr = wr * wLenR - wi * wLenI;
        wi = wr * wLenI + wi * wLenR;
        wr = nextWr;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      real[i] *= invN;
      imag[i] *= invN;
    }
  }
}

export function fftReal(signal: Float32Array | Float64Array): {
  real: Float64Array;
  imag: Float64Array;
} {
  const n = signal.length;
  const real = new Float64Array(n);
  const imag = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    real[i] = signal[i];
  }
  fftRadix2(real, imag, false);
  return { real, imag };
}

export function hannWindow(size: number): Float64Array {
  const win = new Float64Array(size);
  const denom = Math.max(1, size - 1);
  for (let i = 0; i < size; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / denom));
  }
  return win;
}

export function computeSpectrumDb(
  samples: Float32Array,
  sampleRate: number,
  fftSize = 2048
): { freqs: Float32Array; db: Float32Array } {
  if (sampleRate <= 0) {
    throw new Error("Sample rate must be positive.");
  }
  const n = fftSize;
  const win = hannWindow(n);
  const real = new Float64Array(n);
  const imag = new Float64Array(n);
  const copyLen = Math.min(samples.length, n);
  let winSum = 0;
  for (let i = 0; i < copyLen; i++) {
    real[i] = samples[i] * win[i];
    winSum += win[i];
  }
  const norm = winSum > 0 ? 2 / winSum : 1;
  fftRadix2(real, imag, false);

  const bins = n >> 1;
  const freqs = new Float32Array(bins);
  const db = new Float32Array(bins);
  for (let k = 0; k < bins; k++) {
    freqs[k] = (k * sampleRate) / n;
    const mag = Math.hypot(real[k], imag[k]) * norm;
    db[k] = mag > 1e-9 ? 20 * Math.log10(mag) : -120;
  }
  return { freqs, db };
}

export function computeSpectrogram(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  fftSize = 512,
  hopSize = 256,
  maxCols = 320
): SpectrogramData {
  const totalFrames = Math.min(left.length, right.length);
  const durationSec = sampleRate > 0 ? totalFrames / sampleRate : 0;
  const bins = fftSize >> 1;

  if (totalFrames === 0) {
    return {
      bins,
      cols: 0,
      sampleRate,
      durationSec: 0,
      magnitudes: new Float32Array(0),
    };
  }

  const rawCols = Math.max(1, Math.floor((totalFrames - fftSize) / hopSize) + 1);
  const cols = Math.min(maxCols, rawCols);
  const stride =
    cols > 1 && totalFrames > fftSize ? (totalFrames - fftSize) / (cols - 1) : hopSize;

  const win = hannWindow(fftSize);
  const real = new Float64Array(fftSize);
  const imag = new Float64Array(fftSize);
  const magnitudes = new Float32Array(cols * bins);
  const floorDb = -90;
  const spanDb = 90;

  for (let c = 0; c < cols; c++) {
    const start = Math.max(0, Math.min(totalFrames - 1, Math.floor(c * stride)));
    for (let i = 0; i < fftSize; i++) {
      const idx = start + i;
      const mono = idx < totalFrames ? 0.5 * (left[idx] + right[idx]) : 0;
      real[i] = mono * win[i];
      imag[i] = 0;
    }
    fftRadix2(real, imag, false);

    const rowOffset = c * bins;
    for (let k = 0; k < bins; k++) {
      const mag = (Math.hypot(real[k], imag[k]) * 2) / fftSize;
      const db = mag > 1e-9 ? 20 * Math.log10(mag) : floorDb;
      magnitudes[rowOffset + k] = Math.max(0, Math.min(1, (db - floorDb) / spanDb));
    }
  }

  return { bins, cols, sampleRate, durationSec, magnitudes };
}

interface BiquadCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function getBs1770PreFilter(fs: number): BiquadCoeffs {
  const f0 = 1681.974450955533;
  const G = 3.999843853973347;
  const Q = 0.7071752369554196;
  const K = Math.tan((Math.PI * f0) / fs);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  const a0 = 1 + K / Q + K * K;
  return {
    b0: (Vh + (Vb * K) / Q + K * K) / a0,
    b1: (2 * (K * K - Vh)) / a0,
    b2: (Vh - (Vb * K) / Q + K * K) / a0,
    a1: (2 * (K * K - 1)) / a0,
    a2: (1 - K / Q + K * K) / a0,
  };
}

function getBs1770RlbFilter(fs: number): BiquadCoeffs {
  const f0 = 38.13547087602444;
  const Q = 0.5003270373238773;
  const K = Math.tan((Math.PI * f0) / fs);
  const a0 = 1 + K / Q + K * K;
  return {
    b0: 1 / a0,
    b1: -2 / a0,
    b2: 1 / a0,
    a1: (2 * (K * K - 1)) / a0,
    a2: (1 - K / Q + K * K) / a0,
  };
}

function applyBiquadCopy(input: Float32Array, c: BiquadCoeffs): Float64Array {
  const out = new Float64Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function applyBiquadDouble(input: Float64Array, c: BiquadCoeffs): Float64Array {
  const out = new Float64Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

export function measureIntegratedLufs(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number
): number {
  const n = Math.min(left.length, right.length);
  if (n === 0 || sampleRate <= 0) return -120;

  const pre = getBs1770PreFilter(sampleRate);
  const rlb = getBs1770RlbFilter(sampleRate);
  const kL = applyBiquadDouble(applyBiquadCopy(left, pre), rlb);
  const kR = applyBiquadDouble(applyBiquadCopy(right, pre), rlb);

  const blockSize = Math.max(1, Math.round(0.4 * sampleRate));
  const stepSize = Math.max(1, Math.round(0.1 * sampleRate));

  const meanSquares: number[] = [];
  if (n < blockSize) {
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      sumSq += kL[i] * kL[i] + kR[i] * kR[i];
    }
    const ms = sumSq / n;
    const lufs = ms > 1e-12 ? -0.691 + 10 * Math.log10(ms) : -120;
    return Number(Math.max(-120, lufs).toFixed(2));
  }

  for (let start = 0; start + blockSize <= n; start += stepSize) {
    let sumSq = 0;
    const end = start + blockSize;
    for (let i = start; i < end; i++) {
      sumSq += kL[i] * kL[i] + kR[i] * kR[i];
    }
    meanSquares.push(sumSq / blockSize);
  }

  // Stage 1: absolute gate at -70 LUFS
  const absGate = Math.pow(10, (-70 + 0.691) / 10);
  const aboveAbs = meanSquares.filter((ms) => ms > absGate);
  if (aboveAbs.length === 0) return -120;

  const avgAbs = aboveAbs.reduce((a, b) => a + b, 0) / aboveAbs.length;
  const relThresholdDb = -0.691 + 10 * Math.log10(avgAbs) - 10;
  const relGate = Math.pow(10, (relThresholdDb + 0.691) / 10);

  // Stage 2: relative gate at -10 LU below Stage 1 mean
  const aboveRel = aboveAbs.filter((ms) => ms > relGate);
  if (aboveRel.length === 0) return -120;

  const avgRel = aboveRel.reduce((a, b) => a + b, 0) / aboveRel.length;
  const lufs = -0.691 + 10 * Math.log10(avgRel);
  return Number(Math.max(-120, lufs).toFixed(2));
}

function catmullRom(y0: number, y1: number, y2: number, y3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * y1 +
      (-y0 + y2) * t +
      (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 +
      (-y0 + 3 * y1 - 3 * y2 + y3) * t3)
  );
}

export function measureTruePeakDb(left: Float32Array, right: Float32Array): number {
  const n = Math.min(left.length, right.length);
  if (n === 0) return -120;

  let maxPeak = 0;
  const scanChannel = (ch: Float32Array) => {
    for (let i = 0; i < n; i++) {
      const s = Math.abs(ch[i]);
      if (s > maxPeak) maxPeak = s;
      if (i + 1 < n) {
        const y0 = ch[i > 0 ? i - 1 : 0];
        const y1 = ch[i];
        const y2 = ch[i + 1];
        const y3 = ch[i + 2 < n ? i + 2 : n - 1];
        // 4x oversampling (t = 0.25, 0.5, 0.75) for inter-sample peaks
        const a = Math.abs(catmullRom(y0, y1, y2, y3, 0.25));
        const b = Math.abs(catmullRom(y0, y1, y2, y3, 0.5));
        const c = Math.abs(catmullRom(y0, y1, y2, y3, 0.75));
        if (a > maxPeak) maxPeak = a;
        if (b > maxPeak) maxPeak = b;
        if (c > maxPeak) maxPeak = c;
      }
    }
  };

  scanChannel(left);
  scanChannel(right);

  if (maxPeak <= 1e-7) return -120;
  return Number((20 * Math.log10(maxPeak)).toFixed(2));
}

export function measureDynamicRangeLra(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number
): number {
  const n = Math.min(left.length, right.length);
  if (n === 0 || sampleRate <= 0) return 0;

  const blockSize = Math.round(3.0 * sampleRate);
  if (n < blockSize) return 0;

  const stepSize = Math.max(1, Math.round(0.5 * sampleRate));
  const pre = getBs1770PreFilter(sampleRate);
  const rlb = getBs1770RlbFilter(sampleRate);
  const kL = applyBiquadDouble(applyBiquadCopy(left, pre), rlb);
  const kR = applyBiquadDouble(applyBiquadCopy(right, pre), rlb);

  const absGate = Math.pow(10, (-70 + 0.691) / 10);
  const shortTermsMs: number[] = [];

  for (let start = 0; start + blockSize <= n; start += stepSize) {
    let sumSq = 0;
    const end = start + blockSize;
    for (let i = start; i < end; i++) {
      sumSq += kL[i] * kL[i] + kR[i] * kR[i];
    }
    const ms = sumSq / blockSize;
    if (ms > absGate) {
      shortTermsMs.push(ms);
    }
  }

  if (shortTermsMs.length < 2) return 0;

  const avgAbs = shortTermsMs.reduce((a, b) => a + b, 0) / shortTermsMs.length;
  const relThresholdDb = -0.691 + 10 * Math.log10(avgAbs) - 20;
  const relGate = Math.pow(10, (relThresholdDb + 0.691) / 10);

  const gatedLu = shortTermsMs
    .filter((ms) => ms > relGate)
    .map((ms) => -0.691 + 10 * Math.log10(ms))
    .sort((a, b) => a - b);

  if (gatedLu.length < 2) return 0;

  const p10Idx = Math.floor(0.1 * (gatedLu.length - 1));
  const p95Idx = Math.min(gatedLu.length - 1, Math.ceil(0.95 * (gatedLu.length - 1)));
  return Number(Math.max(0, gatedLu[p95Idx] - gatedLu[p10Idx]).toFixed(1));
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function pearsonCorr(a: number[], b: number[]): number {
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < 12; i++) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= 12;
  meanB /= 12;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < 12; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const denom = Math.sqrt(denA * denB);
  return denom > 1e-12 ? num / denom : 0;
}

export function detectBpmAndKey(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number
): BpmKeyEstimate {
  const n = Math.min(left.length, right.length);
  if (n < sampleRate * 1.0 || sampleRate <= 0) {
    return { bpm: null, bpmConfidence: 0, key: null, keyConfidence: 0 };
  }

  // BPM Detection via onset flux autocorrelation
  const winLen = Math.max(1, Math.round(0.02 * sampleRate));
  const hopLen = Math.max(1, Math.round(0.01 * sampleRate));
  const hopRate = sampleRate / hopLen;
  const maxBpmFrames = Math.min(
    Math.floor((n - winLen) / hopLen) + 1,
    Math.floor(hopRate * 90)
  );

  let bpm: number | null = null;
  let bpmConfidence = 0;

  if (maxBpmFrames > 250) {
    const rms = new Float32Array(maxBpmFrames);
    for (let f = 0; f < maxBpmFrames; f++) {
      const start = f * hopLen;
      let sumSq = 0;
      for (let i = 0; i < winLen; i++) {
        const m = 0.5 * (left[start + i] + right[start + i]);
        sumSq += m * m;
      }
      rms[f] = Math.sqrt(sumSq / winLen);
    }

    const flux = new Float32Array(maxBpmFrames);
    let fluxMean = 0;
    for (let f = 1; f < maxBpmFrames; f++) {
      const diff = rms[f] - rms[f - 1];
      const v = diff > 0 ? diff : 0;
      flux[f] = v;
      fluxMean += v;
    }
    fluxMean /= maxBpmFrames;

    let energy = 0;
    for (let f = 0; f < maxBpmFrames; f++) {
      flux[f] -= fluxMean;
      energy += flux[f] * flux[f];
    }

    if (energy > 1e-8) {
      const minLag = Math.max(1, Math.round((hopRate * 60) / 180));
      const maxLag = Math.min(maxBpmFrames >> 1, Math.round((hopRate * 60) / 60));

      let bestLag = -1;
      let bestWeighted = 0;
      let bestRaw = 0;

      for (let lag = minLag; lag <= maxLag; lag++) {
        let sum = 0;
        const limit = maxBpmFrames - lag;
        for (let i = 0; i < limit; i++) {
          sum += flux[i] * flux[i + lag];
        }
        const rawCorr = sum / energy;
        const candBpm = (hopRate * 60) / lag;
        // Mild octave preference toward 80-160 BPM
        const octaveWeight = candBpm >= 80 && candBpm <= 160 ? 1.0 : 0.88;
        const weighted = rawCorr * octaveWeight;
        if (weighted > bestWeighted) {
          bestWeighted = weighted;
          bestRaw = rawCorr;
          bestLag = lag;
        }
      }

      if (bestLag > 0 && bestRaw >= 0.18) {
        bpm = Math.round((hopRate * 60) / bestLag);
        bpmConfidence = Number(Math.max(0, Math.min(1, bestRaw)).toFixed(2));
      }
    }
  }

  // Musical Key Detection via FFT chroma + Krumhansl-Schmuckler profiles
  const fftSize = 4096;
  let key: string | null = null;
  let keyConfidence = 0;

  if (n >= fftSize) {
    const numFrames = Math.min(60, Math.max(1, Math.floor(n / fftSize)));
    const stride = numFrames > 1 ? Math.floor((n - fftSize) / (numFrames - 1)) : 0;
    const win = hannWindow(fftSize);
    const real = new Float64Array(fftSize);
    const imag = new Float64Array(fftSize);
    const chroma = new Array<number>(12).fill(0);
    const half = fftSize >> 1;

    for (let f = 0; f < numFrames; f++) {
      const start = f * stride;
      for (let i = 0; i < fftSize; i++) {
        const mono = 0.5 * (left[start + i] + right[start + i]);
        real[i] = mono * win[i];
        imag[i] = 0;
      }
      fftRadix2(real, imag, false);

      for (let k = 1; k < half; k++) {
        const freq = (k * sampleRate) / fftSize;
        if (freq < 65 || freq > 3600) continue;
        const magSq = real[k] * real[k] + imag[k] * imag[k];
        if (magSq < 1e-10) continue;
        const midi = 69 + 12 * Math.log2(freq / 440);
        const pc = ((Math.round(midi) % 12) + 12) % 12;
        chroma[pc] += magSq;
      }
    }

    const totalEnergy = chroma.reduce((a, b) => a + b, 0);
    if (totalEnergy > 1e-8) {
      const normChroma = chroma.map((v) => v / totalEnergy);
      let bestScore = -1;
      let bestName: string | null = null;

      for (let root = 0; root < 12; root++) {
        const rotated = new Array<number>(12);
        for (let i = 0; i < 12; i++) {
          rotated[i] = normChroma[(i + root) % 12];
        }
        const majScore = pearsonCorr(rotated, MAJOR_PROFILE);
        if (majScore > bestScore) {
          bestScore = majScore;
          bestName = `${NOTE_NAMES[root]} major`;
        }
        const minScore = pearsonCorr(rotated, MINOR_PROFILE);
        if (minScore > bestScore) {
          bestScore = minScore;
          bestName = `${NOTE_NAMES[root]} minor`;
        }
      }

      if (bestName && bestScore > 0.25) {
        key = bestName;
        keyConfidence = Number(Math.max(0, Math.min(1, bestScore)).toFixed(2));
      }
    }
  }

  return { bpm, bpmConfidence, key, keyConfidence };
}

export function measureAudioStats(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number
): AudioStats {
  const n = Math.min(left.length, right.length);
  if (n === 0 || sampleRate <= 0) {
    return {
      peakLeftDb: -120,
      peakRightDb: -120,
      peakDb: -120,
      truePeakDb: -120,
      rmsDb: -120,
      lufs: -120,
      lraLu: 0,
      crestFactorDb: 0,
      dcOffsetLeft: 0,
      dcOffsetRight: 0,
      correlation: 0,
      clippedSamples: 0,
      durationSec: 0,
    };
  }

  let peakL = 0;
  let peakR = 0;
  let sumL = 0;
  let sumR = 0;
  let sumSqL = 0;
  let sumSqR = 0;
  let sumLR = 0;
  let clippedSamples = 0;

  for (let i = 0; i < n; i++) {
    const l = left[i];
    const r = right[i];
    const al = l < 0 ? -l : l;
    const ar = r < 0 ? -r : r;
    if (al > peakL) peakL = al;
    if (ar > peakR) peakR = ar;
    if (al >= 0.9999 || ar >= 0.9999) clippedSamples += 1;
    sumL += l;
    sumR += r;
    sumSqL += l * l;
    sumSqR += r * r;
    sumLR += l * r;
  }

  const peak = Math.max(peakL, peakR);
  const rms = Math.sqrt((sumSqL + sumSqR) / (2 * n));
  const peakLeftDb = peakL > 1e-7 ? 20 * Math.log10(peakL) : -120;
  const peakRightDb = peakR > 1e-7 ? 20 * Math.log10(peakR) : -120;
  const peakDb = peak > 1e-7 ? 20 * Math.log10(peak) : -120;
  const rmsDb = rms > 1e-7 ? 20 * Math.log10(rms) : -120;
  const denom = Math.sqrt(sumSqL * sumSqR);
  const correlation = denom > 1e-12 ? Math.max(-1, Math.min(1, sumLR / denom)) : 0;
  const crestFactorDb = peak > 1e-7 && rms > 1e-7 ? peakDb - rmsDb : 0;
  const lufs = measureIntegratedLufs(left, right, sampleRate);
  const truePeakDb = measureTruePeakDb(left, right);
  const lraLu = measureDynamicRangeLra(left, right, sampleRate);

  return {
    peakLeftDb: Number(peakLeftDb.toFixed(2)),
    peakRightDb: Number(peakRightDb.toFixed(2)),
    peakDb: Number(peakDb.toFixed(2)),
    truePeakDb,
    rmsDb: Number(rmsDb.toFixed(2)),
    lufs,
    lraLu,
    crestFactorDb: Number(crestFactorDb.toFixed(2)),
    dcOffsetLeft: Number((sumL / n).toFixed(6)),
    dcOffsetRight: Number((sumR / n).toFixed(6)),
    correlation: Number(correlation.toFixed(3)),
    clippedSamples,
    durationSec: Number((n / sampleRate).toFixed(3)),
  };
}
