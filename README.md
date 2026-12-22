# Presscheck

RouteNote audio pre-flight inspector, browser re-render studio, 3000 x 3000 cover exporter, and local FFmpeg SoX batch processor.

[Bahasa Indonesia](#bahasa-indonesia)

---

## English

### Overview

Presscheck checks audio tracks and cover images against RouteNote distribution rules before upload. All browser inspection, resampling, FLAC/MP3 encoding, and cover rendering run locally in memory without uploading files to external servers.

For large local track folders on disk, Presscheck includes a deterministic Node + FFmpeg SoX batch script (`scripts/process-routenote.mjs`) that writes verified 16-bit 44.1 kHz stereo FLAC and 320 kbps CBR MP3 outputs non-destructively.

### RouteNote Compliance Matrix

| Check | Requirement | Action Applied |
|---|---|---|
| Container format | FLAC or MP3 | Rejects WAV/M4A/OGG in audit; exports FLAC or MP3 |
| Channels | Stereo (2 ch) | Duplicates mono cleanly to 2 channels |
| Sample rate | 44.1 kHz exact | Resamples via `OfflineAudioContext` (web) or `soxr` 28-bit (CLI) |
| FLAC bit depth | 16-bit | Quantizes with TPDF triangular dither |
| MP3 bitrate | 320 kbps CBR | Encodes via `@breezystack/lamejs` / `libmp3lame` with zero VBR Xing header |
| Duration | Minimum 3.0 s | Audited per track |
| Edge silence | Max 8.0 s start/end | Auto-trims above 7.5 s keeping a 0.4 s buffer and 15 ms fade |
| Metadata & artwork | 0 tags, 0 embedded images | Strips ID3v1, ID3v2, APIC, Vorbis comments, and generator IDs |
| Filename | Lowercase ASCII `snake_case` | Sanitizes punctuation and deduplicates collisions |
| Cover art | 3000 x 3000 px RGB JPG, <= 25 MB | Exports sRGB JPEG without EXIF metadata |

### Architecture

- `src/lib/audio-inspector.ts` — Binary frame & container parser (MP3 MPEG/ID3v2/ID3v1, FLAC `STREAMINFO`/Vorbis/Picture, WAV `RIFF`/`LIST`) combined with PCM signal metrics (`peakDb`, `rmsDb`, `-55 dBFS` edge silence, waveform peaks).
- `src/lib/flac-encoder.ts` — Pure TypeScript RFC 9639 16-bit 44.1 kHz stereo FLAC encoder emitting `fLaC` + `STREAMINFO` (`isLast=1`), CRC-8/CRC-16 frame checksums, and RFC 1321 PCM MD5 signature with zero comment/picture blocks.
- `src/lib/mp3-encoder.ts` — Stereo 320 kbps CBR MP3 encoder (`@breezystack/lamejs`) with zero ID3 tags.
- `src/lib/audio-renderer.ts` — `OfflineAudioContext` 44.1 kHz stereo resampling, edge silence trim, `-0.5 dBFS` peak ceiling protection, and post-render audit verification.
- `src/lib/artwork-studio.ts` — Cover resolution audit and 3000 x 3000 RGB JPEG exporter.
- `src/app/api/geo/route.ts` — Reads edge country headers (`x-vercel-ip-country` / `cf-ipcountry`) for automatic English or Bahasa Indonesia default selection while preserving manual toggle.
- `scripts/process-routenote.mjs` — Non-destructive batch FFmpeg SoX pipeline for local folders.

### Running Locally

```bash
npm install
npm run test
npm run build
npm run dev
```

Batch-process a local folder using FFmpeg + `libsoxr`:

```bash
node scripts/process-routenote.mjs
```

### Security & Privacy

- Audio and artwork files stay strictly inside browser memory or your local disk.
- No analytics trackers, no third-party uploads, and no credentials stored in code.
- HTTP responses enforce `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and strict `Permissions-Policy`.

---

## Bahasa Indonesia

### Ringkasan

Presscheck memeriksa file audio dan gambar sampul terhadap syarat distribusi RouteNote sebelum diunggah. Pemeriksaan file, resampling ke 44,1 kHz, enkoding FLAC/MP3 bersih tanpa metadata, serta ekspor sampul 3000 x 3000 px berjalan lokal di browser tanpa mengirim file ke server.

Untuk folder lagu di komputer, tersedia skrip batch `scripts/process-routenote.mjs` berbasis Node dan FFmpeg SoX untuk merender ulang ke FLAC 16-bit 44,1 kHz dan MP3 320 kbps CBR tanpa mengubah file sumber.

### Daftar Pemeriksaan

1. Format keluaran: FLAC 16-bit 44,1 kHz atau MP3 320 kbps CBR stereo.
2. Pembersihan metadata: menghapus ID3v1, ID3v2, komentar Vorbis, gambar tertanam (`APIC` / `PICTURE`), dan tag pembuat seperti `made with suno`.
3. Perlindungan sinyal: batas puncak `-0,5 dBFS` jika sinyal mendekati `0 dBFS`, dan pemotongan jeda diam di atas `7,5` detik dengan mempertahankan bantalan `0,4` detik serta fade `15 ms`.
4. Penamaan file: konversi otomatis ke huruf kecil `snake_case` tanpa tanda baca atau kurung.
5. Sampul album: ekspor sRGB JPEG tepat `3000 x 3000` piksel di bawah `25 MB` tanpa EXIF.

### Verifikasi & Pengujian

Jalankan pengujian otomatis dengan `node --test`:

```bash
npm run test
```

Suite pengujian memverifikasi sanitasi nama file, validitas stream FLAC dan MP3 menggunakan `ffprobe` dan dekode penuh `ffmpeg -v error`, serta deteksi tag dan spesifikasi pada file audio mentah.
