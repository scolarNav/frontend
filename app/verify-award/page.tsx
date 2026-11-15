"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, Camera, CircleCheck, Clock, Lock, Mail, FileText, Search, TriangleAlert } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { AwardProof, Opportunity } from "@/lib/types";
import { FilePicker } from "@/components/ui/FilePicker";
import { Skeleton, SkeletonPage } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/States";

type Kind = "email" | "pdf" | "image";

const CARD = "rounded-3xl bg-white p-6 sm:p-8";

/** How to save the original award email as a file, per mail app. */
const EMAIL_STEPS: { app: string; steps: string[] }[] = [
  { app: "Gmail (web)", steps: ["Open the award email.", "Click the three dots next to Reply.", "Choose Download message. You get an .eml file."] },
  { app: "Outlook (web or new Outlook)", steps: ["Open the award email.", "Click the three dots, then Save as (or Download).", "Keep the .eml format."] },
  { app: "Outlook (classic desktop)", steps: ["Classic Outlook saves emails as .msg files, which we can't check.", "Sign in to Outlook on the web (outlook.com or your work Outlook) instead.", "Open the email, click the three dots, then Download or Save as."] },
  { app: "Apple Mail", steps: ["Select the award email.", "Choose File, then Save As.", "Set Format to Raw Message Source and save."] },
  { app: "Yahoo Mail", steps: ["Open the award email.", "Click More (three dots), then View raw message.", "Save the page as a file ending in .eml."] },
];

