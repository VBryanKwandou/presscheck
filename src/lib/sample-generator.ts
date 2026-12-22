function writeWav48kFailingSample(): Uint8Array {
  // Generates a 6.5s stereo 48kHz 24-bit-like WAV? Keep standard 16-bit 48kHz WAV with
  // a synthetic acoustic chord progression and 0.1s lead so the browser decodes fast
  // while triggering Format=WAV, SampleRate=48.0kHz, Filename=bad name, Tags=LIST.
  const sampleRate = 48000;
  const durationSec = 5.0;
  const frames = Math.floor(sampleRate * durationSec);
  const channels = 2;
  const bytesPerSample = 2;
  const dataSize = frames * channels * bytesPerSample;

  const listText = "made with suno";
  const infoPayloadSize = 4 + 4 + 4 + listText.length + (listText.length % 2);
  const totalSize = 4 + 24 + 8 + infoPayloadSize + 8 + dataSize;

  const buf = new Uint8Array(8 + totalSize);
  const dv = new DataView(buf.buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) buf[offset + i] = s.charCodeAt(i);
  };

  writeStr(0, "RIFF");
  dv.setUint32(4, totalSize, true);
  writeStr(8, "WAVE");

  // fmt chunk
  writeStr(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); // PCM
  dv.setUint16(22, channels, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * channels * bytesPerSample, true);
  dv.setUint16(32, channels * bytesPerSample, true);
  dv.setUint16(34, 16, true);

  // LIST INFO chunk so binary inspector detects metadata tag
  const listOffset = 36;
  writeStr(listOffset, "LIST");
  dv.setUint32(listOffset + 4, infoPayloadSize, true);
  writeStr(listOffset + 8, "INFO");
  writeStr(listOffset + 12, "ICMT");
  dv.setUint32(listOffset + 16, listText.length, true);
  writeStr(listOffset + 20, listText);

  const dataOffset = listOffset + 8 + infoPayloadSize;
  writeStr(dataOffset, "data");
  dv.setUint32(dataOffset + 4, dataSize, true);

  const freqs = [220, 277.18, 329.63, 440]; // A major triad + octave
  let pos = dataOffset + 8;
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    const env =
      t < 0.08 ? t / 0.08 : t > durationSec - 0.35 ? Math.max(0, (durationSec - t) / 0.35) : 1;
    let sumL = 0;
    let sumR = 0;
    for (let f = 0; f < freqs.length; f++) {
      const hz = freqs[f] * (t > 2.5 ? 1.12246 : 1.0); // step up at 2.5s
      const phase = 2 * Math.PI * hz * t;
      sumL += Math.sin(phase) * (0.18 / (f + 1));
      sumR += Math.sin(phase + 0.35) * (0.18 / (f + 1));
    }
    const sL = Math.max(-32768, Math.min(32767, Math.round(sumL * env * 32767)));
    const sR = Math.max(-32768, Math.min(32767, Math.round(sumR * env * 32767)));
    dv.setInt16(pos, sL, true);
    dv.setInt16(pos + 2, sR, true);
    pos += 4;
  }

  return buf;
}

export function createFailingSampleFile(): File {
  const wavBytes = writeWav48kFailingSample();
  const blob = new Blob([wavBytes as unknown as BlobPart], { type: "audio/wav" });
  return new File([blob], "Midnight Sketch (1) [48kHz].wav", {
    type: "audio/wav",
  });
}
