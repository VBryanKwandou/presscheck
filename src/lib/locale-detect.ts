import type { Locale } from "./i18n";

export const CF_GEO_ENDPOINT =
  process.env.NEXT_PUBLIC_CF_GEO_URL ||
  "https://presscheck-geo.atlasquant-edge.workers.dev";

const ID_TIMEZONES = new Set([
  "Asia/Jakarta",
  "Asia/Makassar",
  "Asia/Jayapura",
  "Asia/Pontianak",
]);

export function detectLocaleLocal(): Locale {
  if (typeof window === "undefined") return "en";

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && ID_TIMEZONES.has(tz)) {
      return "id";
    }
  } catch {
    // Ignore Intl errors in restricted runtimes
  }

  try {
    const langs = navigator.languages?.length
      ? navigator.languages
      : [navigator.language];
    for (const lang of langs) {
      if (/^id(-|$)/i.test(lang || "")) {
        return "id";
      }
    }
  } catch {
    // Ignore navigator errors
  }

  return "en";
}

export async function resolveLocaleWithCloudflare(
  externalSignal?: AbortSignal
): Promise<Locale | null> {
  if (typeof window === "undefined") return null;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 2500);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timeoutId);
      return null;
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(CF_GEO_ENDPOINT, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { locale?: unknown } | null;
    if (data && (data.locale === "id" || data.locale === "en")) {
      return data.locale;
    }
    return null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}
