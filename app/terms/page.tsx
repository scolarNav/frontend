import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import LegalPage, { SupportEmail, legalLink, legalList, type LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Terms and conditions",
  description: "Terms and conditions for using ScolarNav, the scholarship discovery and coaching platform.",
  path: "/terms",
});

const LAST_UPDATED = "10 November 2026";

const SECTIONS: LegalSection[] = [
  {
    id: "about",
    title: "About ScolarNav",
    body: (
      <>
        <p>
          ScolarNav (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;) is an AI-powered scholarship coaching platform that helps
          students, primarily from Africa, discover opportunities, strengthen their applications, and prepare for interviews.
          ScolarNav is operated by ScolarNav.
        </p>
        <p>
          By creating an account or using any part of the ScolarNav platform, you (&ldquo;you&rdquo;, &ldquo;user&rdquo;) agree to these
          Terms and conditions. If you do not agree, please do not use the platform.
        </p>
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Eligibility",
    body: (
      <p>
        You must be at least 16 years old to use ScolarNav. By using the platform, you confirm that you meet this requirement.
        If you are under 18, you should review these terms with a parent or guardian.
      </p>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <>
        <p>
          You are responsible for keeping your login credentials secure and for all activity that occurs under your account.
          Notify us immediately at <SupportEmail /> if you suspect unauthorised access.
        </p>
        <p>
          You may register using an email address and password, or via Google Sign-In. Each person may hold one account.
          Creating duplicate or fraudulent accounts is prohibited.
        </p>
      </>
    ),
  },
  {
    id: "plans",
    title: "Free and paid plans",
    body: (
      <>
        <p>
          ScolarNav offers a free tier and three monthly paid plans: Single (one scholarship at a time), Plus and Max. Free
          features are available indefinitely with no credit card required. Each paid plan includes the features and limits
          shown on the{" "}
          <Link href="/pricing" className={legalLink}>pricing page</Link>, including the number of scholarships you can work
          on at a time, a Mentor message allowance and fair use of AI features.
        </p>
        <p>
          Paid plans renew automatically at the end of each monthly billing period. You may cancel at any time. Cancellation
          takes effect at the end of the current billing period, and you keep your plan until then. Moving to a higher plan
          takes effect immediately; moving to a lower one takes effect at the end of the current billing period.
        </p>
        <p>
          Prices are listed and billed in Nigerian naira through Paystack. If you pay with a card issued outside Nigeria, your
          bank converts the amount and may charge its own fees. We reserve the right to adjust pricing with 30 days&apos; notice.
        </p>
      </>
    ),
  },
  {
    id: "refunds",
    title: "Refunds",
    body: (
      <p>
        Because the free tier lets you evaluate the platform before any charge, we do not offer refunds for subscription fees
        already paid. If you believe you were charged in error, contact us at <SupportEmail /> and we will investigate promptly.
      </p>
    ),
  },
  {
    id: "ai-content",
    title: "AI-generated content",
    body: (
      <>
        <p>
          ScolarNav uses large language models (including Claude by Anthropic) to provide coaching, feedback, roadmaps,
          interview practice, and opportunity matching. You acknowledge that:
        </p>
        <ul className={legalList}>
          <li>AI-generated content may contain inaccuracies and should not be taken as professional advice.</li>
          <li>ScolarNav does not guarantee any scholarship outcome. Final decisions rest entirely with awarding committees.</li>
          <li>You should independently verify scholarship details, deadlines, and eligibility requirements before applying.</li>
          <li>AI coaching is a preparation tool, not a guarantee, endorsement, or prediction of success.</li>
        </ul>
      </>
    ),
  },
  {
    id: "your-data",
    title: "CV and personal data",
    body: (
      <>
        <p>
          When you upload your CV, we parse and store its contents to power personalised features. You retain ownership of
          your CV and personal data. By uploading, you grant ScolarNav a limited licence to process that data solely to
          deliver the services described in these Terms.
        </p>
        <p>
          We do not sell your CV or personal data to third parties. See our{" "}
          <Link href="/privacy" className={legalLink}>Privacy policy</Link> for full details.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <p>You agree not to:</p>
        <ul className={legalList}>
          <li>Use the platform for any unlawful purpose or in violation of any applicable law.</li>
          <li>Attempt to reverse-engineer, scrape, or copy the platform&apos;s content or AI outputs at scale.</li>
          <li>Share your account credentials or allow others to use your account.</li>
          <li>Submit false or misleading information in your profile or CV.</li>
          <li>Use the platform to harass, deceive, or defraud scholarship committees or institutions.</li>
          <li>Attempt to circumvent rate limits, access controls, or subscription gating.</li>
        </ul>
        <p>We reserve the right to suspend or permanently terminate accounts that violate these terms, without refund.</p>
      </>
    ),
  },
  {
    id: "intellectual-property",
    title: "Intellectual property",
    body: (
      <>
        <p>
          All platform content, including the design, text, branding, code, and AI prompts, is the property of ScolarNav or
          its licensors. You may not reproduce or redistribute any part of the platform without our written permission.
        </p>
        <p>
          Content you create (your profile, notes, uploaded documents) remains yours. You grant us a non-exclusive licence to
          process and display it within the platform to provide the service.
        </p>
      </>
    ),
  },
  {
    id: "third-parties",
    title: "Third-party services",
    body: (
      <p>
        ScolarNav integrates with third-party services including Paystack (payment processing), Google (authentication), and
        Anthropic (AI). Your use of these services is subject to their respective terms and privacy policies. We are not
        responsible for the practices of these third parties.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Disclaimers and limitation of liability",
    body: (
      <>
        <p>
          The platform is provided &ldquo;as is&rdquo; without warranties of any kind, express or implied. To the fullest extent
          permitted by law, ScolarNav shall not be liable for any indirect, incidental, special, or consequential damages
          arising from your use of the platform, including, without limitation, loss of scholarship opportunities or
          application outcomes.
        </p>
        <p>
          Our total liability to you for any claim arising from these Terms or your use of the platform shall not exceed the
          amount you paid to us in the 12 months preceding the claim.
        </p>
      </>
    ),
  },
  {
    id: "account-deletion",
    title: "Account deletion",
    body: (
      <p>
        You may delete your account at any time from your profile settings. Deletion permanently removes your personal data,
        CV, and application history from our systems, subject to any retention obligations imposed by law or our payment
        processors.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these Terms from time to time. We will notify you by email or in-app notice before material changes
        take effect. Continued use of the platform after the effective date constitutes acceptance of the updated Terms.
      </p>
    ),
  },
  {
    id: "governing-law",
    title: "Governing law",
    body: (
      <p>
        These Terms are governed by the laws of the Federal Republic of Nigeria. Any disputes shall be resolved in the courts
        of Lagos State, Nigeria, unless otherwise required by applicable consumer protection law in your jurisdiction.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        Questions about these Terms? Reach us at <SupportEmail />.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms and conditions"
      updated={LAST_UPDATED}
      summary="The rules for using ScolarNav: your account, our plans and payments, what our AI can and cannot promise, and how we handle disputes."
      sections={SECTIONS}
      other={{ href: "/privacy", label: "Privacy policy" }}
    />
  );
}
