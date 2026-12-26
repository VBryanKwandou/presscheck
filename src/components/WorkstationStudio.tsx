"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  Download,
  Loader2,
  Mic,
  Pause,
  Play,
  Plus,
  Redo2,
  Repeat,
  Split,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { detectBpmAndKey, measureAudioStats } from "@/lib/audio-analysis";
import {
  exportStereoMaster,
  MasterExportFormat,
} from "@/lib/audio-renderer";
import { sanitizeTrackBaseName } from "@/lib/filename";
import {
  applyAmplify,
  applyBrickwallLimiter,
  applyChorus,
  applyCompressor,
  applyDeEsser,
  applyDeHumNotch,
  applyDelay,
  applyFade,
  applyGraphicEq,
  applyHighPass,
  applyLowPass,
  applyLufsNormalize,
  applyMultibandCompressor,
  applyNoiseGate,
  applyPan,
  applyPeakNormalize,
  applyPitchShift,
  applyQuickRecipe,
  applyReverb,
  applySpectralNoiseReduction,
  applySpeedChange,
  applyStereoWidth,
  applyTapeSaturation,
  applyTimeStretch,
  applyVocalIsolator,
  autoTrimSilenceEdges,
  captureNoiseProfile,
  clonePcm,
  copySelection,
  cutSelection,
  deClipRepair,
  duplicateSelection,
  FadeCurve,
  generateSignal,
  invertPhase,
  mixTracks,
  NoiseProfile,
  pasteAtCursor,
  QuickRecipeId,
  reverseRegion,
  SignalKind,
  silenceSelection,
  splitAtCursor,
  StereoPcm,
  swapChannels,
  trimSelection,
  truncateSilence,
} from "@/lib/dsp-engine";
import type { Dictionary } from "@/lib/i18n";
import { MeterBridge } from "./MeterBridge";
import { TimelineMarker, WaveformCanvas } from "./WaveformCanvas";
import { EffectsRack } from "./EffectsRack";

interface StudioTrack {
  id: string;
  name: string;
  pcm: StereoPcm;
  originalPcm: StereoPcm;
  markers: TimelineMarker[];
  gainDb: number;
  pan: number;
  offsetSec: number;
  muted: boolean;
  solo: boolean;
}

interface WorkstationStudioProps {
  t: Dictionary;
}

const MAX_FILE_BYTES = 250 * 1024 * 1024;
const MAX_HISTORY = 25;

const RECIPE_ORDER: QuickRecipeId[] = [
  "routenote",
  "streaming",
  "podcast",
  "warm_master",
  "karaoke",
  "vocal_iso",
];

function fmtTimeShort(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function createDemoStems(): StudioTrack[] {
  const sr = 44100;
  const dur = 6;
  const frames = sr * dur;

  const chordL = new Float32Array(frames);
  const chordR = new Float32Array(frames);
  const leadL = new Float32Array(frames);
  const leadR = new Float32Array(frames);
  const chordHz = [220, 277.18, 329.63, 440];
  const melodyHz = [440, 493.88, 554.37, 659.25, 554.37, 440];

  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    const env = t < 0.1 ? t / 0.1 : t > dur - 0.5 ? (dur - t) / 0.5 : 1;
    let cL = 0;
    let cR = 0;
    for (let k = 0; k < chordHz.length; k++) {
      const f = chordHz[k] * (t > 3 ? 1.12246 : 1);
      cL += Math.sin(2 * Math.PI * f * t) * (0.12 / (k + 1));
      cR += Math.sin(2 * Math.PI * f * t + 0.4) * (0.12 / (k + 1));
    }
    chordL[i] = cL * env;
    chordR[i] = cR * env;

    const noteIdx = Math.min(melodyHz.length - 1, Math.floor(t));
    const localT = t - noteIdx;
    const nEnv = Math.exp(-localT * 3.5) * 0.25;
    const m = Math.sin(2 * Math.PI * melodyHz[noteIdx] * t) * nEnv;
    leadL[i] = m * 0.85;
    leadR[i] = m * 0.65;
  }

  const chordPcm: StereoPcm = { left: chordL, right: chordR, sampleRate: sr };
  const leadPcm: StereoPcm = { left: leadL, right: leadR, sampleRate: sr };

  return [
    {
      id: `demo_chords_${Date.now()}`,
      name: "Warm Chords Stem",
      pcm: chordPcm,
      originalPcm: clonePcm(chordPcm),
      markers: [],
      gainDb: -2,
      pan: -0.15,
      offsetSec: 0,
      muted: false,
      solo: false,
    },
    {
      id: `demo_lead_${Date.now()}`,
      name: "Lead Melody Stem",
      pcm: leadPcm,
      originalPcm: clonePcm(leadPcm),
      markers: [],
      gainDb: 0,
      pan: 0.2,
      offsetSec: 0.5,
      muted: false,
      solo: false,
    },
  ];
}

