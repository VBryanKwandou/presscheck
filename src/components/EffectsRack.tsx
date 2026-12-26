"use client";

import React, { useState } from "react";
import {
  EQ_BANDS_HZ,
  EQ_PRESETS,
  FadeCurve,
  NoiseProfile,
  QuickRecipeId,
  SignalKind,
} from "@/lib/dsp-engine";
import type { Dictionary } from "@/lib/i18n";

type RackTab =
  | "quick"
  | "edit"
  | "eq"
  | "dynamics"
  | "space"
  | "noise"
  | "generate";

export interface EffectsRackCallbacks {
  hasTrack: boolean;
  hasSelection: boolean;
  hasClipboard: boolean;
  hasNoiseProfile: boolean;
  onQuickRecipe: (recipe: QuickRecipeId) => void;
  onTrim: () => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onSplitAtCursor: () => void;
  onAutoTrimSilence: () => void;
  onSilence: () => void;
  onFade: (dir: "in" | "out", curve: FadeCurve) => void;
  onReverse: () => void;
  onInvert: () => void;
  onDeClip: () => void;
  onTruncateSilence: () => void;
  onApplyEq: (gains: number[]) => void;
  onApplyHpf: (freqHz: number) => void;
  onApplyLpf: (freqHz: number) => void;
  onApplyDeHum: (mainsHz: 50 | 60) => void;
  onApplyDeEss: (params: {
    freqHz: number;
    thresholdDb: number;
    maxReductionDb: number;
  }) => void;
  onApplyAmplify: (gainDb: number) => void;
  onApplyPeakNorm: (targetDb: number, removeDc: boolean) => void;
  onApplyLufsNorm: (targetLufs: number) => void;
  onApplyCompressor: (params: {
    thresholdDb: number;
    ratio: number;
    attackMs: number;
    releaseMs: number;
    makeupGainDb: number;
  }) => void;
  onApplyMultiband: (params: {
    lowGainDb: number;
    midGainDb: number;
    highGainDb: number;
    amount: number;
  }) => void;
  onApplyLimiter: (ceilingDb: number) => void;
  onApplyGate: (params: {
    thresholdDb: number;
    attackMs: number;
    holdMs: number;
    releaseMs: number;
    floorDb: number;
  }) => void;
  onCaptureNoise: () => NoiseProfile | null;
  onApplyNoise: (strength: number) => void;
  onVocalRemove: () => void;
  onVocalIsolate: () => void;
  onApplyReverb: (params: {
    roomSize: number;
    damping: number;
    wetMix: number;
  }) => void;
  onApplyDelay: (params: {
    delayMs: number;
    feedback: number;
    pingPong: boolean;
    wetMix: number;
  }) => void;
  onApplySaturation: (params: {
    driveDb: number;
    warmth: number;
    mix: number;
  }) => void;
  onApplyChorus: (params: {
    rateHz: number;
    depthMs: number;
    wetMix: number;
  }) => void;
  onApplyPitch: (semitones: number) => void;
  onApplyTimeStretch: (tempoFactor: number) => void;
  onApplyWidth: (widthPct: number) => void;
  onApplyPan: (pan: number) => void;
  onSwapChannels: () => void;
  onApplySpeed: (factor: number) => void;
  onGenerateTrack: (opts: {
    kind: SignalKind;
    durationSec: number;
    freqHz: number;
    amplitudeDb: number;
  }) => void;
}

interface EffectsRackProps extends EffectsRackCallbacks {
  t: Dictionary;
}

function formatBand(hz: number): string {
  return hz >= 1000 ? `${hz / 1000}k` : `${hz}`;
}

const RECIPE_ORDER: QuickRecipeId[] = [
  "routenote",
  "streaming",
  "podcast",
  "warm_master",
  "karaoke",
  "vocal_iso",
];

