// Pure TypeScript RFC 9639 Lossless 16-bit 44.1 kHz Stereo FLAC encoder
// Emits fLaC + STREAMINFO (isLast=1, zero Vorbis comments or pictures) + VERBATIM subframes.

const CRC8_TABLE = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  let crc = i;
  for (let b = 0; b < 8; b++) {
    crc = (crc & 0x80) !== 0 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
  }
  CRC8_TABLE[i] = crc;
}

const CRC16_TABLE = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let crc = i << 8;
  for (let b = 0; b < 8; b++) {
    crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x8005) & 0xffff : (crc << 1) & 0xffff;
  }
  CRC16_TABLE[i] = crc;
}

function crc8(bytes: Uint8Array, start: number, end: number): number {
  let crc = 0;
  for (let i = start; i < end; i++) {
    crc = CRC8_TABLE[crc ^ bytes[i]];
  }
  return crc;
}

function crc16(bytes: Uint8Array, start: number, end: number): number {
  let crc = 0;
  for (let i = start; i < end; i++) {
    crc = ((crc << 8) ^ CRC16_TABLE[((crc >> 8) ^ bytes[i]) & 0xff]) & 0xffff;
  }
  return crc;
}

// Standard RFC 1321 MD5 for FLAC STREAMINFO signature over little-endian interleaved 16-bit PCM
const MD5_SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = new Uint32Array(64);
for (let i = 0; i < 64; i++) {
  MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
}

function md5(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const padLen = ((data.length + 8) >> 6) * 64 + 64;
  const buf = new Uint8Array(padLen);
  buf.set(data, 0);
  buf[data.length] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, bitLen >>> 0, true);
  view.setUint32(padLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < padLen; offset += 64) {
    const M = new Uint32Array(16);
    for (let j = 0; j < 16; j++) {
      M[j] = view.getUint32(offset + j * 4, true);
    }

    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }

      const temp = D;
      D = C;
      C = B;
      const sum = (A + F + MD5_K[i] + M[g]) >>> 0;
      const s = MD5_SHIFTS[i];
      const rot = ((sum << s) | (sum >>> (32 - s))) >>> 0;
      B = (B + rot) >>> 0;
      A = temp;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const digest = new Uint8Array(16);
  const dv = new DataView(digest.buffer);
  dv.setUint32(0, a0, true);
  dv.setUint32(4, b0, true);
  dv.setUint32(8, c0, true);
  dv.setUint32(12, d0, true);
  return digest;
}

function encodeUtf8Count(val: number): Uint8Array {
  if (val < 0x80) return new Uint8Array([val]);
  const bytes: number[] = [];
  let mask = 0;
  if (val < 0x800) {
    bytes.push(0xc0 | (val >> 6), 0x80 | (val & 0x3f));
  } else if (val < 0x10000) {
    bytes.push(
      0xe0 | (val >> 12),
      0x80 | ((val >> 6) & 0x3f),
      0x80 | (val & 0x3f)
    );
  } else if (val < 0x200000) {
    bytes.push(
      0xf0 | (val >> 18),
      0x80 | ((val >> 12) & 0x3f),
      0x80 | ((val >> 6) & 0x3f),
      0x80 | (val & 0x3f)
    );
  } else if (val < 0x4000000) {
    mask = 0xf8;
    bytes.push(
      mask | (val >> 24),
      0x80 | ((val >> 18) & 0x3f),
      0x80 | ((val >> 12) & 0x3f),
      0x80 | ((val >> 6) & 0x3f),
      0x80 | (val & 0x3f)
    );
  } else {
    bytes.push(
      0xfc | (val >> 30),
      0x80 | ((val >> 24) & 0x3f),
      0x80 | ((val >> 18) & 0x3f),
      0x80 | ((val >> 12) & 0x3f),
      0x80 | ((val >> 6) & 0x3f),
      0x80 | (val & 0x3f)
    );
  }
  return new Uint8Array(bytes);
}

export function floatToInt16Dithered(
  left: Float32Array,
  right: Float32Array
): { pcmL: Int16Array; pcmR: Int16Array } {
  const len = left.length;
  const pcmL = new Int16Array(len);
  const pcmR = new Int16Array(len);
  let seed = 0x13579bdf;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let i = 0; i < len; i++) {
    const tpdfL = (nextRand() - nextRand()) / 32768;
    const tpdfR = (nextRand() - nextRand()) / 32768;
    const sL = Math.max(-1, Math.min(1, left[i] + tpdfL));
    const sR = Math.max(-1, Math.min(1, right[i] + tpdfR));
    pcmL[i] = Math.max(-32768, Math.min(32767, Math.round(sL * 32767)));
    pcmR[i] = Math.max(-32768, Math.min(32767, Math.round(sR * 32767)));
  }

  return { pcmL, pcmR };
}

