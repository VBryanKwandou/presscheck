export type Locale = "en" | "id";

export interface Dictionary {
  appName: string;
  tagline: string;
  nav: {
    audio: string;
    artwork: string;
    spec: string;
  };
  controls: {
    themeLight: string;
    themeDark: string;
    langAuto: string;
    addTracks: string;
    loadSample: string;
    renderAll: string;
    clearQueue: string;
    play: string;
    pause: string;
    downloadFlac: string;
    downloadMp3: string;
    retry: string;
    selectCover: string;
    exportCover: string;
    copyCommand: string;
    copied: string;
  };
  audio: {
    heading: string;
    lead: string;
    dropPrompt: string;
    dropSub: string;
    emptyState: string;
    formatLabel: string;
    formatFlac: string;
    formatMp3: string;
    formatBoth: string;
    trimSilenceLabel: string;
    trimSilenceHint: string;
    peakProtectLabel: string;
    peakProtectHint: string;
    queueTitle: string;
    queueCount: string;
    selectedTrack: string;
    beforeLabel: string;
    afterLabel: string;
    renderDone: string;
    renderProgress: string;
    deckTitle: string;
    deckSilenceNote: string;
    cols: {
      rule: string;
      source: string;
      rendered: string;
      target: string;
      status: string;
    };
    rules: {
      format: string;
      channels: string;
      sampleRate: string;
      bitSpec: string;
      duration: string;
      silence: string;
      metadata: string;
      artwork: string;
      filename: string;
    };
    status: {
      pass: string;
      fail: string;
      pending: string;
      rendering: string;
      ready: string;
      error: string;
    };
    errors: {
      decodeFailed: string;
      renderFailed: string;
      unsupported: string;
    };
  };
  artwork: {
    heading: string;
    lead: string;
    dropPrompt: string;
    dropSub: string;
    emptyState: string;
    cropMode: string;
    cropCover: string;
    cropContain: string;
    qualityLabel: string;
    sourceDims: string;
    outputDims: string;
    fileSize: string;
    colorSpace: string;
    upscaleWarn: string;
    sizeWarn: string;
    readyMsg: string;
    rulesNote: string;
  };
  spec: {
    heading: string;
    lead: string;
    audioTitle: string;
    metadataTitle: string;
    coverTitle: string;
    uploadTitle: string;
    cliTitle: string;
    cliLead: string;
    audioRows: Array<{ item: string; req: string; note: string }>;
    metadataItems: string[];
    coverRows: Array<{ item: string; req: string }>;
    uploadSteps: string[];
  };
  footer: {
    localNotice: string;
  };
}

