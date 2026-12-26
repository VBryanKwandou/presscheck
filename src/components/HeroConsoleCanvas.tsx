"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

interface HeroConsoleCanvasProps {
  playLabel: string;
  stopLabel: string;
  hint: string;
}

export function HeroConsoleCanvas({
  playLabel,
  stopLabel,
  hint,
}: HeroConsoleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [toneActive, setToneActive] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const oscNodesRef = useRef<OscillatorNode[]>([]);
  const angleRef = useRef(0);
  const levelSmoothRef = useRef<Float32Array>(new Float32Array(32));

  const stopTone = () => {
    const ctx = audioCtxRef.current;
    const gain = masterGainRef.current;
    if (ctx && gain) {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
    }
    const oscs = oscNodesRef.current;
    oscNodesRef.current = [];
    setTimeout(() => {
      for (const osc of oscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already-stopped oscillator
        }
      }
    }, 100);
    setToneActive(false);
  };

  const toggleTone = async () => {
    if (toneActive) {
      stopTone();
      return;
    }

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.12);

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.78;

    gain.connect(analyser);
    analyser.connect(ctx.destination);

    // Clean A-major studio reference chord (220, 277.18, 329.63, 440 Hz)
    const freqs = [220, 277.18, 329.63, 440];
    const oscs: OscillatorNode[] = [];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const chGain = ctx.createGain();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.value = freqs[i];
      chGain.gain.value = 0.35 / (i + 1);
      osc.connect(chGain);
      chGain.connect(gain);
      osc.start();
      oscs.push(osc);
    }

    masterGainRef.current = gain;
    analyserRef.current = analyser;
    oscNodesRef.current = oscs;
    setToneActive(true);
  };

  useEffect(() => {
    return () => {
      stopTone();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let lastTime = performance.now();
    let hidden = document.visibilityState === "hidden";
    const freqData = new Uint8Array(128);

    const onVisibility = () => {
      hidden = document.visibilityState === "hidden";
      if (!hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const draw = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(260, rect.width);
      const cssH = Math.max(210, rect.height);
      if (
        canvas.width !== Math.round(cssW * dpr) ||
        canvas.height !== Math.round(cssH * dpr)
      ) {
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

      ctx.fillStyle = well;
      ctx.fillRect(0, 0, cssW, cssH);

      if (!reducedMotion && !hidden) {
        const angularVel = toneActive ? 1.8 : 0.22;
        angleRef.current = (angleRef.current + angularVel * dt) % (Math.PI * 2);
      }

      const compact = cssW < 380;
      const platterR = compact ? 46 : 62;
      const cx = compact ? 64 : 88;
      const cy = cssH * 0.5;

      // 2.5D tilted test-press platter
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.72);
      ctx.rotate(angleRef.current);

      ctx.beginPath();
      ctx.arc(0, 0, platterR, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();

      ctx.strokeStyle = border;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1;
      for (let r = platterR * 0.44; r < platterR * 0.92; r += 6) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      ctx.beginPath();
      ctx.arc(0, 0, platterR * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = surface;
      ctx.fill();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -platterR * 0.28);
      ctx.lineTo(0, -platterR * 0.9);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.restore();

      // Right 32-band harmonic calibration spectrum
      const barLeft = compact ? 124 : 176;
      const barRight = cssW - 16;
      const barAreaW = Math.max(80, barRight - barLeft);
      const baseLineY = cssH * 0.78;
      const maxBarH = cssH * 0.52;

      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(barLeft, baseLineY);
      ctx.lineTo(barRight, baseLineY);
      ctx.stroke();

      const smooth = levelSmoothRef.current;
      const analyser = analyserRef.current;
      if (toneActive && analyser) {
        analyser.getByteFrequencyData(freqData);
      }

      const k = 1 - Math.exp(-10 * dt);
      const bands = 32;
      const step = barAreaW / bands;
      const barW = Math.max(2, step * 0.62);

      for (let i = 0; i < bands; i++) {
        let target = 0.08 + 0.03 * Math.sin(i * 0.55);
        if (toneActive && analyser) {
          const bin = Math.min(freqData.length - 1, Math.floor((i / bands) * 48));
          target = Math.max(0.06, freqData[bin] / 255);
        } else if (!reducedMotion && !hidden) {
          target = 0.1 + 0.06 * Math.sin(angleRef.current * 2 + i * 0.35);
        }
        smooth[i] = reducedMotion ? target : smooth[i] + (target - smooth[i]) * k;
        const h = Math.max(3, smooth[i] * maxBarH);
        const x = barLeft + i * step;
        ctx.fillStyle = toneActive && smooth[i] > 0.62 ? accent : ink;
        ctx.globalAlpha = toneActive ? 0.92 : 0.4;
        ctx.fillRect(x, baseLineY - h, barW, h);
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = muted;
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText("20 Hz", barLeft, baseLineY + 14);
      ctx.textAlign = "right";
      ctx.fillText("20 kHz", barRight, baseLineY + 14);

      ctx.restore();

      if (!reducedMotion && toneActive) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [toneActive]);

  return (
    <div className="rounded-[var(--radius-outer)] border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            toggleTone().catch(() => {});
          }}
          className="focus-ring interactive-control inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-inner)] bg-[var(--ink)] px-3.5 text-xs font-medium text-[var(--bg)]"
        >
          {toneActive ? <Pause size={14} /> : <Play size={14} />}
          <span>{toneActive ? stopLabel : playLabel}</span>
        </button>
        <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
          44.1 kHz / 16-bit
        </span>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-inner)] border border-[var(--border)]">
        <canvas ref={canvasRef} className="block h-[220px] w-full" />
      </div>

      <dl className="mt-3 grid grid-cols-4 gap-2 border-t border-[var(--border)] pt-3 text-xs">
        <div>
          <dt className="text-[var(--ink-muted)]">Rate</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            44.1 kHz
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">Depth</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            16-bit
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">Target</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--ink)]">
            -14 LUFS
          </dd>
        </div>
        <div>
          <dt className="text-[var(--ink-muted)]">Tags</dt>
          <dd className="font-mono-tabular font-semibold text-[var(--pass)]">
            0
          </dd>
        </div>
      </dl>

      <p className="mt-2 text-xs text-[var(--ink-muted)]">{hint}</p>
    </div>
  );
}
