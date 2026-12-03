import type { CoachingOutput } from "./types";

/**
 * University programmes a student chose for a scholarship (Chevening, Swedish Institute and others ask for them).
 * Mirrors services/coachingService.ts on the backend so the page and the server agree on when coaching is out of date.
 */
export type Programme = { program?: string; school?: string };

export function cleanProgrammes(list?: Programme[] | null): Programme[] {
  return (list ?? [])
    .map((t) => ({ program: t.program?.trim() || undefined, school: t.school?.trim() || undefined }))
    .filter((t) => t.program || t.school);
}

export const programmeLabel = (t: Programme) => [t.program, t.school].filter(Boolean).join(" at ");

const key = (list?: Programme[] | null) =>
  cleanProgrammes(list).map((t) => `${(t.program ?? "").toLowerCase()}|${(t.school ?? "").toLowerCase()}`).join("\n");

/**
 * True when the saved programmes differ from the ones the coaching was written for. Coaching from before
 * Dec 2026 has no record of its programmes, so it is current only if its text names every saved programme
 * or its university.
 */
export function programmesChanged(coaching: CoachingOutput | null | undefined, saved?: Programme[] | null): boolean {
  if (!coaching) return false;
  const list = cleanProgrammes(saved);
  if (Array.isArray(coaching.targets)) return key(coaching.targets) !== key(list);
  if (!list.length) return false;
  const text = JSON.stringify(coaching).toLowerCase();
  return !list.every((t) => [t.program, t.school].some((s) => !!s && text.includes(s.toLowerCase())));
}
