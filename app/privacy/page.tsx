import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import LegalPage, { SupportEmail, legalLink, legalList, legalSubheading, type LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Privacy policy",
  description: "How ScolarNav collects, uses and protects your personal data.",
  path: "/privacy",
});

const LAST_UPDATED = "11 December 2026";

const PROCESSORS = [
  { name: "Anthropic", purpose: "AI coaching and content generation", link: "https://www.anthropic.com/privacy" },
  { name: "Paystack", purpose: "Payment processing", link: "https://paystack.com/privacy" },
  { name: "Google", purpose: "Optional Google Sign-In authentication", link: "https://policies.google.com/privacy" },
  { name: "Zoho Mail", purpose: "Transactional and onboarding emails", link: "https://www.zoho.com/privacy.html" },
  { name: "MongoDB Atlas", purpose: "Secure cloud database hosting", link: "https://www.mongodb.com/legal/privacy-policy" },
];

const SECTIONS: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who we are",
    body: (
      <>
        <p>
          ScolarNav is operated by ScolarNav (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;), a company focused on helping African
          students access global scholarship and education opportunities. This policy explains how we collect, use, store,
          and protect your personal data when you use the ScolarNav platform.
        </p>
        <p>
          For data protection purposes, ScolarNav is the data controller. You can reach us at <SupportEmail />.
        </p>
      </>
    ),
  },
  {
    id: "data-we-collect",
    title: "Data we collect",
    body: (
      <>
        <h3 className={legalSubheading}>Account information</h3>
        <p>
          When you register, we collect your full name, email address, country, and a hashed password (we never store your
          password in plain text). If you sign up via Google, we receive your name, email, and profile picture from Google,
          and no password is stored.
        </p>
        <h3 className={legalSubheading}>CV and profile data</h3>
        <p>
          If you upload a CV, we parse and store its contents, including education history, work experience, skills,
          languages, and certifications, to power our personalised matching and coaching features. You can delete your CV at
          any time from your profile.
        </p>
        <h3 className={legalSubheading}>Usage data</h3>
        <p>
          We record which opportunities you save, your application status updates, coaching sessions, interview practice
          sessions, and readiness scores. This data is used to personalise your experience and is not shared with scholarship
          providers.
        </p>
        <h3 className={legalSubheading}>Payment data</h3>
        <p>
          Payments are processed by Paystack. We do not store your card details; those are held securely by the payment
          processor. We do store a record of your subscription status, plan, and payment history.
        </p>
        <h3 className={legalSubheading}>Technical data</h3>
        <p>
          We collect standard server logs including IP address, browser type, and pages visited, for security monitoring and
          debugging. These are not linked to your personal profile.
        </p>
        <h3 className={legalSubheading}>Visit statistics</h3>
        <p>
          To learn which pages help students, we count visits on our own server. For each page you open we record the page
          address, the site that sent you there (for example a search engine), the country code described under Cookies, the
          approximate city and state or region you are browsing from (as estimated by our hosting provider from your internet
          address, and often only roughly right), your type of device, browser and operating system, and how long the page
          was open. We do not store your IP address or set
          a cookie for this. Visits on the same day are grouped by a code made from your IP address, your browser and a random
          value that is replaced every day and then deleted, so the code cannot be traced back to you or linked across days.
          These statistics are never linked to your account, are not shared with anyone, and are deleted after 13 months.
        </p>
      </>
    ),
  },
  {
    id: "how-we-use-it",
    title: "How we use your data",
    body: (
      <>
        <ul className={legalList}>
          <li>To create and manage your account.</li>
          <li>To match you with relevant scholarship and funding opportunities.</li>
          <li>To provide AI-powered coaching, interview practice, roadmaps, and readiness scores.</li>
          <li>To process payments and manage your subscription.</li>
          <li>To send transactional emails (account verification, password reset, subscription receipts).</li>
          <li>To send product updates and relevant opportunities; you can opt out at any time.</li>
          <li>To detect and prevent fraud, abuse, and security incidents.</li>
          <li>To comply with legal obligations.</li>
        </ul>
        <p>We do not use your data to train AI models, build advertising profiles, or sell to data brokers.</p>
      </>
    ),
  },
  {
    id: "legal-basis",
    title: "Legal basis for processing",
    body: (
      <>
        <p>We process your data on the following legal bases:</p>
        <ul className={legalList}>
          <li><strong className="text-ink">Contract:</strong> processing necessary to deliver the services you signed up for.</li>
          <li><strong className="text-ink">Legitimate interests:</strong> security, fraud prevention, anonymous visit statistics, and improving the platform.</li>
          <li><strong className="text-ink">Consent:</strong> marketing emails; you can withdraw consent at any time.</li>
          <li><strong className="text-ink">Legal obligation:</strong> where we are required to retain data by law.</li>
        </ul>
        <p className="text-sm text-slate">
          This policy is compliant with the Nigeria Data Protection Act 2023 (NDPA) and, where applicable, the EU General Data
          Protection Regulation (GDPR).
        </p>
      </>
    ),
  },
  {
    id: "ai-processing",
    title: "AI processing",
    body: (
      <>
        <p>
          ScolarNav uses Claude (by Anthropic) to power its coaching, mentor, interview, and roadmap features. When you use
          these features, relevant parts of your profile and CV are sent to Anthropic&apos;s API to generate a response.
          Anthropic processes this data under their own privacy policy and does not use API inputs to train their models.
        </p>
        <p>AI-generated content is for coaching purposes only. We do not share your data with scholarship committees or institutions.</p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Who we share data with",
    body: (
      <>
        <p>We share your data only with the following parties, and only as needed to deliver the service:</p>
        <ul className="divide-y divide-rule border-y border-rule">
          {PROCESSORS.map(({ name, purpose, link }) => (
            <li key={name} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{name}</p>
                <p className="text-sm text-slate">{purpose}</p>
              </div>
              <a href={link} target="_blank" rel="noopener noreferrer" className={`${legalLink} text-sm`}>
                {name} privacy policy<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
        <p>We do not sell, rent, or trade your personal data with any other third party.</p>
      </>
    ),
  },
  {
    id: "retention",
    title: "Data retention",
    body: (
      <>
        <p>
          We retain your account data for as long as your account is active. If you delete your account, we permanently delete
          your profile, CV, coaching history, and personal data within 30 days, except where we are legally required to retain
          certain records (for example payment records for tax compliance, typically 7 years).
        </p>
        <p>You can delete your CV independently from your account at any time from your profile settings.</p>
      </>
    ),
  },
  {
    id: "your-rights",
    title: "Your rights",
    body: (
      <>
        <p>Under applicable data protection law, you have the right to:</p>
        <ul className={legalList}>
          <li><strong className="text-ink">Access:</strong> request a copy of the personal data we hold about you.</li>
          <li><strong className="text-ink">Correction:</strong> ask us to correct inaccurate or incomplete data.</li>
          <li><strong className="text-ink">Deletion:</strong> ask us to delete your data (subject to legal retention obligations).</li>
          <li><strong className="text-ink">Portability:</strong> receive your data in a structured, machine-readable format.</li>
          <li><strong className="text-ink">Objection:</strong> object to processing based on legitimate interests.</li>
          <li><strong className="text-ink">Withdrawal of consent:</strong> opt out of marketing emails at any time.</li>
        </ul>
        <p>
          To exercise any of these rights, email us at <SupportEmail />. We will respond within 30 days. Account deletion is
          also available directly in your profile settings.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <>
        <p>
          We take security seriously. Passwords are hashed using bcrypt before storage; we never see your plain-text password.
          Data in transit is encrypted via TLS. Access to production systems is restricted to authorised team members only.
        </p>
        <p>
          No system is perfectly secure. If you discover a vulnerability, please disclose it responsibly to <SupportEmail />.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and local storage",
    body: (
      <>
        <p>
          When you first visit ScolarNav, we display a cookie consent banner. You can choose to accept all cookies or essential
          cookies only. Your preference is stored in your browser so we don&apos;t ask again.
        </p>
        <h3 className={legalSubheading}>Essential (always active)</h3>
        <p>
          A JWT authentication token stored in localStorage to keep you logged in across sessions. Your cookie consent
          preference. A country cookie (sn_country) holding the two-letter code of the country you are browsing from, as
          reported by our hosting provider, so we can show prices in your local currency; it lasts seven days and contains no
          IP address. These are strictly necessary and cannot be disabled.
        </p>
        <h3 className={legalSubheading}>Optional (with consent)</h3>
        <p>
          Cookies set by Google Sign-In and Google&apos;s identity services when you use that feature. These are governed by
          Google&apos;s own cookie and privacy policy.
        </p>
        <p>
          We do not use advertising cookies, tracking pixels, or third-party analytics. Our visit statistics (see Technical
          data) use no cookies or local storage. You can withdraw or change your
          cookie consent at any time by clearing your browser&apos;s localStorage for this site.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children's privacy",
    body: (
      <p>
        ScolarNav is not intended for children under 16. We do not knowingly collect personal data from anyone under 16. If you
        believe a child has provided us with personal data, please contact us and we will delete it promptly.
      </p>
    ),
  },
  {
    id: "international-transfers",
    title: "International transfers",
    body: (
      <p>
        Your data may be processed outside Nigeria or your home country, for example, on servers operated by MongoDB Atlas or
        Anthropic. Where this occurs, we ensure that appropriate safeguards are in place (such as standard contractual clauses
        or the recipient&apos;s certification under an equivalent framework).
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We may update this Privacy policy from time to time. When we make material changes, we will notify you by email or
        in-app notice. The &ldquo;last updated&rdquo; date at the top of this page reflects the most recent revision.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact and complaints",
    body: (
      <>
        <p>
          For privacy-related questions or to exercise your rights, contact us at <SupportEmail />.
        </p>
        <p>
          If you are based in Nigeria and are unsatisfied with our response, you have the right to lodge a complaint with the
          Nigeria Data Protection Commission (NDPC) at{" "}
          <a href="https://ndpc.gov.ng" target="_blank" rel="noopener noreferrer" className={legalLink}>
            ndpc.gov.ng<span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated={LAST_UPDATED}
      summary="The short version: we collect only what we need to run ScolarNav. We do not sell your data. You can delete everything at any time."
      sections={SECTIONS}
      other={{ href: "/terms", label: "Terms and conditions" }}
    />
  );
}
