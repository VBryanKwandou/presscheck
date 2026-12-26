import {
  analyzePcmSignal,
  AuditReport,
  evaluateRouteNoteAudit,
  inspectBinaryAudio,
} from "./audio-inspector";
import { encodeStereo16Flac, floatToInt16Dithered } from "./flac-encoder";
import { encodeStereo320Mp3 } from "./mp3-encoder";
import { encodeWav, WavBitDepth } from "./wav-encoder";
import type { StereoPcm } from "./dsp-engine";

export type OutputTarget = "flac" | "mp3" | "both";

export interface RenderOptions {
  target: OutputTarget;
  trimExcessSilence: boolean;
  peakProtect: boolean;
}

export interface RenderedOutputs {
  flacBlob: Blob | null;
  flacName: string | null;
  mp3Blob: Blob | null;
  mp3Name: string | null;
  verifiedAudit: AuditReport;
}

function getStereoChannels(buffer: AudioBuffer): [Float32Array, Float32Array] {
  const len = buffer.length;
  const left = new Float32Array(buffer.getChannelData(0));
  const right =
    buffer.numberOfChannels > 1
      ? new Float32Array(buffer.getChannelData(1))
      : new Float32Array(left);
  if (left.length !== len) {
    throw new Error("Channel length mismatch.");
  }
  return [left, right];
}

function applyTrimAndCeiling(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  options: RenderOptions
): [Float32Array, Float32Array] {
  const metrics = analyzePcmSignal([left, right], sampleRate);
  let startIdx = 0;
  let endIdx = left.length;

  if (options.trimExcessSilence) {
    if (metrics.leadingSilenceSec > 7.5) {
      startIdx = Math.max(
        0,
        Math.floor((metrics.leadingSilenceSec - 0.4) * sampleRate)
      );
    }
    if (metrics.trailingSilenceSec > 7.5) {
      endIdx = Math.min(
        left.length,
        Math.ceil(
          (metrics.durationSec - metrics.trailingSilenceSec + 0.4) * sampleRate
        )
      );
    }
  }

  if (endIdx - startIdx < Math.floor(3.0 * sampleRate)) {
    startIdx = 0;
    endIdx = left.length;
  }

  const outLen = endIdx - startIdx;
  const outL = new Float32Array(outLen);
  const outR = new Float32Array(outLen);

  let peak = 0;
  for (let i = 0; i < outLen; i++) {
    const sL = left[startIdx + i];
    const sR = right[startIdx + i];
    outL[i] = sL;
    outR[i] = sR;
    const absL = sL < 0 ? -sL : sL;
    const absR = sR < 0 ? -sR : sR;
    if (absL > peak) peak = absL;
    if (absR > peak) peak = absR;
  }

  // Apply 15ms smooth fades when silence was trimmed
  if (startIdx > 0 || endIdx < left.length) {
    const fadeSamples = Math.min(Math.floor(0.015 * sampleRate), outLen >> 2);
    for (let i = 0; i < fadeSamples; i++) {
      const gain = i / Math.max(1, fadeSamples);
      outL[i] *= gain;
      outR[i] *= gain;
      const tailIdx = outLen - 1 - i;
      outL[tailIdx] *= gain;
      outR[tailIdx] *= gain;
    }
  }

  // Peak ceiling -0.5 dBFS (0.94406) if signal exceeds -0.3 dBFS
  const ceiling = Math.pow(10, -0.5 / 20);
  const threshold = Math.pow(10, -0.3 / 20);
  if (options.peakProtect && peak > threshold) {
    const gain = ceiling / peak;
    for (let i = 0; i < outLen; i++) {
      outL[i] *= gain;
      outR[i] *= gain;
    }
  }

  return [outL, outR];
}

export async function resampleTo44100Stereo(
  sourceBuffer: AudioBuffer
): Promise<AudioBuffer> {
  const targetRate = 44100;
  const targetFrames = Math.max(
    1,
    Math.round(sourceBuffer.duration * targetRate)
  );
  const offline = new OfflineAudioContext(2, targetFrames, targetRate);
  const src = offline.createBufferSource();

  // Duplicate mono into stereo safely
  const stereoSource = offline.createBuffer(
    2,
    sourceBuffer.length,
    sourceBuffer.sampleRate
  );
  const ch0 = sourceBuffer.getChannelData(0);
  const ch1 =
    sourceBuffer.numberOfChannels > 1
      ? sourceBuffer.getChannelData(1)
      : ch0;
  stereoSource.copyToChannel(new Float32Array(ch0), 0);
  stereoSource.copyToChannel(new Float32Array(ch1), 1);

  src.buffer = stereoSource;
  src.connect(offline.destination);
  src.start(0);
  return await offline.startRendering();
}

