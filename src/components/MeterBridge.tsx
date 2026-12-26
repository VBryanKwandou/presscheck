"use client";

import React, { useEffect, useRef } from "react";
import type { AudioStats, BpmKeyEstimate } from "@/lib/audio-analysis";
import type { Dictionary } from "@/lib/i18n";

interface MeterBridgeProps {
  t: Dictionary;
  stats: AudioStats;
  bpmKey?: BpmKeyEstimate;
  sampleRate: number;
  isPlaying: boolean;
  analyserL: AnalyserNode | null;
  analyserR: AnalyserNode | null;
}

function dbToRatio(db: number): number {
  return Math.max(0, Math.min(1, (db + 60) / 60));
}

export function MeterBridge({
  t,
  stats,
  bpmKey,
  sampleRate,
  isPlaying,
  analyserL,
  analyserR,
}: MeterBridgeProps) {
  const meterRef = useRef<HTMLCanvasElement | null>(null);
  const specRef = useRef<HTMLCanvasElement | null>(null);
  const peakHoldLRef = useRef(-60);
  const peakHoldRRef = useRef(-60);

  useEffect(() => {
    const meterCanvas = meterRef.current;
    const specCanvas = specRef.current;
    if (!meterCanvas || !specCanvas) return;
    const mCtx = meterCanvas.getContext("2d");
    const sCtx = specCanvas.getContext("2d");
    if (!mCtx || !sCtx) return;

    const timeL = new Float32Array(256);
    const timeR = new Float32Array(256);
    const freqData = analyserL ? new Uint8Array(analyserL.frequencyBinCount) : new Uint8Array(128);

    let raf = 0;

    const draw = () => {
      const styles = getComputedStyle(document.documentElement);
      const well = styles.getPropertyValue("--well").trim() || "#ECE8DF";
      const ink = styles.getPropertyValue("--ink").trim() || "#171614";
      const muted = styles.getPropertyValue("--ink-muted").trim() || "#625E56";
      const border = styles.getPropertyValue("--border").trim() || "#DDD8CE";
      const accent = styles.getPropertyValue("--accent").trim() || "#C83E2B";
      const pass = styles.getPropertyValue("--pass").trim() || "#1D6F42";

      let curL = stats.peakLeftDb;
      let curR = stats.peakRightDb;

      if (isPlaying && analyserL && analyserR) {
        analyserL.getFloatTimeDomainData(timeL);
        analyserR.getFloatTimeDomainData(timeR);
        let pL = 0;
        let pR = 0;
        for (let i = 0; i < timeL.length; i++) {
          const al = Math.abs(timeL[i]);
          const ar = Math.abs(timeR[i]);
          if (al > pL) pL = al;
          if (ar > pR) pR = ar;
        }
        curL = pL > 1e-6 ? 20 * Math.log10(pL) : -60;
        curR = pR > 1e-6 ? 20 * Math.log10(pR) : -60;
        peakHoldLRef.current = Math.max(curL, peakHoldLRef.current - 0.35);
        peakHoldRRef.current = Math.max(curR, peakHoldRRef.current - 0.35);
        analyserL.getByteFrequencyData(freqData);
      } else {
        peakHoldLRef.current = stats.peakLeftDb;
        peakHoldRRef.current = stats.peakRightDb;
      }

      // VU Bar Canvas
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const mRect = meterCanvas.getBoundingClientRect();
      const mw = Math.max(120, mRect.width);
      const mh = Math.max(52, mRect.height);
      if (meterCanvas.width !== Math.round(mw * dpr) || meterCanvas.height !== Math.round(mh * dpr)) {
        meterCanvas.width = Math.round(mw * dpr);
        meterCanvas.height = Math.round(mh * dpr);
      }

      mCtx.save();
      mCtx.scale(dpr, dpr);
      mCtx.fillStyle = well;
      mCtx.fillRect(0, 0, mw, mh);

      const drawBar = (y: number, label: string, db: number, holdDb: number) => {
        const leftPad = 18;
        const barW = mw - leftPad - 8;
        mCtx.fillStyle = muted;
        mCtx.font = "10px ui-monospace, monospace";
        mCtx.fillText(label, 5, y + 11);

        mCtx.strokeStyle = border;
        mCtx.strokeRect(leftPad, y, barW, 13);

        const ratio = dbToRatio(db);
        mCtx.fillStyle = db >= -0.2 ? accent : db >= -6 ? ink : pass;
        mCtx.fillRect(leftPad + 1, y + 1, Math.max(0, (barW - 2) * ratio), 11);

        const holdX = leftPad + barW * dbToRatio(holdDb);
        mCtx.fillStyle = accent;
        mCtx.fillRect(Math.min(leftPad + barW - 2, holdX), y, 2, 13);
      };

      drawBar(9, "L", curL, peakHoldLRef.current);
      drawBar(29, "R", curR, peakHoldRRef.current);
      mCtx.restore();

      // Spectrum Canvas
      const sRect = specCanvas.getBoundingClientRect();
      const sw = Math.max(120, sRect.width);
      const sh = Math.max(52, sRect.height);
      if (specCanvas.width !== Math.round(sw * dpr) || specCanvas.height !== Math.round(sh * dpr)) {
        specCanvas.width = Math.round(sw * dpr);
        specCanvas.height = Math.round(sh * dpr);
      }

      sCtx.save();
      sCtx.scale(dpr, dpr);
      sCtx.fillStyle = well;
      sCtx.fillRect(0, 0, sw, sh);

      const bands = 40;
      const bw = sw / bands;
      for (let b = 0; b < bands; b++) {
        let norm = 0.04;
        if (isPlaying && analyserL) {
          const idx = Math.min(
            freqData.length - 1,
            Math.floor(Math.pow(b / bands, 1.7) * (freqData.length - 1))
          );
          norm = freqData[idx] / 255;
        }
        const h = Math.max(2, norm * (sh - 8));
        sCtx.fillStyle = norm > 0.8 ? accent : ink;
        sCtx.globalAlpha = isPlaying ? 0.85 : 0.25;
        sCtx.fillRect(b * bw + 1, sh - h - 2, Math.max(1, bw - 2), h);
      }
      sCtx.globalAlpha = 1;
      sCtx.restore();

      if (isPlaying && analyserL) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [stats, isPlaying, analyserL, analyserR]);

  const isClip = stats.clippedSamples > 0 || stats.peakDb >= -0.05;
  const corrRatio = (stats.correlation + 1) * 50;

  return (
    <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--ink)]">
              {t.daw.meterTitle}
            </span>
            <span
              className={`font-mono-tabular font-semibold ${
                isClip ? "text-[var(--fail)]" : "text-[var(--ink-muted)]"
              }`}
            >
              {isClip ? `${t.daw.clipLabel} (${stats.clippedSamples})` : "-60 .. 0 dB"}
            </span>
          </div>
          <div className="overflow-hidden rounded-[var(--radius-inner)] border border-[var(--border)]">
            <canvas ref={meterRef} className="block h-[54px] w-full" />
          </div>
        </div>

        <div className="md:col-span-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--ink)]">
              {t.daw.spectrumTitle}
            </span>
            <span className="font-mono-tabular text-[var(--ink-muted)]">
              20 Hz - 20 kHz
            </span>
          </div>
          <div className="overflow-hidden rounded-[var(--radius-inner)] border border-[var(--border)]">
            <canvas ref={specRef} className="block h-[54px] w-full" />
          </div>
        </div>

        <div className="flex flex-col justify-between md:col-span-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--ink)]">
              {t.daw.corrLabel}
            </span>
            <span className="font-mono-tabular text-[var(--ink)]">
              {stats.correlation >= 0 ? "+" : ""}
              {stats.correlation.toFixed(2)}
            </span>
          </div>
          <div className="relative h-3 w-full rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--well)]">
            <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[var(--border)]" />
            <div
              className="absolute top-0.5 bottom-0.5 w-2 -translate-x-1/2 rounded-[var(--radius-control)] bg-[var(--accent)]"
              style={{ left: `${Math.max(4, Math.min(96, corrRatio))}%` }}
            />
          </div>
          <div className="flex justify-between font-mono-tabular text-[10px] text-[var(--ink-muted)]">
            <span>-1</span>
            <span>0</span>
            <span>+1</span>
          </div>
        </div>
      </div>

      {/* Numeric Readout Strip */}
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3 text-xs sm:grid-cols-5 lg:grid-cols-10">
        <div>
          <dt className="text-[var(--ink-muted)]">LUFS</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {stats.lufs <= -100 ? "-inf" : `${stats.lufs.toFixed(1)}`}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">{t.daw.truePeakLabel}</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {stats.truePeakDb <= -100 ? "-inf" : `${stats.truePeakDb.toFixed(1)} dBTP`}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">{t.daw.lraLabel}</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {stats.lraLu.toFixed(1)} LU
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">Peak</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {stats.peakDb <= -100 ? "-inf" : `${stats.peakDb.toFixed(1)} dB`}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">RMS</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {stats.rmsDb <= -100 ? "-inf" : `${stats.rmsDb.toFixed(1)} dB`}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">Crest</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {stats.crestFactorDb.toFixed(1)} dB
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">{t.daw.bpmLabel}</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {bpmKey?.bpm ? `${bpmKey.bpm}` : "n/a"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">{t.daw.keyLabel}</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {bpmKey?.key ? bpmKey.key : "n/a"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">Sample Rate</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {(sampleRate / 1000).toFixed(1)} kHz
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">Length</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            {stats.durationSec.toFixed(2)} s
          </dd>
        </div>
      </dl>
    </div>
  );
}
