export interface EducationEntry {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startYear?: number;
  endYear?: number;
  gpa?: string;
  notes?: string;
}

export interface ExperienceEntry {
  organization: string;
  role: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  description?: string;
}

export interface CVData {
  rawText: string;
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  summary?: string;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  volunteerExperience: ExperienceEntry[];
  skills: string[];
  certifications: string[];
  languages: string[];
  parsedAt: string;
  sourceFileName: string;
}

export interface SavedOpportunity {
  opportunity: string;
  savedAt: string;
  status: "interested" | "in_progress" | "submitted" | "awarded" | "rejected" | "withdrawn";
  personalDeadlineReminder?: string;
  notes?: string;
  checkedDocs?: string[];
}

export interface Subscription {
  /** "pro" is the old name for Plus. Use user.entitlements for what the person can do. */
  plan: "free" | "pro" | "single" | "plus" | "max";
  status: "active" | "past_due" | "canceled" | "trialing";
  gateway?: "stripe" | "paystack" | "manual";
  currentPeriodEnd?: string;
  trialStartedAt?: string;
  cancelAtPeriodEnd?: boolean;
}

export interface Celebration {
  _id: string;
  displayName: string;
  country?: string;
  photoUrl?: string;
  opportunityTitle: string;
  opportunityProvider?: string;
  awardType: string;
  message: string;
  isFeatured: boolean;
  createdAt: string;
}

export interface TestScores {
  ielts?: number;
  toefl?: number;
  gre?: number;
  gmat?: number;
  sat?: number;
  duolingo?: number;
}

export interface UserProfile {
  targetCountries: string[];
  targetFields: string[];
  targetDegreeLevel?: string;
  targetStartDate?: string;
  annualBudgetUSD?: number;
  testScores?: TestScores;
  updatedAt?: string;
}

export interface ReadinessDimension {
  id: string;
  label: string;
  score: number;
  max: number;
  feedback: string;
  actions: string[];
}

export interface ReadinessScore {
  overall: number;
  dimensions: ReadinessDimension[];
  topActions: { action: string; impact: "high" | "medium" | "low" }[];
  generatedAt: string;
  cvParsedAt?: string;
  profileUpdatedAt?: string;
}

export interface RoadmapWeek {
  week: number;
  label: string;
  tasks: string[];
  milestone?: string;
}

export interface Roadmap {
  title: string;
  overview: string;
  weeks: RoadmapWeek[];
  generatedAt: string;
  profileUpdatedAt?: string;
  completedTasks: string[];
}

export interface User {
  _id: string;
  fullName: string;
  email: string;
  country: string;
  /** Nigeria: one of the 36 states or "Federal Capital Territory". Elsewhere: a province or region, if given. */
  state?: string;
  /** "cv" when it was read from the CV's location line rather than chosen. */
  stateSource?: "user" | "cv";
  photoUrl?: string;
  targetFields: string[];
  cvData?: CVData;
  savedOpportunities: SavedOpportunity[];
  subscription: Subscription;
  coachingUsed: number;
  isAdmin: boolean;
  isCoach?: boolean;
  /** Latest coach application: "pending" while under review. */
  coachStatus?: "pending" | "approved" | "rejected" | null;
  /** Newly approved coach who has not opened the portal yet: send them there once. */
  coachWelcomePending?: boolean;
  /** Plan, limits and usage this period, computed by the API. */
  entitlements?: Entitlements;
  profile?: UserProfile;
  readinessCache?: ReadinessScore;
  roadmapCache?: Roadmap;
  referralCode?: string;
  /** Weekly roadmap email and roadmap-in-calendar switches; missing means on. */
  notificationPrefs?: {
    weeklyRoadmapEmail?: boolean;
    roadmapInCalendar?: boolean;
    weeklyDigest?: boolean;
    deadlineReminders?: boolean;
    planReminders?: boolean;
    reopenedAlerts?: boolean;
  };
}

export interface ReferralStats {
  referralCode: string;
  referralLink: string;
  stats: {
    total: number;
    rewarded: number;
    pending: number;
    freeMonthsEarned: number;
  };
}

export type OpportunityType = "scholarship" | "study_program" | "immigration_pathway" | "incubator" | "fellowship";
export type DegreeLevel = "undergraduate" | "masters" | "phd" | "postdoc" | "professional" | "none";

export interface Requirement {
  label: string;
  category: "academic" | "language" | "experience" | "citizenship" | "financial" | "other";
  isHard: boolean;
  detail?: string;
}

