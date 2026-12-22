import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const SOURCE_DIR = "E:\\Download\\lagu resolusi fixed";
const OUTPUT_ROOT = path.join(SOURCE_DIR, "routenote_ready");
const FLAC_DIR = path.join(OUTPUT_ROOT, "flac_16bit_44100");
const MP3_DIR = path.join(OUTPUT_ROOT, "mp3_320k_44100");

function sanitizeBaseName(filename) {
  const parsed = path.parse(filename);
  let base = parsed.name;
  base = base.replace(/\(\s*(\d+)\s*\)\s*$/, "_$1");
  base = base.replace(/['’`]/g, "");
  base = base.replace(/[^a-zA-Z0-9]+/g, "_");
  base = base.replace(/_+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
  if (!base) {
    base = "track";
  }
  return base;
}

function runCommand(cmd, args) {
  const res = spawnSync(cmd, args, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
  });
  return res;
}

function stripFlacMetadataBlocks(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 42 || buf.subarray(0, 4).toString("ascii") !== "fLaC") {
    throw new Error(`Invalid FLAC header in ${filePath}`);
  }
  let offset = 4;
  let streamInfo = null;
  let audioStart = -1;

  while (offset + 4 <= buf.length) {
    const headerByte = buf[offset];
    const isLast = (headerByte & 0x80) !== 0;
    const blockType = headerByte & 0x7f;
    const blockLen =
      (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3];
    const dataStart = offset + 4;
    const dataEnd = dataStart + blockLen;
    if (dataEnd > buf.length) {
      throw new Error(`Truncated FLAC metadata block in ${filePath}`);
    }
    if (blockType === 0) {
      streamInfo = Buffer.from(buf.subarray(dataStart, dataEnd));
    }
    offset = dataEnd;
    if (isLast) {
      audioStart = offset;
      break;
    }
  }

  if (!streamInfo || audioStart < 0) {
    throw new Error(`Missing STREAMINFO in ${filePath}`);
  }

  const outHeader = Buffer.alloc(4 + 4 + streamInfo.length);
  outHeader.write("fLaC", 0, "ascii");
  outHeader[4] = 0x80; // isLast = 1, type = 0 (STREAMINFO)
  outHeader[5] = (streamInfo.length >> 16) & 0xff;
  outHeader[6] = (streamInfo.length >> 8) & 0xff;
  outHeader[7] = streamInfo.length & 0xff;
  streamInfo.copy(outHeader, 8);

  const cleanBuf = Buffer.concat([outHeader, buf.subarray(audioStart)]);
  fs.writeFileSync(filePath, cleanBuf);
}

function analyzeSignal(srcPath) {
  const res = runCommand("ffmpeg", [
    "-hide_banner",
    "-i",
    srcPath,
    "-af",
    "volumedetect,silencedetect=noise=-55dB:d=0.5",
    "-f",
    "null",
    "-",
  ]);
  if (res.status !== 0) {
    throw new Error(`Signal analysis failed for ${srcPath}: ${res.stderr}`);
  }
  const log = `${res.stdout || ""}\n${res.stderr || ""}`;

  let duration = 0;
  const probeRaw = execFileSync(
    "ffprobe",
    ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", srcPath],
    { encoding: "utf8", windowsHide: true }
  );
  const probe = JSON.parse(probeRaw);
  duration = Number.parseFloat(probe.format?.duration || "0");
  const audioStream = (probe.streams || []).find((s) => s.codec_type === "audio");

  const maxVolMatch = log.match(/max_volume:\s*(-?[\d.]+)\s*dB/);
  const maxVolume = maxVolMatch ? Number.parseFloat(maxVolMatch[1]) : -1.0;

  const starts = [];
  const ends = [];
  for (const line of log.split(/\r?\n/)) {
    const sMatch = line.match(/silence_start:\s*([\d.]+)/);
    if (sMatch) {
      starts.push(Number.parseFloat(sMatch[1]));
    }
    const eMatch = line.match(/silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/);
    if (eMatch) {
      ends.push({
        end: Number.parseFloat(eMatch[1]),
        dur: Number.parseFloat(eMatch[2]),
      });
    }
  }

  let leadingSilence = 0;
  if (starts.length > 0 && starts[0] <= 0.05 && ends.length > 0) {
    leadingSilence = ends[0].end;
  }

  let trailingSilence = 0;
  if (ends.length > 0) {
    const lastEnd = ends[ends.length - 1];
    if (duration > 0 && Math.abs(lastEnd.end - duration) <= 0.15) {
      trailingSilence = lastEnd.dur;
    }
  } else if (starts.length > ends.length) {
    const openStart = starts[starts.length - 1];
    if (duration > openStart) {
      trailingSilence = duration - openStart;
    }
  }

  return {
    duration,
    sampleRate: audioStream?.sample_rate || "unknown",
    channels: audioStream?.channels || 0,
    bitRate: audioStream?.bit_rate || "unknown",
    maxVolume,
    leadingSilence,
    trailingSilence,
  };
}

function buildFilterChain(analysis, forFlac) {
  const filters = [];

  let trimStart = 0;
  let trimEnd = analysis.duration;
  let trimmed = false;

  if (analysis.leadingSilence > 7.5) {
    trimStart = Math.max(0, analysis.leadingSilence - 0.4);
    trimmed = true;
  }
  if (analysis.trailingSilence > 7.5) {
    trimEnd = Math.min(analysis.duration, analysis.duration - analysis.trailingSilence + 0.4);
    trimmed = true;
  }

  if (trimmed && trimEnd - trimStart >= 3.5) {
    filters.push(`atrim=start=${trimStart.toFixed(3)}:end=${trimEnd.toFixed(3)}`);
    filters.push("asetpts=PTS-STARTPTS");
    const newDur = trimEnd - trimStart;
    filters.push("afade=t=in:st=0:d=0.015");
    filters.push(`afade=t=out:st=${Math.max(0, newDur - 0.015).toFixed(3)}:d=0.015`);
  }

  if (analysis.maxVolume > -0.3) {
    filters.push("volume=-0.5dB");
    filters.push("alimiter=level=false:limit=0.944:attack=1:release=50");
  }

  if (forFlac) {
    filters.push("aresample=44100:resampler=soxr:precision=28:dither_method=triangular");
  } else {
    filters.push("aresample=44100:resampler=soxr:precision=28");
  }

  return filters.join(",");
}

function verifyOutput(outPath, expectedFormat) {
  const probeRaw = execFileSync(
    "ffprobe",
    ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", outPath],
    { encoding: "utf8", windowsHide: true }
  );
  const probe = JSON.parse(probeRaw);
  const streams = probe.streams || [];
  const audioStreams = streams.filter((s) => s.codec_type === "audio");
  const videoStreams = streams.filter((s) => s.codec_type === "video");
  const audio = audioStreams[0];

  const formatTagsCount = probe.format?.tags ? Object.keys(probe.format.tags).length : 0;
  const streamTagsCount = audio?.tags ? Object.keys(audio.tags).length : 0;
  const duration = Number.parseFloat(probe.format?.duration || "0");

  if (!audio || audioStreams.length !== 1) {
    throw new Error(`Expected 1 audio stream in ${outPath}`);
  }
  if (videoStreams.length !== 0) {
    throw new Error(`Embedded artwork/video stream still present in ${outPath}`);
  }
  if (formatTagsCount !== 0 || streamTagsCount !== 0) {
    throw new Error(
      `Metadata tags remain in ${outPath}: format=${JSON.stringify(probe.format?.tags)} stream=${JSON.stringify(audio.tags)}`
    );
  }
  if (String(audio.sample_rate) !== "44100") {
    throw new Error(`Sample rate mismatch in ${outPath}: ${audio.sample_rate}`);
  }
  if (Number(audio.channels) !== 2) {
    throw new Error(`Channel count mismatch in ${outPath}: ${audio.channels}`);
  }
  if (duration < 3.0) {
    throw new Error(`Duration too short in ${outPath}: ${duration}`);
  }

  if (expectedFormat === "flac") {
    if (audio.codec_name !== "flac") {
      throw new Error(`Codec mismatch in ${outPath}: ${audio.codec_name}`);
    }
    const bps = String(audio.bits_per_raw_sample || "");
    if (bps !== "16" && audio.sample_fmt !== "s16") {
      throw new Error(`Bit depth mismatch in ${outPath}: bps=${bps}, fmt=${audio.sample_fmt}`);
    }
  } else {
    if (audio.codec_name !== "mp3") {
      throw new Error(`Codec mismatch in ${outPath}: ${audio.codec_name}`);
    }
    if (String(audio.bit_rate) !== "320000") {
      throw new Error(`Bitrate mismatch in ${outPath}: ${audio.bit_rate}`);
    }
  }

  const decodeRes = runCommand("ffmpeg", ["-v", "error", "-i", outPath, "-f", "null", "-"]);
  if (decodeRes.status !== 0 || (decodeRes.stderr && decodeRes.stderr.trim().length > 0)) {
    throw new Error(`Decode integrity check failed for ${outPath}: ${decodeRes.stderr}`);
  }

  const silRes = runCommand("ffmpeg", [
    "-hide_banner",
    "-i",
    outPath,
    "-af",
    "silencedetect=noise=-55dB:d=7.8",
    "-f",
    "null",
    "-",
  ]);
  const silLog = `${silRes.stdout || ""}\n${silRes.stderr || ""}`;
  if (/silence_start:/.test(silLog)) {
    const lines = silLog.split(/\r?\n/);
    let startVal = null;
    for (const l of lines) {
      const mStart = l.match(/silence_start:\s*([\d.]+)/);
      if (mStart) startVal = Number.parseFloat(mStart[1]);
      const mEnd = l.match(/silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/);
      if (mEnd && startVal !== null) {
        const endVal = Number.parseFloat(mEnd[1]);
        const durVal = Number.parseFloat(mEnd[2]);
        if ((startVal <= 0.1 || Math.abs(endVal - duration) <= 0.2) && durVal > 8.0) {
          throw new Error(`Silence > 8s detected in ${outPath}: ${durVal}s`);
        }
        startVal = null;
      }
    }
  }

  return {
    codec: audio.codec_name,
    sampleRate: Number(audio.sample_rate),
    channels: Number(audio.channels),
    bitDepthOrRate:
      expectedFormat === "flac"
        ? `${audio.bits_per_raw_sample || 16}-bit`
        : `${Math.round(Number(audio.bit_rate) / 1000)} kbps`,
    duration: Number(duration.toFixed(2)),
    tags: formatTagsCount + streamTagsCount,
    artStreams: videoStreams.length,
    bytes: fs.statSync(outPath).size,
  };
}

function main() {
  if (!fs.existsSync(SOURCE_DIR)) {
    throw new Error(`Source directory not found: ${SOURCE_DIR}`);
  }

  fs.mkdirSync(FLAC_DIR, { recursive: true });
  fs.mkdirSync(MP3_DIR, { recursive: true });

  const entries = fs
    .readdirSync(SOURCE_DIR, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.toLowerCase().endsWith(".mp3"))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));

  if (entries.length === 0) {
    throw new Error("No MP3 source files found.");
  }

  const seenNames = new Set();
  const plan = entries.map((fileName) => {
    let base = sanitizeBaseName(fileName);
    if (seenNames.has(base)) {
      let idx = 2;
      while (seenNames.has(`${base}_${idx}`)) idx++;
      base = `${base}_${idx}`;
    }
    seenNames.add(base);
    return {
      sourceName: fileName,
      sourcePath: path.join(SOURCE_DIR, fileName),
      cleanBase: base,
      flacPath: path.join(FLAC_DIR, `${base}.flac`),
      mp3Path: path.join(MP3_DIR, `${base}.mp3`),
    };
  });

  const results = [];
  for (let i = 0; i < plan.length; i++) {
    const item = plan[i];
    const analysis = analyzeSignal(item.sourcePath);
    const flacFilter = buildFilterChain(analysis, true);
    const mp3Filter = buildFilterChain(analysis, false);

    const flacRes = runCommand("ffmpeg", [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      item.sourcePath,
      "-map",
      "0:a:0",
      "-vn",
      "-sn",
      "-dn",
      "-map_metadata",
      "-1",
      "-map_chapters",
      "-1",
      "-fflags",
      "+bitexact",
      "-flags:a",
      "+bitexact",
      "-af",
      flacFilter,
      "-c:a",
      "flac",
      "-sample_fmt",
      "s16",
      "-compression_level",
      "8",
      "-ar",
      "44100",
      "-ac",
      "2",
      item.flacPath,
    ]);
    if (flacRes.status !== 0) {
      throw new Error(`FLAC encode failed for ${item.sourceName}: ${flacRes.stderr}`);
    }

    // Ensure zero Vorbis comment / padding / picture blocks in FLAC
    stripFlacMetadataBlocks(item.flacPath);

    const mp3Res = runCommand("ffmpeg", [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      item.sourcePath,
      "-map",
      "0:a:0",
      "-vn",
      "-sn",
      "-dn",
      "-map_metadata",
      "-1",
      "-map_chapters",
      "-1",
      "-fflags",
      "+bitexact",
      "-flags:a",
      "+bitexact",
      "-af",
      mp3Filter,
      "-c:a",
      "libmp3lame",
      "-b:a",
      "320k",
      "-minrate",
      "320k",
      "-maxrate",
      "320k",
      "-bufsize",
      "320k",
      "-write_xing",
      "0",
      "-id3v2_version",
      "0",
      "-write_id3v1",
      "0",
      "-ar",
      "44100",
      "-ac",
      "2",
      item.mp3Path,
    ]);
    if (mp3Res.status !== 0) {
      throw new Error(`MP3 encode failed for ${item.sourceName}: ${mp3Res.stderr}`);
    }

    const flacVerify = verifyOutput(item.flacPath, "flac");
    const mp3Verify = verifyOutput(item.mp3Path, "mp3");

    results.push({
      index: i + 1,
      source: item.sourceName,
      cleanBase: item.cleanBase,
      srcSr: analysis.sampleRate,
      srcBrKbps: Math.round(Number(analysis.bitRate) / 1000),
      maxVolDb: analysis.maxVolume,
      leadSil: Number(analysis.leadingSilence.toFixed(2)),
      trailSil: Number(analysis.trailingSilence.toFixed(2)),
      flac: flacVerify,
      mp3: mp3Verify,
    });

    console.log(
      `[${String(i + 1).padStart(2, "0")}/${plan.length}] ${item.sourceName} -> ${item.cleanBase}.{flac,mp3} | peak=${analysis.maxVolume}dB | FLAC=${flacVerify.sampleRate}Hz/${flacVerify.bitDepthOrRate}/tags=${flacVerify.tags} | MP3=${mp3Verify.sampleRate}Hz/${mp3Verify.bitDepthOrRate}/tags=${mp3Verify.tags}`
    );
  }

  console.log(`\nCOMPLETED=${results.length} SOURCE_TRACKS (${results.length * 2} OUTPUT_FILES)`);
  console.log(`FLAC_DIR=${FLAC_DIR}`);
  console.log(`MP3_DIR=${MP3_DIR}`);
}

main();