export function WorkstationStudio({ t }: WorkstationStudioProps) {
  const [studioMode, setStudioMode] = useState<"simple" | "pro">("simple");
  const [tracks, setTracks] = useState<StudioTrack[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cursorSec, setCursorSec] = useState(0);
  const [selection, setSelection] = useState<[number, number] | null>(null);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const [historyPast, setHistoryPast] = useState<StudioTrack[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioTrack[][]>([]);
  const [clipboard, setClipboard] = useState<StereoPcm | null>(null);
  const [noiseProfile, setNoiseProfile] = useState<NoiseProfile | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [analyserL, setAnalyserL] = useState<AnalyserNode | null>(null);
  const [analyserR, setAnalyserR] = useState<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const playWallRef = useRef(0);
  const playOffsetRef = useRef(0);
  const playEndRef = useRef(0);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);

  // Export drawer state
  const [showExport, setShowExport] = useState(false);
  const [exportFormat, setExportFormat] = useState<MasterExportFormat>("flac16");
  const [exportRate, setExportRate] = useState(44100);
  const [exportName, setExportName] = useState("studio master");
  const [isExporting, setIsExporting] = useState(false);
  const [exportVerified, setExportVerified] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const savedMode = localStorage.getItem("presscheck_mode");
    if (savedMode === "simple" || savedMode === "pro") {
      setStudioMode(savedMode);
    }
  }, []);

  const changeStudioMode = (next: "simple" | "pro") => {
    setStudioMode(next);
    localStorage.setItem("presscheck_mode", next);
  };

  const activeTrack =
    tracks.find((tr) => tr.id === selectedId) ?? tracks[0] ?? null;

  const displayedPcm = useMemo(() => {
    if (!activeTrack) return null;
    return compareOriginal ? activeTrack.originalPcm : activeTrack.pcm;
  }, [activeTrack, compareOriginal]);

  const activeStats = useMemo(() => {
    if (!displayedPcm) {
      return measureAudioStats(new Float32Array(0), new Float32Array(0), 44100);
    }
    return measureAudioStats(
      displayedPcm.left,
      displayedPcm.right,
      displayedPcm.sampleRate
    );
  }, [displayedPcm]);

  const activeBpmKey = useMemo(() => {
    if (!displayedPcm) {
      return { bpm: null, bpmConfidence: 0, key: null, keyConfidence: 0 };
    }
    return detectBpmAndKey(
      displayedPcm.left,
      displayedPcm.right,
      displayedPcm.sampleRate
    );
  }, [displayedPcm]);

  const stopPlayback = useCallback(() => {
    const sources = activeSourcesRef.current;
    activeSourcesRef.current = [];
    for (const src of sources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped node
      }
    }
    setIsPlaying(false);
  }, []);

  const startPlayback = useCallback(
    async (playSelectionOnly: boolean) => {
      if (!activeTrack || tracks.length === 0) return;
      stopPlayback();

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const masterGain = ctx.createGain();
      const splitter = ctx.createChannelSplitter(2);
      const aL = ctx.createAnalyser();
      const aR = ctx.createAnalyser();
      aL.fftSize = 512;
      aR.fftSize = 512;
      setAnalyserL(aL);
      setAnalyserR(aR);

      masterGain.connect(splitter);
      splitter.connect(aL, 0);
      splitter.connect(aR, 1);
      masterGain.connect(ctx.destination);

      const sources: AudioBufferSourceNode[] = [];
      const activeDur = activeTrack.pcm.left.length / activeTrack.pcm.sampleRate;

      // Single-track original bypass A/B compare
      if (compareOriginal) {
        const pcm = activeTrack.originalPcm;
        const dur = pcm.left.length / pcm.sampleRate;
        const startSec =
          playSelectionOnly && selection
            ? selection[0]
            : Math.min(cursorSec, Math.max(0, dur - 0.02));
        const endSec = playSelectionOnly && selection ? selection[1] : dur;

        const buf = ctx.createBuffer(2, pcm.left.length, pcm.sampleRate);
        buf.copyToChannel(new Float32Array(pcm.left), 0);
        buf.copyToChannel(new Float32Array(pcm.right), 1);

        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(masterGain);

        if (loopEnabled && selection && selection[1] > selection[0]) {
          src.loop = true;
          src.loopStart = Math.min(selection[0], dur);
          src.loopEnd = Math.min(selection[1], dur);
          src.start(0, src.loopStart);
          playOffsetRef.current = src.loopStart;
          playEndRef.current = src.loopEnd;
        } else {
          const span = Math.max(0.02, endSec - startSec);
          src.start(0, startSec, span);
          playOffsetRef.current = startSec;
          playEndRef.current = endSec;
        }
        src.onended = () => {
          if (!src.loop) setIsPlaying(false);
        };
        sources.push(src);
        activeSourcesRef.current = sources;
        playWallRef.current = ctx.currentTime;
        setIsPlaying(true);
        return;
      }

      // Multi-track mix playback respecting Mute / Solo / Gain / Pan / Offset
      const anySolo = tracks.some((tr) => tr.solo);
      const playTracks = tracks.filter((tr) => (anySolo ? tr.solo : !tr.muted));
      if (playTracks.length === 0) return;

      // Selection looping uses a rendered mix slice so multi-track loops never drift
      if (loopEnabled && selection && selection[1] > selection[0]) {
        const sr = activeTrack.pcm.sampleRate;
        const mixed = mixTracks(playTracks, sr);
        const dur = mixed.left.length / sr;
        const loopStart = Math.max(0, Math.min(dur - 0.02, selection[0]));
        const loopEnd = Math.max(loopStart + 0.02, Math.min(dur, selection[1]));
        const buf = ctx.createBuffer(2, mixed.left.length, sr);
        buf.copyToChannel(new Float32Array(mixed.left), 0);
        buf.copyToChannel(new Float32Array(mixed.right), 1);

        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = loopStart;
        src.loopEnd = loopEnd;
        src.connect(masterGain);
        src.start(0, loopStart);

        sources.push(src);
        activeSourcesRef.current = sources;
        playOffsetRef.current = loopStart;
        playEndRef.current = loopEnd;
        playWallRef.current = ctx.currentTime;
        setIsPlaying(true);
        return;
      }

      const maxTimelineDur = playTracks.reduce((max, tr) => {
        const end = tr.offsetSec + tr.pcm.left.length / tr.pcm.sampleRate;
        return Math.max(max, end);
      }, activeDur);

      const startSec =
        playSelectionOnly && selection
          ? selection[0]
          : Math.min(cursorSec, Math.max(0, maxTimelineDur - 0.02));
      const endSec =
        playSelectionOnly && selection ? selection[1] : maxTimelineDur;

      let scheduledCount = 0;
      for (const tr of playTracks) {
        const trDur = tr.pcm.left.length / tr.pcm.sampleRate;
        const trStart = tr.offsetSec;
        const trEnd = tr.offsetSec + trDur;
        if (trEnd <= startSec || trStart >= endSec) continue;

        const delaySec = Math.max(0, trStart - startSec);
        const bufOffset = Math.max(0, startSec - trStart);
        const playDur = Math.max(
          0.01,
          Math.min(trEnd, endSec) - Math.max(trStart, startSec)
        );

        const buf = ctx.createBuffer(2, tr.pcm.left.length, tr.pcm.sampleRate);
        buf.copyToChannel(new Float32Array(tr.pcm.left), 0);
        buf.copyToChannel(new Float32Array(tr.pcm.right), 1);

        const src = ctx.createBufferSource();
        src.buffer = buf;

        const gainNode = ctx.createGain();
        gainNode.gain.value = Math.pow(10, tr.gainDb / 20);

        const panNode = ctx.createStereoPanner();
        panNode.pan.value = Math.max(-1, Math.min(1, tr.pan));

        src.connect(gainNode);
        gainNode.connect(panNode);
        panNode.connect(masterGain);

        src.start(ctx.currentTime + delaySec, bufOffset, playDur);
        sources.push(src);
        scheduledCount += 1;
      }

      if (scheduledCount === 0) return;

      activeSourcesRef.current = sources;
      playOffsetRef.current = startSec;
      playEndRef.current = endSec;
      playWallRef.current = ctx.currentTime;
      setIsPlaying(true);
    },
    [
      activeTrack,
      tracks,
      cursorSec,
      selection,
      loopEnabled,
      compareOriginal,
      stopPlayback,
    ]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = () => {
      if (audioCtxRef.current) {
        let elapsed =
          playOffsetRef.current +
          (audioCtxRef.current.currentTime - playWallRef.current);
        if (loopEnabled && selection && selection[1] > selection[0]) {
          const span = selection[1] - selection[0];
          elapsed = selection[0] + ((elapsed - selection[0]) % span);
        } else if (elapsed >= playEndRef.current) {
          setCursorSec(0);
          stopPlayback();
          return;
        }
        setCursorSec(elapsed);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, loopEnabled, selection, stopPlayback]);

  // History helpers
  const snapshotTracks = (list: StudioTrack[]): StudioTrack[] =>
    list.map((tr) => ({
      ...tr,
      pcm: clonePcm(tr.pcm),
      originalPcm: clonePcm(tr.originalPcm),
      markers: tr.markers.map((m) => ({ ...m })),
    }));

  const pushHistory = useCallback((current: StudioTrack[]) => {
    setHistoryPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snapshotTracks(current)]);
    setHistoryFuture([]);
  }, []);

  const mutateActive = (
    fn: (pcm: StereoPcm) => StereoPcm,
    clearSel = false,
    note?: string
  ) => {
    if (!activeTrack) return;
    stopPlayback();
    setCompareOriginal(false);
    setErrorMsg(null);
    setStatusMsg(note ?? null);
    pushHistory(tracks);
    setTracks((prev) =>
      prev.map((tr) =>
        tr.id === activeTrack.id ? { ...tr, pcm: fn(tr.pcm) } : tr
      )
    );
    if (clearSel) setSelection(null);
  };

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    stopPlayback();
    const prev = historyPast[historyPast.length - 1];
    setHistoryFuture((f) => [snapshotTracks(tracks), ...f]);
    setHistoryPast((p) => p.slice(0, -1));
    setTracks(prev);
  }, [historyPast, tracks, stopPlayback]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    stopPlayback();
    const next = historyFuture[0];
    setHistoryPast((p) => [...p, snapshotTracks(tracks)]);
    setHistoryFuture((f) => f.slice(1));
    setTracks(next);
  }, [historyFuture, tracks, stopPlayback]);

  const handleAddMarker = useCallback(() => {
    if (!activeTrack) return;
    const sec = Math.max(
      0,
      Math.min(activeTrack.pcm.left.length / activeTrack.pcm.sampleRate, cursorSec)
    );
    setTracks((prev) =>
      prev.map((tr) => {
        if (tr.id !== activeTrack.id) return tr;
        const nextIdx = tr.markers.length + 1;
        return {
          ...tr,
          markers: [
            ...tr.markers,
            { id: `mk_${Date.now()}_${nextIdx}`, sec, label: `M${nextIdx}` },
          ],
        };
      })
    );
  }, [activeTrack, cursorSec]);

  const handleSplitAtCursor = useCallback(() => {
    if (!activeTrack) return;
    const sr = activeTrack.pcm.sampleRate;
    const dur = activeTrack.pcm.left.length / sr;
    const targetSec = cursorSec > 0.05 && cursorSec < dur - 0.05 ? cursorSec : dur / 2;
    const splitSample = Math.floor(targetSec * sr);
    if (splitSample <= 1 || splitSample >= activeTrack.pcm.left.length - 1) return;

    stopPlayback();
    pushHistory(tracks);
    const [partA, partB] = splitAtCursor(activeTrack.pcm, splitSample);
    const idB = `trk_split_${Date.now()}`;
    setTracks((prev) => {
      const idx = prev.findIndex((tr) => tr.id === activeTrack.id);
      if (idx === -1) return prev;
      const trackA: StudioTrack = {
        ...activeTrack,
        pcm: partA,
      };
      const trackB: StudioTrack = {
        id: idB,
        name: `${activeTrack.name} (2)`,
        pcm: partB,
        originalPcm: clonePcm(partB),
        markers: [],
        gainDb: activeTrack.gainDb,
        pan: activeTrack.pan,
        offsetSec: Number((activeTrack.offsetSec + splitSample / sr).toFixed(2)),
        muted: false,
        solo: false,
      };
      const next = prev.slice();
      next.splice(idx, 1, trackA, trackB);
      return next;
    });
    setSelectedId(idB);
    setSelection(null);
    setCursorSec(0);
    setStatusMsg(`Split at ${targetSec.toFixed(2)} s.`);
  }, [activeTrack, cursorSec, tracks, stopPlayback, pushHistory]);

  const selSamples = useCallback((): [number, number] | undefined => {
    if (!activeTrack || !selection || selection[1] <= selection[0]) return undefined;
    const sr = activeTrack.pcm.sampleRate;
    return [Math.floor(selection[0] * sr), Math.floor(selection[1] * sr)];
  }, [activeTrack, selection]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA")
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (e.code === "Space") {
        e.preventDefault();
        if (isPlaying) stopPlayback();
        else startPlayback(false).catch(() => {});
      } else if (key === "l") {
        setLoopEnabled((v) => !v);
      } else if (key === "b" && activeTrack) {
        setCompareOriginal((v) => !v);
      } else if (key === "m" && activeTrack) {
        handleAddMarker();
      } else if (e.key === "Home") {
        setCursorSec(0);
      } else if ((e.ctrlKey || e.metaKey) && key === "i" && activeTrack) {
        e.preventDefault();
        handleSplitAtCursor();
      } else if ((e.ctrlKey || e.metaKey) && key === "a" && activeTrack) {
        e.preventDefault();
        setSelection([0, activeTrack.pcm.left.length / activeTrack.pcm.sampleRate]);
      } else if ((e.ctrlKey || e.metaKey) && key === "c" && activeTrack) {
        const r = selSamples();
        if (r) {
          e.preventDefault();
          setClipboard(copySelection(activeTrack.pcm, r[0], r[1]));
          setStatusMsg("Selection copied.");
        }
      } else if ((e.ctrlKey || e.metaKey) && key === "x" && activeTrack) {
        const r = selSamples();
        if (r) {
          e.preventDefault();
          const res = cutSelection(activeTrack.pcm, r[0], r[1]);
          setClipboard(res.clipboard);
          pushHistory(tracks);
          setTracks((prev) =>
            prev.map((tr) =>
              tr.id === activeTrack.id ? { ...tr, pcm: res.pcm } : tr
            )
          );
          setSelection(null);
        }
      } else if ((e.ctrlKey || e.metaKey) && key === "v" && activeTrack && clipboard) {
        e.preventDefault();
        const cursorSample = Math.floor(cursorSec * activeTrack.pcm.sampleRate);
        pushHistory(tracks);
        setTracks((prev) =>
          prev.map((tr) =>
            tr.id === activeTrack.id
              ? { ...tr, pcm: pasteAtCursor(tr.pcm, clipboard, cursorSample) }
              : tr
          )
        );
      } else if ((e.ctrlKey || e.metaKey) && key === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && key === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    isPlaying,
    activeTrack,
    clipboard,
    cursorSec,
    tracks,
    stopPlayback,
    startPlayback,
    handleUndo,
    handleRedo,
    handleAddMarker,
    handleSplitAtCursor,
    selSamples,
    pushHistory,
  ]);

  useEffect(() => {
    return () => {
      stopPlayback();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopPlayback]);

  const importFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setErrorMsg(null);
    const ctx = new AudioContext();
    try {
      const added: StudioTrack[] = [];
      for (const file of files) {
        if (file.size > MAX_FILE_BYTES) {
          setErrorMsg(t.daw.errors.fileTooLarge);
          continue;
        }
        try {
          const buf = await file.arrayBuffer();
          const decoded = await ctx.decodeAudioData(buf);
          const left = new Float32Array(decoded.getChannelData(0));
          const right =
            decoded.numberOfChannels > 1
              ? new Float32Array(decoded.getChannelData(1))
              : new Float32Array(left);
          const pcm: StereoPcm = { left, right, sampleRate: decoded.sampleRate };
          added.push({
            id: `trk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name.replace(/\.[^.]+$/, ""),
            pcm,
            originalPcm: clonePcm(pcm),
            markers: [],
            gainDb: 0,
            pan: 0,
            offsetSec: 0,
            muted: false,
            solo: false,
          });
        } catch {
          setErrorMsg(t.daw.errors.decodeFailed);
        }
      }
      if (added.length > 0) {
        pushHistory(tracks);
        setTracks((prev) => [...prev, ...added]);
        if (!selectedId) setSelectedId(added[0].id);
        setExportName(added[0].name);
      }
    } finally {
      ctx.close().catch(() => {});
    }
  };

  const toggleRecording = async () => {
    setErrorMsg(null);
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setErrorMsg(t.daw.errors.micUnsupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(recChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const recFile = new File([blob], `mic_take_${Date.now()}.webm`, { type: blob.type });
        await importFiles([recFile]);
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      setErrorMsg(t.daw.errors.micDenied);
    }
  };

  const handleMixDown = () => {
    if (tracks.length === 0) return;
    stopPlayback();
    pushHistory(tracks);
    const mixed = mixTracks(tracks, activeTrack?.pcm.sampleRate || 44100);
    const id = `mix_${Date.now()}`;
    setTracks((prev) => [
      ...prev,
      {
        id,
        name: "Mixdown Master",
        pcm: mixed,
        originalPcm: clonePcm(mixed),
        markers: [],
        gainDb: 0,
        pan: 0,
        offsetSec: 0,
        muted: false,
        solo: false,
      },
    ]);
    setSelectedId(id);
    setSelection(null);
    setCursorSec(0);
    setStatusMsg("Mixdown track created.");
  };

  const handleExport = async () => {
    if (tracks.length === 0) return;
    setIsExporting(true);
    setExportVerified(null);
    setErrorMsg(null);
    try {
      const sourcePcm =
        tracks.length > 1 ? mixTracks(tracks, exportRate) : activeTrack!.pcm;
      const cleanBase = sanitizeTrackBaseName(exportName || "studio_master");
      const result = await exportStereoMaster(
        sourcePcm,
        cleanBase,
        exportFormat,
        exportRate
      );
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setExportVerified(
        `${result.filename} (${(result.blob.size / (1024 * 1024)).toFixed(2)} MB) - ${
          result.verified.allPassed ? "RouteNote pass" : "Saved"
        }`
      );
    } catch {
      setErrorMsg("Export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleQuickRecipe = (id: QuickRecipeId) => {
    mutateActive(
      (pcm) => applyQuickRecipe(pcm, id),
      true,
      `${t.daw.recipes[id].label} applied.`
    );
  };

  return (
    <div
      className={`space-y-4 ${isDragOver ? "rounded-[var(--radius-panel)] ring-2 ring-[var(--accent)]" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const files = Array.from(e.dataTransfer.files);
        importFiles(files).catch(() => {});
      }}
    >
      {/* Header + Simple / Pro Mode Switch */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
            {t.daw.heading}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--ink-muted)]">
            {t.daw.lead}
          </p>
        </div>
        <div
          role="group"
          aria-label="Workspace mode"
          className="inline-flex rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--well)] p-0.5"
        >
          <button
            type="button"
            onClick={() => changeStudioMode("simple")}
            className={`focus-ring min-h-[38px] rounded-[var(--radius-control)] px-3 text-xs font-medium ${
              studioMode === "simple"
                ? "bg-[var(--surface)] text-[var(--ink)]"
                : "text-[var(--ink-muted)]"
            }`}
          >
            {t.daw.modeSimple}
          </button>
          <button
            type="button"
            onClick={() => changeStudioMode("pro")}
            className={`focus-ring min-h-[38px] rounded-[var(--radius-control)] px-3 text-xs font-medium ${
              studioMode === "pro"
                ? "bg-[var(--surface)] text-[var(--ink)]"
                : "text-[var(--ink-muted)]"
            }`}
          >
            {t.daw.modePro}
          </button>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".mp3,.wav,.flac,.m4a,.aac,.ogg,.webm,audio/*"
        className="hidden"
        onChange={(e) => {
          importFiles(Array.from(e.target.files || [])).catch(() => {});
          e.target.value = "";
        }}
      />

      {/* Focused Minimalist Beginner Welcome State */}
      {tracks.length === 0 ? (
        <section className="rounded-[var(--radius-panel)] border border-dashed border-[var(--border)] bg-[var(--surface)] p-8">
          <div className="mx-auto max-w-xl space-y-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--radius-inner)] bg-[var(--well)] text-[var(--ink)]">
              <Upload size={22} />
            </div>
            <p className="text-sm text-[var(--ink)]">{t.daw.dropHint}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="focus-ring interactive-control inline-flex min-h-[46px] items-center gap-2 rounded-[var(--radius-inner)] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)]"
              >
                <Plus size={16} />
                <span>{t.daw.addTrack}</span>
              </button>
              <button
                type="button"
                onClick={toggleRecording}
                className="focus-ring interactive-control inline-flex min-h-[46px] items-center gap-2 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--ink)]"
              >
                <Mic size={16} />
                <span>{isRecording ? t.daw.stopRecord : t.daw.record}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const demo = createDemoStems();
                  setTracks(demo);
                  setSelectedId(demo[0].id);
                  setExportName(demo[0].name);
                  setSelection(null);
                  setCursorSec(0);
                  setHistoryPast([]);
                  setHistoryFuture([]);
                  setStatusMsg(null);
                  setErrorMsg(null);
                }}
                className="focus-ring interactive-control min-h-[46px] rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--ink)]"
              >
                {t.daw.loadDemo}
              </button>
            </div>
            <ol className="grid grid-cols-1 gap-2 border-t border-[var(--border)] pt-5 text-left text-xs text-[var(--ink-muted)] sm:grid-cols-3">
              <li>{t.daw.emptyStep1}</li>
              <li>{t.daw.emptyStep2}</li>
              <li>{t.daw.emptyStep3}</li>
            </ol>
            {errorMsg && (
              <div role="alert" className="inline-flex items-center gap-2 rounded-[var(--radius-inner)] border border-[var(--fail)] px-3 py-2 text-xs text-[var(--fail)]">
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Compact Transport Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => (isPlaying ? stopPlayback() : startPlayback(false).catch(() => {}))}
                className="focus-ring interactive-control inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--ink)] px-3 text-xs font-medium text-[var(--bg)]"
              >
                {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                <span>{isPlaying ? t.daw.pause : t.daw.play}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopPlayback();
                  setCursorSec(0);
                }}
                aria-label={t.daw.stop}
                className="focus-ring inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
              >
                <Square size={14} />
              </button>
              <button
                type="button"
                onClick={() => setLoopEnabled((v) => !v)}
                className={`focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 text-xs font-medium ${
                  loopEnabled
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                }`}
              >
                <Repeat size={14} />
                <span>{t.daw.loop}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopPlayback();
                  setCompareOriginal((v) => !v);
                }}
                className={`focus-ring min-h-[42px] rounded-[var(--radius-control)] border px-2.5 text-xs font-medium ${
                  compareOriginal
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                }`}
              >
                {compareOriginal ? t.daw.compareOriginal : t.daw.compareEdited}
              </button>
              {studioMode === "pro" && (
                <>
                  <button
                    type="button"
                    disabled={!selection}
                    onClick={() => startPlayback(true).catch(() => {})}
                    className="focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--ink)] disabled:opacity-40"
                  >
                    <Play size={13} />
                    <span>{t.daw.playSel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddMarker}
                    className="focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--ink)]"
                  >
                    <BookmarkPlus size={14} />
                    <span>{t.daw.addMarker}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={toggleRecording}
                className={`focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 text-xs font-medium ${
                  isRecording
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                }`}
              >
                <Mic size={14} />
                <span>{isRecording ? t.daw.stopRecord : t.daw.record}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={historyPast.length === 0}
                onClick={handleUndo}
                aria-label={t.daw.undo}
                className="focus-ring inline-flex min-h-[42px] items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--ink)] disabled:opacity-40"
              >
                <Undo2 size={14} />
                <span className="font-mono-tabular">{historyPast.length}</span>
              </button>
              <button
                type="button"
                disabled={historyFuture.length === 0}
                onClick={handleRedo}
                aria-label={t.daw.redo}
                className="focus-ring inline-flex min-h-[42px] items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--ink)] disabled:opacity-40"
              >
                <Redo2 size={14} />
                <span className="font-mono-tabular">{historyFuture.length}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--ink)]"
              >
                <Plus size={14} />
                <span>{t.daw.addTrack}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowExport((v) => !v)}
                className="focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-3 text-xs font-medium text-[var(--accent-ink)]"
              >
                <Download size={14} />
                <span>{t.daw.exportMaster}</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="flex items-center gap-2 rounded-[var(--radius-inner)] border border-[var(--fail)] px-3 py-2 text-xs text-[var(--fail)]">
              <AlertCircle size={14} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--pass)]">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 size={14} className="shrink-0" />
                <span>{statusMsg}</span>
              </span>
              <button
                type="button"
                aria-label={t.daw.labels.close}
                onClick={() => setStatusMsg(null)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {/* Export Drawer */}
          {showExport && (
            <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
                  <span>{t.daw.labels.exportName}</span>
                  <input
                    type="text"
                    value={exportName}
                    onChange={(e) => setExportName(e.target.value)}
                    className="font-mono-tabular min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
                  <span>{t.daw.labels.exportFormat}</span>
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as MasterExportFormat)}
                    className="min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]"
                  >
                    <option value="flac16">FLAC 16-bit (RouteNote)</option>
                    <option value="mp3320">MP3 320 kbps CBR (RouteNote)</option>
                    <option value="wav16">WAV 16-bit PCM</option>
                    <option value="wav24">WAV 24-bit PCM</option>
                    <option value="wav32">WAV 32-bit Float</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
                  <span>{t.daw.labels.exportRate}</span>
                  <select
                    value={exportFormat === "flac16" || exportFormat === "mp3320" ? 44100 : exportRate}
                    disabled={exportFormat === "flac16" || exportFormat === "mp3320"}
                    onChange={(e) => setExportRate(Number(e.target.value))}
                    className="font-mono-tabular min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)] disabled:opacity-60"
                  >
                    <option value={44100}>44100 Hz</option>
                    <option value={48000}>48000 Hz</option>
                    <option value={96000}>96000 Hz</option>
                  </select>
                </label>
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handleExport}
                    className="focus-ring inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--ink)] px-3 text-xs font-medium text-[var(--bg)] disabled:opacity-50"
                  >
                    {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                    <span>{t.daw.labels.download}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowExport(false)}
                    className="focus-ring min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)]"
                  >
                    {t.daw.labels.close}
                  </button>
                </div>
              </div>
              {exportVerified && (
                <p className="font-mono-tabular mt-3 text-xs text-[var(--pass)]">
                  {exportVerified}
                </p>
              )}
            </div>
          )}

          {/* Waveform / Spectrogram Canvas */}
          <WaveformCanvas
            t={t}
            pcm={displayedPcm}
            cursorSec={cursorSec}
            selection={selection}
            loopEnabled={loopEnabled}
            markers={activeTrack?.markers ?? []}
            compact={studioMode === "simple"}
            onCursorChange={setCursorSec}
            onSelectionChange={setSelection}
          />

          {/* SIMPLE MODE: Calm 1-click mastering + essential quick actions */}
          {studioMode === "simple" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
                  <span className="font-sans font-medium text-[var(--ink)]">
                    {activeTrack?.name}
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    LUFS:{" "}
                    <strong className="text-[var(--ink)]">
                      {activeStats.lufs <= -100 ? "-inf" : activeStats.lufs.toFixed(1)}
                    </strong>
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {t.daw.truePeakLabel}:{" "}
                    <strong className="text-[var(--ink)]">
                      {activeStats.truePeakDb <= -100
                        ? "-inf"
                        : `${activeStats.truePeakDb.toFixed(1)} dBTP`}
                    </strong>
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {t.daw.bpmLabel}:{" "}
                    <strong className="text-[var(--ink)]">
                      {activeBpmKey.bpm ? activeBpmKey.bpm : "n/a"}
                    </strong>
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {t.daw.keyLabel}:{" "}
                    <strong className="text-[var(--ink)]">
                      {activeBpmKey.key ? activeBpmKey.key : "n/a"}
                    </strong>
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {fmtTimeShort(activeStats.durationSec)}
                  </span>
                </div>
                {tracks.length > 1 && (
                  <select
                    aria-label={t.daw.tracksTitle}
                    value={activeTrack?.id ?? ""}
                    onChange={(e) => {
                      stopPlayback();
                      setSelectedId(e.target.value);
                      setSelection(null);
                      setCursorSec(0);
                    }}
                    className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs text-[var(--ink)]"
                  >
                    {tracks.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="mb-3 text-sm font-semibold text-[var(--ink)]">
                  {t.daw.tabs.quick}
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {RECIPE_ORDER.map((id) => {
                    const info = t.daw.recipes[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleQuickRecipe(id)}
                        className="focus-ring interactive-control flex flex-col items-start gap-1 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] p-3 text-left hover:border-[var(--ink)]"
                      >
                        <span className="text-xs font-semibold text-[var(--ink)]">
                          {info.label}
                        </span>
                        <span className="text-xs text-[var(--ink-muted)]">
                          {info.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!selection}
                      onClick={() => {
                        const r = selSamples();
                        if (r) mutateActive((pcm) => trimSelection(pcm, r[0], r[1]), true);
                      }}
                      className="focus-ring min-h-[38px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)] disabled:opacity-40"
                    >
                      {t.daw.actions.trim}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        mutateActive((pcm) => autoTrimSilenceEdges(pcm), true, t.daw.quickTrimSilence)
                      }
                      className="focus-ring min-h-[38px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)]"
                    >
                      {t.daw.quickTrimSilence}
                    </button>
                    <button
                      type="button"
                      onClick={handleSplitAtCursor}
                      className="focus-ring min-h-[38px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)]"
                    >
                      {t.daw.splitTrack}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const r = selSamples();
                        mutateActive((pcm) => applyFade(pcm, "out", "cosine", r?.[0], r?.[1]));
                      }}
                      className="focus-ring min-h-[38px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)]"
                    >
                      {t.daw.actions.fadeOut}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => changeStudioMode("pro")}
                    className="focus-ring min-h-[38px] rounded-[var(--radius-control)] border border-[var(--ink)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)]"
                  >
                    {t.daw.switchToPro}
                  </button>
                </div>
              </section>
            </div>
          ) : (
            /* PRO MODE: Full Meter Bridge, Markers, Multi-Track Mixer & 7-Tab DSP Rack */
            <>
              <MeterBridge
                t={t}
                stats={activeStats}
                bpmKey={activeBpmKey}
                sampleRate={displayedPcm?.sampleRate ?? 44100}
                isPlaying={isPlaying}
                analyserL={analyserL}
                analyserR={analyserR}
              />

              {activeTrack && activeTrack.markers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs">
                  <span className="font-medium text-[var(--ink-muted)]">
                    {t.daw.markersTitle}:
                  </span>
                  {activeTrack.markers.map((mk) => (
                    <button
                      key={mk.id}
                      type="button"
                      onClick={() => setCursorSec(mk.sec)}
                      className="font-mono-tabular focus-ring rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[var(--ink)] hover:border-[var(--accent)]"
                    >
                      {mk.label} ({mk.sec.toFixed(1)}s)
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setTracks((prev) =>
                        prev.map((tr) =>
                          tr.id === activeTrack.id ? { ...tr, markers: [] } : tr
                        )
                      )
                    }
                    className="focus-ring ml-auto text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
                  >
                    {t.daw.clearMarkers}
                  </button>
                </div>
              )}

              {/* Multi-Track Mixer Lane List */}
              <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
                  <h2 className="text-sm font-semibold text-[var(--ink)]">
                    {t.daw.tracksTitle} ({tracks.length})
                  </h2>
                  {tracks.length > 1 && (
                    <button
                      type="button"
                      onClick={handleMixDown}
                      className="focus-ring min-h-[36px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)]"
                    >
                      {t.daw.mixRender}
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-[var(--border)]">
                  {tracks.map((tr) => {
                    const selected = activeTrack?.id === tr.id;
                    return (
                      <li
                        key={tr.id}
                        onClick={() => {
                          stopPlayback();
                          setSelectedId(tr.id);
                          setSelection(null);
                          setCursorSec(0);
                        }}
                        className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                          selected ? "bg-[var(--well)]" : "bg-transparent"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[var(--ink)]">
                            {tr.name}
                          </p>
                          <p className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                            {(tr.pcm.left.length / tr.pcm.sampleRate).toFixed(2)} s -{" "}
                            {(tr.pcm.sampleRate / 1000).toFixed(1)} kHz
                          </p>
                        </div>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex flex-wrap items-center gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setTracks((prev) =>
                                prev.map((x) =>
                                  x.id === tr.id ? { ...x, muted: !x.muted } : x
                                )
                              )
                            }
                            aria-label={t.daw.mute}
                            className={`focus-ring inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[var(--radius-control)] border font-semibold ${
                              tr.muted
                                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                                : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                            }`}
                          >
                            {tr.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTracks((prev) =>
                                prev.map((x) =>
                                  x.id === tr.id ? { ...x, solo: !x.solo } : x
                                )
                              )
                            }
                            className={`focus-ring min-h-[36px] min-w-[36px] rounded-[var(--radius-control)] border font-semibold ${
                              tr.solo
                                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                                : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                            }`}
                          >
                            {t.daw.solo}
                          </button>
                          <button
                            type="button"
                            aria-label={t.daw.splitTrack}
                            onClick={() => {
                              setSelectedId(tr.id);
                              handleSplitAtCursor();
                            }}
                            className="focus-ring inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                          >
                            <Split size={13} />
                          </button>
                          <label className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                            <span>{t.daw.gain}</span>
                            <input
                              type="range"
                              min="-24"
                              max="12"
                              step="0.5"
                              value={tr.gainDb}
                              onChange={(e) =>
                                setTracks((prev) =>
                                  prev.map((x) =>
                                    x.id === tr.id
                                      ? { ...x, gainDb: Number(e.target.value) }
                                      : x
                                  )
                                )
                              }
                              className="w-20 accent-[var(--accent)]"
                            />
                            <span className="font-mono-tabular w-11 text-right text-[var(--ink)]">
                              {tr.gainDb > 0 ? `+${tr.gainDb}` : tr.gainDb}
                            </span>
                          </label>
                          <label className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                            <span>{t.daw.pan}</span>
                            <input
                              type="range"
                              min="-1"
                              max="1"
                              step="0.05"
                              value={tr.pan}
                              onChange={(e) =>
                                setTracks((prev) =>
                                  prev.map((x) =>
                                    x.id === tr.id
                                      ? { ...x, pan: Number(e.target.value) }
                                      : x
                                  )
                                )
                              }
                              className="w-16 accent-[var(--accent)]"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[var(--ink-muted)]">
                            <span>{t.daw.offset}</span>
                            <input
                              type="number"
                              min={0}
                              max={300}
                              step={0.1}
                              value={tr.offsetSec}
                              onChange={(e) =>
                                setTracks((prev) =>
                                  prev.map((x) =>
                                    x.id === tr.id
                                      ? {
                                          ...x,
                                          offsetSec: Math.max(
                                            0,
                                            Number(e.target.value) || 0
                                          ),
                                        }
                                      : x
                                  )
                                )
                              }
                              className="font-mono-tabular w-14 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-[var(--ink)]"
                            />
                          </label>
                          <button
                            type="button"
                            aria-label={t.daw.remove}
                            onClick={() => {
                              stopPlayback();
                              pushHistory(tracks);
                              setTracks((prev) => prev.filter((x) => x.id !== tr.id));
                              if (selectedId === tr.id) setSelectedId(null);
                            }}
                            className="focus-ring inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Full 7-Tab DSP Rack */}
              <EffectsRack
                t={t}
                hasTrack={Boolean(activeTrack)}
                hasSelection={Boolean(selection && selection[1] > selection[0])}
                hasClipboard={Boolean(clipboard && clipboard.left.length > 0)}
                hasNoiseProfile={Boolean(noiseProfile)}
                onQuickRecipe={handleQuickRecipe}
                onTrim={() => {
                  const r = selSamples();
                  if (r) mutateActive((pcm) => trimSelection(pcm, r[0], r[1]), true);
                }}
                onCut={() => {
                  const r = selSamples();
                  if (!r || !activeTrack) return;
                  const res = cutSelection(activeTrack.pcm, r[0], r[1]);
                  setClipboard(res.clipboard);
                  mutateActive(() => res.pcm, true);
                }}
                onCopy={() => {
                  const r = selSamples();
                  if (r && activeTrack) {
                    setClipboard(copySelection(activeTrack.pcm, r[0], r[1]));
                    setStatusMsg("Selection copied to clipboard.");
                  }
                }}
                onPaste={() => {
                  if (!clipboard || !activeTrack) return;
                  const cursorSample = Math.floor(cursorSec * activeTrack.pcm.sampleRate);
                  mutateActive((pcm) => pasteAtCursor(pcm, clipboard, cursorSample));
                }}
                onDuplicate={() => {
                  const r = selSamples();
                  if (r) mutateActive((pcm) => duplicateSelection(pcm, r[0], r[1]));
                }}
                onSplitAtCursor={handleSplitAtCursor}
                onAutoTrimSilence={() =>
                  mutateActive((pcm) => autoTrimSilenceEdges(pcm), true, t.daw.quickTrimSilence)
                }
                onSilence={() => {
                  const r = selSamples();
                  mutateActive((pcm) => silenceSelection(pcm, r?.[0], r?.[1]));
                }}
                onFade={(dir: "in" | "out", curve: FadeCurve) => {
                  const r = selSamples();
                  mutateActive((pcm) => applyFade(pcm, dir, curve, r?.[0], r?.[1]));
                }}
                onReverse={() => {
                  const r = selSamples();
                  mutateActive((pcm) => reverseRegion(pcm, r?.[0], r?.[1]));
                }}
                onInvert={() => {
                  const r = selSamples();
                  mutateActive((pcm) => invertPhase(pcm, r?.[0], r?.[1]));
                }}
                onDeClip={() => mutateActive((pcm) => deClipRepair(pcm))}
                onTruncateSilence={() => mutateActive((pcm) => truncateSilence(pcm))}
                onApplyEq={(gains) => mutateActive((pcm) => applyGraphicEq(pcm, gains))}
                onApplyHpf={(hz) => mutateActive((pcm) => applyHighPass(pcm, hz))}
                onApplyLpf={(hz) => mutateActive((pcm) => applyLowPass(pcm, hz))}
                onApplyDeHum={(hz) => mutateActive((pcm) => applyDeHumNotch(pcm, hz))}
                onApplyDeEss={(params) =>
                  mutateActive((pcm) => applyDeEsser(pcm, params), false, "De-esser applied.")
                }
                onApplyAmplify={(db) => {
                  const r = selSamples();
                  mutateActive((pcm) => applyAmplify(pcm, db, r?.[0], r?.[1]));
                }}
                onApplyPeakNorm={(db, dc) =>
                  mutateActive((pcm) => applyPeakNormalize(pcm, db, dc))
                }
                onApplyLufsNorm={(lufs) =>
                  mutateActive((pcm) => applyLufsNormalize(pcm, lufs))
                }
                onApplyCompressor={(params) =>
                  mutateActive((pcm) => applyCompressor(pcm, params))
                }
                onApplyMultiband={(params) =>
                  mutateActive(
                    (pcm) => applyMultibandCompressor(pcm, params),
                    false,
                    "Multiband compressor applied."
                  )
                }
                onApplyLimiter={(ceil) =>
                  mutateActive((pcm) => applyBrickwallLimiter(pcm, ceil))
                }
                onApplyGate={(params) =>
                  mutateActive((pcm) => applyNoiseGate(pcm, params))
                }
                onCaptureNoise={() => {
                  const r = selSamples();
                  if (!r || !activeTrack) return null;
                  const prof = captureNoiseProfile(activeTrack.pcm, r[0], r[1]);
                  setNoiseProfile(prof);
                  setStatusMsg(t.daw.labels.noiseReady);
                  return prof;
                }}
                onApplyNoise={(strength) => {
                  if (!noiseProfile) return;
                  mutateActive((pcm) =>
                    applySpectralNoiseReduction(pcm, noiseProfile, strength)
                  );
                }}
                onVocalRemove={() =>
                  mutateActive(
                    (pcm) => applyVocalIsolator(pcm, "remove"),
                    false,
                    "Vocal remover applied."
                  )
                }
                onVocalIsolate={() =>
                  mutateActive(
                    (pcm) => applyVocalIsolator(pcm, "isolate"),
                    false,
                    "Vocal isolator applied."
                  )
                }
                onApplyReverb={(params) =>
                  mutateActive((pcm) => applyReverb(pcm, params), false, "Reverb applied.")
                }
                onApplyDelay={(params) =>
                  mutateActive((pcm) => applyDelay(pcm, params), false, "Delay applied.")
                }
                onApplySaturation={(params) =>
                  mutateActive(
                    (pcm) => applyTapeSaturation(pcm, params),
                    false,
                    "Tape saturation applied."
                  )
                }
                onApplyChorus={(params) =>
                  mutateActive((pcm) => applyChorus(pcm, params), false, "Chorus applied.")
                }
                onApplyPitch={(st) =>
                  mutateActive((pcm) => applyPitchShift(pcm, st), false, `Pitch shifted ${st} st.`)
                }
                onApplyTimeStretch={(factor) =>
                  mutateActive(
                    (pcm) => applyTimeStretch(pcm, factor),
                    true,
                    `Tempo stretched ${factor.toFixed(2)}x.`
                  )
                }
                onApplyWidth={(pct) =>
                  mutateActive((pcm) => applyStereoWidth(pcm, pct))
                }
                onApplyPan={(pan) => mutateActive((pcm) => applyPan(pcm, pan))}
                onSwapChannels={() => mutateActive((pcm) => swapChannels(pcm))}
                onApplySpeed={(factor) =>
                  mutateActive((pcm) => applySpeedChange(pcm, factor), true)
                }
                onGenerateTrack={(opts: {
                  kind: SignalKind;
                  durationSec: number;
                  freqHz: number;
                  amplitudeDb: number;
                }) => {
                  pushHistory(tracks);
                  const pcm = generateSignal(opts.kind, {
                    durationSec: opts.durationSec,
                    freqHz: opts.freqHz,
                    amplitudeDb: opts.amplitudeDb,
                    sampleRate: 44100,
                  });
                  const id = `gen_${Date.now()}`;
                  setTracks((prev) => [
                    ...prev,
                    {
                      id,
                      name: `Generated ${opts.kind}`,
                      pcm,
                      originalPcm: clonePcm(pcm),
                      markers: [],
                      gainDb: 0,
                      pan: 0,
                      offsetSec: 0,
                      muted: false,
                      solo: false,
                    },
                  ]);
                  setSelectedId(id);
                  setSelection(null);
                }}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
