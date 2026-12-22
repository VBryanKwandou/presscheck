export function sanitizeTrackBaseName(filename: string): string {
  const dot = filename.lastIndexOf(".");
  const rawBase = dot > 0 ? filename.slice(0, dot) : filename;
  let base = rawBase.replace(/\(\s*(\d+)\s*\)\s*$/, "_$1");
  base = base.replace(/['’`]/g, "");
  base = base.replace(/[^a-zA-Z0-9]+/g, "_");
  base = base.replace(/_+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
  return base || "track";
}

export function isRouteNoteCleanFilename(filename: string): boolean {
  return /^[a-z0-9_]+\.(flac|mp3)$/.test(filename);
}

export function deduplicateBaseName(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let idx = 2;
  while (used.has(`${base}_${idx}`)) {
    idx += 1;
  }
  const unique = `${base}_${idx}`;
  used.add(unique);
  return unique;
}