export interface EssayPrompt {
  promptId: string;
  label: string;
  question: string;
  maxCharacters?: number;
  maxWords?: number;
  guidance?: string;
}

export interface ReferenceLetterQuestion {
  text: string;
  optional?: boolean;
}

export interface ReferenceLetterConfig {
  instructions: string;
  questions: ReferenceLetterQuestion[];
  count: number;
}

export type ApplicationProcessType = "essay_based" | "document_based" | "hybrid";

export interface RequiredDocument {
  docId: string;
  label: string;
  description: string;
  category: "cv" | "leadership" | "work_experience" | "motivation" | "recommendation" | "other";
  isRequired: boolean;
  templateUrl?: string;
  instructions?: string;
}

export interface ApplicationProcess {
  type: ApplicationProcessType;
  requiredDocuments: RequiredDocument[];
  notes?: string;
}

export interface Opportunity {
  _id: string;
  title: string;
  provider: string;
  type: OpportunityType;
  country: string;
  region?: string;
  fieldsOfStudy: string[];
  degreeLevel: DegreeLevel;
  deadline?: string;
  applicationOpens?: string;
  /** Official milestones for the current cycle (e.g. document release, admission window). */
  keyDates?: { label: string; date: string; endDate?: string; note?: string; url?: string }[];
  officialInfoVerifiedAt?: string;
  fundingCoverage?: string;
  objectives: string;
  eligibilitySummary: string;
  requirements: Requirement[];
  essayPrompts?: EssayPrompt[];
  referenceLetterConfig?: ReferenceLetterConfig;
  applicationProcess?: ApplicationProcess;
  requiresInterview?: boolean;
  strongApplicantProfile?: string;
  winCount?: number;
  officialUrl: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompetitivePosition {
  tier: "strong" | "competitive" | "borderline" | "longshot";
  standoutFactors: string[];
  gapFromWinner: string;
}

export interface CoachingOutput {
  scholarshipObjectives: string;
  backgroundAlignment: string;
  essayStrategy: string;
  documentStrategy?: string;
  weaknesses: { gap: string; mitigation: string }[];
  requirementBreakdown: { requirementLabel: string; guidance: string }[];
  timeline: { milestone: string; targetDate?: string; deliverable: string }[];
  applicationGuide: string;
  competitivePosition?: CompetitivePosition;
  generatedAt: string;
  modelVersion: string;
  /** "you" when written to the student in the second person; older coaching has none. */
  voice?: string;
  cvParsedAt?: string;
  /** One entry per chosen university programme (Dec 2026). */
  programmeStrategy?: { program?: string; school?: string; fit: string; angle: string; check: string }[];
  /** The programmes this coaching was written for. Absent on coaching from before Dec 2026. */
  targets?: { program?: string; school?: string }[];
}

export interface RecommendationMatch {
  opportunityId: string;
  fitScore: number | null;
  fitTier: "strong" | "good" | "moderate" | "weak";
  reasoning: string;
  standoutFactor: string | null;
  urgency?: string;
  opportunity: Opportunity;
}

export interface EssayDraft {
  _id: string;
  promptId?: string;
  title: string;
  content: string;
  version: number;
  submittedAt: string;
  feedback?: {
    overallAssessment: string;
    strengths: string[];
    issues: { location: string; problem: string; suggestion: string }[];
    authenticityNotes: string;
    reviewedAt: string;
  };
  rewrite?: {
    content: string;
    styleNotes: string;
    changesApplied: string[];
    generatedAt: string;
  };
}

export interface ReferenceLetterReview {
  overallAssessment: string;
  strengths: string[];
  issues: { location: string; problem: string; suggestion: string }[];
  complianceNotes?: string;
  reviewedAt: string;
}

export interface ReferenceLetter {
  _id: string;
  letterType: "work" | "academic" | "other";
  originalFileName: string;
  refereeOrganization?: string;
  uploadedAt: string;
  review?: ReferenceLetterReview;
  /** Structured briefing document for the referee — guidance on what to write, not a ghostwritten letter */
  suggestedRewrite?: {
    content: string;
    styleNotes: string;
    generatedAt: string;
  };
}

export interface ApplicationDocumentReview {
  overallAssessment: string;
  strengths: string[];
  issues: { location: string; problem: string; suggestion: string }[];
  reviewedAt: string;
}

export interface ApplicationDocument {
  _id: string;
  docId: string;
  label: string;
  originalFileName: string;
  uploadedAt: string;
  review?: ApplicationDocumentReview;
  suggestion?: {
    content: string;
    styleNotes: string;
    generatedAt: string;
  };
}

export interface Application {
  _id: string;
  user: string;
  opportunity: Opportunity | string;
  targetApplications: { program?: string; school?: string }[];
  coaching?: CoachingOutput;
  essayDrafts: EssayDraft[];
  referenceLetters: ReferenceLetter[];
  applicationDocuments: ApplicationDocument[];
  status: "draft" | "coaching_generated" | "in_review" | "submitted" | "outcome_recorded";
  outcome?: "pending" | "awarded" | "rejected" | "waitlisted";
}

export interface GoodAnswer {
  angle: string;
  answer: string;
}

/** Guidance fields are only present once the student has submitted their answer. */
export interface InterviewQuestion {
  key?: string;
  question: string;
  context?: string;
  goodAnswers?: GoodAnswer[];
  avoid?: string[];
  answeredAt?: string;
}

export interface Interview {
  _id: string;
  opportunity: string;
  opportunityTitle: string;
  opportunityProvider: string;
  questions: InterviewQuestion[];
  overallFeedback?: string;
  status: "in_progress" | "completed";
  createdAt: string;
  updatedAt: string;
}

export interface CountryGuide {
  code: string;
  name: string;
  flag: string;
  tagline: string;
  /** Optional editorial headline for the overview section, e.g. "Shorter degrees. Smarter maths." */
  overviewHeadline?: string;
  overview: string;
  scholarshipCulture: string;
  livingCosts: string;
  visaProcess: string;
  topUniversities: string[];
  popularScholarships: string[];
  bestFor: string[];
  avgMonthlyExpensesUSD: number;
  officialLanguage: string;
  applicationLanguage: string;
  requiresLanguageTest: boolean;
  commonLanguageTests: string[];
  intakeMonths: string[];
  pros: string[];
  cons: string[];
}

export interface CountrySummary {
  code: string;
  name: string;
  flag: string;
  tagline: string;
  bestFor: string[];
  avgMonthlyExpensesUSD: number;
  applicationLanguage: string;
}

export type GrantTag =
  | "africa"
  | "technology"
  | "innovation"
  | "inclusion"
  | "talent"
  | "education"
  | "youth";

export interface Grant {
  _id: string;
  title: string;
  provider: string;
  description: string;
  amount?: string;
  deadline?: string;
  url: string;
  tags: GrantTag[];
  region?: string;
  source: string;
  imageUrl?: string;
  isOpen: boolean;
  scrapedAt: string;
}

export interface GrantsResponse {
  grants: Grant[];
  total: number;
  page: number;
  pages: number;
  lastScrapedAt: string | null;
}

export interface HumanCoach {
  _id: string;
  name: string;
  bio: string;
  photoUrl?: string;
  credential: "alumni" | "panel_member";
  credentialYear?: number;
  scholarships: {
    opportunityId: string;
    opportunityTitle: string;
    /** Country of the scholarship (directory filter). */
    country?: string;
    /** The coach won this one and we verified their proof. */
    verifiedWin?: boolean;
  }[];
  sessionFeeUSD: number;
  platformFeePercent: number;
  linkedIn?: string;
  status: "pending" | "approved" | "rejected";
  totalSessions: number;
  /** Null until the coach has 3 reviews, so one review can't define them. */
  averageRating?: number | null;
  ratingCount?: number;
  verifiedAwards?: { opportunityId: string; scholarshipTitle: string; awardYear: number; verifiedAt: string }[];
  /** ScolarNav confirmed the credential (a verified award, or an invited panel member). */
  credentialVerified?: boolean;
  approvedAt?: string;
  createdAt: string;
}

export interface CoachReview {
  _id: string;
  rating: number;
  comment: string;
  ratedAt: string;
  reviewer: { firstName: string; country?: string };
  scholarship?: string;
  coachReply?: { text: string; at: string };
}

export interface CoachReviewsResponse {
  rating: { average: number | null; count: number };
  breakdown: Record<string, number>;
  reviews: CoachReview[];
  total: number;
  page: number;
  pages: number;
}

/** A student's own award proof, as they see it (never the checks behind it). */
export interface AwardProof {
  _id: string;
  /** Missing for a scholarship that is not in our catalogue. */
  opportunityId?: string;
  scholarshipTitle: string;
  awardYear: number;
  proofKind: "email" | "pdf" | "image";
  fileName: string;
  status: "pending" | "approved" | "rejected";
  reviewNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

/** The applicant's own coach application, as they see it. */
export interface CoachApplication {
  _id: string;
  name: string;
  bio: string;
  photoUrl?: string;
  credential: "alumni" | "panel_member";
  credentialYear?: number;
  scholarships: { opportunityId: string; opportunityTitle: string }[];
  sessionFeeUSD: number;
  linkedIn?: string;
  applicationNote: string;
  status: "pending" | "approved" | "rejected";
  rejectionNote?: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  verifiedAwards?: { scholarshipTitle: string; awardYear: number }[];
}

export interface CoachEligibility {
  coach: CoachApplication | null;
  verifiedAwards: { _id: string; opportunityId: string; scholarshipTitle: string; awardYear: number }[];
  pendingAwards: { _id: string; opportunityId: string; scholarshipTitle: string; awardYear: number; createdAt: string }[];
  rejectedAwards: { _id: string; opportunityId: string; scholarshipTitle: string; awardYear: number; reviewNote?: string }[];
  panelInvite: { invitedAt: string } | null;
  canApply: boolean;
}

export interface CoachingBooking {
  _id: string;
  userId: string;
  coachId: HumanCoach | string;
  opportunityId: { _id: string; title: string; country: string } | string;
  sessionType: "coaching" | "review";
  status: "pending_payment" | "requested" | "accepted" | "completed" | "cancelled";
  totalAmountUSD: number;
  coachPayoutUSD: number;
  platformFeeUSD: number;
  userMessage?: string;
  preSession?: PreSession;
  scheduledAt?: string;
  completedAt?: string;
  rating?: number;
  ratingComment?: string;
  ratedAt?: string;
  reviewPublic?: boolean;
  coachReply?: { text: string; at: string };
  reviewHidden?: boolean;
  createdAt: string;
}

export interface FitRequirement {
  label: string;
  category: string;
  isHard: boolean;
  status: "met" | "not_met" | "unknown";
  evidence: string;
  action?: string;
}

export interface FitReport {
  eligibility: "eligible" | "likely" | "at_risk" | "unknown";
  score: number;
  confidence: "high" | "medium" | "low";
  summary: string;
  counts: { met: number; notMet: number; unknown: number };
  requirements: FitRequirement[];
  gaps: { requirement: string; hard: boolean; whatToDo: string }[];
  preferences: { label: string; status: "match" | "mismatch" | "unknown"; detail: string }[];
  timeline: { milestone: string; targetDate: string | null; deliverable: string }[];
  deadline: string | null;
  generatedAt: string;
}

// ── Language-test partners ───────────────────────────────────────────────────
export interface Partner {
  _id: string;
  name: string;
  slug: string;
  kind: "prep_centre" | "test_body" | "online_course" | "other";
  tests: string[];
  description: string;
  logoUrl?: string;
  deliveryModes: ("online" | "in_person")[];
  priceNote?: string;
  discountCode?: string;
  discountNote?: string;
  featured: boolean;
  /** True when we may earn a commission, so the UI must say so. */
  sponsored: boolean;
  goPath: string;
}

// ── Per-scholarship roadmap ──────────────────────────────────────────────────
export interface ScholarshipRoadmapStep {
  key: string;
  title: string;
  detail: string;
  dueDate: string | null;
  status: "behind" | "due_soon" | "upcoming";
  late: boolean;
  addToGoogleCalendar: string | null;
}

export interface ScholarshipRoadmap {
  opportunity: { _id: string; title: string; provider: string };
  window: {
    state: "not_open" | "open" | "closed" | "no_deadline";
    opensOn: string | null;
    deadline: string | null;
    daysSinceOpen: number | null;
    daysLeft: number | null;
    percentElapsed: number | null;
  };
  headline: string;
  covered: { key: string; title: string; how: "done" | "coaching" }[];
  steps: ScholarshipRoadmapStep[];
  languageTests: string[];
  prefs: { remindersEnabled: boolean; calendarEnabled: boolean };
  partners: Partner[];
}

// ── Coaching pre-session questionnaire ───────────────────────────────────────
export const PRE_SESSION_FOCUS = [
  { value: "strategy", label: "Overall strategy" },
  { value: "essay", label: "Essays" },
  { value: "interview", label: "Interview" },
  { value: "cv_documents", label: "CV and documents" },
  { value: "references", label: "Reference letters" },
  { value: "eligibility", label: "Eligibility" },
  { value: "timeline", label: "Timeline" },
] as const;

export type PreSessionFocus = (typeof PRE_SESSION_FOCUS)[number]["value"];

export interface PreSession {
  goal: string;
  focusAreas: PreSessionFocus[];
  successLooksLike?: string;
  specificQuestions: string[];
  currentStage: "not_started" | "researching" | "drafting" | "nearly_ready";
  materialsReady: string[];
  biggestWorry?: string;
  shareProfileWithCoach: boolean;
  submittedAt?: string;
  updatedAt?: string;
}

export interface BookingBrief {
  booking: { _id: string; sessionType: "coaching" | "review"; status: string; scheduledAt?: string; userMessage?: string };
  preSession: PreSession | null;
  scholarship: {
    title: string;
    provider: string;
    country: string;
    degreeLevel: string;
    deadline?: string;
    requiresInterview?: boolean;
    requirements: { label: string; hard: boolean }[];
    essayPrompts: { label: string; question: string; maxCharacters?: number; maxWords?: number }[];
    requiredDocuments: string[];
  };
  student: {
    name: string;
    profileShared: boolean;
    country?: string;
    summary?: string;
    education?: { degree?: string; fieldOfStudy?: string; institution?: string; gpa?: string; endYear?: number }[];
    experience?: { role?: string; organization?: string; startDate?: string; endDate?: string; isCurrent?: boolean }[];
    volunteerExperience?: { role?: string; organization?: string }[];
    skills?: string[];
    certifications?: string[];
    languages?: string[];
    testScores?: Record<string, number>;
    targets?: { countries: string[]; degreeLevel?: string; fields: string[] };
  };
  note?: string;
  fit?: { eligibility: FitReport["eligibility"]; score: number; summary: string; gaps: FitReport["gaps"] };
  aiCoaching?: { tier?: string; standoutFactors: string[]; gapFromWinner?: string; weaknesses: string[] } | null;
  progress?: {
    applicationStatus?: string;
    essayDrafts: { title: string; version: number; characters: number; reviewed: boolean }[];
    referenceLetters: number;
    documentsUploaded: string[];
  };
}

// ── Admin: high-potential students and partners ──────────────────────────────
export interface CredentialBreakdown {
  score: number;
  academics: number;
  languageAndTests: number;
  experience: number;
  leadershipAndService: number;
  extras: number;
  completeness: number;
  highlights: string[];
  gaps: string[];
}

export type SupportStatus = "identified" | "contacted" | "supporting" | "placed" | "declined";

export interface HighPotentialRow {
  userId: string;
  name: string;
  email: string;
  country?: string;
  plan: string;
  joinedAt: string;
  credential: CredentialBreakdown;
  coachingTier?: string;
  readiness?: number;
  rankScore: number;
  savedCount: number;
  support: { status: SupportStatus; nextStepAt?: string } | null;
}

export interface SupportRecord {
  status: SupportStatus;
  notes: { text: string; at: string }[];
  resourcesShared: { label: string; url?: string; sharedAt: string }[];
  nextStepAt?: string;
}

export interface AdminPartner {
  _id: string;
  name: string;
  slug: string;
  kind: Partner["kind"];
  tests: string[];
  countries: string[];
  description: string;
  logoUrl?: string;
  websiteUrl: string;
  affiliateUrl?: string;
  deliveryModes: ("online" | "in_person")[];
  priceNote?: string;
  discountCode?: string;
  discountNote?: string;
  commission?: { model: "none" | "cpa" | "revshare" | "flat"; rate?: number; currency?: string; notes?: string };
  status: "draft" | "active" | "paused";
  featured: boolean;
  sortOrder: number;
}

export type PlanId = "free" | "single" | "plus" | "max";

/** What the signed-in person's plan allows, and what they have used this period (from the API). */
export interface Entitlements {
  plan: PlanId;
  planName: string;
  paid: boolean;
  recurring: boolean;
  /** Roadmap, For You matches, readiness refresh. */
  planTools: boolean;
  scholarshipLimit: number;
  mentorAllowance: number;
  scheduledPlan: "plus" | "max" | null;
  scheduledAt: string | null;
  singlePass: { opportunityId: string; opportunityTitle: string; expiresAt: string } | null;
  /** Granted by an admin: nothing to pay or renew; subscribing to a plan replaces it. */
  complimentary?: boolean;
  activeScholarships: { opportunityId: string; title: string; startedAt: string }[];
  mentorUsed: number;
  aiAllowanceUsedPercent: number;
  periodEnd: string | null;
}

/** A plan as listed on the pricing and billing pages. */
export interface PublicPlan {
  id: PlanId;
  name: string;
  kind: "free" | "monthly";
  scholarships: number;
  mentorMessages: number;
  planTools: boolean;
  usd: { first: number; recurring: number };
  ngn: { first: number; recurring: number };
}
