"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Alert } from "@/components/ui/States";
import OnboardingCvUpload from "@/components/OnboardingCvUpload";

const TARGET_COUNTRIES = [
  "United Kingdom", "United States", "Germany", "Canada", "Australia",
  "Netherlands", "Sweden", "France", "Japan", "South Korea",
  "Norway", "Denmark", "Switzerland", "Belgium", "Ireland",
  "New Zealand", "Finland", "Austria", "Italy", "China",
];

const STUDY_FIELDS = [
  "Computer Science & IT", "Engineering", "Business & Management",
  "Economics", "Medicine & Health Sciences", "Public Health",
  "Law", "Agriculture", "Education", "Social Sciences",
  "Environmental Science", "Architecture", "Arts & Design",
  "Humanities", "International Relations", "Finance",
  "Development Studies", "Journalism & Media", "Mathematics",
  "Public Policy",
];

const DEGREE_LEVELS = [
  { value: "undergraduate", label: "Undergraduate (Bachelor's)" },
  { value: "masters", label: "Master's / Postgraduate" },
  { value: "phd", label: "PhD / Doctoral" },
  { value: "postdoc", label: "Postdoctoral" },
  { value: "professional", label: "Professional / Executive" },
];

const STEPS = ["Countries", "Subjects", "Your CV"];

