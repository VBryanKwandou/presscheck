import { isRouteNoteCleanFilename } from "./filename";

export interface BinaryAudioMeta {
  container: "mp3" | "flac" | "wav" | "m4a" | "unknown";
  sampleRate: number | null;
  channels: number | null;
  bitRateKbps: number | null;
  bitDepth: number | null;
  hasEmbeddedArt: boolean;
  metadataTags: string[];
  hasSunoMarker: boolean;
}

export interface SignalMetrics {
  durationSec: number;
  sampleRate: number;
  channels: number;
  peakDb: number;
  rmsDb: number;
  leadingSilenceSec: number;
  trailingSilenceSec: number;
  waveformPeaks: number[];
}

export interface RuleResult {
  id:
    | "format"
    | "channels"
    | "sampleRate"
    | "bitSpec"
    | "duration"
    | "silence"
    | "metadata"
    | "artwork"
    | "filename";
  passed: boolean;
  actual: string;
  target: string;
}

export interface AuditReport {
  binary: BinaryAudioMeta;
  signal: SignalMetrics | null;
  rules: RuleResult[];
  allPassed: boolean;
}

const MPEG1_L3_BITRATES = [
  0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0,
];
const MPEG2_L3_BITRATES = [
  0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0,
];
const MPEG1_RATES = [44100, 48000, 32000, 0];
const MPEG2_RATES = [22050, 24000, 16000, 0];
const MPEG25_RATES = [11025, 12000, 8000, 0];

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = "";
  const end = Math.min(bytes.length, start + len);
  for (let i = start; i < end; i++) {
    const c = bytes[i];
    if (c >= 32 && c <= 126) {
      out += String.fromCharCode(c);
    }
  }
  return out;
}

function readSynchsafeInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function parseMp3Binary(bytes: Uint8Array, filename: string): BinaryAudioMeta {
  const tags: string[] = [];
  let hasEmbeddedArt = false;
  let hasSunoMarker = false;
  let audioStart = 0;

  // Check ID3v2
  if (bytes.length >= 10 && readAscii(bytes, 0, 3) === "ID3") {
    const major = bytes[3];
    const tagSize = readSynchsafeInt(bytes, 6);
    const tagEnd = Math.min(bytes.length, 10 + tagSize);
    audioStart = tagEnd;

    let pos = 10;
    const headerSize = major === 2 ? 6 : 10;
    while (pos + headerSize <= tagEnd) {
      const frameId = readAscii(bytes, pos, major === 2 ? 3 : 4);
      if (!frameId || !/^[A-Z0-9]{3,4}$/.test(frameId)) {
        break;
      }
      const frameSize =
        major === 2
          ? (bytes[pos + 3] << 16) | (bytes[pos + 4] << 8) | bytes[pos + 5]
          : major === 4
          ? readSynchsafeInt(bytes, pos + 4)
          : readUint32BE(bytes, pos + 4);
      if (frameSize <= 0 || pos + headerSize + frameSize > tagEnd) {
        break;
      }
      if (frameId === "APIC" || frameId === "PIC") {
        hasEmbeddedArt = true;
      } else {
        tags.push(frameId);
      }
      const sampleText = readAscii(
        bytes,
        pos + headerSize,
        Math.min(frameSize, 512)
      ).toLowerCase();
      if (sampleText.includes("suno")) {
        hasSunoMarker = true;
      }
      pos += headerSize + frameSize;
    }

    if (tags.length === 0 && !hasEmbeddedArt && tagSize > 0) {
      tags.push("ID3v2");
    }
  }

  // Check ID3v1 at end
  if (bytes.length >= 128 && readAscii(bytes, bytes.length - 128, 3) === "TAG") {
    tags.push("ID3v1");
    const tail = readAscii(bytes, bytes.length - 125, 125).toLowerCase();
    if (tail.includes("suno")) {
      hasSunoMarker = true;
    }
  }

  // Scan first valid MPEG audio frames
  let sampleRate: number | null = null;
  let channels: number | null = null;
  let totalKbps = 0;
  let frameCount = 0;
  let cursor = audioStart;

  while (cursor + 4 < bytes.length && frameCount < 40) {
    if (bytes[cursor] === 0xff && (bytes[cursor + 1] & 0xe0) === 0xe0) {
      const b1 = bytes[cursor + 1];
      const b2 = bytes[cursor + 2];
      const b3 = bytes[cursor + 3];

      const versionBits = (b1 >> 3) & 0x03;
      const layerBits = (b1 >> 1) & 0x03;
      const bitrateIndex = (b2 >> 4) & 0x0f;
      const srIndex = (b2 >> 2) & 0x03;
      const padding = (b2 >> 1) & 0x01;
      const channelMode = (b3 >> 6) & 0x03;

      if (
        versionBits !== 1 &&
        layerBits === 1 &&
        bitrateIndex !== 0 &&
        bitrateIndex !== 15 &&
        srIndex !== 3
      ) {
        const isMpeg1 = versionBits === 3;
        const sr = isMpeg1
          ? MPEG1_RATES[srIndex]
          : versionBits === 2
          ? MPEG2_RATES[srIndex]
          : MPEG25_RATES[srIndex];
        const kbps = isMpeg1
          ? MPEG1_L3_BITRATES[bitrateIndex]
          : MPEG2_L3_BITRATES[bitrateIndex];

        if (sr > 0 && kbps > 0) {
          const frameLen = isMpeg1
            ? Math.floor((144000 * kbps) / sr) + padding
            : Math.floor((72000 * kbps) / sr) + padding;

          if (frameLen > 4 && cursor + frameLen <= bytes.length) {
            if (sampleRate === null) {
              sampleRate = sr;
              channels = channelMode === 3 ? 1 : 2;
              const frameProbe = readAscii(
                bytes,
                cursor + 4,
                Math.min(frameLen - 4, 240)
              ).toLowerCase();
              if (frameProbe.includes("suno")) {
                hasSunoMarker = true;
              }
            }
            totalKbps += kbps;
            frameCount += 1;
            cursor += frameLen;
            continue;
          }
        }
      }
    }
    cursor += 1;
    if (frameCount === 0 && cursor - audioStart > 65536) {
      break;
    }
  }

  const bitRateKbps =
    frameCount > 0 ? Math.round(totalKbps / frameCount) : null;

  // Fallback check for container hints if file has no tags
  if (!hasSunoMarker && filename.toLowerCase().includes("suno")) {
    hasSunoMarker = true;
  }

  return {
    container: "mp3",
    sampleRate,
    channels,
    bitRateKbps,
    bitDepth: null,
    hasEmbeddedArt,
    metadataTags: Array.from(new Set(tags)),
    hasSunoMarker,
  };
}

