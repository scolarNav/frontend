"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { CoachEligibility, Opportunity } from "@/lib/types";
import PhotoUpload from "@/components/PhotoUpload";
import { BadgeCheck, Search } from "lucide-react";
import { FORM_CARD, FormShell } from "@/components/FormShell";
import { Skeleton, SkeletonPage } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/States";
import CoachApplicationStatus from "@/components/CoachApplicationStatus";
import Link from "next/link";

export default function CoachApplyPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [oppSearch, setOppSearch] = useState("");

  const [form, setForm] = useState({
    name: "",
    bio: "",
    photoUrl: "",
    credential: "alumni" as "alumni" | "panel_member",
    credentialYear: "",
    sessionFeeUSD: "",
    linkedIn: "",
    applicationNote: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [eligibility, setEligibility] = useState<CoachEligibility | null>(null);
  const [eligibilityFailed, setEligibilityFailed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login?next=/coaches/apply");
  }, [authLoading, user, router]);

  const loadEligibility = useCallback(() => {
    return api
      .get<CoachEligibility>("/coaches/eligibility")
      .then((r) => {
        setEligibility(r);
        // Approved coaches belong in their portal, not on the application page.
        if (r.coach?.status === "approved") {
          refreshUser().finally(() => router.replace("/coaches/dashboard"));
          return;
        }
        const proofs = [...r.verifiedAwards, ...r.pendingAwards];
        if (proofs.length) {
          setSelectedIds((prev) => [...new Set([...prev, ...proofs.filter((v) => v.opportunityId).map((v) => String(v.opportunityId))])]);
          setForm((f) => ({ ...f, credential: "alumni", credentialYear: f.credentialYear || String(proofs[0].awardYear) }));
        } else if (r.panelInvite) {
          setForm((f) => ({ ...f, credential: "panel_member" }));
        }
        if (user) setForm((f) => ({ ...f, name: f.name || user.fullName || "", photoUrl: f.photoUrl || user.photoUrl || "" }));
      })
      .catch(() => setEligibilityFailed(true))
      .finally(() => setChecking(false));
  }, [refreshUser, router, user]);

  useEffect(() => {
    if (!user) return;
    loadEligibility();
    // While the application waits, check again when the tab comes back into view, so an approval lands them in the portal.
    const onFocus = () => document.visibilityState === "visible" && loadEligibility();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  useEffect(() => {
    if (!user) return;
    // Load all active scholarships alphabetically so coaches can select upcoming/closed ones too
    // Signed in: the full list is only available to accounts, not anonymous visitors.
    api.get<{ opportunities?: Opportunity[] }>("/opportunities?sort=alpha&limit=500")
      .then((d) => setOpportunities(d.opportunities ?? []))
      .catch(() => {});
  }, [user]);

  // The scholarship a winner sent proof for is always on their list.
  const lockedIds = new Set(
    [...(eligibility?.verifiedAwards ?? []), ...(eligibility?.pendingAwards ?? [])].filter((v) => v.opportunityId).map((v) => String(v.opportunityId))
  );
  const hasProof = !!(eligibility?.verifiedAwards.length || eligibility?.pendingAwards.length);

  function toggleOpp(id: string) {
    if (lockedIds.has(id)) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedIds.length) { setError("Select at least one scholarship you can coach for."); return; }
    if (!form.applicationNote.trim() || form.applicationNote.length < 100) {
      setError("Your application note must be at least 100 characters.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.post("/coaches/apply", {
        ...form,
        credentialYear: form.credentialYear ? Number(form.credentialYear) : undefined,
        sessionFeeUSD: Number(form.sessionFeeUSD) || 0,
        photoUrl: form.photoUrl || undefined,
        linkedIn: form.linkedIn || undefined,
        opportunityIds: selectedIds,
      });
      setJustSubmitted(true);
      await loadEligibility();
      refreshUser().catch(() => {});
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Submission failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || (user && checking) || eligibility?.coach?.status === "approved") return <SkeletonPage variant="form" />;
  if (!user) return null;

  if (eligibilityFailed) {
    return (
      <FormShell>
        <div className={`${FORM_CARD} py-12 text-center`}>
          <h1 className="font-hero text-2xl font-bold text-ink sm:text-3xl">We couldn&apos;t check your account</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-soft">Check your connection and reload the page.</p>
          <button type="button" onClick={() => window.location.reload()} className="btn-brand mt-8">Reload</button>
        </div>
      </FormShell>
    );
  }

  // Waiting for review: show where it is and everything they sent.
  if (eligibility?.coach?.status === "pending") {
    return (
      <FormShell
        eyebrow="Human coaching"
        title="Your coach application"
        intro="We review your award and your profile, usually within a few working days. You can correct your application while you wait."
      >
        <CoachApplicationStatus
          eligibility={eligibility}
          justSubmitted={justSubmitted}
          onUpdated={(coach) => setEligibility((e) => (e ? { ...e, coach: { ...e.coach!, ...coach } } : e))}
        />
      </FormShell>
    );
  }

  const lastRejection = eligibility?.coach?.status === "rejected" ? eligibility.coach.rejectionNote : undefined;

  // No credential yet: winners send proof first (any year), panel members need an invitation.
  if (eligibility && !eligibility.canApply) {
    const rejected = eligibility.rejectedAwards[0];
    return (
      <FormShell>
        <div className={`${FORM_CARD} py-12`}>
          <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-lilac text-plum">
            <BadgeCheck size={28} aria-hidden="true" />
          </span>
          <h1 className="font-hero text-2xl font-bold text-ink sm:text-3xl">First, show us your award</h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
            Coaches on ScolarNav are scholarship winners whose award we have checked, or invited selection panel members. Winners from any year are welcome, including before ScolarNav existed.
          </p>
          <ol className="mt-5 list-decimal space-y-1 pl-5 text-base text-ink-soft">
            <li>Send your proof: the award email, the letter, or for older awards a photo or scan with a public link that backs it up.</li>
            <li>Fill in your coach profile straight after. You don&apos;t need to wait.</li>
            <li>We review both together and email you the decision.</li>
          </ol>
          {(rejected?.reviewNote || lastRejection) && (
            <Alert variant="info" className="mt-5">
              {rejected?.reviewNote ? (
                <><span className="font-semibold">About your last proof for {rejected.scholarshipTitle}:</span> {rejected.reviewNote}</>
              ) : (
                <><span className="font-semibold">About your last application:</span> {lastRejection}</>
              )}
            </Alert>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/verify-award?from=coach" className="btn-brand">Send my award proof</Link>
            <Link href="/coaches" className="btn-secondary">See our coaches</Link>
          </div>
          <p className="mt-6 text-sm text-slate">
            Sat on a selection panel? Panel members join by invitation. Email{" "}
            <a href="mailto:coaches@scolarnav.com" className="font-semibold text-plum underline underline-offset-2">coaches@scolarnav.com</a>.
          </p>
        </div>
      </FormShell>
    );
  }

  const q = oppSearch.toLowerCase();
  const filtered = opportunities.filter((o) =>
    !q ||
    o.title.toLowerCase().includes(q) ||
    (o.provider ?? "").toLowerCase().includes(q) ||
    (o.country ?? "").toLowerCase().includes(q)
  );

  return (
    <FormShell
      eyebrow="Human coaching"
      title={<>Apply to be <span className="text-brand">a coach</span></>}
      intro="Set up the profile students will see. Once our team approves it, your profile appears in the coach directory and on the scholarship pages, and your coach portal opens."
    >
      <div className="mb-6 space-y-2 rounded-2xl bg-white/10 p-5 text-sm leading-relaxed text-white/90">
        <p><span className="font-semibold text-white">Revenue split:</span> You set your session fee. The platform retains a percentage (typically 20%) and you receive the rest.</p>
        {(eligibility?.verifiedAwards.length ?? 0) > 0 && (
          <p><span className="font-semibold text-white">Verified award:</span> {eligibility!.verifiedAwards.map((v) => `${v.scholarshipTitle} (${v.awardYear})`).join(", ")}. Your profile will show a verified winner badge.</p>
        )}
        {!eligibility?.verifiedAwards.length && (eligibility?.pendingAwards.length ?? 0) > 0 && (
          <p><span className="font-semibold text-white">Award proof:</span> we are still checking your {eligibility!.pendingAwards[0].scholarshipTitle} proof. Fill in your profile now and we will review both together.</p>
        )}
        {lastRejection && (
          <p><span className="font-semibold text-white">About your last application:</span> {lastRejection}</p>
        )}
        {!eligibility?.verifiedAwards.length && eligibility?.panelInvite && (
          <p><span className="font-semibold text-white">Invitation:</span> You were invited to coach as a selection panel member.</p>
        )}
      </div>

      {error && <Alert variant="danger" className="mb-5">{error}</Alert>}

      <form onSubmit={handleSubmit} className={`${FORM_CARD} space-y-7`}>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="ca-name" className="label">Full name</label>
            <input id="ca-name" required autoComplete="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input" placeholder="Dr. Amina Kolade" />
          </div>
          <div>
            <label htmlFor="ca-linkedin" className="label">LinkedIn profile URL <span className="font-normal text-slate">(optional)</span></label>
            <input id="ca-linkedin" type="url" inputMode="url" value={form.linkedIn} onChange={(e) => setForm((f) => ({ ...f, linkedIn: e.target.value }))} className="input" placeholder="https://linkedin.com/in/" />
          </div>
        </div>

        <fieldset>
          <legend className="label">Profile photo <span className="font-normal text-slate">(optional)</span></legend>
          <div className="mt-2">
            <PhotoUpload currentUrl={form.photoUrl || undefined} onChange={(url) => setForm((f) => ({ ...f, photoUrl: url }))} size={88} />
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">Your credential</legend>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row" role="radiogroup">
            {[
              { value: "alumni", label: "Scholarship alumnus or alumna", sub: "I won this scholarship" },
              { value: "panel_member", label: "Selection panel member", sub: "I sit or sat on the review committee" },
            ].map((opt) => {
              const selected = form.credential === opt.value;
              const allowed = opt.value === "alumni" ? hasProof : !!eligibility?.panelInvite;
              if (!allowed) return null;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setForm((f) => ({ ...f, credential: opt.value as any }))}
                  className={`min-h-touch flex-1 rounded-xl p-4 text-left transition-colors ${
                    selected ? "bg-lilac ring-2 ring-plum" : "bg-white ring-1 ring-inset ring-control hover:bg-lilac"
                  }`}
                >
                  <span className="block font-hero text-sm font-semibold text-ink">{opt.label}</span>
                  <span className="mt-0.5 block text-sm text-slate">{opt.sub}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="ca-year" className="label">Year of scholarship or panel service</label>
          <input
            id="ca-year"
            type="number"
            inputMode="numeric"
            required
            min={1950}
            max={new Date().getFullYear()}
            value={form.credentialYear}
            onChange={(e) => setForm((f) => ({ ...f, credentialYear: e.target.value }))}
            className="input"
            placeholder={String(new Date().getFullYear())}
          />
        </div>

        <div>
          <label htmlFor="ca-fee" className="label">Your session fee (USD)</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" aria-hidden="true">$</span>
            <input
              id="ca-fee"
              type="number"
              inputMode="decimal"
              required
              min={0}
              value={form.sessionFeeUSD}
              onChange={(e) => setForm((f) => ({ ...f, sessionFeeUSD: e.target.value }))}
              className="input pl-8"
              placeholder="150"
              aria-describedby="ca-fee-help"
            />
          </div>
          <p id="ca-fee-help" className="help">This is what students pay per session. There is no minimum or maximum. ScolarNav keeps a platform fee (typically 20%) from it and you receive the rest.</p>
        </div>

        <div>
          <label htmlFor="ca-bio" className="label">Bio</label>
          <textarea
            id="ca-bio"
            required
            minLength={50}
            maxLength={1000}
            rows={4}
            value={form.bio}
            onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
            className="textarea"
            placeholder="I was a 2022 Chevening Scholar studying Public Policy at the University of Edinburgh. I specialised in"
            aria-describedby="ca-bio-help"
          />
          <p id="ca-bio-help" className="help flex justify-between">
            <span>Tell students about your background. Be specific about your scholarship experience.</span>
            <span>{form.bio.length}/1000</span>
          </p>
        </div>

        <fieldset>
          <legend className="label">
            Which scholarships can you coach for? <span className="font-normal text-slate">({selectedIds.length} selected)</span>
          </legend>
          <label htmlFor="ca-search" className="sr-only">Search scholarships</label>
          <div className="relative mt-2 mb-3">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" aria-hidden="true" />
            <input id="ca-search" value={oppSearch} onChange={(e) => setOppSearch(e.target.value)} className="input pl-10" placeholder="Search scholarships" />
          </div>
          <div className="max-h-60 divide-y divide-rule overflow-y-auto rounded-xl ring-1 ring-inset ring-control">
            {opportunities.length === 0 && (
              <div className="space-y-3 p-4" role="status" aria-label="Loading scholarships">
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-5 w-full" />)}
              </div>
            )}
            {opportunities.length > 0 && filtered.length === 0 && <p className="px-4 py-3 text-sm text-slate">No scholarships found.</p>}
            {filtered.map((o) => (
              <label
                key={o._id}
                className={`flex min-h-touch cursor-pointer items-center gap-3 px-4 py-3 transition-colors ${
                  selectedIds.includes(o._id) ? "bg-lilac" : "hover:bg-lilac/60"
                }`}
              >
                <input type="checkbox" checked={selectedIds.includes(o._id)} disabled={lockedIds.has(o._id)} onChange={() => toggleOpp(o._id)} className="h-5 w-5 shrink-0 accent-plum" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">
                    {o.title}
                    {lockedIds.has(o._id) && <span className="ml-2 text-ok">· the scholarship you won</span>}
                  </span>
                  <span className="block truncate text-sm text-slate">{o.provider} · {o.country}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="ca-note" className="label">Why you are qualified</label>
          <textarea
            id="ca-note"
            required
            minLength={100}
            maxLength={2000}
            rows={6}
            value={form.applicationNote}
            onChange={(e) => setForm((f) => ({ ...f, applicationNote: e.target.value }))}
            className="textarea"
            placeholder="During my Chevening application I"
            aria-describedby="ca-note-help"
          />
          <p id="ca-note-help" className="help flex justify-between gap-4">
            <span>Describe what made you successful, what the committee was looking for, and what mistakes you see applicants make. At least 100 characters.</span>
            <span className="shrink-0">{form.applicationNote.length}/2000</span>
          </p>
        </div>

        <button type="submit" disabled={submitting} aria-busy={submitting} className="btn-brand btn-block">
          {submitting ? "Submitting" : "Submit coach application"}
        </button>
      </form>
    </FormShell>
  );
}
