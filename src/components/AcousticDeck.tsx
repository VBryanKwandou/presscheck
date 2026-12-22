"use client";

import React, { useEffect, useRef } from "react";
import { Pause, Play } from "lucide-react";

interface AcousticDeckProps {
  title: string;
  silenceNote: string;
  peaks: number[];
  durationSec: number;
  currentTimeSec: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  playLabel: string;
  pauseLabel: string;
  hasTrack: boolean;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${ms}`;
}

export function AcousticDeck({
  title,
  silenceNote,
  peaks,
  durationSec,
  currentTimeSec,
  isPlaying,
  onTogglePlay,
  onSeek,
  playLabel,
  pauseLabel,
  hasTrack,
}: AcousticDeckProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0);
  const pulseRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let lastTime = performance.now();
    let hidden = document.visibilityState === "hidden";

    const handleVisibility = () => {
      hidden = document.visibilityState === "hidden";
      if (!hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const drawFrame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(280, Math.round(rect.width * dpr));
      const targetH = Math.max(150, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.save();
      ctx.scale(dpr, dpr);
      const cssW = w / dpr;
      const cssH = h / dpr;

      const styles = getComputedStyle(document.documentElement);
      const wellColor = styles.getPropertyValue("--well").trim() || "#ECE8DF";
      const surfaceColor =
        styles.getPropertyValue("--surface").trim() || "#FFFFFF";
      const inkColor = styles.getPropertyValue("--ink").trim() || "#171614";
      const mutedColor =
        styles.getPropertyValue("--ink-muted").trim() || "#625E56";
      const borderColor =
        styles.getPropertyValue("--border").trim() || "#DDD8CE";
      const accentColor =
        styles.getPropertyValue("--accent").trim() || "#C83E2B";

      ctx.fillStyle = wellColor;
      ctx.fillRect(0, 0, cssW, cssH);

      if (!reducedMotion && !hidden) {
        const spinSpeed = isPlaying ? 1.85 : 0.15;
        angleRef.current = (angleRef.current + spinSpeed * dt) % (Math.PI * 2);
        const targetPulse = isPlaying ? 1 : 0;
        const smoothing = 1 - Math.exp(-8 * dt);
        pulseRef.current += (targetPulse - pulseRef.current) * smoothing;
      }

      const progress =
        durationSec > 0 ? Math.min(1, Math.max(0, currentTimeSec / durationSec)) : 0;

      // Left calibrated test-press platter (2.5D tilted disc)
      const compact = cssW < 520;
      const platterRadius = compact ? 42 : 56;
      const platterCx = compact ? 58 : 78;
      const platterCy = cssH * 0.52;

      ctx.save();
      ctx.translate(platterCx, platterCy);
      ctx.scale(1, 0.72); // 2.5D perspective tilt
      ctx.rotate(angleRef.current);

      // Outer lacquer disc
      ctx.beginPath();
      ctx.arc(0, 0, platterRadius, 0, Math.PI * 2);
      ctx.fillStyle = inkColor;
      ctx.fill();

      // Concentric groove rings
      ctx.strokeStyle = borderColor;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1;
      for (let r = platterRadius * 0.48; r < platterRadius * 0.92; r += 6) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Center label & vermilion calibration tick
      ctx.beginPath();
      ctx.arc(0, 0, platterRadius * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = surfaceColor;
      ctx.fill();

      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -platterRadius * 0.3);
      ctx.lineTo(0, -platterRadius * 0.88);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.restore();

      // Right 3D perspective waveform & silence limit lane
      const waveLeft = compact ? 116 : 160;
      const waveRight = cssW - 16;
      const waveW = Math.max(80, waveRight - waveLeft);
      const waveMidY = cssH * 0.54;
      const maxBarH = cssH * 0.34;

      // Hairline reference axis
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(waveLeft, waveMidY);
      ctx.lineTo(waveRight, waveMidY);
      ctx.stroke();

      // 8.0s silence boundary lines if duration >= 10s
      if (durationSec > 10) {
        const edgeRatio = Math.min(0.45, 8.0 / durationSec);
        const startLimitX = waveLeft + waveW * edgeRatio;
        const endLimitX = waveRight - waveW * edgeRatio;

        ctx.save();
        ctx.strokeStyle = accentColor;
        ctx.globalAlpha = 0.55;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(startLimitX, 16);
        ctx.lineTo(startLimitX, cssH - 16);
        ctx.moveTo(endLimitX, 16);
        ctx.lineTo(endLimitX, cssH - 16);
        ctx.stroke();
        ctx.restore();
      }

      const barCount = peaks.length > 0 ? peaks.length : 80;
      const step = waveW / barCount;
      const barW = Math.max(1.5, step * 0.62);

      for (let i = 0; i < barCount; i++) {
        const ratio = i / barCount;
        const val =
          peaks.length > 0
            ? peaks[i]
            : 0.08 + 0.04 * Math.sin(i * 0.35 + angleRef.current * 2);
        const depthScale = 0.82 + 0.18 * Math.sin(ratio * Math.PI);
        const barH = Math.max(3, val * maxBarH * depthScale);
        const x = waveLeft + i * step;

        ctx.fillStyle =
          ratio <= progress && hasTrack
            ? accentColor
            : peaks.length > 0
            ? inkColor
            : mutedColor;
        ctx.globalAlpha =
          ratio <= progress && hasTrack ? 0.92 : peaks.length > 0 ? 0.65 : 0.25;
        ctx.fillRect(x, waveMidY - barH, barW, barH * 2);
      }
      ctx.globalAlpha = 1;

      // Playhead needle
      if (hasTrack) {
        const headX = waveLeft + waveW * progress;
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(headX, 12);
        ctx.lineTo(headX, cssH - 12);
        ctx.stroke();
      }

      ctx.restore();

      if (!reducedMotion && (isPlaying || pulseRef.current > 0.01)) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [peaks, durationSec, currentTimeSec, isPlaying, hasTrack]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!hasTrack || durationSec <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const compact = rect.width < 520;
    const waveLeft = compact ? 116 : 160;
    const waveRight = rect.width - 16;
    const clickX = e.clientX - rect.left;
    if (clickX < waveLeft || clickX > waveRight) return;
    const ratio = (clickX - waveLeft) / Math.max(1, waveRight - waveLeft);
    onSeek(ratio * durationSec);
  };

  return (
    <section
      aria-label={title}
      className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!hasTrack}
            aria-label={isPlaying ? pauseLabel : playLabel}
            className="focus-ring interactive-control inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-[var(--radius-inner)] bg-[var(--ink)] px-3 text-sm font-medium text-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            <span>{isPlaying ? pauseLabel : playLabel}</span>
          </button>
          <div>
            <p className="text-sm font-medium text-[var(--ink)]">{title}</p>
            <p className="text-xs text-[var(--ink-muted)]">{silenceNote}</p>
          </div>
        </div>
        <div className="font-mono-tabular text-right text-sm text-[var(--ink)]">
          <span>{formatClock(currentTimeSec)}</span>
          <span className="text-[var(--ink-muted)]">
            {" / "}
            {formatClock(durationSec)}
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-inner)] border border-[var(--border)]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className={`block h-[168px] w-full ${
            hasTrack ? "cursor-pointer" : "cursor-default"
          }`}
        />
      </div>
    </section>
  );
}