export const DICTIONARY: Record<Locale, Dictionary> = {
  en: {
    appName: "Presscheck",
    tagline: "RouteNote audio and cover pre-flight in the browser",
    nav: {
      audio: "Audio",
      artwork: "Artwork",
      spec: "Spec",
    },
    controls: {
      themeLight: "Light",
      themeDark: "Dark",
      langAuto: "Locale",
      addTracks: "Select audio files",
      loadSample: "Load failing sample",
      renderAll: "Render clean masters",
      clearQueue: "Clear queue",
      play: "Play",
      pause: "Pause",
      downloadFlac: "Save FLAC",
      downloadMp3: "Save MP3",
      retry: "Try again",
      selectCover: "Select cover image",
      exportCover: "Save 3000 JPG",
      copyCommand: "Copy command",
      copied: "Copied",
    },
    audio: {
      heading: "Audio pre-flight and re-render",
      lead: "Inspect sample rate, bitrate, embedded tags, and silence margins locally. Export stripped 44.1 kHz stereo FLAC or 320 kbps CBR MP3.",
      dropPrompt: "Drop MP3, WAV, FLAC, or M4A tracks here",
      dropSub: "Files stay in memory on this device. Nothing is uploaded.",
      emptyState: "No tracks queued. Select local audio files or load the synthetic failing sample to inspect the pipeline.",
      formatLabel: "Output format",
      formatFlac: "FLAC 16-bit 44.1 kHz",
      formatMp3: "MP3 320 kbps CBR",
      formatBoth: "Both FLAC and MP3",
      trimSilenceLabel: "Trim silence over 7.5 s",
      trimSilenceHint: "Keeps a 0.4 s pad and 15 ms fade so music never clips.",
      peakProtectLabel: "Peak ceiling -0.5 dBFS",
      peakProtectHint: "Prevents inter-sample clipping during 48 to 44.1 kHz resampling.",
      queueTitle: "Track queue",
      queueCount: "tracks",
      selectedTrack: "Selected master inspection",
      beforeLabel: "Source file",
      afterLabel: "Rendered file",
      renderDone: "Rendered and verified against RouteNote targets.",
      renderProgress: "Rendering track",
      deckTitle: "Signal monitor",
      deckSilenceNote: "Red markers show the 8.0 s silence limit at track edges.",
      cols: {
        rule: "Check",
        source: "Source",
        rendered: "Rendered",
        target: "RouteNote target",
        status: "Result",
      },
      rules: {
        format: "Container format",
        channels: "Channels",
        sampleRate: "Sample rate",
        bitSpec: "Bit depth / bitrate",
        duration: "Track length",
        silence: "Edge silence",
        metadata: "Metadata tags",
        artwork: "Embedded cover",
        filename: "Clean filename",
      },
      status: {
        pass: "Pass",
        fail: "Fail",
        pending: "Queued",
        rendering: "Rendering",
        ready: "Verified",
        error: "Error",
      },
      errors: {
        decodeFailed: "Browser could not decode this audio stream. Check that the file is not corrupted.",
        renderFailed: "Encoding did not finish. Retry this track or switch output format.",
        unsupported: "Unsupported file type. Select MP3, WAV, FLAC, or M4A.",
      },
    },
    artwork: {
      heading: "Cover art 3000 x 3000 RGB",
      lead: "Check resolution and export a clean 3000 x 3000 pixel sRGB JPEG without EXIF metadata.",
      dropPrompt: "Drop JPG, PNG, or WebP cover artwork here",
      dropSub: "Target: 3000 x 3000 px, JPG, RGB, max 25 MB.",
      emptyState: "No cover loaded. Select a square image to check pixels and export a RouteNote-ready JPG.",
      cropMode: "Framing",
      cropCover: "Center crop 1:1",
      cropContain: "Fit inside white frame",
      qualityLabel: "JPEG quality",
      sourceDims: "Source dimensions",
      outputDims: "Output dimensions",
      fileSize: "Export byte size",
      colorSpace: "Color profile",
      upscaleWarn: "Source is smaller than 3000 px. Upscaling may soften fine text.",
      sizeWarn: "File exceeds 25 MB. Lower JPEG quality slightly.",
      readyMsg: "3000 x 3000 RGB JPEG verified under 25 MB.",
      rulesNote: "Do not place store logos, URLs, social handles, barcodes, or prices on cover art.",
    },
    spec: {
      heading: "RouteNote compliance spec",
      lead: "Every rule checked by the browser inspector and the local FFmpeg SoX batch script.",
      audioTitle: "Audio specifications",
      metadataTitle: "Metadata and tags to strip",
      coverTitle: "Cover artwork specifications",
      uploadTitle: "Upload sequence",
      cliTitle: "Local FFmpeg batch processor",
      cliLead: "Process large folders directly on disk using SoX linear-phase resampling at 28-bit precision.",
      audioRows: [
        { item: "Format", req: "FLAC or MP3", note: "WAV, AAC, OGG, AIFF rejected" },
        { item: "Channels", req: "Stereo (2 ch)", note: "Mono rejected" },
        { item: "Sample rate", req: "44.1 kHz", note: "48 kHz or 96 kHz fails" },
        { item: "FLAC depth", req: "16-bit", note: "24-bit reserved for Hi-Res" },
        { item: "MP3 bitrate", req: "320 kbps CBR", note: "128 to 256 kbps rejected" },
        { item: "Duration", req: "Min 3.0 s", note: "Total release min 30 s" },
        { item: "Edge silence", req: "Max 8.0 s", note: "Start and end checked" },
        { item: "Filename", req: "ASCII snake_case", note: "Example: best_day_of_the_year.flac" },
      ],
      metadataItems: [
        "Strip all ID3v1, ID3v2, and Vorbis comment tags (Title, Artist, Album, Comment, Lyrics).",
        "Remove embedded APIC or FLAC PICTURE artwork streams.",
        "Remove generator tags such as 'made with suno' and UUID track identifiers.",
      ],
      coverRows: [
        { item: "Dimensions", req: "3000 x 3000 px" },
        { item: "File format", req: "JPG (RGB, non-CMYK)" },
        { item: "Max size", req: "25 MB" },
        { item: "Prohibited", req: "URLs, handles, store logos, barcodes, pricing" },
      ],
      uploadSteps: [
        "Render FLAC 16-bit 44.1 kHz or MP3 320 kbps CBR 44.1 kHz stereo.",
        "Verify zero tags and zero embedded images with ffprobe or Presscheck.",
        "Rename tracks to lowercase ASCII snake_case without brackets.",
        "Attach a clean 3000 x 3000 RGB JPG cover.",
        "Upload over a clean browser session on a steady connection.",
      ],
    },
    footer: {
      localNotice: "All audio decoding, resampling, and FLAC/MP3 encoding run locally inside your browser.",
    },
  },
  id: {
    appName: "Presscheck",
    tagline: "Pemeriksa dan re-render audio RouteNote langsung di browser",
    nav: {
      audio: "Audio",
      artwork: "Sampul",
      spec: "Aturan",
    },
    controls: {
      themeLight: "Terang",
      themeDark: "Gelap",
      langAuto: "Bahasa",
      addTracks: "Pilih file audio",
      loadSample: "Muat sampel gagal",
      renderAll: "Render master bersih",
      clearQueue: "Kosongkan daftar",
      play: "Putar",
      pause: "Jeda",
      downloadFlac: "Simpan FLAC",
      downloadMp3: "Simpan MP3",
      retry: "Coba lagi",
      selectCover: "Pilih gambar sampul",
      exportCover: "Simpan JPG 3000",
      copyCommand: "Salin perintah",
      copied: "Tersalin",
    },
    audio: {
      heading: "Pemeriksa dan re-render audio",
      lead: "Periksa sample rate, bitrate, tag tersembunyi, dan jeda diam secara lokal. Ekspor ke FLAC 16-bit 44,1 kHz atau MP3 320 kbps CBR tanpa metadata.",
      dropPrompt: "Letakkan file MP3, WAV, FLAC, atau M4A di sini",
      dropSub: "File diproses di memori perangkat ini. Tidak dikirim ke server.",
      emptyState: "Belum ada lagu di antrean. Pilih file audio lokal atau muat sampel gagal untuk menguji alur perbaikan.",
      formatLabel: "Format keluaran",
      formatFlac: "FLAC 16-bit 44,1 kHz",
      formatMp3: "MP3 320 kbps CBR",
      formatBoth: "FLAC dan MP3 sekaligus",
      trimSilenceLabel: "Potong jeda diam di atas 7,5 detik",
      trimSilenceHint: "Menyisakan bantalan 0,4 detik dengan fade 15 ms agar lagu tetap utuh.",
      peakProtectLabel: "Batas puncak -0,5 dBFS",
      peakProtectHint: "Mencegah clipping antar-sampel saat turun dari 48 kHz ke 44,1 kHz.",
      queueTitle: "Antrean lagu",
      queueCount: "lagu",
      selectedTrack: "Hasil pemeriksaan lagu terpilih",
      beforeLabel: "File sumber",
      afterLabel: "File hasil render",
      renderDone: "Selesai di-render dan lolos seluruh syarat RouteNote.",
      renderProgress: "Merender lagu",
      deckTitle: "Monitor sinyal",
      deckSilenceNote: "Garis merah menandai batas diam 8,0 detik di awal dan akhir.",
      cols: {
        rule: "Pemeriksaan",
        source: "Sumber",
        rendered: "Hasil",
        target: "Syarat RouteNote",
        status: "Status",
      },
      rules: {
        format: "Format wadah",
        channels: "Saluran suara",
        sampleRate: "Sample rate",
        bitSpec: "Bit depth / bitrate",
        duration: "Durasi lagu",
        silence: "Diam awal / akhir",
        metadata: "Tag metadata",
        artwork: "Sampul tertanam",
        filename: "Nama file bersih",
      },
      status: {
        pass: "Lolos",
        fail: "Gagal",
        pending: "Menunggu",
        rendering: "Memproses",
        ready: "Terverifikasi",
        error: "Gagal",
      },
      errors: {
        decodeFailed: "Browser gagal membaca aliran audio ini. Pastikan file tidak rusak.",
        renderFailed: "Proses enkoding berhenti. Ulangi lagu ini atau ganti format.",
        unsupported: "Format file tidak didukung. Pilih MP3, WAV, FLAC, atau M4A.",
      },
    },
    artwork: {
      heading: "Sampul album 3000 x 3000 RGB",
      lead: "Periksa ukuran asli dan ekspor JPG sRGB tepat 3000 x 3000 piksel tanpa metadata EXIF.",
      dropPrompt: "Letakkan gambar JPG, PNG, atau WebP di sini",
      dropSub: "Target: 3000 x 3000 px, JPG, RGB, maksimal 25 MB.",
      emptyState: "Belum ada sampul dimuat. Pilih gambar untuk memeriksa piksel dan mengekspor JPG siap RouteNote.",
      cropMode: "Pemotongan",
      cropCover: "Potong tengah 1:1",
      cropContain: "Pas di bingkai putih",
      qualityLabel: "Kualitas JPEG",
      sourceDims: "Ukuran sumber",
      outputDims: "Ukuran ekspor",
      fileSize: "Ukuran file",
      colorSpace: "Ruang warna",
      upscaleWarn: "Gambar sumber di bawah 3000 px. Pembesaran bisa membuat teks tampak lembut.",
      sizeWarn: "Ukuran melebihi 25 MB. Turunkan kualitas JPEG sedikit.",
      readyMsg: "JPG 3000 x 3000 RGB terverifikasi di bawah 25 MB.",
      rulesNote: "Jangan cantumkan URL, @username, logo toko, barcode, atau harga di sampul.",
    },
    spec: {
      heading: "Spesifikasi wajib RouteNote",
      lead: "Seluruh syarat yang diperiksa oleh alat browser ini maupun skrip batch FFmpeg SoX lokal.",
      audioTitle: "Spesifikasi file audio",
      metadataTitle: "Metadata yang wajib dihapus",
      coverTitle: "Spesifikasi sampul album",
      uploadTitle: "Urutan sebelum upload",
      cliTitle: "Skrip batch FFmpeg lokal",
      cliLead: "Proses banyak file sekaligus di komputer memakai resampler fase-linear SoX presisi 28-bit.",
      audioRows: [
        { item: "Format file", req: "FLAC atau MP3", note: "WAV, AAC, OGG, AIFF ditolak" },
        { item: "Channel", req: "Stereo (2 ch)", note: "Mono ditolak" },
        { item: "Sample rate", req: "44,1 kHz", note: "48 kHz atau 96 kHz gagal" },
        { item: "Bit depth FLAC", req: "16-bit", note: "24-bit khusus Hi-Res" },
        { item: "Bitrate MP3", req: "320 kbps CBR", note: "128 sampai 256 kbps ditolak" },
        { item: "Durasi lagu", req: "Minimal 3,0 dtk", note: "Total rilis minimal 30 detik" },
        { item: "Diam awal/akhir", req: "Maksimal 8,0 dtk", note: "Diperiksa di awal dan akhir" },
        { item: "Nama file", req: "ASCII snake_case", note: "Contoh: best_day_of_the_year.flac" },
      ],
      metadataItems: [
        "Hapus seluruh tag ID3v1, ID3v2, dan komentar Vorbis (Title, Artist, Album, Comment, Lyrics).",
        "Hapus gambar sampul tertanam (APIC / FLAC PICTURE).",
        "Hapus tag pembuat seperti 'made with suno' beserta ID pelacakan.",
      ],
      coverRows: [
        { item: "Ukuran", req: "3000 x 3000 px" },
        { item: "Format", req: "JPG (RGB, bukan CMYK)" },
        { item: "Batas ukuran", req: "25 MB" },
        { item: "Dilarang", req: "URL, @username, logo toko, barcode, teks harga" },
      ],
      uploadSteps: [
        "Render ulang ke FLAC 16-bit 44,1 kHz atau MP3 320 kbps CBR 44,1 kHz stereo.",
        "Pastikan nol metadata dan nol gambar tertanam lewat ffprobe atau Presscheck.",
        "Ganti nama file ke huruf kecil snake_case tanpa kurung atau tanda baca.",
        "Siapkan sampul JPG 3000 x 3000 RGB di bawah 25 MB.",
        "Unggah memakai mode Incognito pada jaringan yang stabil.",
      ],
    },
    footer: {
      localNotice: "Pembacaan audio, resampling, dan enkoding FLAC/MP3 berjalan lokal di browser Anda.",
    },
  },
};
