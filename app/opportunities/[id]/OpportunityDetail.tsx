"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Opportunity, HumanCoach } from "@/lib/types";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CircleSlash,
  ExternalLink,
  FileText,
  MapPin,
  ShieldAlert,
  Sparkles,
  Trophy,
} from "lucide-react";
import { formatScraped, sameText, type TextBlock } from "@/lib/format-scraped";
import { knownProvider } from "@/lib/opportunities";
import { levelByValue } from "@/lib/taxonomy";
import type { Crumb } from "@/lib/jsonld";
import Breadcrumbs from "@/components/Breadcrumbs";
import { Modal } from "@/components/ui/Modal";
import { ProgressBar } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/States";
import { CoachCard } from "@/components/CoachBits";
import UpgradePrompt from "@/components/UpgradePrompt";

function detectScamFlags(opp: Opportunity): string[] {
  const flags: string[] = [];
  const text = `${opp.title} ${opp.objectives} ${opp.eligibilitySummary}`.toLowerCase();

  if (!opp.officialUrl || opp.officialUrl === "https://example.com") {
    flags.push("No verified official URL provided — confirm this scholarship exists independently before applying.");
  }
  if (opp.requirements.some((r) => r.category === "financial" && /fee|pay|payment|deposit/i.test(r.label + " " + (r.detail || "")))) {
    flags.push("An application fee is mentioned. Legitimate scholarships do not charge fees to apply.");
  }
  if (/guaranteed|100% success|no gpa|no ielts required|everyone qualifies/i.test(text)) {
    flags.push("Language suggesting guaranteed admission or zero requirements is a common fraud signal.");
  }
  if (opp.requirements.length === 0 && opp.eligibilitySummary.length < 80) {
    flags.push("Very limited eligibility information. Legitimate scholarships publish clear, detailed criteria.");
  }
  return flags;
}

const TYPE_LABELS: Record<string, string> = {
  scholarship: "Scholarship",
  study_program: "Study programme",
  immigration_pathway: "Immigration pathway",
  incubator: "Incubator",
  fellowship: "Fellowship",
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
const daysUntil = (iso?: string) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000) : null);

/** The deadline as a countdown: the first thing an applicant needs to know. */
function deadlineFact(opp: Opportunity) {
  const d = daysUntil(opp.deadline);
  const opens = daysUntil(opp.applicationOpens);
  if (opp.deadline && d !== null && d < 0) return { value: "Closed", sub: `on ${day(opp.deadline)}`, dot: "bg-control" };
  if (opp.applicationOpens && opens !== null && opens > 0)
    return { value: `Opens in ${opens} day${opens === 1 ? "" : "s"}`, sub: `on ${day(opp.applicationOpens)}`, dot: "bg-info" };
  if (opp.deadline && d !== null)
    return {
      value: d === 0 ? "Closes today" : `${d} day${d === 1 ? "" : "s"} left`,
      sub: `Closes ${day(opp.deadline)}`,
      dot: d <= 14 ? "bg-danger" : "bg-ok",
    };
  return { value: "To be announced", sub: "Deadline not published yet", dot: "bg-control" };
}

/** Scraped funding text is sometimes a stray sentence fragment ("a phone/VC interview in February"); only
 *  show it when it reads like funding, otherwise point to the official page. */
function fundingSummary(raw?: string): { value: string; full?: string } {
  const text = raw?.trim();
  if (!text || /^see (the )?official/i.test(text)) return { value: "See official page" };
  const looksLikeFunding =
    /tuition|stipend|fee|allowance|airfare|flight|living|fund|cover|grant|insurance|accommodation|salary|bursary|waiver|travel|[$€£¥₦]|\bchf\b|\busd\b|\beur\b|\binr\b|\bbrl\b|%|full/i.test(text);
  if (!looksLikeFunding) return { value: "See official page" };
  return { value: text.charAt(0).toUpperCase() + text.slice(1), full: text };
}

