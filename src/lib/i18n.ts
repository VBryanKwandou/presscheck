export type Locale = "en" | "id";

export interface Dictionary {
  appName: string;
  tagline: string;
  nav: {
    daw: string;
    audio: string;
    artwork: string;
    spec: string;
  };
  daw: {
    heading: string;
    lead: string;
    loadDemo: string;
    addTrack: string;
    record: string;
    stopRecord: string;
    play: string;
    playSel: string;
    pause: string;
    stop: string;
    loop: string;
    undo: string;
    redo: string;
    exportMaster: string;
    mixRender: string;
    tracksTitle: string;
    emptyState: string;
    mute: string;
    solo: string;
    gain: string;
    pan: string;
    offset: string;
    remove: string;
    viewWaveform: string;
    viewSpectrogram: string;
    viewSplit: string;
    zoomIn: string;
    zoomOut: string;
    zoomFit: string;
    zoomSel: string;
    selectionLabel: string;
    historyLabel: string;
    meterTitle: string;
    spectrumTitle: string;
    corrLabel: string;
    clipLabel: string;
    modeSimple: string;
    modePro: string;
    switchToPro: string;
    compareEdited: string;
    compareOriginal: string;
    addMarker: string;
    markersTitle: string;
    clearMarkers: string;
    splitTrack: string;
    quickTrimSilence: string;
    emptyStep1: string;
    emptyStep2: string;
    emptyStep3: string;
    dropHint: string;
    bpmLabel: string;
    keyLabel: string;
    truePeakLabel: string;
    lraLabel: string;
    recipes: {
      routenote: { label: string; desc: string };
      streaming: { label: string; desc: string };
      podcast: { label: string; desc: string };
      warm_master: { label: string; desc: string };
      karaoke: { label: string; desc: string };
      vocal_iso: { label: string; desc: string };
    };
    tabs: {
      quick: string;
      edit: string;
      eq: string;
      dynamics: string;
      space: string;
      noise: string;
      generate: string;
    };
    actions: {
      trim: string;
      cut: string;
      copy: string;
      paste: string;
      duplicate: string;
      splitAtCursor: string;
      autoTrimSilence: string;
      silence: string;
      fadeIn: string;
      fadeOut: string;
      reverse: string;
      invert: string;
      declip: string;
      truncateSilence: string;
      applyEq: string;
      applyHpf: string;
      applyLpf: string;
      applyDeHum: string;
      applyDeEss: string;
      applyAmplify: string;
      applyPeakNorm: string;
      applyLufsNorm: string;
      applyComp: string;
      applyMultiband: string;
      applyLimiter: string;
      applyGate: string;
      captureNoise: string;
      applyNoise: string;
      vocalRemove: string;
      vocalIsolate: string;
      applyReverb: string;
      applyDelay: string;
      applySaturation: string;
      applyChorus: string;
      applyPitch: string;
      applyTimeStretch: string;
      applyWidth: string;
      applyPan: string;
      swapChannels: string;
      applySpeed: string;
      generateTrack: string;
    };
    labels: {
      curve: string;
      preset: string;
      cutoffHz: string;
      mainsHz: string;
      deessFreq: string;
      deessThresh: string;
      deessRed: string;
      gainDb: string;
      targetDb: string;
      removeDc: string;
      targetLufs: string;
      thresholdDb: string;
      ratio: string;
      attackMs: string;
      releaseMs: string;
      makeupDb: string;
      mbLowGain: string;
      mbMidGain: string;
      mbHighGain: string;
      mbAmount: string;
      ceilingDb: string;
      holdMs: string;
      floorDb: string;
      strength: string;
      reverbRoom: string;
      reverbDamp: string;
      reverbMix: string;
      delayMs: string;
      delayFeedback: string;
      delayMix: string;
      delayPingPong: string;
      satDrive: string;
      satWarmth: string;
      satMix: string;
      chorusRate: string;
      chorusDepth: string;
      chorusMix: string;
      pitchSemitones: string;
      tempoFactor: string;
      widthPct: string;
      speedFactor: string;
      signalType: string;
      durationSec: string;
      freqHz: string;
      ampDb: string;
      exportFormat: string;
      exportRate: string;
      exportName: string;
      download: string;
      close: string;
      noiseReady: string;
      noiseMissing: string;
    };
    errors: {
      micDenied: string;
      micUnsupported: string;
      fileTooLarge: string;
      decodeFailed: string;
    };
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
  landing: {
    nav: {
      studio: string;
      batch: string;
      artwork: string;
      spec: string;
      github: string;
    };
    hero: {
      eyebrow: string;
      title: string;
      lead: string;
      primaryCta: string;
      secondaryCta: string;
      tonePlay: string;
      toneStop: string;
      toneHint: string;
    };
    capabilities: {
      heading: string;
      cols: {
        module: string;
        spec: string;
        detail: string;
      };
      rows: Array<{ module: string; spec: string; detail: string }>;
    };
    workspaces: {
      heading: string;
      rows: Array<{ index: string; title: string; summary: string; href: string }>;
    };
    chain: {
      heading: string;
      steps: string[];
    };
    privacy: {
      heading: string;
      body: string;
      headersLabel: string;
      repoCta: string;
    };
  };
}

export const DICTIONARY: Record<Locale, Dictionary> = {
  en: {
    appName: "Presscheck",
    tagline: "RouteNote audio and cover pre-flight in the browser",
    nav: {
      daw: "Studio DAW",
      audio: "Batch",
      artwork: "Artwork",
      spec: "Spec",
    },
    daw: {
      heading: "Browser audio workstation",
      lead: "Edit waveforms, inspect spectrograms, apply EQ, dynamics, spectral noise reduction, and mix multi-track masters locally.",
      loadDemo: "Load demo stems",
      addTrack: "Import audio",
      record: "Record mic",
      stopRecord: "Stop rec",
      play: "Play",
      playSel: "Play sel",
      pause: "Pause",
      stop: "Stop",
      loop: "Loop",
      undo: "Undo",
      redo: "Redo",
      exportMaster: "Export master",
      mixRender: "Mix down",
      tracksTitle: "Tracks",
      emptyState: "No tracks loaded. Import local audio, record microphone input, or load the two-stem demo to begin editing.",
      mute: "M",
      solo: "S",
      gain: "Gain",
      pan: "Pan",
      offset: "Start",
      remove: "Remove",
      viewWaveform: "Waveform",
      viewSpectrogram: "Spectrogram",
      viewSplit: "Split",
      zoomIn: "Zoom +",
      zoomOut: "Zoom -",
      zoomFit: "Fit",
      zoomSel: "Sel",
      selectionLabel: "Selection",
      historyLabel: "History",
      meterTitle: "Output meters",
      spectrumTitle: "FFT spectrum",
      corrLabel: "Phase",
      clipLabel: "CLIP",
      modeSimple: "Simple",
      modePro: "Pro",
      switchToPro: "Open Pro rack (EQ, Multiband, Reverb, Vocal, Mixer)",
      compareEdited: "A: Edited",
      compareOriginal: "B: Original",
      addMarker: "Marker",
      markersTitle: "Markers",
      clearMarkers: "Clear",
      splitTrack: "Split",
      quickTrimSilence: "Auto-trim silence",
      emptyStep1: "1. Drop audio, record mic, or load demo stems.",
      emptyStep2: "2. Click one recipe in Simple mode or open Pro DSP rack.",
      emptyStep3: "3. Compare A/B, then export clean FLAC, MP3, or WAV.",
      dropHint: "Drop MP3, WAV, FLAC, M4A, or OGG files anywhere here.",
      bpmLabel: "BPM",
      keyLabel: "Key",
      truePeakLabel: "True Peak",
      lraLabel: "LRA",
      recipes: {
        routenote: { label: "RouteNote Ready", desc: "Trim >7.5 s edges, HPF 28 Hz, -14 LUFS, -0.5 dBFS ceiling." },
        streaming: { label: "Streaming -14 LUFS", desc: "3-band glue, light tape warmth, -1.0 dBFS limiter." },
        podcast: { label: "Voice & Podcast", desc: "HPF 85 Hz, 50 Hz de-hum, de-esser, -16 LUFS." },
        warm_master: { label: "Warm Master", desc: "Gentle warm EQ, tape drive, 3-band mastering finish." },
        karaoke: { label: "Vocal Remover", desc: "Band-limited M/S center cancel, keeps bass intact." },
        vocal_iso: { label: "Vocal Isolator", desc: "STFT center mask with de-esser and peak norm." },
      },
      tabs: {
        quick: "Quick Master",
        edit: "Edit & Split",
        eq: "EQ & De-Ess",
        dynamics: "Dynamics",
        space: "Space & Pitch",
        noise: "Vocal & Denoise",
        generate: "Generate",
      },
      actions: {
        trim: "Trim",
        cut: "Cut",
        copy: "Copy",
        paste: "Paste",
        duplicate: "Duplicate",
        splitAtCursor: "Split at cursor",
        autoTrimSilence: "Trim edge silence",
        silence: "Silence",
        fadeIn: "Fade in",
        fadeOut: "Fade out",
        reverse: "Reverse",
        invert: "Invert phase",
        declip: "De-clip",
        truncateSilence: "Truncate silence",
        applyEq: "Apply EQ",
        applyHpf: "Apply HPF",
        applyLpf: "Apply LPF",
        applyDeHum: "De-hum notch",
        applyDeEss: "Apply de-esser",
        applyAmplify: "Apply gain",
        applyPeakNorm: "Normalize peak",
        applyLufsNorm: "Normalize LUFS",
        applyComp: "Compress",
        applyMultiband: "Apply multiband",
        applyLimiter: "Limit peaks",
        applyGate: "Apply gate",
        captureNoise: "Capture noise",
        applyNoise: "Reduce noise",
        vocalRemove: "Remove vocals",
        vocalIsolate: "Isolate vocals",
        applyReverb: "Apply reverb",
        applyDelay: "Apply delay",
        applySaturation: "Apply saturation",
        applyChorus: "Apply chorus",
        applyPitch: "Shift pitch",
        applyTimeStretch: "Stretch tempo",
        applyWidth: "Apply width",
        applyPan: "Apply pan",
        swapChannels: "Swap L/R",
        applySpeed: "Varispeed",
        generateTrack: "Add generated track",
      },
      labels: {
        curve: "Curve",
        preset: "Preset",
        cutoffHz: "Cutoff Hz",
        mainsHz: "Mains Hz",
        deessFreq: "Sibilance Hz",
        deessThresh: "Thresh dB",
        deessRed: "Max cut dB",
        gainDb: "Gain dB",
        targetDb: "Target dBFS",
        removeDc: "Remove DC offset",
        targetLufs: "Target LUFS",
        thresholdDb: "Threshold dB",
        ratio: "Ratio",
        attackMs: "Attack ms",
        releaseMs: "Release ms",
        makeupDb: "Makeup dB",
        mbLowGain: "Low dB",
        mbMidGain: "Mid dB",
        mbHighGain: "High dB",
        mbAmount: "Glue amount",
        ceilingDb: "Ceiling dBFS",
        holdMs: "Hold ms",
        floorDb: "Floor dB",
        strength: "Reduction",
        reverbRoom: "Room size",
        reverbDamp: "Damping",
        reverbMix: "Wet mix",
        delayMs: "Delay ms",
        delayFeedback: "Feedback",
        delayMix: "Wet mix",
        delayPingPong: "Ping-pong stereo",
        satDrive: "Drive dB",
        satWarmth: "Warmth",
        satMix: "Mix",
        chorusRate: "Rate Hz",
        chorusDepth: "Depth ms",
        chorusMix: "Wet mix",
        pitchSemitones: "Pitch semitones",
        tempoFactor: "Tempo (keeps pitch)",
        widthPct: "Stereo width %",
        speedFactor: "Varispeed factor",
        signalType: "Waveform",
        durationSec: "Duration s",
        freqHz: "Frequency Hz",
        ampDb: "Level dBFS",
        exportFormat: "Format",
        exportRate: "Sample rate",
        exportName: "Filename base",
        download: "Render & save",
        close: "Close",
        noiseReady: "Noise profile captured.",
        noiseMissing: "Select a quiet noise region and capture profile first.",
      },
      errors: {
        micDenied: "Microphone permission denied. Allow mic access in browser settings.",
        micUnsupported: "Microphone recording is not available in this browser context.",
        fileTooLarge: "File exceeds 250 MB browser memory limit.",
        decodeFailed: "Could not decode this audio file.",
      },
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
    landing: {
      nav: {
        studio: "Studio",
        batch: "Batch",
        artwork: "Artwork",
        spec: "Spec",
        github: "GitHub",
      },
      hero: {
        eyebrow: "LOCAL BROWSER AUDIO WORKSTATION",
        title: "Edit multi-track audio and ship clean RouteNote masters.",
        lead: "Decode, inspect, mix, denoise, and encode 16-bit 44.1 kHz FLAC, 320 kbps CBR MP3, and 24-bit WAV strictly inside browser memory. Zero files leave your device.",
        primaryCta: "Open studio",
        secondaryCta: "Read spec",
        tonePlay: "Play test tone",
        toneStop: "Stop tone",
        toneHint: "Generates a clean 440 Hz A-major reference chord locally via Web Audio API.",
      },
      capabilities: {
        heading: "Measured engine specifications",
        cols: {
          module: "Module",
          spec: "Output / Standard",
          detail: "Notes",
        },
        rows: [
          {
            module: "FLAC encoder",
            spec: "16-bit / 44.1 kHz stereo",
            detail: "RFC 9639 frames, CRC-8/16, PCM MD5, 0 metadata blocks",
          },
          {
            module: "MP3 encoder",
            spec: "320 kbps CBR / 44.1 kHz",
            detail: "Stereo frames, zero ID3v1/v2 headers, zero Xing VBR tag",
          },
          {
            module: "WAV encoder",
            spec: "16 / 24-bit PCM, 32-bit float",
            detail: "44.1, 48, and 96 kHz Broadcast RIFF with TPDF dither",
          },
          {
            module: "Mastering & FX",
            spec: "3-band MB / WSOLA / Freeverb",
            detail: "De-esser, vocal isolator/remover, tape drive, chorus, pitch shift",
          },
          {
            module: "Loudness & Key",
            spec: "ITU-R BS.1770-4 / EBU LRA",
            detail: "Integrated LUFS, 4x True Peak dBTP, onset BPM, chroma key",
          },
          {
            module: "Spectral denoise",
            spec: "2048-pt STFT overlap-add",
            detail: "Profile capture from quiet selection, Hann window synthesis",
          },
          {
            module: "Runtime & compute",
            spec: "Static export (0 s Vercel)",
            detail: "100% browser PCM DSP; optional geo check on Cloudflare Workers",
          },
        ],
      },
      workspaces: {
        heading: "Four workspaces, one local runtime",
        rows: [
          {
            index: "01",
            title: "Studio DAW",
            summary: "Waveform and spectrogram editor, 10-band ISO EQ, compressor, brickwall limiter, noise gate, multi-track mixer, and mic recording.",
            href: "/studio?tab=daw",
          },
          {
            index: "02",
            title: "Batch Pre-Flight",
            summary: "Audit MP3/FLAC/WAV headers for sample rate, bitrate, silence over 8.0 s, embedded covers, and Suno tags before re-rendering.",
            href: "/studio?tab=audio",
          },
          {
            index: "03",
            title: "Artwork 3000 x 3000",
            summary: "Inspect source resolution, crop or letterbox to 1:1 square, and export a clean sRGB JPEG under 25 MB.",
            href: "/studio?tab=artwork",
          },
          {
            index: "04",
            title: "Spec & Local FFmpeg CLI",
            summary: "Reference matrix for RouteNote submission plus the exact 28-bit SoX linear-phase command for large local folders.",
            href: "/studio?tab=spec",
          },
        ],
      },
      chain: {
        heading: "Signal chain",
        steps: [
          "01 Input",
          "02 Inspect",
          "03 DSP rack",
          "04 Dither & encode",
          "05 Verify 0 tags",
          "06 Save local",
        ],
      },
      privacy: {
        heading: "Local execution and open source",
        body: "Audio buffers, microphone takes, and artwork pixels stay in memory on this machine. The web app deploys as pure static files with 0 s/month server compute; country locale detection runs locally with an optional Cloudflare Worker endpoint.",
        headersLabel: "HTTP headers: X-Content-Type-Options nosniff, X-Frame-Options DENY, Permissions-Policy microphone=(self)",
        repoCta: "Inspect source on GitHub",
      },
    },
  },
  id: {
    appName: "Presscheck",
    tagline: "Pemeriksa dan re-render audio RouteNote langsung di browser",
    nav: {
      daw: "Studio DAW",
      audio: "Batch",
      artwork: "Sampul",
      spec: "Aturan",
    },
    daw: {
      heading: "Workstation audio di browser",
      lead: "Sunting gelombang suara, periksa spektrogram, atur EQ, dinamika, reduksi derau spektral, dan gabungkan multi-track secara lokal.",
      loadDemo: "Muat demo stem",
      addTrack: "Impor audio",
      record: "Rekam mic",
      stopRecord: "Henti rekam",
      play: "Putar",
      playSel: "Putar blok",
      pause: "Jeda",
      stop: "Berhenti",
      loop: "Ulang",
      undo: "Batal",
      redo: "Ulangi",
      exportMaster: "Ekspor master",
      mixRender: "Gabung track",
      tracksTitle: "Track",
      emptyState: "Belum ada track. Impor audio lokal, rekam mikrofon, atau muat demo dua-stem untuk mulai menyunting.",
      mute: "M",
      solo: "S",
      gain: "Gain",
      pan: "Pan",
      offset: "Mulai",
      remove: "Hapus",
      viewWaveform: "Waveform",
      viewSpectrogram: "Spektrogram",
      viewSplit: "Gabung",
      zoomIn: "Perbesar",
      zoomOut: "Perkecil",
      zoomFit: "Pas",
      zoomSel: "Blok",
      selectionLabel: "Seleksi",
      historyLabel: "Riwayat",
      meterTitle: "Meter output",
      spectrumTitle: "Spektrum FFT",
      corrLabel: "Fase",
      clipLabel: "CLIP",
      modeSimple: "Ringkas",
      modePro: "Pro",
      switchToPro: "Buka rak Pro (EQ, Multiband, Reverb, Vokal, Mixer)",
      compareEdited: "A: Hasil",
      compareOriginal: "B: Asli",
      addMarker: "Penanda",
      markersTitle: "Penanda",
      clearMarkers: "Bersihkan",
      splitTrack: "Belah",
      quickTrimSilence: "Pangkas diam tepi",
      emptyStep1: "1. Letakkan audio, rekam mic, atau muat demo stem.",
      emptyStep2: "2. Pilih satu preset di mode Ringkas atau buka rak Pro.",
      emptyStep3: "3. Bandingkan A/B, lalu ekspor FLAC, MP3, atau WAV bersih.",
      dropHint: "Letakkan file MP3, WAV, FLAC, M4A, atau OGG di area ini.",
      bpmLabel: "BPM",
      keyLabel: "Nada",
      truePeakLabel: "True Peak",
      lraLabel: "LRA",
      recipes: {
        routenote: { label: "Siap RouteNote", desc: "Potong diam >7,5 dtk, HPF 28 Hz, -14 LUFS, batas -0,5 dBFS." },
        streaming: { label: "Streaming -14 LUFS", desc: "Multiband 3-jalur, hangat tipis, limiter -1,0 dBFS." },
        podcast: { label: "Suara & Podcast", desc: "HPF 85 Hz, hapus dengung 50 Hz, de-esser, -16 LUFS." },
        warm_master: { label: "Warm Master", desc: "EQ hangat halus, saturasi tape, mastering 3-jalur." },
        karaoke: { label: "Hapus Vokal", desc: "Pembatalan tengah M/S, menjaga bass tetap utuh." },
        vocal_iso: { label: "Isolasi Vokal", desc: "Masker tengah STFT dengan de-esser dan normalisasi." },
      },
      tabs: {
        quick: "Master Cepat",
        edit: "Sunting & Belah",
        eq: "EQ & De-Ess",
        dynamics: "Dinamika",
        space: "Ruang & Pitch",
        noise: "Vokal & Derau",
        generate: "Generator",
      },
      actions: {
        trim: "Potong luar",
        cut: "Cut",
        copy: "Salin",
        paste: "Tempel",
        duplicate: "Duplikat",
        splitAtCursor: "Belah di kursor",
        autoTrimSilence: "Pangkas diam tepi",
        silence: "Bisukan",
        fadeIn: "Fade masuk",
        fadeOut: "Fade keluar",
        reverse: "Balik arah",
        invert: "Balik fase",
        declip: "Perbaiki clip",
        truncateSilence: "Pangkas diam",
        applyEq: "Terapkan EQ",
        applyHpf: "Terapkan HPF",
        applyLpf: "Terapkan LPF",
        applyDeHum: "Hapus dengung",
        applyDeEss: "Terapkan de-esser",
        applyAmplify: "Terapkan gain",
        applyPeakNorm: "Normalisasi peak",
        applyLufsNorm: "Normalisasi LUFS",
        applyComp: "Kompresor",
        applyMultiband: "Terapkan multiband",
        applyLimiter: "Limiter puncak",
        applyGate: "Noise gate",
        captureNoise: "Ambil profil derau",
        applyNoise: "Kurangi derau",
        vocalRemove: "Hapus vokal",
        vocalIsolate: "Isolasi vokal",
        applyReverb: "Terapkan reverb",
        applyDelay: "Terapkan delay",
        applySaturation: "Terapkan saturasi",
        applyChorus: "Terapkan chorus",
        applyPitch: "Geser pitch",
        applyTimeStretch: "Ubah tempo",
        applyWidth: "Atur lebar",
        applyPan: "Atur pan",
        swapChannels: "Tukar L/R",
        applySpeed: "Varispeed",
        generateTrack: "Buat track sinyal",
      },
      labels: {
        curve: "Kurva",
        preset: "Preset",
        cutoffHz: "Cut-off Hz",
        mainsHz: "Frekuensi listrik",
        deessFreq: "Sibilansi Hz",
        deessThresh: "Ambang dB",
        deessRed: "Potong maks dB",
        gainDb: "Gain dB",
        targetDb: "Target dBFS",
        removeDc: "Hapus DC offset",
        targetLufs: "Target LUFS",
        thresholdDb: "Ambang dB",
        ratio: "Rasio",
        attackMs: "Attack ms",
        releaseMs: "Release ms",
        makeupDb: "Makeup dB",
        mbLowGain: "Low dB",
        mbMidGain: "Mid dB",
        mbHighGain: "High dB",
        mbAmount: "Kuat kompresi",
        ceilingDb: "Batas dBFS",
        holdMs: "Hold ms",
        floorDb: "Lantai dB",
        strength: "Reduksi",
        reverbRoom: "Ukuran ruang",
        reverbDamp: "Redam tinggi",
        reverbMix: "Campuran wet",
        delayMs: "Tunda ms",
        delayFeedback: "Umpan balik",
        delayMix: "Campuran wet",
        delayPingPong: "Ping-pong stereo",
        satDrive: "Drive dB",
        satWarmth: "Kehangatan",
        satMix: "Campuran",
        chorusRate: "Laju Hz",
        chorusDepth: "Kedalaman ms",
        chorusMix: "Campuran wet",
        pitchSemitones: "Pitch semitone",
        tempoFactor: "Tempo (pitch tetap)",
        widthPct: "Lebar stereo %",
        speedFactor: "Faktor varispeed",
        signalType: "Jenis sinyal",
        durationSec: "Durasi detik",
        freqHz: "Frekuensi Hz",
        ampDb: "Level dBFS",
        exportFormat: "Format",
        exportRate: "Sample rate",
        exportName: "Nama file",
        download: "Render & simpan",
        close: "Tutup",
        noiseReady: "Profil derau tersimpan.",
        noiseMissing: "Blok bagian hening berderau lalu ambil profil terlebih dahulu.",
      },
      errors: {
        micDenied: "Izin mikrofon ditolak. Aktifkan akses mikrofon pada pengaturan browser.",
        micUnsupported: "Perekaman mikrofon tidak tersedia pada browser ini.",
        fileTooLarge: "Ukuran file melebihi batas memori browser 250 MB.",
        decodeFailed: "File audio gagal dibaca.",
      },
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
    landing: {
      nav: {
        studio: "Studio",
        batch: "Batch",
        artwork: "Sampul",
        spec: "Aturan",
        github: "GitHub",
      },
      hero: {
        eyebrow: "WORKSTATION AUDIO LOKAL DI BROWSER",
        title: "Sunting audio multi-track dan ekspor master bersih siap RouteNote.",
        lead: "Baca, periksa, campur, bersihkan derau, dan ekspor FLAC 16-bit 44,1 kHz, MP3 320 kbps CBR, serta WAV 24-bit langsung di memori browser. Tidak ada file yang dikirim ke server.",
        primaryCta: "Buka studio",
        secondaryCta: "Lihat aturan",
        tonePlay: "Putar nada uji",
        toneStop: "Hentikan nada",
        toneHint: "Menghasilkan akor referensi A-mayor 440 Hz lokal melalui Web Audio API.",
      },
      capabilities: {
        heading: "Spesifikasi mesin terukur",
        cols: {
          module: "Modul",
          spec: "Keluaran / Standar",
          detail: "Catatan",
        },
        rows: [
          {
            module: "Encoder FLAC",
            spec: "16-bit / 44,1 kHz stereo",
            detail: "Frame RFC 9639, CRC-8/16, MD5 PCM, 0 blok metadata",
          },
          {
            module: "Encoder MP3",
            spec: "320 kbps CBR / 44,1 kHz",
            detail: "Frame stereo, tanpa header ID3v1/v2, tanpa tag Xing VBR",
          },
          {
            module: "Encoder WAV",
            spec: "16 / 24-bit PCM, 32-bit float",
            detail: "RIFF 44,1, 48, dan 96 kHz dengan dither TPDF",
          },
          {
            module: "Mastering & FX",
            spec: "Multiband 3-jalur / WSOLA / Freeverb",
            detail: "De-esser, isolasi/hapus vokal, saturasi tape, chorus, geser pitch",
          },
          {
            module: "Loudness & Nada",
            spec: "ITU-R BS.1770-4 / EBU LRA",
            detail: "LUFS terpadu, True Peak dBTP 4x, deteksi BPM dan tangga nada",
          },
          {
            module: "Reduksi derau",
            spec: "STFT 2048-pt overlap-add",
            detail: "Tangkap profil dari blok senyap, sintesis jendela Hann",
          },
          {
            module: "Runtime & komputasi",
            spec: "Ekspor statis (0 dtk Vercel)",
            detail: "100% DSP PCM lokal; deteksi wilayah opsional via Cloudflare Workers",
          },
        ],
      },
      workspaces: {
        heading: "Empat ruang kerja dalam satu runtime lokal",
        rows: [
          {
            index: "01",
            title: "Studio DAW",
            summary: "Editor waveform dan spektrogram, EQ ISO 10-band, kompresor, limiter puncak, noise gate, mixer multi-track, serta rekam mikrofon.",
            href: "/studio?tab=daw",
          },
          {
            index: "02",
            title: "Batch Pre-Flight",
            summary: "Periksa header MP3/FLAC/WAV untuk sample rate, bitrate, jeda diam di atas 8,0 dtk, sampul tertanam, dan tag Suno sebelum render ulang.",
            href: "/studio?tab=audio",
          },
          {
            index: "03",
            title: "Sampul 3000 x 3000",
            summary: "Periksa resolusi gambar sumber, potong tengah atau bingkai putih 1:1, lalu ekspor JPEG sRGB bersih di bawah 25 MB.",
            href: "/studio?tab=artwork",
          },
          {
            index: "04",
            title: "Aturan & FFmpeg CLI Lokal",
            summary: "Daftar syarat unggah RouteNote beserta perintah SoX fase-linear 28-bit untuk memproses folder besar di komputer.",
            href: "/studio?tab=spec",
          },
        ],
      },
      chain: {
        heading: "Rantai sinyal",
        steps: [
          "01 Input",
          "02 Inspeksi",
          "03 Rak DSP",
          "04 Dither & enkoding",
          "05 Verifikasi 0 tag",
          "06 Simpan lokal",
        ],
      },
      privacy: {
        heading: "Eksekusi lokal dan kode terbuka",
        body: "Buffer audio, rekaman mikrofon, dan piksel sampul tetap berada di memori perangkat ini. Aplikasi dijalankan sebagai file statis dengan 0 detik komputasi server Vercel; deteksi wilayah bahasa memakai browser lokal dan endpoint Cloudflare Worker.",
        headersLabel: "Header HTTP: X-Content-Type-Options nosniff, X-Frame-Options DENY, Permissions-Policy microphone=(self)",
        repoCta: "Lihat kode di GitHub",
      },
    },
  },
};
