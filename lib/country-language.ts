/**
 * Country guides store the application language as a sentence, e.g. "German or English (depends on programme)"
 * or "French (primary); some master's programmes in English". These helpers reduce it to the languages alone.
 */
export function shortLanguage(raw: string): string {
  return raw
    .split(";")[0]
    .replace(/\s*\(.*?\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Distinct languages across all guides, e.g. ["English", "German", "French"]. */
export function distinctLanguages(raws: string[]): string[] {
  const set = new Set<string>();
  for (const raw of raws) {
    for (const part of shortLanguage(raw).split(/\s+or\s+|,\s*/i)) {
      const lang = part.trim();
      if (lang) set.add(lang);
    }
  }
  return [...set];
}
