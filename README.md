# Presscheck

Browser-native Audacity-class audio workstation, RouteNote pre-flight mastering suite, 3000 x 3000 cover exporter, and local FFmpeg SoX batch processor.

[Bahasa Indonesia](#bahasa-indonesia)

---

## English

### Overview

Presscheck serves an interactive studio landing page at `/` and a full local audio workstation at `/studio` (`?tab=daw|audio|artwork|spec`). Editing, spectral analysis, mastering DSP, RouteNote compliance checks, and cover art exports run directly inside browser memory with zero server uploads.

### Capabilities

1. **Studio DAW (`src/components/WorkstationStudio.tsx`)**
   - Split L/R Stereo Waveform, STFT Spectrogram, and Split View canvas with click-to-seek, drag-to-select, zoom (`1x` to `64x`), zoom-to-selection, and horizontal pan.
   - Transport controls with keyboard shortcuts (`Space` play/pause, `L` loop selection, `Ctrl+Z` undo, `Ctrl+Y` redo), microphone recording via `MediaRecorder`, and 25-step Undo/Redo history.
   - Real-time Stereo Peak/RMS VU meters with peak-hold and `CLIP` latch, 40-band FFT spectrum display, phase correlation meter (`-1` to `+1`), and ITU-R BS.1770-4 integrated LUFS readout.
   - Multi-track lane mixer with Mute, Solo, Gain, Pan, Start Offset, and Mixdown.
   - Modular DSP Rack:
     - **Edit**: Trim, Cut (3 ms crossfade splice), Copy, Paste, Duplicate, Silence, Fade In/Out (Linear, Cosine, Exponential), Reverse, Invert Phase, De-Clip, Truncate Silence.
     - **EQ & Filter**: 10-band ISO Graphic EQ (`31 Hz` to `16 kHz`) with 6 presets, High-Pass, Low-Pass, and 50/60 Hz De-Hum Notch (fundamental + 2nd & 3rd harmonics).
     - **Dynamics**: Amplify, Peak Normalize (+ DC offset removal), Integrated LUFS Normalize (`-14 / -16 / -11 LUFS`), Soft-Knee Compressor, Brickwall Limiter, Noise Gate.
     - **Noise & Space**: 2-step STFT Spectral Noise Reduction (capture profile from selection, overlap-add reduction), M/S Stereo Width (`0%` to `180%`), Pan, Channel Swap, Cubic Hermite Varispeed (`0.5x` to `2.0x`).
     - **Generate**: Sine, Square, Sawtooth, White Noise, Pink Noise, Chirp Sweep, and Silence.
   - Master Export: FLAC 16-bit 44.1 kHz, MP3 320 kbps CBR 44.1 kHz, and Broadcast WAV 16/24/32-bit float (`44.1 / 48 / 96 kHz`), verified clean of metadata.

2. **RouteNote Batch Studio (`src/components/AudioStudio.tsx`)**
   - Binary frame/container inspector (MP3 ID3v1/v2/APIC/Suno detection, FLAC `STREAMINFO`/Vorbis/Picture, WAV `RIFF`/`LIST`), automatic resampling, silence trimming over 7.5 s, `-0.5 dBFS` peak ceiling, and clean downloads.

3. **Artwork Studio (`src/components/ArtworkStudio.tsx`)**
   - Resolution inspection and metadata-free `3000 x 3000` sRGB JPEG export (`<= 25 MB`).

4. **Local FFmpeg SoX Batch Script (`scripts/process-routenote.mjs`)**
   - Processes local folders non-destructively using 28-bit `soxr` linear-phase resampling into stripped 16-bit 44.1 kHz FLAC and 320 kbps CBR MP3 outputs.

### Architecture

- `src/lib/audio-analysis.ts` — Radix-2 FFT, STFT spectrogram, ITU-R BS.1770-4 K-weighted LUFS, stereo statistics.
- `src/lib/dsp-engine.ts` — Immutable stereo PCM editor, RBJ biquads, 10-band EQ, dynamics, spectral noise reduction, signal generator, multi-track mixer.
- `src/lib/wav-encoder.ts` — Broadcast WAV 16/24/32-bit float encoder with TPDF dither.
- `src/lib/flac-encoder.ts` — Pure TypeScript RFC 9639 16-bit 44.1 kHz stereo FLAC encoder with CRC-8/CRC-16 and MD5.
- `src/lib/mp3-encoder.ts` — Stereo 320 kbps CBR MP3 encoder (`@breezystack/lamejs`).
- `src/lib/audio-inspector.ts` — Binary container audit and PCM signal metrics.
- `src/lib/audio-renderer.ts` — `OfflineAudioContext` resampling and multi-format export pipeline.
- `src/app/api/geo/route.ts` — Edge IP country detection for automatic EN/ID language selection.

### Verification

```bash
npm install
npm run test
npx tsc --noEmit
npm run build
```

### Security & Privacy

- Audio and cover artwork remain in local browser memory or local disk.
- No server uploads, no analytics trackers, and no stored credentials.
- Enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(self), geolocation=()`.

---

## Bahasa Indonesia

### Ringkasan

Presscheck menyediakan halaman utama interaktif di `/` dan workstation audio setara Audacity di `/studio` (`?tab=daw|audio|artwork|spec`): penyuntingan multi-track, spektrogram STFT, rak DSP mastering lengkap, pemeriksa syarat RouteNote, serta ekspor sampul `3000 x 3000` piksel. Seluruh pemrosesan berjalan lokal di memori browser tanpa mengirim file ke server.

### Fitur Utama

- **Studio DAW**: waveform stereo L/R, spektrogram, seleksi blok & zoom (`1x`-`64x`), rekam mikrofon, Undo/Redo 25 langkah, meter VU L/R peak-hold, spektrum FFT, korelasi fase, serta pengukuran LUFS ITU-R BS.1770-4.
- **Rak Efek DSP**: Edit (Trim, Cut, Copy, Paste, Duplicate, Silence, Fade, Reverse, Invert, De-Clip, Truncate Silence), EQ 10-band + HPF/LPF/De-Hum 50–60 Hz, Dinamika (Amplify, Peak/LUFS Normalize, Compressor, Brickwall Limiter, Noise Gate), Reduksi Derau Spektral 2 tahap, Stereo Width/Pan/Swap/Varispeed, dan Generator Sinyal.
- **Mixer & Ekspor Master**: gabungkan banyak track dengan Mute/Solo/Gain/Pan/Start Offset dan ekspor ke FLAC 16-bit 44,1 kHz, MP3 320 kbps CBR, atau WAV 16/24/32-bit float tanpa metadata.
- **Batch RouteNote & Sampul**: antrean pemeriksaan file audio massal dan ekspor sampul JPG `3000 x 3000` RGB di bawah `25 MB`.

### Pengujian Lokal

```bash
npm run test
npx tsc --noEmit
npm run build
```