function parseFlacBinary(bytes: Uint8Array): BinaryAudioMeta {
  let sampleRate: number | null = null;
  let channels: number | null = null;
  let bitDepth: number | null = null;
  let hasEmbeddedArt = false;
  const tags: string[] = [];

  let offset = 4;
  while (offset + 4 <= bytes.length) {
    const header = bytes[offset];
    const isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const len =
      (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
    const start = offset + 4;
    const end = start + len;
    if (end > bytes.length) break;

    if (blockType === 0 && len >= 18) {
      const b10 = bytes[start + 10];
      const b11 = bytes[start + 11];
      const b12 = bytes[start + 12];
      const b13 = bytes[start + 13];
      sampleRate = (b10 << 12) | (b11 << 4) | ((b12 & 0xf0) >> 4);
      channels = ((b12 >> 1) & 0x07) + 1;
      bitDepth = (((b12 & 0x01) << 4) | ((b13 & 0xf0) >> 4)) + 1;
    } else if (blockType === 4) {
      tags.push("VORBIS_COMMENT");
    } else if (blockType === 6) {
      hasEmbeddedArt = true;
    }

    offset = end;
    if (isLast) break;
  }

  return {
    container: "flac",
    sampleRate,
    channels,
    bitRateKbps: null,
    bitDepth,
    hasEmbeddedArt,
    metadataTags: tags,
    hasSunoMarker: false,
  };
}

function parseWavBinary(bytes: Uint8Array): BinaryAudioMeta {
  let sampleRate: number | null = null;
  let channels: number | null = null;
  let bitDepth: number | null = null;
  const tags: string[] = [];

  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunkId = readAscii(bytes, offset, 4);
    const chunkSize = readUint32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    if (chunkId === "fmt " && chunkSize >= 16 && dataStart + 16 <= bytes.length) {
      channels = bytes[dataStart + 2] | (bytes[dataStart + 3] << 8);
      sampleRate = readUint32LE(bytes, dataStart + 4);
      bitDepth = bytes[dataStart + 14] | (bytes[dataStart + 15] << 8);
    } else if (chunkId === "LIST" || chunkId === "id3 " || chunkId === "ID3 ") {
      tags.push(chunkId.trim());
    }
    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  return {
    container: "wav",
    sampleRate,
    channels,
    bitRateKbps: null,
    bitDepth,
    hasEmbeddedArt: false,
    metadataTags: tags,
    hasSunoMarker: false,
  };
}

export function inspectBinaryAudio(
  bytes: Uint8Array,
  filename: string
): BinaryAudioMeta {
  const lower = filename.toLowerCase();

  if (bytes.length >= 4 && readAscii(bytes, 0, 4) === "fLaC") {
    return parseFlacBinary(bytes);
  }
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === "RIFF" &&
    readAscii(bytes, 8, 4) === "WAVE"
  ) {
    return parseWavBinary(bytes);
  }
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 4, 4) === "ftyp"
  ) {
    return {
      container: "m4a",
      sampleRate: null,
      channels: null,
      bitRateKbps: null,
      bitDepth: null,
      hasEmbeddedArt: false,
      metadataTags: ["MP4_ATOMS"],
      hasSunoMarker: false,
    };
  }
  if (
    lower.endsWith(".mp3") ||
    (bytes.length >= 3 && readAscii(bytes, 0, 3) === "ID3") ||
    (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  ) {
    return parseMp3Binary(bytes, filename);
  }

  return {
    container: "unknown",
    sampleRate: null,
    channels: null,
    bitRateKbps: null,
    bitDepth: null,
    hasEmbeddedArt: false,
    metadataTags: [],
    hasSunoMarker: false,
  };
}

export function analyzePcmSignal(
  channelsData: Float32Array[],
  sampleRate: number
): SignalMetrics {
  const channels = channelsData.length;
  const frameCount = channels > 0 ? channelsData[0].length : 0;
  const durationSec = sampleRate > 0 ? frameCount / sampleRate : 0;

  let peak = 0;
  let sumSq = 0;
  const threshold = Math.pow(10, -55 / 20); // -55 dBFS

  let firstActive = frameCount;
  let lastActive = -1;

  for (let i = 0; i < frameCount; i++) {
    let frameMax = 0;
    for (let ch = 0; ch < channels; ch++) {
      const s = channelsData[ch][i];
      const abs = s < 0 ? -s : s;
      if (abs > frameMax) frameMax = abs;
      if (abs > peak) peak = abs;
      sumSq += s * s;
    }
    if (frameMax > threshold) {
      if (i < firstActive) firstActive = i;
      lastActive = i;
    }
  }

  const rms =
    frameCount > 0 && channels > 0
      ? Math.sqrt(sumSq / (frameCount * channels))
      : 0;
  const peakDb = peak > 1e-7 ? 20 * Math.log10(peak) : -120;
  const rmsDb = rms > 1e-7 ? 20 * Math.log10(rms) : -120;

  const leadingSilenceSec =
    firstActive >= frameCount
      ? durationSec
      : sampleRate > 0
      ? firstActive / sampleRate
      : 0;
  const trailingSilenceSec =
    lastActive < 0
      ? 0
      : sampleRate > 0
      ? Math.max(0, (frameCount - 1 - lastActive) / sampleRate)
      : 0;

  const bins = 240;
  const waveformPeaks: number[] = [];
  const step = Math.max(1, Math.floor(frameCount / bins));
  for (let b = 0; b < bins; b++) {
    const start = b * step;
    const end = Math.min(frameCount, start + step);
    let binMax = 0;
    for (let i = start; i < end; i++) {
      for (let ch = 0; ch < channels; ch++) {
        const s = Math.abs(channelsData[ch][i]);
        if (s > binMax) binMax = s;
      }
    }
    waveformPeaks.push(Number(Math.min(1, binMax).toFixed(4)));
  }

  return {
    durationSec,
    sampleRate,
    channels,
    peakDb: Number(peakDb.toFixed(2)),
    rmsDb: Number(rmsDb.toFixed(2)),
    leadingSilenceSec: Number(leadingSilenceSec.toFixed(2)),
    trailingSilenceSec: Number(trailingSilenceSec.toFixed(2)),
    waveformPeaks,
  };
}

