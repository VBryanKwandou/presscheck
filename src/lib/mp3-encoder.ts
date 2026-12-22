import { Mp3Encoder } from "@breezystack/lamejs";
import { floatToInt16Dithered } from "./flac-encoder";

export function encodeStereo320Mp3(
  left: Float32Array,
  right: Float32Array,
  sampleRate = 44100
): Uint8Array {
  const { pcmL, pcmR } = floatToInt16Dithered(left, right);
  const encoder = new Mp3Encoder(2, sampleRate, 320);

  const blockSize = 1152;
  const chunks: Uint8Array[] = [];

  for (let i = 0; i < pcmL.length; i += blockSize) {
    const leftSlice = pcmL.subarray(i, i + blockSize);
    const rightSlice = pcmR.subarray(i, i + blockSize);
    const encoded = encoder.encodeBuffer(leftSlice, rightSlice);
    if (encoded.length > 0) {
      chunks.push(new Uint8Array(encoded));
    }
  }

  const flushed = encoder.flush();
  if (flushed.length > 0) {
    chunks.push(new Uint8Array(flushed));
  }

  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
