"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Moon, Sun } from "lucide-react";
import { DICTIONARY, Locale } from "@/lib/i18n";
import { detectLocaleLocal, resolveLocaleWithCloudflare } from "@/lib/locale-detect";
import { PresscheckLogo } from "./PresscheckLogo";
import { HeroConsoleCanvas } from "./HeroConsoleCanvas";

const GITHUB_URL = "https://github.com/VBryanKwandou/presscheck";

export function LandingPage() {
  const [locale, setLocale] = useState<Locale>("en");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const savedTheme = localStorage.getItem("presscheck_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
      document.documentElement.setAttribute("data-theme", savedTheme);
    }

    const savedLocale = localStorage.getItem("presscheck_locale");
    if (savedLocale === "en" || savedLocale === "id") {
      setLocale(savedLocale);
      return;
    }

    setLocale(detectLocaleLocal());
    const controller = new AbortController();
    resolveLocaleWithCloudflare(controller.signal).then((remote) => {
      if (remote && !localStorage.getItem("presscheck_locale")) {
        setLocale(remote);
      }
    });
    return () => controller.abort();
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("presscheck_theme", next);
  };

  const selectLocale = (next: Locale) => {
    setLocale(next);
    localStorage.setItem("presscheck_locale", next);
  };

  const t = DICTIONARY[locale];
  const l = t.landing;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="focus-ring rounded-[var(--radius-control)]">
              <PresscheckLogo />
            </Link>
            <nav aria-label="Primary" className="hidden items-center gap-4 text-sm sm:flex">
              <Link
                href="/studio?tab=daw"
                className="focus-ring text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                {l.nav.studio}
              </Link>
              <Link
                href="/studio?tab=audio"
                className="focus-ring text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                {l.nav.batch}
              </Link>
              <Link
                href="/studio?tab=artwork"
                className="focus-ring text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                {l.nav.artwork}
              </Link>
              <Link
                href="/studio?tab=spec"
                className="focus-ring text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                {l.nav.spec}
              </Link>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <span>{l.nav.github}</span>
                <ArrowUpRight size={13} />
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={t.controls.langAuto}
              className="inline-flex rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--well)] p-0.5"
            >
              <button
                type="button"
                onClick={() => selectLocale("en")}
                className={`focus-ring min-h-[36px] rounded-[var(--radius-control)] px-2.5 text-xs font-medium ${
                  locale === "en"
                    ? "bg-[var(--surface)] text-[var(--ink)]"
                    : "text-[var(--ink-muted)]"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => selectLocale("id")}
                className={`focus-ring min-h-[36px] rounded-[var(--radius-control)] px-2.5 text-xs font-medium ${
                  locale === "id"
                    ? "bg-[var(--surface)] text-[var(--ink)]"
                    : "text-[var(--ink-muted)]"
                }`}
              >
                ID
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "light" ? t.controls.themeDark : t.controls.themeLight
              }
              className="focus-ring interactive-control inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-4 py-12 sm:px-6 sm:py-16">
        {/* Split Hero */}
        <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <p className="font-mono-tabular text-xs font-medium tracking-wider text-[var(--ink-muted)]">
              {l.hero.eyebrow}
            </p>
            <h1 className="max-w-xl text-3xl font-semibold leading-tight tracking-tight text-[var(--ink)] sm:text-4xl">
              {l.hero.title}
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-[var(--ink-muted)]">
              {l.hero.lead}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/studio"
                className="focus-ring interactive-control inline-flex min-h-[48px] items-center gap-2 rounded-[var(--radius-inner)] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)]"
              >
                <span>{l.hero.primaryCta}</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/studio?tab=spec"
                className="focus-ring interactive-control inline-flex min-h-[48px] items-center rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--ink)]"
              >
                {l.hero.secondaryCta}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroConsoleCanvas
              playLabel={l.hero.tonePlay}
              stopLabel={l.hero.toneStop}
              hint={l.hero.toneHint}
            />
          </div>
        </section>

        {/* Measured Capabilities Table */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--ink)]">
            {l.capabilities.heading}
          </h2>
          <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs text-[var(--ink-muted)]">
                  <th className="px-4 py-3 font-medium">
                    {l.capabilities.cols.module}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {l.capabilities.cols.spec}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {l.capabilities.cols.detail}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {l.capabilities.rows.map((row) => (
                  <tr key={row.module}>
                    <td className="px-4 py-3 font-medium text-[var(--ink)]">
                      {row.module}
                    </td>
                    <td className="font-mono-tabular whitespace-nowrap px-4 py-3 text-xs text-[var(--ink)]">
                      {row.spec}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-muted)]">
                      {row.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Four Workspaces Hairline Index */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--ink)]">
            {l.workspaces.heading}
          </h2>
          <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]">
            {l.workspaces.rows.map((ws) => (
              <li key={ws.index}>
                <Link
                  href={ws.href}
                  className="focus-ring flex flex-col justify-between gap-2 px-4 py-4 hover:bg-[var(--well)] sm:flex-row sm:items-center sm:gap-6"
                >
                  <div className="flex items-baseline gap-4">
                    <span className="font-mono-tabular text-xs font-medium text-[var(--accent)]">
                      {ws.index}
                    </span>
                    <span className="text-sm font-semibold text-[var(--ink)]">
                      {ws.title}
                    </span>
                  </div>
                  <p className="max-w-xl flex-1 text-xs text-[var(--ink-muted)]">
                    {ws.summary}
                  </p>
                  <ArrowRight size={15} className="shrink-0 text-[var(--ink-muted)]" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Signal Chain Strip */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--ink)]">
            {l.chain.heading}
          </h2>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {l.chain.steps.map((step) => (
              <li
                key={step}
                className="font-mono-tabular rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-xs font-medium text-[var(--ink)]"
              >
                {step}
              </li>
            ))}
          </ol>
        </section>

        {/* Privacy & Source Section */}
        <section className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-base font-semibold text-[var(--ink)]">
                {l.privacy.heading}
              </h2>
              <p className="text-sm text-[var(--ink-muted)]">{l.privacy.body}</p>
              <p className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                {l.privacy.headersLabel}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/studio"
                className="focus-ring interactive-control inline-flex min-h-[48px] items-center gap-2 rounded-[var(--radius-inner)] bg-[var(--ink)] px-5 text-sm font-medium text-[var(--bg)]"
              >
                <span>{l.hero.primaryCta}</span>
                <ArrowRight size={16} />
              </Link>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring interactive-control inline-flex min-h-[48px] items-center gap-2 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--ink)]"
              >
                <span>{l.privacy.repoCta}</span>
                <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl border-t border-[var(--border)] px-4 py-6 text-xs text-[var(--ink-muted)] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{t.footer.localNotice}</span>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring font-mono-tabular underline hover:text-[var(--ink)]"
          >
            VBryanKwandou/presscheck
          </a>
        </div>
      </footer>
    </div>
  );
}
