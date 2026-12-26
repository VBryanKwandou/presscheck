"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, ImageIcon } from "lucide-react";
import { Dictionary } from "@/lib/i18n";
import {
  ArtworkInspection,
  CropMode,
  ExportedCover,
  inspectCoverImage,
  renderRouteNoteCover,
} from "@/lib/artwork-studio";

interface ArtworkStudioProps {
  t: Dictionary;
}

export function ArtworkStudio({ t }: ArtworkStudioProps) {
  const [info, setInfo] = useState<ArtworkInspection | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [cropMode, setCropMode] = useState<CropMode>("cover");
  const [quality, setQuality] = useState(0.92);
  const [exported, setExported] = useState<ExportedCover | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!bitmap || !info) return;
    let active = true;
    renderRouteNoteCover(bitmap, cropMode, quality, info.fileName)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.previewUrl);
          return;
        }
        setExported((prev) => {
          if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
          return res;
        });
      })
      .catch(() => {
        if (active) setErrorMsg("Failed to render 3000 x 3000 JPEG.");
      });
    return () => {
      active = false;
    };
  }, [bitmap, info, cropMode, quality]);

  useEffect(() => {
    return () => {
      if (exported?.previewUrl) {
        URL.revokeObjectURL(exported.previewUrl);
      }
    };
  }, [exported]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const inspected = await inspectCoverImage(file);
      setBitmap(inspected.bitmap);
      setInfo(inspected.info);
    } catch {
      setErrorMsg("Could not decode image file.");
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
          {t.artwork.heading}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--ink-muted)]">
          {t.artwork.lead}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Controls */}
        <div className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4 lg:col-span-6">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files[0]).catch(() => {});
            }}
            className="rounded-[var(--radius-inner)] border border-dashed border-[var(--border)] bg-[var(--well)] p-4"
          >
            <div className="flex items-start gap-3">
              <ImageIcon size={18} className="mt-0.5 text-[var(--ink)]" />
              <div>
                <p className="text-sm font-medium text-[var(--ink)]">
                  {t.artwork.dropPrompt}
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {t.artwork.dropSub}
                </p>
              </div>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]).catch(() => {});
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="focus-ring interactive-control mt-4 min-h-[48px] rounded-[var(--radius-inner)] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-ink)]"
            >
              {t.controls.selectCover}
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                {t.artwork.cropMode}
              </label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCropMode("cover")}
                  className={`focus-ring min-h-[44px] rounded-[var(--radius-inner)] border px-3 text-xs font-medium ${
                    cropMode === "cover"
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                      : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                  }`}
                >
                  {t.artwork.cropCover}
                </button>
                <button
                  type="button"
                  onClick={() => setCropMode("contain")}
                  className={`focus-ring min-h-[44px] rounded-[var(--radius-inner)] border px-3 text-xs font-medium ${
                    cropMode === "contain"
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                      : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                  }`}
                >
                  {t.artwork.cropContain}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="jpeg-quality"
                  className="font-medium uppercase tracking-wider text-[var(--ink-muted)]"
                >
                  {t.artwork.qualityLabel}
                </label>
                <span className="font-mono-tabular text-[var(--ink)]">
                  {Math.round(quality * 100)}%
                </span>
              </div>
              <input
                id="jpeg-quality"
                type="range"
                min="0.7"
                max="0.98"
                step="0.02"
                value={quality}
                onChange={(e) => setQuality(Number.parseFloat(e.target.value))}
                className="mt-2 w-full accent-[var(--accent)]"
              />
            </div>

            <p className="text-xs text-[var(--ink-muted)]">
              {t.artwork.rulesNote}
            </p>
          </div>
        </div>

        {/* Right: Preview & Metrics */}
        <div className="flex flex-col justify-between rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4 lg:col-span-6">
          {errorMsg && (
            <div className="mb-3 rounded-[var(--radius-inner)] border border-[var(--fail)] px-3 py-2 text-xs text-[var(--fail)]">
              {errorMsg}
            </div>
          )}

          {!info ? (
            <div className="flex min-h-[260px] items-center justify-center rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--well)] p-6 text-center text-sm text-[var(--ink-muted)]">
              {t.artwork.emptyState}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row">
                {exported?.previewUrl && (
                  <img
                    src={exported.previewUrl}
                    alt={exported.fileName}
                    className="h-40 w-40 shrink-0 rounded-[var(--radius-inner)] border border-[var(--border)] object-cover"
                  />
                )}
                <dl className="flex-1 divide-y divide-[var(--border)] text-xs">
                  <div className="flex justify-between py-2">
                    <dt className="text-[var(--ink-muted)]">
                      {t.artwork.sourceDims}
                    </dt>
                    <dd className="font-mono-tabular text-[var(--ink)]">
                      {info.width} x {info.height} px
                    </dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[var(--ink-muted)]">
                      {t.artwork.outputDims}
                    </dt>
                    <dd className="font-mono-tabular text-[var(--ink)]">
                      3000 x 3000 px
                    </dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[var(--ink-muted)]">
                      {t.artwork.fileSize}
                    </dt>
                    <dd className="font-mono-tabular text-[var(--ink)]">
                      {exported
                        ? `${(exported.bytes / (1024 * 1024)).toFixed(2)} MB`
                        : "0.00 MB"}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[var(--ink-muted)]">
                      {t.artwork.colorSpace}
                    </dt>
                    <dd className="font-mono-tabular text-[var(--ink)]">
                      sRGB JPEG
                    </dd>
                  </div>
                </dl>
              </div>

              {info.needsUpscaleWarning && (
                <div className="flex items-start gap-2 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--well)] px-3 py-2 text-xs text-[var(--warn)]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{t.artwork.upscaleWarn}</span>
                </div>
              )}

              {exported && !exported.withinLimit && (
                <div className="flex items-start gap-2 rounded-[var(--radius-inner)] border border-[var(--fail)] px-3 py-2 text-xs text-[var(--fail)]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{t.artwork.sizeWarn}</span>
                </div>
              )}

              {exported && exported.withinLimit && (
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--pass)]">
                  <CheckCircle2 size={15} />
                  <span>{t.artwork.readyMsg}</span>
                </div>
              )}

              <button
                type="button"
                disabled={!exported || !exported.withinLimit}
                onClick={() => {
                  if (!exported) return;
                  const a = document.createElement("a");
                  a.href = exported.previewUrl;
                  a.download = exported.fileName;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                }}
                className="focus-ring interactive-control inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[var(--radius-inner)] bg-[var(--ink)] px-4 text-sm font-medium text-[var(--bg)] disabled:opacity-40"
              >
                <Download size={16} />
                <span>{t.controls.exportCover}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
