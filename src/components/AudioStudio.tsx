"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileAudio,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { Dictionary } from "@/lib/i18n";
import {
  analyzePcmSignal,
  AuditReport,
  evaluateRouteNoteAudit,
  inspectBinaryAudio,
} from "@/lib/audio-inspector";
import { deduplicateBaseName, sanitizeTrackBaseName } from "@/lib/filename";
import {
  OutputTarget,
  renderCleanMaster,
  RenderedOutputs,
} from "@/lib/audio-renderer";
import { createFailingSampleFile } from "@/lib/sample-generator";
import { AcousticDeck } from "./AcousticDeck";

interface AudioStudioProps {
  t: Dictionary;
}

interface TrackItem {
  id: string;
  file: File;
  cleanBaseName: string;
  status: "queued" | "rendering" | "ready" | "error";
  errorMessage?: string;
  sourceBuffer: AudioBuffer | null;
  sourceAudit: AuditReport | null;
  outputs: RenderedOutputs | null;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function AudioStudio({ t }: AudioStudioProps) {
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [target, setTarget] = useState<OutputTarget>("both");
  const [trimExcessSilence, setTrimExcessSilence] = useState(true);
  const [peakProtect, setPeakProtect] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const playStartWallRef = useRef(0);
  const playOffsetRef = useRef(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedTrack =
    tracks.find((item) => item.id === selectedId) ?? tracks[0] ?? null;

  const stopPlayback = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore already-stopped node
      }
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    if (!isPlaying || !selectedTrack?.sourceBuffer) return;
    const duration = selectedTrack.sourceBuffer.duration;
    let raf = 0;
    const tick = () => {
      if (audioCtxRef.current) {
        const elapsed =
          audioCtxRef.current.currentTime -
          playStartWallRef.current +
          playOffsetRef.current;
        if (elapsed >= duration) {
          setCurrentTimeSec(0);
          playOffsetRef.current = 0;
          stopPlayback();
          return;
        }
        setCurrentTimeSec(elapsed);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, selectedTrack]);

  useEffect(() => {
    return () => {
      stopPlayback();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const startPlaybackAt = async (offsetSec: number) => {
    if (!selectedTrack?.sourceBuffer) return;
    stopPlayback();

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    if (audioCtxRef.current.state === "suspended") {
      await audioCtxRef.current.resume();
    }

    const src = audioCtxRef.current.createBufferSource();
    src.buffer = selectedTrack.sourceBuffer;
    src.connect(audioCtxRef.current.destination);
    const clamped = Math.max(
      0,
      Math.min(offsetSec, Math.max(0, selectedTrack.sourceBuffer.duration - 0.05))
    );
    playOffsetRef.current = clamped;
    playStartWallRef.current = audioCtxRef.current.currentTime;
    src.onended = () => {
      setIsPlaying(false);
    };
    src.start(0, clamped);
    sourceNodeRef.current = src;
    setCurrentTimeSec(clamped);
    setIsPlaying(true);
  };

  const handleTogglePlay = () => {
    if (!selectedTrack?.sourceBuffer) return;
    if (isPlaying) {
      if (audioCtxRef.current) {
        playOffsetRef.current =
          audioCtxRef.current.currentTime -
          playStartWallRef.current +
          playOffsetRef.current;
      }
      stopPlayback();
    } else {
      startPlaybackAt(currentTimeSec).catch(() => {});
    }
  };

  const handleSeek = (timeSec: number) => {
    setCurrentTimeSec(timeSec);
    playOffsetRef.current = timeSec;
    if (isPlaying) {
      startPlaybackAt(timeSec).catch(() => {});
    }
  };

  const ingestFiles = async (incomingFiles: File[]) => {
    const valid = incomingFiles.filter((f) =>
      /\.(mp3|wav|flac|m4a|aac|ogg)$/i.test(f.name)
    );
    if (incomingFiles.length > 0 && valid.length === 0) {
      setUploadError(t.audio.errors.unsupported);
      return;
    }
    if (valid.length === 0) return;
    setUploadError(null);

    const usedNames = new Set(tracks.map((tr) => tr.cleanBaseName));
    const decodeCtx = new AudioContext();

    try {
      const prepared: TrackItem[] = [];
      for (const file of valid) {
        const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const cleanBaseName = deduplicateBaseName(
          sanitizeTrackBaseName(file.name),
          usedNames
        );

        try {
          const arrayBuf = await file.arrayBuffer();
          const bytes = new Uint8Array(arrayBuf);
          const binaryMeta = inspectBinaryAudio(bytes, file.name);
          const decoded = await decodeCtx.decodeAudioData(arrayBuf.slice(0));
          const chData: Float32Array[] = [];
          for (let c = 0; c < decoded.numberOfChannels; c++) {
            chData.push(decoded.getChannelData(c));
          }
          const signalMetrics = analyzePcmSignal(chData, decoded.sampleRate);
          const sourceAudit = evaluateRouteNoteAudit(
            binaryMeta,
            signalMetrics,
            file.name
          );

          prepared.push({
            id,
            file,
            cleanBaseName,
            status: "queued",
            sourceBuffer: decoded,
            sourceAudit,
            outputs: null,
          });
        } catch {
          prepared.push({
            id,
            file,
            cleanBaseName,
            status: "error",
            errorMessage: t.audio.errors.decodeFailed,
            sourceBuffer: null,
            sourceAudit: null,
            outputs: null,
          });
        }
      }

      setTracks((prev) => {
        const next = [...prev, ...prepared];
        if (!selectedId && prepared.length > 0) {
          setSelectedId(prepared[0].id);
        }
        return next;
      });
    } finally {
      decodeCtx.close().catch(() => {});
    }
  };

  const renderSingleTrack = async (track: TrackItem) => {
    if (!track.sourceBuffer) return;
    setTracks((prev) =>
      prev.map((item) =>
        item.id === track.id
          ? { ...item, status: "rendering", errorMessage: undefined }
          : item
      )
    );
    try {
      const outputs = await renderCleanMaster(
        track.sourceBuffer,
        track.cleanBaseName,
        {
          target,
          trimExcessSilence,
          peakProtect,
        }
      );
      setTracks((prev) =>
        prev.map((item) =>
          item.id === track.id
            ? { ...item, status: "ready", outputs }
            : item
        )
      );
    } catch {
      setTracks((prev) =>
        prev.map((item) =>
          item.id === track.id
            ? {
                ...item,
                status: "error",
                errorMessage: t.audio.errors.renderFailed,
              }
            : item
        )
      );
    }
  };

  const handleRenderAll = async () => {
    const queue = tracks.filter((tr) => tr.sourceBuffer !== null);
    if (queue.length === 0 || isBatchRunning) return;
    setIsBatchRunning(true);
    setBatchProgress({ current: 0, total: queue.length });

    for (let i = 0; i < queue.length; i++) {
      setBatchProgress({ current: i + 1, total: queue.length });
      await renderSingleTrack(queue[i]);
    }

    setBatchProgress(null);
    setIsBatchRunning(false);
  };

  const handleClearQueue = () => {
    stopPlayback();
    setTracks([]);
    setSelectedId(null);
    setCurrentTimeSec(0);
  };

  const activePeaks =
    selectedTrack?.outputs?.verifiedAudit.signal?.waveformPeaks ??
    selectedTrack?.sourceAudit?.signal?.waveformPeaks ??
    [];
  const activeDuration =
    selectedTrack?.outputs?.verifiedAudit.signal?.durationSec ??
    selectedTrack?.sourceAudit?.signal?.durationSec ??
    0;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
          {t.audio.heading}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--ink-muted)]">
          {t.audio.lead}
        </p>
      </header>

      <AcousticDeck
        title={
          selectedTrack
            ? `${selectedTrack.file.name} -> ${selectedTrack.cleanBaseName}`
            : t.audio.deckTitle
        }
        silenceNote={t.audio.deckSilenceNote}
        peaks={activePeaks}
        durationSec={activeDuration}
        currentTimeSec={currentTimeSec}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        onSeek={handleSeek}
        playLabel={t.controls.play}
        pauseLabel={t.controls.pause}
        hasTrack={Boolean(selectedTrack?.sourceBuffer)}
      />

      {/* Dropzone & Controls Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            ingestFiles(Array.from(e.dataTransfer.files)).catch(() => {});
          }}
          className={`flex flex-col justify-between rounded-[var(--radius-panel)] border p-4 lg:col-span-7 ${
            isDragging
              ? "border-[var(--accent)] bg-[var(--well)]"
              : "border-[var(--border)] bg-[var(--surface)]"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-[var(--radius-inner)] bg-[var(--well)] p-2.5 text-[var(--ink)]">
              <Upload size={18} />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--ink)]">
                {t.audio.dropPrompt}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                {t.audio.dropSub}
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".mp3,.wav,.flac,.m4a,.aac,.ogg,audio/*"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              ingestFiles(files).catch(() => {});
              e.target.value = "";
            }}
          />

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="focus-ring interactive-control min-h-[48px] rounded-[var(--radius-inner)] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-ink)]"
            >
              {t.controls.addTracks}
            </button>
            <button
              type="button"
              onClick={() => {
                const sample = createFailingSampleFile();
                ingestFiles([sample]).catch(() => {});
              }}
              className="focus-ring interactive-control min-h-[48px] rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)]"
            >
              {t.controls.loadSample}
            </button>
          </div>
          {uploadError && (
            <div
              role="alert"
              className="mt-3 flex items-center gap-2 rounded-[var(--radius-inner)] border border-[var(--fail)] px-3 py-2 text-xs text-[var(--fail)]"
            >
              <AlertCircle size={14} className="shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* Export Settings */}
        <div className="flex flex-col justify-between rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4 lg:col-span-5">
          <div className="space-y-3">
            <div>
              <label
                htmlFor="output-target"
                className="block text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]"
              >
                {t.audio.formatLabel}
              </label>
              <select
                id="output-target"
                value={target}
                onChange={(e) => setTarget(e.target.value as OutputTarget)}
                className="focus-ring mt-1 min-h-[44px] w-full rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
              >
                <option value="flac">{t.audio.formatFlac}</option>
                <option value="mp3">{t.audio.formatMp3}</option>
                <option value="both">{t.audio.formatBoth}</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--ink)]">
              <input
                type="checkbox"
                checked={trimExcessSilence}
                onChange={(e) => setTrimExcessSilence(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                <span className="block font-medium">
                  {t.audio.trimSilenceLabel}
                </span>
                <span className="block text-xs text-[var(--ink-muted)]">
                  {t.audio.trimSilenceHint}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--ink)]">
              <input
                type="checkbox"
                checked={peakProtect}
                onChange={(e) => setPeakProtect(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                <span className="block font-medium">
                  {t.audio.peakProtectLabel}
                </span>
                <span className="block text-xs text-[var(--ink-muted)]">
                  {t.audio.peakProtectHint}
                </span>
              </span>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={tracks.length === 0 || isBatchRunning}
              onClick={handleRenderAll}
              className="focus-ring interactive-control inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[var(--radius-inner)] bg-[var(--ink)] px-4 text-sm font-medium text-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isBatchRunning ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>
                    {t.audio.renderProgress} {batchProgress?.current}/
                    {batchProgress?.total}
                  </span>
                </>
              ) : (
                <span>{t.controls.renderAll}</span>
              )}
            </button>
            {tracks.length > 0 && (
              <button
                type="button"
                onClick={handleClearQueue}
                aria-label={t.controls.clearQueue}
                className="focus-ring interactive-control inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)] px-3 text-[var(--ink-muted)]"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty state vs Queue + Inspection */}
      {tracks.length === 0 ? (
        <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-muted)]">
          {t.audio.emptyState}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Hairline Track Queue List */}
          <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {t.audio.queueTitle}
              </h2>
              <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                {tracks.length} {t.audio.queueCount}
              </span>
            </div>

