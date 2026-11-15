"use client";

import { useState } from "react";
import { ArrowRight, CheckCheck, RefreshCw } from "lucide-react";
import { ReadinessScore } from "@/lib/types";

/** One colour per dimension, in order. Each bar is also labelled, so colour is never the only cue. */
const BAR_COLOURS = ["bg-ember", "bg-plum", "bg-ok", "bg-brand", "bg-ink"];
const BAR_MAX_PX = 84;

export function readinessLabel(overall: number) {
  return overall >= 80 ? "Strong" : overall >= 60 ? "On track" : overall >= 40 ? "Building up" : "Just starting";
}

/**
 * Readiness: the overall score, one bar per dimension (height = score out of its maximum), and the
 * feedback for whichever bar is selected.
 */
export default function ReadinessScoreCard({
  readiness,
  onRefresh,
  refreshing,
}: {
  readiness: ReadinessScore;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = readiness.dimensions.find((d) => d.id === openId) ?? null;

  return (
    <div className="rounded-3xl bg-white p-6 sm:p-8">
      {/* Header: title and note on the left, Refresh pinned top right */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-hero text-lg font-bold text-ink sm:text-xl">Application readiness</h2>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate">
            <span className="font-semibold text-ink-soft">{readinessLabel(readiness.overall)}.</span> How prepared you are to apply. It is not a prediction of the outcome.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          aria-busy={refreshing}
          className="inline-flex min-h-touch shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold text-ink ring-1 ring-inset ring-rule-strong transition-colors hover:bg-lilac disabled:opacity-50"
        >
          <RefreshCw size={15} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
          <span className="hidden sm:inline">{refreshing ? "Recalculating" : "Refresh"}</span>
          <span className="sr-only sm:hidden">{refreshing ? "Recalculating" : "Refresh score"}</span>
        </button>
      </div>

      {/* Score and bars, below a hairline */}
      <div className="mt-6 flex flex-col gap-4 border-t border-rule pt-6 sm:flex-row sm:items-end sm:gap-10 sm:pt-8">
        <div className="shrink-0 sm:w-28 sm:pb-9" role="img" aria-label={`Readiness score ${readiness.overall} out of 100`}>
          <p className="font-hero text-5xl font-bold leading-none text-ink sm:text-6xl">{readiness.overall}</p>
          <p className="mt-2 text-sm text-slate">Out of 100</p>
        </div>

        <ul className="grid flex-1 grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-5 sm:gap-x-6" aria-label="Score by area. Choose one for details.">
          {readiness.dimensions.map((d, i) => {
            const pct = d.max > 0 ? d.score / d.max : 0;
            const selected = openId === d.id;
            return (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(selected ? null : d.id)}
                  aria-expanded={selected}
                  aria-controls="readiness-detail"
                  aria-label={`${d.label}: ${d.score} out of ${d.max}`}
                  className={`flex w-full flex-col items-center rounded-2xl px-2 pb-3 pt-2 transition-colors ${selected ? "bg-lilac" : "hover:bg-lilac/60"}`}
                >
                  {/* Same-height track for every bar, so bars, numbers and labels line up */}
                  <span className="flex h-28 w-full flex-col items-center justify-end" aria-hidden="true">
                    <span className="text-xs tabular-nums text-ink-soft">{d.score}/{d.max}</span>
                    <span
                      className={`mt-1.5 block w-full max-w-16 rounded-xl ${BAR_COLOURS[i % BAR_COLOURS.length]}`}
                      style={{ height: `${Math.max(14, Math.round(pct * BAR_MAX_PX))}px` }}
                    />
                  </span>
                  <span className={`mt-2.5 text-center text-xs ${selected ? "font-semibold text-ink" : "text-slate"}`} aria-hidden="true">
                    {d.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div id="readiness-detail" aria-live="polite">
        {open && (
          <div className="mt-6 rounded-2xl bg-lilac px-5 py-4">
            <p className="font-hero text-sm font-semibold text-ink">{open.label} · {open.score}/{open.max}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{open.feedback}</p>
            {open.actions.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {open.actions.map((a, i) => (
                  <li key={i} className="flex gap-2 text-sm text-plum">
                    <ArrowRight size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <p className="mt-6 border-t border-rule pt-5 text-xs leading-relaxed text-slate">
        Last updated {new Date(readiness.generatedAt).toLocaleDateString("en-GB")}. Committees make the final call, so this score measures your preparation, not your odds.
      </p>
    </div>
  );
}

const IMPACT_LABEL = { high: "High impact", medium: "Medium impact", low: "Low impact" } as const;

/** The readiness score's top actions, as a short list (the dashboard's right-hand panel). */
export function ReadinessActions({ readiness }: { readiness: ReadinessScore | null }) {
  if (!readiness || readiness.topActions.length === 0) {
    return <p className="text-sm leading-relaxed text-ink-soft">Your next steps appear here once your readiness score is calculated.</p>;
  }
  return (
    <ul className="space-y-4">
      {readiness.topActions.map((item, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rule">
            <CheckCheck size={14} className="text-ok" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs leading-snug text-ink">{item.action}</p>
            <p className="mt-1 text-[10px] text-slate">{IMPACT_LABEL[item.impact]}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
