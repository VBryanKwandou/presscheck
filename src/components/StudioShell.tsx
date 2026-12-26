"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AudioLines, BookOpen, ImageIcon, Moon, SlidersHorizontal, Sun } from "lucide-react";
import { DICTIONARY, Locale } from "@/lib/i18n";
import { detectLocaleLocal, resolveLocaleWithCloudflare } from "@/lib/locale-detect";
import { PresscheckLogo } from "./PresscheckLogo";
import { WorkstationStudio } from "./WorkstationStudio";
import { AudioStudio } from "./AudioStudio";
import { ArtworkStudio } from "./ArtworkStudio";
import { SpecReference } from "./SpecReference";

type TabId = "daw" | "audio" | "artwork" | "spec";

export function StudioShell() {
  const [tab, setTab] = useState<TabId>("daw");
  const [locale, setLocale] = useState<Locale>("en");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reqTab = params.get("tab");
    if (
      reqTab === "daw" ||
      reqTab === "audio" ||
      reqTab === "artwork" ||
      reqTab === "spec"
    ) {
      setTab(reqTab);
    }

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

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: "daw", label: t.nav.daw, icon: <SlidersHorizontal size={16} /> },
    { id: "audio", label: t.nav.audio, icon: <AudioLines size={16} /> },
    { id: "artwork", label: t.nav.artwork, icon: <ImageIcon size={16} /> },
    { id: "spec", label: t.nav.spec, icon: <BookOpen size={16} /> },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-24 text-[var(--ink)] sm:pb-12">
      {/* Top Studio Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="focus-ring rounded-[var(--radius-control)]">
              <PresscheckLogo />
            </Link>
            <nav
              aria-label="Primary"
              className="hidden items-center gap-1 sm:flex"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`focus-ring interactive-control inline-flex min-h-[40px] items-center gap-2 rounded-[var(--radius-inner)] px-3 text-sm font-medium ${
                    tab === item.id
                      ? "bg-[var(--ink)] text-[var(--bg)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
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

      {/* Main Workspace */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {tab === "daw" && <WorkstationStudio t={t} />}
        {tab === "audio" && <AudioStudio t={t} />}
        {tab === "artwork" && <ArtworkStudio t={t} />}
        {tab === "spec" && <SpecReference t={t} />}
      </main>

      <footer className="mx-auto max-w-6xl border-t border-[var(--border)] px-4 py-6 text-xs text-[var(--ink-muted)] sm:px-6">
        {t.footer.localNotice}
      </footer>

      {/* Mobile Compact Bottom Navigation (< 640px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-4 border-t border-[var(--border)] bg-[var(--surface)] sm:hidden"
      >
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`focus-ring flex min-h-[56px] flex-col items-center justify-center gap-1 text-xs font-medium ${
              tab === item.id
                ? "text-[var(--accent)]"
                : "text-[var(--ink-muted)]"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