            <ul className="divide-y divide-[var(--border)]">
              {tracks.map((item) => {
                const isSelected = selectedTrack?.id === item.id;
                const passedCount =
                  item.outputs?.verifiedAudit.rules.filter((r) => r.passed)
                    .length ??
                  item.sourceAudit?.rules.filter((r) => r.passed).length ??
                  0;
                const totalRules =
                  item.sourceAudit?.rules.length ?? 9;

                return (
                  <li key={item.id}>
                    <div
                      onClick={() => {
                        stopPlayback();
                        setCurrentTimeSec(0);
                        playOffsetRef.current = 0;
                        setSelectedId(item.id);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          stopPlayback();
                          setCurrentTimeSec(0);
                          playOffsetRef.current = 0;
                          setSelectedId(item.id);
                        }
                      }}
                      className={`focus-ring flex cursor-pointer items-center justify-between gap-3 px-4 py-3 ${
                        isSelected ? "bg-[var(--well)]" : "bg-transparent"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <FileAudio
                            size={15}
                            className="shrink-0 text-[var(--ink-muted)]"
                          />
                          <span className="truncate text-sm font-medium text-[var(--ink)]">
                            {item.file.name}
                          </span>
                        </div>
                        <p className="font-mono-tabular mt-0.5 truncate text-xs text-[var(--ink-muted)]">
                          {item.cleanBaseName}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {item.status === "ready" && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pass)]">
                            <CheckCircle2 size={14} />
                            <span className="font-mono-tabular">
                              {passedCount}/{totalRules}
                            </span>
                          </span>
                        )}
                        {item.status === "queued" && (
                          <span className="font-mono-tabular text-xs text-[var(--warn)]">
                            {passedCount}/{totalRules}
                          </span>
                        )}
                        {item.status === "rendering" && (
                          <Loader2
                            size={15}
                            className="animate-spin text-[var(--ink)]"
                          />
                        )}
                        {item.status === "error" && (
                          <AlertCircle size={15} className="text-[var(--fail)]" />
                        )}
                      </div>
                    </div>

                    {item.status === "error" && (
                      <div className="flex items-center justify-between gap-2 bg-[var(--well)] px-4 py-2 text-xs text-[var(--fail)]">
                        <span>{item.errorMessage}</span>
                        {item.sourceBuffer && (
                          <button
                            type="button"
                            onClick={() => renderSingleTrack(item)}
                            className="focus-ring inline-flex min-h-[36px] items-center gap-1 font-medium text-[var(--ink)] underline"
                          >
                            <RotateCcw size={12} />
                            <span>{t.controls.retry}</span>
                          </button>
                        )}
                      </div>
                    )}

                    {item.status === "ready" && item.outputs && (
                      <div className="flex flex-wrap gap-2 border-t border-[var(--border)] bg-[var(--bg)] px-4 py-2">
                        {item.outputs.flacBlob && item.outputs.flacName && (
                          <button
                            type="button"
                            onClick={() =>
                              triggerDownload(
                                item.outputs!.flacBlob!,
                                item.outputs!.flacName!
                              )
                            }
                            className="focus-ring interactive-control inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)]"
                          >
                            <Download size={13} />
                            <span>{t.controls.downloadFlac}</span>
                          </button>
                        )}
                        {item.outputs.mp3Blob && item.outputs.mp3Name && (
                          <button
                            type="button"
                            onClick={() =>
                              triggerDownload(
                                item.outputs!.mp3Blob!,
                                item.outputs!.mp3Name!
                              )
                            }
                            className="focus-ring interactive-control inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)]"
                          >
                            <Download size={13} />
                            <span>{t.controls.downloadMp3}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Selected Track Audit Comparison Table */}
          <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {t.audio.selectedTrack}
              </h2>
              {selectedTrack?.outputs?.verifiedAudit.allPassed && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pass)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--pass)]" />
                  <span>{t.audio.renderDone}</span>
                </span>
              )}
            </div>

            {selectedTrack?.sourceAudit ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--ink-muted)]">
                      <th className="px-4 py-2.5 font-medium">
                        {t.audio.cols.rule}
                      </th>
                      <th className="px-3 py-2.5 text-right font-medium">
                        {t.audio.cols.source}
                      </th>
                      <th className="px-3 py-2.5 text-right font-medium">
                        {t.audio.cols.rendered}
                      </th>
                      <th className="px-3 py-2.5 text-right font-medium">
                        {t.audio.cols.target}
                      </th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        {t.audio.cols.status}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {selectedTrack.sourceAudit.rules.map((srcRule, idx) => {
                      const outRule =
                        selectedTrack.outputs?.verifiedAudit.rules[idx] ?? null;
                      const effectivePass = outRule
                        ? outRule.passed
                        : srcRule.passed;

                      return (
                        <tr key={srcRule.id}>
                          <td className="px-4 py-2.5 font-medium text-[var(--ink)]">
                            {t.audio.rules[srcRule.id]}
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right text-[var(--ink-muted)]">
                            {srcRule.actual}
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right text-[var(--ink)]">
                            {outRule ? outRule.actual : t.audio.status.pending}
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right text-[var(--ink-muted)]">
                            {srcRule.target}
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium">
                            <span
                              className={`inline-flex items-center gap-1.5 ${
                                effectivePass
                                  ? "text-[var(--pass)]"
                                  : "text-[var(--fail)]"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  effectivePass
                                    ? "bg-[var(--pass)]"
                                    : "bg-[var(--fail)]"
                                }`}
                              />
                              <span>
                                {effectivePass
                                  ? t.audio.status.pass
                                  : t.audio.status.fail}
                              </span>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-sm text-[var(--ink-muted)]">
                {selectedTrack?.errorMessage || t.audio.emptyState}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
