import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";

const nodeMajor = Number(process.versions.node.split(".")[0]);
assert.ok(nodeMajor >= 22, `Expected Node >= 22, got ${process.versions.node}`);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier.startsWith(".") &&
      !/\.[a-z0-9]+$/i.test(specifier) &&
      context.parentURL
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const tsCandidate = path.resolve(parentDir, `${specifier}.ts`);
      if (fs.existsSync(tsCandidate)) {
        return { url: pathToFileURL(tsCandidate).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const { sanitizeTrackBaseName, isRouteNoteCleanFilename, deduplicateBaseName } = await import(
  "../src/lib/filename.ts"
);
const { encodeStereo16Flac, floatToInt16Dithered } = await import(
  "../src/lib/flac-encoder.ts"
);
const { encodeStereo320Mp3 } = await import("../src/lib/mp3-encoder.ts");
const { inspectBinaryAudio, evaluateRouteNoteAudit } = await import(
  "../src/lib/audio-inspector.ts"
);
const { encodeWav } = await import("../src/lib/wav-encoder.ts");
const {
  computeSpectrumDb,
  detectBpmAndKey,
  measureAudioStats,
  measureDynamicRangeLra,
  measureIntegratedLufs,
  measureTruePeakDb,
} = await import("../src/lib/audio-analysis.ts");
const {
  applyBrickwallLimiter,
  applyChorus,
  applyCompressor,
  applyDeEsser,
  applyDeHumNotch,
  applyDelay,
  applyGraphicEq,
  applyHighPass,
  applyLufsNormalize,
  applyMultibandCompressor,
  applyNoiseGate,
  applyPeakNormalize,
  applyPitchShift,
  applyQuickRecipe,
  applyReverb,
  applySpectralNoiseReduction,
  applyStereoWidth,
  applyTapeSaturation,
  applyTimeStretch,
  applyVocalIsolator,
  autoTrimSilenceEdges,
  captureNoiseProfile,
  cutSelection,
  generateSignal,
  invertPhase,
  mixTracks,
  pasteAtCursor,
  reverseRegion,
  silenceSelection,
  splitAtCursor,
  trimSelection,
} = await import("../src/lib/dsp-engine.ts");

function runProbe(filePath) {
  const raw = execFileSync(
    "ffprobe",
    ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", filePath],
    { encoding: "utf8", windowsHide: true }
  );
  return JSON.parse(raw);
}

function runFfmpegDecode(filePath) {
  return spawnSync("ffmpeg", ["-v", "error", "-i", filePath, "-f", "null", "-"], {
    encoding: "utf8",
    windowsHide: true,
  });
}

test("filename sanitization and collision handling", () => {
  assert.equal(
    sanitizeTrackBaseName("Nobody Asked How I'm Doing (1).mp3"),
    "nobody_asked_how_im_doing_1"
  );
  assert.equal(
    sanitizeTrackBaseName("Your Sacrifice, My Success.mp3"),
    "your_sacrifice_my_success"
  );
  assert.equal(isRouteNoteCleanFilename("best_day_of_the_year.flac"), true);
  assert.equal(isRouteNoteCleanFilename("Best Day (1).mp3"), false);

  const used = new Set();
  assert.equal(deduplicateBaseName("track", used), "track");
  assert.equal(deduplicateBaseName("track", used), "track_2");
});

test("browser FLAC encoder emits valid 16-bit 44.1 kHz stereo FLAC with 0 metadata", () => {
  const sr = 44100;
  const len = sr * 3; // 3 seconds
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    left[i] = 0.4 * Math.sin((2 * Math.PI * 440 * i) / sr);
    right[i] = 0.4 * Math.sin((2 * Math.PI * 554.37 * i) / sr);
  }
  const { pcmL, pcmR } = floatToInt16Dithered(left, right);
  const flacBytes = encodeStereo16Flac(pcmL, pcmR, sr);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "presscheck-test-"));
  const flacPath = path.join(tmpDir, "test_master.flac");
  try {
    fs.writeFileSync(flacPath, flacBytes);
    const probe = runProbe(flacPath);
    const audio = probe.streams.find((s) => s.codec_type === "audio");
    const videos = probe.streams.filter((s) => s.codec_type === "video");

    assert.equal(audio.codec_name, "flac");
    assert.equal(String(audio.sample_rate), "44100");
    assert.equal(audio.channels, 2);
    assert.equal(String(audio.bits_per_raw_sample), "16");
    assert.equal(videos.length, 0);
    assert.equal(Object.keys(probe.format.tags || {}).length, 0);
    assert.equal(Object.keys(audio.tags || {}).length, 0);

    const dec = runFfmpegDecode(flacPath);
    assert.equal(dec.status, 0);
    assert.equal((dec.stderr || "").trim(), "");

    const binMeta = inspectBinaryAudio(flacBytes, "test_master.flac");
    assert.equal(binMeta.container, "flac");
    assert.equal(binMeta.sampleRate, 44100);
    assert.equal(binMeta.channels, 2);
    assert.equal(binMeta.bitDepth, 16);
    assert.equal(binMeta.metadataTags.length, 0);
    assert.equal(binMeta.hasEmbeddedArt, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("browser FLAC encoder handles short tail frame n <= 256 cleanly", () => {
  const sr = 44100;
  const len = 4096 * 2 + 100; // final frame has n = 100 <= 256
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    left[i] = 0.25 * Math.sin((2 * Math.PI * 440 * i) / sr);
    right[i] = 0.25 * Math.sin((2 * Math.PI * 660 * i) / sr);
  }
  const { pcmL, pcmR } = floatToInt16Dithered(left, right);
  const flacBytes = encodeStereo16Flac(pcmL, pcmR, sr);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "presscheck-tail-"));
  const flacPath = path.join(tmpDir, "tail_frame.flac");
  try {
    fs.writeFileSync(flacPath, flacBytes);
    const probe = runProbe(flacPath);
    const audio = probe.streams.find((s) => s.codec_type === "audio");
    assert.equal(audio.codec_name, "flac");
    assert.equal(String(audio.sample_rate), "44100");
    assert.equal(audio.channels, 2);

    const dec = runFfmpegDecode(flacPath);
    assert.equal(dec.status, 0);
    assert.equal((dec.stderr || "").trim(), "");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("browser MP3 encoder emits valid 320 kbps CBR 44.1 kHz stereo MP3 with 0 metadata", () => {
  const sr = 44100;
  const len = sr * 3;
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    left[i] = 0.35 * Math.sin((2 * Math.PI * 330 * i) / sr);
    right[i] = 0.35 * Math.sin((2 * Math.PI * 440 * i) / sr);
  }
  const mp3Bytes = encodeStereo320Mp3(left, right, sr);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "presscheck-test-"));
  const mp3Path = path.join(tmpDir, "test_master.mp3");
  try {
    fs.writeFileSync(mp3Path, mp3Bytes);
    const probe = runProbe(mp3Path);
    const audio = probe.streams.find((s) => s.codec_type === "audio");
    const videos = probe.streams.filter((s) => s.codec_type === "video");

    assert.equal(audio.codec_name, "mp3");
    assert.equal(String(audio.sample_rate), "44100");
    assert.equal(audio.channels, 2);
    assert.equal(String(audio.bit_rate), "320000");
    assert.equal(videos.length, 0);
    assert.equal(Object.keys(probe.format.tags || {}).length, 0);

    const dec = runFfmpegDecode(mp3Path);
    assert.equal(dec.status, 0);
    assert.equal((dec.stderr || "").trim(), "");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("binary inspector flags failing source track vs clean processed outputs", () => {
  const srcFile = "E:\\Download\\lagu resolusi fixed\\Best Day of the Year (1).mp3";
  if (!fs.existsSync(srcFile)) {
    return;
  }
  const srcBytes = new Uint8Array(fs.readFileSync(srcFile));
  const srcMeta = inspectBinaryAudio(srcBytes, "Best Day of the Year (1).mp3");
  assert.equal(srcMeta.sampleRate, 48000);
  assert.equal(srcMeta.hasEmbeddedArt, true);
  assert.equal(srcMeta.hasSunoMarker, true);
  assert.ok(srcMeta.metadataTags.length > 0);

  const auditFail = evaluateRouteNoteAudit(
    srcMeta,
    {
      durationSec: 186.89,
      sampleRate: 48000,
      channels: 2,
      peakDb: -1.2,
      rmsDb: -12,
      leadingSilenceSec: 0.1,
      trailingSilenceSec: 0.5,
      waveformPeaks: [0.5],
    },
    "Best Day of the Year (1).mp3"
  );
  assert.equal(auditFail.allPassed, false);
});

test("WAV encoder emits valid 16/24/32-bit files verified by ffprobe and ffmpeg", () => {
  const sr = 44100;
  const sig = generateSignal("sine", {
    durationSec: 1.0,
    freqHz: 440,
    amplitudeDb: -6,
    sampleRate: sr,
  });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "presscheck-wav-"));
  try {
    for (const [depth, expectedCodec] of [
      [16, "pcm_s16le"],
      [24, "pcm_s24le"],
      [32, "pcm_f32le"],
    ]) {
      const bytes = encodeWav(sig.left, sig.right, sr, depth, false);
      const outPath = path.join(tmpDir, `test_${depth}.wav`);
      fs.writeFileSync(outPath, bytes);
      const probe = runProbe(outPath);
      const audio = probe.streams.find((s) => s.codec_type === "audio");
      assert.equal(audio.codec_name, expectedCodec);
      assert.equal(String(audio.sample_rate), "44100");
      assert.equal(audio.channels, 2);
      const dec = runFfmpegDecode(outPath);
      assert.equal(dec.status, 0);
      assert.equal((dec.stderr || "").trim(), "");
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("region edits trim, cut, paste, reverse, invert, and silence accurately", () => {
  const sr = 44100;
  const left = new Float32Array(100);
  const right = new Float32Array(100);
  for (let i = 0; i < 100; i++) {
    left[i] = i / 100;
    right[i] = -i / 100;
  }
  const pcm = { left, right, sampleRate: sr };

  const trimmed = trimSelection(pcm, 10, 30);
  assert.equal(trimmed.left.length, 20);
  assert.ok(Math.abs(trimmed.left[0] - 0.1) < 1e-5);

  const { pcm: cutPcm, clipboard } = cutSelection(pcm, 20, 40);
  assert.equal(cutPcm.left.length, 80);
  assert.equal(clipboard.left.length, 20);

  const pasted = pasteAtCursor(cutPcm, clipboard, 20);
  assert.equal(pasted.left.length, 100);

  const rev = reverseRegion(trimmed, 0, 20);
  assert.ok(Math.abs(rev.left[0] - trimmed.left[19]) < 1e-6);

  const inv = invertPhase(trimmed, 0, 20);
  assert.ok(Math.abs(inv.left[5] + trimmed.left[5]) < 1e-6);

  const sil = silenceSelection(trimmed, 0, 10);
  assert.equal(sil.left[0], 0);
  assert.equal(sil.right[9], 0);
  assert.ok(sil.left[15] > 0);
});

test("peak norm, LUFS norm, limiter ceiling, compressor, and noise gate", () => {
  const sr = 44100;
  const quiet = generateSignal("sine", {
    durationSec: 1.5,
    freqHz: 1000,
    amplitudeDb: -20,
    sampleRate: sr,
  });
  // Add small DC offset
  for (let i = 0; i < quiet.left.length; i++) quiet.left[i] += 0.05;

  const normed = applyPeakNormalize(quiet, -1.0, true);
  const normStats = measureAudioStats(normed.left, normed.right, sr);
  assert.ok(Math.abs(normStats.peakDb - -1.0) < 0.15);
  assert.ok(Math.abs(normStats.dcOffsetLeft) < 1e-4);

  const loud = applyLufsNormalize(quiet, -14.0, -1.0);
  const loudStats = measureAudioStats(loud.left, loud.right, sr);
  assert.ok(loudStats.peakDb <= -0.95);
  assert.ok(loudStats.lufs > -16.5 && loudStats.lufs < -12.0);

  const limited = applyBrickwallLimiter(
    generateSignal("sine", { durationSec: 0.5, freqHz: 440, amplitudeDb: 6, sampleRate: sr }),
    -1.0
  );
  const limStats = measureAudioStats(limited.left, limited.right, sr);
  assert.ok(limStats.peakDb <= -0.98);

  const comped = applyCompressor(normed, {
    thresholdDb: -18,
    ratio: 4,
    attackMs: 5,
    releaseMs: 80,
    makeupGainDb: 0,
  });
  const compStats = measureAudioStats(comped.left, comped.right, sr);
  assert.ok(compStats.rmsDb < normStats.rmsDb);

  const noisy = generateSignal("white", {
    durationSec: 0.5,
    freqHz: 440,
    amplitudeDb: -50,
    sampleRate: sr,
  });
  const gated = applyNoiseGate(noisy, {
    thresholdDb: -35,
    attackMs: 5,
    holdMs: 20,
    releaseMs: 50,
    floorDb: -36,
  });
  const gStats = measureAudioStats(gated.left, gated.right, sr);
  assert.ok(gStats.rmsDb < -70);
});

test("HPF, 50 Hz de-hum notch (>20 dB attenuation), and 10-band graphic EQ", () => {
  const sr = 44100;
  const hum = generateSignal("sine", {
    durationSec: 1.5,
    freqHz: 50,
    amplitudeDb: -6,
    sampleRate: sr,
  });
  const notched = applyDeHumNotch(hum, 50);
  const tailStart = Math.floor(sr * 0.5);
  const beforeStats = measureAudioStats(
    hum.left.subarray(tailStart),
    hum.right.subarray(tailStart),
    sr
  );
  const afterStats = measureAudioStats(
    notched.left.subarray(tailStart),
    notched.right.subarray(tailStart),
    sr
  );
  assert.ok(beforeStats.rmsDb - afterStats.rmsDb > 20);

  const hpfOut = applyHighPass(hum, 200);
  const hpfStats = measureAudioStats(
    hpfOut.left.subarray(tailStart),
    hpfOut.right.subarray(tailStart),
    sr
  );
  assert.ok(hpfStats.rmsDb < beforeStats.rmsDb - 15);

  const tone1k = generateSignal("sine", {
    durationSec: 1.0,
    freqHz: 1000,
    amplitudeDb: -12,
    sampleRate: sr,
  });
  const eqBoost = applyGraphicEq(tone1k, [0, 0, 0, 0, 0, 6, 0, 0, 0, 0]);
  const eqBefore = measureAudioStats(tone1k.left.subarray(tailStart), tone1k.right.subarray(tailStart), sr);
  const eqAfter = measureAudioStats(eqBoost.left.subarray(tailStart), eqBoost.right.subarray(tailStart), sr);
  assert.ok(eqAfter.rmsDb - eqBefore.rmsDb > 4.0);
});

test("spectral noise reduction improves SNR on stationary noise + tone", () => {
  const sr = 44100;
  const noiseOnly = generateSignal("white", {
    durationSec: 1.0,
    freqHz: 1000,
    amplitudeDb: -24,
    sampleRate: sr,
  });
  const tone = generateSignal("sine", {
    durationSec: 1.0,
    freqHz: 1000,
    amplitudeDb: -12,
    sampleRate: sr,
  });
  const combined = {
    left: new Float32Array(sr * 2),
    right: new Float32Array(sr * 2),
    sampleRate: sr,
  };
  for (let i = 0; i < sr; i++) {
    combined.left[i] = noiseOnly.left[i];
    combined.right[i] = noiseOnly.right[i];
    combined.left[sr + i] = noiseOnly.left[i] + tone.left[i];
    combined.right[sr + i] = noiseOnly.right[i] + tone.right[i];
  }
  const profile = captureNoiseProfile(combined, 0, sr);
  const cleaned = applySpectralNoiseReduction(combined, profile, 0.85);
  const noiseBefore = measureAudioStats(combined.left.subarray(0, sr), combined.right.subarray(0, sr), sr);
  const noiseAfter = measureAudioStats(cleaned.left.subarray(0, sr), cleaned.right.subarray(0, sr), sr);
  assert.ok(noiseAfter.rmsDb < noiseBefore.rmsDb - 8);
});

test("multi-track mixer handles solo, mute, offset, and stereo width 0% mono", () => {
  const sr = 44100;
  const a = generateSignal("sine", { durationSec: 0.5, freqHz: 440, amplitudeDb: -6, sampleRate: sr });
  const b = generateSignal("sine", { durationSec: 0.5, freqHz: 880, amplitudeDb: -6, sampleRate: sr });

  const mixedOffset = mixTracks(
    [
      { pcm: a, gainDb: 0, pan: -1, offsetSec: 0, muted: false, solo: false },
      { pcm: b, gainDb: 0, pan: 1, offsetSec: 0.5, muted: false, solo: false },
    ],
    sr
  );
  assert.equal(mixedOffset.left.length, sr);

  const soloed = mixTracks(
    [
      { pcm: a, gainDb: 0, pan: 0, offsetSec: 0, muted: false, solo: true },
      { pcm: b, gainDb: 0, pan: 0, offsetSec: 0, muted: false, solo: false },
    ],
    sr
  );
  assert.equal(soloed.left.length, Math.round(sr * 0.5));

  const monoed = applyStereoWidth(mixedOffset, 0);
  const monoStats = measureAudioStats(monoed.left, monoed.right, sr);
  assert.ok(monoStats.correlation > 0.999);
});

test("FFT detects 1000 Hz bin accurately and phase correlation reports +1 and -1", () => {
  const sr = 44100;
  const tone = generateSignal("sine", {
    durationSec: 0.5,
    freqHz: 1000,
    amplitudeDb: -6,
    sampleRate: sr,
  });
  const { freqs, db } = computeSpectrumDb(tone.left, sr, 2048);
  let maxIdx = 0;
  for (let i = 1; i < db.length; i++) {
    if (db[i] > db[maxIdx]) maxIdx = i;
  }
  assert.ok(Math.abs(freqs[maxIdx] - 1000) < 40);

  const inPhase = measureAudioStats(tone.left, tone.right, sr);
  assert.ok(inPhase.correlation > 0.99);

  const outPhase = invertPhase({ left: tone.left, right: tone.right, sampleRate: sr });
  const corrNeg = measureAudioStats(tone.left, outPhase.right, sr);
  assert.ok(corrNeg.correlation < -0.99);

  const lufs = measureIntegratedLufs(tone.left, tone.right, sr);
  assert.ok(Number.isFinite(lufs) && lufs < 0 && lufs > -20);
});

function hasAllFinite(pcm) {
  for (let i = 0; i < pcm.left.length; i++) {
    if (!Number.isFinite(pcm.left[i]) || !Number.isFinite(pcm.right[i])) {
      return false;
    }
  }
  return true;
}

function peakFreq(samples, sr) {
  const fftSize = 4096;
  const slice = samples.length >= fftSize ? samples.subarray(0, fftSize) : samples;
  const { freqs, db } = computeSpectrumDb(slice, sr, fftSize);
  let idx = 1;
  for (let i = 2; i < db.length; i++) {
    if (db[i] > db[idx]) idx = i;
  }
  return freqs[idx];
}

test("True Peak dBTP, EBU LRA, BPM (120 BPM pulse), and Musical Key (A major triad)", () => {
  const sr = 44100;
  // 120 BPM pulse track (beat every 0.5 s) + 10 seconds
  const dur = 10;
  const n = sr * dur;
  const pulseL = new Float32Array(n);
  const pulseR = new Float32Array(n);
  for (let beat = 0; beat < dur * 2; beat++) {
    const start = Math.floor(beat * 0.5 * sr);
    for (let k = 0; k < Math.floor(0.06 * sr) && start + k < n; k++) {
      const env = Math.exp(-k / (0.015 * sr));
      const v = 0.7 * env * Math.sin((2 * Math.PI * 110 * k) / sr);
      pulseL[start + k] = v;
      pulseR[start + k] = v;
    }
  }
  const tp = measureTruePeakDb(pulseL, pulseR);
  assert.ok(Number.isFinite(tp) && tp > -6 && tp <= 0.5);

  // Build track with dynamic change for LRA > 0
  const dynL = new Float32Array(n);
  const dynR = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const gain = i < n / 2 ? 0.12 : 0.65;
    const v = gain * Math.sin((2 * Math.PI * 440 * i) / sr);
    dynL[i] = v;
    dynR[i] = v;
  }
  const lra = measureDynamicRangeLra(dynL, dynR, sr);
  assert.ok(lra > 5, `Expected LRA > 5 LU, got ${lra}`);

  const bpmEst = detectBpmAndKey(pulseL, pulseR, sr);
  assert.ok(
    bpmEst.bpm !== null && Math.abs(bpmEst.bpm - 120) <= 3,
    `Expected BPM ~120, got ${bpmEst.bpm}`
  );

  // A major triad (A3, C#4, E4, A4)
  const keyLen = sr * 2;
  const keyL = new Float32Array(keyLen);
  const keyR = new Float32Array(keyLen);
  const freqs = [220, 277.18, 329.63, 440];
  for (let i = 0; i < keyLen; i++) {
    let s = 0;
    for (const f of freqs) s += 0.18 * Math.sin((2 * Math.PI * f * i) / sr);
    keyL[i] = s;
    keyR[i] = s;
  }
  const keyEst = detectBpmAndKey(keyL, keyR, sr);
  assert.equal(keyEst.key, "A major");
});

test("vocal remover cancels center mono vocal >15 dB while preserving sides; vocal isolator preserves center", () => {
  const sr = 44100;
  const len = sr;
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const vocal = 0.5 * Math.sin(2 * Math.PI * 1000 * t); // centered mid vocal
    left[i] = vocal;
    right[i] = vocal;
  }
  const centerOnly = { left, right, sampleRate: sr };
  const removed = applyVocalIsolator(centerOnly, "remove");
  const before = measureAudioStats(left.subarray(4000), right.subarray(4000), sr);
  const after = measureAudioStats(removed.left.subarray(4000), removed.right.subarray(4000), sr);
  assert.ok(
    before.rmsDb - after.rmsDb > 15,
    `Expected >15 dB center vocal removal, got ${(before.rmsDb - after.rmsDb).toFixed(2)} dB`
  );

  // Side preservation check
  const sideL = new Float32Array(len);
  const sideR = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const gtr = 0.4 * Math.sin(2 * Math.PI * 1000 * t);
    sideL[i] = gtr;
    sideR[i] = -gtr;
  }
  const removedSide = applyVocalIsolator({ left: sideL, right: sideR, sampleRate: sr }, "remove");
  const sideAfter = measureAudioStats(removedSide.left.subarray(4000), removedSide.right.subarray(4000), sr);
  assert.ok(sideAfter.rmsDb > -14);

  // Vocal isolator keeps centered 1000 Hz above side energy
  const mixedL = new Float32Array(len);
  const mixedR = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    mixedL[i] = left[i] + sideL[i] * 0.5;
    mixedR[i] = right[i] + sideR[i] * 0.5;
  }
  const iso = applyVocalIsolator({ left: mixedL, right: mixedR, sampleRate: sr }, "isolate");
  assert.ok(hasAllFinite(iso));
  const isoStats = measureAudioStats(iso.left.subarray(4000), iso.right.subarray(4000), sr);
  assert.ok(isoStats.rmsDb > -18 && isoStats.correlation > 0.99);
});

test("split-band de-esser attenuates 6.5 kHz sibilance while preserving 400 Hz tone", () => {
  const sr = 44100;
  const sibilance = generateSignal("sine", { durationSec: 0.6, freqHz: 6500, amplitudeDb: -6, sampleRate: sr });
  const body = generateSignal("sine", { durationSec: 0.6, freqHz: 400, amplitudeDb: -6, sampleRate: sr });
  const deSib = applyDeEsser(sibilance, { freqHz: 6500, thresholdDb: -24, maxReductionDb: 8 });
  const deBody = applyDeEsser(body, { freqHz: 6500, thresholdDb: -24, maxReductionDb: 8 });

  const tail = Math.floor(sr * 0.2);
  const sibBefore = measureAudioStats(sibilance.left.subarray(tail), sibilance.right.subarray(tail), sr);
  const sibAfter = measureAudioStats(deSib.left.subarray(tail), deSib.right.subarray(tail), sr);
  const bodyBefore = measureAudioStats(body.left.subarray(tail), body.right.subarray(tail), sr);
  const bodyAfter = measureAudioStats(deBody.left.subarray(tail), deBody.right.subarray(tail), sr);

  assert.ok(sibBefore.rmsDb - sibAfter.rmsDb > 4.0);
  assert.ok(Math.abs(bodyBefore.rmsDb - bodyAfter.rmsDb) < 0.8);
});

test("3-band multiband mastering compressor stays finite and strictly under ceiling", () => {
  const sr = 44100;
  const sig = generateSignal("sawtooth", { durationSec: 1.0, freqHz: 220, amplitudeDb: -2, sampleRate: sr });
  const out = applyMultibandCompressor(sig, {
    lowGainDb: 1.5,
    midGainDb: 0.5,
    highGainDb: 1.0,
    amount: 0.7,
    ceilingDb: -1.0,
  });
  assert.ok(hasAllFinite(out));
  const stats = measureAudioStats(out.left, out.right, sr);
  assert.ok(stats.peakDb <= -0.98);
});

test("reverb, ping-pong delay, tape saturation, and chorus produce finite audible output", () => {
  const sr = 44100;
  const impulse = { left: new Float32Array(sr), right: new Float32Array(sr), sampleRate: sr };
  impulse.left[0] = 0.8;
  impulse.right[0] = 0.8;

  const rev = applyReverb(impulse, { roomSize: 0.65, damping: 0.4, wetMix: 0.4 });
  assert.ok(hasAllFinite(rev));
  assert.ok(measureAudioStats(rev.left.subarray(4000), rev.right.subarray(4000), sr).rmsDb > -60);

  const del = applyDelay(impulse, { delayMs: 200, feedback: 0.4, pingPong: true, wetMix: 0.5 });
  assert.ok(hasAllFinite(del));
  const echoPos = Math.round(0.2 * sr);
  assert.ok(Math.abs(del.left[echoPos]) > 0.1 || Math.abs(del.right[echoPos]) > 0.1);

  const tone = generateSignal("sine", { durationSec: 0.5, freqHz: 440, amplitudeDb: -6, sampleRate: sr });
  const sat = applyTapeSaturation(tone, { driveDb: 6, warmth: 0.5, mix: 0.8 });
  assert.ok(hasAllFinite(sat));
  assert.ok(Math.abs(measureAudioStats(sat.left, sat.right, sr).dcOffsetLeft) < 0.01);

  const cho = applyChorus(tone, { rateHz: 1.2, depthMs: 3.5, wetMix: 0.45 });
  assert.ok(hasAllFinite(cho));
  assert.equal(cho.left.length, tone.left.length);
});

test("WSOLA time-stretch preserves pitch while changing duration; pitch-shift +12 st doubles pitch at constant duration", () => {
  const sr = 44100;
  const tone = generateSignal("sine", { durationSec: 0.8, freqHz: 440, amplitudeDb: -6, sampleRate: sr });

  const slower = applyTimeStretch(tone, 0.75);
  assert.ok(hasAllFinite(slower));
  assert.ok(Math.abs(slower.left.length / tone.left.length - 1 / 0.75) < 0.02);
  const slowerPitch = peakFreq(slower.left.subarray(4096), sr);
  assert.ok(Math.abs(slowerPitch - 440) < 25, `Expected ~440 Hz, got ${slowerPitch}`);

  const octUp = applyPitchShift(tone, 12);
  assert.ok(hasAllFinite(octUp));
  assert.equal(octUp.left.length, tone.left.length);
  const upPitch = peakFreq(octUp.left.subarray(4096), sr);
  assert.ok(Math.abs(upPitch - 880) < 40, `Expected ~880 Hz, got ${upPitch}`);
});

test("splitAtCursor, autoTrimSilenceEdges, and all 6 Quick Master recipes succeed", () => {
  const sr = 44100;
  const body = generateSignal("sine", { durationSec: 2.0, freqHz: 440, amplitudeDb: -12, sampleRate: sr });
  const padded = {
    left: new Float32Array(sr * 6),
    right: new Float32Array(sr * 6),
    sampleRate: sr,
  };
  padded.left.set(body.left, sr * 2);
  padded.right.set(body.right, sr * 2);

  const [partA, partB] = splitAtCursor(padded, sr * 3);
  assert.equal(partA.left.length, sr * 3);
  assert.equal(partB.left.length, sr * 3);

  const trimmed = autoTrimSilenceEdges(padded, -48, 200);
  assert.ok(trimmed.left.length < padded.left.length * 0.6);

  const recipes = ["routenote", "streaming", "podcast", "warm_master", "karaoke", "vocal_iso"];
  for (const r of recipes) {
    const res = applyQuickRecipe(body, r);
    assert.ok(hasAllFinite(res), `Recipe ${r} produced non-finite sample`);
    const st = measureAudioStats(res.left, res.right, sr);
    assert.ok(st.peakDb <= 0.1, `Recipe ${r} clipped at ${st.peakDb} dB`);
  }
});

test("zero-compute static Vercel guard: output export, vercel.json headers, no /api routes or fetches", () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const nextCfg = fs.readFileSync(path.join(root, "next.config.ts"), "utf8");
  assert.match(nextCfg, /output:\s*["']export["']/);

  const vercelCfg = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  const headerKeys = vercelCfg.headers[0].headers.map((h) => h.key.toLowerCase());
  assert.ok(headerKeys.includes("x-content-type-options"));
  assert.ok(headerKeys.includes("x-frame-options"));
  assert.ok(headerKeys.includes("referrer-policy"));
  assert.ok(headerKeys.includes("permissions-policy"));

  assert.equal(fs.existsSync(path.join(root, "src", "app", "api")), false);

  const scanDir = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scanDir(full);
      else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) {
        const text = fs.readFileSync(full, "utf8");
        assert.equal(
          /\/api\/geo/.test(text),
          false,
          `Found lingering /api/geo reference in ${full}`
        );
      }
    }
  };
  scanDir(path.join(root, "src"));
});
