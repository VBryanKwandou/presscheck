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
