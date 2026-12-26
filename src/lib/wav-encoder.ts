// Pure TypeScript Broadcast WAV encoder (16-bit PCM, 24-bit PCM, 32-bit IEEE Float)
// Zero metadata chunks: emits RIFF/WAVE/fmt /data strictly.

export type WavBitDepth = 16 | 24 | 32;

function writeAscii(buf: Uint8Array, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    buf[offset + i] = text.charCodeAt(i);
  }
}

export function encodeWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  bitDepth: WavBitDepth = 24,
  mono = false
): Uint8Array {
  const frames = Math.min(left.length, right.length);
  if (frames <= 0) {
    throw new Error("PCM input is empty.");
  }
  const channels = mono ? 1 : 2;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = channels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = frames * blockAlign;
  const audioFormat = bitDepth === 32 ? 3 : 1; // 3 = IEEE float, 1 = PCM

  const out = new Uint8Array(44 + dataSize);
  const dv = new DataView(out.buffer);

  writeAscii(out, 0, "RIFF");
  dv.setUint32(4, 36 + dataSize, true);
  writeAscii(out, 8, "WAVE");
  writeAscii(out, 12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, audioFormat, true);
  dv.setUint16(22, channels, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, byteRate, true);
  dv.setUint16(32, blockAlign, true);
  dv.setUint16(34, bitDepth, true);
  writeAscii(out, 36, "data");
  dv.setUint32(40, dataSize, true);

  let seed = 0x2468ace1;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  let p = 44;
  if (bitDepth === 16) {
    for (let i = 0; i < frames; i++) {
      for (let ch = 0; ch < channels; ch++) {
        const raw = mono ? 0.5 * (left[i] + right[i]) : ch === 0 ? left[i] : right[i];
        const tpdf = (nextRand() - nextRand()) / 32768;
        const clamped = Math.max(-1, Math.min(1, raw + tpdf));
        const val = Math.max(-32768, Math.min(32767, Math.round(clamped * 32767)));
        dv.setInt16(p, val, true);
        p += 2;
      }
    }
  } else if (bitDepth === 24) {
    for (let i = 0; i < frames; i++) {
      for (let ch = 0; ch < channels; ch++) {
        const raw = mono ? 0.5 * (left[i] + right[i]) : ch === 0 ? left[i] : right[i];
        const tpdf = (nextRand() - nextRand()) / 8388608;
        const clamped = Math.max(-1, Math.min(1, raw + tpdf));
        const val = Math.max(
          -8388608,
          Math.min(8388607, Math.round(clamped * 8388607))
        );
        out[p] = val & 0xff;
        out[p + 1] = (val >> 8) & 0xff;
        out[p + 2] = (val >> 16) & 0xff;
        p += 3;
      }
    }
  } else {
    for (let i = 0; i < frames; i++) {
      for (let ch = 0; ch < channels; ch++) {
        const raw = mono ? 0.5 * (left[i] + right[i]) : ch === 0 ? left[i] : right[i];
        dv.setFloat32(p, Number.isFinite(raw) ? raw : 0, true);
        p += 4;
      }
    }
  }

  return out;
}
