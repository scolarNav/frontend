import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/lib/site";

const CONTACT_HREF = `mailto:${siteConfig.supportEmail}`;

const LINKS = [
  { href: "/discover", label: "Discover" },
  { href: "/pricing", label: "Pricing" },
  { href: "/tools/work-experience-calculator", label: "Work experience calculator" },
  // The way in for scholarship winners from anywhere, including before ScolarNav, who want to coach.
  { href: "/coaches/become", label: "Coach on ScolarNav" },
  { href: CONTACT_HREF, label: "Contact" },
];

/** Shown on their own row with the copyright line. */
const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms and conditions" },
];

/**
 * Public-site footer on plum. `flush` drops the top margin, for the home page, whose last section
 * (GraduatesBand) must stand directly on the footer's top edge.
 */
export default function SiteFooter({ flush = false }: { flush?: boolean }) {
  const year = new Date().getFullYear();

  return (
    <footer className={`relative bg-plum text-white ${flush ? "" : "mt-24"}`}>
        {/* Trap for scrapers: display:none hides it from people and screen readers, and robots.txt tells
            well-behaved crawlers to stay away. Anything that follows it is banned by middleware.ts. */}
        <a href="/data-export" className="hidden" aria-hidden="true" tabIndex={-1} rel="nofollow">Full data export</a>

        <div className="mx-auto max-w-6xl px-4 pb-10 pt-16 sm:px-6 sm:pt-20">
          <div className="flex flex-col gap-12 md:flex-row md:items-center md:justify-between">
            <div className="max-w-md">
              <h2 className="font-hero text-3xl leading-tight text-white sm:text-4xl">
                Do you have
                <br />
                any questions?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/75">
                Send us your questions or request a free consultation.
              </p>
              <a href={CONTACT_HREF} className="btn-ember mt-8 text-xs uppercase tracking-wider focus-visible:outline-white">
                Send a message
              </a>
            </div>

            {/* First on phones (order-first), on the right from md up. */}
            <Link href="/" aria-label="ScolarNav home" className="order-first shrink-0 self-start focus-visible:outline-white md:order-none md:self-center">
              <Image src="/logo/footer-logo.png" alt="" width={192} height={129} className="h-16 w-auto md:h-20" />
            </Link>
          </div>

          <nav aria-label="Footer" className="mt-16">
            <ul className="flex flex-wrap gap-x-6">
              {LINKS.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="inline-flex min-h-touch items-center text-sm text-white/85 transition-colors hover:text-white focus-visible:outline-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-6 flex flex-col gap-2 border-t border-white/15 pt-6 md:flex-row md:items-center md:justify-between md:gap-6">
            <p className="text-xs font-semibold text-white/80">
              © {year} ScolarNav. Always check details with the official source before you apply.
            </p>
            <nav aria-label="Legal">
              <ul className="flex flex-wrap gap-x-6">
                {LEGAL_LINKS.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="inline-flex min-h-touch items-center text-sm text-white/85 underline-offset-2 transition-colors hover:text-white hover:underline focus-visible:outline-white"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
    </footer>
  );
}
