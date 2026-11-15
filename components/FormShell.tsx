import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Plum page with white cards: the long-form pattern (booking a coach, applying to coach). Matches the
 * sign-up and onboarding screens. `back`, `eyebrow`, `title` and `intro` render the white header.
 */
export function FormShell({
  children,
  back,
  eyebrow,
  title,
  intro,
}: {
  children: React.ReactNode;
  back?: { href: string; label: string };
  eyebrow?: string;
  title?: React.ReactNode;
  intro?: React.ReactNode;
}) {
  return (
    <div className="light-fields flex min-h-screen flex-col bg-plum bg-gradient-to-b from-plum to-[#231924] px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <div className="mx-auto w-full max-w-3xl">
        {back && (
          <Link href={back.href} className="mb-4 inline-flex min-h-touch items-center gap-1.5 text-sm text-white/80 transition-colors hover:text-white focus-visible:outline-white">
            <ArrowLeft size={16} aria-hidden="true" />
            {back.label}
          </Link>
        )}
        {(eyebrow || title || intro) && (
          <header className="mb-10 font-hero">
            {eyebrow && <p className="text-sm text-white/75">{eyebrow}</p>}
            {title && <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl">{title}</h1>}
            {intro && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">{intro}</p>}
          </header>
        )}
        {children}
      </div>
    </div>
  );
}

/** A white card on the plum form page. */
export const FORM_CARD = "rounded-2xl bg-white p-6 shadow-raised sm:p-8";