/** Outline pill; selected is brand orange with dark text (6:1). */
function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-touch items-center rounded-full border px-5 text-base transition-colors ${
        active ? "border-brand bg-brand text-ink" : "border-ink bg-white text-ink hover:bg-lilac"
      }`}
    >
      {children}
    </button>
  );
}

const primaryBtn =
  "inline-flex min-h-touch items-center justify-center rounded-lg bg-brand px-10 font-button text-base text-ink transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-50";
const secondaryBtn =
  "inline-flex min-h-touch items-center justify-center rounded-lg px-8 font-button text-base text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-lilac";

export default function OnboardingPage() {
  const router = useRouter();
  const { refreshUser, user, loading: authLoading } = useAuth();
  const [step, setStep] = useState(1);
  // Step 3 shows its intro first; "Upload CV now" swaps in the uploader.
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!authLoading && user?.isCoach) router.replace("/coaches/dashboard");
  }, [authLoading, user, router]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1 state
  const [targetCountries, setTargetCountries] = useState<string[]>([]);

  // Step 2 state
  const [targetFields, setTargetFields] = useState<string[]>([]);
  const [targetDegreeLevel, setTargetDegreeLevel] = useState("");

  function toggleItem<T>(list: T[], item: T, max: number): T[] {
    return list.includes(item)
      ? list.filter((x) => x !== item)
      : list.length < max
      ? [...list, item]
      : list;
  }

  async function saveStep1() {
    setSaving(true);
    setError(null);
    try {
      await api.patch("/profile/questionnaire", { targetCountries });
      setStep(2);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function saveStep2() {
    setSaving(true);
    setError(null);
    try {
      await api.patch("/profile/questionnaire", { targetFields, targetDegreeLevel });
      setStep(3);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function finish() {
    await refreshUser();
    router.push("/cv");
  }

  const heading = "font-hero text-3xl font-bold leading-tight tracking-tight text-ink sm:text-5xl";
  const intro = "mt-4 max-w-2xl text-sm leading-relaxed text-ink-soft";

  return (
    <div className="flex flex-1 flex-col bg-plum bg-gradient-to-b from-plum to-[#231924] px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
      <div className="mx-auto w-full max-w-6xl">
        {/* Progress: three labelled steps */}
        <ol className="grid grid-cols-3 gap-3 sm:gap-6" aria-label="Setup progress">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const state = n < step ? "done" : n === step ? "current" : "todo";
            return (
              <li key={label} aria-current={state === "current" ? "step" : undefined}>
                <div className={`h-2 rounded-full ${state === "todo" ? "bg-white/90" : "bg-brand"}`} />
                <p className={`mt-3 text-sm ${state === "current" ? "font-semibold text-white" : "text-white/65"}`}>
                  {n}. {label}
                  {state === "done" && <span className="sr-only"> (done)</span>}
                </p>
              </li>
            );
          })}
        </ol>

        <div className="mt-10 rounded-2xl bg-white px-5 py-8 shadow-overlay sm:mt-16 sm:px-12 sm:py-12 lg:px-24">
          {/* Step 1: Target countries */}
          {step === 1 && (
            <div>
              <h1 className={heading}>Where do you want to study?</h1>
              <p className={intro}>
                Pick the countries you are interested in. We will show scholarships from these countries first. Choose up to 6.
              </p>

              <div className="mt-8 flex flex-wrap gap-3" role="group" aria-label="Countries">
                {TARGET_COUNTRIES.map((c) => (
                  <Pill key={c} active={targetCountries.includes(c)} onClick={() => setTargetCountries(toggleItem(targetCountries, c, 6))}>
                    {c}
                  </Pill>
                ))}
              </div>
              <p className="mt-3 text-sm text-slate" aria-live="polite">{targetCountries.length} of 6 chosen</p>

              {error && <Alert variant="danger" className="mt-4">{error}</Alert>}

              <div className="mt-10 flex flex-wrap items-center gap-4">
                <button type="button" onClick={saveStep1} disabled={saving} aria-busy={saving} className={primaryBtn}>
                  {saving ? "Saving" : "Continue"}
                </button>
                <button type="button" onClick={() => setStep(2)} className={secondaryBtn}>
                  Skip for now
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Field of study + degree level */}
          {step === 2 && (
            <div>
              <h1 className={heading}>What do you want to study?</h1>
              <p className={intro}>
                Choose your fields of interest (up to 5) and the degree level you are aiming for.
              </p>

              <div className="mt-8 flex flex-wrap gap-3" role="group" aria-label="Fields of interest">
                {STUDY_FIELDS.map((f) => (
                  <Pill key={f} active={targetFields.includes(f)} onClick={() => setTargetFields(toggleItem(targetFields, f, 5))}>
                    {f}
                  </Pill>
                ))}
              </div>
              <p className="mt-3 text-sm text-slate" aria-live="polite">{targetFields.length} of 5 chosen</p>

              <div className="mt-8">
                <p id="degree-label" className="font-hero text-lg font-semibold text-ink">Target degree level</p>
                <div className="mt-3 flex flex-wrap gap-3" role="group" aria-labelledby="degree-label">
                  {DEGREE_LEVELS.map((d) => (
                    <Pill key={d.value} active={targetDegreeLevel === d.value} onClick={() => setTargetDegreeLevel(targetDegreeLevel === d.value ? "" : d.value)}>
                      {d.label}
                    </Pill>
                  ))}
                </div>
              </div>

              {error && <Alert variant="danger" className="mt-4">{error}</Alert>}

              <div className="mt-10 flex flex-wrap items-center gap-4">
                <button type="button" onClick={saveStep2} disabled={saving} aria-busy={saving} className={primaryBtn}>
                  {saving ? "Saving" : "Continue"}
                </button>
                <button type="button" onClick={() => setStep(3)} className={secondaryBtn}>
                  Skip for now
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Upload CV, intro first, then the uploader */}
          {step === 3 && !uploading && (
            <div>
              <h1 className={heading}>Upload your CV</h1>
              <p className={intro}>
                Your CV lets us match scholarships to your real background and coach you with specifics instead of generic advice.
              </p>

              <div className="mt-8">
                <p className="font-hero text-base font-semibold text-ink">What your CV unlocks</p>
                <ul className="mt-4 space-y-3">
                  {[
                    "Scholarship matching scored against your real experience",
                    "A readiness score with specific gaps identified",
                    "Mentor advice that references your actual background",
                    "Mock interview questions tailored to each scholarship",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-ink-soft">
                      <Check size={18} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-4">
                <button type="button" onClick={() => setUploading(true)} className={primaryBtn}>
                  Upload CV now
                </button>
                <button type="button" onClick={finish} className={secondaryBtn}>
                  Skip and continue
                </button>
              </div>
            </div>
          )}

          {step === 3 && uploading && (
            <div>
              <h1 className="font-hero text-3xl font-bold tracking-tight text-ink">CV and background</h1>
              <div className="mt-8 max-w-2xl">
                <OnboardingCvUpload onClose={() => setUploading(false)} onUploaded={refreshUser} onProceed={() => router.push("/cv")} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
