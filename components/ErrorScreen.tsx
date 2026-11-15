import Image from "next/image";

/**
 * Shared layout for the 404 and error pages: a plum hero with the globe lines and a soft orange glow,
 * a very large headline (e.g. "404"), a plain explanation and the actions. Optional content (quick
 * links) sits below on lilac. Server-safe, so the 404 page can stay a server component.
 */
export default function ErrorScreen({
  code,
  eyebrow,
  title,
  body,
  actions,
  children,
}: {
  /** The big headline, e.g. 4<span>0</span>4. Decorative; the h1 is `title`. */
  code: React.ReactNode;
  eyebrow: string;
  title: string;
  body: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    // Fills the window in lilac; -mb-24 cancels the public footer's top margin so no beige strip shows
    // between the page and the footer (the pathname of a 404 is unknown to the shell, so it cannot flush it).
    <div className="-mb-24 flex min-h-screen flex-col bg-lilac">
      <section className="relative overflow-hidden bg-plum bg-gradient-to-b from-plum to-[#231924] text-white">
        <Image
          src="/assets/Group 17.png"
          alt=""
          aria-hidden="true"
          width={562}
          height={689}
          className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-auto opacity-70 md:block"
        />
        <div aria-hidden="true" className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] bg-brand-glow opacity-25" />

        <div className="relative mx-auto w-full max-w-6xl px-4 pb-24 pt-14 sm:px-6 sm:pb-28 sm:pt-20">
          <p className="font-hero text-sm font-semibold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>
          <p aria-hidden="true" className="mt-3 select-none font-hero text-[6.5rem] font-bold leading-none tracking-tighter text-white sm:text-[10rem] lg:text-[12rem]">
            {code}
          </p>
          <h1 className="mt-8 max-w-2xl font-hero text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{title}</h1>
          <div className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">{body}</div>
          {actions && <div className="mt-8">{actions}</div>}
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6">{children}</div>
    </div>
  );
}