export function encodeStereo16Flac(
  pcmL: Int16Array,
  pcmR: Int16Array,
  sampleRate = 44100
): Uint8Array {
  const totalSamples = pcmL.length;
  if (totalSamples <= 0) {
    throw new Error("PCM input is empty.");
  }
  if (pcmR.length !== totalSamples) {
    throw new Error("Left and right channel lengths must match.");
  }

  // Compute MD5 over interleaved little-endian 16-bit PCM
  const rawInterleaved = new Uint8Array(totalSamples * 4);
  const rawView = new DataView(rawInterleaved.buffer);
  for (let i = 0; i < totalSamples; i++) {
    rawView.setInt16(i * 4, pcmL[i], true);
    rawView.setInt16(i * 4 + 2, pcmR[i], true);
  }
  const pcmMd5 = md5(rawInterleaved);

  const blockSize = 4096;
  const frameCount = Math.ceil(totalSamples / blockSize);
  const chunks: Uint8Array[] = [];

  // 4 bytes "fLaC" + 4 bytes STREAMINFO block header + 34 bytes STREAMINFO body = 42 bytes
  const header = new Uint8Array(42);
  header[0] = 0x66; // f
  header[1] = 0x4c; // L
  header[2] = 0x61; // a
  header[3] = 0x43; // C
  header[4] = 0x80; // isLast=1, type=0 (STREAMINFO)
  header[5] = 0x00;
  header[6] = 0x00;
  header[7] = 0x22; // 34 bytes

  const siOffset = 8;
  // min/max block size (4096)
  header[siOffset + 0] = (blockSize >> 8) & 0xff;
  header[siOffset + 1] = blockSize & 0xff;
  header[siOffset + 2] = (blockSize >> 8) & 0xff;
  header[siOffset + 3] = blockSize & 0xff;

  // min/max frame size unknown (0) -> bytes 4..9 = 0
  // 20-bit sampleRate | 3-bit (channels - 1) | 5-bit (bps - 1) | 36-bit totalSamples
  const chMinus1 = 1; // 2 channels - 1
  const bpsMinus1 = 15; // 16 bits - 1
  const highSamples = Math.floor(totalSamples / 0x100000000) & 0x0f;
  const lowSamples = totalSamples >>> 0;

  header[siOffset + 10] = (sampleRate >> 12) & 0xff;
  header[siOffset + 11] = (sampleRate >> 4) & 0xff;
  header[siOffset + 12] =
    ((sampleRate & 0x0f) << 4) | (chMinus1 << 1) | ((bpsMinus1 >> 4) & 0x01);
  header[siOffset + 13] = ((bpsMinus1 & 0x0f) << 4) | highSamples;
  header[siOffset + 14] = (lowSamples >>> 24) & 0xff;
  header[siOffset + 15] = (lowSamples >>> 16) & 0xff;
  header[siOffset + 16] = (lowSamples >>> 8) & 0xff;
  header[siOffset + 17] = lowSamples & 0xff;

  header.set(pcmMd5, siOffset + 18);
  chunks.push(header);

  let sampleIndex = 0;
  for (let frameIdx = 0; frameIdx < frameCount; frameIdx++) {
    const n = Math.min(blockSize, totalSamples - sampleIndex);
    const useStandard4096 = n === 4096;
    const is44100 = sampleRate === 44100;

    const frameIdxBytes = encodeUtf8Count(frameIdx);
    const customBlockSizeBytes = useStandard4096 ? 0 : 2;

    const headerLen =
      4 + frameIdxBytes.length + customBlockSizeBytes + (is44100 ? 0 : 0) + 1;
    // Per-subframe: 1 byte subframe header (VERBATIM: 0x02) + n * 2 bytes big-endian PCM
    const subframesLen = 2 * (1 + n * 2);
    const frameBuf = new Uint8Array(headerLen + subframesLen + 2);

    // Sync code 0xFFF8 (fixed blocksize strategy = 0)
    frameBuf[0] = 0xff;
    frameBuf[1] = 0xf8;
    // blocksize code: 0b1100 = 4096, 0b0111 = 16-bit (n-1) at end of header
    const bsCode = useStandard4096 ? 0x0c : 0x07;
    // sample rate code: 0b1001 = 44.1 kHz
    const srCode = is44100 ? 0x09 : 0x00;
    frameBuf[2] = (bsCode << 4) | srCode;
    // channel assignment = 0b0001 (left/right stereo), sample size = 0b100 (16-bit), reserved = 0
    frameBuf[3] = (0x01 << 4) | (0x04 << 1);

    let p = 4;
    frameBuf.set(frameIdxBytes, p);
    p += frameIdxBytes.length;

    if (!useStandard4096) {
      const nMinus1 = n - 1;
      frameBuf[p++] = (nMinus1 >> 8) & 0xff;
      frameBuf[p++] = nMinus1 & 0xff;
    }

    frameBuf[p] = crc8(frameBuf, 0, p);
    p += 1;

    // Subframe 0: Left (VERBATIM: 0 zero bit + 000001 type + 0 wasted = 0x02)
    frameBuf[p++] = 0x02;
    const fv = new DataView(frameBuf.buffer);
    for (let i = 0; i < n; i++) {
      fv.setInt16(p, pcmL[sampleIndex + i], false);
      p += 2;
    }

    // Subframe 1: Right (VERBATIM: 0x02)
    frameBuf[p++] = 0x02;
    for (let i = 0; i < n; i++) {
      fv.setInt16(p, pcmR[sampleIndex + i], false);
      p += 2;
    }

    const fCrc = crc16(frameBuf, 0, p);
    frameBuf[p++] = (fCrc >> 8) & 0xff;
    frameBuf[p++] = fCrc & 0xff;

    chunks.push(frameBuf);
    sampleIndex += n;
  }

  let totalBytes = 0;
  for (const c of chunks) totalBytes += c.length;
  const out = new Uint8Array(totalBytes);
  let writePos = 0;
  for (const c of chunks) {
    out.set(c, writePos);
    writePos += c.length;
  }
  return out;
}