export function EffectsRack(props: EffectsRackProps) {
  const { t, hasTrack, hasSelection, hasClipboard, hasNoiseProfile } = props;
  const [tab, setTab] = useState<RackTab>("quick");

  // Edit controls
  const [fadeCurve, setFadeCurve] = useState<FadeCurve>("cosine");

  // EQ & De-Esser controls
  const [eqGains, setEqGains] = useState<number[]>(EQ_PRESETS[0].gains.slice());
  const [hpfHz, setHpfHz] = useState(80);
  const [lpfHz, setLpfHz] = useState(16000);
  const [mainsHz, setMainsHz] = useState<50 | 60>(50);
  const [deessFreq, setDeessFreq] = useState(6500);
  const [deessThresh, setDeessThresh] = useState(-24);
  const [deessRed, setDeessRed] = useState(8);

  // Dynamics & Multiband controls
  const [ampDb, setAmpDb] = useState(3);
  const [normDb, setNormDb] = useState(-1);
  const [removeDc, setRemoveDc] = useState(true);
  const [lufsTarget, setLufsTarget] = useState(-14);
  const [compThresh, setCompThresh] = useState(-18);
  const [compRatio, setCompRatio] = useState(4);
  const [compAttack, setCompAttack] = useState(10);
  const [compRelease, setCompRelease] = useState(120);
  const [compMakeup, setCompMakeup] = useState(2);
  const [mbLow, setMbLow] = useState(0);
  const [mbMid, setMbMid] = useState(0);
  const [mbHigh, setMbHigh] = useState(0);
  const [mbAmount, setMbAmount] = useState(0.5);
  const [limitCeiling, setLimitCeiling] = useState(-1);
  const [gateThresh, setGateThresh] = useState(-45);
  const [gateFloor, setGateFloor] = useState(-36);

  // Space, FX, Pitch & Time controls
  const [revRoom, setRevRoom] = useState(0.55);
  const [revDamp, setRevDamp] = useState(0.45);
  const [revMix, setRevMix] = useState(0.25);
  const [delMs, setDelMs] = useState(320);
  const [delFb, setDelFb] = useState(0.38);
  const [delMix, setDelMix] = useState(0.25);
  const [delPingPong, setDelPingPong] = useState(true);
  const [satDrive, setSatDrive] = useState(4);
  const [satWarmth, setSatWarmth] = useState(0.4);
  const [satMix, setSatMix] = useState(0.45);
  const [chorusRate, setChorusRate] = useState(1.2);
  const [chorusDepth, setChorusDepth] = useState(3.5);
  const [chorusMix, setChorusMix] = useState(0.35);
  const [pitchSt, setPitchSt] = useState(0);
  const [tempoFactor, setTempoFactor] = useState(1.0);
  const [widthPct, setWidthPct] = useState(100);
  const [panVal, setPanVal] = useState(0);
  const [speedFactor, setSpeedFactor] = useState(1.0);

  // Noise controls
  const [noiseStrength, setNoiseStrength] = useState(0.65);

  // Generator controls
  const [sigKind, setSigKind] = useState<SignalKind>("sine");
  const [sigDur, setSigDur] = useState(4);
  const [sigFreq, setSigFreq] = useState(440);
  const [sigAmp, setSigAmp] = useState(-12);

  const btnCls =
    "focus-ring interactive-control min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40";
  const primaryBtnCls =
    "focus-ring interactive-control min-h-[40px] rounded-[var(--radius-control)] bg-[var(--ink)] px-3 text-xs font-medium text-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-40";

  const tabs: Array<{ id: RackTab; label: string }> = [
    { id: "quick", label: t.daw.tabs.quick },
    { id: "edit", label: t.daw.tabs.edit },
    { id: "eq", label: t.daw.tabs.eq },
    { id: "dynamics", label: t.daw.tabs.dynamics },
    { id: "space", label: t.daw.tabs.space },
    { id: "noise", label: t.daw.tabs.noise },
    { id: "generate", label: t.daw.tabs.generate },
  ];

  return (
    <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex overflow-x-auto border-b border-[var(--border)] px-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`focus-ring shrink-0 border-b-2 px-3 py-3 text-xs font-medium ${
              tab === item.id
                ? "border-[var(--accent)] text-[var(--ink)]"
                : "border-transparent text-[var(--ink-muted)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {tab === "quick" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {RECIPE_ORDER.map((id) => {
              const info = t.daw.recipes[id];
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!hasTrack}
                  onClick={() => props.onQuickRecipe(id)}
                  className="focus-ring interactive-control flex flex-col items-start gap-1 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] p-3 text-left disabled:cursor-not-allowed disabled:opacity-40 hover:border-[var(--ink)]"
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
        )}

        {tab === "edit" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!hasTrack || !hasSelection} onClick={props.onTrim} className={btnCls}>
                {t.daw.actions.trim}
              </button>
              <button type="button" disabled={!hasTrack || !hasSelection} onClick={props.onCut} className={btnCls}>
                {t.daw.actions.cut}
              </button>
              <button type="button" disabled={!hasTrack || !hasSelection} onClick={props.onCopy} className={btnCls}>
                {t.daw.actions.copy}
              </button>
              <button type="button" disabled={!hasTrack || !hasClipboard} onClick={props.onPaste} className={btnCls}>
                {t.daw.actions.paste}
              </button>
              <button type="button" disabled={!hasTrack || !hasSelection} onClick={props.onDuplicate} className={btnCls}>
                {t.daw.actions.duplicate}
              </button>
              <button type="button" disabled={!hasTrack} onClick={props.onSplitAtCursor} className={primaryBtnCls}>
                {t.daw.actions.splitAtCursor}
              </button>
              <button type="button" disabled={!hasTrack} onClick={props.onAutoTrimSilence} className={btnCls}>
                {t.daw.actions.autoTrimSilence}
              </button>
              <button type="button" disabled={!hasTrack} onClick={props.onSilence} className={btnCls}>
                {t.daw.actions.silence}
              </button>
              <button type="button" disabled={!hasTrack} onClick={props.onReverse} className={btnCls}>
                {t.daw.actions.reverse}
              </button>
              <button type="button" disabled={!hasTrack} onClick={props.onInvert} className={btnCls}>
                {t.daw.actions.invert}
              </button>
              <button type="button" disabled={!hasTrack} onClick={props.onDeClip} className={btnCls}>
                {t.daw.actions.declip}
              </button>
              <button type="button" disabled={!hasTrack} onClick={props.onTruncateSilence} className={btnCls}>
                {t.daw.actions.truncateSilence}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-3">
              <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                <span>{t.daw.labels.curve}</span>
                <select
                  value={fadeCurve}
                  onChange={(e) => setFadeCurve(e.target.value as FadeCurve)}
                  className="focus-ring min-h-[36px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]"
                >
                  <option value="linear">Linear</option>
                  <option value="cosine">Cosine</option>
                  <option value="exponential">Exponential</option>
                </select>
              </label>
              <button type="button" disabled={!hasTrack} onClick={() => props.onFade("in", fadeCurve)} className={btnCls}>
                {t.daw.actions.fadeIn}
              </button>
              <button type="button" disabled={!hasTrack} onClick={() => props.onFade("out", fadeCurve)} className={btnCls}>
                {t.daw.actions.fadeOut}
              </button>
            </div>
          </div>
        )}

        {tab === "eq" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {EQ_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setEqGains(preset.gains.slice())}
                    className="focus-ring min-h-[34px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--ink)]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!hasTrack}
                onClick={() => props.onApplyEq(eqGains)}
                className={primaryBtnCls}
              >
                {t.daw.actions.applyEq}
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
              {EQ_BANDS_HZ.map((hz, i) => (
                <div key={hz} className="flex flex-col items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--well)] p-2">
                  <span className="font-mono-tabular text-[10px] text-[var(--ink)]">
                    {eqGains[i] > 0 ? `+${eqGains[i]}` : eqGains[i]}
                  </span>
                  <input
                    type="range"
                    min="-12"
                    max="12"
                    step="0.5"
                    value={eqGains[i]}
                    aria-label={`${hz} Hz`}
                    onChange={(e) => {
                      const next = eqGains.slice();
                      next[i] = Number.parseFloat(e.target.value);
                      setEqGains(next);
                    }}
                    className="w-full accent-[var(--accent)]"
                  />
                  <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                    {formatBand(hz)}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-3">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span>HPF</span>
                  <input
                    type="number"
                    min={20}
                    max={400}
                    value={hpfHz}
                    onChange={(e) => setHpfHz(Number(e.target.value) || 80)}
                    className="font-mono-tabular w-20 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs text-[var(--ink)]"
                  />
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyHpf(hpfHz)} className={btnCls}>
                  {t.daw.actions.applyHpf}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span>LPF</span>
                  <input
                    type="number"
                    min={1000}
                    max={20000}
                    step={500}
                    value={lpfHz}
                    onChange={(e) => setLpfHz(Number(e.target.value) || 16000)}
                    className="font-mono-tabular w-24 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs text-[var(--ink)]"
                  />
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyLpf(lpfHz)} className={btnCls}>
                  {t.daw.actions.applyLpf}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <select
                  value={mainsHz}
                  onChange={(e) => setMainsHz(Number(e.target.value) === 60 ? 60 : 50)}
                  aria-label={t.daw.labels.mainsHz}
                  className="font-mono-tabular min-h-[36px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]"
                >
                  <option value={50}>50 Hz</option>
                  <option value={60}>60 Hz</option>
                </select>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyDeHum(mainsHz)} className={btnCls}>
                  {t.daw.actions.applyDeHum}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-4">
              <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
                <span>{t.daw.labels.deessFreq}</span>
                <input type="number" min={3000} max={11000} step={250} value={deessFreq} onChange={(e) => setDeessFreq(Number(e.target.value) || 6500)} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-[var(--ink)]" />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
                <span>{t.daw.labels.deessThresh}</span>
                <input type="number" min={-48} max={0} step={1} value={deessThresh} onChange={(e) => setDeessThresh(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-[var(--ink)]" />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
                <span>{t.daw.labels.deessRed}</span>
                <input type="number" min={1} max={18} step={1} value={deessRed} onChange={(e) => setDeessRed(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-[var(--ink)]" />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={!hasTrack}
                  onClick={() =>
                    props.onApplyDeEss({
                      freqHz: deessFreq,
                      thresholdDb: deessThresh,
                      maxReductionDb: deessRed,
                    })
                  }
                  className={`${btnCls} w-full`}
                >
                  {t.daw.actions.applyDeEss}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "dynamics" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-3 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs text-[var(--ink-muted)]">
                  {t.daw.labels.gainDb}: <span className="font-mono-tabular text-[var(--ink)]">{ampDb > 0 ? `+${ampDb}` : ampDb}</span>
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyAmplify(ampDb)} className={btnCls}>
                  {t.daw.actions.applyAmplify}
                </button>
              </div>
              <input type="range" min="-24" max="24" step="0.5" value={ampDb} onChange={(e) => setAmpDb(Number(e.target.value))} className="w-full accent-[var(--accent)]" />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span>{t.daw.labels.targetDb}</span>
                  <input type="number" step="0.5" max={0} min={-18} value={normDb} onChange={(e) => setNormDb(Number(e.target.value))} className="font-mono-tabular w-16 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--ink)]" />
                </label>
                <label className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                  <input type="checkbox" checked={removeDc} onChange={(e) => setRemoveDc(e.target.checked)} className="accent-[var(--accent)]" />
                  <span>{t.daw.labels.removeDc}</span>
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyPeakNorm(normDb, removeDc)} className={btnCls}>
                  {t.daw.actions.applyPeakNorm}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span>{t.daw.labels.targetLufs}</span>
                  <select value={lufsTarget} onChange={(e) => setLufsTarget(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--ink)]">
                    <option value={-14}>-14 LUFS</option>
                    <option value={-16}>-16 LUFS</option>
                    <option value={-11}>-11 LUFS</option>
                  </select>
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyLufsNorm(lufsTarget)} className={primaryBtnCls}>
                  {t.daw.actions.applyLufsNorm}
                </button>
              </div>

              <div className="space-y-2 border-t border-[var(--border)] pt-3 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                    <span>{t.daw.labels.mbLowGain}</span>
                    <input type="number" step="0.5" min={-6} max={6} value={mbLow} onChange={(e) => setMbLow(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                  </label>
                  <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                    <span>{t.daw.labels.mbMidGain}</span>
                    <input type="number" step="0.5" min={-6} max={6} value={mbMid} onChange={(e) => setMbMid(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                  </label>
                  <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                    <span>{t.daw.labels.mbHighGain}</span>
                    <input type="number" step="0.5" min={-6} max={6} value={mbHigh} onChange={(e) => setMbHigh(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                  </label>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex flex-1 items-center gap-2 text-[var(--ink-muted)]">
                    <span>{t.daw.labels.mbAmount}</span>
                    <input type="range" min="0" max="1" step="0.05" value={mbAmount} onChange={(e) => setMbAmount(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
                    <span className="font-mono-tabular w-8 text-right text-[var(--ink)]">{Math.round(mbAmount * 100)}%</span>
                  </label>
                  <button
                    type="button"
                    disabled={!hasTrack}
                    onClick={() =>
                      props.onApplyMultiband({
                        lowGainDb: mbLow,
                        midGainDb: mbMid,
                        highGainDb: mbHigh,
                        amount: mbAmount,
                      })
                    }
                    className={primaryBtnCls}
                  >
                    {t.daw.actions.applyMultiband}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.thresholdDb}</span>
                  <input type="number" value={compThresh} onChange={(e) => setCompThresh(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.ratio}</span>
                  <input type="number" step="0.5" min={1} max={20} value={compRatio} onChange={(e) => setCompRatio(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.makeupDb}</span>
                  <input type="number" step="0.5" value={compMakeup} onChange={(e) => setCompMakeup(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.attackMs}</span>
                  <input type="number" min={1} max={200} value={compAttack} onChange={(e) => setCompAttack(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.releaseMs}</span>
                  <input type="number" min={10} max={1000} value={compRelease} onChange={(e) => setCompRelease(Number(e.target.value))} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                </label>
                <div className="flex items-end">
                  <button
                    type="button"
                    disabled={!hasTrack}
                    onClick={() =>
                      props.onApplyCompressor({
                        thresholdDb: compThresh,
                        ratio: compRatio,
                        attackMs: compAttack,
                        releaseMs: compRelease,
                        makeupGainDb: compMakeup,
                      })
                    }
                    className={`${btnCls} w-full`}
                  >
                    {t.daw.actions.applyComp}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
                <label className="flex items-center gap-2 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.ceilingDb}</span>
                  <input type="number" step="0.1" max={0} min={-12} value={limitCeiling} onChange={(e) => setLimitCeiling(Number(e.target.value))} className="font-mono-tabular w-16 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyLimiter(limitCeiling)} className={btnCls}>
                  {t.daw.actions.applyLimiter}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
                <label className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                  <span>Thr</span>
                  <input type="number" value={gateThresh} onChange={(e) => setGateThresh(Number(e.target.value))} className="font-mono-tabular w-14 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-[var(--ink)]" />
                </label>
                <label className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                  <span>Floor</span>
                  <input type="number" value={gateFloor} onChange={(e) => setGateFloor(Number(e.target.value))} className="font-mono-tabular w-14 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-[var(--ink)]" />
                </label>
                <button
                  type="button"
                  disabled={!hasTrack}
                  onClick={() =>
                    props.onApplyGate({
                      thresholdDb: gateThresh,
                      attackMs: 5,
                      holdMs: 40,
                      releaseMs: 120,
                      floorDb: gateFloor,
                    })
                  }
                  className={btnCls}
                >
                  {t.daw.actions.applyGate}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "space" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-3 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.reverbRoom}</span>
                  <input type="range" min="0.1" max="0.95" step="0.05" value={revRoom} onChange={(e) => setRevRoom(Number(e.target.value))} className="accent-[var(--accent)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.reverbDamp}</span>
                  <input type="range" min="0.1" max="0.95" step="0.05" value={revDamp} onChange={(e) => setRevDamp(Number(e.target.value))} className="accent-[var(--accent)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.reverbMix}</span>
                  <input type="range" min="0.05" max="0.9" step="0.05" value={revMix} onChange={(e) => setRevMix(Number(e.target.value))} className="accent-[var(--accent)]" />
                </label>
              </div>
              <button type="button" disabled={!hasTrack} onClick={() => props.onApplyReverb({ roomSize: revRoom, damping: revDamp, wetMix: revMix })} className={`${btnCls} w-full`}>
                {t.daw.actions.applyReverb}
              </button>

              <div className="grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-3">
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.delayMs}</span>
                  <input type="number" min={20} max={1500} step={10} value={delMs} onChange={(e) => setDelMs(Number(e.target.value) || 320)} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.delayFeedback}</span>
                  <input type="range" min="0" max="0.8" step="0.05" value={delFb} onChange={(e) => setDelFb(Number(e.target.value))} className="mt-2 accent-[var(--accent)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.delayMix}</span>
                  <input type="range" min="0.05" max="0.9" step="0.05" value={delMix} onChange={(e) => setDelMix(Number(e.target.value))} className="mt-2 accent-[var(--accent)]" />
                </label>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                  <input type="checkbox" checked={delPingPong} onChange={(e) => setDelPingPong(e.target.checked)} className="accent-[var(--accent)]" />
                  <span>{t.daw.labels.delayPingPong}</span>
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyDelay({ delayMs: delMs, feedback: delFb, pingPong: delPingPong, wetMix: delMix })} className={btnCls}>
                  {t.daw.actions.applyDelay}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-3">
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.satDrive}</span>
                  <input type="range" min="0" max="15" step="0.5" value={satDrive} onChange={(e) => setSatDrive(Number(e.target.value))} className="accent-[var(--accent)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.satWarmth}</span>
                  <input type="range" min="0" max="1" step="0.05" value={satWarmth} onChange={(e) => setSatWarmth(Number(e.target.value))} className="accent-[var(--accent)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.satMix}</span>
                  <input type="range" min="0.05" max="1" step="0.05" value={satMix} onChange={(e) => setSatMix(Number(e.target.value))} className="accent-[var(--accent)]" />
                </label>
              </div>
              <button type="button" disabled={!hasTrack} onClick={() => props.onApplySaturation({ driveDb: satDrive, warmth: satWarmth, mix: satMix })} className={`${btnCls} w-full`}>
                {t.daw.actions.applySaturation}
              </button>
            </div>

            <div className="space-y-3 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.chorusRate}</span>
                  <input type="number" min={0.1} max={5} step={0.1} value={chorusRate} onChange={(e) => setChorusRate(Number(e.target.value) || 1.2)} className="font-mono-tabular rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.chorusDepth}</span>
                  <input type="range" min="0.5" max="7" step="0.5" value={chorusDepth} onChange={(e) => setChorusDepth(Number(e.target.value))} className="mt-2 accent-[var(--accent)]" />
                </label>
                <label className="flex flex-col gap-1 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.chorusMix}</span>
                  <input type="range" min="0.05" max="0.9" step="0.05" value={chorusMix} onChange={(e) => setChorusMix(Number(e.target.value))} className="mt-2 accent-[var(--accent)]" />
                </label>
              </div>
              <button type="button" disabled={!hasTrack} onClick={() => props.onApplyChorus({ rateHz: chorusRate, depthMs: chorusDepth, wetMix: chorusMix })} className={`${btnCls} w-full`}>
                {t.daw.actions.applyChorus}
              </button>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <label className="flex flex-1 items-center gap-2 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.pitchSemitones}</span>
                  <input type="range" min="-12" max="12" step="1" value={pitchSt} onChange={(e) => setPitchSt(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
                  <span className="font-mono-tabular w-9 text-right text-[var(--ink)]">{pitchSt > 0 ? `+${pitchSt}` : pitchSt}</span>
                </label>
                <button type="button" disabled={!hasTrack || pitchSt === 0} onClick={() => props.onApplyPitch(pitchSt)} className={primaryBtnCls}>
                  {t.daw.actions.applyPitch}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="flex flex-1 items-center gap-2 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.tempoFactor}</span>
                  <input type="range" min="0.5" max="2" step="0.05" value={tempoFactor} onChange={(e) => setTempoFactor(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
                  <span className="font-mono-tabular w-11 text-right text-[var(--ink)]">{tempoFactor.toFixed(2)}x</span>
                </label>
                <button type="button" disabled={!hasTrack || tempoFactor === 1} onClick={() => props.onApplyTimeStretch(tempoFactor)} className={primaryBtnCls}>
                  {t.daw.actions.applyTimeStretch}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <label className="flex flex-1 items-center gap-2 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.widthPct}</span>
                  <input type="range" min="0" max="180" step="5" value={widthPct} onChange={(e) => setWidthPct(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
                  <span className="font-mono-tabular w-10 text-right text-[var(--ink)]">{widthPct}%</span>
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplyWidth(widthPct)} className={btnCls}>
                  {t.daw.actions.applyWidth}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[var(--ink-muted)]">
                  <span>{t.daw.pan}</span>
                  <input type="range" min="-1" max="1" step="0.05" value={panVal} onChange={(e) => setPanVal(Number(e.target.value))} className="w-20 accent-[var(--accent)]" />
                  <span className="font-mono-tabular w-9 text-right text-[var(--ink)]">{panVal.toFixed(2)}</span>
                </label>
                <div className="flex gap-2">
                  <button type="button" disabled={!hasTrack} onClick={() => props.onApplyPan(panVal)} className={btnCls}>
                    {t.daw.actions.applyPan}
                  </button>
                  <button type="button" disabled={!hasTrack} onClick={props.onSwapChannels} className={btnCls}>
                    {t.daw.actions.swapChannels}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="flex flex-1 items-center gap-2 text-[var(--ink-muted)]">
                  <span>{t.daw.labels.speedFactor}</span>
                  <input type="range" min="0.5" max="2" step="0.05" value={speedFactor} onChange={(e) => setSpeedFactor(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
                  <span className="font-mono-tabular w-11 text-right text-[var(--ink)]">{speedFactor.toFixed(2)}x</span>
                </label>
                <button type="button" disabled={!hasTrack} onClick={() => props.onApplySpeed(speedFactor)} className={btnCls}>
                  {t.daw.actions.applySpeed}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "noise" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-3 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
              <p className="text-[var(--ink-muted)]">
                {hasNoiseProfile ? t.daw.labels.noiseReady : t.daw.labels.noiseMissing}
              </p>
              <label className="flex items-center justify-between text-[var(--ink-muted)]">
                <span>{t.daw.labels.strength}</span>
                <span className="font-mono-tabular text-[var(--ink)]">{Math.round(noiseStrength * 100)}%</span>
              </label>
              <input type="range" min="0.1" max="1" step="0.05" value={noiseStrength} onChange={(e) => setNoiseStrength(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!hasTrack || !hasSelection} onClick={props.onCaptureNoise} className={btnCls}>
                  {t.daw.actions.captureNoise}
                </button>
                <button type="button" disabled={!hasTrack || !hasNoiseProfile} onClick={() => props.onApplyNoise(noiseStrength)} className={primaryBtnCls}>
                  {t.daw.actions.applyNoise}
                </button>
              </div>
            </div>

            <div className="space-y-3 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
              <p className="font-medium text-[var(--ink)]">
                {t.daw.recipes.karaoke.label} / {t.daw.recipes.vocal_iso.label}
              </p>
              <p className="text-[var(--ink-muted)]">
                {t.daw.recipes.karaoke.desc}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!hasTrack} onClick={props.onVocalRemove} className={btnCls}>
                  {t.daw.actions.vocalRemove}
                </button>
                <button type="button" disabled={!hasTrack} onClick={props.onVocalIsolate} className={primaryBtnCls}>
                  {t.daw.actions.vocalIsolate}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "generate" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
              <span>{t.daw.labels.signalType}</span>
              <select value={sigKind} onChange={(e) => setSigKind(e.target.value as SignalKind)} className="min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]">
                <option value="sine">Sine</option>
                <option value="square">Square</option>
                <option value="sawtooth">Sawtooth</option>
                <option value="white">White noise</option>
                <option value="pink">Pink noise</option>
                <option value="chirp">Chirp sweep</option>
                <option value="silence">Silence</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
              <span>{t.daw.labels.durationSec}</span>
              <input type="number" min={0.5} max={60} step={0.5} value={sigDur} onChange={(e) => setSigDur(Number(e.target.value) || 4)} className="font-mono-tabular min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]" />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
              <span>{t.daw.labels.freqHz}</span>
              <input type="number" min={20} max={20000} value={sigFreq} onChange={(e) => setSigFreq(Number(e.target.value) || 440)} className="font-mono-tabular min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]" />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
              <span>{t.daw.labels.ampDb}</span>
              <input type="number" min={-60} max={0} step={1} value={sigAmp} onChange={(e) => setSigAmp(Number(e.target.value))} className="font-mono-tabular min-h-[40px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]" />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() =>
                  props.onGenerateTrack({
                    kind: sigKind,
                    durationSec: sigDur,
                    freqHz: sigFreq,
                    amplitudeDb: sigAmp,
                  })
                }
                className={`${primaryBtnCls} w-full`}
              >
                {t.daw.actions.generateTrack}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
