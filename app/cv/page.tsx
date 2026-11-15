"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Award,
  Briefcase,
  CircleX,
  CloudUpload,
  GraduationCap,
  HeartHandshake,
  Info,
  Languages,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { api, ApiError, postFormWithProgress } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CVData } from "@/lib/types";
import { Alert } from "@/components/ui/States";
import { FilePdfIcon } from "@/components/ui/FaIcons";
import { SkeletonPage } from "@/components/ui/Skeleton";

/** The API's default limit (SCHOLARS_MAX_CV_UPLOAD_MB on the server). */
const MAX_MB = 8;

type Phase =
  | { kind: "idle" }
  | { kind: "uploading"; file: File; loaded: number; total: number }
  | { kind: "reading"; file: File };

type Entry = CVData["experience"][number];

const kb = (n: number) => `${Math.max(1, Math.round(n / 1024)).toLocaleString("en-GB")} KB`;
const CARD = "rounded-3xl bg-white p-6 sm:p-8";
const CARD_TITLE = "flex items-center gap-2 font-hero text-lg font-bold text-ink sm:text-xl";

export default function CvPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const abortRef = useRef<(() => void) | null>(null);
  const parsedRef = useRef<HTMLDivElement>(null);

  const [cvData, setCvData] = useState<CVData | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<"updated" | "unchanged" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingCv, setLoadingCv] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    api
      .get<{ cvData: CVData }>("/cv")
      .then((data) => setCvData(data.cvData))
      .catch(() => setCvData(null))
      .finally(() => setLoadingCv(false));
  }, [user]);

  async function upload(file: File) {
    setError(null);
    setResult(null);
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
    const { promise, abort } = postFormWithProgress<{ cvData: CVData; unchanged?: boolean }>("/cv/upload", form, (loaded, total) => {
      // Once every byte is sent the server still has to read the CV, which takes a few seconds.
      setPhase(loaded >= total ? { kind: "reading", file } : { kind: "uploading", file, loaded, total });
    });
    abortRef.current = abort;
    try {
      const data = await promise;
      if (data?.cvData) setCvData(data.cvData);
      setResult(data?.unchanged ? "unchanged" : "updated");
      await refreshUser();
      setTimeout(() => parsedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (err) {
      if (!(err instanceof ApiError && err.message === "Upload cancelled.")) {
        setError(err instanceof ApiError ? err.message : "Couldn't process that CV. Please try again.");
      }
    } finally {
      setPhase({ kind: "idle" });
      abortRef.current = null;
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function pick(files: FileList | null) {
    const f = files?.[0];
    if (f) upload(f);
  }

  if (authLoading || loadingCv) return <SkeletonPage variant="form" />;

  const busy = phase.kind !== "idle";
  const dropHandlers = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (!busy) setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setDragging(false); if (!busy) pick(e.dataTransfer.files); },
  };
  const parsedOn = cvData?.parsedAt
    ? new Date(cvData.parsedAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : null;

  const fileInputEl = (
    <input
      id="cv-file"
      ref={fileInput}
      type="file"
      accept="application/pdf"
      onChange={(e) => pick(e.target.files)}
      disabled={busy}
      className="sr-only"
    />
  );

  return (
    <div className="min-h-screen bg-lilac px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <header className="font-hero">
          <p className="text-base text-ink-soft">Your record</p>
          <h1 className="mt-1 text-5xl font-bold leading-none tracking-tight text-ink sm:text-7xl">My CV</h1>
          <p className="mt-4 max-w-2xl font-sans text-sm leading-relaxed text-ink-soft sm:text-base">
            Your matches, coaching, essay reviews and mentor answers are all built from this. Upload a PDF and check what we read.
          </p>
        </header>

        {/* Upload: the whole card accepts a dropped PDF */}
        <section
          aria-labelledby="cv-upload-heading"
          {...dropHandlers}
          className={`mt-10 rounded-3xl bg-white p-6 transition-shadow sm:p-8 ${dragging ? "ring-2 ring-plum" : ""}`}
        >
          <h2 id="cv-upload-heading" className="sr-only">{cvData ? "Replace your CV" : "Upload your CV"}</h2>

          {busy ? (
            <div className="rounded-2xl bg-lilac p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <FilePdfIcon size={36} className="shrink-0 text-danger" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-hero text-base font-semibold text-ink">{phase.file.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft" aria-live="polite">
                    {phase.kind === "uploading" ? (
                      <>
                        <span>{kb(phase.loaded)} of {kb(phase.total)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1.5"><LoaderCircle size={14} className="animate-spin text-plum" aria-hidden="true" /> Uploading</span>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5"><LoaderCircle size={14} className="animate-spin text-plum" aria-hidden="true" /> Reading your CV. This takes a few seconds.</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => abortRef.current?.()}
                  disabled={phase.kind === "reading"}
                  aria-label="Cancel upload"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate transition-colors hover:bg-white hover:text-ink disabled:opacity-40"
                >
                  <CircleX size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white" aria-hidden="true">
                {phase.kind === "uploading" ? (
                  <div className="h-full rounded-full bg-brand transition-[width] duration-150" style={{ width: `${Math.round((phase.loaded / Math.max(1, phase.total)) * 100)}%` }} />
                ) : (
                  <div className="h-full w-1/3 animate-indeterminate rounded-full bg-brand" />
                )}
              </div>
            </div>
          ) : cvData ? (
            // Current file, with a replace button
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <FilePdfIcon size={40} className="shrink-0 text-danger" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-hero text-lg font-bold text-ink">{cvData.sourceFileName || "Your CV"}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-slate">
                  <span className="inline-flex items-center gap-1.5 text-ok"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-ok" /> In use</span>
                  {parsedOn && <><span aria-hidden="true">·</span><span>Read on {parsedOn}</span></>}
                </p>
                <p className="mt-1 hidden text-xs text-slate sm:block">Drop a new PDF on this card to replace it.</p>
              </div>
              <label
                htmlFor="cv-file"
                className="inline-flex min-h-touch shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 font-button text-sm text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-lilac focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-plum sm:text-base"
              >
                <CloudUpload size={18} aria-hidden="true" />
                Replace CV
                {fileInputEl}
              </label>
            </div>
          ) : (
            // First upload: a big drop zone
            <label
              htmlFor="cv-file"
              className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-plum ${
                dragging ? "border-plum bg-lilac" : "border-rule-strong bg-lilac/40 hover:border-plum"
              }`}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-plum shadow-raised">
                <CloudUpload size={26} aria-hidden="true" />
              </span>
              <span className="mt-5 font-hero text-xl font-bold text-ink">Drop your CV here</span>
              <span className="mt-1 text-sm text-slate">or choose a file. PDF only, up to {MAX_MB} MB.</span>
              <span className="btn-brand mt-6 rounded-xl px-6">Choose a PDF</span>
              {fileInputEl}
            </label>
          )}

          {error && <Alert variant="danger" className="mt-5">{error}</Alert>}
          {result && !busy && (
            <Alert variant="ok" className="mt-5">
              {result === "unchanged"
                ? "This is the same CV you already uploaded, so nothing changed and your coaching stays up to date."
                : "Done. We read your CV and updated your profile. Check the details below."}
            </Alert>
          )}
        </section>

        {cvData ? (
          <div ref={parsedRef} className="scroll-mt-8">
            {/* What we read, at a glance */}
            <dl className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {[
                { label: "Education", n: cvData.education.length, Icon: GraduationCap },
                { label: "Roles", n: cvData.experience.length + (cvData.volunteerExperience?.length ?? 0), Icon: Briefcase },
                { label: "Skills", n: cvData.skills.length, Icon: Sparkles },
                { label: "Languages", n: cvData.languages.length, Icon: Languages },
              ].map(({ label, n, Icon }) => (
                <div key={label} className="flex items-center gap-4 rounded-2xl bg-white p-4 sm:p-5">
                  <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lilac text-plum">
                    <Icon size={20} />
                  </span>
                  <div className="flex flex-col-reverse">
                    <dt className="text-xs text-slate">{label}</dt>
                    <dd className={`font-hero text-2xl font-bold leading-none sm:text-3xl ${n === 0 ? "text-slate" : "text-ink"}`}>{n}</dd>
                  </div>
                </div>
              ))}
            </dl>

            <p className="mt-4 flex items-start gap-2 rounded-2xl bg-white/60 px-4 py-3 text-sm text-ink-soft">
              <Info size={16} className="mt-0.5 shrink-0 text-plum" aria-hidden="true" />
              <span>
                Something missing or wrong? Fix it in your CV and upload it again, because coaching quality depends on this being accurate.
                Your target countries and test scores live on your <Link href="/profile" className="font-semibold text-plum hover:underline">profile</Link>.
              </span>
            </p>

            <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
              <div className="min-w-0 space-y-6">
                {/* About */}
                <section aria-labelledby="cv-about" className={CARD}>
                  <h2 id="cv-about" className={CARD_TITLE}>{cvData.fullName || user?.fullName || "About you"}</h2>
                  {(cvData.email || cvData.phone || cvData.location) && (
                    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate">
                      {cvData.email && <li className="inline-flex min-w-0 items-center gap-1.5"><Mail size={15} aria-hidden="true" /><span className="break-all">{cvData.email}</span></li>}
                      {cvData.phone && <li className="inline-flex items-center gap-1.5"><Phone size={15} aria-hidden="true" />{cvData.phone}</li>}
                      {cvData.location && <li className="inline-flex items-center gap-1.5"><MapPin size={15} aria-hidden="true" />{cvData.location}</li>}
                    </ul>
                  )}
                  <p className={`mt-5 max-w-prose text-base leading-relaxed ${cvData.summary ? "text-ink-soft" : "text-slate"}`}>
                    {cvData.summary || "We could not find a summary in your CV. A short opening paragraph about who you are and what you want helps every feature."}
                  </p>
                </section>

                <TimelineCard
                  id="cv-education"
                  title="Education"
                  Icon={GraduationCap}
                  empty="We could not find any education. Check that your CV lists your degrees with dates."
                  items={cvData.education.map((e) => ({
                    title: [e.degree, e.fieldOfStudy].filter(Boolean).join(", "),
                    org: e.institution,
                    when: e.startYear || e.endYear ? `${e.startYear ?? "?"} – ${e.endYear ?? "present"}` : undefined,
                    extra: e.gpa ? `Grade: ${e.gpa}` : undefined,
                  }))}
                />

                <TimelineCard
                  id="cv-experience"
                  title="Work experience"
                  Icon={Briefcase}
                  empty="We could not find any work experience. Internships and part-time roles count too."
                  items={cvData.experience.map(roleItem)}
                />

                {(cvData.volunteerExperience?.length ?? 0) > 0 && (
                  <TimelineCard
                    id="cv-volunteer"
                    title="Volunteer and community"
                    Icon={HeartHandshake}
                    empty=""
                    items={cvData.volunteerExperience.map(roleItem)}
                  />
                )}
              </div>

              <aside aria-label="Skills, languages and certifications" className="space-y-6">
                <PillCard title="Skills" Icon={Sparkles} items={cvData.skills} />
                <PillCard title="Languages" Icon={Languages} items={cvData.languages} />
                <PillCard title="Certifications" Icon={Award} items={cvData.certifications} />
              </aside>
            </div>
          </div>
        ) : (
          // No CV yet: what we read, and why it matters
          <section aria-labelledby="cv-why" className="mt-10">
            <h2 id="cv-why" className="font-hero text-2xl font-bold text-ink">What we read from it</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-3">
              {[
                { Icon: GraduationCap, title: "Education", body: "Degrees, fields, institutions, dates and grades, to match you with the right levels." },
                { Icon: Briefcase, title: "Experience", body: "Jobs, internships and volunteering, which coaching turns into essay material." },
                { Icon: Sparkles, title: "Skills and languages", body: "What you can do and speak, used for eligibility checks and mentor answers." },
              ].map(({ Icon, title, body }) => (
                <li key={title} className="rounded-3xl bg-white p-6">
                  <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xl bg-lilac text-plum"><Icon size={20} /></span>
                  <h3 className="mt-4 font-hero text-base font-bold text-ink">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-slate">Only you and the features you use can see your CV. You can replace it at any time.</p>
          </section>
        )}
      </div>
    </div>
  );
}

function roleItem(e: Entry) {
  return {
    title: e.role,
    org: e.organization,
    when: e.startDate || e.endDate || e.isCurrent ? `${e.startDate ?? "?"} – ${e.isCurrent ? "present" : e.endDate ?? "?"}` : undefined,
    current: !!e.isCurrent,
    extra: e.description,
  };
}

/** A white card listing entries on a vertical timeline, newest first as the CV lists them. */
function TimelineCard({
  id,
  title,
  Icon,
  empty,
  items,
}: {
  id: string;
  title: string;
  Icon: LucideIcon;
  empty: string;
  items: { title: string; org?: string; when?: string; current?: boolean; extra?: string }[];
}) {
  return (
    <section aria-labelledby={id} className={CARD}>
      <h2 id={id} className={CARD_TITLE}>
        <Icon size={20} className="text-plum" aria-hidden />
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-slate">{empty}</p>
      ) : (
        <ol className="mt-6">
          {items.map((it, i) => (
            <li key={i} className="relative flex gap-4 pb-7 last:pb-0">
              {i < items.length - 1 && <span aria-hidden="true" className="absolute left-[7px] top-5 h-[calc(100%-1rem)] w-px bg-rule-strong" />}
              <span aria-hidden="true" className={`mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-[3px] ${it.current ? "border-brand bg-white" : "border-plum bg-white"}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-hero text-base font-bold leading-snug text-ink">{it.title || "Untitled"}</p>
                  {it.when && (
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${it.current ? "bg-brand/10 text-brand-deep" : "bg-lilac text-plum"}`}>
                      {it.when}
                    </span>
                  )}
                </div>
                {it.org && <p className="mt-0.5 text-sm text-slate">{it.org}</p>}
                {it.extra && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{it.extra}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function PillCard({
  title,
  Icon,
  items,
}: {
  title: string;
  Icon: LucideIcon;
  items: string[];
}) {
  return (
    <section aria-label={title} className="rounded-3xl bg-white p-6">
      <h2 className="flex items-center gap-2 font-hero text-base font-bold text-ink">
        <Icon size={18} className="text-plum" aria-hidden />
        {title}
        <span className="ml-auto text-sm font-normal text-slate">{items.length}</span>
      </h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate">None found in your CV.</p>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-2">
          {items.map((s) => (
            <li key={s} className="rounded-full bg-lilac px-3 py-1.5 text-sm font-medium text-plum">{s}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