/** A white content card with an anchor, used for every body section. */
function Block({ id, title, intro, children }: { id: string; title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 rounded-3xl bg-white p-6 sm:p-9">
      <h2 id={`${id}-heading`} className="font-hero text-xl font-bold text-ink sm:text-2xl">{title}</h2>
      {intro && <p className="mt-2 max-w-prose text-sm leading-relaxed text-slate">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function OpportunityDetail({ initial, crumbs }: { initial: Opportunity; crumbs: Crumb[] }) {
  const { user, refreshUser } = useAuth();
  const router = useRouter();

  const [opportunity, setOpportunity] = useState<Opportunity>(initial);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(
    () => user?.savedOpportunities.some((s) => s.opportunity === initial._id) ?? false
  );
  const [checkedDocs, setCheckedDocs] = useState<string[]>(
    () => user?.savedOpportunities.find((s) => s.opportunity === initial._id)?.checkedDocs ?? [] as string[]
  );
  const [togglingDoc, setTogglingDoc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [coaches, setCoaches] = useState<HumanCoach[]>([]);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportType, setReportType] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportDone, setReportDone] = useState(false);

  useEffect(() => {
    const savedEntry = user?.savedOpportunities.find((s) => s.opportunity === initial._id);
    if (savedEntry) {
      setSaved(true);
      setCheckedDocs(savedEntry.checkedDocs ?? [] as string[]);
    }
  }, [user, initial._id]);

  useEffect(() => {
    api.get<{ coaches: HumanCoach[] }>(`/coaches?opportunityId=${initial._id}`, { auth: false })
      .then(({ coaches: c }) => setCoaches(c))
      .catch(() => {});
  }, [initial._id]);

  async function handleGenerateBreakdown() {
    setGenerating(true);
    setError(null);
    try {
      const data = await api.post<{ opportunity: Opportunity }>(`/opportunities/${opportunity._id}/breakdown`);
      setOpportunity(data.opportunity);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't generate the breakdown right now.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!user) {
      router.push("/login");
      return;
    }
    setSaving(true);
    try {
      await api.post(`/opportunities/${opportunity._id}/save`);
      setSaved(true);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save this opportunity.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleDoc(docId: string) {
    setTogglingDoc(docId);
    try {
      const data = await api.patch<{ checkedDocs: string[] }>(
        `/opportunities/${opportunity._id}/save/docs`,
        { docId }
      );
      setCheckedDocs(data.checkedDocs);
    } catch {
      // silent — UI stays in sync on next user load
    } finally {
      setTogglingDoc(null);
    }
  }

  async function handleReport() {
    if (!user) { router.push(`/login?next=/opportunities/${opportunity._id}`); return; }
    if (!reportType) return;
    setReportLoading(true);
    try {
      await api.post(`/opportunities/${opportunity._id}/report`, { type: reportType, details: reportDetails || undefined });
      setReportDone(true);
      setReportOpen(false);
      setReportType("");
      setReportDetails("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to submit report.");
    } finally {
      setReportLoading(false);
    }
  }

  const hasBreakdown = Boolean(opportunity.strongApplicantProfile);
  const scamFlags = detectScamFlags(opportunity);
  const requiredDocs = opportunity.applicationProcess?.requiredDocuments ?? [];
  const keyDates = [...(opportunity.keyDates ?? [])].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const docsDone = checkedDocs.filter((id) => requiredDocs.some((d) => d.docId === id)).length;

  const closed = !!opportunity.deadline && new Date(opportunity.deadline).getTime() < Date.now();
  const levelLabel = opportunity.degreeLevel !== "none" ? levelByValue(opportunity.degreeLevel)?.label : undefined;
  const providerName = knownProvider(opportunity.provider);
  const where = opportunity.country && opportunity.country !== "Multiple" ? opportunity.country : "Multiple countries";
  const overview = formatScraped(opportunity.objectives);
  const eligibility = sameText(opportunity.objectives, opportunity.eligibilitySummary) ? [] : formatScraped(opportunity.eligibilitySummary);
  const mustHave = opportunity.requirements.filter((r) => r.isHard);
  const niceToHave = opportunity.requirements.filter((r) => !r.isHard);
  const deadline = deadlineFact(opportunity);
  const funding = fundingSummary(opportunity.fundingCoverage);
  const coachingHref = `/applications/${opportunity._id}`;
  const interviewHref = `/interview?opportunity=${opportunity._id}`;

  const renderBlocks = (blocks: TextBlock[]) => (
    <div className="max-w-prose space-y-4">
      {blocks.map((b, i) => (
        <p key={i} className="text-base leading-relaxed text-ink-soft">
          {b.label && <span className="font-semibold text-ink">{b.label}: </span>}
          {b.text}
        </p>
      ))}
    </div>
  );

  const facts = [
    { label: "Deadline", value: deadline.value, sub: deadline.sub, dot: deadline.dot },
    { label: "Funding", value: funding.value, title: funding.full },
    { label: "Level", value: levelLabel ?? "Not specified" },
    { label: "Where", value: where },
  ];

  // Sections in reading order; the rail's "On this page" links mirror these.
  const sections = [
    keyDates.length > 0 && { id: "key-dates", label: "Key dates" },
    overview.length > 0 && { id: "overview", label: "Overview" },
    eligibility.length > 0 && { id: "eligibility", label: "Who can apply" },
    opportunity.requirements.length > 0 && { id: "requirements", label: "Requirements" },
    requiredDocs.length > 0 && { id: "documents", label: "Documents" },
    { id: "strong-applicant", label: "Strong applicant" },
    { id: "coaches", label: "Coaches" },
  ].filter(Boolean) as { id: string; label: string }[];

  // The application path: what to do, in order, with live progress.
  const docsTarget = requiredDocs.length > 0 ? "#documents" : opportunity.requirements.length > 0 ? "#requirements" : null;
  const steps: { key: string; title: string; body: string; done?: boolean; action?: React.ReactNode }[] = [
    {
      key: "save",
      title: saved ? "Saved" : "Save it",
      body: saved ? "The deadline is on your calendar." : "Track the deadline on your calendar.",
      done: saved,
      action: saved ? (
        <Link href="/deadlines" className="text-sm font-semibold text-plum hover:underline">View deadlines</Link>
      ) : (
        <button type="button" onClick={handleSave} disabled={saving} aria-busy={saving} className="text-sm font-semibold text-plum hover:underline disabled:opacity-60">
          {saving ? "Saving" : "Save now"}
        </button>
      ),
    },
    {
      key: "docs",
      title: "Gather your documents",
      body: requiredDocs.length > 0 ? `${docsDone} of ${requiredDocs.length} gathered` : "Check what the application asks for.",
      done: requiredDocs.length > 0 && docsDone === requiredDocs.length,
      action: docsTarget ? <a href={docsTarget} className="text-sm font-semibold text-plum hover:underline">See the list</a> : undefined,
    },
    {
      key: "coach",
      title: "Get personalised coaching",
      body: "An essay and document strategy built from your CV.",
      action: <Link href={coachingHref} className="text-sm font-semibold text-plum hover:underline">Start coaching</Link>,
    },
    ...(opportunity.requiresInterview === false
      ? []
      : [{
          key: "interview",
          title: "Practise the interview",
          body: "A mock panel with feedback on every answer.",
          action: <Link href={interviewHref} className="text-sm font-semibold text-plum hover:underline">Practise</Link>,
        }]),
    {
      key: "apply",
      title: "Apply on the official site",
      body: closed ? "This cycle has closed." : opportunity.deadline ? `Before ${day(opportunity.deadline)}.` : "Check the official page for dates.",
      action: (
        <a href={opportunity.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-plum hover:underline">
          Official page <ExternalLink size={13} aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ),
    },
  ];

  return (
    <>
      {/* Hero: plum band with the essentials and the two main actions */}
      <section className="relative overflow-hidden bg-plum bg-gradient-to-b from-plum to-[#231924] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute -right-48 -top-48 h-[30rem] w-[30rem] bg-brand-glow opacity-30" />
        <div className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-10 sm:px-6 sm:pb-32 sm:pt-14">
          <Breadcrumbs crumbs={crumbs} onDark />

          <ul className="mt-6 flex flex-wrap gap-2" aria-label="About this opportunity">
            {[TYPE_LABELS[opportunity.type], levelLabel].filter(Boolean).map((t) => (
              <li key={t} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white ring-1 ring-inset ring-white/20">{t}</li>
            ))}
            <li className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white ring-1 ring-inset ring-white/20">
              <MapPin size={12} aria-hidden="true" />
              {where}
            </li>
          </ul>

          <h1 className="mt-5 max-w-4xl font-hero text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
            {opportunity.title}
          </h1>

          {(providerName || (opportunity.winCount ?? 0) > 0) && (
            <p className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-white/85">
              {providerName && <span>Offered by <span className="font-semibold text-white">{providerName}</span></span>}
              {(opportunity.winCount ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
                  <Trophy size={16} aria-hidden="true" />
                  {opportunity.winCount} ScolarNav scholar{opportunity.winCount !== 1 ? "s" : ""} won this
                </span>
              )}
            </p>
          )}

          {closed && opportunity.deadline && (
            <div role="status" className="mt-6 flex max-w-3xl items-start gap-3 rounded-2xl bg-white/10 p-4 text-sm text-white/85 ring-1 ring-inset ring-white/15">
              <CircleSlash size={18} className="mt-0.5 shrink-0 text-white" aria-hidden="true" />
              <p>
                <strong className="text-white">This opportunity closed on {day(opportunity.deadline)}.</strong>{" "}
                Many programmes reopen every year, so you can save it to be ready, or see similar opportunities that are open now below.
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href={coachingHref} className="btn-brand rounded-xl px-6 text-base">
              Get personalised coaching
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <button type="button" onClick={handleSave} disabled={saved || saving} aria-busy={saving} className="btn-outline-light rounded-xl px-5 text-base disabled:opacity-100">
              {saved ? <BookmarkCheck size={18} aria-hidden="true" /> : <Bookmark size={18} aria-hidden="true" />}
              {saved ? "Saved" : saving ? "Saving" : "Save"}
            </button>
            <a
              href={opportunity.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-touch items-center gap-1.5 px-2 text-sm font-semibold text-white/85 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline-white"
            >
              Official page
              <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        {/* Key facts, overlapping the hero */}
        <dl className="relative z-10 -mt-16 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="flex min-w-0 flex-col rounded-2xl bg-white p-4 shadow-raised sm:p-5">
              <dt className="text-xs text-slate">{f.label}</dt>
              <dd className="mt-1.5 min-w-0">
                <span className="flex items-center gap-2">
                  {"dot" in f && f.dot && <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${f.dot}`} />}
                  <span title={"title" in f ? f.title : undefined} className="line-clamp-2 break-words font-hero text-lg font-bold leading-tight text-ink sm:text-xl">{f.value}</span>
                </span>
                {"sub" in f && f.sub && <span className="mt-1 block text-xs text-slate">{f.sub}</span>}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
          <div className="min-w-0 space-y-6">
            {scamFlags.length > 0 && (
              <section aria-labelledby="verify-heading" className="rounded-3xl bg-danger-soft p-6 sm:p-8">
                <h2 id="verify-heading" className="flex items-center gap-2 font-hero text-lg font-bold text-danger">
                  <ShieldAlert size={20} aria-hidden="true" />
                  Verify before applying
                </h2>
                <ul className="mt-3 space-y-2">
                  {scamFlags.map((flag, i) => (
                    <li key={i} className="flex gap-2 text-sm leading-relaxed text-ink-soft">
                      <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                      {flag}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-slate">
                  Always verify through official government or university websites. If something feels wrong,{" "}
                  <Link href="/mentor" className="font-semibold text-plum underline">ask your mentor</Link>.
                </p>
              </section>
            )}

            {keyDates.length > 0 && (
              <Block
                id="key-dates"
                title="Key dates"
                intro={
                  <>
                    From the official call for this cycle.{" "}
                    {opportunity.officialInfoVerifiedAt
                      ? `Checked ${new Date(opportunity.officialInfoVerifiedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}. `
                      : ""}
                    Always confirm on the{" "}
                    <a href={opportunity.officialUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-plum underline">
                      official page
                    </a>{" "}
                    before you act.
                  </>
                }
              >
                <ol>
                  {keyDates.map((k, i) => {
                    const end = k.endDate ? new Date(k.endDate) : null;
                    const past = (end ?? new Date(k.date)).getTime() < Date.now() - 86400000;
                    const shortDay = (iso: string | Date) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
                    return (
                      <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
                        {i < keyDates.length - 1 && <span aria-hidden="true" className="absolute left-[7px] top-5 h-[calc(100%-1rem)] w-px bg-rule-strong" />}
                        <span aria-hidden="true" className={`mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-[3px] bg-white ${past ? "border-rule-strong" : "border-brand"}`} />
                        <div className="min-w-0">
                          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${past ? "bg-rule text-slate" : "bg-lilac text-plum"}`}>
                            {shortDay(k.date)}
                            {end ? ` – ${shortDay(end)}` : ""}
                            {past ? " · passed" : ""}
                          </span>
                          <p className={`mt-1.5 font-semibold leading-snug ${past ? "text-slate" : "text-ink"}`}>{k.label}</p>
                          {k.note && <p className="mt-0.5 text-sm leading-relaxed text-slate">{k.note}</p>}
                          {k.url && (
                            <a href={k.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-plum hover:underline">
                              {k.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}
                              <ExternalLink size={12} aria-hidden="true" />
                              <span className="sr-only">(opens in a new tab)</span>
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </Block>
            )}

            {overview.length > 0 && (
              <Block id="overview" title="Overview">
                {renderBlocks(overview)}
                {opportunity.fieldsOfStudy?.length > 0 && (
                  <div className="mt-6">
                    <p className="text-xs text-slate">Fields of study</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {opportunity.fieldsOfStudy.slice(0, 10).map((f) => (
                        <li key={f} className="rounded-full bg-lilac px-3 py-1.5 text-sm font-semibold text-plum">{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </Block>
            )}

            {eligibility.length > 0 && (
              <Block id="eligibility" title="Who can apply">
                {renderBlocks(eligibility)}
              </Block>
            )}

            {opportunity.requirements.length > 0 && (
              <Block id="requirements" title="Requirements">
                <div className="grid gap-8 md:grid-cols-2">
                  {[
                    { title: "Must have", items: mustHave, strong: true },
                    { title: "Good to have", items: niceToHave, strong: false },
                  ].filter((g) => g.items.length > 0).map((g) => (
                    <div key={g.title} className={mustHave.length === 0 || niceToHave.length === 0 ? "md:col-span-2" : undefined}>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate">{g.title}</h3>
                      <ul className="mt-3 divide-y divide-rule">
                        {g.items.map((r, i) => (
                          <li key={i} className="flex gap-3 py-3.5">
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${g.strong ? "bg-brand text-white" : "bg-lilac text-plum"}`}
                            >
                              <Check size={12} strokeWidth={3} />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-base font-semibold text-ink">{r.label}</span>
                              {r.detail && <span className="mt-0.5 block text-sm leading-relaxed text-slate">{r.detail}</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Block>
            )}

            {requiredDocs.length > 0 && (
              <Block
                id="documents"
                title="Documents to prepare"
                intro={saved ? "Tick each one off as you gather it. Your progress saves automatically." : undefined}
              >
                {saved && (
                  <div className="mb-5">
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="text-slate">{docsDone} of {requiredDocs.length} gathered</span>
                      <span className="font-semibold text-brand">{Math.round((docsDone / requiredDocs.length) * 100)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-rule" role="progressbar" aria-label="Documents gathered" aria-valuenow={docsDone} aria-valuemin={0} aria-valuemax={requiredDocs.length}>
                      <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${(docsDone / requiredDocs.length) * 100}%` }} />
                    </div>
                  </div>
                )}
                <ul className="space-y-2">
                  {requiredDocs.map((doc) => {
                    const isDone = checkedDocs.includes(doc.docId);
                    const body = (
                      <span className="min-w-0 flex-1">
                        <span className={`flex flex-wrap items-center gap-2 text-base font-semibold ${isDone ? "text-slate line-through" : "text-ink"}`}>
                          {doc.label}
                          {doc.isRequired && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand-deep no-underline">Required</span>}
                        </span>
                        <span className="mt-0.5 block text-sm leading-relaxed text-slate">{doc.description}</span>
                      </span>
                    );
                    return (
                      <li key={doc.docId} className="rounded-2xl bg-lilac/60">
                        {saved ? (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isDone}
                            onClick={() => handleToggleDoc(doc.docId)}
                            disabled={togglingDoc === doc.docId}
                            className="flex w-full items-start gap-3 rounded-2xl p-4 text-left transition-colors hover:bg-lilac disabled:opacity-60"
                          >
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors ${
                                isDone ? "border-plum bg-plum text-white" : "border-rule-strong bg-white"
                              }`}
                            >
                              {isDone && <Check size={13} strokeWidth={3} />}
                            </span>
                            {body}
                          </button>
                        ) : (
                          <div className="flex items-start gap-3 p-4">
                            <FileText size={20} className="mt-0.5 shrink-0 text-plum" aria-hidden="true" />
                            {body}
                          </div>
                        )}
                        {doc.templateUrl && (
                          <a
                            href={doc.templateUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="-mt-2 ml-12 inline-flex min-h-touch items-center gap-1 pb-2 text-sm font-semibold text-plum hover:underline"
                          >
                            Download template <ArrowRight size={14} aria-hidden="true" />
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {!saved && (
                  <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-lilac p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-ink-soft">Save this opportunity to tick documents off as you gather them.</p>
                    <button type="button" onClick={handleSave} disabled={saving} aria-busy={saving} className="btn-brand btn-sm shrink-0 rounded-xl">
                      {saving ? "Saving" : "Save and track"}
                    </button>
                  </div>
                )}
              </Block>
            )}

            {/* What a strong applicant looks like: the one dark card, so it stands out */}
            <section id="strong-applicant" aria-labelledby="strong-heading" className="relative scroll-mt-24 overflow-hidden rounded-3xl bg-plum p-6 text-white sm:p-9">
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-32 h-72 w-72 bg-brand-glow opacity-40" />
              <div className="relative">
                <h2 id="strong-heading" className="flex items-center gap-2 font-hero text-xl font-bold sm:text-2xl">
                  <Sparkles size={22} className="text-brand" aria-hidden="true" />
                  What a strong applicant looks like
                </h2>
                {hasBreakdown ? (
                  <p className="mt-4 max-w-prose text-base leading-relaxed text-white/85">{opportunity.strongApplicantProfile}</p>
                ) : generating ? (
                  <div className="mt-5 max-w-md" role="status">
                    <ProgressBar label="Generating breakdown" />
                    <p className="mt-2 text-sm text-white/75">Reading the criteria and past winners. This takes a few seconds.</p>
                  </div>
                ) : error?.startsWith("UPGRADE_REQUIRED:breakdown") ? (
                  <div className="mt-5"><UpgradePrompt feature="breakdown" /></div>
                ) : (
                  <>
                    <p className="mt-3 max-w-prose text-sm leading-relaxed text-white/80">
                      A short profile of the applicant this panel tends to pick, so you can see where you already fit and what to strengthen.
                    </p>
                    <button type="button" onClick={handleGenerateBreakdown} className="btn-brand mt-6 rounded-xl">
                      <Sparkles size={16} aria-hidden="true" />
                      Show me the profile
                    </button>
                  </>
                )}
              </div>
            </section>

            <Block
              id="coaches"
              title={coaches.length > 0 ? "Coaches for this scholarship" : "Human coaches"}
              intro={
                coaches.length > 0
                  ? "Work with someone who has been where you want to go: a past winner or a former selection panel member. We check every winner’s award before their profile goes live."
                  : undefined
              }
            >
              {coaches.length > 0 ? (
                <ul className="grid gap-4 sm:grid-cols-2">
                  {coaches.map((coach) => (
                    <CoachCard
                      key={coach._id}
                      coach={coach}
                      highlightOpportunityId={opportunity._id}
                      surface="bg-lilac/60"
                      bookHref={user ? `/coaches/${coach._id}/book?opp=${opportunity._id}` : `/login?next=/coaches/${coach._id}/book?opp=${opportunity._id}`}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate">
                  No coaches are available for this scholarship yet.{" "}
                  <Link href="/coaches" className="font-semibold text-plum hover:underline">Browse all coaches</Link>
                </p>
              )}
            </Block>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-2">
              <p className="text-sm text-slate">See something wrong with this listing?</p>
              <button
                type="button"
                onClick={() => {
                  if (!user) { router.push(`/login?next=/opportunities/${opportunity._id}`); return; }
                  setReportOpen(true);
                  setReportDone(false);
                }}
                className="min-h-touch px-1 text-sm font-semibold text-plum underline-offset-2 hover:underline"
              >
                Report wrong data
              </button>
            </div>

            {reportDone && <Alert variant="ok">Thanks for reporting. We will review this shortly.</Alert>}
            {error && !error.startsWith("UPGRADE_REQUIRED:breakdown") && <Alert variant="danger">{error}</Alert>}
          </div>

          {/* Rail: the application path, then quick links to each section */}
          <aside aria-label="Your path to applying" className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-3xl bg-white p-6">
              <h2 className="font-hero text-lg font-bold text-ink">Your path to applying</h2>
              <ol className="mt-5">
                {steps.map((s, i) => (
                  <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < steps.length - 1 && <span aria-hidden="true" className="absolute left-[13px] top-8 h-[calc(100%-2.25rem)] w-px bg-rule-strong" />}
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        s.done ? "bg-plum text-white" : "bg-white text-slate ring-2 ring-inset ring-rule-strong"
                      }`}
                    >
                      {s.done ? <Check size={14} strokeWidth={3} /> : i + 1}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-semibold text-ink">
                        {s.title}
                        {s.done && <span className="sr-only"> (done)</span>}
                      </p>
                      <p className="mt-0.5 text-sm text-slate">{s.body}</p>
                      {s.action && <div className="mt-1">{s.action}</div>}
                    </div>
                  </li>
                ))}
              </ol>
              {opportunity.requiresInterview === false && (
                <p className="mt-5 rounded-xl bg-lilac px-3 py-2 text-xs text-ink-soft">No interview stage for this opportunity.</p>
              )}
            </div>

            <nav aria-label="On this page" className="hidden rounded-3xl bg-white p-6 lg:block">
              <p className="text-xs text-slate">On this page</p>
              <ul className="mt-2">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="flex min-h-[2.25rem] items-center text-sm font-medium text-ink-soft transition-colors hover:text-plum">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        </div>
      </div>

      {/* Report dialog */}
      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report wrong data">
        <div className="light-fields space-y-5">
          <p className="-mt-3 text-sm text-slate">Help us keep this listing accurate.</p>

          <fieldset>
            <legend className="label">What is wrong?</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup">
              {[
                { value: "wrong_deadline", label: "Wrong deadline" },
                { value: "wrong_country", label: "Wrong country" },
                { value: "wrong_degree", label: "Wrong degree level" },
                { value: "broken_link", label: "Broken link" },
                { value: "inactive", label: "No longer active" },
                { value: "wrong_info", label: "Other wrong info" },
                { value: "other", label: "Other" },
              ].map((opt) => {
                const selected = reportType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setReportType(opt.value)}
                    className={`min-h-touch rounded-xl p-3 text-left text-sm transition-colors ${
                      selected ? "bg-lilac font-semibold text-plum ring-2 ring-plum" : "bg-white text-ink-soft ring-1 ring-inset ring-control hover:bg-lilac/60"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="rp-details" className="label">Details <span className="font-normal text-slate">(optional)</span></label>
            <textarea
              id="rp-details"
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              className="textarea"
              placeholder="What is the correct information?"
              maxLength={500}
            />
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setReportOpen(false)} className="btn-secondary flex-1 rounded-xl">
              Cancel
            </button>
            <button type="button" onClick={handleReport} disabled={!reportType || reportLoading} aria-busy={reportLoading} className="btn-brand flex-1 rounded-xl">
              {reportLoading ? "Sending" : "Submit report"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
