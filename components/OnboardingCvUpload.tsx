"use client";

import { useRef, useState } from "react";
import { CircleX, CloudUpload, LoaderCircle, Trash2 } from "lucide-react";
import { FilePdfIcon } from "@/components/ui/FaIcons";
import { Alert } from "@/components/ui/States";
import { ApiError, postFormWithProgress } from "@/lib/api";

/** The API's default limit (SCHOLARS_MAX_CV_UPLOAD_MB on the server). */
const MAX_MB = 8;

type Phase =
  | { kind: "idle" }
  | { kind: "uploading"; file: File; loaded: number; total: number }
  | { kind: "reading"; file: File }
  | { kind: "done"; file: File; unchanged: boolean };

const kb = (n: number) => `${Math.max(1, Math.round(n / 1024)).toLocaleString("en-GB")} KB`;

/**
 * Onboarding step 3, upload view: drop or pick a PDF, watch it upload, then the API reads it.
 * Same endpoint as /cv (POST /cv/upload, field "cv"). `onClose` returns to the step intro.
 */
export default function OnboardingCvUpload({
  onClose,
  onProceed,
  onUploaded,
}: {
  onClose: () => void;
  onProceed: () => void;
  onUploaded: () => Promise<void> | void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const abortRef = useRef<(() => void) | null>(null);

  async function start(file: File) {
    setError(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("That file is not a PDF. Save your CV as a PDF and choose it again.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB, so try exporting a smaller PDF.`);
      return;
    }
    const form = new FormData();
    form.append("cv", file);
    setPhase({ kind: "uploading", file, loaded: 0, total: file.size });
    const { promise, abort } = postFormWithProgress<{ unchanged?: boolean }>("/cv/upload", form, (loaded, total) => {
      // Once every byte is sent the server still has to read the CV, which takes a few seconds.
      setPhase(loaded >= total ? { kind: "reading", file } : { kind: "uploading", file, loaded, total });
    });
    abortRef.current = abort;
    try {
      const data = await promise;
      await onUploaded();
      setPhase({ kind: "done", file, unchanged: !!data?.unchanged });
    } catch (err) {
      setPhase({ kind: "idle" });
      if (!(err instanceof ApiError && err.message === "Upload cancelled.")) {
        setError(err instanceof ApiError ? err.message : "Couldn't process that CV. Please try again.");
      }
    } finally {
      abortRef.current = null;
      if (input.current) input.current.value = "";
    }
  }

  function pick(files: FileList | null) {
    const f = files?.[0];
    if (f) start(f);
  }

  const busy = phase.kind === "uploading" || phase.kind === "reading";

  return (
    <div className="rounded-3xl bg-forest-soft">
      {/* Panel header */}
      <div className="flex items-start gap-4 border-b border-rule-strong px-5 py-5 sm:px-8">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-rule-strong">
          <CloudUpload size={22} className="text-ink-soft" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-hero text-lg text-ink">Upload your CV</p>
          <p className="text-sm text-slate">One PDF, up to {MAX_MB} MB.</p>
        </div>
        <button
          type="button"
          onClick={() => { abortRef.current?.(); onClose(); }}
          aria-label="Close the uploader"
          className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate transition-colors hover:bg-white hover:text-ink"
        >
          <CircleX size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="px-5 py-6 sm:px-8 sm:py-8">
        {phase.kind === "idle" && (
          <label
            htmlFor="onb-cv"
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files); }}
            className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragging ? "border-plum bg-lilac" : "border-control bg-white hover:border-plum"
            }`}
          >
            <CloudUpload size={28} className="text-ink-soft" aria-hidden="true" />
            <span className="mt-4 font-hero text-base text-ink">Choose a file or drag and drop it here</span>
            <span className="mt-1 text-sm text-slate">PDF only, up to {MAX_MB} MB</span>
            <span className="mt-4 inline-flex min-h-touch items-center rounded-lg px-5 text-sm font-semibold text-ink ring-1 ring-inset ring-control">
              Browse file
            </span>
            <input id="onb-cv" ref={input} type="file" accept="application/pdf" className="sr-only" onChange={(e) => pick(e.target.files)} />
          </label>
        )}

        {phase.kind !== "idle" && (
          <div className="rounded-2xl bg-plum/10 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <FilePdfIcon size={36} className="shrink-0 text-danger" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-hero text-base text-ink">{phase.file.name}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft" aria-live="polite">
                  {phase.kind === "uploading" && (
                    <>
                      <span>{kb(phase.loaded)} of {kb(phase.total)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <LoaderCircle size={14} className="animate-spin text-info" aria-hidden="true" /> Uploading
                      </span>
                    </>
                  )}
                  {phase.kind === "reading" && (
                    <span className="inline-flex items-center gap-1.5">
                      <LoaderCircle size={14} className="animate-spin text-info" aria-hidden="true" /> Reading your CV. This takes a few seconds.
                    </span>
                  )}
                  {phase.kind === "done" && (
                    <>
                      <span>{kb(phase.file.size)} of {kb(phase.file.size)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-ok" /> Completed
                      </span>
                    </>
                  )}
                </p>
              </div>
              {busy ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.()}
                  disabled={phase.kind === "reading"}
                  aria-label="Cancel upload"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate transition-colors hover:bg-white hover:text-ink disabled:opacity-40"
                >
                  <CircleX size={20} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPhase({ kind: "idle" })}
                  aria-label={`Remove ${phase.file.name} and choose another file`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate transition-colors hover:bg-white hover:text-danger"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              )}
            </div>

            {busy && (
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/70" aria-hidden="true">
                {phase.kind === "uploading" ? (
                  <div className="h-full rounded-full bg-info transition-[width] duration-150" style={{ width: `${Math.round((phase.loaded / Math.max(1, phase.total)) * 100)}%` }} />
                ) : (
                  <div className="h-full w-1/3 animate-indeterminate rounded-full bg-info" />
                )}
              </div>
            )}
          </div>
        )}

        {phase.kind === "done" && phase.unchanged && (
          <p className="mt-3 text-sm text-ink-soft">This is the same CV you uploaded before, so nothing changed.</p>
        )}

        {error && <Alert variant="danger" className="mt-4">{error}</Alert>}

        {phase.kind === "done" && (
          <div className="mt-8 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onProceed} className="inline-flex min-h-touch items-center rounded-lg bg-brand px-6 font-button text-sm font-semibold text-ink transition-colors hover:bg-brand-deep">
              Proceed
            </button>
            <button type="button" onClick={() => setPhase({ kind: "idle" })} className="inline-flex min-h-touch items-center rounded-lg px-6 font-button text-sm font-semibold text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-white">
              Re-upload
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
