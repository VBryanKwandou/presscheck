"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Dictionary } from "@/lib/i18n";

interface SpecReferenceProps {
  t: Dictionary;
}

const CLI_CMD = `ffmpeg -i input.mp3 -map 0:a:0 -vn -map_metadata -1 -af "aresample=44100:resampler=soxr:precision=28:dither_method=triangular" -c:a flac -sample_fmt s16 -ar 44100 -ac 2 clean_track.flac`;

export function SpecReference({ t }: SpecReferenceProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(CLI_CMD).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
          {t.spec.heading}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--ink-muted)]">
          {t.spec.lead}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] lg:col-span-7">
          <div className="border-b border-[var(--border)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t.spec.audioTitle}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <tbody className="divide-y divide-[var(--border)]">
                {t.spec.audioRows.map((row) => (
                  <tr key={row.item}>
                    <td className="px-4 py-2.5 font-medium text-[var(--ink)]">
                      {row.item}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-[var(--ink)]">
                      {row.req}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ink-muted)]">
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {t.spec.metadataTitle}
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-[var(--ink-muted)]">
              {t.spec.metadataItems.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] px-4 py-3">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {t.spec.coverTitle}
              </h2>
            </div>
            <dl className="divide-y divide-[var(--border)] text-xs">
              {t.spec.coverRows.map((row) => (
                <div
                  key={row.item}
                  className="flex items-center justify-between gap-4 px-4 py-2.5"
                >
                  <dt className="text-[var(--ink-muted)]">{row.item}</dt>
                  <dd className="font-mono-tabular text-right font-medium text-[var(--ink)]">
                    {row.req}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4 lg:col-span-5">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {t.spec.uploadTitle}
          </h2>
          <ol className="mt-3 space-y-2 text-xs text-[var(--ink-muted)]">
            {t.spec.uploadSteps.map((step, i) => (
              <li key={step} className="flex items-start gap-2.5">
                <span className="font-mono-tabular font-semibold text-[var(--ink)]">
                  {i + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {t.spec.cliTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {t.spec.cliLead}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="focus-ring interactive-control inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)]"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? t.controls.copied : t.controls.copyCommand}</span>
            </button>
          </div>
          <pre className="font-mono-tabular mt-3 overflow-x-auto rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--well)] p-3 text-xs text-[var(--ink)]">
            <code>{CLI_CMD}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