export async function renderCleanMaster(
  sourceBuffer: AudioBuffer,
  cleanBaseName: string,
  options: RenderOptions
): Promise<RenderedOutputs> {
  const resampled = await resampleTo44100Stereo(sourceBuffer);
  const [rawL, rawR] = getStereoChannels(resampled);
  const [pcmFloatL, pcmFloatR] = applyTrimAndCeiling(
    rawL,
    rawR,
    44100,
    options
  );

  let flacBlob: Blob | null = null;
  let flacName: string | null = null;
  let mp3Blob: Blob | null = null;
  let mp3Name: string | null = null;

  let verifyBytes: Uint8Array | null = null;
  let verifyName = `${cleanBaseName}.flac`;

  if (options.target === "flac" || options.target === "both") {
    const { pcmL, pcmR } = floatToInt16Dithered(pcmFloatL, pcmFloatR);
    const flacBytes = encodeStereo16Flac(pcmL, pcmR, 44100);
    flacName = `${cleanBaseName}.flac`;
    flacBlob = new Blob([flacBytes as unknown as BlobPart], { type: "audio/flac" });
    verifyBytes = flacBytes;
    verifyName = flacName;
  }

  if (options.target === "mp3" || options.target === "both") {
    const mp3Bytes = encodeStereo320Mp3(pcmFloatL, pcmFloatR, 44100);
    mp3Name = `${cleanBaseName}.mp3`;
    mp3Blob = new Blob([mp3Bytes as unknown as BlobPart], { type: "audio/mpeg" });
    if (!verifyBytes) {
      verifyBytes = mp3Bytes;
      verifyName = mp3Name;
    }
  }

  const binaryAudit = inspectBinaryAudio(verifyBytes!, verifyName);
  const signalAudit = analyzePcmSignal([pcmFloatL, pcmFloatR], 44100);
  const verifiedAudit = evaluateRouteNoteAudit(
    binaryAudit,
    signalAudit,
    verifyName
  );

  return {
    flacBlob,
    flacName,
    mp3Blob,
    mp3Name,
    verifiedAudit,
  };
}

export async function resampleStereoPcm(
  pcm: StereoPcm,
  targetSampleRate: number
): Promise<StereoPcm> {
  if (pcm.sampleRate === targetSampleRate) {
    return {
      left: new Float32Array(pcm.left),
      right: new Float32Array(pcm.right),
      sampleRate: targetSampleRate,
    };
  }
  const durationSec = pcm.left.length / pcm.sampleRate;
  const targetFrames = Math.max(1, Math.round(durationSec * targetSampleRate));
  const offline = new OfflineAudioContext(2, targetFrames, targetSampleRate);
  const srcBuffer = offline.createBuffer(2, pcm.left.length, pcm.sampleRate);
  srcBuffer.copyToChannel(new Float32Array(pcm.left), 0);
  srcBuffer.copyToChannel(new Float32Array(pcm.right), 1);

  const src = offline.createBufferSource();
  src.buffer = srcBuffer;
  src.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  return {
    left: new Float32Array(rendered.getChannelData(0)),
    right: new Float32Array(rendered.getChannelData(1)),
    sampleRate: targetSampleRate,
  };
}

export type MasterExportFormat = "flac16" | "mp3320" | "wav16" | "wav24" | "wav32";

export async function exportStereoMaster(
  pcm: StereoPcm,
  cleanBaseName: string,
  format: MasterExportFormat,
  targetSampleRate: number
): Promise<{ blob: Blob; filename: string; verified: AuditReport }> {
  const effectiveSr =
    format === "flac16" || format === "mp3320" ? 44100 : targetSampleRate;
  const resampled = await resampleStereoPcm(pcm, effectiveSr);

  let bytes: Uint8Array;
  let mime: string;
  let ext: string;

  if (format === "flac16") {
    const { pcmL, pcmR } = floatToInt16Dithered(resampled.left, resampled.right);
    bytes = encodeStereo16Flac(pcmL, pcmR, 44100);
    mime = "audio/flac";
    ext = "flac";
  } else if (format === "mp3320") {
    bytes = encodeStereo320Mp3(resampled.left, resampled.right, 44100);
    mime = "audio/mpeg";
    ext = "mp3";
  } else {
    const bitDepth: WavBitDepth =
      format === "wav16" ? 16 : format === "wav24" ? 24 : 32;
    bytes = encodeWav(resampled.left, resampled.right, effectiveSr, bitDepth, false);
    mime = "audio/wav";
    ext = "wav";
  }

  const filename = `${cleanBaseName}.${ext}`;
  const binaryAudit = inspectBinaryAudio(bytes, filename);
  const signalAudit = analyzePcmSignal(
    [resampled.left, resampled.right],
    effectiveSr
  );
  const verified = evaluateRouteNoteAudit(binaryAudit, signalAudit, filename);

  return {
    blob: new Blob([bytes as unknown as BlobPart], { type: mime }),
    filename,
    verified,
  };
}
