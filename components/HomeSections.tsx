import Link from "next/link";
import { BookOpenReaderIcon, PeopleGroupIcon, PersonWalkingLuggageIcon, UserGraduateIcon } from "@/components/ui/FaIcons";

const PLAN_STEPS = [
  { title: "Upload your CV", body: "We read your degree, field and experience.", href: "/cv" },
  { title: "See your matches", body: "Programs ranked by how well you fit.", href: "/discover?view=for-you" },
  { title: "Follow your plan", body: "Deadlines, documents and next steps in one list.", href: "/roadmap" },
];

/** Home: how a CV becomes a plan. Each step opens the place where it happens. */
export function CvPlanPanel() {
  return (
    <section aria-labelledby="cv-plan-heading" className="mx-auto w-full max-w-6xl px-4 pt-20 sm:px-6 sm:pt-24">
      <div className="grid gap-10 rounded-3xl bg-lilac p-8 shadow-raised ring-1 ring-rule-strong sm:p-12 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 id="cv-plan-heading" className="max-w-md font-hero text-3xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">
            Turn your CV into an application plan
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-soft">
            Stop guessing which programs fit. We match you to the ones you are eligible for and list what to prepare.
          </p>
          <Link href="/cv" className="btn-brand mt-8">Upload CV</Link>
        </div>

        <ol className="space-y-2">
          {PLAN_STEPS.map((s) => (
            <li key={s.title}>
              <Link href={s.href} className="group flex gap-4 border-b border-rule-strong py-4">
                <span aria-hidden="true" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-plum" />
                <span>
                  <span className="block font-hero text-lg font-semibold text-ink group-hover:text-plum group-hover:underline">{s.title}</span>
                  <span className="mt-1 block text-sm text-ink-soft">{s.body}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const ROUTES = [
  { Icon: UserGraduateIcon, title: "Scholarships", body: "Funding for tuition and living costs.", href: "/opportunities/type/scholarships" },
  { Icon: PeopleGroupIcon, title: "Fellowships", body: "Research and leadership programmes.", href: "/opportunities/type/fellowships" },
  { Icon: BookOpenReaderIcon, title: "Study programs", body: "Degrees and exchanges overseas.", href: "/opportunities/type/study-programs" },
  { Icon: PersonWalkingLuggageIcon, title: "Immigration pathways", body: "Routes to live and work abroad.", href: "/opportunities/type/immigration-pathways" },
];

/** Home: the four kinds of opportunity, each opening its listing page. */
export function FourWays() {
  return (
    <section aria-labelledby="four-ways-heading" className="mx-auto w-full max-w-6xl px-4 pt-20 sm:px-6 sm:pt-24">
      <h2 id="four-ways-heading" className="font-hero text-3xl font-bold tracking-tight text-ink sm:text-5xl">Four ways abroad</h2>
      <p className="mt-3 text-sm text-ink-soft">Pick a route and compare what is open now.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ROUTES.map(({ Icon, title, body, href }) => (
          <li key={title}>
            <Link
              href={href}
              className="group flex h-full flex-col rounded-2xl bg-lilac p-6 transition-transform duration-200 ease-out hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <h3 className="font-hero text-lg font-semibold text-ink group-hover:text-plum">{title}</h3>
              <Icon size={44} className="mt-5 text-ink" />
              <p className="mt-5 text-sm text-ink-soft">{body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
