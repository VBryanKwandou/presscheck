"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { computeSpectrogram } from "@/lib/audio-analysis";
import type { StereoPcm } from "@/lib/dsp-engine";
import type { Dictionary } from "@/lib/i18n";

export type ViewMode = "waveform" | "spectrogram" | "split";

export interface TimelineMarker {
  id: string;
  sec: number;
  label: string;
}

interface WaveformCanvasProps {
  t: Dictionary;
  pcm: StereoPcm | null;
  cursorSec: number;
  selection: [number, number] | null; // [startSec, endSec]
  loopEnabled: boolean;
  markers?: TimelineMarker[];
  compact?: boolean;
  onCursorChange: (sec: number) => void;
  onSelectionChange: (sel: [number, number] | null) => void;
}

function fmtTime(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${ms}`;
}

export function WaveformCanvas({
  t,
  pcm,
  cursorSec,
  selection,
  loopEnabled,
  markers = [],
  compact = false,
  onCursorChange,
  onSelectionChange,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragAnchorRef = useRef<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("waveform");
  const [zoom, setZoom] = useState(1);
  const [panRatio, setPanRatio] = useState(0);

  const durationSec = pcm ? pcm.left.length / pcm.sampleRate : 0;
  const visibleDur = zoom > 1 ? durationSec / zoom : durationSec;
  const maxStart = Math.max(0, durationSec - visibleDur);
  const viewStart = maxStart * panRatio;
  const viewEnd = viewStart + visibleDur;

  const spectrogram = useMemo(() => {
    if (!pcm || viewMode === "waveform") return null;
    return computeSpectrogram(pcm.left, pcm.right, pcm.sampleRate, 512, 256, 300);
  }, [pcm, viewMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(280, rect.width);
    const cssH = Math.max(190, rect.height);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const styles = getComputedStyle(document.documentElement);
    const well = styles.getPropertyValue("--well").trim() || "#ECE8DF";
    const surface = styles.getPropertyValue("--surface").trim() || "#FFFFFF";
    const ink = styles.getPropertyValue("--ink").trim() || "#171614";
    const muted = styles.getPropertyValue("--ink-muted").trim() || "#625E56";
    const border = styles.getPropertyValue("--border").trim() || "#DDD8CE";
    const accent = styles.getPropertyValue("--accent").trim() || "#C83E2B";

    const rulerH = 22;
    const bodyH = cssH - rulerH;

    // Background
    ctx.fillStyle = well;
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, cssW, rulerH);

    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, rulerH + 0.5);
    ctx.lineTo(cssW, rulerH + 0.5);
    ctx.stroke();

    if (!pcm || durationSec <= 0) {
      ctx.fillStyle = muted;
      ctx.font = "12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("00:00.0", cssW / 2, cssH / 2);
      ctx.restore();
      return;
    }

    // Timecode ruler ticks
    const tickCount = cssW < 420 ? 4 : 8;
    ctx.fillStyle = muted;
    ctx.font = "11px ui-monospace, monospace";
    ctx.textAlign = "left";
    for (let i = 0; i <= tickCount; i++) {
      const ratio = i / tickCount;
      const x = ratio * cssW;
      const sec = viewStart + ratio * visibleDur;
      ctx.strokeStyle = border;
      ctx.beginPath();
      ctx.moveTo(x, rulerH - 6);
      ctx.lineTo(x, rulerH);
      ctx.stroke();
      const labelX = i === tickCount ? Math.max(0, x - 48) : x + 4;
      ctx.fillText(fmtTime(sec), labelX, rulerH - 7);
    }

    const drawWaveformBand = (topY: number, bandH: number) => {
      const halfH = bandH / 2;
      const midL = topY + halfH * 0.5;
      const midR = topY + halfH + halfH * 0.5;
      const ampScale = halfH * 0.42;

      // Center hairlines + L/R separator
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midL);
      ctx.lineTo(cssW, midL);
      ctx.moveTo(0, topY + halfH);
      ctx.lineTo(cssW, topY + halfH);
      ctx.moveTo(0, midR);
      ctx.lineTo(cssW, midR);
      ctx.stroke();

      // Channel labels
      ctx.fillStyle = muted;
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText("L", 6, topY + 12);
      ctx.fillText("R", 6, topY + halfH + 12);

      const sr = pcm.sampleRate;
      const startSample = Math.max(0, Math.floor(viewStart * sr));
      const endSample = Math.min(pcm.left.length, Math.ceil(viewEnd * sr));
      const span = Math.max(1, endSample - startSample);
      const pxCount = Math.max(1, Math.floor(cssW));
      const samplesPerPx = span / pxCount;

      const drawCh = (ch: Float32Array, midY: number) => {
        for (let px = 0; px < pxCount; px++) {
          const s0 = startSample + Math.floor(px * samplesPerPx);
          const s1 = Math.min(
            endSample,
            Math.max(s0 + 1, startSample + Math.ceil((px + 1) * samplesPerPx))
          );
          let minV = 1;
          let maxV = -1;
          let clipped = false;
          const step = Math.max(1, Math.floor((s1 - s0) / 16));
          for (let i = s0; i < s1; i += step) {
            const v = ch[i];
            if (v < minV) minV = v;
            if (v > maxV) maxV = v;
            if (v >= 0.999 || v <= -0.999) clipped = true;
          }
          ctx.fillStyle = clipped ? accent : ink;
          const yTop = midY - maxV * ampScale;
          const yBot = midY - minV * ampScale;
          ctx.fillRect(px, yTop, 1, Math.max(1, yBot - yTop));
        }
      };

      drawCh(pcm.left, midL);
      drawCh(pcm.right, midR);
    };

    const drawSpectrogramBand = (topY: number, bandH: number) => {
      if (!spectrogram || spectrogram.cols === 0) return;
      const { cols, bins, magnitudes, durationSec: specDur } = spectrogram;
      const startCol = Math.floor((viewStart / Math.max(0.001, specDur)) * (cols - 1));
      const endCol = Math.ceil((viewEnd / Math.max(0.001, specDur)) * (cols - 1));
      const colSpan = Math.max(1, endCol - startCol + 1);
      const cellW = Math.max(1, cssW / colSpan);

      for (let c = Math.max(0, startCol); c <= Math.min(cols - 1, endCol); c++) {
        const x = ((c - startCol) / colSpan) * cssW;
        const offset = c * bins;
        for (let row = 0; row < 48; row++) {
          const binIdx = Math.min(
            bins - 1,
            Math.floor(Math.pow(row / 48, 1.8) * (bins - 1))
          );
          const v = magnitudes[offset + binIdx];
          if (v < 0.08) continue;
          const y = topY + bandH - ((row + 1) / 48) * bandH;
          const h = Math.ceil(bandH / 48) + 0.5;
          ctx.fillStyle = v > 0.72 ? accent : ink;
          ctx.globalAlpha = Math.min(0.95, v * 0.9);
          ctx.fillRect(x, y, cellW + 0.5, h);
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = muted;
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText("20 kHz", 6, topY + 12);
      ctx.fillText("20 Hz", 6, topY + bandH - 6);
    };

    if (viewMode === "waveform") {
      drawWaveformBand(rulerH, bodyH);
    } else if (viewMode === "spectrogram") {
      drawSpectrogramBand(rulerH, bodyH);
    } else {
      const splitH = Math.floor(bodyH * 0.56);
      drawWaveformBand(rulerH, splitH);
      ctx.strokeStyle = border;
      ctx.beginPath();
      ctx.moveTo(0, rulerH + splitH);
      ctx.lineTo(cssW, rulerH + splitH);
      ctx.stroke();
      drawSpectrogramBand(rulerH + splitH, bodyH - splitH);
    }

    // Selection overlay
    if (selection && selection[1] > selection[0]) {
      const x0 = ((selection[0] - viewStart) / Math.max(0.001, visibleDur)) * cssW;
      const x1 = ((selection[1] - viewStart) / Math.max(0.001, visibleDur)) * cssW;
      const clamped0 = Math.max(0, x0);
      const clamped1 = Math.min(cssW, x1);
      if (clamped1 > clamped0) {
        ctx.fillStyle = accent;
        ctx.globalAlpha = loopEnabled ? 0.2 : 0.14;
        ctx.fillRect(clamped0, rulerH, clamped1 - clamped0, bodyH);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(clamped0, rulerH);
        ctx.lineTo(clamped0, cssH);
        ctx.moveTo(clamped1, rulerH);
        ctx.lineTo(clamped1, cssH);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Cue markers
    if (markers.length > 0) {
      ctx.font = "10px ui-monospace, monospace";
      for (const mk of markers) {
        if (mk.sec < viewStart || mk.sec > viewEnd) continue;
        const mx = ((mk.sec - viewStart) / Math.max(0.001, visibleDur)) * cssW;
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(mx, rulerH);
        ctx.lineTo(mx, cssH);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        ctx.fillStyle = ink;
        ctx.fillRect(mx - 1, 2, Math.max(20, mk.label.length * 6 + 6), 14);
        ctx.fillStyle = surface;
        ctx.textAlign = "left";
        ctx.fillText(mk.label, mx + 3, 12);
      }
    }

    // Playhead cursor
    if (cursorSec >= viewStart && cursorSec <= viewEnd) {
      const cx = ((cursorSec - viewStart) / Math.max(0.001, visibleDur)) * cssW;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, cssH);
      ctx.stroke();
    }

    ctx.restore();
  }, [pcm, viewMode, spectrogram, viewStart, viewEnd, visibleDur, durationSec, cursorSec, selection, loopEnabled, markers]);

  const secFromEvent = (e: React.PointerEvent<HTMLCanvasElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    return viewStart + ratio * visibleDur;
  };

  return (
    <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--well)] p-0.5">
          {(["waveform", "spectrogram", "split"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`focus-ring min-h-[34px] rounded-[var(--radius-control)] px-2.5 text-xs font-medium ${
                viewMode === mode
                  ? "bg-[var(--surface)] text-[var(--ink)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              {mode === "waveform"
                ? t.daw.viewWaveform
                : mode === "spectrogram"
                ? t.daw.viewSpectrogram
                : t.daw.viewSplit}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!pcm || zoom <= 1}
            onClick={() => setZoom((z) => Math.max(1, z / 2))}
            aria-label={t.daw.zoomOut}
            className="focus-ring inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] disabled:opacity-40"
          >
            <ZoomOut size={14} />
          </button>
          <span className="font-mono-tabular px-1 text-xs text-[var(--ink-muted)]">
            {zoom}x
          </span>
          <button
            type="button"
            disabled={!pcm || zoom >= 64}
            onClick={() => setZoom((z) => Math.min(64, z * 2))}
            aria-label={t.daw.zoomIn}
            className="focus-ring inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] disabled:opacity-40"
          >
            <ZoomIn size={14} />
          </button>
          {!compact && (
            <>
              <button
                type="button"
                disabled={!pcm}
                onClick={() => {
                  setZoom(1);
                  setPanRatio(0);
                }}
                className="focus-ring min-h-[34px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs font-medium text-[var(--ink)] disabled:opacity-40"
              >
                {t.daw.zoomFit}
              </button>
              <button
                type="button"
                disabled={!pcm || !selection || selection[1] <= selection[0]}
                onClick={() => {
                  if (!selection || durationSec <= 0) return;
                  const selDur = Math.max(0.05, selection[1] - selection[0]);
                  const nextZoom = Math.min(64, Math.max(1, durationSec / selDur));
                  setZoom(Number(nextZoom.toFixed(1)));
                  const nextVisible = durationSec / nextZoom;
                  const nextMaxStart = Math.max(0.001, durationSec - nextVisible);
                  setPanRatio(Math.max(0, Math.min(1, selection[0] / nextMaxStart)));
                }}
                className="focus-ring min-h-[34px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs font-medium text-[var(--ink)] disabled:opacity-40"
              >
                {t.daw.zoomSel}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-inner)] border border-[var(--border)]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (!pcm) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const sec = secFromEvent(e);
            dragAnchorRef.current = sec;
            onCursorChange(sec);
            onSelectionChange(null);
          }}
          onPointerMove={(e) => {
            if (!pcm || dragAnchorRef.current === null) return;
            const sec = secFromEvent(e);
            const a = Math.min(dragAnchorRef.current, sec);
            const b = Math.max(dragAnchorRef.current, sec);
            if (b - a > 0.01) {
              onSelectionChange([a, b]);
            }
          }}
          onPointerUp={() => {
            dragAnchorRef.current = null;
          }}
          onDoubleClick={() => {
            if (!pcm) return;
            onSelectionChange([0, durationSec]);
          }}
          className="block h-[224px] w-full touch-none cursor-crosshair"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-mono-tabular text-[var(--ink-muted)]">
          <span>{t.daw.selectionLabel}: </span>
          <span className="text-[var(--ink)]">
            {selection
              ? `${fmtTime(selection[0])} - ${fmtTime(selection[1])} (${(
                  selection[1] - selection[0]
                ).toFixed(2)} s)`
              : `${fmtTime(cursorSec)} / ${fmtTime(durationSec)}`}
          </span>
        </div>

        {zoom > 1 && (
          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={panRatio}
            aria-label="Timeline pan"
            onChange={(e) => setPanRatio(Number.parseFloat(e.target.value))}
            className="w-40 accent-[var(--accent)]"
          />
        )}
      </div>
    </div>
  );
}