export function evaluateRouteNoteAudit(
  binary: BinaryAudioMeta,
  signal: SignalMetrics | null,
  filename: string
): AuditReport {
  const effectiveSr = binary.sampleRate ?? signal?.sampleRate ?? null;
  const effectiveCh = binary.channels ?? signal?.channels ?? null;
  const duration = signal?.durationSec ?? null;
  const maxSilence = signal
    ? Math.max(signal.leadingSilenceSec, signal.trailingSilenceSec)
    : null;

  const isFlacOrMp3 = binary.container === "flac" || binary.container === "mp3";

  let bitSpecPass = false;
  let bitSpecActual = "Unknown";
  let bitSpecTarget = "16-bit / >= 320 kbps";

  if (binary.container === "flac") {
    bitSpecTarget = "16-bit";
    bitSpecActual = binary.bitDepth ? `${binary.bitDepth}-bit` : "Unknown";
    bitSpecPass = binary.bitDepth === 16;
  } else if (binary.container === "mp3") {
    bitSpecTarget = "320 kbps";
    bitSpecActual = binary.bitRateKbps ? `${binary.bitRateKbps} kbps` : "Unknown";
    bitSpecPass = (binary.bitRateKbps ?? 0) >= 320;
  } else if (binary.container === "wav") {
    bitSpecActual = binary.bitDepth ? `${binary.bitDepth}-bit WAV` : "WAV";
  }

  const metaCount = binary.metadataTags.length + (binary.hasSunoMarker ? 1 : 0);

  const rules: RuleResult[] = [
    {
      id: "format",
      passed: isFlacOrMp3,
      actual: binary.container.toUpperCase(),
      target: "FLAC / MP3",
    },
    {
      id: "channels",
      passed: effectiveCh === 2,
      actual: effectiveCh ? (effectiveCh === 2 ? "Stereo (2)" : `Ch ${effectiveCh}`) : "Unknown",
      target: "Stereo (2)",
    },
    {
      id: "sampleRate",
      passed: effectiveSr === 44100,
      actual: effectiveSr ? `${(effectiveSr / 1000).toFixed(1)} kHz` : "Unknown",
      target: "44.1 kHz",
    },
    {
      id: "bitSpec",
      passed: bitSpecPass,
      actual: bitSpecActual,
      target: bitSpecTarget,
    },
    {
      id: "duration",
      passed: duration !== null ? duration >= 3.0 : false,
      actual: duration !== null ? `${duration.toFixed(1)} s` : "Unknown",
      target: ">= 3.0 s",
    },
    {
      id: "silence",
      passed: maxSilence !== null ? maxSilence <= 8.0 : false,
      actual: maxSilence !== null ? `${maxSilence.toFixed(2)} s` : "Unknown",
      target: "<= 8.0 s",
    },
    {
      id: "metadata",
      passed: metaCount === 0,
      actual: metaCount === 0 ? "0 tags" : `${metaCount} tags`,
      target: "0 tags",
    },
    {
      id: "artwork",
      passed: !binary.hasEmbeddedArt,
      actual: binary.hasEmbeddedArt ? "Embedded" : "None",
      target: "None",
    },
    {
      id: "filename",
      passed: isRouteNoteCleanFilename(filename),
      actual: filename,
      target: "snake_case",
    },
  ];

  return {
    binary,
    signal,
    rules,
    allPassed: rules.every((r) => r.passed),
  };
}
