"use client";

import { useEffect, useState, Suspense } from "react";
import { hasAiAccess } from "@/lib/plan";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Interview, InterviewQuestion, Opportunity } from "@/lib/types";
import UpgradePrompt from "@/components/UpgradePrompt";
import { QuestionGuidance } from "@/components/QuestionGuidance";
import { Alert, EmptyState } from "@/components/ui/States";
import { Mic } from "lucide-react";
import { SkeletonPage } from "@/components/ui/Skeleton";

export default function InterviewPage() {
  return (
    <Suspense>
      <InterviewPageInner />
    </Suspense>
  );
}

function InterviewPageInner() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const opportunityId = searchParams.get("opportunity");

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [selectedOppId, setSelectedOppId] = useState<string>(opportunityId || "");
  const [interview, setInterview] = useState<Interview | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pastInterviews, setPastInterviews] = useState<any[]>([]);
  const [view, setView] = useState<"select" | "active" | "completed">("select");
  // The question the student has just answered. While set, we show how strong answers look.
  const [reviewing, setReviewing] = useState<InterviewQuestion | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    if (user.savedOpportunities.length === 0) return;

    Promise.all(
      user.savedOpportunities.slice(0, 15).map((s) =>
        api.get<{ opportunity: Opportunity }>(`/opportunities/${s.opportunity}`, { auth: false })
          .then((r) => r.opportunity)
          .catch(() => null)
      )
    ).then((results) => setOpportunities(results.filter(Boolean) as Opportunity[]));

    api.get<{ interviews: any[] }>("/interviews")
      .then(({ interviews }) => setPastInterviews(interviews))
      .catch(() => {});
  }, [user]);

  function open(iv: Interview) {
    setInterview(iv);
    setReviewing(null);
    setAnswer("");
    setView(iv.status === "completed" ? "completed" : "active");
  }

  async function startInterview() {
    if (!selectedOppId) { setError("Select an opportunity first."); return; }
    setLoading(true);
    setError(null);
    try {
      const { interview: iv } = await api.post<{ interview: Interview; resumed: boolean }>(
        `/interviews/${selectedOppId}/start`
      );
      open(iv);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't start interview.");
    } finally {
      setLoading(false);
    }
  }

  async function submitAnswer() {
    if (!interview || answer.trim().length < 10) return;
    setSubmitting(true);
    setError(null);
    try {
      const { interview: updated, guidance } = await api.post<{
        interview: Interview;
        guidance: InterviewQuestion;
        completed: boolean;
      }>(`/interviews/${interview._id}/answer`, { answer: answer.trim() });
      setInterview(updated);
      setReviewing(guidance);
      setAnswer("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't submit answer.");
    } finally {
      setSubmitting(false);
    }
  }

  function nextQuestion() {
    setReviewing(null);
    if (interview?.status === "completed") setView("completed");
  }

  const currentQuestionIndex = interview?.questions.findIndex((q) => !q.answeredAt) ?? -1;
  const currentQuestion: InterviewQuestion | undefined = interview?.questions[currentQuestionIndex];


  if (authLoading) return <SkeletonPage variant="list" />;
  if (!user) return null;

  const isPro = hasAiAccess(user);

  if (!isPro) {
    return (
      <InterviewFrame eyebrow="Mock interview" title="Practise your interview" intro="Practise the questions scholarship panels ask, and see what strong answers look like.">
        <UpgradePrompt feature="interview" />
      </InterviewFrame>
    );
  }

  // Just answered: show the panel's motive and a range of strong answers.
  if (view === "active" && interview && reviewing) {
    const total = interview.questions.length;
    const answeredCount = interview.questions.filter((q) => !!q.answeredAt).length;
    const last = interview.status === "completed";
    return (
      <InterviewFrame eyebrow="Mock interview" title={interview.opportunityTitle} small>
        <Progress done={answeredCount} total={total} label={`Question ${answeredCount} of ${total}`} />

        <section className={`${CARD} mt-6`} aria-labelledby="reviewed-question">
          <h2 id="reviewed-question" className="font-hero text-xl font-bold leading-snug text-ink">{reviewing.question}</h2>
          <p className="mt-2 text-sm text-slate">
            Your answer was not saved or marked. Compare it with the approaches below and tighten it.
          </p>
          <div className="mt-6 border-t border-rule pt-6">
            <QuestionGuidance q={reviewing} />
          </div>
        </section>

        <button type="button" onClick={nextQuestion} className={`${BIG_BTN} mt-6`}>
          {last ? "See all questions" : "Next question"}
        </button>
      </InterviewFrame>
    );
  }

  if (view === "active" && interview && currentQuestion) {
    const answered = interview.questions.filter((q) => !!q.answeredAt);
    const total = interview.questions.length;

    return (
      <InterviewFrame eyebrow="Mock interview" title={interview.opportunityTitle} small>
        <Progress done={answered.length} total={total} label={`Question ${currentQuestionIndex + 1} of ${total}`} right={`${answered.length} answered`} />

        <section className={`${CARD} mt-6`} aria-labelledby="current-question">
          <h2 id="current-question" className="font-hero text-xl font-bold leading-snug text-ink sm:text-2xl">{currentQuestion.question}</h2>

          <label htmlFor="iv-answer" className="label mt-6">Your answer</label>
          <textarea
            id="iv-answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Write the answer you would give, or say it out loud and jot down the key points."
            rows={6}
            disabled={submitting}
            className="textarea"
          />
          <p className="help">
            Nobody reads this. It is not saved or scored. Committing to an answer first makes the comparison on the next screen useful.
          </p>
          {error && <Alert variant="danger" className="mt-3">{error}</Alert>}
        </section>

        <button
          type="button"
          onClick={submitAnswer}
          disabled={submitting || answer.trim().length < 10}
          aria-busy={submitting}
          className={`${BIG_BTN} mt-6`}
        >
          {submitting ? "Opening the guide" : "Show me strong answers"}
        </button>
      </InterviewFrame>
    );
  }

  if (view === "completed" && interview) {
    return (
      <InterviewFrame eyebrow="Practice complete" title={interview.opportunityTitle} intro={interview.overallFeedback} small>
        <ol className="space-y-3">
          {interview.questions.map((q, i) => (
            <li key={q.key ?? i}>
              <details className="group rounded-2xl bg-white">
                <summary className="flex min-h-touch cursor-pointer list-none items-start justify-between gap-3 p-5 sm:px-6">
                  <span className="font-hero font-semibold text-ink">{i + 1}. {q.question}</span>
                  <span className="shrink-0 text-sm font-semibold text-plum group-open:hidden">Show guide</span>
                  <span className="hidden shrink-0 text-sm font-semibold text-plum group-open:inline">Hide guide</span>
                </summary>
                <div className="border-t border-rule p-5 sm:px-6">
                  <QuestionGuidance q={q} />
                </div>
              </details>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => { setInterview(null); setView("select"); }} className="btn-brand">
            Practise another scholarship
          </button>
          <Link href="/mentor" className="inline-flex min-h-touch items-center rounded-xl px-5 text-sm font-semibold text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-white">
            Ask your mentor for tips
          </Link>
        </div>
      </InterviewFrame>
    );
  }

  const selectedOpp = opportunities.find((o) => o._id === selectedOppId);
  const noInterview = selectedOpp?.requiresInterview === false;

  return (
    <InterviewFrame
      eyebrow="Mock interview"
      title="Practise your interview"
      intro="Pick a scholarship and work through 8 questions panels commonly ask. After each answer you see why they ask it and a range of strong ways to respond."
    >
      <div className="space-y-6">
        {opportunities.length === 0 ? (
          <EmptyState
            className="bg-white"
            icon={Mic}
            title="Save an opportunity to practise"
            description="Mock interviews are built from the opportunities you have saved."
            action={<Link href="/discover" className="btn-brand">Browse opportunities</Link>}
          />
        ) : (
          <fieldset>
            <legend className="text-sm text-ink-soft sm:text-base">Which scholarship are you practising for?</legend>
            <div role="radiogroup" className="mt-5 space-y-4">
              {opportunities.map((opp) => {
                const none = opp.requiresInterview === false;
                const selected = selectedOppId === opp._id;
                return (
                  <button
                    key={opp._id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => !none && setSelectedOppId(opp._id)}
                    disabled={none}
                    className={`flex min-h-touch w-full items-center gap-4 rounded-3xl bg-white px-5 py-5 text-left transition-shadow disabled:cursor-not-allowed disabled:opacity-50 sm:px-7 ${
                      selected ? "ring-2 ring-plum" : "hover:ring-1 hover:ring-rule-strong"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? "border-plum" : "border-control"}`}
                    >
                      {selected && <span className="h-2.5 w-2.5 rounded-full bg-plum" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-hero text-lg font-bold text-ink">{opp.title}</span>
                        {none ? (
                          <span className="badge shrink-0">No interview</span>
                        ) : opp.requiresInterview ? (
                          <span className="shrink-0 rounded-full bg-lilac px-2.5 py-1 text-xs font-semibold text-plum">Interview required</span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-sm text-ink-soft">{[opp.provider, opp.country].filter(Boolean).join(" · ")}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {error && <Alert variant="danger">{error}</Alert>}

        {noInterview && (
          <p className="text-sm text-slate">This scholarship does not include an interview stage, so no mock session is needed.</p>
        )}

        {opportunities.length > 0 && (
          <button
            type="button"
            onClick={startInterview}
            disabled={loading || !selectedOppId || noInterview}
            aria-busy={loading}
            className={`${BIG_BTN} !mt-10`}
          >
            {loading ? "Starting" : "Start mock interview"}
          </button>
        )}

        {pastInterviews.length > 0 && (
          <section aria-labelledby="past-heading" className="pt-8">
            <h2 id="past-heading" className="font-hero text-lg font-bold text-ink">Past sessions</h2>
            <ul className="mt-4 space-y-3">
              {pastInterviews.map((iv) => (
                <li key={iv._id}>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const { interview: loaded } = await api.get<{ interview: Interview }>(`/interviews/${iv._id}`);
                        open(loaded);
                      } catch (err) {
                        setError(err instanceof ApiError ? err.message : "Couldn't open that session.");
                      }
                    }}
                    className="min-h-touch w-full rounded-2xl bg-white px-5 py-4 text-left transition-shadow hover:ring-1 hover:ring-rule-strong"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="font-hero text-sm font-semibold text-ink">{iv.opportunityTitle}</span>
                      <span className={`badge ${iv.status === "completed" ? "badge-ok" : ""}`}>
                        {iv.status === "completed" ? "Completed" : "In progress"}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-sm text-slate">{new Date(iv.createdAt).toLocaleDateString("en-GB")}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </InterviewFrame>
  );
}

const CARD = "rounded-3xl bg-white p-6 sm:p-8";
const BIG_BTN = "btn-brand btn-block min-h-14 rounded-xl text-base";

/** Lilac page with the "eyebrow, big title, intro" header used across the signed-in redesign (Deadlines, Dashboard). */
function InterviewFrame({
  eyebrow,
  title,
  intro,
  small,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  /** Long titles (a scholarship name) get a smaller size than the page title. */
  small?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="light-fields min-h-screen bg-lilac px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-4xl">
        <header className="font-hero">
          <p className="text-base text-ink-soft">{eyebrow}</p>
          <h1 className={`mt-1 font-bold leading-tight tracking-tight text-ink ${small ? "text-3xl sm:text-4xl" : "text-4xl sm:text-6xl"}`}>{title}</h1>
          {intro && <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-soft sm:text-base">{intro}</p>}
        </header>
        <div className="mt-10">{children}</div>
      </div>
    </div>
  );
}

/** "Question 3 of 8" with an orange bar. */
function Progress({ done, total, label, right }: { done: number; total: number; label: string; right?: string }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">{label}</p>
        {right && <p className="text-sm text-slate">{right}</p>}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total} aria-label="Interview progress">
        <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
      </div>
    </div>
  );
}