const STATUS: Record<AwardProof["status"], { label: string; Icon: typeof Clock; tone: string }> = {
  pending: { label: "We are checking it", Icon: Clock, tone: "bg-info-soft text-info" },
  approved: { label: "Verified", Icon: BadgeCheck, tone: "bg-ok-soft text-ok" },
  rejected: { label: "Not verified", Icon: TriangleAlert, tone: "bg-danger-soft text-danger" },
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function VerifyAward() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const presetId = params.get("opportunityId") ?? "";
  const source = params.get("from") === "coach" ? "coach" : params.get("from") === "outcome" ? "outcome" : "direct";

  const [proofs, setProofs] = useState<AwardProof[] | null>(null);
  const [proofsFailed, setProofsFailed] = useState(false);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [oppsLoading, setOppsLoading] = useState(true);
  const [oppSearch, setOppSearch] = useState("");

  const [opportunityId, setOpportunityId] = useState(presetId);
  // Older or discontinued scholarships may not be in our catalogue.
  const [unlisted, setUnlisted] = useState(false);
  const [scholarshipName, setScholarshipName] = useState("");
  const [scholarshipUrl, setScholarshipUrl] = useState("");
  const [awardYear, setAwardYear] = useState("");
  const [nameOnAward, setNameOnAward] = useState("");
  const [kind, setKind] = useState<Kind>("email");
  const [file, setFile] = useState<File | null>(null);
  const [supportingUrl, setSupportingUrl] = useState("");
  const [consent, setConsent] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ hints: string[] } | null>(null);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const errorSummary = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push(`/login?next=${encodeURIComponent(`/verify-award${presetId ? `?opportunityId=${presetId}` : ""}`)}`);
  }, [authLoading, user, router, presetId]);

  useEffect(() => {
    if (user && !nameOnAward) setNameOnAward(user.fullName ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadProofs = () => {
    setProofsFailed(false);
    api.get<{ verifications: AwardProof[] }>("/awards/mine")
      .then((d) => setProofs(d.verifications))
      .catch(() => setProofsFailed(true));
  };

  useEffect(() => {
    if (!user) return;
    loadProofs();
    api.get<{ opportunities?: Opportunity[] }>("/opportunities?sort=alpha&limit=500")
      .then((d) => setOpportunities(d.opportunities ?? []))
      .catch(() => setOpportunities([]))
      .finally(() => setOppsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Scholarships the student marked as won come first.
  const wonIds = useMemo(
    () => new Set((user?.savedOpportunities ?? []).filter((s) => s.status === "awarded").map((s) => s.opportunity)),
    [user]
  );
  const verifiedIds = useMemo(() => new Set((proofs ?? []).filter((p) => p.status === "approved").map((p) => p.opportunityId)), [proofs]);

  const options = useMemo(() => {
    const term = oppSearch.trim().toLowerCase();
    return opportunities
      .filter((o) => !term || o.title.toLowerCase().includes(term) || (o.provider ?? "").toLowerCase().includes(term) || o._id === opportunityId)
      .sort((a, b) => Number(b._id === opportunityId) - Number(a._id === opportunityId) || Number(wonIds.has(b._id)) - Number(wonIds.has(a._id)))
      .slice(0, term ? 60 : 30);
  }, [opportunities, oppSearch, opportunityId, wonIds]);

  const selected = opportunities.find((o) => o._id === opportunityId);

  function validate() {
    const e: Record<string, string> = {};
    const isUrl = (u: string) => /^https?:\/\/\S+\.\S+/.test(u.trim());
    if (unlisted) {
      if (scholarshipName.trim().length < 3) e.opportunity = "Enter the scholarship's full name.";
      else if (!isUrl(scholarshipUrl)) e.opportunity = "Enter the scholarship's website, starting with https://";
    } else if (!opportunityId) e.opportunity = "Choose the scholarship you won, or tick \"My scholarship isn't listed\".";
    else if (verifiedIds.has(opportunityId)) e.opportunity = "This award is already verified.";
    const y = Number(awardYear);
    const thisYear = new Date().getFullYear();
    if (!awardYear || !Number.isInteger(y) || y < 1950 || y > thisYear + 1) e.year = `Enter the year you won, between 1950 and ${thisYear + 1}.`;
    if (nameOnAward.trim().length < 2) e.name = "Enter your name exactly as it appears on the award.";
    if (!file) e.file = kind === "email" ? "Attach the award email as an .eml file." : kind === "pdf" ? "Attach the award letter as a PDF." : "Attach a photo or scan of your award.";
    else if (kind === "email" && !/\.eml$/i.test(file.name)) e.file = "This is not an .eml file. Follow the steps above to download the original email.";
    else if (kind === "pdf" && !/\.pdf$/i.test(file.name)) e.file = "Choose a PDF file. For a photo, choose \"A photo or scan\" above.";
    else if (kind === "image" && !/\.(jpe?g|png|webp)$/i.test(file.name)) e.file = "Choose a JPG, PNG or WebP image.";
    else if (file.size > 10 * 1024 * 1024) e.file = "This file is larger than 10 MB.";
    if (kind === "image" && !supportingUrl.trim()) e.link = "For a photo or scan, add a public link that shows your award.";
    else if (supportingUrl.trim() && !isUrl(supportingUrl)) e.link = "Enter a full link starting with https://";
    if (!consent) e.consent = "Confirm that this is your own award.";
    return e;
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) {
      const first = ["opportunity", "year", "name", "file", "link", "consent"].find((k) => e[k]);
      const target = { opportunity: unlisted ? "va-sname" : "va-search", year: "va-year", name: "va-name", file: "va-file", link: "va-link", consent: "va-consent" }[first!];
      document.getElementById(target!)?.focus();
      return;
    }
    const form = new FormData();
    if (unlisted) {
      form.append("scholarshipName", scholarshipName.trim());
      form.append("scholarshipUrl", scholarshipUrl.trim());
    } else {
      form.append("opportunityId", opportunityId);
    }
    form.append("awardYear", awardYear);
    form.append("nameOnAward", nameOnAward.trim());
    form.append("source", source);
    form.append("consent", "true");
    if (supportingUrl.trim()) form.append("supportingUrl", supportingUrl.trim());
    form.append("proof", file!);
    setSubmitting(true);
    try {
      const res = await api.post<{ verification: AwardProof; hints: string[] }>("/awards", form);
      setDone({ hints: res.hints ?? [] });
      setFile(null);
      setConsent(false);
      loadProofs();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "We couldn't upload the file. Check your connection and try again.");
      requestAnimationFrame(() => errorSummary.current?.focus());
    } finally {
      setSubmitting(false);
    }
  }

  async function withdraw(p: AwardProof) {
    if (!window.confirm(`Withdraw your ${p.scholarshipTitle} proof? We will delete the file now.`)) return;
    setWithdrawing(p._id);
    try {
      await api.delete(`/awards/${p._id}`);
      setProofs((list) => (list ?? []).filter((x) => x._id !== p._id));
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "We couldn't withdraw it. Try again.");
    } finally {
      setWithdrawing(null);
    }
  }

  if (authLoading) return <SkeletonPage variant="form" />;
  if (!user) return null;

  const hasVerified = (proofs ?? []).some((p) => p.status === "approved");

  return (
    <div className="light-fields min-h-screen bg-lilac px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <header className="font-hero">
          <p className="text-base text-ink-soft">Verified winners</p>
          <h1 className="mt-1 text-4xl font-bold leading-none tracking-tight text-ink sm:text-6xl">Verify your award</h1>
          <p className="mt-4 font-sans text-base leading-relaxed text-ink-soft">
            Send us the award email or letter you received. Once we have checked it, your profile gets a verified winner badge and you can coach applicants for the same scholarship.
          </p>
        </header>

        {done && (
          <div className={`${CARD} mt-8`} role="status">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok">
                <CircleCheck size={24} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-hero text-2xl font-bold text-ink">We have your proof</h2>
                <p className="mt-1 text-base text-ink-soft">
                  We usually check it within 3 working days and will email you the result. We delete the file once we decide.
                  {source === "coach" && !user.isCoach ? " You don't need to wait: fill in your coach profile now and we will review both together." : ""}
                </p>
              </div>
            </div>
            {done.hints.map((h) => (
              <Alert key={h} variant="warn" className="mt-5">{h}</Alert>
            ))}
            <div className="mt-6 flex flex-wrap gap-3">
              {source === "coach" && !user.isCoach ? (
                <Link href="/coaches/apply" className="btn-brand rounded-xl">Continue to your coach profile</Link>
              ) : (
                <Link href="/dashboard" className="btn-brand rounded-xl">Back to dashboard</Link>
              )}
              <button type="button" onClick={() => setDone(null)} className="btn-secondary">Send another award</button>
            </div>
          </div>
        )}

        {/* Existing submissions */}
        {proofsFailed ? (
          <Alert variant="danger" className="mt-8">
            We couldn&apos;t load your earlier submissions. <button type="button" onClick={loadProofs} className="font-semibold underline">Try again</button>
          </Alert>
        ) : proofs === null ? (
          <Skeleton className="mt-8 h-24 w-full rounded-3xl" />
        ) : proofs.length > 0 ? (
          <section className={`${CARD} mt-8`} aria-labelledby="mine-heading">
            <h2 id="mine-heading" className="font-hero text-xl font-bold text-ink">Your awards</h2>
            <ul className="mt-4 divide-y divide-rule">
              {proofs.map((p) => {
                const s = STATUS[p.status];
                return (
                  <li key={p._id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-ink">{p.scholarshipTitle} <span className="font-normal text-slate">({p.awardYear})</span></p>
                        <p className="mt-0.5 text-sm text-slate">
                          {p.proofKind === "email" ? "Original email" : p.proofKind === "pdf" ? "PDF letter" : "Photo or scan"} · sent {day(p.createdAt)}
                          {p.reviewedAt ? ` · decided ${day(p.reviewedAt)}` : ""}
                        </p>
                      </div>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${s.tone}`}>
                        <s.Icon size={15} aria-hidden="true" />
                        {s.label}
                      </span>
                    </div>
                    {p.status === "rejected" && p.reviewNote && (
                      <p className="mt-3 rounded-2xl bg-lilac p-4 text-sm text-ink-soft"><span className="font-semibold text-ink">Our note:</span> {p.reviewNote}</p>
                    )}
                    {p.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => withdraw(p)}
                        disabled={withdrawing === p._id}
                        aria-busy={withdrawing === p._id}
                        className="mt-2 inline-flex min-h-touch items-center text-sm text-slate underline underline-offset-2 hover:text-ink"
                      >
                        {withdrawing === p._id ? "Withdrawing" : "Withdraw and delete the file"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {hasVerified && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-plum p-5 text-white">
                <p className="text-sm">{user.isCoach ? "Your coach profile shows your verified award." : "You can now coach applicants for the scholarship you won."}</p>
                <Link href={user.isCoach ? "/coaches/dashboard" : "/coaches/apply"} className="btn-outline-light btn-sm focus-visible:outline-white">
                  {user.isCoach ? "Open coach portal" : "Set up my coach profile"}
                </Link>
              </div>
            )}
          </section>
        ) : null}

        {!done && (
          <form onSubmit={handleSubmit} noValidate className={`${CARD} mt-8 space-y-8`}>
            <h2 className="font-hero text-2xl font-bold text-ink">{proofs?.length ? "Send proof for another award" : "Send your proof"}</h2>

            {formError && (
              <div ref={errorSummary} tabIndex={-1}>
                <Alert variant="danger">{formError}</Alert>
              </div>
            )}

            {/* Scholarship */}
            <fieldset>
              <legend className="label">Which scholarship did you win?</legend>
              {selected && !unlisted && (
                <p className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-lilac px-4 py-2 text-sm font-semibold text-plum">
                  <CircleCheck size={16} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{selected.title}</span>
                </p>
              )}
              <label htmlFor="va-search" className="sr-only">Search scholarships</label>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" aria-hidden="true" />
                <input
                  id="va-search"
                  type="search"
                  value={oppSearch}
                  onChange={(e) => setOppSearch(e.target.value)}
                  className="input pl-10"
                  placeholder="Search by scholarship or provider"
                  aria-describedby={errors.opportunity ? "va-opp-err" : undefined}
                />
              </div>
              <div className="mt-3 max-h-64 divide-y divide-rule overflow-y-auto rounded-xl ring-1 ring-inset ring-control" role="radiogroup" aria-label="Scholarships">
                {oppsLoading ? (
                  <div className="space-y-3 p-4" role="status" aria-label="Loading scholarships">
                    {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-5 w-full" />)}
                  </div>
                ) : options.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-slate">
                    No scholarships match. If yours is not in our catalogue, email coaches@scolarnav.com.
                  </p>
                ) : (
                  options.map((o) => (
                    <label key={o._id} className={`flex min-h-touch cursor-pointer items-center gap-3 px-4 py-3 transition-colors ${opportunityId === o._id ? "bg-lilac" : "hover:bg-lilac/60"}`}>
                      <input
                        type="radio"
                        name="va-opp"
                        checked={opportunityId === o._id}
                        onChange={() => setOpportunityId(o._id)}
                        className="h-5 w-5 shrink-0 accent-plum"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{o.title}</span>
                        <span className="block truncate text-sm text-slate">
                          {[o.provider, o.country].filter(Boolean).join(" · ")}
                          {wonIds.has(o._id) ? " · you marked this as won" : ""}
                        </span>
                      </span>
                    </label>
                  ))
                )}
              </div>
              <label className="mt-4 flex min-h-touch cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={unlisted}
                  onChange={(e) => setUnlisted(e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-plum"
                />
                <span className="text-sm text-ink">My scholarship isn&apos;t listed (for example an older or discontinued award)</span>
              </label>
              {unlisted && (
                <div className="mt-3 grid gap-4 rounded-2xl bg-lilac p-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="va-sname" className="label">Scholarship name</label>
                    <input id="va-sname" value={scholarshipName} onChange={(e) => setScholarshipName(e.target.value)} className="input" placeholder="Commonwealth Shared Scholarship" />
                  </div>
                  <div>
                    <label htmlFor="va-surl" className="label">Scholarship website</label>
                    <input id="va-surl" type="url" inputMode="url" value={scholarshipUrl} onChange={(e) => setScholarshipUrl(e.target.value)} className="input" placeholder="https://" />
                  </div>
                </div>
              )}
              {errors.opportunity && <p id="va-opp-err" className="field-error">{errors.opportunity}</p>}
            </fieldset>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="va-year" className="label">Year you won</label>
                <input
                  id="va-year"
                  type="number"
                  inputMode="numeric"
                  min={1980}
                  max={new Date().getFullYear() + 1}
                  value={awardYear}
                  onChange={(e) => setAwardYear(e.target.value)}
                  className="input"
                  placeholder={String(new Date().getFullYear())}
                  aria-invalid={!!errors.year}
                  aria-describedby={errors.year ? "va-year-err" : undefined}
                />
                {errors.year && <p id="va-year-err" className="field-error">{errors.year}</p>}
              </div>
              <div>
                <label htmlFor="va-name" className="label">Your name on the award</label>
                <input
                  id="va-name"
                  autoComplete="name"
                  value={nameOnAward}
                  onChange={(e) => setNameOnAward(e.target.value)}
                  className="input"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "va-name-err" : "va-name-help"}
                />
                {errors.name ? <p id="va-name-err" className="field-error">{errors.name}</p> : <p id="va-name-help" className="help">Exactly as the scholarship body wrote it.</p>}
              </div>
            </div>

            {/* Proof type */}
            <fieldset>
              <legend className="label">What are you sending?</legend>
              <div className="mt-2 grid gap-3 md:grid-cols-3" role="radiogroup">
                {([
                  { value: "email", Icon: Mail, title: "The original award email", sub: "Strongest proof. Its digital signature shows who sent it and that nothing was changed." },
                  { value: "pdf", Icon: FileText, title: "The official PDF letter", sub: "The PDF the scholarship body sent you." },
                  { value: "image", Icon: Camera, title: "A photo or scan", sub: "For older awards with only a paper letter or certificate. Needs a public link too." },
                ] as const).map((opt) => {
                  const on = kind === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => { setKind(opt.value); setFile(null); }}
                      className={`flex min-h-touch gap-3 rounded-2xl p-4 text-left transition-colors ${on ? "bg-lilac ring-2 ring-plum" : "bg-white ring-1 ring-inset ring-control hover:bg-lilac/60"}`}
                    >
                      <opt.Icon size={22} className="mt-0.5 shrink-0 text-plum" aria-hidden="true" />
                      <span>
                        <span className="block font-semibold text-ink">{opt.title}</span>
                        <span className="mt-0.5 block text-sm text-slate">{opt.sub}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {kind === "email" && (
              <div className="rounded-2xl bg-lilac p-5">
                <p className="font-semibold text-ink">How to download the original email</p>
                <p className="mt-1 text-sm text-ink-soft">Download it from your mailbox. Do not forward it to yourself first: a forwarded copy loses the signature we check.</p>
                <div className="mt-3 space-y-2">
                  {EMAIL_STEPS.map((m) => (
                    <details key={m.app} className="group rounded-xl bg-white">
                      <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold text-ink">
                        {m.app}
                        <span aria-hidden="true" className="text-slate transition-transform group-open:rotate-90">›</span>
                      </summary>
                      <ol className="list-decimal space-y-1 px-4 pb-4 pl-9 text-sm text-ink-soft">
                        {m.steps.map((s) => <li key={s}>{s}</li>)}
                      </ol>
                    </details>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="label" id="va-file-label">{kind === "email" ? "Award email (.eml)" : kind === "pdf" ? "Award letter (PDF)" : "Photo or scan of your award"}</p>
              <FilePicker
                id="va-file"
                accept={kind === "email" ? ".eml,message/rfc822" : kind === "pdf" ? ".pdf,application/pdf" : ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"}
                file={file}
                onChange={setFile}
                disabled={submitting}
                label={kind === "email" ? "Choose the .eml file" : kind === "pdf" ? "Choose the PDF" : "Choose the image"}
              />
              {errors.file ? <p className="field-error">{errors.file}</p> : <p className="help">{kind === "image" ? "Up to 10 MB. A clear photo of the whole letter or certificate, with your name visible." : "Up to 10 MB."}</p>}
            </div>

            <div>
              <label htmlFor="va-link" className="label">
                Public link that shows your award{" "}
                <span className="font-normal text-slate">{kind === "image" ? "(required for a photo or scan)" : "(optional)"}</span>
              </label>
              <input
                id="va-link"
                type="url"
                inputMode="url"
                value={supportingUrl}
                onChange={(e) => setSupportingUrl(e.target.value)}
                className="input"
                placeholder="https://"
                aria-invalid={!!errors.link}
                aria-describedby={errors.link ? "va-link-err" : "va-link-help"}
              />
              {errors.link ? <p id="va-link-err" className="field-error">{errors.link}</p> : <p id="va-link-help" className="help">For example a published list of winners, an alumni profile or a university news story.</p>}
            </div>

            <div>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  id="va-consent"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-plum"
                  aria-invalid={!!errors.consent}
                  aria-describedby={errors.consent ? "va-consent-err" : undefined}
                />
                <span className="text-sm leading-relaxed text-ink-soft">
                  This is my own award, and the file has not been changed. I understand that ScolarNav staff will read it to check my award.
                </span>
              </label>
              {errors.consent && <p id="va-consent-err" className="field-error">{errors.consent}</p>}
            </div>

            <p className="flex items-start gap-2 text-sm text-slate">
              <Lock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              Only ScolarNav staff can see the file. We delete it as soon as we decide and keep only the result.
            </p>

            <button type="submit" disabled={submitting} aria-busy={submitting} className="btn-brand btn-block rounded-xl">
              {submitting ? "Uploading" : "Send for checking"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function VerifyAwardPage() {
  return (
    <Suspense fallback={<SkeletonPage variant="form" />}>
      <VerifyAward />
    </Suspense>
  );
}
