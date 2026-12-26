# Presscheck

Browser-native audio workstation, RouteNote pre-flight mastering suite, 3000 x 3000 cover exporter, and local FFmpeg SoX batch processor. Deployed as a static export on Vercel (0 s/month server compute) with optional Cloudflare Workers edge locale detection.

[Bahasa Indonesia](#bahasa-indonesia)

---

## English

### Overview

Presscheck serves a minimalist studio landing page at `/` and a full local audio workstation at `/studio` (`?tab=daw|audio|artwork|spec`). Audio decoding, spectral analysis, DSP mastering, RouteNote compliance checks, and cover art exports run directly inside browser memory with zero file uploads.

### Compute Architecture

- **Vercel (`next.config.ts` `output: "export"`):** Pure static CDN assets. Zero Serverless Functions, zero Edge Functions, **0 s/month Vercel compute**. Security headers are enforced statically via `vercel.json`.
- **Cloudflare Workers (`cloudflare/geo-worker.mjs`):** Lightweight `presscheck-geo` worker reading `request.cf.country` with CORS allowlisting for automatic EN/ID language selection.
- **Local Fallback (`src/lib/locale-detect.ts`):** Synchronous browser timezone and `navigator.languages` detection works offline and with zero latency.

### Capabilities

1. **Studio DAW (`src/components/WorkstationStudio.tsx`)**
   - **Simple / Pro Mode Toggle:** Beginners start in Simple mode (transport, waveform, 1-click Quick Master recipes, A/B bypass compare, Export); Pro mode exposes the full Meter Bridge, Cue Markers, Multi-Track Mixer, and 7-tab DSP Rack.
   - **Live Multi-Track Playback & A/B Compare:** Schedules every unmuted/soloed track through Web Audio `GainNode` and `StereoPannerNode`, honoring start offset and selection loops. Press `B` to toggle `A: Edited` vs `B: Original`.
   - **Split L/R Waveform, STFT Spectrogram, Cue Markers, Mic Recording, 25-Step Undo/Redo**, and keyboard shortcuts (`Space`, `L`, `B`, `M`, `Ctrl+I`, `Ctrl+A`, `Ctrl+C`, `Ctrl+X`, `Ctrl+V`, `Ctrl+Z`, `Ctrl+Y`, `Home`).
   - **Meter Bridge:** ITU-R BS.1770-4 integrated LUFS, 4x oversampled True Peak (`dBTP`), EBU Tech 3342 LRA (`LU`), phase correlation (`-1` to `+1`), onset autocorrelation BPM, and chroma Krumhansl-Schmuckler musical key.
   - **7-Tab DSP Rack (`src/components/EffectsRack.tsx`):**
     - **Quick Master:** RouteNote Ready, Streaming `-14 LUFS`, Voice & Podcast, Warm Master, Vocal Remover, Vocal Isolator.
     - **Edit & Split:** Trim, Cut (3 ms crossfade), Copy, Paste, Duplicate, Split at Cursor, Auto-Trim Edge Silence, Silence, Fade In/Out (Linear, Cosine, Exponential), Reverse, Invert Phase, De-Clip, Truncate Silence.
     - **EQ & De-Ess:** 10-band ISO Graphic EQ (`31 Hz` to `16 kHz`) + 6 presets, HPF, LPF, 50/60 Hz De-Hum Notch, and Split-Band De-Esser.
     - **Dynamics:** Amplify, Peak Normalize (+ DC removal), LUFS Normalize, Soft-Knee Compressor, Linkwitz-Riley 3-Band Multiband Mastering Compressor, Brickwall Limiter, Noise Gate.
     - **Space & Pitch:** Freeverb Stereo Reverb, Ping-Pong Damped Delay, Tape Saturation, Stereo Chorus, WSOLA Time-Stretch (pitch preserved), Pitch Shift (`-12..+12` semitones, duration preserved), Varispeed, M/S Stereo Width, Pan, Swap L/R.
     - **Vocal & Denoise:** Band-limited M/S Vocal Remover, STFT Center Mask Vocal Isolator, and 2-step STFT Spectral Noise Reduction.
     - **Generate:** Sine, Square, Sawtooth, White Noise, Pink Noise, Chirp Sweep, and Silence.
   - **Master Export:** FLAC 16-bit 44.1 kHz, MP3 320 kbps CBR 44.1 kHz, and Broadcast WAV 16/24/32-bit float (`44.1 / 48 / 96 kHz`), verified clean of metadata.

2. **RouteNote Batch Studio (`src/components/AudioStudio.tsx`)**
   - Binary frame/container inspector, automatic resampling, silence trimming over 7.5 s, `-0.5 dBFS` peak ceiling, and clean downloads.

3. **Artwork Studio (`src/components/ArtworkStudio.tsx`)**
   - Resolution inspection and metadata-free `3000 x 3000` sRGB JPEG export (`<= 25 MB`).

4. **Local FFmpeg SoX Batch Script (`scripts/process-routenote.mjs`)**
   - Processes local folders non-destructively using 28-bit `soxr` linear-phase resampling.

### Verification

```bash
npm install
npm run test
npx tsc --noEmit
npm run build
```

---

## Bahasa Indonesia

### Ringkasan

Presscheck menyediakan halaman utama ringkas di `/` dan workstation audio di `/studio` (`?tab=daw|audio|artwork|spec`) dengan mode **Ringkas** (ramah pemula) dan **Pro** (multi-track & rak DSP 7 tab). Seluruh pemrosesan audio berjalan lokal di memori browser tanpa unggahan file ke server.

### Arsitektur Komputasi

- **Vercel (0 detik/bulan komputasi):** Ekspor statis murni (`output: "export"`), tanpa Serverless atau Edge Functions. Header keamanan diatur statis lewat `vercel.json`.
- **Cloudflare Workers:** Worker `presscheck-geo` (`cloudflare/geo-worker.mjs`) untuk deteksi negara `EN / ID` dengan header CORS terbatas.
- **Fallback Lokal:** Deteksi zona waktu dan bahasa browser berjalan instan secara lokal.

### Pengujian Lokal

```bash
npm run test
npx tsc --noEmit
npm run build
```
